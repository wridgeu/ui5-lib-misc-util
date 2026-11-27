sap.ui.define(["./BaseController"], function (__BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BaseController = _interopRequireDefault(__BaseController);
  /**
   * Shape of each entry in `webapp/model/overview-tiles.json`, loaded into
   * the `tiles` TypedJSONModel via the model's `uri` in manifest.json. Bound by the
   * `<List>` in `Overview.view.xml`; press handler reads `target` to drive
   * routing.
   */
  /**
   * TypedJSONContext is a type-only refinement of the Context that
   * getBindingContext returns; casting unlocks the typed getProperty
   * signature so the path string is checked against `OverviewTile`'s keys.
   */
  /**
   * @namespace demo.util.app.controller
   */
  const Overview = BaseController.extend("demo.util.app.controller.Overview", {
    onNavTo: function _onNavTo(event) {
      const ctx = event.getSource().getBindingContext("tiles");
      if (!ctx) return;
      this.getRouter().navTo(ctx.getProperty("target"));
    }
  });
  return Overview;
});
//# sourceMappingURL=Overview-dbg.controller.js.map
