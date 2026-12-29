import type { StandardSchemaV1 } from "@standard-schema/spec";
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
 * `"messageType"`). Inbound body decoding is controlled separately by
 * {@link WebSocketActionRouterOptions.pcpBodyDecoding} (see
 * {@link PcpBodyDecoding}). If the peer also carries a different envelope or
 * header contract, drop the router and subscribe to the service's `message`
 * event directly via {@link WebSocketService.attachMessage} (or
 * `attachEvent("message", ...)`).
 */
const DEFAULT_ACTION_HEADER = "action";

/**
 * Turns an untyped payload into a typed value. Either a synchronous Standard
 * Schema, or a synchronous function that returns the value or throws. Both
 * must run synchronously (asynchronous schemas or functions returning a
 * thenable are refused with a `TypeError`, logged, reported to `onError`, and
 * skipped). A function can also be an explicit unchecked cast,
 * `(data) => data as Order`, which keeps the assertion visible at the call
 * site.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type Parser = StandardSchemaV1 | ((data: unknown) => unknown);

/**
 * The type a {@link Parser} produces. The Standard Schema branch is checked
 * first because some schemas (ArkType) are also callable.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type ParserOutput<P> =
	P extends StandardSchemaV1<unknown, infer O>
		? O
		: P extends (data: unknown) => infer O
			? O
			: never;

/**
 * Thrown, and logged by the router, when a Standard Schema reports issues.
 *
 * Defined per-module (separate from `odata`'s `SchemaValidationError`) so each
 * module remains independently extractable with no cross-module imports.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export class SchemaValidationError extends Error {
	/** Validation messages and field paths returned by the action's payload schema. */
	public readonly issues: ReadonlyArray<StandardSchemaV1.Issue>;

	constructor(label: string, issues: ReadonlyArray<StandardSchemaV1.Issue>) {
		super(
			`${label}: payload failed schema validation: ${issues.map((i) => i.message).join("; ")}`,
		);
		this.name = "SchemaValidationError";
		this.issues = issues;
	}
}

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
	return (
		value !== null &&
		(typeof value === "object" || typeof value === "function") &&
		"then" in value &&
		typeof (value as { then?: unknown }).then === "function"
	);
}

/**
 * Applies a parser synchronously. Dispatch is synchronous and in frame order,
 * so a schema that validates asynchronously is refused rather than awaited.
 */
function runParser(parse: Parser, data: unknown, label: string): unknown {
	if (!("~standard" in parse)) {
		const parsed = parse(data);
		if (isPromiseLike(parsed)) {
			// Suppress any unhandled rejection from the refused async parser.
			void Promise.resolve(parsed).catch(() => {});
			throw new TypeError(`${label}: asynchronous parser functions are not supported`);
		}
		return parsed;
	}
	const result = parse["~standard"].validate(data);
	if (isPromiseLike(result)) {
		// Suppress any unhandled rejection from the refused async validation.
		void Promise.resolve(result).catch(() => {});
		throw new TypeError(`${label}: asynchronous schema validation is not supported`);
	}
	if (result.issues) throw new SchemaValidationError(label, result.issues);
	return result.value;
}

/**
 * Controls how inbound PCP message bodies are decoded before reaching action
 * handlers or parsers.
 *
 * - `"auto"` (default): empty body yields `undefined`; any other body is
 *   JSON-parsed when valid JSON (including JSON scalars) and otherwise passed
 *   through as a raw string. **Caveat:** bare numeric text bodies such as
 *   18-digit EWM SSCCs (`"340123450000000017"`) are parsed as JS `number`
 *   (losing precision beyond `Number.MAX_SAFE_INTEGER` and failing `z.string()`
 *   schemas). Use `"structured"` or `"raw"` for ABAP APC/PCP channels that
 *   send bare numeric/text bodies.
 * - `"structured"`: empty body yields `undefined`; only JSON objects (`{...}`)
 *   and arrays (`[...]`) are JSON-parsed, leaving bare numbers, booleans, and
 *   plain text untouched as strings.
 * - `"raw"`: empty body yields `undefined`; non-empty bodies are never
 *   JSON-parsed and always arrive as raw strings.
 *
 * Inbound-only: outbound {@link WebSocketActionRouter.sendAction} in PCP mode
 * always `JSON.stringify`-encodes non-`undefined` payloads.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type PcpBodyDecoding = "auto" | "structured" | "raw";

/**
 * Context passed to {@link WebSocketActionRouterOptions.onError}.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface WebSocketActionRouterErrorContext {
	/** Resolved action name, or `undefined` when the frame could not be routed. */
	action?: string;
	/** Raw frame body delivered by `WebSocketService`. */
	rawData: string;
	/** PCP header fields when received on a PCP socket. */
	pcpFields?: Record<string, string>;
}

