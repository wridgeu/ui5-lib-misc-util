import Log from "sap/base/Log";
import BaseObject from "sap/ui/base/Object";
import type {
	default as WebSocketService,
	WebSocketService$MessageEvent,
} from "./WebSocketService";

const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketActionRouter");

/**
 * Default PCP custom header field that carries the routing key in PCP mode.
 * Override per-router via {@link WebSocketActionRouterOptions.actionHeader}
 * when the peer pins a different field name (e.g. `"X-Action"`,
 * `"messageType"`). The body shape contract is unchanged: JSON or empty.
 * If the peer also carries a different body shape, drop the router and
 * subscribe to the service's `message` event directly via
 * {@link WebSocketService.attachMessage} (or `attachEvent("message", ...)`).
 */
const DEFAULT_ACTION_HEADER = "action";

/** One problem reported by a {@link StandardSchemaV1} validator. */
export interface StandardSchemaV1Issue {
	readonly message: string;
	readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined;
}

/** Result of {@link StandardSchemaV1}'s `validate`: the parsed value, or the issues. */
export type StandardSchemaV1Result<Output> =
	| { readonly value: Output; readonly issues?: undefined }
	| { readonly issues: ReadonlyArray<StandardSchemaV1Issue> };

/**
 * The subset of the Standard Schema V1 interface (https://standardschema.dev)
 * this module calls. Copied rather than imported, as the spec intends, so the
 * library takes no dependency; Zod, Valibot, ArkType and every other
 * conformant validator satisfy it structurally.
 */
export interface StandardSchemaV1<Output = unknown> {
	readonly "~standard": {
		readonly version: 1;
		readonly validate: (
			value: unknown,
		) => StandardSchemaV1Result<Output> | Promise<StandardSchemaV1Result<Output>>;
	};
}

/**
 * Turns an untyped payload into a typed value. Either a synchronous Standard
 * Schema, or a function that returns the value or throws. A function can also
 * be an explicit unchecked cast, `(data) => data as Order`, which keeps the
 * assertion visible at the call site.
 */
export type Parser = StandardSchemaV1 | ((data: unknown) => unknown);

/**
 * The type a {@link Parser} produces. The Standard Schema branch is checked
 * first because some schemas (ArkType) are also callable.
 */
export type ParserOutput<P> =
	P extends StandardSchemaV1<infer O> ? O : P extends (data: unknown) => infer O ? O : never;

/** Thrown, and logged by the router, when a Standard Schema reports issues. */
export class SchemaValidationError extends Error {
	public readonly issues: ReadonlyArray<StandardSchemaV1Issue>;

	constructor(label: string, issues: ReadonlyArray<StandardSchemaV1Issue>) {
		super(`${label}: payload failed schema validation: ${issues.map((i) => i.message).join("; ")}`);
		this.name = "SchemaValidationError";
		this.issues = issues;
	}
}

/**
 * Applies a parser synchronously. Dispatch is synchronous and in frame order,
 * so a schema that validates asynchronously is refused rather than awaited.
 */
function runParser(parse: Parser, data: unknown, label: string): unknown {
	if (!("~standard" in parse)) return parse(data);
	const result = parse["~standard"].validate(data);
	if (result instanceof Promise) {
		throw new TypeError(`${label}: asynchronous schema validation is not supported`);
	}
	if (result.issues) throw new SchemaValidationError(label, result.issues);
	return result.value;
}

export interface WebSocketActionRouterOptions {
	/**
	 * PCP custom header field that carries the routing key in PCP mode.
	 * Defaults to `"action"`. Used both when reading inbound frames and
	 * when emitting via {@link WebSocketActionRouter.sendAction}.
	 *
	 * Plain (non-PCP) mode is unaffected: the wire format stays
	 * `{ action, data }` regardless of this setting, since the routing
	 * key lives in the body, not a header.
	 */
	actionHeader?: string;
}

