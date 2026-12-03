sap.ui.define(["sap/base/Log", "sap/ui/core/Lib"], function (Log, Lib) {
  "use strict";

  const LOG_COMPONENT = "ui5.misc.util.gridvis.StateText";
  const SAFE_STATE_TOKEN_RE = /^[A-Za-z0-9_-]+$/;
  const STATE_KEYS = {
    error: "GRIDVIS_STATE_ERROR",
    warning: "GRIDVIS_STATE_WARNING",
    success: "GRIDVIS_STATE_SUCCESS",
    information: "GRIDVIS_STATE_INFORMATION"
  };

  /**
   * Normalizes the four built-in `ValueState` names case-insensitively to
   * lowercase (`"None"`, case-insensitive, normalizes to `""`) and validates
   * consumer-defined states as safe single CSS class tokens (`[A-Za-z0-9_-]+`).
   * Invalid tokens (e.g. strings containing whitespace or CSS metacharacters)
   * log a warning and return `""` so `RenderManager#class` neither throws
   * `InvalidCharacterError` nor injects extra classes.
   *
   * @namespace ui5.misc.util.gridvis
   * @internal
   */
  function normalizeBuiltInState(state) {
    const trimmed = state.trim();
    if (!trimmed) return "";
    const lower = trimmed.toLowerCase();
    if (lower === "none") return "";
    if (Object.hasOwn(STATE_KEYS, lower)) return lower;
    if (!SAFE_STATE_TOKEN_RE.test(trimmed)) {
      Log.warning(`Ignoring invalid gridvis state CSS token "${state}"; only [A-Za-z0-9_-] characters are allowed.`, undefined, LOG_COMPONENT);
      return "";
    }
    return trimmed;
  }

  /**
   * Screen-reader text for a cell `state`. Built-in states match
   * case-insensitively against library texts (`"None"`, case-insensitive,
   * normalizes to `""`); consumer-defined states are returned verbatim. Looked
   * up per call so locale changes apply.
   *
   * @namespace ui5.misc.util.gridvis
   * @internal
   */
  function getStateText(state) {
    const trimmed = state.trim();
    const lower = trimmed.toLowerCase();
    if (!trimmed || lower === "none") return "";
    const key = Object.hasOwn(STATE_KEYS, lower) ? STATE_KEYS[lower] : undefined;
    return key && Lib.getResourceBundleFor("ui5.misc.util")?.getText(key) || trimmed;
  }
  var __exports = {
    __esModule: true
  };
  __exports.normalizeBuiltInState = normalizeBuiltInState;
  __exports.getStateText = getStateText;
  return __exports;
});
//# sourceMappingURL=StateText-dbg.js.map
