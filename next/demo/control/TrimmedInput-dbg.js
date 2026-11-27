sap.ui.define(["ui5/misc/util/scanner/ScannerInput", "ui5/misc/util/scanner/ScannerInputRenderer"], function (__ScannerInput, __ScannerInputRenderer) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  // #region doc:scanner-subclass
  const ScannerInput = _interopRequireDefault(__ScannerInput);
  const ScannerInputRenderer = _interopRequireDefault(__ScannerInputRenderer);
  /**
   * Demo-app subclass of `ScannerInput` that overrides `parse()` to trim
   * surrounding whitespace from the scanned value. Illustrates the
   * subclass-hook extension point for domain-named scanner controls.
   *
   * @namespace demo.util.app.control
   */
  const TrimmedInput = ScannerInput.extend("demo.util.app.control.TrimmedInput", {
    renderer: ScannerInputRenderer,
    parse: function _parse(rawValue) {
      return rawValue.trim();
    }
  }); // #endregion doc:scanner-subclass
  return TrimmedInput;
});
//# sourceMappingURL=TrimmedInput-dbg.js.map
