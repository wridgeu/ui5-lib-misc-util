import Log from "sap/base/Log";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import ReadyState from "sap/ui/core/ws/ReadyState";
import UI5WebSocket, {
	type WebSocket$CloseEvent,
	type WebSocket$MessageEvent,
} from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";
import RetryStrategy, { type RetryStrategySettings } from "./RetryStrategy";

const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketService");

/**
 * Configuration for {@link WebSocketService}. Extends {@link RetryStrategySettings}
 * with WebSocket-service-specific orchestration knobs; retry-algorithm fields
 * are forwarded to the internal {@link RetryStrategy}.
 */
export interface WebSocketServiceSettings extends RetryStrategySettings {
	/**
	 * Minimum time in ms a connection must stay open before its successful open
	 * is considered "stable" and the retry counter is reset to zero. Connections
	 * that close before this threshold are treated as failed reconnect attempts
	 * (counter accumulates toward `maxAttempts`). Default: 1000.
	 *
	 * Set to `0` to restore the legacy "reset on every open" behavior; this is
	 * almost never what you want for production use, but can be useful for
	 * test scenarios that don't tolerate the deferred reset.
	 */
	stabilityThreshold?: number;
	/**
	 * Heartbeat probe interval in ms. Default 0 disables the heartbeat
	 * feature entirely. When set, the service fires a `heartbeatProbe` event
	 * every interval while a socket is OPEN so consumers can send their own
	 * ping payload, and arms an inbound-message-driven watchdog that closes
	 * the socket when no frame arrives within {@link heartbeatTimeout}.
	 */
	heartbeatInterval?: number;
	/**
	 * Watchdog deadline in ms before declaring the connection stalled. When
	 * 0/unset, defaults to `2 * heartbeatInterval`. Counted from the last
	 * inbound frame, not from the probe, so it must exceed
	 * `heartbeatInterval` plus the probe's round-trip time. Ignored when
	 * `heartbeatInterval` is 0.
	 */
	heartbeatTimeout?: number;
}

/** Parameters of the `close` event fired by WebSocketService. */
export interface WebSocketService$CloseEventParameters {
	/** Close code reported by the underlying socket, or undefined on manual close. */
	code: number | undefined;
}

/**
 * Parameters of the `message` event fired by WebSocketService for **every**
 * inbound frame. The transport layer does not parse the body or inspect any
 * routing identifier; consumers wanting action dispatch should compose a
 * {@link WebSocketActionRouter} on top.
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

/** Parameters of the `retryScheduled` event forwarded from RetryStrategy. */
export interface WebSocketService$RetryScheduledEventParameters {
	/** 1-based attempt counter for the retry that was just scheduled. */
	attempt: number;
	/** Delay in ms (including jitter) before the scheduled retry will run. */
	delay: number;
}

/** Parameters of the `retryMaxAttemptsReached` event forwarded from RetryStrategy. */
export interface WebSocketService$RetryMaxAttemptsReachedEventParameters {
	/** Total number of attempts made before giving up. */
	attempts: number;
}

/**
 * Event map for WebSocketService. Keys are event names, values are the
 * parameter shapes. Single source of truth for the typed eventing surface
 * used by the hand-written `attachX` / `detachX` / `fireX` wrappers below.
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

/** The `open` event fired when a WebSocket connection is established. */
export type WebSocketService$OpenEvent = Event<WebSocketServiceEventMap["open"]>;

/** The `error` event fired when the underlying socket reports an error. */
export type WebSocketService$ErrorEvent = Event<WebSocketServiceEventMap["error"]>;

/** The `close` event fired when the connection closes (any reason). */
export type WebSocketService$CloseEvent = Event<WebSocketService$CloseEventParameters>;

/** The `message` event fired for every inbound frame (raw, no parsing). */
export type WebSocketService$MessageEvent = Event<WebSocketService$MessageEventParameters>;

/** The `retryScheduled` event fired when a reconnect attempt is queued. */
export type WebSocketService$RetryScheduledEvent =
	Event<WebSocketService$RetryScheduledEventParameters>;

