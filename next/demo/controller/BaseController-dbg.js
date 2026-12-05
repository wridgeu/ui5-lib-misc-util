sap.ui.define(["sap/ui/core/InvisibleMessage", "sap/ui/core/UIComponent", "sap/ui/core/mvc/Controller", "sap/ui/core/routing/History"], function (InvisibleMessage, UIComponent, Controller, History) {
  "use strict";

  /**
   * @namespace demo.util.app.controller
   */
  const BaseController = Controller.extend("demo.util.app.controller.BaseController", {
    getOwnerComponent: function _getOwnerComponent() {
      return Controller.prototype.getOwnerComponent.call(this);
    },
    getRouter: function _getRouter() {
      return UIComponent.getRouterFor(this);
    },
    /**
     * Resolves the component's i18n ResourceBundle. The demo's i18n model
     * is declared `async: true` in the manifest, so `getResourceBundle()`
     * returns a Promise; the helper normalizes the call for controllers
     * that need to look up translated strings explicitly.
     */
    getResourceBundle: async function _getResourceBundle() {
      const i18nModel = this.getOwnerComponent().getModel("i18n");
      return i18nModel.getResourceBundle();
    },
    /**
     * Default back-navigation handler. Prefers genuine browser-history
     * back when the user reached the page via in-app navigation; falls
     * back to a hash-replacing navTo("overview") when there is no
     * previous hash (deep links, refreshed deep-linked pages) so the
     * back stack does not loop on the deep-link entry.
     */
    onNavBack: function _onNavBack() {
      const previousHash = History.getInstance().getPreviousHash();
      if (previousHash !== undefined) {
        window.history.go(-1);
      } else {
        this.getRouter().navTo("overview", {}, undefined, true);
      }
    },
    /**
     * Prepends a timestamped entry to `playground>/eventLog` on the view's
     * `playground` JSONModel. Pairs with the `EventLog` fragment.
     */
    logEvent: function _logEvent(entry) {
      const model = this.getView()?.getModel("playground");
      if (!model) return;
      const current = model.getProperty("/eventLog") || "";
      const timestamp = new Date().toLocaleTimeString();
      model.setProperty("/eventLog", `[${timestamp}] ${entry}\n${current}`);
    },
    /** Empties `playground>/eventLog`; bound to the `EventLog` fragment's Clear button. */onClearLog: function _onClearLog() {
      this.getView()?.getModel("playground")?.setProperty("/eventLog", "");
    },
    /** Announces `text` to screen readers via the shared InvisibleMessage live region. */announce: function _announce(text, mode) {
      InvisibleMessage.getInstance().announce(text, mode);
    }
  });
  return BaseController;
});
//# sourceMappingURL=BaseController-dbg.js.map
