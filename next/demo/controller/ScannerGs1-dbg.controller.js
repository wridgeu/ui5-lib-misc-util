sap.ui.define(["demo/util/app/thirdparty/gs1-barcode-parser-mod2", "sap/ui/model/json/JSONModel", "sap/ui/model/json/TypedJSONModel", "ui5/misc/util/scanner/parsers", "./BaseController"], function (__gs1_barcode_parser_mod2, JSONModel, TypedJSONModel, __ui5_misc_util_scanner_parsers, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  // @ts-expect-error: no types shipped by gs1-barcode-parser-mod2
  const parseBarcode = __gs1_barcode_parser_mod2["parseBarcode"];
  const stripLeadingZeros = __ui5_misc_util_scanner_parsers["stripLeadingZeros"];
  const BaseController = _interopRequireDefault(__BaseController);
  const FNC1 = String.fromCharCode(0x1d);
  const EMPTY_RESULT = {
    value: "",
    rawValue: "",
    rawValueDisplay: "",
    valueDisplay: "",
    fnc1Missing: false,
    codeName: "",
    isValid: false,
    errorMessage: "",
    valueState: "None",
    valueStateText: "",
    fields: []
  };

  /**
   * Demo controller wiring `ScannerInput` into a GS1 application-identifier
   * parser ([gs1-barcode-parser-mod2](https://www.npmjs.com/package/gs1-barcode-parser-mod2)).
   * Plain JavaScript, ~5 KB, MIT-licensed; consumed via the canonical UI5
   * pattern (`import` from npm, no vendoring, no tooling adjustments).
   *
   * The wiring contract stays the same regardless of parser choice: the
   * control fires `submit`, the handler decodes, the view binds against
   * the result model. The library-side `ScannerInput` knows nothing about
   * GS1.
   *
   * @namespace demo.util.app.controller
   */
  const ScannerGs1 = BaseController.extend("demo.util.app.controller.ScannerGs1", {
    onInit: function _onInit() {
      const view = this.getView();
      view.setModel(new TypedJSONModel({
        ...EMPTY_RESULT
      }), "result");
      view.setModel(new JSONModel({
        clearOnSubmit: true,
        debounceMs: 0,
        inputType: "Text",
        editable: true,
        parser: "none",
        submitCount: 0
      }), "viewState");
    },
    onSubmit: function _onSubmit(event) {
      const viewState = this.getView().getModel("viewState");
      viewState.setProperty("/submitCount", viewState.getProperty("/submitCount") + 1);
      // `rawValue`, never `value`: a parser rewrites `value` and would hide the FNC1 bytes.
      this._decode(event.getParameter("rawValue") ?? "", event.getParameter("value") ?? "");
    },
    onParserChange: function _onParserChange(event) {
      const key = event.getParameter("selectedItem")?.getKey();
      this.byId("gs1Scanner").setParser(key === "stripLeadingZeros" ? stripLeadingZeros : null);
    },
    onOpenScanner: function _onOpenScanner() {
      this.getRouter().navTo("scanner");
    },
    onPresetGtin: function _onPresetGtin() {
      this._runPreset("0109521234543213");
    },
    onPresetPallet: function _onPresetPallet() {
      // (00) SSCC + (01) GTIN + (11) prod date + (10) batch + FNC1 + (17) use-by.
      // Check digits computed for SSCC `10614141123456789` and the canonical
      // GTIN-14 example `09521234543213`.
      this._runPreset(`00106141411234567897` + `0109521234543213` + `11260101` + `10LOT42${FNC1}` + `17270101`);
    },
    onPresetPalletNoFnc1: function _onPresetPalletNoFnc() {
      // Same data as the compliant pallet, separator omitted (scanner with FNC1 emission off):
      // the parser folds the next AI into the batch value.
      this._runPreset(`00106141411234567897` + `0109521234543213` + `11260101` + `10LOT42` + `17270101`);
      // Decoding still succeeds, so say what was lost instead of leaving it to the tooltip.
      const model = this.getView().getModel("result");
      model.setProperty("/fnc1Missing", true);
    },
    onPresetBatchSerial: function _onPresetBatchSerial() {
      this._runPreset(`0109521234543213` + `10BATCH-9${FNC1}` + `21SER-007`);
    },
    onPresetAimGs1128: function _onPresetAimGs() {
      // `]C1` is the AIM symbology identifier for GS1-128 with FNC1 in the
      // first symbol position. Scanners configured to emit AIM identifiers
      // prepend it; mod2 reads it into `parsed.codeName` (here "GS1-128").
      this._runPreset(`]C1` + `0109521234543213` + `10LOT42${FNC1}` + `17270101`);
    },
    onPresetMalformed: function _onPresetMalformed() {
      // Input doesn't begin with a digit AI prefix.
      this._runPreset("ABXYZ");
    },
    onClearResult: function _onClearResult() {
      const scanner = this.byId("gs1Scanner");
      scanner.setValue("");
      const model = this.getView().getModel("result");
      model.setData({
        ...EMPTY_RESULT
      });
    },
    _runPreset: function _runPreset(rawValue) {
      // Mirrors a real scan: the bytes land on the <input> unsanitised (FNC1
      // survives), then the parser runs on the same value.
      const scanner = this.byId("gs1Scanner");
      scanner.setValue(rawValue);
      // Presets bypass Enter, so apply the parser here to show value vs rawValue.
      this._decode(rawValue, scanner.getParser()?.(rawValue) ?? rawValue);
    },
    // #region doc:scanner-gs1-decode
    _decode: function _decode(rawValue, value = rawValue) {
      const model = this.getView().getModel("result");
      if (rawValue === "") {
        model.setData({
          ...EMPTY_RESULT
        });
        return;
      }
      const state = {
        ...EMPTY_RESULT,
        value,
        rawValue,
        rawValueDisplay: rawValue.replaceAll(FNC1, "<GS>"),
        valueDisplay: value.replaceAll(FNC1, "<GS>")
      };
      try {
        const parsed = parseBarcode(rawValue);
        state.isValid = true;
        state.codeName = parsed.codeName ?? "";
        state.fields = parsed.parsedCodeItems;
      } catch (err) {
        // mod2 throws short string codes ("invalid year in date", ...).
        state.isValid = false;
        state.errorMessage = err instanceof Error ? err.message : String(err);
        state.valueState = "Error";
        state.valueStateText = state.errorMessage;
      }
      model.setData(state);
    }
  });
  return ScannerGs1;
});
//# sourceMappingURL=ScannerGs1-dbg.controller.js.map
