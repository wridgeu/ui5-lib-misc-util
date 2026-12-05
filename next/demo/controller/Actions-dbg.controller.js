sap.ui.define(["sap/ui/core/library", "sap/ui/model/json/JSONModel", "ui5/misc/util/actions/ActionState", "../model/packingActions", "./BaseController"], function (sap_ui_core_library, JSONModel, __ActionState, ___model_packingActions, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const ActionState = _interopRequireDefault(__ActionState);
  const applyPackingAction = ___model_packingActions["applyPackingAction"];
  const explainWhenDisabled = ___model_packingActions["explainWhenDisabled"];
  const initialPackingState = ___model_packingActions["initialPackingState"];
  const packingRules = ___model_packingActions["packingRules"];
  const BaseController = _interopRequireDefault(__BaseController);
  /** Simulated back-end round trip: long enough to press twice and watch the queue decide. */
  const LATENCY_MS = 600;

  /**
   * Packing station on ActionState: the `packing` model is the domain data, `actions` is
   * the derived view model. Handlers only change domain data; availability follows.
   *
   * @namespace demo.util.app.controller
   */
  const Actions = BaseController.extend("demo.util.app.controller.Actions", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.timers = [];
    },
    // #region doc:actions-lifecycle
    onInit: function _onInit() {
      this.packing = new JSONModel({
        ...initialPackingState
      });
      this.demo = new JSONModel({
        simulateFailure: false
      });
      this.actions = new ActionState({
        state: this.state(),
        rules: packingRules,
        explainWhenDisabled,
        handlers: {
          openHu: () => this.run("openHu"),
          packItem: () => this.run("packItem"),
          weighHu: () => this.run("weighHu"),
          closeHu: () => this.run("closeHu"),
          printLabel: () => this.run("printLabel")
        },
        getText: key => this.text(key)
      });
      const view = this.getView();
      view.setModel(this.packing, "packing");
      view.setModel(this.demo, "demo");
      view.setModel(this.actions.getModel(), "actions");
      void this.getResourceBundle().then(bundle => {
        this.bundle = bundle;
        this.actions.refresh();
      });
    },
    onExit: function _onExit() {
      this.timers.forEach(id => window.clearTimeout(id));
      this.actions.destroy();
    },
    /**
     * Every button and shortcut calls this; `execute` decides, queues and explains. The
     * MessageStrip is no live region, so a screen reader hears `/message` only through `announce`.
     */
    onAction: async function _onAction(action) {
      const result = await this.actions.execute(action);
      // Read right after the await: the next queued action starts only after this line.
      const message = this.actions.getModel().getProperty("/message");
      if (!message) return;
      this.announce(message, result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite);
    },
    // #endregion doc:actions-lifecycle
    /**
     * The scenario controls write the `packing` model two-way; pass the new state on. They bypass
     * `execute()`, so the view makes them read-only while an action runs (`actions>/busy`):
     * read-only keeps focus, disabled would drop it out of the view. A new scenario makes an
     * old message stale, so it is cleared.
     */
    onScenarioChange: function _onScenarioChange() {
      this.sync();
      this.actions.setMessage("", "Information");
    },
    onNewDelivery: function _onNewDelivery() {
      const {
        packagingType,
        deliveryType,
        stationHasPrinter
      } = this.state();
      this.packing.setData({
        ...initialPackingState,
        packagingType,
        deliveryType,
        stationHasPrinter
      });
      this.sync();
      this.actions.setMessage("", "Information");
    },
    // #region doc:actions-run
    run: async function _run(action) {
      await this.wait(LATENCY_MS);
      if (this.demo.getProperty("/simulateFailure")) {
        this.demo.setProperty("/simulateFailure", false);
        throw new Error(this.text("actions.simulatedError"));
      }
      const state = this.state();
      this.packing.setData({
        ...state,
        ...applyPackingAction(action, state)
      });
      this.sync();
      if (action === "printLabel") this.actions.setMessage(this.text("actions.labelPrinted"), "Success");
    },
    /** Here the state is simply the `packing` model's data, passed on unchanged. */sync: function _sync() {
      this.actions.setState(this.state());
    },
    // #endregion doc:actions-run
    state: function _state() {
      return this.packing.getData();
    },
    wait: function _wait(ms) {
      return new Promise(resolve => {
        const id = window.setTimeout(() => {
          this.timers = this.timers.filter(t => t !== id);
          resolve();
        }, ms);
        this.timers.push(id);
      });
    },
    text: function _text(key) {
      return this.bundle?.getText(key) ?? key;
    }
  });
  return Actions;
});
//# sourceMappingURL=Actions-dbg.controller.js.map
