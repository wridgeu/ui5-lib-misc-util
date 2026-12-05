sap.ui.define(["sap/ui/core/library", "sap/ui/model/json/JSONModel", "demo/util/app/thirdparty/zod", "./BaseController"], function (sap_ui_core_library, JSONModel, __zod, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const z = __zod["z"];
  const BaseController = _interopRequireDefault(__BaseController);
  /** The mock server's greeting frame (see wsmock/wsdata/notifications.ts). */
  const Hello = z.object({
    greeting: z.string(),
    mode: z.string(),
    at: z.string()
  });
  const MAX_FEED_ENTRIES = 100;
  const URL_NORMAL = "/ws/notifications";
  const URL_FAILING = "/ws/notifications-broken";
  const INITIAL_STATE = {
    usePcp: false,
    connected: false,
    statusText: "Disconnected",
    statusState: "None",
    retryStatus: "idle",
    retryExhausted: false,
    /** idle | stopped | scheduled | exhausted; the view binds this, not the display text. */
    retryState: "idle",
    lastEvent: "—",
    svcState: "isConnected: false, isPCP: false",
    forcePcpFields: false,
    /** A retry is scheduled and not yet exhausted. */
    retrying: false,
    sendAction: "PING",
    sendPayload: '{"t":1}',
    feed: [],
    rawPayload: "hello",
    rawPcpFields: "action:HELLO",
    rawFeed: [],
    eventLog: ""
  };

  /**
   * Controller for the WebSocket demo view. Exercises both layers of the
   * WebSocket API:
   *
   * - Layer 1 (transport): the component's `WebSocketService`, used directly
   *   for raw send + raw frame log.
   * - Layer 2 (router): the component's `WebSocketActionRouter`, used for
   *   action-routed send + action feed.
   *
   * Both share the single component-scoped service instance, so connection
   * state is shared too.
   *
   * @namespace demo.util.app.controller
   */
  const WebSocketDemo = BaseController.extend("demo.util.app.controller.WebSocketDemo", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.currentUrl = URL_NORMAL;
      // Bound service-event handlers. Stored once so the same reference can be
      // passed to attach* in onInit and detach* in onExit.
      this._onMessage = this._handleMessage.bind(this);
      this._onOpen = this._handleOpen.bind(this);
      this._onClose = this._handleClose.bind(this);
      this._onError = this._handleError.bind(this);
      this._onRetryScheduled = this._handleRetryScheduled.bind(this);
      this._onRetryReset = this._handleRetryReset.bind(this);
      this._onRetryMaxAttemptsReached = this._handleRetryMaxAttemptsReached.bind(this);
      // #region doc:ws-router-register
      // Bound action handlers for the router.
      this._onHello = hello => this._recordAction("recv", "HELLO", hello);
      this._onPong = data => this._recordAction("recv", "PONG", data);
      this._onOrderUpdateAck = data => this._recordAction("recv", "ORDER_UPDATE_ACK", data);
    },
    onInit: function _onInit() {
      const model = new JSONModel({
        ...INITIAL_STATE
      });
      this.getView().setModel(model, "playground");
      this.wsService = this.getOwnerComponent().getWebSocketService();
      this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();

      // Layer-2: action handlers register on the router. Each callback
      // pushes an entry into the action feed.
      this.wsRouter.registerAction("HELLO", Hello, this._onHello);
      this.wsRouter.registerAction("PONG", this._onPong);
      this.wsRouter.registerAction("ORDER_UPDATE_ACK", this._onOrderUpdateAck);
      // #endregion doc:ws-router-register

      // Layer-1: every inbound frame appears in the raw frame log.
      // Router dispatch and this listener fire independently on the same
      // frame; they are not mutually exclusive.
      this.wsService.attachMessage(this._onMessage);
      this.wsService.attachOpen(this._onOpen);
      this.wsService.attachClose(this._onClose);
      this.wsService.attachError(this._onError);
      this.wsService.attachRetryScheduled(this._onRetryScheduled);
      this.wsService.attachRetryReset(this._onRetryReset);
      this.wsService.attachRetryMaxAttemptsReached(this._onRetryMaxAttemptsReached);
    },
    onExit: function _onExit() {
      // The service and router are component-owned; only undo this
      // controller's subscriptions, in reverse attach order.
      this.wsService.detachRetryMaxAttemptsReached(this._onRetryMaxAttemptsReached);
      this.wsService.detachRetryReset(this._onRetryReset);
      this.wsService.detachRetryScheduled(this._onRetryScheduled);
      this.wsService.detachError(this._onError);
      this.wsService.detachClose(this._onClose);
      this.wsService.detachOpen(this._onOpen);
      this.wsService.detachMessage(this._onMessage);
      this.wsRouter.unregisterAction("ORDER_UPDATE_ACK", this._onOrderUpdateAck);
      this.wsRouter.unregisterAction("PONG", this._onPong);
      this.wsRouter.unregisterAction("HELLO", this._onHello);
    },
    // #region doc:ws-raw-message
    _handleMessage: function _handleMessage(event) {
      const data = event.getParameter("data");
      const pcpFields = event.getParameter("pcpFields");
      this._recordRaw("recv", data, pcpFields);
    },
    // #endregion doc:ws-raw-message
    _handleOpen: function _handleOpen() {
      const model = this.getView().getModel("playground");
      // Ground truth for the connection mode is the service; the model's
      // /usePcp is the toggle for the *next* setupConnection and may drift
      // from reality if the user toggles during a retry, so resync it here.
      const usePcp = this.wsService.isPCP();
      model.setProperty("/usePcp", usePcp);
      model.setProperty("/connected", true);
      model.setProperty("/statusText", `Connected (${usePcp ? "PCP" : "plain"})`);
      model.setProperty("/statusState", "Success");
      model.setProperty("/retryExhausted", false);
      model.setProperty("/retrying", false);
      // Clear retry text proactively; retryReset also sets "idle" after
      // stabilityThreshold, but that is up to 1s after open.
      model.setProperty("/retryStatus", "idle");
      model.setProperty("/retryState", "idle");
      const text = `Connected (${usePcp ? "PCP" : "plain"})`;
      model.setProperty("/lastEvent", text);
      this._refreshSvcState();
      this.announce(text, InvisibleMessageMode.Polite);
      this.logEvent(`open (usePCP=${usePcp})`);
    },
    _handleClose: function _handleClose(event) {
      const model = this.getView().getModel("playground");
      const code = event.getParameter("code");
      model.setProperty("/connected", false);
      model.setProperty("/statusText", `Disconnected (${code ?? "manual"})`);
      // A manual close (no code) is user intent: neutral, not Warning.
      model.setProperty("/statusState", code === undefined ? "None" : "Warning");
      // retryScheduled follows an abnormal close and overwrites this; if it
      // never does, the retry row must not claim "idle".
      if (code !== undefined && model.getProperty("/retryState") !== "exhausted") {
        model.setProperty("/retryState", "stopped");
      }
      const text = `Disconnected (${code ?? "manual"})`;
      model.setProperty("/lastEvent", text);
      this._refreshSvcState();
      this.announce(text, InvisibleMessageMode.Polite);
      this.logEvent(`close ${code ?? "(manual)"}`);
    },
    _handleError: function _handleError() {
      const model = this.getView().getModel("playground");
      this.logEvent("error event");
      model.setProperty("/statusState", "Error");
      model.setProperty("/lastEvent", "Error event");
    },
    _handleRetryScheduled: function _handleRetryScheduled(event) {
      const model = this.getView().getModel("playground");
      const attempt = event.getParameter("attempt");
      const delay = event.getParameter("delay");
      model.setProperty("/retryStatus", `attempt #${attempt} in ${Math.round(delay)} ms`);
      model.setProperty("/retrying", true);
      model.setProperty("/retryState", "scheduled");
      model.setProperty("/lastEvent", `Retry #${attempt} scheduled in ${Math.round(delay)} ms`);
      this.logEvent(`retryScheduled #${attempt} +${Math.round(delay)}ms`);
    },
    _handleRetryReset: function _handleRetryReset() {
      const model = this.getView().getModel("playground");
      model.setProperty("/retryStatus", "idle");
      model.setProperty("/retryExhausted", false);
      model.setProperty("/retrying", false);
      model.setProperty("/retryState", "idle");
    },
    _handleRetryMaxAttemptsReached: function _handleRetryMaxAttemptsReached(event) {
      const model = this.getView().getModel("playground");
      const attempts = event.getParameter("attempts");
      model.setProperty("/retryStatus", `max attempts reached (${attempts})`);
      model.setProperty("/retryExhausted", true);
      model.setProperty("/retrying", false);
      model.setProperty("/retryState", "exhausted");
      const text = `Retry gave up after ${attempts} attempts`;
      model.setProperty("/lastEvent", text);
      this.announce(text, InvisibleMessageMode.Assertive);
      this.logEvent(`retryMaxAttemptsReached after ${attempts}`);
    },
    onConnect: function _onConnect() {
      this._connect(URL_NORMAL);
    },
    onConnectFailing: function _onConnectFailing() {
      this._connect(URL_FAILING);
    },
    /** reconnect() reopens the last URL and mode with a fresh retry budget. */onReconnect: function _onReconnect() {
      this.logEvent("reconnect()");
      this._resetRetryRow();
      this.wsService.reconnect();
    },
    /**
     * setupConnection() resets an exhausted retry budget itself. Only a socket
     * that is still bound (open or opening) must be closed to switch endpoints.
     */
    _connect: function _connect(url) {
      this.currentUrl = url;
      const model = this.getView().getModel("playground");
      const usePcp = model.getProperty("/usePcp");
      this.logEvent(`setupConnection ${url} usePCP=${usePcp}`);
      if (this.wsService.isConnected() || this.wsService.isConnecting()) this.wsService.close();
      this._resetRetryRow();
      this.wsService.setupConnection(url, usePcp);
    },
    _resetRetryRow: function _resetRetryRow() {
      const model = this.getView().getModel("playground");
      model.setProperty("/retryExhausted", false);
      model.setProperty("/retrying", false);
      model.setProperty("/retryState", "idle");
      model.setProperty("/retryStatus", "idle");
    },
    /** Advanced: setupConnection while a socket is bound; the library warns and keeps the socket. */onConnectAgain: function _onConnectAgain() {
      const model = this.getView().getModel("playground");
      const usePcp = model.getProperty("/usePcp");
      this.wsService.setupConnection(this.currentUrl, usePcp);
      this.logEvent("setupConnection while connected: the library warned and kept the socket");
    },
    onClearRawFeed: function _onClearRawFeed() {
      this.getView().getModel("playground").setProperty("/rawFeed", []);
    },
    onClearFeed: function _onClearFeed() {
      this.getView().getModel("playground").setProperty("/feed", []);
    },
    onClearEventLog: function _onClearEventLog() {
      this.getView().getModel("playground").setProperty("/eventLog", "");
    },
    _refreshSvcState: function _refreshSvcState() {
      const model = this.getView().getModel("playground");
      model.setProperty("/svcState", `isConnected: ${this.wsService.isConnected()}, isPCP: ${this.wsService.isPCP()}`);
    },
    onDisconnect: function _onDisconnect() {
      this.logEvent("close()");
      this.wsService.close();
    },
    // ---- Layer-2 (router) actions ----
    // #region doc:ws-router-send
    onPing: function _onPing() {
      this._sendAction("PING", {
        t: Date.now()
      });
    },
    onOrderUpdate: function _onOrderUpdate() {
      this._sendAction("ORDER_UPDATE", {
        orderId: "1000001",
        status: "CONF"
      });
    },
    // #endregion doc:ws-router-send
    onForceServerClose: function _onForceServerClose() {
      this._sendAction("DISCONNECT");
    },
    onForceServerTerminate: function _onForceServerTerminate() {
      this._sendAction("TERMINATE");
    },
    onSendCustom: function _onSendCustom() {
      const model = this.getView().getModel("playground");
      const action = model.getProperty("/sendAction") ?? "";
      const payloadRaw = model.getProperty("/sendPayload") ?? "";
      let data;
      if (payloadRaw.trim() === "") {
        data = undefined;
      } else {
        try {
          data = JSON.parse(payloadRaw);
        } catch {
          data = payloadRaw;
        }
      }
      this._sendAction(action, data);
    },
    // ---- Layer-1 (raw transport) action ----
    // #region doc:ws-raw-send
    onSendRaw: function _onSendRaw() {
      const model = this.getView().getModel("playground");
      const payload = model.getProperty("/rawPayload") ?? "";
      const pcpFieldsRaw = model.getProperty("/rawPcpFields") ?? "";
      const usePcp = model.getProperty("/usePcp");
      const force = model.getProperty("/forcePcpFields");
      const pcpFields = usePcp || force ? this._parsePcpFields(pcpFieldsRaw) : undefined;
      try {
        this.wsService.send(payload, pcpFields);
        this._recordRaw("send", payload, pcpFields);
        if (force && !usePcp && pcpFields) {
          this.logEvent("raw send with PCP fields on a plain socket: the library warned and dropped them");
        }
      } catch (err) {
        this.logEvent(`raw send failed: ${err.message}`);
      }
    },
    // #endregion doc:ws-raw-send
    _sendAction: function _sendAction(action, data) {
      this.wsRouter.sendAction(action, data);
      this._recordAction("send", action, data);
    },
    _recordAction: function _recordAction(direction, action, data) {
      const model = this.getView().getModel("playground");
      let summary;
      try {
        summary = data === undefined ? "" : JSON.stringify(data);
      } catch {
        summary = String(data);
      }
      const mode = model.getProperty("/usePcp") ? "pcp" : "plain";
      const entry = {
        at: new Date().toLocaleTimeString(),
        direction,
        action,
        summary,
        mode
      };
      const current = model.getProperty("/feed") || [];
      const next = [entry, ...current].slice(0, MAX_FEED_ENTRIES);
      model.setProperty("/feed", next);
    },
    _recordRaw: function _recordRaw(direction, data, pcpFields) {
      const model = this.getView().getModel("playground");
      const fieldsStr = pcpFields === undefined || Object.keys(pcpFields).length === 0 ? "(none)" : Object.entries(pcpFields).map(([k, v]) => `${k}:${v}`).join(", ");
      const entry = {
        at: new Date().toLocaleTimeString(),
        direction,
        data,
        pcpFields: fieldsStr
      };
      const current = model.getProperty("/rawFeed") || [];
      const next = [entry, ...current].slice(0, MAX_FEED_ENTRIES);
      model.setProperty("/rawFeed", next);
    },
    /**
     * Formatter for the per-entry wire-format row in the action feed. Re-derives
     * the on-the-wire display string from the entry's `mode`, `action`, and
     * already-stringified `summary`, so the model does not have to carry a
     * pre-computed `wire` field.
     */
    formatActionWire: function _formatActionWire(mode, action, summary) {
      const body = summary || "(empty)";
      if (mode === "pcp") {
        return `wire: PCP headers [pcp-action:MESSAGE · pcp-body-type:text]  +  custom field [action:${action ?? ""}]  +  body ${body}`;
      }
      let envelope;
      try {
        const parsedData = summary ? JSON.parse(summary) : undefined;
        envelope = JSON.stringify({
          action: action ?? "",
          data: parsedData
        });
      } catch {
        envelope = `{ "action": ${JSON.stringify(action ?? "")}, "data": ${JSON.stringify(summary)} }`;
      }
      return `wire: body ${envelope}`;
    },
    /**
     * Formatter for the wire-format preview under the action-router Send
     * panel. Shows the difference between PCP (action in custom header,
     * payload in body) and plain (envelope in body) before the user clicks
     * Send. Mirrors the parse-then-fallback semantics of `onSendCustom`, so
     * a non-JSON payload previews as a JSON string literal rather than an
     * error: the frame still sends with the raw text as `data`.
     */
    formatWirePreview: function _formatWirePreview(usePcp, action, payload) {
      const rawAction = typeof action === "string" ? action : "";
      const rawPayload = typeof payload === "string" && payload.trim() ? payload : "";
      const emptyActionNote = rawAction.length === 0 ? " (empty action: dispatches only if a handler is registered for the empty string)" : "";
      let parsedData;
      if (rawPayload.length === 0) {
        parsedData = undefined;
      } else {
        try {
          parsedData = JSON.parse(rawPayload);
        } catch {
          parsedData = rawPayload;
        }
      }
      if (usePcp) {
        const body = parsedData === undefined ? "(empty)" : JSON.stringify(parsedData);
        return `PCP wire: header action:${rawAction}, body ${body}${emptyActionNote}`;
      }
      return `Plain wire: ${JSON.stringify({
        action: rawAction,
        data: parsedData
      })}${emptyActionNote}`;
    },
    /**
     * Parses a comma-separated `key:value, key:value` string into a record.
     * Malformed entries are skipped; returns undefined when none remain.
     */
    _parsePcpFields: function _parsePcpFields(input) {
      const trimmed = input.trim();
      if (trimmed === "") return undefined;
      const fields = {};
      for (const pair of trimmed.split(",")) {
        const idx = pair.indexOf(":");
        if (idx === -1) continue;
        const key = pair.slice(0, idx).trim();
        const value = pair.slice(idx + 1).trim();
        if (key === "") continue;
        fields[key] = value;
      }
      return Object.keys(fields).length > 0 ? fields : undefined;
    }
  });
  return WebSocketDemo;
});
//# sourceMappingURL=WebSocketDemo-dbg.controller.js.map
