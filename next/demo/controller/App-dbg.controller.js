sap.ui.define(["sap/ui/core/Theming", "./BaseController"], function (Theming, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BaseController = _interopRequireDefault(__BaseController);
  const ALLOWED_THEMES = new Set(["sap_horizon", "sap_horizon_dark"]);

  /**
   * Shows the native busy indicator while a page loads. The delay keeps fast
   * navigations flicker-free; the first visit of a page that pulls in a large
   * module (or a service's metadata) is the case it exists for.
   *
   * When loaded with `?embed=true` (inside the documentation site's Samples tab),
   * hides the view-level back button and listens for theme-sync messages from the
   * parent docs frame.
   *
   * @namespace demo.util.app.controller
   */
  const App = BaseController.extend("demo.util.app.controller.App", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.showBusy = () => this.setBusy(true);
      this.hideBusy = () => this.setBusy(false);
      this.onTargetDisplayed = event => {
        this.setBusy(false);
        if (this.isEmbedded) {
          const view = event.getParameter("view");
          const first = view?.getContent?.()[0];
          first?.setShowNavButton?.(false);
          if (!first?.getHeaderContent?.().length) {
            first?.setShowHeader?.(false);
          }
        }
      };
      this.onThemeMessage = event => {
        if (event.origin !== window.location.origin) return;
        const data = event.data;
        if (data?.type === "ui5-docs-theme" && typeof data.theme === "string" && ALLOWED_THEMES.has(data.theme)) {
          Theming.setTheme(data.theme);
        }
      };
      this.isEmbedded = false;
    },
    onInit: function _onInit() {
      const density = this.getOwnerComponent()?.getContentDensityClass?.();
      if (density) {
        this.getView()?.addStyleClass(density);
      }
      this.isEmbedded = new URLSearchParams(window.location.search).get("embed") === "true";
      this.byId("app").setBusyIndicatorDelay(200);
      // Busy from the start: the first display of the initial route clears it.
      this.showBusy();
      const router = this.getRouter();
      router.attachBeforeRouteMatched(this.showBusy, this);
      router.attachBypassed(this.hideBusy, this);
      router.getTargets()?.attachDisplay(this.onTargetDisplayed, this);
      if (this.isEmbedded) {
        window.addEventListener("message", this.onThemeMessage);
      }
    },
    onExit: function _onExit() {
      const router = this.getRouter();
      router.detachBeforeRouteMatched(this.showBusy, this);
      router.detachBypassed(this.hideBusy, this);
      router.getTargets()?.detachDisplay(this.onTargetDisplayed, this);
      if (this.isEmbedded) {
        window.removeEventListener("message", this.onThemeMessage);
      }
    },
    setBusy: function _setBusy(busy) {
      this.byId("app")?.setBusy(busy);
    }
  });
  return App;
});
//# sourceMappingURL=App-dbg.controller.js.map
