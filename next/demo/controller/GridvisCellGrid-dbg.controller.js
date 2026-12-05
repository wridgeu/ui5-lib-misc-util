sap.ui.define(["sap/m/MessageToast", "sap/ui/model/json/JSONModel", "../model/sizingScenarios", "./BaseController"], function (MessageToast, JSONModel, __sizingScenarios, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const sizingScenarios = _interopRequireDefault(__sizingScenarios);
  const BaseController = _interopRequireDefault(__BaseController);
  /** A drop the consumer must commit itself because `autoUpdate` is off. */
  const TOAST_OPTIONS = {
    duration: 5000,
    width: "32rem"
  };
  const DEFAULT_SIZES = {
    cellWidth: "1fr",
    cellHeight: "5rem"
  };
  /**
   * @namespace demo.util.app.controller
   */
  const GridvisCellGrid = BaseController.extend("demo.util.app.controller.GridvisCellGrid", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      // XML-declared state of the Content preset's hardcoded items. They have no
      // model data to reload, so Reset and re-picking Content re-apply this
      // snapshot to undo toolbar, rotation and drag-and-drop edits.
      this.contentItemDefaults = new Map();
      /** Set by `rotateRequested`, read by the R-key delegate that runs after the grid's own handler. */
      this.rotateSeen = false;
      this.dragging = false;
      this.text = (key, args) => this.bundle?.getText(key, args) ?? key;
    },
    /** The newest line of the newest-first event log. */formatLastEvent: function _formatLastEvent(log) {
      return (log ?? "").split(/\n/, 1)[0];
    },
    onInit: function _onInit() {
      const cellGridModel = new JSONModel(sap.ui.require.toUrl("demo/util/app/model/cellGridData.json"));
      this.getView().setModel(cellGridModel, "cellgrid");
      const playgroundModel = new JSONModel({
        ...GridvisCellGrid.PLAYGROUND_DEFAULTS
      });
      this.getView().setModel(playgroundModel, "playground");
      for (const item of this.byId("demoCellGridCustom").getItems()) {
        this.contentItemDefaults.set(item, {
          column: item.getColumn(),
          row: item.getRow(),
          columnSpan: item.getColumnSpan(),
          rowSpan: item.getRowSpan(),
          movable: item.getMovable(),
          displaceable: item.getDisplaceable(),
          resizable: item.getResizable(),
          rotation: item.getRotation()
        });
      }

      // A refused R only reaches screen readers; this delegate runs after the
      // grid's own keydown handler and shows sighted users the refusal too.
      const rotateKeyFeedback = {
        onkeydown: this.onGridKeyDown
      };
      for (const id of ["demoCellGrid", "demoCellGridCustom"]) {
        this.byId(id).addEventDelegate(rotateKeyFeedback, this);
      }

      // The texts come from the async i18n bundle, so the rows fill in once it loads.
      const shortcutsModel = new JSONModel([]);
      void this.getResourceBundle().then(bundle => {
        this.bundle = bundle;
        shortcutsModel.setData(GridvisCellGrid.shortcutRows(this.text));
      });
      this.getView().setModel(shortcutsModel, "shortcuts");
    },
    onCellPress: function _onCellPress(event) {
      const col = event.getParameter("column");
      const row = event.getParameter("row");
      const item = event.getParameter("item");
      const detail = item ? item.getTitle() : "empty";
      this.logEvent(`Press: cell (${col}, ${row}) - ${detail}`);
      const playgroundModel = this.getView().getModel("playground");
      if (item) {
        playgroundModel.setProperty("/selectedItemKey", item.getKey() || "");
        playgroundModel.setProperty("/selectedItemTitle", item.getTitle());
        playgroundModel.setProperty("/selectedItemRotation", item.getRotation());
        playgroundModel.setProperty("/selectedItemVisible", item.getVisible());
        playgroundModel.setProperty("/selectedItemColumn", item.getColumn());
        playgroundModel.setProperty("/selectedItemRow", item.getRow());
        playgroundModel.setProperty("/selectedItemColumnSpan", item.getColumnSpan());
        playgroundModel.setProperty("/selectedItemRowSpan", item.getRowSpan());
        playgroundModel.setProperty("/selectedItemMovable", item.getMovable());
        playgroundModel.setProperty("/selectedItemDisplaceable", item.getDisplaceable());
        playgroundModel.setProperty("/selectedItemResizable", item.getResizable());
      } else {
        this._clearSelection();
      }
    },
    /**
     * Runs after the grid handled the key. The grid stops propagation of an R
     * it handled outside resize mode; without a `rotateRequested` in between,
     * the turn was refused.
     */
    onGridKeyDown: function _onGridKeyDown(event) {
      const rotated = this.rotateSeen;
      this.rotateSeen = false;
      const isR = event.key === "r" || event.key === "R";
      if (!isR || !event.isPropagationStopped() || this.dragging || rotated) return;
      const message = this.text("cellGrid.toastRotateKeyBlocked");
      MessageToast.show(message, TOAST_OPTIONS);
      this.logEvent(message);
    },
    /** Empties the selected-item bar, including the disabled span steppers. */_clearSelection: function _clearSelection() {
      const playgroundModel = this.getView().getModel("playground");
      playgroundModel.setProperty("/selectedItemKey", "");
      playgroundModel.setProperty("/selectedItemColumnSpan", 1);
      playgroundModel.setProperty("/selectedItemRowSpan", 1);
    },
    _activeCellGrid: function _activeCellGrid() {
      const playgroundModel = this.getView().getModel("playground");
      return this.byId(playgroundModel.getProperty("/activePreset") === "content" ? "demoCellGridCustom" : "demoCellGrid");
    },
    onSelectedItemSpanChange: function _onSelectedItemSpanChange() {
      const playgroundModel = this.getView().getModel("playground");
      const key = playgroundModel.getProperty("/selectedItemKey");
      if (!key) return;
      const newColSpan = playgroundModel.getProperty("/selectedItemColumnSpan");
      const newRowSpan = playgroundModel.getProperty("/selectedItemRowSpan");
      const cellGrid = this._activeCellGrid();
      const item = cellGrid.getItems().find(it => it.getKey() === key);
      if (!item) return;
      GridvisCellGrid._applyToItem(item, {
        columnSpan: newColSpan,
        rowSpan: newRowSpan
      });
      // The span is accepted even when it overflows; the renderer clamps it, so
      // toast the rendered-vs-requested gap instead of looking like a no-op.
      const cols = cellGrid.getColumns();
      const rows = cellGrid.getRows();
      const eff = item.getEffectiveSpans();
      const label = GridvisCellGrid.spanLabel(this.text, {
        columnSpan: newColSpan,
        rowSpan: newRowSpan
      }, eff);
      const overflowsCols = item.getColumn() + eff.columnSpan - 1 > cols;
      const overflowsRows = item.getRow() + eff.rowSpan - 1 > rows;
      if (overflowsCols || overflowsRows) {
        MessageToast.show(this.text("cellGrid.toastSpanOverflow", [label, item.getColumn(), item.getRow(), cols, rows]), TOAST_OPTIONS);
        return;
      }
      // Overlaps are accepted too and stack in paint order. `checkPlacement`
      // expects post-rotation spans, like `eff`.
      const {
        collidingItems
      } = cellGrid.checkPlacement(item.getColumn(), item.getRow(), eff.columnSpan, eff.rowSpan, item.getId());
      if (collidingItems.length > 0) {
        MessageToast.show(this.text("cellGrid.toastSpanOverlap", [label, item.getColumn(), item.getRow(), collidingItems.map(it => it.getKey()).join(", ")]), TOAST_OPTIONS);
      }
    },
    onSelectedItemMovableChange: function _onSelectedItemMovableChange() {
      const playgroundModel = this.getView().getModel("playground");
      const item = this._selectedItem();
      if (!item) return;
      const newMovable = playgroundModel.getProperty("/selectedItemMovable");
      GridvisCellGrid._applyToItem(item, {
        movable: newMovable
      });
      this.logEvent(`Movable ${newMovable ? "on" : "off"} for ${item.getKey()}`);
    },
    onSelectedItemDisplaceableChange: function _onSelectedItemDisplaceableChange() {
      const playgroundModel = this.getView().getModel("playground");
      const item = this._selectedItem();
      if (!item) return;
      const newDisplaceable = playgroundModel.getProperty("/selectedItemDisplaceable");
      GridvisCellGrid._applyToItem(item, {
        displaceable: newDisplaceable
      });
      this.logEvent(`Displaceable ${newDisplaceable ? "on" : "off"} for ${item.getKey()}`);
    },
    onSelectedItemResizableChange: function _onSelectedItemResizableChange() {
      const playgroundModel = this.getView().getModel("playground");
      const item = this._selectedItem();
      if (!item) return;
      const newResizable = playgroundModel.getProperty("/selectedItemResizable");
      GridvisCellGrid._applyToItem(item, {
        resizable: newResizable
      });
      this.logEvent(`Resizable ${newResizable ? "on" : "off"} for ${item.getKey()}`);
    },
    onSelectedItemVisibleChange: function _onSelectedItemVisibleChange() {
      const playgroundModel = this.getView().getModel("playground");
      const item = this._selectedItem();
      if (!item) return;
      const visible = playgroundModel.getProperty("/selectedItemVisible");
      GridvisCellGrid._applyToItem(item, {
        visible
      });
      this.logEvent(this.text("cellGrid.logVisible", [item.getKey(), String(visible)]));
    },
    /**
     * Rotates the selected item a quarter turn. Setting `rotation` directly skips the
     * library's NearestFit shift (that belongs to the R key), so the rotated footprint
     * must fit where the item stands or nothing changes.
     */
    onRotateSelected: function _onRotateSelected() {
      const item = this._selectedItem();
      if (!item) return;
      const next = GridvisCellGrid.nextRotation(item.getRotation(), item.getColumnSpan(), item.getRowSpan());
      const {
        fits
      } = this._activeCellGrid().checkPlacement(item.getColumn(), item.getRow(), next.columnSpan, next.rowSpan, item.getId());
      if (!fits) {
        const message = this.text("cellGrid.toastNoRotateSpace", [item.getTitle() || item.getKey(), next.rotation]);
        MessageToast.show(message, TOAST_OPTIONS);
        this.logEvent(message);
        return;
      }
      GridvisCellGrid._applyToItem(item, {
        rotation: next.rotation
      });
      const playgroundModel = this.getView().getModel("playground");
      playgroundModel.setProperty("/selectedItemRotation", next.rotation);
      this.logEvent(this.text("cellGrid.logRotated", [item.getKey(), next.rotation]));
    },
    /** Plays one of the "Try this" buttons: patch the playground, then load its layout. */onTryIt: function _onTryIt(key) {
      const patch = GridvisCellGrid.tryItPatch(key);
      if (!patch) return;
      const playgroundModel = this.getView().getModel("playground");
      for (const [property, value] of Object.entries(patch)) {
        playgroundModel.setProperty(`/${property}`, value);
      }
      this._applyLayoutPreset(patch.activePreset);
    },
    /** Toggles the documented container CSS variables via the demo's themed class. */onThemeTokensToggle: function _onThemeTokensToggle() {
      const playgroundModel = this.getView().getModel("playground");
      const themed = playgroundModel.getProperty("/themeTokens");
      for (const id of ["demoCellGrid", "demoCellGridCustom"]) {
        this.byId(id).toggleStyleClass("demoCellGridThemed", themed);
      }
    },
    /** The item the selected-item toolbar acts on, in whichever grid is active. */_selectedItem: function _selectedItem() {
      const playgroundModel = this.getView().getModel("playground");
      const key = playgroundModel.getProperty("/selectedItemKey");
      if (!key) return undefined;
      return this._activeCellGrid().getItems().find(it => it.getKey() === key);
    },
    onInfoPress: function _onInfoPress(event, popoverId) {
      this.byId(popoverId).openBy(event.getSource());
    },
    onResizeRequestedLog: function _onResizeRequestedLog(event) {
      const item = event.getParameter("item");
      const newCols = event.getParameter("newColumnSpan");
      const newRows = event.getParameter("newRowSpan");
      this.logEvent(`Resize requested: ${item?.getKey()} -> ${newCols}x${newRows}`);
    },
    onResizeLog: function _onResizeLog(event) {
      const item = event.getParameter("item");
      const newCols = event.getParameter("newColumnSpan");
      const newRows = event.getParameter("newRowSpan");
      this.logEvent(`Resize committed: ${item?.getKey()} -> ${newCols}x${newRows}`);
      const playgroundModel = this.getView().getModel("playground");
      if (item && item.getKey() === playgroundModel.getProperty("/selectedItemKey")) {
        playgroundModel.setProperty("/selectedItemColumnSpan", item.getColumnSpan());
        playgroundModel.setProperty("/selectedItemRowSpan", item.getRowSpan());
      }
    },
    onDeselectItem: function _onDeselectItem() {
      this._clearSelection();
    },
    onDropRequested: function _onDropRequested(event) {
      const action = event.getParameter("action");
      const col = event.getParameter("targetColumn");
      const row = event.getParameter("targetRow");
      this.logEvent(`DropRequested: action=${action} at (${col}, ${row})`);
      const playgroundModel = this.getView().getModel("playground");
      if (playgroundModel.getProperty("/vetoDrops")) {
        event.preventDefault();
        this.logEvent(this.text("cellGrid.logVetoed"));
      }
    },
    onDragStart: function _onDragStart(event) {
      const item = event.getParameter("draggedItem");
      const col = event.getParameter("sourceColumn");
      const row = event.getParameter("sourceRow");
      this.logEvent(`DragStart: ${item?.getKey()} from (${col}, ${row})`);
      this.dragging = true;
    },
    onDragEnd: function _onDragEnd(event) {
      this.dragging = false;
      this.logEvent(`DragEnd: ${event.getParameter("draggedItem")?.getKey()}`);
    },
    /** The commit step of a backend-gated move: only now does the model row change. */onApplyLastMove: function _onApplyLastMove() {
      const move = this.pendingMove;
      if (!move) return;
      const grid = this._activeCellGrid();
      const items = grid.getItems();
      for (const {
        key,
        column,
        row
      } of [move, ...move.displaced]) {
        const item = items.find(it => it.getKey() === key);
        if (item) GridvisCellGrid._applyToItem(item, {
          column,
          row
        });
      }
      this._setPendingMove(undefined);
      this._syncSelectedPosition(grid);
      this.logEvent(this.text("cellGrid.logMoveApplied", [move.key, move.column, move.row]));
    },
    _setPendingMove: function _setPendingMove(move) {
      this.pendingMove = move;
      this.getView().getModel("playground").setProperty("/hasPendingMove", move !== undefined);
    },
    /** With `autoUpdate` off the drop moved nothing; keep what it asked for. */_rememberPendingMove: function _rememberPendingMove(event) {
      if (event.getSource().getAutoUpdate()) return;
      const dragged = event.getParameter("draggedItem");
      if (!dragged) return;
      const displaced = (event.getParameter("displacedPlacements") ?? []).map(p => ({
        key: p.item.getKey(),
        column: p.column,
        row: p.row
      }));
      this._setPendingMove({
        key: dragged.getKey(),
        column: event.getParameter("targetColumn"),
        row: event.getParameter("targetRow"),
        displaced
      });
    },
    /** A swap can move the selected item even when it is not the dragged one. */_syncSelectedPosition: function _syncSelectedPosition(grid) {
      const playgroundModel = this.getView().getModel("playground");
      const selectedKey = playgroundModel.getProperty("/selectedItemKey");
      const selected = grid.getItems().find(it => it.getKey() === selectedKey);
      if (selectedKey && selected) {
        playgroundModel.setProperty("/selectedItemColumn", selected.getColumn());
        playgroundModel.setProperty("/selectedItemRow", selected.getRow());
      }
    },
    onNoDropZonesChange: function _onNoDropZonesChange() {
      this.applyNoDropMode(true);
    },
    /**
     * Reads `/noDropZoneMode` from the playground model and reconfigures both
     * CellGrids and the items model to match. Modes:
     * - `""`            → off: clear dropFilter, strip placeholder items.
     * - `"filter"`      → set a dropFilter that vetoes NO_DROP_CELLS.
     * - `"placeholder"` → insert a pinned CellGridItem at each free NO_DROP_CELL.
     *
     * Always strips prior placeholders first so re-entry from layout switches
     * does not duplicate them. `verbose` controls whether the change is logged.
     */
    applyNoDropMode: function _applyNoDropMode(verbose) {
      const playgroundModel = this.getView().getModel("playground");
      const cellGridModel = this.getView().getModel("cellgrid");
      const mode = playgroundModel.getProperty("/noDropZoneMode") || "";
      this.byId("demoCellGrid").setDropFilter(null);
      this.byId("demoCellGridCustom").setDropFilter(null);
      const items = cellGridModel.getProperty("/items") ?? [];
      const stripped = items.filter(it => !it.key?.startsWith(GridvisCellGrid.NO_DROP_KEY_PREFIX));
      if (stripped.length !== items.length) {
        cellGridModel.setProperty("/items", stripped);
      }
      if (mode === "filter") {
        // #region doc:cellgrid-drop-filter
        const filter = (_draggedItem, col, row) => !GridvisCellGrid.NO_DROP_CELLS.some(c => c.col === col && c.row === row);
        this.byId("demoCellGrid").setDropFilter(filter);
        this.byId("demoCellGridCustom").setDropFilter(filter);
        // #endregion doc:cellgrid-drop-filter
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
      const cellGridModel = this.getView().getModel("cellgrid");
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
      } of GridvisCellGrid.NO_DROP_CELLS) {
        if (col > cols || row > rows) {
          skipped.push(`(${col},${row}) out of bounds`);
          continue;
        }
        if (occupied.has(`${col},${row}`)) {
          skipped.push(`(${col},${row}) occupied`);
          continue;
        }
        inserted.push({
          key: `${GridvisCellGrid.NO_DROP_KEY_PREFIX}${col}-${row}`,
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
      cellGridModel.setProperty("/items", [...stripped, ...inserted]);
      if (verbose) {
        const skipNote = skipped.length ? `; skipped ${skipped.join(", ")}` : "";
        this.logEvent(`No-drop: ${inserted.length} pinned placeholder(s) inserted (visual)${skipNote}`);
      }
    },
    onItemAction: function _onItemAction(itemKey) {
      MessageToast.show(`Action triggered from item ${itemKey}`);
      this.logEvent(`Item action: ${itemKey}`);
    },
    onCellDrop: function _onCellDrop(event) {
      const result = event.getParameter("result");
      const srcCol = event.getParameter("sourceColumn");
      const srcRow = event.getParameter("sourceRow");
      const col = event.getParameter("targetColumn");
      const row = event.getParameter("targetRow");
      // With autoUpdate off a successful drop moved nothing yet.
      const pending = result?.success && !event.getSource().getAutoUpdate() ? " (pending: press Apply Last Move)" : "";
      this.logEvent(`Drop: (${srcCol},${srcRow}) -> (${col},${row}) - ${result?.success ? "OK" : "FAIL"}: ${result?.reason}${pending}`);
      if (result?.success) {
        this._syncSelectedPosition(event.getSource());
        this._rememberPendingMove(event);
      }
    },
    onRotateRequested: function _onRotateRequested(event) {
      const item = event.getParameter("item");
      const oldRot = event.getParameter("oldRotation");
      const newRot = event.getParameter("newRotation");
      this.rotateSeen = true;
      this.logEvent(`RotateRequested: ${item?.getTitle() || item?.getKey()} ${oldRot}° -> ${newRot}°`);
      const playgroundModel = this.getView().getModel("playground");
      if (item && item.getKey() === playgroundModel.getProperty("/selectedItemKey")) {
        playgroundModel.setProperty("/selectedItemRotation", newRot);
      }
    },
    onAccentChange: function _onAccentChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      this.logEvent(`Accent changed to: ${selectedItem.getKey()}`);
    },
    /**
     * Applies a pre-configured sizing scenario. Each scenario is a merge-patch
     * over the playground model, exercising a different combination of
     * `cellWidth` / `cellHeight` (track distribution) and `width` / `height`
     * (container size), plus `columns` / `rows` where it changes the picture.
     * Items are not touched; swap layout preset separately if a scenario
     * works better with a specific item arrangement.
     */
    onScenarioPresetChange: function _onScenarioPresetChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      const patch = sizingScenarios[selectedItem.getKey()];
      if (!patch) return;
      const playgroundModel = this.getView().getModel("playground");
      for (const [prop, value] of Object.entries(patch)) {
        playgroundModel.setProperty(`/${prop}`, value);
      }
      this._clearSelection();
    },
    onLayoutPresetChange: function _onLayoutPresetChange(event) {
      const selectedItem = event.getParameter("selectedItem");
      if (!selectedItem) return;
      this._applyLayoutPreset(selectedItem.getKey());
    },
    _applyLayoutPreset: function _applyLayoutPreset(key) {
      const cellGridModel = this.getView().getModel("cellgrid");
      const playgroundModel = this.getView().getModel("playground");
      const layoutsModel = this.getView().getModel("cellGridLayouts");
      const layouts = layoutsModel.getData();
      const layout = layouts[key];
      if (!layout) return;
      playgroundModel.setProperty("/columns", layout.columns);
      playgroundModel.setProperty("/rows", layout.rows);
      // Content preset uses square cells so 90/270 rotation looks correct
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
      // Resize preset turns the feature on and uses square cells so the
      // corner grip drags map cleanly to span deltas
      if (key === "resize") {
        playgroundModel.setProperty("/cellWidth", "6rem");
        playgroundModel.setProperty("/cellHeight", "6rem");
      }
      // Every other preset drops the cell size Content and Resize set.
      if (key !== "content" && key !== "resize") {
        playgroundModel.setProperty("/cellWidth", DEFAULT_SIZES.cellWidth);
        playgroundModel.setProperty("/cellHeight", DEFAULT_SIZES.cellHeight);
      }
      playgroundModel.setProperty("/resizeEnabled", key === "resize");
      // The multi-swap preset wants swapMode=Multi; other presets revert to
      // the default Single so switching away doesn't leave stale state.
      playgroundModel.setProperty("/swapMode", key === "multiSwap" ? "Multi" : "Single");
      // Copy the items: TwoWay item bindings would otherwise write drags,
      // resizes and toolbar edits back into the shared preset objects.
      cellGridModel.setProperty("/items", layout.items.map(it => ({
        ...it
      })));
      this._clearSelection();
      this._setPendingMove(undefined);
      // Re-apply the active no-drop mode against the fresh items so that
      // placeholders persist across layout switches (silent: don't log).
      this.applyNoDropMode(false);
      this.logEvent(this.text("cellGrid.logLayout", [key, `${layout.columns}x${layout.rows}`, `${playgroundModel.getProperty("/cellWidth")} x ${playgroundModel.getProperty("/cellHeight")}`, playgroundModel.getProperty("/swapMode"), this.text(playgroundModel.getProperty("/resizeEnabled") ? "cellGrid.on" : "cellGrid.off")]));
    },
    onResetLayout: function _onResetLayout() {
      const cellGridModel = this.getView().getModel("cellgrid");
      cellGridModel.loadData(sap.ui.require.toUrl("demo/util/app/model/cellGridData.json"));
      const playgroundModel = this.getView().getModel("playground");
      playgroundModel.setData({
        ...GridvisCellGrid.PLAYGROUND_DEFAULTS
      }, true);

      // Clear any active dropFilter and strip stale placeholders.
      this.applyNoDropMode(false);
      this.restoreContentItems();
      this._setPendingMove(undefined);
      this.onThemeTokensToggle();
      this.logEvent("Layout reset to defaults");
    },
    restoreContentItems: function _restoreContentItems() {
      for (const [item, settings] of this.contentItemDefaults) {
        item.applySettings(settings);
      }
    }
  });
  GridvisCellGrid.NO_DROP_CELLS = [{
    col: 3,
    row: 3
  }, {
    col: 4,
    row: 3
  }];
  GridvisCellGrid.NO_DROP_KEY_PREFIX = "__nodrop-";
  GridvisCellGrid.PLAYGROUND_DEFAULTS = {
    columns: 4,
    rows: 3,
    cellWidth: "1fr",
    cellHeight: "5rem",
    width: "",
    height: "",
    gap: "0.25rem",
    rotation: 0,
    dragDropEnabled: true,
    swapMode: "Single",
    autoUpdate: true,
    showDebugGrid: false,
    muteFocusHover: false,
    showSwapDestination: true,
    placementMode: "NearestFit",
    noDropZoneMode: "",
    cornerShape: "Rounded",
    accent: "Grey",
    scenario: "",
    activePreset: "default",
    rotationAwareContent: false,
    resizeEnabled: false,
    title: "",
    subtitle: "",
    headerTextAlign: "Begin",
    vetoDrops: false,
    hasPendingMove: false,
    themeTokens: false,
    selectedItemKey: "",
    selectedItemTitle: "",
    selectedItemRotation: 0,
    selectedItemVisible: true,
    selectedItemColumn: 0,
    selectedItemRow: 0,
    selectedItemColumnSpan: 1,
    selectedItemRowSpan: 1,
    selectedItemMovable: true,
    selectedItemDisplaceable: true,
    selectedItemResizable: true,
    eventLog: ""
  };
  /** What each "Try this" button sets; the layout preset it names then loads its items. */
  GridvisCellGrid.TRY_IT = {
    swap: {
      activePreset: "default",
      swapMode: "Single",
      resizeEnabled: false,
      noDropZoneMode: "",
      ...DEFAULT_SIZES
    },
    multiSwap: {
      activePreset: "multiSwap",
      swapMode: "Multi",
      resizeEnabled: false,
      noDropZoneMode: "",
      ...DEFAULT_SIZES
    },
    resize: {
      activePreset: "resize",
      swapMode: "Single",
      resizeEnabled: true,
      noDropZoneMode: "",
      cellWidth: "6rem",
      cellHeight: "6rem"
    },
    block: {
      activePreset: "default",
      swapMode: "Single",
      resizeEnabled: false,
      noDropZoneMode: "placeholder",
      ...DEFAULT_SIZES
    },
    content: {
      activePreset: "content",
      swapMode: "Single",
      resizeEnabled: false,
      noDropZoneMode: ""
    }
  };
  /** The playground patch for a "Try this" button, or undefined for an unknown key. */
  GridvisCellGrid.tryItPatch = function tryItPatch(key) {
    const patch = GridvisCellGrid.TRY_IT[key];
    return patch && {
      ...patch
    };
  };
  /** The rotation after one more quarter turn and the spans that footprint occupies. */
  GridvisCellGrid.nextRotation = function nextRotation(rotation, columnSpan, rowSpan) {
    const next = (rotation + 90) % 360;
    const swapped = next === 90 || next === 270;
    return {
      rotation: next,
      columnSpan: swapped ? rowSpan : columnSpan,
      rowSpan: swapped ? columnSpan : rowSpan
    };
  };
  /** "2x1", or "2x1 (shown as 1x2 after rotation)" when the effective footprint differs. */
  GridvisCellGrid.spanLabel = function spanLabel(text, requested, effective) {
    const asked = `${requested.columnSpan}x${requested.rowSpan}`;
    const shown = `${effective.columnSpan}x${effective.rowSpan}`;
    return asked === shown ? asked : text("cellGrid.spanRotated", [asked, shown]);
  };
  /** Rows of the shared Keyboard Shortcuts panel. */
  GridvisCellGrid.shortcutRows = function shortcutRows(text) {
    const rows = [["<span><kbd>Arrow</kbd> keys</span>", "cellGrid.shortcutNavigate"], ["<span><kbd>Space</kbd></span>", "cellGrid.shortcutPickUp"], ["<span><kbd>R</kbd></span>", "cellGrid.shortcutRotate"], ["<span><kbd>Shift</kbd>+<kbd>Space</kbd></span>", "cellGrid.shortcutResizeMode"], ["<span><kbd>Arrow</kbd> keys (resize mode)</span>", "cellGrid.shortcutResizeKeys"], ["<span><kbd>Space</kbd> / <kbd>Escape</kbd> (resize mode)</span>", "cellGrid.shortcutResizeCommit"], ["<span><kbd>Enter</kbd> / click</span>", "cellGrid.shortcutSelect"], ["<span><kbd>Escape</kbd></span>", "cellGrid.shortcutCancelDrag"], ["<span><kbd>Home</kbd> / <kbd>End</kbd></span>", "cellGrid.shortcutHomeEnd"]];
    return rows.map(([keys, key]) => ({
      keys,
      description: text(key)
    }));
  };
  /** A bound item changes through its model row, which stays the source; the static Content items have none. */
  GridvisCellGrid._applyToItem = function _applyToItem(item, values) {
    const context = item.getBindingContext("cellgrid");
    if (!context) {
      item.applySettings(values);
      return;
    }
    const model = context.getModel();
    for (const [property, value] of Object.entries(values)) {
      model.setProperty(property, value, context);
    }
  };
  return GridvisCellGrid;
});
//# sourceMappingURL=GridvisCellGrid-dbg.controller.js.map
