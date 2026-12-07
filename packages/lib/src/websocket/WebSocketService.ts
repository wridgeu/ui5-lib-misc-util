import Log from "sap/base/Log";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import ReadyState from "sap/ui/core/ws/ReadyState";
import UI5WebSocket, {
	type WebSocket$CloseEvent,
	type WebSocket$MessageEvent,
} from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";
import RetryStrategy, { type RetryStrategyOptions } from "./RetryStrategy";

const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketService");

function nonNegativeFiniteOr(name: string, value: number | undefined, fallback: number): number {
	if (value === undefined) return fallback;
	if (Number.isFinite(value) && value >= 0) return value;
	logger.warning(
		`WebSocketService: invalid ${name} (${String(value)}); falling back to default ${fallback}`,
	);
	return fallback;
}

/**
 * Configuration for {@link WebSocketService}. Extends {@link RetryStrategyOptions}
 * with WebSocket-service-specific orchestration knobs; retry-algorithm fields
 * are forwarded to the internal retry strategy.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface WebSocketServiceOptions extends RetryStrategyOptions {
	/**
	 * Minimum time in ms a connection must stay open before its successful open
	 * is considered "stable" and the retry counter is reset to zero. Connections
	 * that close before this threshold are treated as failed reconnect attempts
	 * (counter accumulates toward `maxAttempts`). Default: 1000.
	 *
	 * Set to `0` to reset on every open instead; this is
	 * almost never what you want for production use, but can be useful for
	 * test scenarios that don't tolerate the deferred reset.
	 */
	stabilityThreshold?: number;
	/**
	 * Heartbeat probe interval in ms. Default `0` disables periodic
	 * `heartbeatProbe` events (and the default `2 * heartbeatInterval`
	 * watchdog). Set `heartbeatTimeout > 0` with `heartbeatInterval: 0` to arm
	 * a server-push-only watchdog without probes. When `heartbeatInterval > 0`,
	 * the service fires a `heartbeatProbe` event every interval while a socket
	 * is OPEN so consumers can send their own ping payload, and arms an
	 * inbound-message-driven watchdog that expires when no frame arrives within
	 * {@link heartbeatTimeout}.
	 */
	heartbeatInterval?: number;
	/**
	 * Watchdog deadline in ms before declaring the connection stalled. When
	 * 0/unset, defaults to `2 * heartbeatInterval` (note: passing `0` does not
	 * disable the watchdog when `heartbeatInterval > 0`). Counted from the last
	 * inbound frame, not from the probe, so when `heartbeatInterval > 0` it
	 * should exceed `heartbeatInterval` plus the probe's round-trip time;
	 * passing `0 < heartbeatTimeout <= heartbeatInterval` logs a warning. When
	 * `heartbeatInterval` is 0 and `heartbeatTimeout > 0`, arms a server-push-only
	 * watchdog without firing `heartbeatProbe`.
	 */
	heartbeatTimeout?: number;
	/**
	 * When `true`, listens to `window` `"online"` events and immediately resets
	 * retry backoff (including exhausted state) and reconnects if the socket is
	 * currently disconnected and was not manually closed via {@link WebSocketService.close}.
	 * Resume is also skipped when `maxAttempts` is `0`, after a normal server
	 * close (code `1000`), or while a `beforeReconnect` hook is already in
	 * flight. Default: `false`.
	 *
	 * @since 0.1.0
	 */
	reconnectOnOnline?: boolean;
	/**
	 * When `true`, listens to `document` `"visibilitychange"` events and
	 * immediately resets retry backoff and reconnects when the page becomes
	 * visible again while disconnected (and not manually closed). Useful for
	 * rugged warehouse tablets / handheld scanners waking from sleep. Resume is
	 * also skipped when `maxAttempts` is `0`, after a normal server close
	 * (code `1000`), or while a `beforeReconnect` hook is already in flight.
	 * Default: `false`.
	 *
	 * @since 0.1.0
	 */
	reconnectOnVisible?: boolean;
	/**
	 * Optional hook invoked before each automatic reconnect attempt (scheduled
	 * retry or network/visibility resume). Does not run for manual
	 * {@link WebSocketService.setupConnection} or {@link WebSocketService.reconnect}
	 * calls. Use this to refresh an expired SAP ICM/SSO session or CSRF token
	 * before reconnecting to `/sap/bc/apc/sap/...`.
	 *
	 * Resolve `false` or throw/reject to abort this attempt and schedule the
	 * next retry (consuming a retry attempt toward `maxAttempts`). Resolve
	 * `true` or `undefined` to proceed with opening the socket.
	 *
	 * @since 0.1.0
	 */
	beforeReconnect?: () => Promise<boolean | void> | boolean | void;
}

