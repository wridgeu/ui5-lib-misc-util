sap.ui.define(["sap/ui/core/library", "sap/ui/model/json/JSONModel", "ui5/misc/util/library", "ui5/misc/util/spatial/stack/StackHelper", "ui5/misc/util/spatial/stack/StackShapeRegistry", "ui5/misc/util/spatial/stack/StackCarrierRegistry", "../util/StackCarriers", "../util/StackvisFormatter", "./BaseController"], function (sap_ui_core_library, JSONModel, __ui5_misc_util_library, __ui5_misc_util_spatial_stack_StackHelper, __ui5_misc_util_spatial_stack_StackShapeRegistry, __ui5_misc_util_spatial_stack_StackCarrierRegistry, ___util_StackCarriers, ___util_StackvisFormatter, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const ValueState = sap_ui_core_library["ValueState"];
  const BuiltInCarrier = __ui5_misc_util_library["StackCarrier"];
  const StackLabelMode = __ui5_misc_util_library["StackLabelMode"];
  const StackLimitMode = __ui5_misc_util_library["StackLimitMode"];
  const StackOrientation = __ui5_misc_util_library["StackOrientation"];
  const BuiltInShape = __ui5_misc_util_library["StackShape"];
  const buildStackSnapshot = __ui5_misc_util_spatial_stack_StackHelper["buildStackSnapshot"];
  const orientPoint = __ui5_misc_util_spatial_stack_StackHelper["orientPoint"];
  const computeIsoBoxCorners = __ui5_misc_util_spatial_stack_StackShapeRegistry["computeIsoBoxCorners"];
  const getStackShape = __ui5_misc_util_spatial_stack_StackShapeRegistry["getStackShape"];
  const registerStackShape = __ui5_misc_util_spatial_stack_StackShapeRegistry["registerStackShape"];
  const unregisterStackShape = __ui5_misc_util_spatial_stack_StackShapeRegistry["unregisterStackShape"];
  const getStackCarrier = __ui5_misc_util_spatial_stack_StackCarrierRegistry["getStackCarrier"];
  const registerStackCarrier = __ui5_misc_util_spatial_stack_StackCarrierRegistry["registerStackCarrier"];
  const unregisterStackCarrier = __ui5_misc_util_spatial_stack_StackCarrierRegistry["unregisterStackCarrier"];
  const DEMO_CARRIERS = ___util_StackCarriers["DEMO_CARRIERS"];
  const DemoCarrier = ___util_StackCarriers["DemoCarrier"];
  const fitsUldContour = ___util_StackCarriers["fitsUldContour"];
  const formatStackMetrics = ___util_StackvisFormatter["formatStackMetrics"];
  const BaseController = _interopRequireDefault(__BaseController);
  // #region doc:stackvis-shrinkbundle
  const CUSTOM_SHAPE_NAME = "ShrinkBundle";

  /** Two vertical straps near the sides, keeping the centered item label clear. */
  function renderSideStraps(rm, ctx) {
    for (const ratio of [0.15, 0.85]) {
      const x = (ctx.x + ctx.width * ratio).toFixed(1);
      rm.openStart("line").class("demoStackvisShrinkStrap").attr("x1", x).attr("y1", ctx.y.toFixed(1)).attr("x2", x).attr("y2", (ctx.y + ctx.height).toFixed(1)).openEnd().close("line");
    }
  }

  /**
   * Custom shape renderer demonstrating `registerStackShape`:
   * delegates base geometry to `"Box"` and overlays strapping lines.
   */
  const ShrinkBundleRenderer = {
    renderIso(rm, ctx) {
      getStackShape(BuiltInShape.Box).renderIso(rm, ctx);
      const {
        top
      } = computeIsoBoxCorners(ctx);
      rm.openStart("line").class("demoStackvisShrinkStrap").attr("x1", top[0].x.toFixed(1)).attr("y1", top[0].y.toFixed(1)).attr("x2", top[2].x.toFixed(1)).attr("y2", top[2].y.toFixed(1)).openEnd().close("line");
      rm.openStart("line").class("demoStackvisShrinkStrap").attr("x1", top[1].x.toFixed(1)).attr("y1", top[1].y.toFixed(1)).attr("x2", top[3].x.toFixed(1)).attr("y2", top[3].y.toFixed(1)).openEnd().close("line");
    },
    renderElevation(rm, ctx) {
      getStackShape(BuiltInShape.Box).renderElevation(rm, ctx);
      renderSideStraps(rm, ctx);
    },
    renderTop(rm, ctx) {
      getStackShape(BuiltInShape.Box).renderTop(rm, ctx);
      if (!ctx.isUnderlay) {
        renderSideStraps(rm, ctx);
      }
    }
  };
  // #endregion doc:stackvis-shrinkbundle

  const EURO_PALLET = {
    baseLength: 1200,
    baseWidth: 800,
    baseHeight: 144,
    carrier: BuiltInCarrier.Pallet,
    tareWeight: 25,
    maxWeight: 1000
  };

  /** Carton on a carrier; geometry and labels only, the rest is shared. */
  function carton(box, subtitle, state, sequence, weight = 14) {
    return {
      ...box,
      weight,
      shape: BuiltInShape.Box,
      category: "carton",
      title: box.key,
      subtitle,
      state,
      sequence
    };
  }

  /** Retail case on a 2 x 2 grid of the 800 x 720 roll cage deck. */
  function rollCageCase(key, [col, row, layer], subtitle, state, sequence) {
    const geometry = {
      x: col * 405,
      y: row * 365,
      z: (layer - 1) * 420
    };
    return carton({
      key,
      ...geometry,
      length: 395,
      width: 355,
      height: 400,
      layer
    }, subtitle, state, sequence);
  }

  /** 600 x 400 case on a 2 x 2 grid of the 1240 x 835 mesh box. */
  function meshBoxCase(key, [col, row, layer], seq) {
    const geometry = {
      x: col * 620,
      y: row * 415,
      z: (layer - 1) * 350
    };
    return carton({
      key,
      ...geometry,
      length: 600,
      width: 400,
      height: 350,
      layer
    }, "Spare Parts", layer === 2 ? "information" : "success", seq);
  }

  /** Air-cargo carton in ULD row `row` (500 mm deep); tiers are 500 mm high. */
  function uldCarton(key, [x, row, layer], sequence, {
    length = 500,
    height = 500,
    subtitle = "Air Cargo"
  } = {}) {
    return carton({
      key,
      x,
      y: row * 510,
      z: (layer - 1) * 500,
      length,
      width: 500,
      height,
      layer
    }, subtitle, layer === 2 ? "warning" : "success", sequence);
  }

  /** Flags items that leave the ULD contour; the library renders the error state. */
  function markContourMisfits(boxes) {
    return boxes.map(b => fitsUldContour(b) ? b : {
      ...b,
      state: "error",
      subtitle: "Outside contour"
    });
  }
  const SCENARIOS = {
    euro: {
      maxHeight: 1600,
      defaultSelectedKey: "C-202",
      boxes: [{
        key: "C-103",
        x: 0,
        y: 0,
        z: 0,
        length: 590,
        width: 390,
        height: 400,
        weight: 18,
        layer: 1,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-103",
        subtitle: "Canned Food",
        state: "success",
        sequence: 1
      }, {
        key: "C-104",
        x: 610,
        y: 0,
        z: 0,
        length: 590,
        width: 390,
        height: 400,
        weight: 18,
        layer: 1,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-104",
        subtitle: "Glassware",
        state: "warning",
        sequence: 2
      }, {
        key: "C-101",
        x: 0,
        y: 410,
        z: 0,
        length: 590,
        width: 390,
        height: 400,
        weight: 18,
        layer: 1,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-101",
        subtitle: "Canned Food",
        state: "success",
        sequence: 3
      }, {
        key: "C-102",
        x: 610,
        y: 410,
        z: 0,
        length: 590,
        width: 390,
        height: 400,
        weight: 18,
        layer: 1,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-102",
        subtitle: "Paper Towels",
        state: "success",
        sequence: 4
      }, {
        key: "C-203",
        x: 0,
        y: 0,
        z: 400,
        length: 590,
        width: 390,
        height: 450,
        weight: 16,
        layer: 2,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-203",
        subtitle: "Coffee",
        state: "success",
        sequence: 5
      }, {
        key: "C-201",
        x: 0,
        y: 410,
        z: 400,
        length: 590,
        width: 390,
        height: 450,
        weight: 16,
        layer: 2,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-201",
        subtitle: "Coffee",
        state: "success",
        sequence: 6
      }, {
        key: "C-202",
        x: 610,
        y: 410,
        z: 400,
        length: 590,
        width: 390,
        height: 450,
        weight: 16,
        layer: 2,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-202",
        subtitle: "Tea",
        state: "success",
        sequence: 7
      }, {
        key: "C-301",
        x: 0,
        y: 410,
        z: 850,
        length: 590,
        width: 390,
        height: 520,
        weight: 12,
        layer: 3,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "C-301",
        subtitle: "Glassware",
        state: "warning",
        sequence: 8
      }]
    },
    mixed: {
      maxHeight: 1600,
      defaultSelectedKey: "BOX-02",
      boxes: [{
        key: "KLT-01",
        x: 0,
        y: 0,
        z: 0,
        length: 600,
        width: 400,
        height: 320,
        weight: 12,
        layer: 1,
        shape: BuiltInShape.OpenCrate,
        category: "klt",
        title: "KLT-01",
        subtitle: "Open Tote",
        state: "information",
        sequence: 1
      }, {
        key: "KLT-02",
        x: 600,
        y: 0,
        z: 0,
        length: 600,
        width: 400,
        height: 320,
        weight: 12,
        layer: 1,
        shape: BuiltInShape.OpenCrate,
        category: "klt",
        title: "KLT-02",
        subtitle: "Open Tote",
        state: "information",
        sequence: 2
      }, {
        key: "DRM-01",
        x: 80,
        y: 420,
        z: 0,
        length: 360,
        width: 360,
        height: 520,
        weight: 45,
        layer: 1,
        shape: BuiltInShape.Cylinder,
        category: "drum",
        title: "DRM-01",
        subtitle: "Steel Drum",
        state: "warning",
        sequence: 3
      }, {
        key: "DRM-02",
        x: 680,
        y: 420,
        z: 0,
        length: 360,
        width: 360,
        height: 520,
        weight: 45,
        layer: 1,
        shape: BuiltInShape.Cylinder,
        category: "drum",
        title: "DRM-02",
        subtitle: "Steel Drum",
        state: "warning",
        sequence: 4
      }, {
        key: "SHEET-1",
        x: 0,
        y: 0,
        z: 520,
        length: 1200,
        width: 800,
        height: 15,
        weight: 1,
        layer: 2,
        shape: BuiltInShape.Sheet,
        category: "divider",
        title: "Tier Sheet",
        subtitle: "Cardboard",
        state: "none",
        sequence: 5
      }, {
        key: "BND-01",
        x: 0,
        y: 0,
        z: 535,
        length: 600,
        width: 400,
        height: 420,
        weight: 18,
        layer: 3,
        shape: CUSTOM_SHAPE_NAME,
        category: "bundle",
        title: "BND-01",
        subtitle: "Custom Shape",
        state: "",
        sequence: 6
      }, {
        key: "BOX-02",
        x: 600,
        y: 400,
        z: 535,
        length: 600,
        width: 400,
        height: 420,
        weight: 18,
        layer: 3,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "BOX-02",
        subtitle: "Export Case",
        state: "success",
        sequence: 7
      }]
    },
    alerts: {
      maxHeight: 1200,
      defaultSelectedKey: "B-301",
      boxes: [{
        key: "B-101",
        x: 0,
        y: 0,
        z: 0,
        length: 600,
        width: 400,
        height: 450,
        weight: 20,
        layer: 1,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "B-101",
        subtitle: "OK",
        state: "success",
        sequence: 1
      }, {
        key: "B-102",
        x: 650,
        y: 0,
        z: 0,
        length: 650,
        width: 400,
        height: 450,
        weight: 24,
        layer: 1,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "B-102",
        subtitle: "Oversized Case",
        state: "error",
        sequence: 2
      }, {
        key: "B-201",
        x: 0,
        y: 0,
        z: 450,
        length: 600,
        width: 400,
        height: 450,
        weight: 18,
        layer: 2,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "B-201",
        subtitle: "OK",
        state: "success",
        sequence: 3
      }, {
        key: "B-301",
        x: 0,
        y: 0,
        z: 900,
        length: 600,
        width: 400,
        height: 480,
        weight: 16,
        layer: 3,
        shape: BuiltInShape.Box,
        category: "carton",
        title: "B-301",
        subtitle: "Late Addition",
        state: "error",
        sequence: 4
      }]
    },
    rollCage: {
      // Load limit sits below the 1800 mm cage top.
      maxHeight: 1600,
      defaultSelectedKey: "R-201",
      carrier: {
        baseLength: 800,
        baseWidth: 720,
        baseHeight: 144,
        carrier: DemoCarrier.RollCage,
        tareWeight: 40,
        maxWeight: 500
      },
      boxes: [rollCageCase("R-101", [0, 0, 1], "Dairy", "success", 1), rollCageCase("R-102", [1, 0, 1], "Dairy", "success", 2), rollCageCase("R-103", [0, 1, 1], "Beverages", "success", 3), rollCageCase("R-104", [1, 1, 1], "Beverages", "success", 4), rollCageCase("R-201", [0, 0, 2], "Bakery", "information", 5), rollCageCase("R-202", [1, 0, 2], "Bakery", "information", 6), rollCageCase("R-203", [0, 1, 2], "Produce", "success", 7), rollCageCase("R-301", [1, 1, 3], "Frozen", "warning", 8)]
    },
    meshBox: {
      // The mesh wall top is the load limit, so the guide coincides with it.
      maxHeight: 800,
      defaultSelectedKey: "M-201",
      carrier: {
        baseLength: 1240,
        baseWidth: 835,
        baseHeight: 144,
        carrier: DemoCarrier.MeshBox,
        tareWeight: 70,
        maxWeight: 1500
      },
      boxes: [meshBoxCase("M-101", [0, 0, 1], 1), meshBoxCase("M-102", [1, 0, 1], 2), meshBoxCase("M-103", [0, 1, 1], 3), meshBoxCase("M-104", [1, 1, 1], 4), meshBoxCase("M-201", [0, 0, 2], 5), meshBoxCase("M-202", [1, 0, 2], 6), meshBoxCase("M-203", [0, 1, 2], 7)]
    },
    uld: {
      maxHeight: 1626,
      defaultSelectedKey: "U-203",
      carrier: {
        baseLength: 2007,
        baseWidth: 1534,
        baseHeight: 0,
        carrier: DemoCarrier.UldContour,
        tareWeight: 82,
        maxWeight: 1588
      },
      boxes: markContourMisfits([
      // Tier 1 stays on the 1562 mm floor, short of the base rail and slope.
      uldCarton("U-101", [0, 0, 1], 1), uldCarton("U-102", [520, 0, 1], 2), uldCarton("U-103", [1040, 0, 1], 3), uldCarton("U-104", [0, 1, 1], 4), uldCarton("U-105", [520, 1, 1], 5), uldCarton("U-106", [1040, 1, 1], 6),
      // A 1 m crate stands in tier 1 and continues into tier 2.
      uldCarton("U-107", [0, 2, 1], 7, {
        height: 1000,
        subtitle: "Crate"
      }), uldCarton("U-108", [520, 2, 1], 8),
      // Too long for the floor: its outer end runs into the slope, so it is flagged.
      uldCarton("U-109", [1040, 2, 1], 9, {
        length: 800
      }),
      // Tier 2 starts at 500 mm, above the slope, so it may reach over it to the wall.
      uldCarton("U-201", [0, 0, 2], 10), uldCarton("U-202", [520, 0, 2], 11), uldCarton("U-203", [1040, 0, 2], 12, {
        length: 960,
        subtitle: "Over slope"
      }), uldCarton("U-204", [520, 1, 2], 13), uldCarton("U-205", [1040, 1, 2], 14, {
        length: 960,
        subtitle: "Over slope"
      }), uldCarton("U-206", [520, 2, 2], 15)])
    }
  };

  /**
   * @namespace demo.util.app.controller
   */
  const Stackvis = BaseController.extend("demo.util.app.controller.Stackvis", {
    onInit: function _onInit() {
      registerStackShape(CUSTOM_SHAPE_NAME, ShrinkBundleRenderer);
      for (const [name, renderer] of Object.entries(DEMO_CARRIERS)) {
        registerStackCarrier(name, renderer);
      }
      this.stackModel = new JSONModel({
        primaryMode: "iso",
        scenario: "euro",
        colorMode: "state",
        ...EURO_PALLET,
        maxHeight: SCENARIOS.euro.maxHeight,
        maxHeightMode: StackLimitMode.Load,
        maxWeightMode: StackLimitMode.Total,
        showLabels: StackLabelMode.Auto,
        showUnderlay: true,
        showSequence: true,
        showMaxHeight: true,
        showOverhang: true,
        selectedKey: SCENARIOS.euro.defaultSelectedKey,
        activeLayer: 0,
        orientation: StackOrientation.Front,
        lastEvent: "Ready",
        boxes: SCENARIOS.euro.boxes,
        metrics: {
          heightText: "",
          heightState: ValueState.None,
          volumeText: "",
          volumeState: ValueState.None,
          weightText: "",
          weightState: ValueState.None
        }
      });
      this._updateMetrics();
      this.getView()?.setModel(this.stackModel, "stack");
      if (this.getOwnerComponent()) {
        void this.getResourceBundle().then(bundle => {
          this._bundle = bundle;
          this._updateMetrics();
        });
      }
    },
    onExit: function _onExit() {
      unregisterStackShape(CUSTOM_SHAPE_NAME);
      for (const name of Object.keys(DEMO_CARRIERS)) {
        unregisterStackCarrier(name);
      }
    },
    onPrimaryModeChange: function _onPrimaryModeChange() {
      const mode = String(this.stackModel.getProperty("/primaryMode") || "iso");
      const activeLayer = Number(this.stackModel.getProperty("/activeLayer") || 0);
      if (mode === "layer" && activeLayer === 0) {
        const boxes = this.stackModel.getProperty("/boxes") || [];
        const hasL2 = boxes.some(b => b.layer === 2);
        const layer = hasL2 ? 2 : 1;
        this.stackModel.setProperty("/activeLayer", layer);
        this.stackModel.setProperty("/lastEvent", `activeLayer -> ${layer}`);
      }
    },
    onRotateClockwise: function _onRotateClockwise() {
      const view = this.byId("stackIsoView");
      view?.rotateClockwise();
      const next = String(this.stackModel.getProperty("/orientation") || StackOrientation.Front);
      this.stackModel.setProperty("/lastEvent", `orientation -> ${next}`);
    },
    onShowAllLayers: function _onShowAllLayers() {
      this.stackModel.setProperty("/activeLayer", 0);
      this.stackModel.setProperty("/lastEvent", "activeLayer -> All");
    },
    onScenarioChange: function _onScenarioChange() {
      const key = String(this.stackModel.getProperty("/scenario") || "euro");
      const preset = SCENARIOS[key] ?? SCENARIOS.euro;
      const carrier = preset.carrier ?? EURO_PALLET;
      this.stackModel.setProperty("/baseLength", carrier.baseLength);
      this.stackModel.setProperty("/baseWidth", carrier.baseWidth);
      this.stackModel.setProperty("/baseHeight", carrier.baseHeight);
      this.stackModel.setProperty("/carrier", carrier.carrier);
      this.stackModel.setProperty("/tareWeight", carrier.tareWeight);
      this.stackModel.setProperty("/maxWeight", carrier.maxWeight);
      this.stackModel.setProperty("/maxHeight", preset.maxHeight);
      this.stackModel.setProperty("/boxes", preset.boxes);
      this.stackModel.setProperty("/activeLayer", 0);
      this.stackModel.setProperty("/selectedKey", preset.defaultSelectedKey);
      this.stackModel.setProperty("/lastEvent", `scenario -> ${key}`);
      this._updateMetrics();
    },
    onCarrierChange: function _onCarrierChange() {
      const carrier = String(this.stackModel.getProperty("/carrier") || BuiltInCarrier.Pallet);
      this.stackModel.setProperty("/lastEvent", `carrier -> ${carrier}`);
      this._updateMetrics();
    },
    onMaxHeightModeChange: function _onMaxHeightModeChange() {
      const mode = String(this.stackModel.getProperty("/maxHeightMode") || StackLimitMode.Load);
      this.stackModel.setProperty("/lastEvent", `maxHeightMode -> ${mode}`);
      this._updateMetrics();
    },
    _updateMetrics: function _updateMetrics() {
      const data = this.stackModel.getData();
      const carrier = getStackCarrier(data.carrier);
      const deckHeight = carrier.hasDeck === false ? 0 : Math.max(0, data.baseHeight);
      const effectiveMaxLoadHeight = data.maxHeightMode === StackLimitMode.Total ? Math.max(0, data.maxHeight - deckHeight) : data.maxHeight;
      const carrierCapacityVolume = carrier.getCapacityVolume?.({
        controlId: "stackIsoView",
        control: this.byId("stackIsoView"),
        orientation: StackOrientation.Front,
        baseLength: data.baseLength,
        baseWidth: data.baseWidth,
        length: data.baseLength,
        width: data.baseWidth,
        deckHeight,
        carrierHeight: 0,
        maxHeight: data.maxHeight,
        maxHeightMode: data.maxHeightMode,
        effectiveMaxLoadHeight,
        orient: (x, y) => orientPoint(x, y, data.baseLength, data.baseWidth, StackOrientation.Front)
      }) ?? 0;
      const snap = buildStackSnapshot(data.boxes.map(b => ({
        ...b,
        weight: b.weight ?? 0,
        visible: true
      })), data.baseLength, data.baseWidth, data.maxHeight, () => {}, {
        baseHeight: deckHeight,
        maxHeightMode: data.maxHeightMode,
        carrierCapacityVolume,
        tareWeight: data.tareWeight,
        maxWeight: data.maxWeight,
        maxWeightMode: data.maxWeightMode
      });
      this.stackModel.setProperty("/metrics", formatStackMetrics(snap, this._bundle));
    },
    onColorModeChange: function _onColorModeChange() {
      const colorMode = String(this.stackModel.getProperty("/colorMode") || "state");
      this.stackModel.setProperty("/lastEvent", `colorMode -> ${colorMode}`);
    },
    onItemPress: function _onItemPress(event) {
      const key = event.getParameter("key") ?? "";
      const layer = event.getParameter("layer") ?? 0;
      const selected = event.getParameter("selected");
      this.stackModel.setProperty("/lastEvent", `itemPress: ${key} (L${layer}, ${selected ? "selected" : "deselected"})`);
    },
    onLayerSelect: function _onLayerSelect(event) {
      const layer = event.getParameter("layer") ?? 0;
      this.stackModel.setProperty("/lastEvent", `layerSelect: ${layer > 0 ? `L${layer}` : "All"}`);
    }
  });
  return Stackvis;
});
//# sourceMappingURL=Stackvis-dbg.controller.js.map
