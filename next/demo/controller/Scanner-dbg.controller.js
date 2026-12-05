sap.ui.define(["sap/m/MessageToast", "ui5/misc/util/scanner/parsers", "sap/ui/model/json/JSONModel", "./BaseController"], function (MessageToast, __ui5_misc_util_scanner_parsers, JSONModel, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const alphaInput = __ui5_misc_util_scanner_parsers["alphaInput"];
  const pipe = __ui5_misc_util_scanner_parsers["pipe"];
  const stripLeadingZeros = __ui5_misc_util_scanner_parsers["stripLeadingZeros"];
  const BaseController = _interopRequireDefault(__BaseController);
  const digitsOnly = raw => raw.replace(/\D/g, "");

  /**
   * Quotes a log value so whitespace-only differences between the raw and
   * parsed value are visible; an empty string reads "(empty)".
   */
  function visibleWhitespace(value) {
    return value ? JSON.stringify(value) : "(empty)";
  }

  /**
   * Controller for the Scanner demo page. Wires `ScannerInput`
   * instances: pass-through, a digits-only parser, the `clearOnSubmit`
   * toggle, the `autocomplete` toggle, a piped
   * digits-then-strip-leading-zeros parser built from the shipped parser
   * utilities, and a `TrimmedInput` subclass override. Every submit lands
   * in a JSON-model-backed log table so the raw vs. post-parse values are
   * visible side by side.
   *
   * @namespace demo.util.app.controller
   */
  const Scanner = BaseController.extend("demo.util.app.controller.Scanner", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      // #endregion doc:scanner-parse-digits
      /** Pads the extracted digits to eight characters using SAP ALPHA conversion. */
      this.onParsePadded = pipe(digitsOnly, digits => alphaInput(digits, 8));
      this.formatVisible = visibleWhitespace;
      /**
       * Piped parser that strips non-digit characters, then strips
       * leading zeros. Demonstrates piping library helpers with an
       * inline consumer-defined step.
       */
      // #region doc:scanner-compose
      this.onParseDigitsThenStrip = pipe(digitsOnly, stripLeadingZeros);
    },
    onInit: function _onInit() {
      const model = new JSONModel({
        entries: []
      });
      this.getView().setModel(model, "scannerLog");
    },
    // #region doc:scanner-parse-digits
    onParseDigits: function _onParseDigits(rawValue) {
      return digitsOnly(rawValue);
    },
    /** Throws for inputs starting with "FAIL"; ScannerInput then falls back to the raw value. */onParseFailing: function _onParseFailing(rawValue) {
      if (rawValue.startsWith("FAIL")) {
        throw new Error("Demo parser rejected the scan");
      }
      return rawValue.toUpperCase();
    },
    /** Fills the input named by the button's `target` custom data with its `sample`, then focuses it. */onTry: function _onTry(event) {
      const button = event.getSource();
      const input = this.byId(button.data("target"));
      input.setValue(button.data("sample"));
      input.focus();
    },
    onOpenGs1: function _onOpenGs() {
      this.getRouter().navTo("scannerGs1");
    },
    // #endregion doc:scanner-compose
    // #region doc:scanner-submit
    onSubmit: function _onSubmit(event) {
      const source = event.getSource();
      const entry = {
        timestamp: new Date().toLocaleTimeString(),
        controlId: this.getView()?.getLocalId(source.getId()) ?? source.getId(),
        rawValue: event.getParameter("rawValue") ?? "",
        value: event.getParameter("value") ?? ""
      };
      const model = this.getView().getModel("scannerLog");
      const current = model.getProperty("/entries") ?? [];
      // Arrays go through setProperty: setData(..., true) cannot shrink them.
      model.setProperty("/entries", [entry, ...current]);
      // On a phone the log sits below every panel; the toast shows the result in place.
      MessageToast.show(`${visibleWhitespace(entry.rawValue)} -> ${visibleWhitespace(entry.value)}`);
    },
    // #endregion doc:scanner-submit
    onClearLog: function _onClearLog() {
      const model = this.getView().getModel("scannerLog");
      model.setProperty("/entries", []);
    }
  });
  Scanner.visibleWhitespace = visibleWhitespace;
  return Scanner;
});
//# sourceMappingURL=Scanner-dbg.controller.js.map
