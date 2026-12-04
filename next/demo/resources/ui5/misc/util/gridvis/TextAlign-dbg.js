sap.ui.define([], function () {
  "use strict";

  /** @file Internal TextAlign-to-CSS mapping helper. @internal */
  const CSS_TEXT_ALIGN = {
    Begin: "start",
    End: "end",
    Left: "left",
    Right: "right",
    Center: "center",
    Initial: "start"
  };

  /**
   * Maps a `sap.ui.core.TextAlign` value to a CSS `text-align` value. Begin/End
   * become logical start/end so the browser resolves RTL.
   *
   * @namespace ui5.misc.util.gridvis
   * @internal
   */
  function toCssTextAlign(align) {
    return CSS_TEXT_ALIGN[align] ?? "start";
  }
  var __exports = {
    __esModule: true
  };
  __exports.toCssTextAlign = toCssTextAlign;
  return __exports;
});
//# sourceMappingURL=TextAlign-dbg.js.map
