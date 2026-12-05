sap.ui.define(["sap/ui/Device", "sap/ui/model/json/JSONModel", "../model/sizingScenarios", "./BaseController"], function (Device, JSONModel, __sizingScenarios, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const sizingScenarios = _interopRequireDefault(__sizingScenarios);
  const BaseController = _interopRequireDefault(__BaseController);
  /**
   * @namespace demo.util.app.controller
   */
  const GridvisBasicCellGrid = BaseController.extend("demo.util.app.controller.GridvisBasicCellGrid", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      // XML-declared state of the Content preset's hardcoded items. They have no
      // model data to reload, so Reset and re-picking Content re-apply this
      // snapshot to undo toolbar and drag-and-drop edits.
      this.contentItemDefaults = new Map();
    },
    onInit: function _onInit() {
      const basicCellGridModel = new JSONModel(sap.ui.require.toUrl("demo/util/app/model/basicCellGridData.json"));
      this.getView().setModel(basicCellGridModel, "basiccellgrid");

      // The log and the panel state stay out of the defaults: Reset must not wipe them.
      const playgroundModel = new JSONModel({
        ...GridvisBasicCellGrid.PLAYGROUND_DEFAULTS,
        eventLog: "",
        playgroundExpanded: !Device.system.phone
      });
      this.getView().setModel(playgroundModel, "playground");
      void this.initIntro();
      for (const item of this.byId("demoBasicCellGridCustom").getItems()) {
        this.contentItemDefaults.set(item, {
          column: item.getColumn(),
          row: item.getRow(),
          columnSpan: item.getColumnSpan(),
          rowSpan: item.getRowSpan(),
          movable: item.getMovable(),
          displaceable: item.getDisplaceable()
        });
      }
      const shortcutsModel = new JSONModel([{
        keys: "<span><kbd>Arrow keys</kbd></span>",
        description: "Navigate between cells"
      }, {
        keys: "<span><kbd>Space</kbd></span>",
        description: "Pick up / drop focused item"
      }, {
        keys: "<span><kbd>Enter</kbd></span>",
        description: "Activate focused item (press)"
      }, {
        keys: "<span><kbd>Escape</kbd></span>",
        description: "Cancel drag"
      }, {
        keys: "<span><kbd>Home</kbd> / <kbd>End</kbd></span>",
        description: "Jump to first / last cell"
      }]);
      this.getView().setModel(shortcutsModel, "shortcuts");
    },
    /** The page intro is plain model data, so its i18n texts are resolved here once the bundle is in. */initIntro: async function _initIntro() {
      const bundle = await this.getResourceBundle();
      const text = key => bundle.getText(`basicCellGrid.${key}`) ?? "";
      this.getView()?.setModel(new JSONModel({
        title: text("introTitle"),
        goal: text("introGoal"),
        steps: [1, 2, 3, 4].map(n => ({
          n,
          text: text(`introStep${n}`)
        })),
        links: []
      }), "intro");
    },
    onCellPress: function _onCellPress(event) {
      const col = event.getParameter("column");
      const row = event.getParameter("row");
      const item = event.getParameter("item");
      const detail = item ? item.getTitle() : "empty";
      const gridKey = event.getSource().getKey();
      this.logEvent(`Press [${gridKey}]: cell (${col}, ${row}) - ${detail}`);
      if (item) {
        this._selectItem(item);
      } else {
        this._clearSelection();
      }
    },
    /** Empties the selected-item bar, including the disabled span steppers and their error state. */_clearSelection: function _clearSelection() {
      const playgroundModel = this.getView().getModel("playground");
      playgroundModel.setProperty("/selectedItemKey", "");
      playgroundModel.setProperty("/selectedItemColumnSpan", 1);
      playgroundModel.setProperty("/selectedItemRowSpan", 1);
      this._setSpanError("");
    },
    /** Shows `text` as the span steppers' error, or clears it for an empty `text`. */_setSpanError: function _setSpanError(text) {
      const playgroundModel = this.getView().getModel("playground");
      playgroundModel.setProperty("/spanValueState", text ? "Error" : "None");
      playgroundModel.setProperty("/spanValueStateText", text);
    },
    _selectItem: function _selectItem(item) {
      const playgroundModel = this.getView().getModel("playground");
      this._setSpanError("");
      playgroundModel.setProperty("/selectedItemKey", item.getKey() || "");
      playgroundModel.setProperty("/selectedItemColumn", item.getColumn());
      playgroundModel.setProperty("/selectedItemRow", item.getRow());
      playgroundModel.setProperty("/selectedItemColumnSpan", item.getColumnSpan());
      playgroundModel.setProperty("/selectedItemRowSpan", item.getRowSpan());
      playgroundModel.setProperty("/selectedItemMovable", item.getMovable());
      playgroundModel.setProperty("/selectedItemDisplaceable", item.getDisplaceable());
      playgroundModel.setProperty("/selectedItemVisible", item.getVisible());
    },
    onSelectedItemSpanChange: function _onSelectedItemSpanChange() {
      const item = this._selectedItem();
      if (!item) return;
      const playgroundModel = this.getView().getModel("playground");
      const columnSpan = playgroundModel.getProperty("/selectedItemColumnSpan");
      const rowSpan = playgroundModel.getProperty("/selectedItemRowSpan");
      // The control accepts any span and lets tiles stack, so refuse one that
      // leaves the grid or overlaps another tile instead of applying it.
      const {
        fits,
        collidingItems
      } = this._activeBasicCellGrid().checkPlacement(item.getColumn(), item.getRow(), columnSpan, rowSpan, item.getId());
      if (!fits) {
        const reason = collidingItems.length ? `overlaps ${collidingItems.map(it => it.getKey()).join(", ")}` : "does not fit the grid";
        this._setSpanError(`${columnSpan}x${rowSpan} ${reason}`);
        this.logEvent(`Span refused: ${item.getKey()} -> ${columnSpan}x${rowSpan} ${reason}`);
        return;
      }
      this._setSpanError("");
      GridvisBasicCellGrid._applyToItem(item, {
        columnSpan,
        rowSpan
      });
      this.logEvent(`Span changed: ${item.getKey()} -> ${columnSpan}x${rowSpan}`);
    },
    onSelectedItemVisibleChange: function _onSelectedItemVisibleChange() {
      const item = this._selectedItem();
      if (!item) return;
      const playgroundModel = this.getView().getModel("playground");
      const newVisible = playgroundModel.getProperty("/selectedItemVisible");
      GridvisBasicCellGrid._applyToItem(item, {
        visible: newVisible
      });
      this.logEvent(`Visible changed: ${item.getKey()} -> ${newVisible}`);
    },
    onSelectedItemMovableChange: function _onSelectedItemMovableChange() {
      const item = this._selectedItem();
      if (!item) return;
      const playgroundModel = this.getView().getModel("playground");
      const newMovable = playgroundModel.getProperty("/selectedItemMovable");
      GridvisBasicCellGrid._applyToItem(item, {
        movable: newMovable
      });
      this.logEvent(`Movable changed: ${item.getKey()} -> ${newMovable}`);
    },
    onSelectedItemDisplaceableChange: function _onSelectedItemDisplaceableChange() {
      const item = this._selectedItem();
      if (!item) return;
      const playgroundModel = this.getView().getModel("playground");
      const newDisplaceable = playgroundModel.getProperty("/selectedItemDisplaceable");
      GridvisBasicCellGrid._applyToItem(item, {
        displaceable: newDisplaceable
      });
      this.logEvent(`Displaceable changed: ${item.getKey()} -> ${newDisplaceable}`);
    },
    _activeBasicCellGrid: function _activeBasicCellGrid() {
      const playgroundModel = this.getView().getModel("playground");
      return this.byId(playgroundModel.getProperty("/activePreset") === "content" ? "demoBasicCellGridCustom" : "demoBasicCellGrid");
    },
    _selectedItem: function _selectedItem() {
      const playgroundModel = this.getView().getModel("playground");
      const key = playgroundModel.getProperty("/selectedItemKey");
      if (!key) return undefined;
      return this._activeBasicCellGrid().getItems().find(it => it.getKey() === key);
    },
    onDeselectItem: function _onDeselectItem() {
      this._clearSelection();
    },
    onDragStart: function _onDragStart(event) {
      this.logEvent(`DragStart: ${event.getParameter("draggedItem")?.getKey()}`);
    },
    onDragEnd: function _onDragEnd(event) {
      this.logEvent(`DragEnd: ${event.getParameter("draggedItem")?.getKey()}`);
    },
    onDropRequested: function _onDropRequested(event) {
      const action = event.getParameter("action");
      const col = event.getParameter("targetColumn");
      const row = event.getParameter("targetRow");
      const playgroundModel = this.getView().getModel("playground");
      const vetoed = playgroundModel.getProperty("/vetoDrops") && GridvisBasicCellGrid.NO_DROP_CELLS.some(c => c.col === col && c.row === row);
      if (vetoed) event.preventDefault();
      this.logEvent(`DropRequested: action=${action} at (${col}, ${row})${vetoed ? " - vetoed via preventDefault" : ""}`);
    },
    onNoDropZonesChange: function _onNoDropZonesChange() {
      this.applyNoDropMode(true);
    },
    /**
     * Reads `/noDropZoneMode` from the playground model and reconfigures both
     * BasicCellGrids and the items model to match. Modes:
     * - `""`            → off: clear dropFilter, strip placeholder items.
     * - `"filter"`      → set a dropFilter that vetoes NO_DROP_CELLS.
     * - `"placeholder"` → insert a pinned BasicCellGridItem at each free cell.
     *
     * Always strips prior placeholders first so re-entry from layout switches
     * does not duplicate them. `verbose` controls whether the change is logged.
     */
    applyNoDropMode: function _applyNoDropMode(verbose) {
      const playgroundModel = this.getView().getModel("playground");
      const basicCellGridModel = this.getView().getModel("basiccellgrid");
      const mode = playgroundModel.getProperty("/noDropZoneMode") || "";
      this.byId("demoBasicCellGrid").setDropFilter(null);
      this.byId("demoBasicCellGridCustom").setDropFilter(null);
      const items = basicCellGridModel.getProperty("/items") ?? [];
      const stripped = items.filter(it => !it.key?.startsWith(GridvisBasicCellGrid.NO_DROP_KEY_PREFIX));
      if (stripped.length !== items.length) {
        basicCellGridModel.setProperty("/items", stripped);
      }
      if (mode === "filter") {
        const filter = (_draggedItem, col, row) => !GridvisBasicCellGrid.NO_DROP_CELLS.some(c => c.col === col && c.row === row);
        this.byId("demoBasicCellGrid").setDropFilter(filter);
        this.byId("demoBasicCellGridCustom").setDropFilter(filter);
        if (verbose) this.logEvent("No-drop: dropFilter set (non-visual)");
        return;
      }
      if (mode === "placeholder") {
        this.insertNoDropPlaceholders(stripped, verbose);
        return;
      }
      if (verbose) this.logEvent("No-drop: cleared");
    },
    /**
     * Visual no-drop mode: a pinned placeholder item per reserved cell. Cells
     * outside the current grid or already taken are skipped and reported.
     */
    insertNoDropPlaceholders: function _insertNoDropPlaceholders(stripped, verbose) {
      const playgroundModel = this.getView().getModel("playground");
      const basicCellGridModel = this.getView().getModel("basiccellgrid");
      const cols = playgroundModel.getProperty("/columns");
      const rows = playgroundModel.getProperty("/rows");
      const occupied = new Set();
      for (const it of stripped) {
        for (let c = it.column; c < it.column + (it.columnSpan || 1); c++) {
          for (let r = it.row; r < it.row + (it.rowSpan || 1); r++) {
            occupied.add(`${c},${r}`);
          }
        }
      }
      const inserted = [];
      const skipped = [];
      for (const {
        col,
        row
      } of GridvisBasicCellGrid.NO_DROP_CELLS) {
        if (col > cols || row > rows) {
          skipped.push(`(${col},${row}) out of bounds`);
          continue;
        }
        if (occupied.has(`${col},${row}`)) {
          skipped.push(`(${col},${row}) occupied`);
          continue;
        }
        inserted.push({
          key: `${GridvisBasicCellGrid.NO_DROP_KEY_PREFIX}${col}-${row}`,
          column: col,
          row,
          columnSpan: 1,
          rowSpan: 1,
          title: "No drop",
          subtitle: "reserved",
          state: "noDropZone",
          movable: false,
          displaceable: false
        });
      }
      basicCellGridModel.setProperty("/items", [...stripped, ...inserted]);
      if (verbose) {
        const skipNote = skipped.length ? `; skipped ${skipped.join(", ")}` : "";
        this.logEvent(`No-drop: ${inserted.length} pinned placeholder(s) inserted (visual)${skipNote}`);
      }
    },
    onNoDropInfoPress: function _onNoDropInfoPress() {
      const popover = this.byId("noDropInfoPopover");
      const button = this.byId("noDropInfoBtn");
      popover.openBy(button);
    },
    onCellDrop: function _onCellDrop(event) {
      const result = event.getParameter("result");
      const srcCol = event.getParameter("sourceColumn");
      const srcRow = event.getParameter("sourceRow");
      const col = event.getParameter("targetColumn");
      const row = event.getParameter("targetRow");
      this.logEvent(`Drop: (${srcCol},${srcRow}) -> (${col},${row}) - ${result?.success ? "OK" : "FAIL"}: ${result?.reason}`);
      const draggedItem = event.getParameter("draggedItem");
      if (result?.success && draggedItem) {
        // The bar follows the tile that was just moved, so it never names another one.
        this._selectItem(draggedItem);
        this.logModelRow(draggedItem.getKey());
      }
    },
    /** Shows what the two-way binding wrote back; with autoUpdate off the row stays put. */logModelRow: function _logModelRow(key) {
      const basicCellGridModel = this.getView().getModel("basiccellgrid");
      const rows = basicCellGridModel.getProperty("/items");
      const row = rows?.find(it => it.key === key);
      if (row) this.logEvent(`Model row ${key}: column=${row.column}, row=${row.row}`);
    },
    onAccentChange: function _onAccentChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      this.logEvent(`Accent changed to: ${selectedItem.getKey()}`);
    },
    onCornerShapeChange: function _onCornerShapeChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      this.logEvent(`Corners changed to: ${selectedItem.getKey()}`);
    },
    onScenarioPresetChange: function _onScenarioPresetChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      const patch = sizingScenarios[selectedItem.getKey()];
      if (!patch) return;
      const playgroundModel = this.getView().getModel("playground");
      const entries = Object.entries(patch);
      for (const [prop, value] of entries) {
        playgroundModel.setProperty(`/${prop}`, value);
      }
      const summary = entries.map(([prop, value]) => `${prop}=${JSON.stringify(value)}`).join(", ");
      this._clearSelection();
      this.logEvent(`Scenario ${selectedItem.getKey()} set: ${summary}`);
    },
    onThemedChange: function _onThemedChange() {
      this._syncThemed();
    },
    /** Applies the demo class that overrides the documented --ui5MiscUtilBasicCellGrid-* variables. */_syncThemed: function _syncThemed() {
      const playgroundModel = this.getView().getModel("playground");
      const themed = playgroundModel.getProperty("/themed");
      for (const id of ["demoBasicCellGrid", "demoBasicCellGridCustom"]) {
        this.byId(id).toggleStyleClass("demoBasicCellGridThemed", themed);
      }
    },
    onLayoutPresetChange: function _onLayoutPresetChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      const key = selectedItem.getKey();
      const basicCellGridModel = this.getView().getModel("basiccellgrid");
      const playgroundModel = this.getView().getModel("playground");
      const layoutsModel = this.getView().getModel("basicCellGridLayouts");
      const layouts = layoutsModel.getData();
      const layout = layouts[key];
      if (!layout) return;
      playgroundModel.setProperty("/columns", layout.columns);
      playgroundModel.setProperty("/rows", layout.rows);
      if (key === "content") {
        playgroundModel.setProperty("/cellWidth", "8rem");
        playgroundModel.setProperty("/cellHeight", "8rem");
        // The Content tiles need 8rem cells: drop any scenario's container box
        // and key (the view disables the Scenario select while Content is active).
        playgroundModel.setProperty("/width", "");
        playgroundModel.setProperty("/height", "");
        playgroundModel.setProperty("/scenario", "");
        // Its reserved cells lie outside the 4x2 grid (the view disables the select).
        playgroundModel.setProperty("/noDropZoneMode", "");
        this.restoreContentItems();
      }
      // Copy the items: TwoWay item bindings would otherwise write drags and
      // toolbar edits back into the shared preset objects.
      basicCellGridModel.setProperty("/items", layout.items.map(it => ({
        ...it
      })));
      this._clearSelection();
      // Re-apply the active no-drop mode against the fresh items so that
      // placeholders persist across layout switches (silent: don't log).
      this.applyNoDropMode(false);
      this.logEvent(`Layout changed to: ${key}`);
    },
    onItemAction: function _onItemAction(key) {
      this.logEvent(`Item action: ${key}`);
    },
    onResetLayout: function _onResetLayout() {
      const basicCellGridModel = this.getView().getModel("basiccellgrid");
      basicCellGridModel.loadData(sap.ui.require.toUrl("demo/util/app/model/basicCellGridData.json"));
      const playgroundModel = this.getView().getModel("playground");
      // The merge leaves /eventLog alone, so the lines leading up to the reset stay readable.
      playgroundModel.setData({
        ...GridvisBasicCellGrid.PLAYGROUND_DEFAULTS
      }, true);
      this._syncThemed();

      // Clear any active dropFilter and strip stale placeholders.
      this.applyNoDropMode(false);
      this.restoreContentItems();
      this.logEvent("Layout reset to defaults");
    },
    restoreContentItems: function _restoreContentItems() {
      for (const [item, settings] of this.contentItemDefaults) {
        item.applySettings(settings);
      }
    }
  });
  GridvisBasicCellGrid.NO_DROP_CELLS = [{
    col: 3,
    row: 3
  }, {
    col: 4,
    row: 3
  }];
  GridvisBasicCellGrid.NO_DROP_KEY_PREFIX = "__nodrop-";
  GridvisBasicCellGrid.PLAYGROUND_DEFAULTS = {
    columns: 4,
    rows: 3,
    cellWidth: "1fr",
    cellHeight: "5rem",
    width: "",
    height: "",
    gap: "0.25rem",
    dragDropEnabled: true,
    dropSwapEnabled: true,
    autoUpdate: true,
    vetoDrops: false,
    themed: false,
    showDebugGrid: false,
    noDropZoneMode: "",
    cornerShape: "Rounded",
    accent: "Grey",
    title: "",
    subtitle: "",
    headerTextAlign: "Begin",
    scenario: "",
    activePreset: "default",
    selectedItemKey: "",
    selectedItemColumn: 0,
    selectedItemRow: 0,
    selectedItemColumnSpan: 1,
    selectedItemRowSpan: 1,
    selectedItemMovable: true,
    selectedItemDisplaceable: true,
    selectedItemVisible: true,
    spanValueState: "None",
    spanValueStateText: ""
  };
  /** A bound item changes through its model row, which stays the source; the static Content items have none. */
  GridvisBasicCellGrid._applyToItem = function _applyToItem(item, values) {
    const context = item.getBindingContext("basiccellgrid");
    if (!context) {
      item.applySettings(values);
      return;
    }
    const model = context.getModel();
    for (const [property, value] of Object.entries(values)) {
      model.setProperty(property, value, context);
    }
  };
  return GridvisBasicCellGrid;
});
//# sourceMappingURL=GridvisBasicCellGrid-dbg.controller.js.map
