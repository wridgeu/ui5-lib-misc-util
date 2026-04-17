import Log from "sap/base/Log";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import ReadyState from "sap/ui/core/ws/ReadyState";
import UI5WebSocket from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";
import type { WebSocket$CloseEvent, WebSocket$MessageEvent } from "sap/ui/core/ws/WebSocket";
import RetryStrategy from "./RetryStrategy";
import WebSocketEventFacade from "./WebSocketEventFacade";
import type {
	ActionHandler,
	MessageParser,
	ParsedMessage,
	WebSocketRetryMaxAttemptsReachedEventParameters,
	WebSocketRetryScheduledEventParameters,
	WebSocketServiceEventMap,
} from "./types";

const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketService");

/**
 * Main WebSocket service with action registry, exponential-backoff reconnection,
 * and a typed event facade.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketService extends EventProvider {
	private _socket: UI5WebSocket | null = null;
	private _closed = false;
	private _connectionUrl = "";
	private _usePCP = false;
	private readonly _retryStrategy: RetryStrategy;
	private readonly _eventFacade: WebSocketEventFacade;
	private readonly _actionRegistry: Map<string, ActionHandler> = new Map();
	private _messageParser: MessageParser;

	constructor() {
		super();
		this._retryStrategy = new RetryStrategy();
		this._eventFacade = new WebSocketEventFacade(this);
		this._messageParser = this._defaultMessageParser.bind(this);

		// Forward retry events through this service. RetryStrategy's events are
		// untyped EventProvider events, so we cast the forwarded parameters to
		// the typed shapes declared in WebSocketServiceEventMap at this boundary.
		this._retryStrategy.attachEvent("scheduled", (event: Event) => {
			this._fire(
				"retryScheduled",
				event.getParameters() as WebSocketRetryScheduledEventParameters,
			);
		});
		this._retryStrategy.attachEvent("maxAttemptsReached", (event: Event) => {
			this._fire(
				"retryMaxAttemptsReached",
				event.getParameters() as WebSocketRetryMaxAttemptsReachedEventParameters,
			);
		});
		this._retryStrategy.attachEvent("reset", () => {
			this._fire("retryReset", {});
		});
	}

	/**
	 * Typed wrapper around {@link EventProvider#fireEvent}. Using this helper
	 * instead of `fireEvent` directly means the event name and the parameter
	 * shape are both checked against {@link WebSocketServiceEventMap} at
	 * compile time, catching typos and drift.
	 */
	private _fire<K extends keyof WebSocketServiceEventMap>(
		eventType: K,
		params: WebSocketServiceEventMap[K],
	): void {
		this.fireEvent(eventType, params);
	}

	/**
	 * Establishes a WebSocket connection to the given URL.
	 * If a connection already exists, this method returns without creating a new one.
	 *
	 * @param url - The WebSocket server URL
	 * @param usePCP - When true, creates a SapPcpWebSocket instead of a plain WebSocket
	 *
	 * @example
	 * const ws = new WebSocketService();
	 * ws.setupConnection("/ws/notifications");
	 *
	 * // With SAP Push Channel Protocol
	 * ws.setupConnection("/sap/bc/apc/sap/my_channel", true);
	 */
	public setupConnection(url: string, usePCP?: boolean): void {
		if (this._socket !== null) {
			return;
		}

		this._closed = false;
		this._connectionUrl = url;
		this._usePCP = usePCP ?? false;

		try {
			if (usePCP) {
				this._socket = new SapPcpWebSocket(url, [SapPcpWebSocket.SUPPORTED_PROTOCOLS.v10]);
			} else {
				this._socket = new UI5WebSocket(url);
			}
		} catch (error) {
			logger.error(
				"WebSocketService.setupConnection: failed to create WebSocket",
				error instanceof Error ? error.message : String(error),
			);
			this._socket = null;
			return;
		}

		this._socket.attachOpen(this._onOpen, this);
		this._socket.attachError(this._onError, this);
		this._socket.attachClose(this._onClose, this);
		this._socket.attachMessage(this._onMessage, this);
	}

	/**
	 * Returns whether a socket connection is currently established (OPEN state).
	 */
	public isConnected(): boolean {
		if (this._socket === null) {
			return false;
		}
		return this._socket.getReadyState() === ReadyState.OPEN;
	}

	/**
	 * Sends a payload string over the WebSocket connection.
	 */
	public send(payload: string): void {
		if (this._socket === null) {
			logger.warning("WebSocketService.send: no active connection");
			return;
		}
		this._socket.send(payload);
	}

	/**
	 * Cancels any pending reconnect, closes the socket, and releases the reference.
	 */
	public close(): void {
		this._closed = true;
		this._retryStrategy.cancel();
		if (this._socket !== null) {
			this._socket.close();
			this._socket = null;
		}
	}

	/**
	 * Returns the event facade for attaching/detaching events on this service.
	 */
	public getEventingFacade(): WebSocketEventFacade {
		return this._eventFacade;
	}

	/**
	 * Registers a handler for the given action name.
	 * When a message with a matching action is received, the handler is invoked
	 * directly instead of firing the generic "message" event.
	 *
	 * @param actionName - The action identifier to match in incoming messages
	 * @param handler - The callback invoked with the message data
	 *
	 * @example
	 * ws.registerAction("ORDER_UPDATE", (data) => {
	 *   // data is the parsed payload for this action
	 *   model.refresh();
	 * });
	 */
	public registerAction(actionName: string, handler: ActionHandler): void {
		this._actionRegistry.set(actionName, handler);
	}

	/**
	 * Removes a previously registered action handler.
	 *
	 * @param actionName - The action identifier to unregister
	 */
	public unregisterAction(actionName: string): void {
		this._actionRegistry.delete(actionName);
	}

	/**
	 * Replaces the message parser used to decode incoming WebSocket frames.
	 *
	 * @param parser - A function that transforms raw message data into a ParsedMessage or null
	 */
	public setMessageParser(parser: MessageParser): void {
		this._messageParser = parser;
	}

	override destroy(): void {
		this.close();
		this._retryStrategy.destroy();
		this._eventFacade.destroy();
		super.destroy();
	}

	// ---------------------------------------------------------------------------
	// Internal socket event handlers
	// ---------------------------------------------------------------------------

	private _onOpen(): void {
		this._fire("open", {});
		this._retryStrategy.reset();
	}

	private _onError(): void {
		this._fire("error", {});
	}

	private _onClose(event: WebSocket$CloseEvent): void {
		this._socket = null;
		if (this._closed) {
			this._fire("close", { code: undefined });
			return;
		}
		const params = event.getParameters() as { code?: string };
		const code = params.code !== undefined ? Number(params.code) : undefined;
		this._fire("close", { code });

		if (code !== 1000) {
			const scheduled = this._retryStrategy.schedule(() => {
				if (this._closed) return;
				logger.info("WebSocketService: reconnect attempt");
				this._socket = null;
				this.setupConnection(this._connectionUrl, this._usePCP);
			});
			if (!scheduled) {
				logger.warning("WebSocketService: max reconnect attempts reached, giving up");
			}
		}
	}

	private _onMessage(event: WebSocket$MessageEvent): void {
		// Drop frames that arrive after close() / destroy(): the user has
		// signalled they no longer want events, the underlying socket may be
		// gone, and any downstream handler that calls back into send() would
		// fail. Gate on `_closed` (the user-intent signal set by close())
		// rather than on `_socket === null`, so unit tests that exercise
		// `_onMessage` directly without going through setupConnection() are
		// not blocked.
		if (this._closed) return;

		const params = event.getParameters() as {
			data?: string;
			pcpFields?: Record<string, unknown>;
		};
		const rawData = params.data ?? "";
		const pcpFields = params.pcpFields;

		// Native PCP: when the underlying socket is a SapPcpWebSocket, the
		// headers arrive as a separate `pcpFields` event parameter and the
		// body is the raw body, not JSON. Short-circuit before the parser,
		// which only knows how to unwrap a JSON envelope.
		let parsed: ParsedMessage | null = null;
		if (pcpFields && typeof pcpFields.action === "string") {
			parsed = { action: pcpFields.action, data: rawData };
		} else {
			parsed = this._messageParser(rawData);
		}

		if (parsed !== null) {
			const handler = this._actionRegistry.get(parsed.action);
			if (handler !== undefined) {
				handler(parsed.data);
				return;
			}
		}

		this._fire("message", { data: rawData, parsed });
	}

	// ---------------------------------------------------------------------------
	// Default message parser
	// ---------------------------------------------------------------------------

	private _defaultMessageParser(rawData: string): ParsedMessage | null {
		// Cheap smoke test before allocating a JSON.parse exception on every
		// plain-text body: only JSON-envelope frames start with `{`.
		if (rawData.length === 0 || rawData.charAt(0) !== "{") return null;
		try {
			const parsedJson = JSON.parse(rawData) as Record<string, unknown>;
			const pcpFields = parsedJson?.pcpFields as Record<string, unknown> | undefined;
			const action =
				(pcpFields?.action as string | undefined) ??
				(parsedJson?.action as string | undefined);
			if (!action) return null;
			return { action, data: (parsedJson.data as unknown) ?? parsedJson };
		} catch {
			return null;
		}
	}
}