/**
 * Parameters of the `close` event fired by WebSocketService.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface WebSocketService$CloseEventParameters {
	/** Close code reported by the underlying socket, or `undefined` on manual close, `destroy()`, or heartbeat watchdog expiry. */
	code: number | undefined;
	/**
	 * Why the connection closed:
	 * - `"manual"` — closed via {@link WebSocketService.close} or {@link WebSocketService.destroy}
	 * - `"watchdog"` — detached because the heartbeat watchdog expired
	 * - `"socket"` — closed by the underlying socket (server or transport)
	 *
	 * @since 0.1.0
	 */
	reason?: "manual" | "watchdog" | "socket";
}

/**
 * Parameters of the `message` event fired by WebSocketService for **every**
 * inbound frame. The transport layer does not parse the body or inspect any
 * routing identifier; consumers wanting action dispatch should compose a
 * {@link WebSocketActionRouter} on top.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface WebSocketService$MessageEventParameters {
	/** Raw message body as delivered by the underlying socket. */
	data: string;
	/**
	 * PCP custom header fields when the underlying socket is a
	 * {@link SapPcpWebSocket}; `undefined` on a plain `WebSocket`. Per PCP v1.0
	 * BNF, field values are always UTF-8 strings.
	 */
	pcpFields?: Record<string, string>;
}

/**
 * Parameters of the `retryScheduled` event fired when a reconnect attempt is queued.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface WebSocketService$RetryScheduledEventParameters {
	/** 1-based attempt counter for the retry that was just scheduled. */
	attempt: number;
	/** Delay in ms (including jitter) before the scheduled retry will run. */
	delay: number;
}

/**
 * Parameters of the `retryMaxAttemptsReached` event fired when retry attempts are exhausted.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface WebSocketService$RetryMaxAttemptsReachedEventParameters {
	/** Total number of attempts made before giving up. */
	attempts: number;
}