/**
 * Opt-in action-routing facade composed on top of a {@link WebSocketService}.
 *
 * The router subscribes to the service's `message` event in its constructor
 * and runs its own dispatch logic on every inbound frame. It does not interpose
 * on the transport: consumers can attach additional `message` listeners on the
 * service directly to observe raw frames in parallel with router dispatch.
 *
 * Wire format:
 * - PCP mode: routing key in the configured `actionHeader` PCP custom header
 *   field (default `"action"`), payload in the body. Body is JSON-decoded
 *   when valid JSON; otherwise passed through as a raw string.
 * - Plain mode: `{ action, data }` JSON envelope in the body.
 *
 * Action names are matched verbatim. No case folding, no whitespace
 * normalization. The empty string is a legal action name (PCP v1.0 spec
 * permits empty `field-value`). Re-registering the same name silently
 * replaces the previous handler.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketActionRouter extends BaseObject {
	private readonly _service: WebSocketService;
	private readonly _registry: Map<string, (data: unknown) => void> = new Map();
	private readonly _onMessageBound: (event: WebSocketService$MessageEvent) => void;
	private readonly _actionHeader: string;

	/**
	 * Composes the router with the given transport. Attaches the internal
	 * `message` listener immediately. Call {@link destroy} to detach it before
	 * destroying the service.
	 *
	 * @param service - the underlying transport.
	 * @param options - optional router configuration. `actionHeader`
	 *   overrides the PCP routing-key header field name (defaults to
	 *   `"action"`).
	 */
	constructor(service: WebSocketService, options?: WebSocketActionRouterOptions) {
		super();
		this._service = service;
		this._actionHeader = options?.actionHeader ?? DEFAULT_ACTION_HEADER;
		this._onMessageBound = this._onMessage.bind(this);
		this._service.attachMessage(this._onMessageBound);
	}

	/**
	 * Registers a handler for the given action name, with `parse` checking
	 * every payload before the handler sees it. The handler's parameter type
	 * is inferred from `parse`. When `parse` rejects a payload (a Standard
	 * Schema reports issues, or the function throws) the frame is logged as
	 * an error and the handler is skipped. Standard Schemas must validate
	 * synchronously; an asynchronous one is logged and skipped the same way.
	 *
	 * Re-registering the same name silently replaces the previous handler.
	 *
	 * Async handlers must catch their own rejections. The router invokes the
	 * handler synchronously and does not await its return value; a handler
	 * that returns a rejected promise will surface as an unhandled rejection
	 * in the browser console.
	 *
	 * @example
	 * router.registerAction("ORDER_UPDATE", OrderUpdate, (update) => {
	 *   // `update` is typed and validated by the OrderUpdate schema
	 * });
	 */
	public registerAction<P extends Parser>(
		actionName: string,
		parse: P,
		handler: (data: ParserOutput<P>) => void,
	): void;
	/**
	 * Registers a handler for the given action name. When an inbound frame's
	 * decoded action matches, the handler is invoked with the decoded payload
	 * as `unknown`; narrow it inside the handler, or pass a `parse` step.
	 * Re-registering the same name silently replaces the previous handler.
	 */
	public registerAction(actionName: string, handler: (data: unknown) => void): void;
	public registerAction(
		actionName: string,
		parseOrHandler: Parser | ((data: unknown) => void),
		handler?: (data: unknown) => void,
	): void {
		if (handler === undefined) {
			this._registry.set(actionName, parseOrHandler as (data: unknown) => void);
			return;
		}
		const parse = parseOrHandler as Parser;
		const label = `WebSocketActionRouter: action "${actionName}"`;
		this._registry.set(actionName, (data) => handler(runParser(parse, data, label)));
	}

	/**
	 * Removes a previously registered action handler. No-op if the name is
	 * not registered.
	 */
	public unregisterAction(actionName: string): void {
		this._registry.delete(actionName);
	}

	/**
	 * Sends an action-routed frame. Picks the wire format based on the
	 * underlying socket type:
	 *
	 * - PCP mode: `data` is JSON-serialized into the body, `action` is emitted
	 *   in the configured `actionHeader` PCP custom header field (default
	 *   `"action"`). `data === undefined` sends an empty body.
	 * - Plain mode: emits the `{ action, data }` JSON envelope as the body.
	 *
	 * On a plain (non-PCP) socket, `data === undefined` results in
	 * `JSON.stringify({ action })` (the `data` key is dropped entirely),
	 * so the receiving peer sees `data: undefined`. To send an explicit
	 * null body cross-mode, pass `null` rather than `undefined`.
	 *
	 * `JSON.stringify` failures (e.g. circular payloads) are caught and
	 * logged. The frame is dropped rather than thrown at the caller.
	 */
	public sendAction(action: string, data?: unknown): void {
		try {
			if (this._service.isPCP()) {
				const body = data === undefined ? "" : JSON.stringify(data);
				this._service.send(body, { [this._actionHeader]: action });
				return;
			}
			this._service.send(JSON.stringify({ action, data }));
		} catch (error) {
			logger.error(
				`WebSocketActionRouter.sendAction: failed to encode frame for action "${action}"`,
				error instanceof Error ? error.message : String(error),
			);
		}
	}

	/**
	 * Detaches the internal `message` listener from the composed service,
	 * clears the action registry, and tears down the BaseObject.
	 *
	 * Must be called before the composed {@link WebSocketService} is destroyed;
	 * the router's `detachMessage` runs against a live EventProvider only while
	 * the service is still alive.
	 */
	override destroy(): void {
		this._service.detachMessage(this._onMessageBound);
		this._registry.clear();
		super.destroy();
	}

	private _onMessage(event: WebSocketService$MessageEvent): void {
		const params = event.getParameters();
		const data = params.data;
		const pcpFields = params.pcpFields;

		let action: string | undefined;
		let payload: unknown;

		if (pcpFields !== undefined && typeof pcpFields[this._actionHeader] === "string") {
			action = pcpFields[this._actionHeader];
			payload = tryParseJsonBody(data);
		} else {
			const decoded = parseEnvelope(data);
			if (decoded !== null) {
				action = decoded.action;
				payload = decoded.data;
			}
		}

		if (action === undefined) return;
		const handler = this._registry.get(action);
		if (handler === undefined) return;

		// Isolate handler and parse failures: an uncaught throw would abort the
		// service's fireEvent loop and skip the remaining "message" listeners
		// for this frame.
		try {
			handler(payload);
		} catch (error) {
			logger.error(
				`WebSocketActionRouter: action "${action}" was not handled`,
				error instanceof Error ? error.message : String(error),
			);
		}
	}
}

/**
 * Parses a `{ action, data }` JSON envelope from the body. Returns `null`
 * when the body is empty, doesn't start with `{` (after RFC 8259 whitespace),
 * fails to parse as JSON, or has a missing/non-string `action` field.
 */
function parseEnvelope(rawData: string): { action: string; data: unknown } | null {
	// RFC 8259 §2 insignificant whitespace, then an object start.
	if (!/^[ \t\n\r]*\{/.test(rawData)) return null;
	try {
		const envelope = JSON.parse(rawData) as { action?: unknown; data?: unknown };
		if (typeof envelope.action !== "string") return null;
		return { action: envelope.action, data: envelope.data };
	} catch {
		return null;
	}
}

/**
 * Best-effort JSON decode for a PCP body. The body is either JSON (when the
 * sender used {@link WebSocketActionRouter.sendAction} with any `data`
 * argument, including JSON scalars such as `null`, numbers, booleans, and
 * strings) or an opaque text / base64 blob. Empty body yields `undefined`;
 * everything else round-trips as JSON when parseable, raw string otherwise.
 */
function tryParseJsonBody(rawData: string): unknown {
	if (rawData.length === 0) return undefined;
	try {
		return JSON.parse(rawData);
	} catch {
		return rawData;
	}
}
