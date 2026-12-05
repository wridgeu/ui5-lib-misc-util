sap.ui.define(["sap/ui/model/json/JSONModel", "ui5/misc/util/spatial/stack/StackShapeRegistry", "./BaseController"], function (JSONModel, __ui5_misc_util_spatial_stack_StackShapeRegistry, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const computeIsoBoxCorners = __ui5_misc_util_spatial_stack_StackShapeRegistry["computeIsoBoxCorners"];
  const getStackShape = __ui5_misc_util_spatial_stack_StackShapeRegistry["getStackShape"];
  const registerStackShape = __ui5_misc_util_spatial_stack_StackShapeRegistry["registerStackShape"];
  const unregisterStackShape = __ui5_misc_util_spatial_stack_StackShapeRegistry["unregisterStackShape"];
  const BaseController = _interopRequireDefault(__BaseController);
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
      getStackShape("Box").renderIso(rm, ctx);
      const {
        top
      } = computeIsoBoxCorners(ctx);
      rm.openStart("line").class("demoStackvisShrinkStrap").attr("x1", top[0].x.toFixed(1)).attr("y1", top[0].y.toFixed(1)).attr("x2", top[2].x.toFixed(1)).attr("y2", top[2].y.toFixed(1)).openEnd().close("line");
      rm.openStart("line").class("demoStackvisShrinkStrap").attr("x1", top[1].x.toFixed(1)).attr("y1", top[1].y.toFixed(1)).attr("x2", top[3].x.toFixed(1)).attr("y2", top[3].y.toFixed(1)).openEnd().close("line");
    },
    renderElevation(rm, ctx) {
      getStackShape("Box").renderElevation(rm, ctx);
      renderSideStraps(rm, ctx);
    },
    renderTop(rm, ctx) {
      getStackShape("Box").renderTop(rm, ctx);
      if (!ctx.isUnderlay) {
        renderSideStraps(rm, ctx);
      }
    }
  };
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
        layer: 1,
        shape: "Box",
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
        layer: 1,
        shape: "Box",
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
        layer: 1,
        shape: "Box",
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
        layer: 1,
        shape: "Box",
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
        layer: 2,
        shape: "Box",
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
        layer: 2,
        shape: "Box",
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
        layer: 2,
        shape: "Box",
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
        layer: 3,
        shape: "Box",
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
        layer: 1,
        shape: "OpenCrate",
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
        layer: 1,
        shape: "OpenCrate",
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
        layer: 1,
        shape: "Cylinder",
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
        layer: 1,
        shape: "Cylinder",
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
        layer: 2,
        shape: "Sheet",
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
        layer: 3,
        shape: "Box",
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
        layer: 1,
        shape: "Box",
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
        layer: 1,
        shape: "Box",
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
        layer: 2,
        shape: "Box",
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
        layer: 3,
        shape: "Box",
        category: "carton",
        title: "B-301",
        subtitle: "Late Addition",
        state: "error",
        sequence: 4
      }]
    }
  };

  /**
   * @namespace demo.util.app.controller
   */
  const Stackvis = BaseController.extend("demo.util.app.controller.Stackvis", {
    onInit: function _onInit() {
      registerStackShape(CUSTOM_SHAPE_NAME, ShrinkBundleRenderer);
      this.stackModel = new JSONModel({
        primaryMode: "iso",
        scenario: "euro",
        colorMode: "state",
        baseLength: 1200,
        baseWidth: 800,
        maxHeight: SCENARIOS.euro.maxHeight,
        baseStyle: "Pallet",
        showLabels: "Auto",
        showUnderlay: true,
        showSequence: true,
        showMaxHeight: true,
        showOverhang: true,
        selectedKey: SCENARIOS.euro.defaultSelectedKey,
        activeLayer: 0,
        orientation: "Front",
        lastEvent: "Ready",
        boxes: SCENARIOS.euro.boxes
      });
      this.getView()?.setModel(this.stackModel, "stack");
    },
    onExit: function _onExit() {
      unregisterStackShape(CUSTOM_SHAPE_NAME);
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
      const next = String(this.stackModel.getProperty("/orientation") || "Front");
      this.stackModel.setProperty("/lastEvent", `orientation -> ${next}`);
    },
    onShowAllLayers: function _onShowAllLayers() {
      this.stackModel.setProperty("/activeLayer", 0);
      this.stackModel.setProperty("/lastEvent", "activeLayer -> All");
    },
    onScenarioChange: function _onScenarioChange() {
      const key = String(this.stackModel.getProperty("/scenario") || "euro");
      const preset = SCENARIOS[key] ?? SCENARIOS.euro;
      this.stackModel.setProperty("/maxHeight", preset.maxHeight);
      this.stackModel.setProperty("/boxes", preset.boxes);
      this.stackModel.setProperty("/activeLayer", 0);
      this.stackModel.setProperty("/selectedKey", preset.defaultSelectedKey);
      this.stackModel.setProperty("/lastEvent", `scenario -> ${key}`);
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
