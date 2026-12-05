sap.ui.define(["sap/m/MessageToast", "sap/ui/base/DataType", "sap/ui/model/json/JSONModel", "./BaseController"], function (MessageToast, DataType, JSONModel, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BaseController = _interopRequireDefault(__BaseController);
  /**
   * Controller for the CompartmentGrid demo page. The view ships two variants on one
   * page: a generic playground and an EWM-flavoured variant demonstrating
   * the content aggregation slot.
   *
   * @namespace demo.util.app.controller
   */
  const GridvisCompartmentGrid = BaseController.extend("demo.util.app.controller.GridvisCompartmentGrid", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      // #endregion doc:compartmentgrid-item-press
      this._ewmItems = [{
        huident: "HU-A1",
        logPos: 11,
        columnSpan: 2,
        rowSpan: 1,
        state: "",
        matnr: "MAT-100",
        description: "Component body",
        batch: "B-0042",
        quantity: 20,
        uom: "EA",
        sled: "2026-08-01"
      }, {
        huident: "HU-B1",
        logPos: 21,
        columnSpan: 1,
        rowSpan: 1,
        state: "warning",
        matnr: "MAT-101",
        description: "Seal ring",
        batch: "B-0043",
        quantity: 100,
        uom: "EA",
        sled: "2026-06-15"
      }, {
        huident: "HU-B2",
        logPos: 22,
        columnSpan: 1,
        rowSpan: 1,
        state: "",
        matnr: "MAT-102",
        description: "Bolt set",
        batch: "B-0043",
        quantity: 50,
        uom: "EA",
        sled: "2026-09-10"
      }];
    },
    onInit: function _onInit() {
      const playgroundModel = new JSONModel({
        ...GridvisCompartmentGrid.PLAYGROUND_DEFAULTS
      });
      this.getView().setModel(playgroundModel, "playground");
      const compartmentGridModel = new JSONModel({
        items: GridvisCompartmentGrid.DEFAULT_ITEMS
      });
      this.getView().setModel(compartmentGridModel, "compartmentgrid");
      const shortcutsModel = new JSONModel([{
        keys: "<span><kbd>Arrow</kbd> keys</span>",
        description: "Navigate between items"
      }, {
        keys: "<span><kbd>Enter</kbd> / <kbd>Space</kbd></span>",
        description: "Press focused item"
      }, {
        keys: "<span><kbd>Enter</kbd> / <kbd>Space</kbd> on the selected item</span>",
        description: "Deselect it"
      }, {
        keys: "<span><kbd>Home</kbd> / <kbd>End</kbd></span>",
        description: "Jump to first / last item"
      }]);
      this.getView().setModel(shortcutsModel, "shortcuts");
      this._setupEwmModel();
    },
    onScenarioChange: function _onScenarioChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      const key = selectedItem.getKey();
      const idx = Number.parseInt(key, 10);
      if (Number.isNaN(idx) || idx < 0 || idx >= GridvisCompartmentGrid.SCENARIOS.length) return;
      const scenario = GridvisCompartmentGrid.SCENARIOS[idx];
      const playgroundModel = this.getView().getModel("playground");
      playgroundModel.setProperty("/columns", scenario.columns);
      playgroundModel.setProperty("/rows", scenario.rows);
      playgroundModel.setProperty("/selectedKey", "");
      const compartmentGridModel = this.getView().getModel("compartmentgrid");
      compartmentGridModel.setProperty("/items", scenario.items);
      this.logEvent(`Scenario changed to: ${scenario.name}`);
    },
    onResetToDefaults: function _onResetToDefaults() {
      const playgroundModel = this.getView().getModel("playground");
      playgroundModel.setData({
        ...GridvisCompartmentGrid.PLAYGROUND_DEFAULTS
      }, true);
      const compartmentGridModel = this.getView().getModel("compartmentgrid");
      compartmentGridModel.setProperty("/items", GridvisCompartmentGrid.DEFAULT_ITEMS);
      this.getView().getModel("ewm").setProperty("/selectedKey", "");
      for (const id of ["demo-compartmentgrid-generic", "demo-compartmentgrid-ewm"]) {
        this.byId(id)?.removeStyleClass("demoCompartmentGridThemed");
      }
      this.logEvent("Playground reset to defaults");
    },
    onCornerShapeChange: function _onCornerShapeChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      this.logEvent(`Corner shape changed to: ${selectedItem.getKey()}`);
    },
    /** Writes a valid CSS size to the model; flags anything else instead of letting the grid setter throw. */onSizeChange: function _onSizeChange(event) {
      const input = event.getSource();
      const value = (event.getParameter("value") ?? "").trim();
      if (DataType.getType("sap.ui.core.CSSSize")?.isValid(value)) {
        this.getView().getModel("playground").setProperty(input.getBindingPath("value"), value);
        input.setValueState("None");
      } else {
        input.setValueState("Error");
      }
    },
    onWidthPresetChange: function _onWidthPresetChange(event) {
      const key = event.getParameter("item")?.getKey();
      const widthInput = this.byId("compartmentGridWidthInput");
      if (!widthInput) return;
      widthInput.setValueState("None");
      if (key) {
        widthInput.setValue(key);
      }
    },
    onThemedToggle: function _onThemedToggle(event) {
      const selected = event.getParameter("selected") ?? false;
      for (const id of ["demo-compartmentgrid-generic", "demo-compartmentgrid-ewm"]) {
        this.byId(id)?.toggleStyleClass("demoCompartmentGridThemed", selected);
      }
    },
    /** "Title (key)" for a known key, the bare key otherwise, `noneText` when nothing is selected. */formatSelected: function _formatSelected(key, noneText, items) {
      if (!key) return noneText ?? "";
      const title = items?.find(i => (i.key ?? i.huident) === key)?.title;
      return title && title !== key ? `${title} (${key})` : key;
    },
    /** The newest entry of the newline-separated event log. */formatLastEvent: function _formatLastEvent(log) {
      return log?.split("\n", 1)[0] ?? "";
    },
    // #region doc:compartmentgrid-item-press
    onItemPress: function _onItemPress(event) {
      const key = event.getParameter("key");
      const item = event.getParameter("item");
      const playgroundModel = this.getView().getModel("playground");
      if (playgroundModel.getProperty("/vetoSelection") && item?.getState() === "error") {
        event.preventDefault();
        this.logEvent(`Item press vetoed: ${key} (state error)`);
        return;
      }
      const selectionChanged = event.getParameter("selectionChanged");
      const previousSelectedKey = event.getParameter("previousSelectedKey");
      const label = item?.getTitle() || key;
      const isToggleOff = key === previousSelectedKey;
      MessageToast.show(isToggleOff ? `Deselected ${label}` : `Selected ${label}`);
      const entry = [`Item pressed: ${label === key ? key : `${label} (${key})`}`];
      if (previousSelectedKey) entry.push(`previous selection: ${previousSelectedKey}`);
      if (!selectionChanged) entry.push("selection unchanged");
      this.logEvent(entry.join(", "));
    },
    _setupEwmModel: function _setupEwmModel() {
      const ewm = new JSONModel({
        huident: "HU-TOP-001",
        columns: 2,
        rows: 2,
        selectedKey: "",
        items: this._ewmItems
      });
      this.getView().setModel(ewm, "ewm");
    },
    onSimulatePickTarget: function _onSimulatePickTarget() {
      const ewm = this.getView().getModel("ewm");
      const keys = this._ewmItems.map(s => s.huident);
      const current = ewm.getProperty("/selectedKey");
      const next = keys[(keys.indexOf(current) + 1) % keys.length];
      ewm.setProperty("/selectedKey", next);
      this.logEvent(`EWM pick target simulated: ${next}`);
    }
  });
  GridvisCompartmentGrid.DEFAULT_ITEMS = [{
    key: "A",
    logPos: 11,
    columnSpan: 1,
    rowSpan: 1,
    title: "Bin A",
    subtitle: "Picked",
    state: "success"
  }, {
    key: "B",
    logPos: 12,
    columnSpan: 1,
    rowSpan: 1,
    title: "Bin B",
    subtitle: "Empty",
    state: ""
  }, {
    key: "C",
    logPos: 21,
    columnSpan: 1,
    rowSpan: 1,
    title: "Bin C",
    subtitle: "Reserved",
    state: "warning"
  }, {
    key: "D",
    logPos: 22,
    columnSpan: 1,
    rowSpan: 1,
    title: "Bin D",
    subtitle: "Empty",
    state: ""
  }];
  GridvisCompartmentGrid.SCENARIOS = [{
    name: "Default 2x2 with states",
    columns: 2,
    rows: 2,
    items: GridvisCompartmentGrid.DEFAULT_ITEMS
  }, {
    name: "3x3 plain",
    columns: 3,
    rows: 3,
    items: (() => {
      const rowLabels = ["A", "B", "C"];
      const segs = [];
      for (let r = 1; r <= 3; r++) {
        for (let c = 1; c <= 3; c++) {
          segs.push({
            key: `${r}-${c}`,
            logPos: r * 10 + c,
            columnSpan: 1,
            rowSpan: 1,
            title: `${rowLabels[r - 1]}${c}`,
            subtitle: "",
            state: ""
          });
        }
      }
      return segs;
    })()
  }, {
    name: "Spanning top row",
    columns: 2,
    rows: 2,
    items: [{
      key: "top",
      logPos: 11,
      columnSpan: 2,
      rowSpan: 1,
      title: "Wide top",
      subtitle: "Spans 2 columns",
      state: "success"
    }, {
      key: "bl",
      logPos: 21,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin A",
      subtitle: "Empty",
      state: ""
    }, {
      key: "br",
      logPos: 22,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin B",
      subtitle: "Reserved",
      state: "warning"
    }]
  }, {
    name: "Mixed states",
    columns: 2,
    rows: 2,
    items: [{
      key: "s1",
      logPos: 11,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 1",
      subtitle: "Picked",
      state: "success"
    }, {
      key: "s2",
      logPos: 12,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 2",
      subtitle: "Near expiry",
      state: "warning"
    }, {
      key: "s3",
      logPos: 21,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 3",
      subtitle: "Damaged",
      state: "error"
    }, {
      key: "s4",
      logPos: 22,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 4",
      subtitle: "In transit",
      state: "information"
    }]
  }, {
    name: "Sparse (placeholders visible)",
    columns: 2,
    rows: 2,
    items: [{
      key: "sp1",
      logPos: 11,
      columnSpan: 1,
      rowSpan: 1,
      title: "HU-A",
      subtitle: "Occupied",
      state: "success"
    }, {
      key: "sp2",
      logPos: 22,
      columnSpan: 1,
      rowSpan: 1,
      title: "HU-D",
      subtitle: "Warning",
      state: "warning"
    }]
  }, {
    name: "Custom states",
    columns: 2,
    rows: 2,
    items: [{
      key: "c1",
      logPos: 11,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 1",
      subtitle: "picked",
      state: "picked"
    }, {
      key: "c2",
      logPos: 12,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 2",
      subtitle: "no CSS rule",
      state: "unstyled"
    }, {
      key: "c3",
      logPos: 21,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 3",
      subtitle: "success",
      state: "success"
    }, {
      key: "c4",
      logPos: 22,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bin 4",
      subtitle: "",
      state: ""
    }]
  }, {
    name: "Bad data (see console)",
    columns: 2,
    rows: 2,
    items: [{
      key: "b1",
      logPos: 11,
      columnSpan: 1,
      rowSpan: 1,
      title: "Valid",
      subtitle: "11",
      state: "success"
    }, {
      key: "b2",
      logPos: 11,
      columnSpan: 1,
      rowSpan: 1,
      title: "Overlap",
      subtitle: "also 11",
      state: "warning"
    }, {
      key: "b3",
      logPos: 5,
      columnSpan: 1,
      rowSpan: 1,
      title: "Bad logPos",
      subtitle: "5",
      state: "error"
    }, {
      key: "b4",
      logPos: 99,
      columnSpan: 1,
      rowSpan: 1,
      title: "Out of range",
      subtitle: "99",
      state: "error"
    }]
  }, {
    name: "Tall and wide (arrow navigation)",
    columns: 3,
    rows: 3,
    items: [{
      key: "t1",
      logPos: 11,
      columnSpan: 2,
      rowSpan: 2,
      title: "2x2",
      subtitle: "",
      state: "success"
    }, {
      key: "t2",
      logPos: 13,
      columnSpan: 1,
      rowSpan: 2,
      title: "Tall",
      subtitle: "rowSpan 2",
      state: "information"
    }, {
      key: "t3",
      logPos: 31,
      columnSpan: 1,
      rowSpan: 1,
      title: "C1",
      subtitle: "",
      state: ""
    }, {
      key: "t4",
      logPos: 32,
      columnSpan: 1,
      rowSpan: 1,
      title: "C2",
      subtitle: "",
      state: ""
    }, {
      key: "t5",
      logPos: 33,
      columnSpan: 1,
      rowSpan: 1,
      title: "C3",
      subtitle: "",
      state: ""
    }]
  }];
  GridvisCompartmentGrid.PLAYGROUND_DEFAULTS = {
    title: "HU-001",
    subtitle: "",
    headerTextAlign: "Begin",
    vetoSelection: false,
    scenario: "0",
    columns: 2,
    rows: 2,
    startCorner: "TopLeft",
    cornerShape: "Rounded",
    // Shared by the generic and the EWM grid, so sizing effects show on both.
    width: "30rem",
    height: "20rem",
    themed: false,
    selectedKey: "",
    eventLog: ""
  };
  return GridvisCompartmentGrid;
});
//# sourceMappingURL=GridvisCompartmentGrid-dbg.controller.js.map
