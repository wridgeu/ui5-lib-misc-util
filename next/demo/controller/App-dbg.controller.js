sap.ui.define(["./BaseController"], function (__BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BaseController = _interopRequireDefault(__BaseController);
  /**
   * Shows the native busy indicator while a page loads. The delay keeps fast
   * navigations flicker-free; the first visit of a page that pulls in a large
   * module (or a service's metadata) is the case it exists for.
   *
   * @namespace demo.util.app.controller
   */
  const App = BaseController.extend("demo.util.app.controller.App", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.showBusy = () => this.setBusy(true);
      this.hideBusy = () => this.setBusy(false);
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
      router.attachBypassed(this.hideBusy, this);
      router.getTargets()?.attachDisplay(this.hideBusy, this);
    },
    onExit: function _onExit() {
      const router = this.getRouter();
      router.detachBeforeRouteMatched(this.showBusy, this);
      router.detachBypassed(this.hideBusy, this);
      router.getTargets()?.detachDisplay(this.hideBusy, this);
    },
    setBusy: function _setBusy(busy) {
      this.byId("app")?.setBusy(busy);
    }
  });
  return App;
});
//# sourceMappingURL=App-dbg.controller.js.map
