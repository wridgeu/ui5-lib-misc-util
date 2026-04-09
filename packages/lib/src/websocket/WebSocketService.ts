import Log from "sap/base/Log";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import ReadyState from "sap/ui/core/ws/ReadyState";
import UI5WebSocket from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";
import type { WebSocket$CloseEvent, WebSocket$MessageEvent } from "sap/ui/core/ws/WebSocket";
import RetryStrategy from "./RetryStrategy";
import WebSocketEventFacade from "./WebSocketEventFacade";
import type { ActionHandler, MessageParser, ParsedMessage } from "./types";

const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketService");

/**
 * Main WebSocket service with action registry, exponential-backoff reconnection,
 * and a typed event facade.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketService extends EventProvider {
	private socket: UI5WebSocket | null = null;
	private closed = false;
	private connectionUrl = "";
	private usePCP = false;
	private readonly retryStrategy: RetryStrategy;
	private readonly eventFacade: WebSocketEventFacade;
	private readonly actionRegistry: Map<string, ActionHandler> = new Map();
	private messageParser: MessageParser;

	constructor() {
		super();
		this.retryStrategy = new RetryStrategy();
		this.eventFacade = new WebSocketEventFacade(this);
		this.messageParser = this.defaultMessageParser.bind(this);

		// Forward retry events through this service
		this.retryStrategy.attachEvent("scheduled", (event: Event) => {
			this.fireEvent("retryScheduled", event.getParameters());
		});
		this.retryStrategy.attachEvent("maxAttemptsReached", (event: Event) => {
			this.fireEvent("retryMaxAttemptsReached", event.getParameters());
		});
		this.retryStrategy.attachEvent("reset", () => {
			this.fireEvent("retryReset");
		});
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
		if (this.socket !== null) {
			return;
		}

		this.closed = false;
		this.connectionUrl = url;
		this.usePCP = usePCP ?? false;

		try {
			if (usePCP) {
				this.socket = new SapPcpWebSocket(url, [SapPcpWebSocket.SUPPORTED_PROTOCOLS.v10]);
			} else {
				this.socket = new UI5WebSocket(url);
			}
		} catch (error) {
			logger.error(
				"WebSocketService.setupConnection: failed to create WebSocket",
				error instanceof Error ? error.message : String(error),
			);
			this.socket = null;
			return;
		}

		this.socket.attachOpen(this._onOpen, this);
		this.socket.attachError(this._onError, this);
		this.socket.attachClose(this._onClose, this);
		this.socket.attachMessage(this._onMessage, this);
	}

	/**
	 * Returns whether a socket connection is currently established (OPEN state).
	 */
	public isConnected(): boolean {
		if (this.socket === null) {
			return false;
		}
		return this.socket.getReadyState() === ReadyState.OPEN;
	}

	/**
	 * Sends a payload string over the WebSocket connection.
	 */
	public send(payload: string): void {
		if (this.socket === null) {
			logger.warning("WebSocketService.send: no active connection");
			return;
		}
		this.socket.send(payload);
	}

	/**
	 * Cancels any pending reconnect, closes the socket, and releases the reference.
	 */
	public close(): void {
		this.closed = true;
		this.retryStrategy.cancel();
		if (this.socket !== null) {
			this.socket.close();
			this.socket = null;
		}
	}

	/**
	 * Returns the event facade for attaching/detaching events on this service.
	 */
	public getEventingFacade(): WebSocketEventFacade {
		return this.eventFacade;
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
		this.actionRegistry.set(actionName, handler);
	}

	/**
	 * Removes a previously registered action handler.
	 *
	 * @param actionName - The action identifier to unregister
	 */
	public unregisterAction(actionName: string): void {
		this.actionRegistry.delete(actionName);
	}

	/**
	 * Replaces the message parser used to decode incoming WebSocket frames.
	 *
	 * @param parser - A function that transforms raw message data into a ParsedMessage or null
	 */
	public setMessageParser(parser: MessageParser): void {
		this.messageParser = parser;
	}

	override destroy(): void {
		this.close();
		this.retryStrategy.destroy();
		this.eventFacade.destroy();
		super.destroy();
	}

	// ---------------------------------------------------------------------------
	// Internal socket event handlers
	// ---------------------------------------------------------------------------

	private _onOpen(): void {
		this.fireEvent("open");
		this.retryStrategy.reset();
	}

	private _onError(): void {
		this.fireEvent("error");
	}

	private _onClose(event: WebSocket$CloseEvent): void {
		this.socket = null;
		if (this.closed) {
			this.fireEvent("close", { code: undefined });
			return;
		}
		const params = event.getParameters() as { code?: string };
		const code = params.code !== undefined ? Number(params.code) : undefined;
		this.fireEvent("close", { code });

		if (code !== 1000) {
			const scheduled = this.retryStrategy.schedule(() => {
				if (this.closed) return;
				logger.info("WebSocketService: reconnect attempt");
				this.socket = null;
				this.setupConnection(this.connectionUrl, this.usePCP);
			});
			if (!scheduled) {
				logger.warning("WebSocketService: max reconnect attempts reached, giving up");
			}
		}
	}

	private _onMessage(event: WebSocket$MessageEvent): void {
		const params = event.getParameters() as { data?: string };
		const rawData = params.data ?? "";
		const parsed: ParsedMessage | null = this.messageParser(rawData);

		if (parsed !== null) {
			const handler = this.actionRegistry.get(parsed.action);
			if (handler !== undefined) {
				handler(parsed.data);
				return;
			}
		}

		this.fireEvent("message", { data: rawData, parsed });
	}

	// ---------------------------------------------------------------------------
	// Default message parser
	// ---------------------------------------------------------------------------

	private defaultMessageParser(rawData: string): ParsedMessage | null {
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
