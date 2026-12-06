sap.ui.define(["sap/ui/model/json/JSONModel", "./BaseController"], function (JSONModel, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BaseController = _interopRequireDefault(__BaseController);
  /** The part of `sap.ushell.ui5service.ShellUIService` the demo uses (sap.ushell ships no OpenUI5 types). */
  /**
   * Shows the native busy indicator while a page loads. The delay keeps fast
   * navigations flicker-free; the first visit of a page that pulls in a large
   * module (or a service's metadata) is the case it exists for.
   *
   * In the launchpad the shell bar owns back navigation: `app>/inShell` hides the
   * pages' own back buttons and the shell back button runs `onNavBack` on every
   * page but the overview. Standalone, the optional ShellUIService rejects and
   * nothing changes.
   *
   * @namespace demo.util.app.controller
   */
  const App = BaseController.extend("demo.util.app.controller.App", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.showBusy = () => this.setBusy(true);
      this.hideBusy = () => this.setBusy(false);
      this.currentRoute = "";
      this.exited = false;
    },
    onInit: function _onInit() {
      const density = this.getOwnerComponent()?.getContentDensityClass?.();
      if (density) {
        this.getView()?.addStyleClass(density);
      }
      const app = this.byId("app");
      app.setBusyIndicatorDelay(200);
      // Busy until the initial route displays, unless a page is already rendered
      // (avoids an endless busy state if router.initialize() finished before onInit).
      if (!app.getPages?.().length) {
        this.showBusy();
      }
      const router = this.getRouter();
      router.attachBeforeRouteMatched(this.showBusy, this);
      router.attachBypassed(this.onBypassed, this);
      router.attachRouteMatched(this.onRouteMatched, this);
      router.getTargets()?.attachDisplay(this.hideBusy, this);
      const appState = new JSONModel({
        inShell: false
      });
      this.getView()?.setModel(appState, "app");
      this.getOwnerComponent().getService("ShellUIService").then(service => {
        if (this.exited) return;
        this.shellUIService = service;
        appState.setProperty("/inShell", true);
        this.updateShellBackNavigation();
      }).catch(() => {
        // Optional service: rejects outside the launchpad, where the pages keep their own back button.
      });
    },
    onExit: function _onExit() {
      this.exited = true;
      // During FLP Component.destroy(), UIComponent tears down its router and
      // services before destroying the root view; guard both so teardown stays
      // exception-free and does not call into an already-destroyed ShellUIService.
      const router = this.getRouter();
      if (router) {
        this.shellUIService?.setBackNavigation(undefined);
        router.detachBeforeRouteMatched(this.showBusy, this);
        router.detachBypassed(this.onBypassed, this);
        router.detachRouteMatched(this.onRouteMatched, this);
        router.getTargets()?.detachDisplay(this.hideBusy, this);
      }
      this.shellUIService = undefined;
    },
    /** Unknown hash: replace it with the overview's so the address bar matches the page shown. */onBypassed: function _onBypassed() {
      this.hideBusy();
      this.getRouter().navTo("overview", {}, undefined, true);
    },
    onRouteMatched: function _onRouteMatched(event) {
      this.currentRoute = event.getParameter("name") ?? "";
      this.updateShellBackNavigation();
    },
    /** On the overview the shell keeps its default back (to the launchpad home). */updateShellBackNavigation: function _updateShellBackNavigation() {
      this.shellUIService?.setBackNavigation(this.currentRoute === "overview" ? undefined : () => this.onNavBack());
    },
    setBusy: function _setBusy(busy) {
      this.byId("app")?.setBusy(busy);
    }
  });
  return App;
});
//# sourceMappingURL=App-dbg.controller.js.map