/** The `retryReset` event fired when the retry counter returns to zero. */
export type WebSocketService$RetryResetEvent = Event<WebSocketServiceEventMap["retryReset"]>;

/** The `retryMaxAttemptsReached` event fired once the retry strategy gives up. */
export type WebSocketService$RetryMaxAttemptsReachedEvent =
	Event<WebSocketService$RetryMaxAttemptsReachedEventParameters>;

/** The `heartbeatProbe` event fired every `heartbeatInterval` while OPEN. */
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
 * Opt-in heartbeat: setting `heartbeatInterval` arms an inbound-message-driven
 * watchdog that closes the socket when no frame arrives within
 * `heartbeatTimeout`, releasing the OS-level handle so the existing retry
 * path takes over. Consumers wire their own ping payload via the
 * `heartbeatProbe` event; the service sends nothing on its own.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class WebSocketService extends EventProvider {
	private _socket: UI5WebSocket | null = null;
	private _closed = false;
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
	private _watchdogExpired = false;

	/**
	 * @param settings - Optional overrides for the WebSocket service and its
	 *   internal {@link RetryStrategy}. Retry-algorithm fields are forwarded to
	 *   the strategy's constructor; defaults are `initialDelay 1000`,
	 *   `maxDelay 16000`, `maxAttempts 10`, `maxJitter 3000`,
	 *   `stabilityThreshold 1000`. Settings are constructor-time only and are
	 *   not reconfigurable mid-connection.
	 */
	constructor(settings?: WebSocketServiceSettings) {
		super();
		this._retryStrategy = new RetryStrategy(settings);
		this._stabilityThreshold = settings?.stabilityThreshold ?? 1000;
		this._heartbeatInterval = settings?.heartbeatInterval ?? 0;
		// The watchdog runs from the last inbound frame, and on an idle channel
		// that frame is the reply to the probe fired at +N. A deadline of N
		// would expire before any reply can arrive; 2N allows one probe
		// interval plus one reply window.
		this._heartbeatTimeout =
			settings?.heartbeatTimeout && settings.heartbeatTimeout > 0
				? settings.heartbeatTimeout
				: this._heartbeatInterval * 2;

		// Forward retry events through this service. RetryStrategy's events are
		// untyped EventProvider events, so we cast the forwarded parameters to
		// the typed shapes declared in WebSocketServiceEventMap at this boundary.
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

	/**
	 * Establishes a WebSocket connection to the given URL.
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
		// EventProvider has no destroyed flag of its own; track it here so a
		// late call after destroy() cannot wire a new socket whose events
		// would fire into the cleared event registry.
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
			if (this._stableTimer !== null) {
				clearTimeout(this._stableTimer);
				this._stableTimer = null;
			}
			this.fireError({});
			// An error listener may have called close() or bound a replacement
			// socket; either way there is nothing left to retry.
			if (this._closed || this._socket !== null) return;
			// Construction failed (malformed URL, security error, etc). Drive the
			// retry path so consumers see the failure progress toward
			// retryMaxAttemptsReached instead of a silent dead chain.
			this._retryStrategy.schedule(() => {
				if (this._closed) return;
				// Consumer may have opened a fresh socket during the retry
				// window; do not replace it.
				if (this._socket !== null) return;
				this.setupConnection(this._connectionUrl, this._usePCP);
			});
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
	 * Returns whether the active socket is a SapPcpWebSocket. Used by
	 * {@link WebSocketActionRouter} to pick the wire format for action-routed
	 * sends; consumers can also use it to branch behavior. Returns `false` when
	 * no socket is bound (after construction or after `close()`).
	 */
	public isPCP(): boolean {
		return this._socket instanceof SapPcpWebSocket;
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
	 * For action-routed sends, prefer {@link WebSocketActionRouter.sendAction}.
	 */
	public send(payload: string, pcpFields?: Record<string, string>): void {
		if (this._socket === null) {
			logger.warning("WebSocketService.send: no active connection");
			return;
		}
		if (pcpFields !== undefined) {
			if (this._socket instanceof SapPcpWebSocket) {
				this._socket.send(payload, pcpFields);
				return;
			}
			logger.warning(
				"WebSocketService.send: pcpFields ignored on a plain WebSocket (no header channel)",
			);
		}
		this._socket.send(payload);
	}

	/**
	 * Cancels any pending reconnect, closes the socket, and releases the
	 * reference. Calls `_retryStrategy.reset()` (not `cancel()`) so consumers
	 * wired to `retryReset` observe the transition from active-retry to idle;
	 * a `close()` against an already-idle retry state fires no `retryReset`.
	 *
	 * Detaches the service's listeners from the abandoned socket before asking
	 * the socket to close. Without this, an async close event from the old
	 * socket can fire after the consumer has already called `setupConnection`
	 * for a new endpoint, and `_onClose` on the new instance would null the
	 * freshly bound socket and schedule a stray retry. The synthetic
	 * `close({ code: undefined })` is fired here so the consumer sees a
	 * consistent close signal whether or not a socket was bound.
	 */
	public close(): void {
		if (this._stableTimer !== null) {
			clearTimeout(this._stableTimer);
			this._stableTimer = null;
		}
		this._disarmHeartbeat();
		this._watchdogExpired = false;
		this._closed = true;
		this._retryStrategy.reset();
		const socket = this._socket;
		this._socket = null;
		if (socket !== null) {
			socket.detachOpen(this._onOpen, this);
			socket.detachError(this._onError, this);
			socket.detachClose(this._onClose, this);
			socket.detachMessage(this._onMessage, this);
			socket.close();
		}
		this.fireClose({ code: undefined });
	}

	/**
	 * Closes the connection, destroys the internal retry strategy, marks the
	 * service as destroyed so later `setupConnection()` calls short-circuit,
	 * and tears down the EventProvider.
	 *
	 * If a {@link WebSocketActionRouter} (or other consumer) is composed on
	 * top, destroy it first so its detach calls run against a live
	 * EventProvider.
	 */
	override destroy(): void {
		this._destroyed = true;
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
	protected fireOpen(params?: WebSocketServiceEventMap["open"]): this | boolean {
		return this.fireEvent("open", params);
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
	protected fireError(params?: WebSocketServiceEventMap["error"]): this | boolean {
		return this.fireEvent("error", params);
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
	protected fireClose(params: WebSocketService$CloseEventParameters): this | boolean {
		return this.fireEvent("close", params);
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
	protected fireMessage(params: WebSocketService$MessageEventParameters): this | boolean {
		return this.fireEvent("message", params);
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
	protected fireRetryScheduled(
		params: WebSocketService$RetryScheduledEventParameters,
	): this | boolean {
		return this.fireEvent("retryScheduled", params);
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
	protected fireRetryReset(params?: WebSocketServiceEventMap["retryReset"]): this | boolean {
		return this.fireEvent("retryReset", params);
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
	): this | boolean {
		return this.fireEvent("retryMaxAttemptsReached", params);
	}

	// ---------------------------------------------------------------------------
	// Internal socket event handlers
	// ---------------------------------------------------------------------------

	private _onOpen(): void {
		// close() detaches this listener from the abandoned socket, so `_closed`
		// is only true here when a test drives the handler directly; the guard
		// backstops that contract.
		if (this._closed) return;
		const socket = this._socket;
		this._armHeartbeat();
		this.fireOpen({});
		// An open listener may have called close() or switched endpoints; do
		// not arm a stability timer against a closed or unopened socket.
		if (this._closed || this._socket !== socket) return;
		// Defer the retry-counter reset until the connection has stayed open
		// for stabilityThreshold ms. If close fires before then, _onClose
		// cancels this timer and the retry counter continues to accumulate
		// toward maxAttempts. Without this guard, peers that accept the
		// WebSocket handshake but immediately terminate would loop forever,
		// because every retry's open event would reset the counter back to
		// zero. Set stabilityThreshold to 0 to restore the legacy
		// immediate-reset behavior.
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

	private _onClose(event: WebSocket$CloseEvent): void {
		if (this._stableTimer !== null) {
			clearTimeout(this._stableTimer);
			this._stableTimer = null;
		}
		this._disarmHeartbeat();
		// `close()` detaches the service's listeners from the abandoned socket
		// before this handler can run, so reaching `_onClose` while `_closed`
		// is true means a test invoked the handler directly. The user-facing
		// close event was already fired by `close()`; nothing to do here.
		if (this._closed) return;
		this._socket = null;
		// UI5's close() sends code 1000 and a live peer echoes it, so a
		// watchdog-driven close must retry regardless of the reported code.
		const stalled = this._watchdogExpired;
		this._watchdogExpired = false;
		// @openui5/types declares `WebSocket$CloseEventParameters.code` as
		// `string` while the runtime CloseEvent.code is a numeric uint16;
		// verified still divergent at @openui5/types 1.140. Coerce here so
		// consumers always see a number.
		const params = event.getParameters() as { code?: string | number };
		const code = params.code !== undefined ? Number(params.code) : undefined;
		this.fireClose({ code });

		// If a `close` listener reactively opened a new connection (typical
		// "reconnect-with-fresh-credentials" pattern from inside the close
		// handler), `_socket` is now non-null. There is nothing to retry: the
		// consumer has already moved past this endpoint. Skipping schedule()
		// also avoids burning a retry attempt against the new endpoint that
		// would short-circuit at setupConnection's _socket-already-bound guard.
		// A listener that called close() has likewise opted out of the retry.
		if (this._closed || this._socket !== null) return;

		if (code !== 1000 || stalled) {
			this._retryStrategy.schedule(() => {
				if (this._closed) return;
				// Same guard as the catch-path retry.
				if (this._socket !== null) return;
				logger.info("WebSocketService: reconnect attempt");
				this.setupConnection(this._connectionUrl, this._usePCP);
			});
		}
	}

	private _onMessage(event: WebSocket$MessageEvent): void {
		// close() detaches this listener from the abandoned socket, so `_closed`
		// is only true here when a test drives the handler directly; the guard
		// backstops that contract. Gate on `_closed` rather than on
		// `_socket === null`, so unit tests that exercise `_onMessage` directly
		// without going through setupConnection() are not blocked.
		if (this._closed) return;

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
	 * Arms the periodic probe and watchdog against the current `_socket`.
	 * No-op when the heartbeat is disabled (`heartbeatInterval === 0`) or
	 * no socket is bound. Always disarms first so re-arming on reconnection
	 * cannot leak the previous timers.
	 */
	private _armHeartbeat(): void {
		if (this._heartbeatInterval === 0) return;
		if (this._socket === null) return;
		this._disarmHeartbeat();
		this._heartbeatTimer = setInterval(() => {
			if (this._closed || this._socket === null) return;
			this.fireHeartbeatProbe({});
		}, this._heartbeatInterval);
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
	 * once when the heartbeat is armed. Skipped when the feature is off so
	 * the timer never appears.
	 */
	private _resetWatchdog(): void {
		if (this._heartbeatInterval === 0) return;
		if (this._watchdogTimer !== null) {
			clearTimeout(this._watchdogTimer);
		}
		this._watchdogTimer = setTimeout(() => {
			this._onWatchdogExpire();
		}, this._heartbeatTimeout);
	}

	/**
	 * Watchdog expiry path. Closes the underlying socket so its native
	 * close event runs `_onClose` as a peer-initiated close would. Flags the
	 * close as stalled so `_onClose` trips the retry strategy even when the
	 * peer echoes the normal-closure code 1000.
	 */
	private _onWatchdogExpire(): void {
		const socket = this._socket;
		if (socket === null) return;
		logger.info(
			"WebSocketService: heartbeat watchdog expired; closing socket to trigger retry",
		);
		this._disarmHeartbeat();
		this._watchdogExpired = true;
		socket.close();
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
	protected fireHeartbeatProbe(
		params?: WebSocketServiceEventMap["heartbeatProbe"],
	): this | boolean {
		return this.fireEvent("heartbeatProbe", params);
	}
}
