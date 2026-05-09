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
	 * Registers a handler for the given action name. When an inbound frame's
	 * decoded action matches, the handler is invoked with the decoded payload.
	 * Re-registering the same name silently replaces the previous handler.
	 *
	 * The optional type parameter `T` narrows the handler's `data` parameter
	 * at the call site so callers do not have to cast the `unknown` payload
	 * inside the handler. It is a compile-time convenience; at runtime the
	 * data still comes straight from the wire, so callers are responsible for
	 * the shape they assert.
	 *
	 * Async handlers must catch their own rejections. The router invokes the
	 * handler synchronously and does not await its return value; a handler
	 * that returns a rejected promise will surface as an unhandled rejection
	 * in the browser console.
	 */
	public registerAction<T = unknown>(actionName: string, handler: (data: T) => void): void {
		this._registry.set(actionName, handler as (data: unknown) => void);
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

		// Isolate handler failures from the dispatch path: a throwing consumer
		// handler should not interrupt UI5's event machinery or prevent
		// sibling listeners from running on future frames.
		try {
			handler(payload);
		} catch (error) {
			logger.error(
				`WebSocketActionRouter: action handler for "${action}" threw`,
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
	// RFC 8259 §2: insignificant whitespace is space, tab, LF, CR. Skip any
	// leading whitespace before checking the first significant character.
	let i = 0;
	while (i < rawData.length) {
		const ch = rawData.charAt(i);
		if (ch !== " " && ch !== "\t" && ch !== "\n" && ch !== "\r") break;
		i++;
	}
	if (i === rawData.length || rawData.charAt(i) !== "{") return null;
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