/**
 * Event map for WebSocketService. Keys are event names, values are the
 * parameter shapes. Single source of truth for the typed eventing surface
 * used by the hand-written `attachX` / `detachX` / `fireX` wrappers below.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface WebSocketServiceEventMap {
	open: object;
	error: object;
	close: WebSocketService$CloseEventParameters;
	message: WebSocketService$MessageEventParameters;
	retryScheduled: WebSocketService$RetryScheduledEventParameters;
	retryMaxAttemptsReached: WebSocketService$RetryMaxAttemptsReachedEventParameters;
	retryReset: object;
	heartbeatProbe: object;
}

/**
 * The `open` event fired when a WebSocket connection is established.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$OpenEvent = Event<WebSocketServiceEventMap["open"]>;

/**
 * The `error` event fired when the underlying socket reports an error.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$ErrorEvent = Event<WebSocketServiceEventMap["error"]>;

/**
 * The `close` event fired when the connection closes (any reason).
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$CloseEvent = Event<WebSocketService$CloseEventParameters>;

/**
 * The `message` event fired for every inbound frame (raw, no parsing).
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$MessageEvent = Event<WebSocketService$MessageEventParameters>;

/**
 * The `retryScheduled` event fired when a reconnect attempt is queued.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$RetryScheduledEvent =
	Event<WebSocketService$RetryScheduledEventParameters>;

/**
 * The `retryReset` event fired when the retry counter returns to zero.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$RetryResetEvent = Event<WebSocketServiceEventMap["retryReset"]>;

/**
 * The `retryMaxAttemptsReached` event fired once the retry strategy gives up.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$RetryMaxAttemptsReachedEvent =
	Event<WebSocketService$RetryMaxAttemptsReachedEventParameters>;

/**
 * The `heartbeatProbe` event fired every `heartbeatInterval` while OPEN.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export type WebSocketService$HeartbeatProbeEvent = Event<
	WebSocketServiceEventMap["heartbeatProbe"]
>;

/**
 * Transport-only WebSocket service: open, send, close, retry, lifecycle
 * events. No action routing, no JSON parsing, no envelope assumptions.
 *
 * For action dispatch, compose with {@link WebSocketActionRouter}. The router
 * subscribes to this service's `message` event (which fires for every frame)
 * and runs its own dispatch logic on top.
 *
 * Eventing: each event in {@link WebSocketServiceEventMap} has a typed
 * `attachX` / `detachX` wrapper. `fireX` wrappers exist as `protected` for
 * subclasses; consumers should never fire transport events on a service they
 * do not own. The inherited `attachEvent` / `detachEvent` / `attachEventOnce`
 * from EventProvider remain available as untyped escape hatches (use
 * `attachEventOnce("open", handler)` for once-semantics).
 *
 * Opt-in heartbeat: setting `heartbeatInterval > 0` fires periodic
 * `heartbeatProbe` events (consumers wire their own ping payload; the service
 * sends nothing on its own) and arms an inbound-message-driven watchdog, while
 * setting `heartbeatTimeout > 0` with `heartbeatInterval: 0` arms a
 * server-push-only watchdog without probes. When no frame arrives within
 * `heartbeatTimeout`, the watchdog detaches immediately, requests
 * `socket.close()` best-effort, fires
 * `close({ code: undefined, reason: "watchdog" })`, and schedules a reconnect.
 *
 * Lifecycle: call {@link destroy} in `Component.exit()` / `onExit()` to close
 * the socket, cancel pending timers, and remove global `online` /
 * `visibilitychange` listeners.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketService extends EventProvider {
	private _socket: UI5WebSocket | null = null;
	private _closed = false;
	private _serverClosedNormally = false;
	private _destroyed = false;
	private _connectionUrl = "";
	private _usePCP = false;
	private readonly _retryStrategy: RetryStrategy;
	private readonly _stabilityThreshold: number;
	private _stableTimer: ReturnType<typeof setTimeout> | null = null;
	private readonly _heartbeatInterval: number;
	private readonly _heartbeatTimeout: number;
	private _heartbeatTimer: ReturnType<typeof setInterval> | null = null;
	private _watchdogTimer: ReturnType<typeof setTimeout> | null = null;
	private _retrying = false;
	private _reconnecting = false;
	private _reconnectEpoch = 0;
	private readonly _beforeReconnect?: () => Promise<boolean | void> | boolean | void;
	private readonly _onOnlineBound: (() => void) | null = null;
	private readonly _onVisibilityChangeBound: (() => void) | null = null;

	/**
	 * @param settings - Optional overrides for the WebSocket service and its
	 *   internal retry strategy. Retry-algorithm fields are forwarded to
	 *   the strategy's constructor; defaults are `initialDelay 1000`,
	 *   `maxDelay 16000`, `maxAttempts 10`, `maxJitter 3000`,
	 *   `stabilityThreshold 1000`. Settings are constructor-time only and are
	 *   not reconfigurable mid-connection.
	 */
	constructor(settings?: WebSocketServiceOptions) {
		super();
		this._retryStrategy = new RetryStrategy(settings);
		this._stabilityThreshold = nonNegativeFiniteOr(
			"stabilityThreshold",
			settings?.stabilityThreshold,
			1000,
		);
		this._heartbeatInterval = nonNegativeFiniteOr(
			"heartbeatInterval",
			settings?.heartbeatInterval,
			0,
		);
		// On an idle channel the last frame is the reply to the probe at +N, so
		// the deadline needs one probe interval plus one reply window.
		const rawTimeout = nonNegativeFiniteOr("heartbeatTimeout", settings?.heartbeatTimeout, 0);
		this._heartbeatTimeout = rawTimeout > 0 ? rawTimeout : this._heartbeatInterval * 2;
		if (
			settings?.heartbeatTimeout !== undefined &&
			this._heartbeatInterval > 0 &&
			this._heartbeatTimeout <= this._heartbeatInterval
		) {
			logger.warning(
				`WebSocketService: heartbeatTimeout (${this._heartbeatTimeout}ms) should exceed heartbeatInterval (${this._heartbeatInterval}ms)`,
			);
		}
		this._beforeReconnect = settings?.beforeReconnect;
		this._onOnlineBound = this._attachOnlineListener(settings?.reconnectOnOnline);
		this._onVisibilityChangeBound = this._attachVisibilityListener(
			settings?.reconnectOnVisible,
		);

		// RetryStrategy's events are untyped; cast to the typed shapes at this boundary.
		this._retryStrategy.attachEvent("scheduled", (event: Event) => {
			this.fireRetryScheduled(
				event.getParameters() as WebSocketService$RetryScheduledEventParameters,
			);
		});
		this._retryStrategy.attachEvent("maxAttemptsReached", (event: Event) => {
			const params =
				event.getParameters() as WebSocketService$RetryMaxAttemptsReachedEventParameters;
			logger.warning(
				`WebSocketService: max reconnect attempts (${params.attempts}) reached, giving up`,
			);
			this.fireRetryMaxAttemptsReached(params);
		});
		this._retryStrategy.attachEvent("reset", () => {
			this.fireRetryReset({});
		});
	}

	private _attachOnlineListener(enabled: boolean | undefined): (() => void) | null {
		if (!enabled) return null;
		const listener = (): void => this._resumeFromNetworkEvent();
		window.addEventListener("online", listener);
		return listener;
	}

	private _attachVisibilityListener(enabled: boolean | undefined): (() => void) | null {
		if (!enabled) return null;
		const listener = (): void => {
			if (document.visibilityState === "visible") {
				this._resumeFromNetworkEvent();
			}
		};
		document.addEventListener("visibilitychange", listener);
		return listener;
	}

	/**
	 * Establishes a WebSocket connection to the given URL.
	 *
	 * External calls reset retry backoff and sticky exhaustion and invalidate
	 * any in-flight `beforeReconnect` hook. If constructing the underlying
	 * socket throws synchronously (e.g. malformed URL), `error` is fired and
	 * the retry path is scheduled automatically.
	 *
	 * When called while a socket is already bound, this method returns silently
	 * (with a `logger.warning`) without replacing the connection. To switch
	 * endpoints (URL or PCP toggle), call {@link close} first, then call this
	 * method again.
	 *
	 * @param url - The WebSocket server URL
	 * @param usePCP - When true, creates a SapPcpWebSocket instead of a plain WebSocket
	 *
	 * @example
	 * const ws = new WebSocketService();
	 * ws.setupConnection("/ws/notifications");
	 * ws.setupConnection("/sap/bc/apc/sap/my_channel", true);
	 */
	public setupConnection(url: string, usePCP?: boolean): void {
		// A call after destroy() would open a socket that nothing owns or closes.
		if (this._destroyed) {
			logger.warning(
				"WebSocketService.setupConnection: called after destroy(); refusing to open a new socket",
			);
			return;
		}
		if (this._socket !== null) {
			logger.warning(
				"WebSocketService.setupConnection: a socket is already bound; call close() first to switch endpoints",
			);
			return;
		}

		// An external setupConnection() call starts a fresh connection lifecycle:
		// invalidate any in-flight beforeReconnect hook, cancel pending timers,
		// and clear sticky exhaustion / backoff.
		if (!this._retrying) {
			const epoch = ++this._reconnectEpoch;
			this._reconnecting = false;
			this._retryStrategy.reset();
			// A synchronous retryReset listener may have closed/destroyed the service
			// or started another setupConnection(); re-check before opening a socket.
			if (this._reconnectEpoch !== epoch || this._destroyed || this._socket !== null) return;
		}

		this._closed = false;
		this._serverClosedNormally = false;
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
			this.fireError({});
			// An error listener may have called close() or bound a replacement
			// socket; either way there is nothing left to retry.
			if (this._closed || this._destroyed || this._socket !== null) return;
			// Construction failed (malformed URL, security error, etc). Drive the
			// retry path so consumers see the failure progress toward
			// retryMaxAttemptsReached instead of a silent dead chain.
			this._scheduleReconnect();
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
	 * Returns whether a socket connection is currently being established (CONNECTING state).
	 *
	 * @since 0.1.0
	 */
	public isConnecting(): boolean {
		return this._socket !== null && this._socket.getReadyState() === ReadyState.CONNECTING;
	}

	/**
	 * Returns whether the active socket is a SapPcpWebSocket. Used by
	 * {@link WebSocketActionRouter} to pick the wire format for action-routed
	 * sends; consumers can also use it to branch behavior. Returns `false` when
	 * no socket is bound (after construction or after `close()`).
	 */
	public isPCP(): boolean {
		return this._socket instanceof SapPcpWebSocket;
	}

	/**
	 * Returns whether {@link destroy} has been called on this service.
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Sends a raw payload over the WebSocket connection.
	 *
	 * `pcpFields` is forwarded to {@link SapPcpWebSocket.send} when the
	 * underlying socket is a PCP one, letting callers attach their own PCP
	 * custom header fields alongside the mandatory `pcp-action` /
	 * `pcp-body-type` headers. Plain `WebSocket` has no header channel;
	 * passing `pcpFields` on a plain socket logs a warning and drops them
	 * (the payload is still sent).
	 *
	 * No-ops with a warning and returns `false` when no socket is bound or the
	 * connection is not in the `OPEN` ready state.
	 *
	 * For action-routed sends, prefer {@link WebSocketActionRouter.sendAction}.
	 *
	 * @returns `true` if the frame was handed to the open socket, `false` if dropped
	 */
	public send(payload: string, pcpFields?: Record<string, string>): boolean {
		const socket = this._socket;
		if (socket === null || socket.getReadyState() !== ReadyState.OPEN) {
			logger.warning("WebSocketService.send: no open connection");
			return false;
		}
		if (pcpFields !== undefined) {
			if (socket instanceof SapPcpWebSocket) {
				socket.send(payload, pcpFields);
				return true;
			}
			logger.warning(
				"WebSocketService.send: pcpFields ignored on a plain WebSocket (no header channel)",
			);
		}
		socket.send(payload);
		return true;
	}

	/**
	 * Cancels any pending reconnect, closes the socket, and releases the
	 * reference. Resets the internal retry state so consumers wired to
	 * `retryReset` observe the transition from active-retry to idle; calling
	 * `close()` while already idle fires no `retryReset`.
	 *
	 * Detaches the service's listeners from the abandoned socket before asking
	 * the socket to close so an async close event from the old socket cannot
	 * interfere with a subsequent `setupConnection` call. Fires a synthetic
	 * `close({ code: undefined, reason: "manual" })` event so consumers see a
	 * consistent close signal whether or not a socket was bound.
	 */
	public close(): void {
		if (this._stableTimer !== null) {
			clearTimeout(this._stableTimer);
			this._stableTimer = null;
		}
		this._disarmHeartbeat();
		this._reconnectEpoch++;
		this._reconnecting = false;
		this._closed = true;
		this._retryStrategy.reset();
		const socket = this._socket;
		this._socket = null;
		if (socket !== null) {
			this._detachSocket(socket);
			socket.close();
		}
		this.fireClose({ code: undefined, reason: "manual" });
	}

	/**
	 * Re-establishes the connection using the last URL and PCP mode passed to
	 * {@link setupConnection}. Closes any existing socket (if bound), resets
	 * the retry budget and any in-flight `beforeReconnect` hook, and opens a
	 * fresh socket.
	 *
	 * No-op with a warning if {@link destroy} was called or if
	 * {@link setupConnection} has never been called with a non-empty URL.
	 *
	 * @since 0.1.0
	 */
	public reconnect(): void {
		if (this._destroyed) {
			logger.warning("WebSocketService.reconnect: called after destroy(); ignoring");
			return;
		}
		if (this._connectionUrl === "") {
			logger.warning(
				"WebSocketService.reconnect: no previous connection URL; call setupConnection() first",
			);
			return;
		}
		if (this._socket !== null) {
			this.close();
			if (this._destroyed || this._socket !== null) return;
		}
		this.setupConnection(this._connectionUrl, this._usePCP);
	}

	/**
	 * Marks the service as destroyed so later `setupConnection()` calls
	 * short-circuit, removes global network/visibility listeners, closes the
	 * connection (firing a synthetic
	 * `close({ code: undefined, reason: "manual" })` event), destroys the
	 * internal retry strategy, and tears down the EventProvider.
	 */
	override destroy(): void {
		if (this._destroyed) return;
		this._destroyed = true;
		if (this._onOnlineBound !== null) {
			window.removeEventListener("online", this._onOnlineBound);
		}
		if (this._onVisibilityChangeBound !== null) {
			document.removeEventListener("visibilitychange", this._onVisibilityChangeBound);
		}
		this.close();
		this._retryStrategy.destroy();
		super.destroy();
	}

	/**
	 * Attaches a handler to the `open` event.
	 */
	public attachOpen(
		handler: (event: WebSocketService$OpenEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("open", handler, listener);
		return this;
	}
	/**
	 * Detaches a handler from the `open` event.
	 */
	public detachOpen(
		handler: (event: WebSocketService$OpenEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("open", handler, listener);
		return this;
	}
	/**
	 * Fires the `open` event. Subclass extension point.
	 */
	protected fireOpen(params?: WebSocketServiceEventMap["open"]): this {
		this.fireEvent("open", params);
		return this;
	}

	/**
	 * Attaches a handler to the `error` event.
	 */
	public attachError(
		handler: (event: WebSocketService$ErrorEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("error", handler, listener);
		return this;
	}
	/**
	 * Detaches a handler from the `error` event.
	 */
	public detachError(
		handler: (event: WebSocketService$ErrorEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("error", handler, listener);
		return this;
	}
	/**
	 * Fires the `error` event. Subclass extension point.
	 */
	protected fireError(params?: WebSocketServiceEventMap["error"]): this {
		this.fireEvent("error", params);
		return this;
	}

	/**
	 * Attaches a handler to the `close` event.
	 */
	public attachClose(
		handler: (event: WebSocketService$CloseEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("close", handler, listener);
		return this;
	}
	/**
	 * Detaches a handler from the `close` event.
	 */
	public detachClose(
		handler: (event: WebSocketService$CloseEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("close", handler, listener);
		return this;
	}
	/**
	 * Fires the `close` event. Subclass extension point.
	 */
	protected fireClose(params: WebSocketService$CloseEventParameters): this {
		this.fireEvent("close", params);
		return this;
	}

	/**
	 * Attaches a handler to the `message` event. Fires for every inbound frame.
	 */
	public attachMessage(
		handler: (event: WebSocketService$MessageEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("message", handler, listener);
		return this;
	}
	/**
	 * Detaches a handler from the `message` event.
	 */
	public detachMessage(
		handler: (event: WebSocketService$MessageEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("message", handler, listener);
		return this;
	}
	/**
	 * Fires the `message` event. Subclass extension point.
	 */
	protected fireMessage(params: WebSocketService$MessageEventParameters): this {
		this.fireEvent("message", params);
		return this;
	}

	/**
	 * Attaches a handler to the `retryScheduled` event.
	 */
	public attachRetryScheduled(
		handler: (event: WebSocketService$RetryScheduledEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("retryScheduled", handler, listener);
		return this;
	}
	/**
	 * Detaches a handler from the `retryScheduled` event.
	 */
	public detachRetryScheduled(
		handler: (event: WebSocketService$RetryScheduledEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("retryScheduled", handler, listener);
		return this;
	}
	/**
	 * Fires the `retryScheduled` event. Subclass extension point.
	 */
	protected fireRetryScheduled(params: WebSocketService$RetryScheduledEventParameters): this {
		this.fireEvent("retryScheduled", params);
		return this;
	}

	/**
	 * Attaches a handler to the `retryReset` event.
	 */
	public attachRetryReset(
		handler: (event: WebSocketService$RetryResetEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("retryReset", handler, listener);
		return this;
	}
	/**
	 * Detaches a handler from the `retryReset` event.
	 */
	public detachRetryReset(
		handler: (event: WebSocketService$RetryResetEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("retryReset", handler, listener);
		return this;
	}
	/**
	 * Fires the `retryReset` event. Subclass extension point.
	 */
	protected fireRetryReset(params?: WebSocketServiceEventMap["retryReset"]): this {
		this.fireEvent("retryReset", params);
		return this;
	}

	/**
	 * Attaches a handler to the `retryMaxAttemptsReached` event.
	 */
	public attachRetryMaxAttemptsReached(
		handler: (event: WebSocketService$RetryMaxAttemptsReachedEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("retryMaxAttemptsReached", handler, listener);
		return this;
	}
	/**
	 * Detaches a handler from the `retryMaxAttemptsReached` event.
	 */
	public detachRetryMaxAttemptsReached(
		handler: (event: WebSocketService$RetryMaxAttemptsReachedEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("retryMaxAttemptsReached", handler, listener);
		return this;
	}
	/**
	 * Fires the `retryMaxAttemptsReached` event. Subclass extension point.
	 */
	protected fireRetryMaxAttemptsReached(
		params: WebSocketService$RetryMaxAttemptsReachedEventParameters,
	): this {
		this.fireEvent("retryMaxAttemptsReached", params);
		return this;
	}

	// ---------------------------------------------------------------------------
	// Internal socket event handlers
	// ---------------------------------------------------------------------------

	private _onOpen(): void {
		const socket = this._socket;
		this._armHeartbeat();
		this.fireOpen({});
		// An open listener may have called close() or switched endpoints; do
		// not arm a stability timer against a closed or unopened socket.
		if (this._closed || this._socket !== socket) return;
		// Reset the retry counter only once the connection stays open, or a peer that
		// accepts the handshake and drops at once would retry forever.
		if (this._stabilityThreshold === 0) {
			this._retryStrategy.reset();
			return;
		}
		this._stableTimer = setTimeout(() => {
			this._stableTimer = null;
			this._retryStrategy.reset();
		}, this._stabilityThreshold);
	}

	private _onError(): void {
		this.fireError({});
	}

	private _detachSocket(socket: UI5WebSocket): void {
		socket.detachOpen(this._onOpen, this);
		socket.detachError(this._onError, this);
		socket.detachClose(this._onClose, this);
		socket.detachMessage(this._onMessage, this);
	}

	private _scheduleReconnect(): void {
		this._retryStrategy.schedule(() => {
			this._attemptReconnect();
		});
	}

	private _attemptReconnect(): void {
		if (this._closed || this._destroyed || this._socket !== null || this._reconnecting) return;
		if (!this._beforeReconnect) {
			logger.info("WebSocketService: reconnect attempt");
			this._openForRetry();
			return;
		}
		this._reconnecting = true;
		void this._runBeforeReconnect(this._reconnectEpoch);
	}

	private async _runBeforeReconnect(epoch: number): Promise<void> {
		let proceed = true;
		try {
			const result = await this._beforeReconnect?.();
			proceed = result !== false;
		} catch (error) {
			logger.warning(
				"WebSocketService: beforeReconnect hook failed; deferring reconnect",
				error instanceof Error ? error.message : String(error),
			);
			proceed = false;
		} finally {
			if (epoch === this._reconnectEpoch) {
				this._reconnecting = false;
			}
		}
		if (
			epoch !== this._reconnectEpoch ||
			this._closed ||
			this._destroyed ||
			this._socket !== null
		) {
			return;
		}
		if (!proceed) {
			this._scheduleReconnect();
			return;
		}
		logger.info("WebSocketService: reconnect attempt");
		this._openForRetry();
	}

	private _openForRetry(): void {
		this._retrying = true;
		try {
			this.setupConnection(this._connectionUrl, this._usePCP);
		} finally {
			this._retrying = false;
		}
	}

	private _resumeFromNetworkEvent(): void {
		if (
			this._destroyed ||
			this._closed ||
			this._serverClosedNormally ||
			this._socket !== null ||
			this._connectionUrl === "" ||
			this._reconnecting ||
			this._retryStrategy.getMaxAttempts() === 0
		) {
			return;
		}
		this._retryStrategy.reset();
		if (this._destroyed || this._closed || this._socket !== null) return;
		this._attemptReconnect();
	}

	private _onClose(event: WebSocket$CloseEvent): void {
		if (this._stableTimer !== null) {
			clearTimeout(this._stableTimer);
			this._stableTimer = null;
		}
		this._disarmHeartbeat();
		const socket = this._socket;
		this._socket = null;
		if (socket !== null) {
			this._detachSocket(socket);
		}
		// @openui5/types declares `WebSocket$CloseEventParameters.code` as
		// `string` while the runtime CloseEvent.code is a numeric uint16;
		// verified still divergent at @openui5/types 1.140. Coerce here so
		// consumers always see a number.
		const params = event.getParameters() as { code?: string | number };
		const code = params.code !== undefined ? Number(params.code) : undefined;
		if (code === 1000) {
			this._serverClosedNormally = true;
		}
		this.fireClose({ code, reason: "socket" });

		// A close listener that called close() or opened a new socket has opted out of the retry.
		if (this._closed || this._destroyed || this._socket !== null) return;

		if (code !== 1000) {
			this._scheduleReconnect();
		}
	}

	private _onMessage(event: WebSocket$MessageEvent): void {
		this._resetWatchdog();

		// @openui5/types declares `SapPcpWebSocket$MessageEventParameters.pcpFields`
		// as `string` while the runtime shape is `Record<string, string>`;
		// verified still divergent at @openui5/types 1.140.
		const params = event.getParameters() as {
			data?: string;
			pcpFields?: Record<string, string>;
		};
		this.fireMessage({ data: params.data ?? "", pcpFields: params.pcpFields });
	}

	// ---------------------------------------------------------------------------
	// Heartbeat / stall detection
	// ---------------------------------------------------------------------------

	/**
	 * Arms the periodic probe (when `heartbeatInterval > 0`) and watchdog
	 * (when `heartbeatTimeout > 0`) against the current `_socket`. No-op when
	 * both are disabled or no socket is bound. Always disarms first so
	 * re-arming on reconnection cannot leak the previous timers.
	 */
	private _armHeartbeat(): void {
		if (this._heartbeatInterval === 0 && this._heartbeatTimeout === 0) return;
		if (this._socket === null) return;
		this._disarmHeartbeat();
		if (this._heartbeatInterval > 0) {
			this._heartbeatTimer = setInterval(() => {
				this.fireHeartbeatProbe({});
			}, this._heartbeatInterval);
		}
		this._resetWatchdog();
	}

	/** Clears the probe interval and watchdog timer. Idempotent. */
	private _disarmHeartbeat(): void {
		if (this._heartbeatTimer !== null) {
			clearInterval(this._heartbeatTimer);
			this._heartbeatTimer = null;
		}
		if (this._watchdogTimer !== null) {
			clearTimeout(this._watchdogTimer);
			this._watchdogTimer = null;
		}
	}

	/**
	 * Restarts the watchdog deadline. Called on every inbound frame and
	 * once when the heartbeat/watchdog is armed. Skipped when the watchdog is
	 * disabled (`heartbeatTimeout === 0`) so the timer never appears.
	 */
	private _resetWatchdog(): void {
		if (this._heartbeatTimeout === 0 || this._socket === null) return;
		if (this._watchdogTimer !== null) {
			clearTimeout(this._watchdogTimer);
		}
		this._watchdogTimer = setTimeout(() => {
			this._onWatchdogExpire();
		}, this._heartbeatTimeout);
	}

	/**
	 * Watchdog expiry path. Detaches from the stalled socket immediately so a
	 * blackholed TCP / Wi-Fi dead-zone cannot stall in `CLOSING` for 30-120+ s
	 * waiting for a native `close` event, requests `socket.close()` best-effort,
	 * fires `close({ code: undefined, reason: "watchdog" })`, and schedules a
	 * reconnect right away.
	 */
	private _onWatchdogExpire(): void {
		const socket = this._socket;
		if (socket === null) return;
		logger.info(
			"WebSocketService: heartbeat watchdog expired; detaching socket to trigger retry",
		);
		if (this._stableTimer !== null) {
			clearTimeout(this._stableTimer);
			this._stableTimer = null;
		}
		this._disarmHeartbeat();
		this._socket = null;
		this._detachSocket(socket);
		socket.close();
		this.fireClose({ code: undefined, reason: "watchdog" });

		if (this._closed || this._destroyed || this._socket !== null) return;
		this._scheduleReconnect();
	}

	/** Attaches a handler to the `heartbeatProbe` event. */
	public attachHeartbeatProbe(
		handler: (event: WebSocketService$HeartbeatProbeEvent) => void,
		listener?: object,
	): this {
		this.attachEvent("heartbeatProbe", handler, listener);
		return this;
	}
	/** Detaches a handler from the `heartbeatProbe` event. */
	public detachHeartbeatProbe(
		handler: (event: WebSocketService$HeartbeatProbeEvent) => void,
		listener?: object,
	): this {
		this.detachEvent("heartbeatProbe", handler, listener);
		return this;
	}
	/** Fires the `heartbeatProbe` event. Subclass extension point. */
	protected fireHeartbeatProbe(params?: WebSocketServiceEventMap["heartbeatProbe"]): this {
		this.fireEvent("heartbeatProbe", params);
		return this;
	}
}
