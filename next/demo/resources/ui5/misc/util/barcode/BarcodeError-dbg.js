sap.ui.define([], function () {
  "use strict";

  /**
   * Typed error thrown by `BarcodeGenerator` and `BarcodeEncoder` implementations
   * when barcode generation fails.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */
  class BarcodeError extends Error {
    code;
    symbology;
    constructor(code, message, symbology, cause) {
      super(message, cause !== undefined ? {
        cause
      } : undefined);
      this.name = "BarcodeError";
      this.code = code;
      this.symbology = symbology;
    }
  }
  return BarcodeError;
});
//# sourceMappingURL=BarcodeError-dbg.js.map