/**
 * Action handler signature registered on {@link WebSocketActionRouter}.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type ActionHandler<T = unknown> = (data: T, pcpFields?: Record<string, string>) => void;

interface ActionRegistration {
	handler: ActionHandler<never>;
	dispatch: ActionHandler;
}

/**
 * Configuration options for {@link WebSocketActionRouter}.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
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
	/**
	 * How inbound PCP bodies are decoded before reaching handlers. Defaults to
	 * `"auto"`. Ignored in plain (non-PCP) mode, where frames are always parsed
	 * as `{ action, data }` JSON envelopes. See {@link PcpBodyDecoding}.
	 *
	 * @since 0.1.0
	 */
	pcpBodyDecoding?: PcpBodyDecoding;
	/**
	 * Optional callback invoked when a routed frame's action has no registered
	 * handler. Useful for telemetry or diagnostics.
	 *
	 * @since 0.1.0
	 */
	onUnhandledAction?: (action: string, data: unknown, pcpFields?: Record<string, string>) => void;
	/**
	 * Optional callback invoked when a frame cannot be routed (missing action
	 * header or malformed plain envelope), fails schema validation, or a
	 * handler throws.
	 *
	 * Providing `onError` suppresses the default `logger.warning` for
	 * unroutable frames; parser failures and handler throws still log via
	 * `logger.error` in addition to invoking `onError`.
	 *
	 * @since 0.1.0
	 */
	onError?: (error: unknown, context: WebSocketActionRouterErrorContext) => void;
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
 *   field (default `"action"`), payload in the body decoded per
 *   {@link PcpBodyDecoding}, and all PCP headers forwarded as the second
 *   handler argument.
 * - Plain mode: `{ action, data }` JSON envelope in the body.
 *
 * Action names are matched verbatim. No case folding, no whitespace
 * normalization. The empty string is a legal action name (PCP v1.0 spec
 * permits empty `field-value`). Multiple handlers may subscribe to the same
 * action name (e.g. sibling views in a FlexibleColumnLayout); each registration
 * returns an unsubscribe function.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketActionRouter extends BaseObject {
	private readonly _service: WebSocketService;
	private readonly _registry: Map<string, Set<ActionRegistration>> = new Map();
	private readonly _onMessageBound: (event: WebSocketService$MessageEvent) => void;
	private readonly _actionHeader: string;
	private readonly _pcpBodyDecoding: PcpBodyDecoding;
	private readonly _onUnhandledAction?: (
		action: string,
		data: unknown,
		pcpFields?: Record<string, string>,
	) => void;
	private readonly _onError?: (
		error: unknown,
		context: WebSocketActionRouterErrorContext,
	) => void;
	private _destroyed = false;

	/**
	 * Composes the router with the given transport. Attaches the internal
	 * `message` listener immediately. Call {@link destroy} to detach it when done.
	 *
	 * @param service - the underlying transport.
	 * @param options - optional router configuration.
	 */
	constructor(service: WebSocketService, options?: WebSocketActionRouterOptions) {
		super();
		this._service = service;
		this._actionHeader = options?.actionHeader ?? DEFAULT_ACTION_HEADER;
		this._pcpBodyDecoding = options?.pcpBodyDecoding ?? "auto";
		this._onUnhandledAction = options?.onUnhandledAction;
		this._onError = options?.onError;
		this._onMessageBound = this._onMessage.bind(this);
		this._service.attachMessage(this._onMessageBound);
	}

	/**
	 * Registers a handler for the given action name, with `parse` checking
	 * every payload before the handler sees it. The handler's parameter type
	 * is inferred from `parse`, and in PCP mode the full `pcpFields` map is
	 * passed as the second argument. When `parse` rejects a payload (a Standard
	 * Schema reports issues, or the function throws) the frame is logged as
	 * an error (and reported to `onError` if configured) and the handler is
	 * skipped. Both Standard Schemas and parser functions must run
	 * synchronously; an asynchronous schema or function returning a thenable is
	 * refused with a `TypeError`, logged, reported to `onError`, and skipped
	 * the same way.
	 *
	 * Multiple handlers can be registered for the same action name; they run in
	 * registration order and are isolated from each other's errors. Registering
	 * the same handler function twice creates two distinct registrations (both
	 * invoked per frame); the returned unsubscribe removes only its own entry.
	 *
	 * Async handlers must catch their own rejections. The router invokes the
	 * handler synchronously and does not await its return value; a handler
	 * that returns a rejected promise will surface as an unhandled rejection
	 * in the browser console.
	 *
	 * @returns An idempotent unsubscribe function that removes this registration.
	 *
	 * @example
	 * const unsub = router.registerAction("ORDER_UPDATE", OrderUpdate, (update, pcpFields) => {
	 *   // `update` is typed and validated by the OrderUpdate schema
	 * });
	 */
	public registerAction<P extends Parser>(
		actionName: string,
		parse: P,
		handler: ActionHandler<ParserOutput<P>>,
	): () => void;
	/**
	 * Registers a handler for the given action name. When an inbound frame's
	 * decoded action matches, the handler is invoked with the decoded payload
	 * as `unknown` and (in PCP mode) the `pcpFields` map as the second argument;
	 * narrow the payload inside the handler, or pass a `parse` step.
	 *
	 * @returns An idempotent unsubscribe function that removes this registration.
	 */
	public registerAction(actionName: string, handler: ActionHandler): () => void;
	public registerAction(
		actionName: string,
		parseOrHandler: Parser | ActionHandler,
		handler?: ActionHandler,
	): () => void {
		if (this._destroyed) {
			logger.warning(
				"WebSocketActionRouter.registerAction: called after destroy(); ignoring",
			);
			return () => {};
		}
		let registration: ActionRegistration;
		if (handler === undefined) {
			const fn = parseOrHandler as ActionHandler;
			registration = { handler: fn, dispatch: fn };
		} else {
			const parse = parseOrHandler as Parser;
			const label = `WebSocketActionRouter: action "${actionName}"`;
			registration = {
				handler,
				dispatch: (data, pcpFields) => handler(runParser(parse, data, label), pcpFields),
			};
		}
		let entries = this._registry.get(actionName);
		if (!entries) {
			entries = new Set();
			this._registry.set(actionName, entries);
		}
		entries.add(registration);
		return () => {
			const current = this._registry.get(actionName);
			if (!current) return;
			current.delete(registration);
			if (current.size === 0) this._registry.delete(actionName);
		};
	}

	/**
	 * Removes all registrations matching `handler` for `actionName`.
	 * No-op if not registered.
	 *
	 * `handler` is required to prevent a view's `onExit` from accidentally
	 * wiping sibling views' subscriptions on a shared component-scoped router.
	 * For explicit bulk removal, use {@link unregisterAllActions}.
	 *
	 * `handler` is typed `ActionHandler<never>` so typed handlers registered via
	 * `registerAction(name, parse, handler)` can be passed without a cast
	 * (function parameters are contravariant).
	 */
	public unregisterAction(actionName: string, handler: ActionHandler<never>): void {
		const entries = this._registry.get(actionName);
		if (!entries) return;
		for (const entry of entries) {
			if (entry.handler === handler) {
				entries.delete(entry);
			}
		}
		if (entries.size === 0) this._registry.delete(actionName);
	}

	/**
	 * Removes all handlers registered for `actionName`, or clears the entire
	 * action registry when `actionName` is omitted. No-op if nothing matches.
	 *
	 * @param actionName - Optional action name to clear; omit to clear all actions
	 * @since 0.1.0
	 */
	public unregisterAllActions(actionName?: string): void {
		if (actionName === undefined) {
			this._registry.clear();
			return;
		}
		this._registry.delete(actionName);
	}

	/**
	 * Sends an action-routed frame. Picks the wire format based on the
	 * underlying socket type:
	 *
	 * - PCP mode: `data` is JSON-serialized into the body, `action` is emitted
	 *   in the configured `actionHeader` PCP custom header field (default
	 *   `"action"`), merged with any extra `pcpFields` (`actionHeader` always
	 *   takes precedence). `data === undefined` (or non-JSON-serializable
	 *   values whose `JSON.stringify` returns `undefined`) sends an empty body.
	 * - Plain mode: emits the `{ action, data }` JSON envelope as the body.
	 *   Passing `pcpFields` on a plain WebSocket logs a warning and ignores
	 *   them (the payload is still sent).
	 *
	 * On a plain (non-PCP) socket, `data === undefined` results in
	 * `JSON.stringify({ action })` (the `data` key is dropped entirely),
	 * so the receiving peer sees `data: undefined`. To send an explicit
	 * null body cross-mode, pass `null` rather than `undefined`.
	 *
	 * `JSON.stringify` failures (e.g. circular payloads) are caught and
	 * logged. The frame is dropped and `false` is returned rather than throwing.
	 * Calls after {@link destroy} log a warning and return `false`.
	 *
	 * @returns `true` if the frame was sent on an open socket, `false` otherwise.
	 */
	public sendAction(action: string, data?: unknown, pcpFields?: Record<string, string>): boolean {
		if (this._destroyed) {
			logger.warning("WebSocketActionRouter.sendAction: called after destroy(); ignoring");
			return false;
		}
		try {
			if (this._service.isPCP()) {
				const body = data === undefined ? "" : (JSON.stringify(data) ?? "");
				return this._service.send(body, { ...pcpFields, [this._actionHeader]: action });
			}
			if (pcpFields !== undefined) {
				logger.warning(
					"WebSocketActionRouter.sendAction: pcpFields ignored on a plain WebSocket (no header channel)",
				);
			}
			return this._service.send(JSON.stringify({ action, data }));
		} catch (error) {
			logger.error(
				`WebSocketActionRouter.sendAction: failed to encode frame for action "${action}"`,
				error instanceof Error ? error.message : String(error),
			);
			return false;
		}
	}

	/**
	 * Returns whether {@link destroy} has been called on this router.
	 *
	 * @returns `true` once `destroy()` was called
	 * @since 0.1.0
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Detaches the internal `message` listener from the composed service (when
	 * it has not already been destroyed), clears the action registry, and tears
	 * down the BaseObject. Does not close or destroy the underlying
	 * {@link WebSocketService}. Idempotent.
	 */
	override destroy(): void {
		if (this._destroyed) return;
		this._destroyed = true;
		if (!this._service.isDestroyed()) {
			this._service.detachMessage(this._onMessageBound);
		}
		this._registry.clear();
		super.destroy();
	}

	private _notifyError(error: unknown, context: WebSocketActionRouterErrorContext): void {
		if (!this._onError) return;
		try {
			this._onError(error, context);
		} catch (hookError) {
			logger.error(
				"WebSocketActionRouter: onError hook threw",
				hookError instanceof Error ? hookError.message : String(hookError),
			);
		}
	}

	private _notifyUnhandled(
		action: string,
		payload: unknown,
		pcpFields?: Record<string, string>,
	): void {
		if (!this._onUnhandledAction) return;
		try {
			this._onUnhandledAction(action, payload, pcpFields);
		} catch (hookError) {
			logger.error(
				"WebSocketActionRouter: onUnhandledAction hook threw",
				hookError instanceof Error ? hookError.message : String(hookError),
			);
		}
	}

	private _decodeFrame(
		data: string,
		pcpFields?: Record<string, string>,
	): { action: string; payload: unknown } | null {
		if (pcpFields !== undefined) {
			const headerAction = pcpFields[this._actionHeader];
			if (typeof headerAction !== "string") return null;
			return { action: headerAction, payload: decodePcpBody(data, this._pcpBodyDecoding) };
		}
		const decoded = parseEnvelope(data);
		return decoded === null ? null : { action: decoded.action, payload: decoded.data };
	}

	private _onMessage(event: WebSocketService$MessageEvent): void {
		if (this._destroyed) return;
		const params = event.getParameters();
		const data = params.data;
		const pcpFields = params.pcpFields;

		const decoded = this._decodeFrame(data, pcpFields);
		if (decoded === null) {
			const error = new Error(
				"WebSocketActionRouter: frame could not be routed (missing or invalid action)",
			);
			if (!this._onError) {
				logger.warning(error.message);
			}
			this._notifyError(error, { rawData: data, pcpFields });
			return;
		}

		const { action, payload } = decoded;
		const entries = this._registry.get(action);
		if (!entries || entries.size === 0) {
			this._notifyUnhandled(action, payload, pcpFields);
			return;
		}

		// Isolate handler and parse failures: an uncaught throw must not abort
		// sibling handlers for this action or the service's fireEvent loop.
		for (const entry of Array.from(entries)) {
			if (this._destroyed) return;
			if (this._registry.get(action)?.has(entry) !== true) continue;
			try {
				entry.dispatch(payload, pcpFields);
			} catch (error) {
				logger.error(
					`WebSocketActionRouter: action "${action}" was not handled`,
					error instanceof Error ? error.message : String(error),
				);
				this._notifyError(error, { action, rawData: data, pcpFields });
			}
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
 * Decodes a PCP frame body according to the configured {@link PcpBodyDecoding}
 * strategy. Empty body always yields `undefined`.
 */
function decodePcpBody(rawData: string, mode: PcpBodyDecoding): unknown {
	if (rawData.length === 0) return undefined;
	if (mode === "raw") return rawData;
	if (mode === "structured" && !/^[ \t\n\r]*[{[]/.test(rawData)) {
		return rawData;
	}
	try {
		return JSON.parse(rawData);
	} catch {
		return rawData;
	}
}
