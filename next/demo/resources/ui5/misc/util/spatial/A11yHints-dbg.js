sap.ui.define(["sap/ui/core/Lib"], function (Lib) {
  "use strict";

  /**
   * Screen-reader hint descriptor emitted for locked/pinned grid items.
   *
   * @namespace ui5.misc.util.spatial
   * @since 0.1.0
   */

  /**
   * Screen-reader hints for the opt-outs: locked (cannot be moved) and pinned
   * (cannot be displaced). `keyPrefix` selects the control's message keys
   * (`{prefix}_A11Y_IMMOVABLE`, `{prefix}_A11Y_NONDISPLACEABLE`).
   *
   * @namespace ui5.misc.util.spatial
   * @since 0.1.0
   */
  function getA11yHints(item, keyPrefix) {
    const bundle = Lib.getResourceBundleFor("ui5.misc.util");
    const hints = [];
    const locked = !item.getMovable() && bundle?.getText(`${keyPrefix}_A11Y_IMMOVABLE`);
    if (locked) hints.push({
      id: `${item.getId()}-a11yImmovable`,
      text: locked
    });
    const pinned = !item.getDisplaceable() && bundle?.getText(`${keyPrefix}_A11Y_NONDISPLACEABLE`);
    if (pinned) hints.push({
      id: `${item.getId()}-a11yNonDisplaceable`,
      text: pinned
    });
    return hints;
  }
  var __exports = {
    __esModule: true
  };
  __exports.getA11yHints = getA11yHints;
  return __exports;
});
//# sourceMappingURL=A11yHints-dbg.js.map
