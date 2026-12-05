sap.ui.define(["sap/ui/core/library", "sap/ui/model/json/JSONModel", "./BaseController"], function (sap_ui_core_library, JSONModel, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const InvisibleMessageMode = sap_ui_core_library["InvisibleMessageMode"];
  const BaseController = _interopRequireDefault(__BaseController); // #region doc:dialog-config
  const DIALOGS = {
    SAMPLE: {
      fragmentName: "SampleDialog",
      controllerName: "SampleDialogController",
      closeEvents: ["CANCEL", "SAVE"]
    },
    STACKED_OUTER: {
      fragmentName: "StackedDialogOuter",
      controllerName: "StackedDialogOuterController"
    },
    STACKED_INNER: {
      fragmentName: "StackedDialogInner",
      controllerName: "StackedDialogInnerController"
    },
    // No controllerName: the fragment's handlers run against this view's controller.
    SIMPLE_CONFIRM: {
      fragmentName: "SimpleConfirm"
    }
  };
  // #endregion doc:dialog-config

  /**
   * @namespace demo.util.app.controller
   */
  const Dialog = BaseController.extend("demo.util.app.controller.Dialog", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.openCount = 0;
    },
    onInit: function _onInit() {
      const model = new JSONModel({
        dataToPass: "Hello from playground",
        cacheMode: "destroy",
        popoverTarget: "owner",
        lastEvent: "",
        eventLog: ""
      });
      this.getView().setModel(model, "playground");
      void this.getResourceBundle().then(bundle => {
        this.bundle = bundle;
        this.getView()?.setModel(new JSONModel(this.buildIntro()), "intro");
      });
    },
    onExit: function _onExit() {
      if (this.closeTimer !== undefined) {
        window.clearTimeout(this.closeTimer);
        this.closeTimer = undefined;
      }
      // The component's DialogManager destroys the providers; drop the dead handle.
      this.sampleProvider = undefined;
    },
    /** Falls back to the key until the bundle has loaded. */t: function _t(key, ...args) {
      return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
    },
    buildIntro: function _buildIntro() {
      return {
        title: this.t("dialog.intro.title"),
        goal: this.t("dialog.intro.goal"),
        steps: [1, 2, 3].map(n => ({
          n,
          text: this.t(`dialog.intro.step${n}`)
        })),
        links: []
      };
    },
    /** Records the outcome as "Last event", in the log and for screen readers. */report: function _report(label, logText) {
      const model = this.getView().getModel("playground");
      model.setProperty("/lastEvent", label);
      this.logEvent(logText);
      this.announce(label, InvisibleMessageMode.Polite);
    },
    onPreset: function _onPreset(cacheMode) {
      const model = this.getView().getModel("playground");
      model.setProperty("/cacheMode", cacheMode);
      model.setProperty("/dataToPass", this.t(`dialog.preset.${cacheMode}`));
    },
    /** `reopenMode` reopens the kept dialog in that mode without passing data. */openSample: function _openSample(reopenMode) {
      const model = this.getView().getModel("playground");
      const dataToPass = model.getProperty("/dataToPass");
      const cacheMode = reopenMode ?? model.getProperty("/cacheMode");
      const id = `sampleDlg-${cacheMode}`;
      this.openCount += 1;

      // #region doc:dialog-open
      const provider = this.getOwnerComponent().getDialogManager().open({
        id,
        owner: this.getView(),
        // Without data, a reuse reopen keeps what provider.updateData() set.
        data: reopenMode ? undefined : {
          message: dataToPass,
          cacheMode,
          openCount: this.openCount
        },
        ...DIALOGS.SAMPLE,
        cacheMode
      }).on("SAVE", () => {
        this.report(`SAVE (${cacheMode})`, this.t("dialog.log.eventReceived", "SAVE", cacheMode));
      }).on("CANCEL", () => {
        this.report(`CANCEL (${cacheMode})`, this.t("dialog.log.eventReceived", "CANCEL", cacheMode));
      })
      // Escape is not in closeEvents, so afterClose is the only event it reports.
      .on("afterClose", () => {
        this.logEvent(this.t("dialog.log.afterClose", cacheMode));
        // A destroy-mode provider is dead once closed.
        if (cacheMode === "destroy" && this.sampleProvider === provider) {
          this.sampleProvider = undefined;
        }
      });
      // #endregion doc:dialog-open
      this.sampleProvider = provider;
      return provider;
    },
    onOpenDialog: function _onOpenDialog() {
      this.openSample();
    },
    onOpenAwaitSave: function _onOpenAwaitSave() {
      void this.awaitSave(this.openSample());
    },
    awaitSave: async function _awaitSave(provider) {
      try {
        await provider.once("SAVE");
        if (!this.getView()) return;
        this.logEvent(this.t("dialog.log.onceResolved"));
      } catch {
        if (!this.getView()) return;
        this.logEvent(this.t("dialog.log.onceRejected"));
      }
    },
    /** Runs a provider call on the kept handle; the handle may be dead or missing. */withProvider: function _withProvider(action, call) {
      const provider = this.sampleProvider;
      if (!provider) {
        this.logEvent(this.t("dialog.log.noProvider"));
        return;
      }
      try {
        call(provider);
        this.logEvent(this.t("dialog.log.providerCalled", action));
      } catch (error) {
        this.logEvent(this.t("dialog.log.providerFailed", action, String(error)));
      }
    },
    onProviderClose: function _onProviderClose() {
      this.withProvider("close", provider => provider.close());
    },
    onTimedProviderClose: function _onTimedProviderClose() {
      const provider = this.openSample();
      if (this.closeTimer !== undefined) window.clearTimeout(this.closeTimer);
      this.closeTimer = window.setTimeout(() => {
        this.closeTimer = undefined;
        if (this.sampleProvider === provider) {
          provider.close();
          this.logEvent(this.t("dialog.log.providerCalled", "close"));
        }
      }, 2000);
    },
    onProviderDestroy: function _onProviderDestroy() {
      this.withProvider("destroy", provider => {
        provider.destroy();
        this.sampleProvider = undefined;
      });
    },
    onProviderUpdateData: function _onProviderUpdateData() {
      this.withProvider("updateData", provider => provider.updateData({
        message: this.t("dialog.advanced.updatedMessage"),
        cacheMode: provider.getCacheMode(),
        openCount: this.openCount
      }));
    },
    /** Reopens the kept dialog without data, so an earlier updateData() shows. */onProviderReopen: function _onProviderReopen() {
      const provider = this.sampleProvider;
      if (!provider) {
        this.logEvent(this.t("dialog.log.noProvider"));
        return;
      }
      this.openSample(provider.getCacheMode());
    },
    onProviderInfo: function _onProviderInfo() {
      this.withProvider("getId", provider => {
        this.logEvent(this.t("dialog.log.providerInfo", provider.getId(), provider.getCacheMode(), String(provider.getController() !== undefined)));
      });
    },
    onOpenStackedDialogs: function _onOpenStackedDialogs() {
      // #region doc:dialog-stacked
      this.getOwnerComponent().getDialogManager().open({
        id: "stackedOuter",
        owner: this.getView(),
        ...DIALOGS.STACKED_OUTER
      }).onPersistent("OPEN_INNER", () => {
        this.getOwnerComponent().getDialogManager().open({
          id: "stackedInner",
          owner: this.getView(),
          ...DIALOGS.STACKED_INNER
        }).on("CLOSE_LATEST", () => this.closeLatest()).on("afterClose", () => this.logEvent(this.t("dialog.log.innerClosed")));
        this.logEvent(this.t("dialog.log.innerOpened"));
      }).on("afterClose", () => this.logEvent(this.t("dialog.log.outerClosed")));
      // #endregion doc:dialog-stacked
      this.logEvent(this.t("dialog.log.outerOpened"));
    },
    closeLatest: function _closeLatest() {
      try {
        const closed = this.getOwnerComponent().getDialogManager().closeLatest();
        this.logEvent(this.t(closed ? "dialog.log.closeLatestDone" : "dialog.log.closeLatestNone"));
      } catch (error) {
        this.logEvent(this.t("dialog.log.closeLatestFailed", String(error)));
      }
    },
    onOpenPopover: function _onOpenPopover(event) {
      const model = this.getView().getModel("playground");
      this.getOwnerComponent().getDialogManager().open({
        id: "samplePopover",
        owner: this.getView(),
        fragmentName: "SamplePopover",
        dockingControl: event.getSource(),
        dependentTarget: model.getProperty("/popoverTarget")
      });
    },
    onOpenConfirm: function _onOpenConfirm() {
      this.getOwnerComponent().getDialogManager().open({
        id: "simpleConfirm",
        owner: this.getView(),
        ...DIALOGS.SIMPLE_CONFIRM
      }).on("afterClose", () => this.logEvent(this.t("dialog.log.afterClose", "confirm")));
    },
    onConfirmPress: function _onConfirmPress(event) {
      this.finishConfirm(event, "CONFIRM");
    },
    onDeclinePress: function _onDeclinePress(event) {
      this.finishConfirm(event, "DECLINE");
    },
    finishConfirm: function _finishConfirm(event, result) {
      this.report(result, this.t("dialog.log.fragmentPressed", result));
      event.getSource().getParent().close();
    },
    onOpenProgrammatic: function _onOpenProgrammatic() {
      this.getRouter().navTo("dialogProgrammatic");
    }
  });
  return Dialog;
});
//# sourceMappingURL=Dialog-dbg.controller.js.map
