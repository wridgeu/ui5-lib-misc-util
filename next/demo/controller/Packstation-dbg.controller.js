sap.ui.define(["sap/ui/core/library", "sap/ui/core/message/MessageType", "sap/ui/model/json/JSONModel", "ui5/misc/util/actions/ActionState", "ui5/misc/util/focus/FocusHandler", "ui5/misc/util/odata/ODataV2ModelPromisifier", "../model/packstation", "./BaseController"], function (sap_ui_core_library, MessageType, JSONModel, __ActionState, __FocusHandler, __ui5_misc_util_odata_ODataV2ModelPromisifier, ___model_packstation, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const ActionState = _interopRequireDefault(__ActionState);
  const FocusHandler = _interopRequireDefault(__FocusHandler);
  const HTTPMethod = __ui5_misc_util_odata_ODataV2ModelPromisifier["HTTPMethod"];
  const errorKey = ___model_packstation["errorKey"];
  const initialPackstationState = ___model_packstation["initialPackstationState"];
  const orderPath = ___model_packstation["orderPath"];
  const packstationRules = ___model_packstation["packstationRules"];
  const parseOrder = ___model_packstation["parseOrder"];
  const BaseController = _interopRequireDefault(__BaseController);
  /** View-relative id of the dialog's Reload button: `<fragment id>--<button id>`. */
  const RELOAD_BUTTON_ID = "packstationOrder--reloadOrderButton";

  /**
   * Integrated warehouse-order scan-to-confirm workflow: scan an order, read it,
   * review it in a dialog, complete it with an ETag guard, and land focus back on
   * the scanner for the next scan.
   *
   * @namespace demo.util.app.controller
   */
  const Packstation = BaseController.extend("demo.util.app.controller.Packstation", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.destroyed = false;
      this.active = true;
      this.visitEpoch = 0;
    },
    // #region doc:packstation-lifecycle
    onInit: function _onInit() {
      const view = this.getView();
      this.odata = this.getOwnerComponent().getPackstationService();
      this.focusHandler = new FocusHandler(view);
      this.order = new JSONModel({});
      this.scan = new JSONModel({
        error: ""
      });
      this.actions = new ActionState({
        state: {
          ...initialPackstationState
        },
        rules: packstationRules,
        explainWhenDisabled: ["complete"],
        // A second scan while a lookup runs is a double read, not a queued job.
        dropWhileBusy: true,
        handlers: {
          lookup: orderId => typeof orderId === "string" ? this.lookup(orderId) : undefined,
          complete: () => this.complete(),
          reload: () => this.reload(),
          simulateChange: () => this.simulateChange()
        },
        getText: key => this.text(key)
      });
      view.setModel(this.order, "order");
      view.setModel(this.scan, "scan");
      view.setModel(this.actions.getModel(), "actions");
      this.getRouter()?.attachRouteMatched(this.onRouteMatched, this);
      void this.getResourceBundle().then(bundle => {
        if (this.destroyed) return;
        this.bundle = bundle;
        this.actions.refresh();
      });
    },
    onExit: function _onExit() {
      this.destroyed = true;
      this.active = false;
      this.visitEpoch += 1;
      this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
      this.dialog?.destroy();
      this.dialog = undefined;
      this.actions.destroy();
      this.focusHandler.destroy();
      this.order.destroy();
      this.scan.destroy();
    },
    // #endregion doc:packstation-lifecycle
    onRouteMatched: function _onRouteMatched(event) {
      const isOwnRoute = event.getParameter("name") === "packstation";
      if (isOwnRoute) {
        this.active = true;
        this.focusHandler.set("scanInput");
        return;
      }
      if (!this.active) return;
      this.active = false;
      this.visitEpoch += 1;
      this.dialog?.destroy();
      this.dialog = undefined;
      this.focusHandler.clear();
      this.order.setData({});
      this.scan.setProperty("/error", "");
      this.actions.setState({
        ...initialPackstationState
      });
    },
    isStaleVisit: function _isStaleVisit(epoch) {
      return this.destroyed || !this.active || epoch !== this.visitEpoch;
    },
    // #region doc:packstation-scan
    /** Triggers an order lookup for a non-empty parsed scan (`clearOnSubmit` empties the field). */
    onScan: function _onScan(event) {
      const orderId = event.getParameter("value");
      // A scan without digits is a wrong label, not a missed read: say so. An empty Enter stays silent.
      const wrongLabel = !orderId && !!event.getParameter("rawValue");
      this.scan.setProperty("/error", wrongLabel ? this.text("packstation.error.notAnOrder") : "");
      if (orderId && !this.dialog) void this.actions.execute("lookup", orderId);
    },
    onAction: async function _onAction(action) {
      const result = await this.actions.execute(action);
      if (this.destroyed) return;
      const message = String(this.actions.getModel().getProperty("/message") ?? "");
      if (message) {
        this.announce(message, result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite);
      }
    },
    lookup: async function _lookup(orderId) {
      if (this.dialog) return;
      const epoch = this.visitEpoch;
      let order;
      try {
        order = await this.odata.read(orderPath(orderId), {
          parse: parseOrder
        });
      } catch (error) {
        if (this.isStaleVisit(epoch)) return;
        this.showHttpError(error, orderId, () => this.refocusScanner());
        return;
      }
      if (this.isStaleVisit(epoch)) return;
      this.show(order);
      // Refocus on afterClose, not in a button handler: it fires on Close, ESC and navigation.
      const provider = this.getOwnerComponent().getDialogManager().open({
        id: "packstationOrder",
        owner: this.getView(),
        fragmentName: "PackstationOrder"
      });
      this.dialog = provider;
      void provider.once("afterClose").catch(() => undefined).finally(() => {
        if (this.dialog !== provider) return;
        this.dialog = undefined;
        this.refocusScanner();
      });
    },
    // #endregion doc:packstation-scan
    // #region doc:packstation-complete
    complete: async function _complete() {
      const {
        order
      } = this.actions.getState();
      if (!order) return;
      const epoch = this.visitEpoch;
      try {
        await this.odata.callFunction("/CompleteWarehouseOrder", {
          httpMethod: HTTPMethod.POST,
          urlParameters: {
            Warehouse: order.warehouse,
            WarehouseOrder: order.orderId
          },
          // Sent as If-Match: the server answers 412 if the order changed since the read.
          eTag: order.etag
        });
      } catch (error) {
        if (this.isStaleVisit(epoch)) return;
        const conflict = errorKey(error) === "packstation.error.conflict";
        if (conflict) this.actions.setState({
          stale: true
        });
        // Complete's busy state dropped focus to the page; Reload is the way out of a conflict.
        const focusReload = () => {
          if (!this.isStaleVisit(epoch)) this.focusHandler.set(RELOAD_BUTTON_ID);
        };
        this.showHttpError(error, order.orderId, conflict ? focusReload : undefined);
        return;
      }
      if (this.isStaleVisit(epoch)) return;
      this.visitEpoch += 1;
      this.actions.setState({
        ...initialPackstationState
      });
      this.getOwnerComponent().getMessageHandler().showSuccess(this.text("packstation.completed", order.orderId));
      this.dialog?.close();
    },
    // #endregion doc:packstation-complete
    reload: async function _reload() {
      const {
        order
      } = this.actions.getState();
      if (!order) return;
      const epoch = this.visitEpoch;
      try {
        const fresh = await this.odata.read(orderPath(order.orderId), {
          parse: parseOrder
        });
        if (this.isStaleVisit(epoch)) return;
        this.show(fresh);
      } catch (error) {
        if (this.isStaleVisit(epoch)) return;
        this.showHttpError(error, order.orderId);
      }
    },
    /** Demo-only: another user's write, which changes the order's ETag on the server. */simulateChange: async function _simulateChange() {
      const {
        order
      } = this.actions.getState();
      if (!order) return;
      const epoch = this.visitEpoch;
      try {
        await this.odata.update(orderPath(order.orderId), {
          ExecutingResource: order.resource === "RES99" ? "RES98" : "RES99"
        });
      } catch (error) {
        if (this.isStaleVisit(epoch)) return;
        this.showHttpError(error, order.orderId);
        return;
      }
      if (this.isStaleVisit(epoch)) return;
      this.getOwnerComponent().getMessageHandler().showInfo(this.text("packstation.simulated", order.orderId));
    },
    /** No scanner attached: puts the button's `sample` in the field; Enter submits it. */onTry: function _onTry(event) {
      const input = this.byId("scanInput");
      const sample = event.getSource().data("sample");
      if (!input || typeof sample !== "string") return;
      input.setValue(sample);
      input.focus();
    },
    onCloseOrder: function _onCloseOrder() {
      this.visitEpoch += 1;
      this.actions.setState({
        ...initialPackstationState
      });
      this.dialog?.close();
    },
    /** Keeps Escape from closing the dialog while Complete or Reload is in flight. */onEscapeOrder: function _onEscapeOrder(promise) {
      if (this.actions.getModel().getProperty("/busy")) {
        promise.reject();
      } else {
        promise.resolve();
      }
    },
    show: function _show(order) {
      this.order.setData(order);
      this.actions.setState({
        order,
        stale: false
      });
    },
    showHttpError: function _showHttpError(error, orderId, onClose) {
      const key = errorKey(error);
      this.getOwnerComponent().getMessageHandler().handleHttpError(error, this.text(key, orderId), {
        // A conflict is recoverable with Reload; the categorizer would call it an error.
        type: key === "packstation.error.conflict" ? MessageType.Warning : undefined,
        onClose
      });
    },
    refocusScanner: function _refocusScanner() {
      if (this.destroyed) return;
      this.visitEpoch += 1;
      this.order.setData({});
      this.actions.setState({
        ...initialPackstationState
      });
      if (this.active) {
        this.focusHandler.set("scanInput");
      }
    },
    text: function _text(key, ...args) {
      return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
    }
  });
  return Packstation;
});
//# sourceMappingURL=Packstation-dbg.controller.js.map
