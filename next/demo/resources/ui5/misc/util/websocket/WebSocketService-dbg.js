sap.ui.define(["sap/base/Log", "sap/ui/base/EventProvider", "sap/ui/core/ws/ReadyState", "sap/ui/core/ws/WebSocket", "sap/ui/core/ws/SapPcpWebSocket", "./RetryStrategy"], function (Log, EventProvider, ReadyState, UI5WebSocket, SapPcpWebSocket, __RetryStrategy) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const RetryStrategy = _interopRequireDefault(__RetryStrategy);
  const logger = Log.getLogger("ui5.misc.util.websocket.WebSocketService");
  function positiveFiniteOr(value, fallback) {
    return value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;
  }
  function nonNegativeFiniteOr(value, fallback) {
    return value !== undefined && Number.isFinite(value) && value >= 0 ? value : fallback;
  }

  /**
   * Configuration for {@link WebSocketService}. Extends {@link RetryStrategyOptions}
   * with WebSocket-service-specific orchestration knobs; retry-algorithm fields
   * are forwarded to the internal {@link RetryStrategy}.
   */

  /** Parameters of the `close` event fired by WebSocketService. */

  /**
   * Parameters of the `message` event fired by WebSocketService for **every**
   * inbound frame. The transport layer does not parse the body or inspect any
   * routing identifier; consumers wanting action dispatch should compose a
   * {@link WebSocketActionRouter} on top.
   */

  /** Parameters of the `retryScheduled` event forwarded from RetryStrategy. */

  /** Parameters of the `retryMaxAttemptsReached` event forwarded from RetryStrategy. */

  /**
   * Event map for WebSocketService. Keys are event names, values are the
   * parameter shapes. Single source of truth for the typed eventing surface
   * used by the hand-written `attachX` / `detachX` / `fireX` wrappers below.
   */

  /** The `open` event fired when a WebSocket connection is established. */

  /** The `error` event fired when the underlying socket reports an error. */

  /** The `close` event fired when the connection closes (any reason). */

  /** The `message` event fired for every inbound frame (raw, no parsing). */

  /** The `retryScheduled` event fired when a reconnect attempt is queued. */

  /** The `retryReset` event fired when the retry counter returns to zero. */

  /** The `retryMaxAttemptsReached` event fired once the retry strategy gives up. */

  /** The `heartbeatProbe` event fired every `heartbeatInterval` while OPEN. */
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
  const WebSocketService = EventProvider.extend("ui5.misc.util.websocket.WebSocketService", {
    /**
     * @param settings - Optional overrides for the WebSocket service and its
     *   internal {@link RetryStrategy}. Retry-algorithm fields are forwarded to
     *   the strategy's constructor; defaults are `initialDelay 1000`,
     *   `maxDelay 16000`, `maxAttempts 10`, `maxJitter 3000`,
     *   `stabilityThreshold 1000`. Settings are constructor-time only and are
     *   not reconfigurable mid-connection.
     */
    constructor: function _constructor(settings) {
      EventProvider.prototype.constructor.call(this);
      this._socket = null;
      this._closed = false;
      this._destroyed = false;
      this._connectionUrl = "";
      this._usePCP = false;
      this._stableTimer = null;
      this._heartbeatTimer = null;
      this._watchdogTimer = null;
      this._retrying = false;
      this._reconnecting = false;
      this._reconnectEpoch = 0;
      this._onOnlineBound = null;
      this._onVisibilityChangeBound = null;
      this._retryStrategy = new RetryStrategy(settings);
      this._stabilityThreshold = nonNegativeFiniteOr(settings?.stabilityThreshold, 1000);
      this._heartbeatInterval = positiveFiniteOr(settings?.heartbeatInterval, 0);
      // On an idle channel the last frame is the reply to the probe at +N, so
      // the deadline needs one probe interval plus one reply window.
      this._heartbeatTimeout = positiveFiniteOr(settings?.heartbeatTimeout, this._heartbeatInterval * 2);
      this._beforeReconnect = settings?.beforeReconnect;
      this._onOnlineBound = this._attachOnlineListener(settings?.reconnectOnOnline);
      this._onVisibilityChangeBound = this._attachVisibilityListener(settings?.reconnectOnVisible);

      // RetryStrategy's events are untyped; cast to the typed shapes at this boundary.
      this._retryStrategy.attachEvent("scheduled", event => {
        this.fireRetryScheduled(event.getParameters());
      });
      this._retryStrategy.attachEvent("maxAttemptsReached", event => {
        const params = event.getParameters();
        logger.warning(`WebSocketService: max reconnect attempts (${params.attempts}) reached, giving up`);
        this.fireRetryMaxAttemptsReached(params);
      });
      this._retryStrategy.attachEvent("reset", () => {
        this.fireRetryReset({});
      });
    },
    _attachOnlineListener: function _attachOnlineListener(enabled) {
      if (!enabled || typeof window === "undefined") return null;
      const listener = () => this._resumeFromNetworkEvent();
      window.addEventListener("online", listener);
      return listener;
    },
    _attachVisibilityListener: function _attachVisibilityListener(enabled) {
      if (!enabled || typeof document === "undefined") return null;
      const listener = () => {
        if (document.visibilityState === "visible") {
          this._resumeFromNetworkEvent();
        }
      };
      document.addEventListener("visibilitychange", listener);
      return listener;
    },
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
    setupConnection: function _setupConnection(url, usePCP) {
      // A call after destroy() would open a socket that nothing owns or closes.
      if (this._destroyed) {
        logger.warning("WebSocketService.setupConnection: called after destroy(); refusing to open a new socket");
        return;
      }
      if (this._socket !== null) {
        logger.warning("WebSocketService.setupConnection: a socket is already bound; call close() first to switch endpoints");
        return;
      }

      // An external setupConnection() call starts a fresh connection lifecycle:
      // invalidate any in-flight beforeReconnect hook, cancel pending timers,
      // and clear sticky exhaustion / backoff.
      if (!this._retrying) {
        this._reconnectEpoch++;
        this._reconnecting = false;
        this._retryStrategy.reset();
        // A synchronous retryReset listener may have destroyed the service or
        // bound a socket; re-check before opening a new one.
        if (this._destroyed || this._socket !== null) return;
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
        logger.error("WebSocketService.setupConnection: failed to create WebSocket", error instanceof Error ? error.message : String(error));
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
    },
    /**
     * Returns whether a socket connection is currently established (OPEN state).
     */
    isConnected: function _isConnected() {
      if (this._socket === null) {
        return false;
      }
      return this._socket.getReadyState() === ReadyState.OPEN;
    },
    /**
     * Returns whether the active socket is a SapPcpWebSocket. Used by
     * {@link WebSocketActionRouter} to pick the wire format for action-routed
     * sends; consumers can also use it to branch behavior. Returns `false` when
     * no socket is bound (after construction or after `close()`).
     */
    isPCP: function _isPCP() {
      return this._socket instanceof SapPcpWebSocket;
    },
    /**
     * Returns whether {@link destroy} has been called on this service.
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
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
    send: function _send(payload, pcpFields) {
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
        logger.warning("WebSocketService.send: pcpFields ignored on a plain WebSocket (no header channel)");
      }
      socket.send(payload);
      return true;
    },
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
    close: function _close() {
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
      this.fireClose({
        code: undefined
      });
    },
    /**
     * Closes the connection, removes global network/visibility listeners,
     * destroys the internal retry strategy, marks the service as destroyed so
     * later `setupConnection()` calls short-circuit, and tears down the
     * EventProvider.
     */
    destroy: function _destroy() {
      this._destroyed = true;
      if (this._onOnlineBound !== null && typeof window !== "undefined") {
        window.removeEventListener("online", this._onOnlineBound);
      }
      if (this._onVisibilityChangeBound !== null && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", this._onVisibilityChangeBound);
      }
      this.close();
      this._retryStrategy.destroy();
      EventProvider.prototype.destroy.call(this);
    },
    /**
     * Attaches a handler to the `open` event.
     */
    attachOpen: function _attachOpen(handler, listener) {
      this.attachEvent("open", handler, listener);
      return this;
    },
    /**
     * Detaches a handler from the `open` event.
     */
    detachOpen: function _detachOpen(handler, listener) {
      this.detachEvent("open", handler, listener);
      return this;
    },
    /**
     * Fires the `open` event. Subclass extension point.
     */
    fireOpen: function _fireOpen(params) {
      return this.fireEvent("open", params);
    },
    /**
     * Attaches a handler to the `error` event.
     */
    attachError: function _attachError(handler, listener) {
      this.attachEvent("error", handler, listener);
      return this;
    },
    /**
     * Detaches a handler from the `error` event.
     */
    detachError: function _detachError(handler, listener) {
      this.detachEvent("error", handler, listener);
      return this;
    },
    /**
     * Fires the `error` event. Subclass extension point.
     */
    fireError: function _fireError(params) {
      return this.fireEvent("error", params);
    },
    /**
     * Attaches a handler to the `close` event.
     */
    attachClose: function _attachClose(handler, listener) {
      this.attachEvent("close", handler, listener);
      return this;
    },
    /**
     * Detaches a handler from the `close` event.
     */
    detachClose: function _detachClose(handler, listener) {
      this.detachEvent("close", handler, listener);
      return this;
    },
    /**
     * Fires the `close` event. Subclass extension point.
     */
    fireClose: function _fireClose(params) {
      return this.fireEvent("close", params);
    },
    /**
     * Attaches a handler to the `message` event. Fires for every inbound frame.
     */
    attachMessage: function _attachMessage(handler, listener) {
      this.attachEvent("message", handler, listener);
      return this;
    },
    /**
     * Detaches a handler from the `message` event.
     */
    detachMessage: function _detachMessage(handler, listener) {
      this.detachEvent("message", handler, listener);
      return this;
    },
    /**
     * Fires the `message` event. Subclass extension point.
     */
    fireMessage: function _fireMessage(params) {
      return this.fireEvent("message", params);
    },
    /**
     * Attaches a handler to the `retryScheduled` event.
     */
    attachRetryScheduled: function _attachRetryScheduled(handler, listener) {
      this.attachEvent("retryScheduled", handler, listener);
      return this;
    },
    /**
     * Detaches a handler from the `retryScheduled` event.
     */
    detachRetryScheduled: function _detachRetryScheduled(handler, listener) {
      this.detachEvent("retryScheduled", handler, listener);
      return this;
    },
    /**
     * Fires the `retryScheduled` event. Subclass extension point.
     */
    fireRetryScheduled: function _fireRetryScheduled(params) {
      return this.fireEvent("retryScheduled", params);
    },
    /**
     * Attaches a handler to the `retryReset` event.
     */
    attachRetryReset: function _attachRetryReset(handler, listener) {
      this.attachEvent("retryReset", handler, listener);
      return this;
    },
    /**
     * Detaches a handler from the `retryReset` event.
     */
    detachRetryReset: function _detachRetryReset(handler, listener) {
      this.detachEvent("retryReset", handler, listener);
      return this;
    },
    /**
     * Fires the `retryReset` event. Subclass extension point.
     */
    fireRetryReset: function _fireRetryReset(params) {
      return this.fireEvent("retryReset", params);
    },
    /**
     * Attaches a handler to the `retryMaxAttemptsReached` event.
     */
    attachRetryMaxAttemptsReached: function _attachRetryMaxAttemptsReached(handler, listener) {
      this.attachEvent("retryMaxAttemptsReached", handler, listener);
      return this;
    },
    /**
     * Detaches a handler from the `retryMaxAttemptsReached` event.
     */
    detachRetryMaxAttemptsReached: function _detachRetryMaxAttemptsReached(handler, listener) {
      this.detachEvent("retryMaxAttemptsReached", handler, listener);
      return this;
    },
    /**
     * Fires the `retryMaxAttemptsReached` event. Subclass extension point.
     */
    fireRetryMaxAttemptsReached: function _fireRetryMaxAttemptsReached(params) {
      return this.fireEvent("retryMaxAttemptsReached", params);
    },
    // ---------------------------------------------------------------------------
    // Internal socket event handlers
    // ---------------------------------------------------------------------------
    _onOpen: function _onOpen() {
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
    },
    _onError: function _onError() {
      this.fireError({});
    },
    _detachSocket: function _detachSocket(socket) {
      socket.detachOpen(this._onOpen, this);
      socket.detachError(this._onError, this);
      socket.detachClose(this._onClose, this);
      socket.detachMessage(this._onMessage, this);
    },
    _scheduleReconnect: function _scheduleReconnect() {
      this._retryStrategy.schedule(() => {
        this._attemptReconnect();
      });
    },
    _attemptReconnect: function _attemptReconnect() {
      if (this._closed || this._destroyed || this._socket !== null || this._reconnecting) return;
      if (!this._beforeReconnect) {
        logger.info("WebSocketService: reconnect attempt");
        this._openForRetry();
        return;
      }
      this._reconnecting = true;
      void this._runBeforeReconnect(this._reconnectEpoch);
    },
    _runBeforeReconnect: async function _runBeforeReconnect(epoch) {
      let proceed = true;
      try {
        const result = await this._beforeReconnect?.();
        proceed = result !== false;
      } catch (error) {
        logger.warning("WebSocketService: beforeReconnect hook failed; deferring reconnect", error instanceof Error ? error.message : String(error));
        proceed = false;
      } finally {
        if (epoch === this._reconnectEpoch) {
          this._reconnecting = false;
        }
      }
      if (epoch !== this._reconnectEpoch || this._closed || this._destroyed || this._socket !== null) {
        return;
      }
      if (!proceed) {
        this._scheduleReconnect();
        return;
      }
      logger.info("WebSocketService: reconnect attempt");
      this._openForRetry();
    },
    _openForRetry: function _openForRetry() {
      this._retrying = true;
      try {
        this.setupConnection(this._connectionUrl, this._usePCP);
      } finally {
        this._retrying = false;
      }
    },
    _resumeFromNetworkEvent: function _resumeFromNetworkEvent() {
      if (this._destroyed || this._closed || this._socket !== null || this._connectionUrl === "" || this._reconnecting) {
        return;
      }
      this._retryStrategy.reset();
      if (this._destroyed || this._closed || this._socket !== null) return;
      this._attemptReconnect();
    },
    _onClose: function _onClose(event) {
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
      const params = event.getParameters();
      const code = params.code !== undefined ? Number(params.code) : undefined;
      this.fireClose({
        code
      });

      // A close listener that called close() or opened a new socket has opted out of the retry.
      if (this._closed || this._destroyed || this._socket !== null) return;
      if (code !== 1000) {
        this._scheduleReconnect();
      }
    },
    _onMessage: function _onMessage(event) {
      this._resetWatchdog();

      // @openui5/types declares `SapPcpWebSocket$MessageEventParameters.pcpFields`
      // as `string` while the runtime shape is `Record<string, string>`;
      // verified still divergent at @openui5/types 1.140.
      const params = event.getParameters();
      this.fireMessage({
        data: params.data ?? "",
        pcpFields: params.pcpFields
      });
    },
    // ---------------------------------------------------------------------------
    // Heartbeat / stall detection
    // ---------------------------------------------------------------------------
    /**
     * Arms the periodic probe and watchdog against the current `_socket`.
     * No-op when the heartbeat is disabled (`heartbeatInterval === 0`) or
     * no socket is bound. Always disarms first so re-arming on reconnection
     * cannot leak the previous timers.
     */
    _armHeartbeat: function _armHeartbeat() {
      if (this._heartbeatInterval === 0) return;
      if (this._socket === null) return;
      this._disarmHeartbeat();
      this._heartbeatTimer = setInterval(() => {
        this.fireHeartbeatProbe({});
      }, this._heartbeatInterval);
      this._resetWatchdog();
    },
    /** Clears the probe interval and watchdog timer. Idempotent. */_disarmHeartbeat: function _disarmHeartbeat() {
      if (this._heartbeatTimer !== null) {
        clearInterval(this._heartbeatTimer);
        this._heartbeatTimer = null;
      }
      if (this._watchdogTimer !== null) {
        clearTimeout(this._watchdogTimer);
        this._watchdogTimer = null;
      }
    },
    /**
     * Restarts the watchdog deadline. Called on every inbound frame and
     * once when the heartbeat is armed. Skipped when the feature is off so
     * the timer never appears.
     */
    _resetWatchdog: function _resetWatchdog() {
      if (this._heartbeatInterval === 0 || this._socket === null) return;
      if (this._watchdogTimer !== null) {
        clearTimeout(this._watchdogTimer);
      }
      this._watchdogTimer = setTimeout(() => {
        this._onWatchdogExpire();
      }, this._heartbeatTimeout);
    },
    /**
     * Watchdog expiry path. Detaches from the stalled socket immediately so a
     * blackholed TCP / Wi-Fi dead-zone cannot stall in `CLOSING` for 30-120+ s
     * waiting for a native `close` event, requests `socket.close()` best-effort,
     * fires `close({ code: undefined })`, and schedules a reconnect right away.
     */
    _onWatchdogExpire: function _onWatchdogExpire() {
      const socket = this._socket;
      if (socket === null) return;
      logger.info("WebSocketService: heartbeat watchdog expired; detaching socket to trigger retry");
      if (this._stableTimer !== null) {
        clearTimeout(this._stableTimer);
        this._stableTimer = null;
      }
      this._disarmHeartbeat();
      this._socket = null;
      this._detachSocket(socket);
      socket.close();
      this.fireClose({
        code: undefined
      });
      if (this._closed || this._destroyed || this._socket !== null) return;
      this._scheduleReconnect();
    },
    /** Attaches a handler to the `heartbeatProbe` event. */attachHeartbeatProbe: function _attachHeartbeatProbe(handler, listener) {
      this.attachEvent("heartbeatProbe", handler, listener);
      return this;
    },
    /** Detaches a handler from the `heartbeatProbe` event. */detachHeartbeatProbe: function _detachHeartbeatProbe(handler, listener) {
      this.detachEvent("heartbeatProbe", handler, listener);
      return this;
    },
    /** Fires the `heartbeatProbe` event. Subclass extension point. */fireHeartbeatProbe: function _fireHeartbeatProbe(params) {
      return this.fireEvent("heartbeatProbe", params);
    }
  });
  return WebSocketService;
});
//# sourceMappingURL=WebSocketService-dbg.js.map
