import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type { Button$PressEvent } from "sap/m/Button";
import MessageToast from "sap/m/MessageToast";
import type Popover from "sap/m/Popover";
import type { Select$ChangeEvent } from "sap/m/Select";
import JSONModel from "sap/ui/model/json/JSONModel";
import TypedJSONModel from "sap/ui/model/json/TypedJSONModel";
import type {
	default as CellGrid,
	CellGrid$PressEvent,
	CellGrid$DropRequestedEvent,
	CellGrid$DropEvent,
	CellGrid$DragStartEvent,
	CellGrid$DragEndEvent,
	CellGrid$RotateRequestedEvent,
	CellGrid$ResizeRequestedEvent,
	CellGrid$ResizeEvent,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import type {
	default as CellGridItem,
	$CellGridItemSettings,
} from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import {
	type TextFn,
	DEFAULT_SIZES,
	PLAYGROUND_DEFAULTS,
	nextRotation,
	spanLabel,
	shortcutRows,
	tryItPatch,
} from "../model/cellGrid";
import sizingScenarios from "../model/sizingScenarios";
import BaseController from "./BaseController";

type NoDropZoneMode = "" | "filter" | "placeholder";
interface Placement {
	key: string;
	column: number;
	row: number;
}
/** A drop the consumer must commit itself because `autoUpdate` is off. */
interface PendingMove extends Placement {
	displaced: Placement[];
}

const TOAST_OPTIONS = { duration: 5000, width: "32rem" };
interface CellGridItemSpec {
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
	subtitle: string;
	state: string;
	movable?: boolean;
	displaceable?: boolean;
}

/**
 * @namespace demo.util.app.controller
 */
export default class GridvisCellGrid extends BaseController<
	TypedJSONModel<typeof PLAYGROUND_DEFAULTS>
> {
	private static readonly NO_DROP_CELLS: ReadonlyArray<{ col: number; row: number }> = [
		{ col: 3, row: 3 },
		{ col: 4, row: 3 },
	];
	private static readonly NO_DROP_KEY_PREFIX = "__nodrop-";
	// XML-declared state of the Content preset's hardcoded items. They have no
	// model data to reload, so Reset and re-picking Content re-apply this
	// snapshot to undo toolbar, rotation and drag-and-drop edits.
	private readonly contentItemDefaults = new Map<CellGridItem, $CellGridItemSettings>();
	private bundle: ResourceBundle | undefined;
	private pendingMove: PendingMove | undefined;
	/** Set by `rotateRequested`, read by the R-key delegate that runs after the grid's own handler. */
	private rotateSeen = false;
	private dragging = false;
	private readonly text: TextFn = (key, args) => this.bundle?.getText(key, args) ?? key;

	public onInit(): void {
		const cellGridModel = new JSONModel(
			sap.ui.require.toUrl("demo/util/app/model/cellGridData.json"),
		);
		this.getView()!.setModel(cellGridModel, "cellgrid");

		const playgroundModel = new TypedJSONModel({ ...PLAYGROUND_DEFAULTS });
		this.getView()!.setModel(playgroundModel, "playground");

		for (const item of (this.byId("demoCellGridCustom") as CellGrid).getItems()) {
			this.contentItemDefaults.set(item, {
				column: item.getColumn(),
				row: item.getRow(),
				columnSpan: item.getColumnSpan(),
				rowSpan: item.getRowSpan(),
				movable: item.getMovable(),
				displaceable: item.getDisplaceable(),
				resizable: item.getResizable(),
				rotation: item.getRotation(),
			});
		}

		// A refused R only reaches screen readers; this delegate runs after the
		// grid's own keydown handler and shows sighted users the refusal too.
		const rotateKeyFeedback = { onkeydown: this.onGridKeyDown };
		for (const id of ["demoCellGrid", "demoCellGridCustom"]) {
			(this.byId(id) as CellGrid).addEventDelegate(rotateKeyFeedback, this);
		}

		// The texts come from the async i18n bundle, so the rows fill in once it loads.
		const shortcutsModel = new JSONModel([]);
		void this.getResourceBundle().then((bundle) => {
			this.bundle = bundle;
			shortcutsModel.setData(shortcutRows(this.text));
		});
		this.getView()!.setModel(shortcutsModel, "shortcuts");
	}

	public onCellPress(event: CellGrid$PressEvent): void {
		const col = event.getParameter("column");
		const row = event.getParameter("row");
		const item = event.getParameter("item");
		const detail = item ? item.getTitle() : "empty";
		this.logEvent(`Press: cell (${col}, ${row}) - ${detail}`);

		const playgroundModel = this.playground();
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
	}

	/**
	 * Runs after the grid handled the key. The grid stops propagation of an R
	 * it handled outside resize mode; without a `rotateRequested` in between,
	 * the turn was refused.
	 */
	public onGridKeyDown(event: jQuery.Event): void {
		const rotated = this.rotateSeen;
		this.rotateSeen = false;
		const isR = event.key === "r" || event.key === "R";
		if (!isR || !event.isPropagationStopped() || this.dragging || rotated) return;
		const message = this.text("cellGrid.toastRotateKeyBlocked");
		MessageToast.show(message, TOAST_OPTIONS);
		this.logEvent(message);
	}

	/** Empties the selected-item bar, including the disabled span steppers. */
	private _clearSelection(): void {
		const playgroundModel = this.playground();
		playgroundModel.setProperty("/selectedItemKey", "");
		playgroundModel.setProperty("/selectedItemColumnSpan", 1);
		playgroundModel.setProperty("/selectedItemRowSpan", 1);
	}

	private _activeCellGrid(): CellGrid {
		const playgroundModel = this.playground();
		return this.byId(
			playgroundModel.getProperty("/activePreset") === "content"
				? "demoCellGridCustom"
				: "demoCellGrid",
		) as CellGrid;
	}

	public onSelectedItemSpanChange(): void {
		const playgroundModel = this.playground();
		const key = playgroundModel.getProperty("/selectedItemKey");
		if (!key) return;
		const newColSpan = playgroundModel.getProperty("/selectedItemColumnSpan");
		const newRowSpan = playgroundModel.getProperty("/selectedItemRowSpan");
		const cellGrid = this._activeCellGrid();
		const item = cellGrid.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		GridvisCellGrid._applyToItem(item, { columnSpan: newColSpan, rowSpan: newRowSpan });
		// The span is accepted even when it overflows; the renderer clamps it, so
		// toast the rendered-vs-requested gap instead of looking like a no-op.
		const cols = cellGrid.getColumns();
		const rows = cellGrid.getRows();
		const eff = item.getEffectiveSpans();
		const label = spanLabel(this.text, { columnSpan: newColSpan, rowSpan: newRowSpan }, eff);
		const overflowsCols = item.getColumn() + eff.columnSpan - 1 > cols;
		const overflowsRows = item.getRow() + eff.rowSpan - 1 > rows;
		if (overflowsCols || overflowsRows) {
			MessageToast.show(
				this.text("cellGrid.toastSpanOverflow", [
					label,
					item.getColumn(),
					item.getRow(),
					cols,
					rows,
				]),
				TOAST_OPTIONS,
			);
			return;
		}
		// Overlaps are accepted too and stack in paint order. `checkPlacement`
		// expects post-rotation spans, like `eff`.
		const { collidingItems } = cellGrid.checkPlacement(
			item.getColumn(),
			item.getRow(),
			eff.columnSpan,
			eff.rowSpan,
			item.getId(),
		);
		if (collidingItems.length > 0) {
			MessageToast.show(
				this.text("cellGrid.toastSpanOverlap", [
					label,
					item.getColumn(),
					item.getRow(),
					collidingItems.map((it) => it.getKey()).join(", "),
				]),
				TOAST_OPTIONS,
			);
		}
	}

	public onSelectedItemMovableChange(): void {
		const playgroundModel = this.playground();
		const item = this._selectedItem();
		if (!item) return;
		const newMovable = playgroundModel.getProperty("/selectedItemMovable");
		GridvisCellGrid._applyToItem(item, { movable: newMovable });
		this.logEvent(`Movable ${newMovable ? "on" : "off"} for ${item.getKey()}`);
	}

	public onSelectedItemDisplaceableChange(): void {
		const playgroundModel = this.playground();
		const item = this._selectedItem();
		if (!item) return;
		const newDisplaceable = playgroundModel.getProperty("/selectedItemDisplaceable");
		GridvisCellGrid._applyToItem(item, { displaceable: newDisplaceable });
		this.logEvent(`Displaceable ${newDisplaceable ? "on" : "off"} for ${item.getKey()}`);
	}

	public onSelectedItemResizableChange(): void {
		const playgroundModel = this.playground();
		const item = this._selectedItem();
		if (!item) return;
		const newResizable = playgroundModel.getProperty("/selectedItemResizable");
		GridvisCellGrid._applyToItem(item, { resizable: newResizable });
		this.logEvent(`Resizable ${newResizable ? "on" : "off"} for ${item.getKey()}`);
	}

	public onSelectedItemVisibleChange(): void {
		const playgroundModel = this.playground();
		const item = this._selectedItem();
		if (!item) return;
		const visible = playgroundModel.getProperty("/selectedItemVisible");
		GridvisCellGrid._applyToItem(item, { visible });
		this.logEvent(this.text("cellGrid.logVisible", [item.getKey(), String(visible)]));
	}

	/**
	 * Rotates the selected item a quarter turn. Setting `rotation` directly skips the
	 * library's NearestFit shift (that belongs to the R key), so the rotated footprint
	 * must fit where the item stands or nothing changes.
	 */
	public onRotateSelected(): void {
		const item = this._selectedItem();
		if (!item) return;
		const next = nextRotation(item.getRotation(), item.getColumnSpan(), item.getRowSpan());
		const { fits } = this._activeCellGrid().checkPlacement(
			item.getColumn(),
			item.getRow(),
			next.columnSpan,
			next.rowSpan,
			item.getId(),
		);
		if (!fits) {
			const message = this.text("cellGrid.toastNoRotateSpace", [
				item.getTitle() || item.getKey(),
				next.rotation,
			]);
			MessageToast.show(message, TOAST_OPTIONS);
			this.logEvent(message);
			return;
		}
		GridvisCellGrid._applyToItem(item, { rotation: next.rotation });
		const playgroundModel = this.playground();
		playgroundModel.setProperty("/selectedItemRotation", next.rotation);
		this.logEvent(this.text("cellGrid.logRotated", [item.getKey(), next.rotation]));
	}

	/** Plays one of the "Try this" buttons: patch the playground, then load its layout. */
	public onTryIt(key: string): void {
		const patch = tryItPatch(key);
		if (!patch) return;
		const playgroundModel = this.playground();
		playgroundModel.setData({ ...playgroundModel.getData(), ...patch });
		this._applyLayoutPreset(patch.activePreset);
	}

	/** Toggles the documented container CSS variables via the demo's themed class. */
	public onThemeTokensToggle(): void {
		const playgroundModel = this.playground();
		const themed = playgroundModel.getProperty("/themeTokens");
		for (const id of ["demoCellGrid", "demoCellGridCustom"]) {
			(this.byId(id) as CellGrid).toggleStyleClass("demoCellGridThemed", themed);
		}
	}

	/** A bound item changes through its model row, which stays the source; the static Content items have none. */
	private static _applyToItem(item: CellGridItem, values: $CellGridItemSettings): void {
		const context = item.getBindingContext("cellgrid");
		if (!context) {
			item.applySettings(values);
			return;
		}
		const model = context.getModel() as JSONModel;
		for (const [property, value] of Object.entries(values)) {
			model.setProperty(property, value, context);
		}
	}

	/** The item the selected-item toolbar acts on, in whichever grid is active. */
	private _selectedItem(): CellGridItem | undefined {
		const playgroundModel = this.playground();
		const key = playgroundModel.getProperty("/selectedItemKey");
		if (!key) return undefined;
		return this._activeCellGrid()
			.getItems()
			.find((it) => it.getKey() === key);
	}

	public onInfoPress(event: Button$PressEvent, popoverId: string): void {
		(this.byId(popoverId) as Popover).openBy(event.getSource());
	}

	public onResizeRequestedLog(event: CellGrid$ResizeRequestedEvent): void {
		const item = event.getParameter("item");
		const newCols = event.getParameter("newColumnSpan");
		const newRows = event.getParameter("newRowSpan");
		this.logEvent(`Resize requested: ${item?.getKey()} -> ${newCols}x${newRows}`);
	}

	public onResizeLog(event: CellGrid$ResizeEvent): void {
		const item = event.getParameter("item");
		const newCols = event.getParameter("newColumnSpan");
		const newRows = event.getParameter("newRowSpan");
		this.logEvent(`Resize committed: ${item?.getKey()} -> ${newCols}x${newRows}`);
		const playgroundModel = this.playground();
		if (item && item.getKey() === playgroundModel.getProperty("/selectedItemKey")) {
			playgroundModel.setProperty("/selectedItemColumnSpan", item.getColumnSpan());
			playgroundModel.setProperty("/selectedItemRowSpan", item.getRowSpan());
		}
	}

	public onDeselectItem(): void {
		this._clearSelection();
	}

	public onDropRequested(event: CellGrid$DropRequestedEvent): void {
		const action = event.getParameter("action");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		this.logEvent(`DropRequested: action=${action} at (${col}, ${row})`);
		const playgroundModel = this.playground();
		if (playgroundModel.getProperty("/vetoDrops")) {
			event.preventDefault();
			this.logEvent(this.text("cellGrid.logVetoed"));
		}
	}

	public onDragStart(event: CellGrid$DragStartEvent): void {
		const item = event.getParameter("draggedItem");
		const col = event.getParameter("sourceColumn");
		const row = event.getParameter("sourceRow");
		this.logEvent(`DragStart: ${item?.getKey()} from (${col}, ${row})`);
		this.dragging = true;
	}

	public onDragEnd(event: CellGrid$DragEndEvent): void {
		this.dragging = false;
		this.logEvent(`DragEnd: ${event.getParameter("draggedItem")?.getKey()}`);
	}

	/** The commit step of a backend-gated move: only now does the model row change. */
	public onApplyLastMove(): void {
		const move = this.pendingMove;
		if (!move) return;
		const grid = this._activeCellGrid();
		const items = grid.getItems();
		for (const { key, column, row } of [move, ...move.displaced]) {
			const item = items.find((it) => it.getKey() === key);
			if (item) GridvisCellGrid._applyToItem(item, { column, row });
		}
		this._setPendingMove(undefined);
		this._syncSelectedPosition(grid);
		this.logEvent(this.text("cellGrid.logMoveApplied", [move.key, move.column, move.row]));
	}

	private _setPendingMove(move: PendingMove | undefined): void {
		this.pendingMove = move;
		this.playground().setProperty("/hasPendingMove", move !== undefined);
	}

	/** With `autoUpdate` off the drop moved nothing; keep what it asked for. */
	private _rememberPendingMove(event: CellGrid$DropEvent): void {
		if ((event.getSource() as CellGrid).getAutoUpdate()) return;
		const dragged = event.getParameter("draggedItem");
		if (!dragged) return;
		const displaced = (event.getParameter("displacedPlacements") ?? []).map((p) => ({
			key: p.item.getKey(),
			column: p.column,
			row: p.row,
		}));
		this._setPendingMove({
			key: dragged.getKey(),
			column: event.getParameter("targetColumn")!,
			row: event.getParameter("targetRow")!,
			displaced,
		});
	}

	/** A swap can move the selected item even when it is not the dragged one. */
	private _syncSelectedPosition(grid: CellGrid): void {
		const playgroundModel = this.playground();
		const selectedKey = playgroundModel.getProperty("/selectedItemKey");
		const selected = grid.getItems().find((it) => it.getKey() === selectedKey);
		if (selectedKey && selected) {
			playgroundModel.setProperty("/selectedItemColumn", selected.getColumn());
			playgroundModel.setProperty("/selectedItemRow", selected.getRow());
		}
	}

	public onNoDropZonesChange(): void {
		this.applyNoDropMode(true);
	}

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
	private applyNoDropMode(verbose: boolean): void {
		const playgroundModel = this.playground();
		const cellGridModel = this.getView()!.getModel("cellgrid") as JSONModel;
		const mode = (playgroundModel.getProperty("/noDropZoneMode") as NoDropZoneMode) || "";

		(this.byId("demoCellGrid") as CellGrid).setDropFilter(null);
		(this.byId("demoCellGridCustom") as CellGrid).setDropFilter(null);

		const items = (cellGridModel.getProperty("/items") as CellGridItemSpec[] | undefined) ?? [];
		const stripped = items.filter(
			(it) => !it.key?.startsWith(GridvisCellGrid.NO_DROP_KEY_PREFIX),
		);
		if (stripped.length !== items.length) {
			cellGridModel.setProperty("/items", stripped);
		}

		if (mode === "filter") {
			// #region doc:cellgrid-drop-filter
			const filter = (_draggedItem: CellGridItem, col: number, row: number) =>
				!GridvisCellGrid.NO_DROP_CELLS.some((c) => c.col === col && c.row === row);
			(this.byId("demoCellGrid") as CellGrid).setDropFilter(filter);
			(this.byId("demoCellGridCustom") as CellGrid).setDropFilter(filter);
			// #endregion doc:cellgrid-drop-filter
			if (verbose) this.logEvent("No-drop: dropFilter set (non-visual)");
			return;
		}

		if (mode === "placeholder") {
			this.insertNoDropPlaceholders(stripped, verbose);
			return;
		}

		if (verbose) this.logEvent("No-drop: cleared");
	}

	/**
	 * Visual no-drop mode: a pinned placeholder item per reserved cell. Cells
	 * outside the current grid or already taken are skipped and reported.
	 */
	private insertNoDropPlaceholders(stripped: CellGridItemSpec[], verbose: boolean): void {
		const playgroundModel = this.playground();
		const cellGridModel = this.getView()!.getModel("cellgrid") as JSONModel;
		const cols = playgroundModel.getProperty("/columns");
		const rows = playgroundModel.getProperty("/rows");
		const occupied = new Set<string>();
		for (const it of stripped) {
			for (let c = it.column; c < it.column + (it.columnSpan || 1); c++) {
				for (let r = it.row; r < it.row + (it.rowSpan || 1); r++) {
					occupied.add(`${c},${r}`);
				}
			}
		}
		const inserted: CellGridItemSpec[] = [];
		const skipped: string[] = [];
		for (const { col, row } of GridvisCellGrid.NO_DROP_CELLS) {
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
				displaceable: false,
			});
		}
		cellGridModel.setProperty("/items", [...stripped, ...inserted]);
		if (verbose) {
			const skipNote = skipped.length ? `; skipped ${skipped.join(", ")}` : "";
			this.logEvent(
				`No-drop: ${inserted.length} pinned placeholder(s) inserted (visual)${skipNote}`,
			);
		}
	}

	public onItemAction(itemKey: string): void {
		MessageToast.show(`Action triggered from item ${itemKey}`);
		this.logEvent(`Item action: ${itemKey}`);
	}

	public onCellDrop(event: CellGrid$DropEvent): void {
		const result = event.getParameter("result");
		const srcCol = event.getParameter("sourceColumn");
		const srcRow = event.getParameter("sourceRow");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		// With autoUpdate off a successful drop moved nothing yet.
		const pending =
			result?.success && !(event.getSource() as CellGrid).getAutoUpdate()
				? " (pending: press Apply Last Move)"
				: "";
		this.logEvent(
			`Drop: (${srcCol},${srcRow}) -> (${col},${row}) - ${result?.success ? "OK" : "FAIL"}: ${result?.reason}${pending}`,
		);
		if (result?.success) {
			this._syncSelectedPosition(event.getSource() as CellGrid);
			this._rememberPendingMove(event);
		}
	}

	public onRotateRequested(event: CellGrid$RotateRequestedEvent): void {
		const item = event.getParameter("item");
		const oldRot = event.getParameter("oldRotation");
		const newRot = event.getParameter("newRotation");
		this.rotateSeen = true;
		this.logEvent(
			`RotateRequested: ${item?.getTitle() || item?.getKey()} ${oldRot}° -> ${newRot}°`,
		);
		const playgroundModel = this.playground();
		if (item && item.getKey() === playgroundModel.getProperty("/selectedItemKey")) {
			playgroundModel.setProperty("/selectedItemRotation", newRot ?? item.getRotation());
		}
	}

	public onAccentChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		this.logEvent(`Accent changed to: ${selectedItem.getKey()}`);
	}

	/**
	 * Applies a pre-configured sizing scenario. Each scenario is a merge-patch
	 * over the playground model, exercising a different combination of
	 * `cellWidth` / `cellHeight` (track distribution) and `width` / `height`
	 * (container size), plus `columns` / `rows` where it changes the picture.
	 * Items are not touched; swap layout preset separately if a scenario
	 * works better with a specific item arrangement.
	 */
	public onScenarioPresetChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const patch = sizingScenarios[selectedItem.getKey()];
		if (!patch) return;
		const playgroundModel = this.playground();
		playgroundModel.setData({ ...playgroundModel.getData(), ...patch });
		this._clearSelection();
	}

	public onLayoutPresetChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		this._applyLayoutPreset(selectedItem.getKey());
	}

	private _applyLayoutPreset(key: string): void {
		const cellGridModel = this.getView()!.getModel("cellgrid") as JSONModel;
		const playgroundModel = this.playground();

		const layoutsModel = this.getView()!.getModel("cellGridLayouts") as JSONModel;
		const layouts = layoutsModel.getData() as Record<
			string,
			{ columns: number; rows: number; items: object[] }
		>;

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
		cellGridModel.setProperty(
			"/items",
			layout.items.map((it) => ({ ...it })),
		);
		this._clearSelection();
		this._setPendingMove(undefined);
		// Re-apply the active no-drop mode against the fresh items so that
		// placeholders persist across layout switches (silent: don't log).
		this.applyNoDropMode(false);
		this.logEvent(
			this.text("cellGrid.logLayout", [
				key,
				`${layout.columns}x${layout.rows}`,
				`${playgroundModel.getProperty("/cellWidth")} x ${playgroundModel.getProperty("/cellHeight")}`,
				playgroundModel.getProperty("/swapMode"),
				this.text(
					playgroundModel.getProperty("/resizeEnabled") ? "cellGrid.on" : "cellGrid.off",
				),
			]),
		);
	}

	public onResetLayout(): void {
		const cellGridModel = this.getView()!.getModel("cellgrid") as JSONModel;
		cellGridModel.loadData(sap.ui.require.toUrl("demo/util/app/model/cellGridData.json"));

		const playgroundModel = this.playground();
		playgroundModel.setData({ ...PLAYGROUND_DEFAULTS }, true);

		// Clear any active dropFilter and strip stale placeholders.
		this.applyNoDropMode(false);
		this.restoreContentItems();
		this._setPendingMove(undefined);
		this.onThemeTokensToggle();

		this.logEvent("Layout reset to defaults");
	}

	private restoreContentItems(): void {
		for (const [item, settings] of this.contentItemDefaults) {
			item.applySettings(settings);
		}
	}
}
