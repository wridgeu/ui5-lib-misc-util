sap.ui.define(["sap/ui/model/json/JSONModel", "ui5/misc/util/actions/ActionState", "./BaseController"], function (JSONModel, __ActionState, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const ActionState = _interopRequireDefault(__ActionState);
  const disabled = __ActionState["disabled"];
  const enabled = __ActionState["enabled"];
  const BaseController = _interopRequireDefault(__BaseController);
  const INITIAL_SCENARIO = {
    huWeighed: false,
    binVerified: true,
    huClosed: false,
    wtOpen: true
  };

  /**
   * @namespace demo.util.app.controller
   */
  const ConfirmActionController = BaseController.extend("demo.util.app.controller.ConfirmActionController", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this._actionState = null;
      this._delayResolve = null;
      this._delayEpoch = 0;
      this._routeActive = true;
    },
    onInit: function _onInit() {
      const scenarioModel = new JSONModel({
        ...INITIAL_SCENARIO
      });
      const playgroundModel = new JSONModel({
        holdDurationMs: 800,
        holdVariant: "Bar",
        asyncDelay: false,
        repeatable: false,
        eventLog: ""
      });
      const view = this.getView();
      view.setModel(scenarioModel, "scenario");
      view.setModel(playgroundModel, "playground");
      const i18n = this.getOwnerComponent().getModel("i18n");
      this._actionState = new ActionState({
        state: {
          ...INITIAL_SCENARIO
        },
        i18n,
        explainWhenDisabled: ["closeHu"],
        rules: {
          closeHu: s => {
            if (s.huClosed) return disabled("confirmAction.reason.huAlreadyClosed");
            if (!s.huWeighed) return disabled("confirmAction.reason.weighHuFirst");
            return enabled();
          },
          zeroStock: s => s.binVerified ? enabled() : disabled("confirmAction.reason.verifyBinFirst"),
          postGi: s => s.huClosed ? enabled() : disabled("confirmAction.reason.closeHuFirst"),
          cancelWt: s => s.wtOpen ? enabled() : disabled("confirmAction.reason.wtAlreadyCancelled")
        },
        handlers: {
          closeHu: () => this._runSimulatedAction("closeHu", {
            huClosed: true
          }),
          zeroStock: () => this._runSimulatedAction("zeroStock", {}),
          postGi: () => this._runSimulatedAction("postGi", {}),
          cancelWt: () => this._runSimulatedAction("cancelWt", {
            wtOpen: false
          })
        }
      });
      view.setModel(this._actionState.getModel(), "actions");
      this.getRouter()?.attachRouteMatched(this._onRouteMatched, this);
    },
    onExit: function _onExit() {
      this._routeActive = false;
      this.getRouter()?.detachRouteMatched(this._onRouteMatched, this);
      this._cancelPendingDelay();
      this._actionState?.destroy();
      this._actionState = null;
    },
    onScenarioChange: function _onScenarioChange() {
      const data = this._scenarioModel()?.getData();
      if (!data) return;
      this._actionState?.setState({
        ...data
      });
    },
    onEnableHoldActions: function _onEnableHoldActions() {
      const model = this._scenarioModel();
      if (!model) return;
      const next = {
        ...model.getData(),
        huClosed: true,
        wtOpen: true
      };
      model.setData(next);
      this._actionState?.setState(next);
      this.logEvent("enableHoldActions()");
    },
    onResetScenario: function _onResetScenario() {
      this._cancelPendingDelay();
      const model = this._scenarioModel();
      if (!model) return;
      model.setData({
        ...INITIAL_SCENARIO
      });
      this._actionState?.setState({
        ...INITIAL_SCENARIO
      });
      this._actionState?.setMessage("", "Information");
      this.logEvent("resetScenario()");
    },
    // #region doc:confirm-handlers
    onConfirm: function _onConfirm(id, event) {
      const method = event.getParameter("method") ?? "";
      this.logEvent(`confirm("${id}", method="${method}")`);
      void this._actionState?.execute(id);
    },
    onBlocked: function _onBlocked(id, event) {
      const reason = event.getParameter("reason") ?? "";
      this.logEvent(`blockedPress("${id}", reason="${reason}")`);
      void this._actionState?.execute(id);
    },
    // #endregion doc:confirm-handlers
    _onRouteMatched: function _onRouteMatched(event) {
      if (event.getParameter("name") === "confirmAction") {
        this._routeActive = true;
        return;
      }
      this._routeActive = false;
      this._cancelPendingDelay();
    },
    _cancelPendingDelay: function _cancelPendingDelay() {
      this._delayEpoch++;
      if (this._delayTimer !== undefined) {
        window.clearTimeout(this._delayTimer);
        this._delayTimer = undefined;
      }
      const resolve = this._delayResolve;
      this._delayResolve = null;
      resolve?.();
    },
    _runSimulatedAction: async function _runSimulatedAction(id, patch) {
      if (!this._routeActive || !this._actionState || this._actionState.isDestroyed()) {
        return;
      }
      const epoch = this._delayEpoch;
      const playground = this.getView()?.getModel("playground");
      if (playground?.getProperty("/asyncDelay")) {
        await new Promise(resolve => {
          this._delayResolve = resolve;
          this._delayTimer = window.setTimeout(() => {
            this._delayTimer = undefined;
            this._delayResolve = null;
            resolve();
          }, 500);
        });
      }
      const model = this._scenarioModel();
      if (epoch !== this._delayEpoch || !model || !this._actionState || this._actionState.isDestroyed()) {
        return;
      }
      const repeatable = Boolean(playground?.getProperty("/repeatable"));
      const next = repeatable ? {
        ...model.getData()
      } : {
        ...model.getData(),
        ...patch
      };
      model.setData(next);
      this._actionState.setState(next);
      this._actionState.setMessage(await this._formatSuccessMessage(id), "Success");
    },
    _formatSuccessMessage: async function _formatSuccessMessage(id) {
      const i18n = this.getOwnerComponent().getModel("i18n");
      const bundle = i18n ? await i18n.getResourceBundle() : undefined;
      const labelKeys = {
        closeHu: "confirmAction.closeHu",
        zeroStock: "confirmAction.zeroStock",
        postGi: "confirmAction.postGiShort",
        cancelWt: "confirmAction.cancelWtShort"
      };
      const actionLabel = bundle?.getText(labelKeys[id]) ?? id;
      return bundle?.getText("confirmAction.executedSuccess", [actionLabel]) ?? `Executed "${actionLabel}" successfully.`;
    },
    _scenarioModel: function _scenarioModel() {
      return this.getView()?.getModel("scenario");
    }
  });
  return ConfirmActionController;
});
//# sourceMappingURL=ConfirmAction-dbg.controller.js.map
