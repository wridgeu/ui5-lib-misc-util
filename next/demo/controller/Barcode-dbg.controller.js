sap.ui.define(["demo/util/app/thirdparty/bwip-js/browser", "sap/m/MessageToast", "sap/ui/core/library", "sap/ui/core/util/File", "sap/ui/model/json/JSONModel", "ui5/misc/util/barcode/Barcode", "ui5/misc/util/barcode/BarcodeGenerator", "ui5/misc/util/barcode/BwipJsEncoder", "../util/DemoCode39Encoder", "./BaseController"], function (__bwipjs, MessageToast, sap_ui_core_library, File, JSONModel, __Barcode, __BarcodeGenerator, __BwipJsEncoder, __DemoCode39Encoder, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const bwipjs = _interopRequireDefault(__bwipjs);
  const ValueState = sap_ui_core_library["ValueState"];
  const Barcode = _interopRequireDefault(__Barcode);
  const BarcodeGenerator = _interopRequireDefault(__BarcodeGenerator);
  const BwipJsEncoder = _interopRequireDefault(__BwipJsEncoder);
  const DemoCode39Encoder = _interopRequireDefault(__DemoCode39Encoder);
  const BaseController = _interopRequireDefault(__BaseController);
  const DEFAULT_SAMPLE_BY_SYMBOLOGY = {
    Code128: "HU-000184920",
    GS1_128: "(00)123456789012345675(10)LOT42",
    QR: "BIN-A01-02-03",
    DataMatrix: "MAT-4711-SER-0091",
    GS1_DataMatrix: "(01)09501101530003(17)261231(10)BATCH09",
    EAN13: "4006381333931",
    SSCC18: "(00)006141411234567890",
    Code39: "BIN-01-A",
    DemoBinTag: "A01-02-03",
    ITF14: "00012345600012",
    PDF417: "SHIP-900123|DOCK-04|WT-420KG",
    Aztec: "GATE-04-LOAD-77"
  };

  /**
   * Interactive playground for `ui5.misc.util.barcode.Barcode` and headless
   * `BarcodeGenerator` exports, including a multi-encoder routing showcase
   * combining the shipped `BwipJsEncoder` with the demo-only `DemoCode39Encoder`.
   *
   * @namespace demo.util.app.controller
   */
  const BarcodeController = BaseController.extend("demo.util.app.controller.BarcodeController", {
    onInit: function _onInit() {
      this._generator = new BarcodeGenerator({
        encoders: [new DemoCode39Encoder(), new BwipJsEncoder({
          bwipjs
        })]
      });
      const initial = {
        value: DEFAULT_SAMPLE_BY_SYMBOLOGY.GS1_128,
        symbology: "GS1_128",
        showText: true,
        preserveLightSurface: true,
        rotation: 0,
        rotationKey: "0",
        emptyBehavior: "Placeholder",
        statusText: "",
        statusState: ValueState.None,
        dataUrl: "",
        showcaseItems: [{
          label: "GS1-128 (Pallet)",
          symbology: "GS1_128",
          value: "(00)123456789012345675(10)LOT42",
          encoderLabel: "Pending",
          encoderState: ValueState.None
        }, {
          label: "QR Code (Location)",
          symbology: "QR",
          value: "WH01/A01-02-03",
          encoderLabel: "Pending",
          encoderState: ValueState.None
        }, {
          label: "DataMatrix (Serial)",
          symbology: "DataMatrix",
          value: "MAT-4711-SER-0091",
          encoderLabel: "Pending",
          encoderState: ValueState.None
        }, {
          label: "Code 39 (Override)",
          symbology: "Code39",
          value: "BIN-01-A",
          encoderLabel: "Pending",
          encoderState: ValueState.None
        }, {
          label: "DemoBinTag (Custom)",
          symbology: "DemoBinTag",
          value: "A01-02-03",
          encoderLabel: "Pending",
          encoderState: ValueState.None
        }]
      };
      this._viewModel = new JSONModel(initial);
      this.getView()?.setModel(this._viewModel, "view");
    },
    onBeforeRendering: function _onBeforeRendering() {
      const view = this.getView();
      if (!view) return;
      for (const control of view.findAggregatedObjects(true, obj => obj instanceof Barcode)) {
        control.setGenerator(this._generator);
      }
    },
    onExit: function _onExit() {
      this._generator?.destroy();
    },
    onSymbologyChange: function _onSymbologyChange() {
      const symbology = this._viewModel.getProperty("/symbology");
      const sample = DEFAULT_SAMPLE_BY_SYMBOLOGY[symbology];
      if (sample) {
        this._viewModel.setProperty("/value", sample);
      }
      this._viewModel.setProperty("/dataUrl", "");
    },
    onRotationChange: function _onRotationChange() {
      const key = Number(this._viewModel.getProperty("/rotationKey"));
      this._viewModel.setProperty("/rotation", key);
    },
    onApplySample: function _onApplySample(event) {
      const src = event.getSource();
      const symbology = src.data("symbology");
      const value = src.data("value");
      if (symbology) this._viewModel.setProperty("/symbology", symbology);
      if (value !== null) this._viewModel.setProperty("/value", value);
      this._viewModel.setProperty("/dataUrl", "");
    },
    onValueLiveChange: function _onValueLiveChange() {
      this._viewModel.setProperty("/dataUrl", "");
      const value = this._viewModel.getProperty("/value").trim();
      if (!value) {
        this._viewModel.setProperty("/statusText", "");
        this._viewModel.setProperty("/statusState", ValueState.None);
      }
    },
    onClearValue: function _onClearValue() {
      this._viewModel.setProperty("/value", "");
      this._viewModel.setProperty("/dataUrl", "");
      this._viewModel.setProperty("/statusText", "");
      this._viewModel.setProperty("/statusState", ValueState.None);
    },
    onBarcodeRendered: function _onBarcodeRendered(event) {
      const symbology = event.getParameter("symbology") ?? "";
      const encoderId = event.getParameter("encoderId") ?? "";
      this._viewModel.setProperty("/statusText", `Rendered ${symbology} via ${encoderId}`);
      this._viewModel.setProperty("/statusState", ValueState.Success);
    },
    onShowcaseRendered: function _onShowcaseRendered(event) {
      const src = event.getSource();
      const ctx = src.getBindingContext("view");
      if (!ctx) return;
      const encoderId = event.getParameter("encoderId") ?? "unknown";
      const path = ctx.getPath();
      this._viewModel.setProperty(`${path}/encoderLabel`, `Encoder: ${encoderId}`);
      this._viewModel.setProperty(`${path}/encoderState`, encoderId === DemoCode39Encoder.ID ? ValueState.Information : ValueState.Success);
    },
    onShowcaseError: function _onShowcaseError(event) {
      const src = event.getSource();
      const ctx = src.getBindingContext("view");
      if (!ctx) return;
      const path = ctx.getPath();
      this._viewModel.setProperty(`${path}/encoderLabel`, event.getParameter("message") ?? "Encoding failed");
      this._viewModel.setProperty(`${path}/encoderState`, ValueState.Error);
    },
    onBarcodeError: function _onBarcodeError(event) {
      const message = event.getParameter("message") ?? "Encoding failed";
      this._viewModel.setProperty("/statusText", message);
      this._viewModel.setProperty("/statusState", ValueState.Error);
    },
    onGenerateDataUrl: async function _onGenerateDataUrl() {
      try {
        const dataUrl = await this._generator.toDataURL(this._buildExportRequest());
        this._viewModel.setProperty("/dataUrl", dataUrl);
      } catch (err) {
        MessageToast.show(err instanceof Error ? err.message : String(err));
      }
    },
    onDownloadSvg: async function _onDownloadSvg() {
      const request = this._buildExportRequest();
      try {
        const svg = await this._generator.toSVG(request);
        File.save(svg, request.symbology.toLowerCase(), "svg", "image/svg+xml", "utf-8");
      } catch (err) {
        MessageToast.show(err instanceof Error ? err.message : String(err));
      }
    },
    _buildExportRequest: function _buildExportRequest() {
      return {
        value: this._viewModel.getProperty("/value"),
        symbology: this._viewModel.getProperty("/symbology"),
        showText: this._viewModel.getProperty("/showText"),
        rotation: this._viewModel.getProperty("/rotation"),
        foregroundColor: "#000000",
        backgroundColor: "#ffffff"
      };
    }
  });
  return BarcodeController;
});
//# sourceMappingURL=Barcode-dbg.controller.js.map
