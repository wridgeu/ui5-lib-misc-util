import type { Button$PressEvent } from "sap/m/Button";
import type { CheckBox$SelectEvent } from "sap/m/CheckBox";
import MessageToast from "sap/m/MessageToast";
import type { Select$ChangeEvent } from "sap/m/Select";
import type Popover from "sap/m/Popover";
import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	default as AdvancedTablar,
	AdvancedTablar$PressEvent,
	AdvancedTablar$DropRequestedEvent,
	AdvancedTablar$DropEvent,
	AdvancedTablar$RotateRequestedEvent,
	AdvancedTablar$ResizeRequestedEvent,
	AdvancedTablar$ResizeEvent,
	AdvancedTablarDragResult,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import type {
	default as AdvancedTablarItem,
	$AdvancedTablarItemSettings,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import BaseController from "./BaseController";

type NoDropZoneMode = "" | "filter" | "placeholder";

/**
 * @namespace demo.util.app.controller
 */
interface AdvancedTablarItemSpec {
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
	subtitle: string;
	state: string;
	locked?: boolean;
}

export default class GridvisAdvancedTablar extends BaseController {
	private static readonly NO_DROP_CELLS: ReadonlyArray<{ col: number; row: number }> = [
		{ col: 3, row: 3 },
		{ col: 4, row: 3 },
	];
	private static readonly NO_DROP_KEY_PREFIX = "__nodrop-";
	private static readonly PLAYGROUND_DEFAULTS = {
		columns: 4,
		rows: 3,
		cellWidth: "1fr",
		cellHeight: "5rem",
		width: "",
		height: "",
		gap: "0.25rem",
		rotation: 0,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		swapMode: "Single",
		dragDropAutoUpdate: true,
		showGrid: false,
		muteFocusHover: false,
		showSwapDestination: true,
		placementMode: "NearestFit",
		noDropZoneMode: "",
		cornerShape: "Rounded",
		design: "Grey",
		scenario: "",
		activePreset: "default",
		rotationAwareContent: false,
		resizeEnabled: false,
		title: "",
		subtitle: "",
		selectedItemKey: "",
		selectedItemColumn: 0,
		selectedItemRow: 0,
		selectedItemColumnSpan: 1,
		selectedItemRowSpan: 1,
		selectedItemLocked: false,
		selectedItemResizable: true,
		eventLog: "",
	};
	// XML-declared state of the Content preset's hardcoded items. They have no
	// model data to reload, so Reset and re-picking Content re-apply this
	// snapshot to undo toolbar, rotation and drag-and-drop edits.
	private readonly contentItemDefaults = new Map<
		AdvancedTablarItem,
		$AdvancedTablarItemSettings
	>();

	public onInit(): void {
		const advancedtablarModel = new JSONModel(
			sap.ui.require.toUrl("demo/util/app/model/advancedtablarData.json"),
		);
		this.getView()!.setModel(advancedtablarModel, "advancedtablar");

		const playgroundModel = new JSONModel({ ...GridvisAdvancedTablar.PLAYGROUND_DEFAULTS });
		this.getView()!.setModel(playgroundModel, "playground");

		for (const item of (this.byId("demoAdvancedTablarCustom") as AdvancedTablar).getItems()) {
			this.contentItemDefaults.set(item, {
				column: item.getColumn(),
				row: item.getRow(),
				columnSpan: item.getColumnSpan(),
				rowSpan: item.getRowSpan(),
				locked: item.getLocked(),
				resizable: item.getResizable(),
				rotation: item.getRotation(),
			});
		}

		const shortcutsModel = new JSONModel([
			{ keys: "<span><kbd>Arrow</kbd> keys</span>", description: "Navigate between cells" },
			{ keys: "<span><kbd>Space</kbd></span>", description: "Pick up / drop focused item" },
			{ keys: "<span><kbd>R</kbd></span>", description: "Rotate item while dragging" },
			{
				keys: "<span><kbd>Shift</kbd>+<kbd>Space</kbd></span>",
				description: "Toggle resize mode on focused cell (when Resize is on)",
			},
			{ keys: "<span><kbd>Enter</kbd></span>", description: "Activate focused item (press)" },
			{ keys: "<span><kbd>Escape</kbd></span>", description: "Cancel drag" },
			{
				keys: "<span><kbd>Home</kbd> / <kbd>End</kbd></span>",
				description: "Jump to first / last cell",
			},
		]);
		this.getView()!.setModel(shortcutsModel, "shortcuts");
	}

	public onCellPress(event: AdvancedTablar$PressEvent): void {
		const col = event.getParameter("column");
		const row = event.getParameter("row");
		const item = event.getParameter("item");
		const detail = item ? item.getTitle() : "empty";
		this.logEvent(`Press: cell (${col}, ${row}) - ${detail}`);

		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		if (item) {
			playgroundModel.setProperty("/selectedItemKey", item.getKey() || "");
			playgroundModel.setProperty("/selectedItemColumn", item.getColumn());
			playgroundModel.setProperty("/selectedItemRow", item.getRow());
			playgroundModel.setProperty("/selectedItemColumnSpan", item.getColumnSpan());
			playgroundModel.setProperty("/selectedItemRowSpan", item.getRowSpan());
			playgroundModel.setProperty("/selectedItemLocked", item.getLocked());
			playgroundModel.setProperty("/selectedItemResizable", item.getResizable());
		} else {
			playgroundModel.setProperty("/selectedItemKey", "");
		}
	}

	private _activeTablar(): AdvancedTablar {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		return this.byId(
			playgroundModel.getProperty("/activePreset") === "content"
				? "demoAdvancedTablarCustom"
				: "demoAdvancedTablar",
		) as AdvancedTablar;
	}

	public onSelectedItemSpanChange(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const key = playgroundModel.getProperty("/selectedItemKey") as string;
		if (!key) return;
		const newColSpan = playgroundModel.getProperty("/selectedItemColumnSpan") as number;
		const newRowSpan = playgroundModel.getProperty("/selectedItemRowSpan") as number;
		const advancedtablar = this._activeTablar();
		const item = advancedtablar.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		item.setColumnSpan(newColSpan);
		item.setRowSpan(newRowSpan);
		// `setColumnSpan` / `setRowSpan` are property writes on the data
		// contract, separate from the user-driven resize gesture. The data
		// contract is intentionally permissive so a consumer can hold an
		// oversized span during a multi-step rearrangement (grow this cell,
		// shrink or move others to make space, then re-apply). The
		// renderer's last-line clamp keeps the visual layout inside the
		// explicit tracks, but the result can read as a no-op to the user.
		// Surface a non-blocking toast so the rendered-vs-requested
		// discrepancy is visible. The model write is still accepted.
		const cols = advancedtablar.getColumns();
		const rows = advancedtablar.getRows();
		const eff = item.getEffectiveSpans();
		const overflowsCols = item.getColumn() + eff.columnSpan - 1 > cols;
		const overflowsRows = item.getRow() + eff.rowSpan - 1 > rows;
		if (overflowsCols || overflowsRows) {
			MessageToast.show(
				`Span ${newColSpan}x${newRowSpan} at (col ${item.getColumn()}, row ${item.getRow()}) does not fit the ${cols}x${rows} grid. The cell is rendered at the largest fitting span; item data is preserved. Move or shrink other items to make space, then re-apply.`,
				{ duration: 5000, width: "32rem" },
			);
			return;
		}
		// Overlaps are accepted too and stack in paint order. `checkPlacement`
		// expects post-rotation spans, like `eff`.
		const { collidingItems } = advancedtablar.checkPlacement(
			item.getColumn(),
			item.getRow(),
			eff.columnSpan,
			eff.rowSpan,
			item.getId(),
		);
		if (collidingItems.length > 0) {
			MessageToast.show(
				`Span ${newColSpan}x${newRowSpan} at (col ${item.getColumn()}, row ${item.getRow()}) overlaps ${collidingItems.map((it) => it.getKey()).join(", ")}. Overlapping cells stack in paint order; item data is preserved. Move or shrink other items to make space, then re-apply.`,
				{ duration: 5000, width: "32rem" },
			);
		}
	}

	public onSelectedItemLockedChange(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const key = playgroundModel.getProperty("/selectedItemKey") as string;
		if (!key) return;
		const newLocked = playgroundModel.getProperty("/selectedItemLocked") as boolean;
		const advancedtablar = this._activeTablar();
		const item = advancedtablar.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		item.setLocked(newLocked);
		this.logEvent(`Locked changed: ${key} -> ${newLocked}`);
	}

	public onSelectedItemResizableChange(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const key = playgroundModel.getProperty("/selectedItemKey") as string;
		if (!key) return;
		const newResizable = playgroundModel.getProperty("/selectedItemResizable") as boolean;
		const advancedtablar = this._activeTablar();
		const item = advancedtablar.getItems().find((it) => it.getKey() === key);
		if (item) {
			item.setResizable(newResizable);
			this.logEvent(`Resizable ${newResizable ? "on" : "off"} for ${key}`);
		}
	}

	public onInfoPress(event: Button$PressEvent, popoverId: string): void {
		(this.byId(popoverId) as Popover).openBy(event.getSource());
	}

	public onResizeRequestedLog(event: AdvancedTablar$ResizeRequestedEvent): void {
		const item = event.getParameter("item");
		const newCols = event.getParameter("newColumnSpan");
		const newRows = event.getParameter("newRowSpan");
		this.logEvent(`Resize requested: ${item?.getKey()} -> ${newCols}x${newRows}`);
	}

	public onResizeLog(event: AdvancedTablar$ResizeEvent): void {
		const item = event.getParameter("item");
		const newCols = event.getParameter("newColumnSpan");
		const newRows = event.getParameter("newRowSpan");
		this.logEvent(`Resize committed: ${item?.getKey()} -> ${newCols}x${newRows}`);
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		if (item && item.getKey() === playgroundModel.getProperty("/selectedItemKey")) {
			playgroundModel.setProperty("/selectedItemColumnSpan", item.getColumnSpan());
			playgroundModel.setProperty("/selectedItemRowSpan", item.getRowSpan());
		}
	}

	public onDeselectItem(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/selectedItemKey", "");
	}

	public onDropRequested(event: AdvancedTablar$DropRequestedEvent): void {
		const action = event.getParameter("action");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		this.logEvent(`DropRequested: action=${action} at (${col}, ${row})`);
	}

	public onNoDropZonesChange(): void {
		this.applyNoDropMode(true);
	}

	/**
	 * Reads `/noDropZoneMode` from the playground model and reconfigures both
	 * AdvancedTablars and the items model to match. Modes:
	 * - `""`            → off: clear dropFilter, strip placeholder items.
	 * - `"filter"`      → set a dropFilter that vetoes NO_DROP_CELLS.
	 * - `"placeholder"` → insert a locked AdvancedTablarItem at each free NO_DROP_CELL.
	 *
	 * Always strips prior placeholders first so re-entry from layout switches
	 * does not duplicate them. `verbose` controls whether the change is logged.
	 */
	private applyNoDropMode(verbose: boolean): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const advancedtablarModel = this.getView()!.getModel("advancedtablar") as JSONModel;
		const mode = (playgroundModel.getProperty("/noDropZoneMode") as NoDropZoneMode) || "";

		(this.byId("demoAdvancedTablar") as AdvancedTablar).setDropFilter(null);
		(this.byId("demoAdvancedTablarCustom") as AdvancedTablar).setDropFilter(null);

		const items =
			(advancedtablarModel.getProperty("/items") as AdvancedTablarItemSpec[] | undefined) ??
			[];
		const stripped = items.filter(
			(it) => !it.key?.startsWith(GridvisAdvancedTablar.NO_DROP_KEY_PREFIX),
		);
		if (stripped.length !== items.length) {
			advancedtablarModel.setProperty("/items", stripped);
		}

		if (mode === "filter") {
			const filter = (_draggedItem: AdvancedTablarItem, col: number, row: number) =>
				!GridvisAdvancedTablar.NO_DROP_CELLS.some((c) => c.col === col && c.row === row);
			(this.byId("demoAdvancedTablar") as AdvancedTablar).setDropFilter(filter);
			(this.byId("demoAdvancedTablarCustom") as AdvancedTablar).setDropFilter(filter);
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
	 * Visual no-drop mode: a locked placeholder item per reserved cell. Cells
	 * outside the current grid or already taken are skipped and reported.
	 */
	private insertNoDropPlaceholders(stripped: AdvancedTablarItemSpec[], verbose: boolean): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const advancedtablarModel = this.getView()!.getModel("advancedtablar") as JSONModel;
		const cols = playgroundModel.getProperty("/columns") as number;
		const rows = playgroundModel.getProperty("/rows") as number;
		const occupied = new Set<string>();
		for (const it of stripped) {
			for (let c = it.column; c < it.column + (it.columnSpan || 1); c++) {
				for (let r = it.row; r < it.row + (it.rowSpan || 1); r++) {
					occupied.add(`${c},${r}`);
				}
			}
		}
		const inserted: AdvancedTablarItemSpec[] = [];
		const skipped: string[] = [];
		for (const { col, row } of GridvisAdvancedTablar.NO_DROP_CELLS) {
			if (col > cols || row > rows) {
				skipped.push(`(${col},${row}) out of bounds`);
				continue;
			}
			if (occupied.has(`${col},${row}`)) {
				skipped.push(`(${col},${row}) occupied`);
				continue;
			}
			inserted.push({
				key: `${GridvisAdvancedTablar.NO_DROP_KEY_PREFIX}${col}-${row}`,
				column: col,
				row,
				columnSpan: 1,
				rowSpan: 1,
				title: "No drop",
				subtitle: "reserved",
				state: "noDropZone",
				locked: true,
			});
		}
		advancedtablarModel.setProperty("/items", [...stripped, ...inserted]);
		if (verbose) {
			const skipNote = skipped.length ? `; skipped ${skipped.join(", ")}` : "";
			this.logEvent(
				`No-drop: ${inserted.length} locked placeholder(s) inserted (visual)${skipNote}`,
			);
		}
	}

	public onItemAction(itemKey: string): void {
		MessageToast.show(`Action triggered from item ${itemKey}`);
		this.logEvent(`Item action: ${itemKey}`);
	}

	public onMuteFocusHoverChange(_event: CheckBox$SelectEvent): void {
		this._syncMuteFocusHover();
	}

	private _syncMuteFocusHover(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const enabled = playgroundModel.getProperty("/muteFocusHover") === true;
		const main = this.byId("demoAdvancedTablar") as Control | undefined;
		const custom = this.byId("demoAdvancedTablarCustom") as Control | undefined;
		for (const target of [main, custom]) {
			if (!target) continue;
			if (enabled) {
				target.addStyleClass("demoMuteFocusHover");
			} else {
				target.removeStyleClass("demoMuteFocusHover");
			}
		}
	}

	public onCellDrop(event: AdvancedTablar$DropEvent): void {
		const result = event.getParameter("result") as AdvancedTablarDragResult | undefined;
		const srcCol = event.getParameter("sourceColumn");
		const srcRow = event.getParameter("sourceRow");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		this.logEvent(
			`Drop: (${srcCol},${srcRow}) -> (${col},${row}) - ${result?.success ? "OK" : "FAIL"}: ${result?.reason}`,
		);
		if (result?.success) {
			const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
			const selectedKey = playgroundModel.getProperty("/selectedItemKey") as string;
			// A swap can move the selected item even when it is not the dragged one.
			const selected = (event.getSource() as AdvancedTablar)
				.getItems()
				.find((it) => it.getKey() === selectedKey);
			if (selectedKey && selected) {
				playgroundModel.setProperty("/selectedItemColumn", selected.getColumn());
				playgroundModel.setProperty("/selectedItemRow", selected.getRow());
			}
		}
	}

	public onRotateRequested(event: AdvancedTablar$RotateRequestedEvent): void {
		const item = event.getParameter("item");
		const oldRot = event.getParameter("oldRotation");
		const newRot = event.getParameter("newRotation");
		this.logEvent(
			`RotateRequested: ${item?.getTitle() || item?.getKey()} ${oldRot}° -> ${newRot}°`,
		);
	}

	public onDesignChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		this.logEvent(`Design changed to: ${selectedItem.getKey()}`);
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
		const key = selectedItem.getKey();
		if (!key) return;
		const scenarios: Record<string, Record<string, unknown>> = {
			fluid: {
				columns: 4,
				rows: 3,
				cellWidth: "1fr",
				cellHeight: "5rem",
				width: "",
				height: "",
			},
			pegboard: {
				columns: 4,
				rows: 3,
				cellWidth: "8rem",
				cellHeight: "5rem",
				width: "",
				height: "",
			},
			fluidInFixed: {
				columns: 4,
				rows: 3,
				cellWidth: "1fr",
				cellHeight: "1fr",
				width: "40rem",
				height: "15rem",
			},
			fixedInFixed: {
				columns: 4,
				rows: 3,
				cellWidth: "8rem",
				cellHeight: "5rem",
				width: "40rem",
				height: "15rem",
			},
			overflow: {
				columns: 6,
				rows: 3,
				cellWidth: "10rem",
				cellHeight: "5rem",
				width: "20rem",
				height: "",
			},
			autoCells: {
				columns: 4,
				rows: 3,
				cellWidth: "auto",
				cellHeight: "auto",
				width: "",
				height: "",
			},
			largeGrid: {
				columns: 10,
				rows: 10,
				cellWidth: "3rem",
				cellHeight: "3rem",
				width: "",
				height: "",
			},
		};
		const patch = scenarios[key];
		if (!patch) return;
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		for (const [prop, value] of Object.entries(patch)) {
			playgroundModel.setProperty(`/${prop}`, value);
		}
		playgroundModel.setProperty("/selectedItemKey", "");
	}

	public onLayoutPresetChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		const key = selectedItem.getKey();
		const advancedtablarModel = this.getView()!.getModel("advancedtablar") as JSONModel;
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;

		const layoutsModel = this.getView()!.getModel("advancedtablarLayouts") as JSONModel;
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
			this.restoreContentItems();
		}
		// Resize preset turns the feature on and uses square cells so the
		// corner grip drags map cleanly to span deltas
		if (key === "resize") {
			playgroundModel.setProperty("/cellWidth", "6rem");
			playgroundModel.setProperty("/cellHeight", "6rem");
			playgroundModel.setProperty("/resizeEnabled", true);
		}
		// The multi-swap preset wants swapMode=Multi; other presets revert to
		// the default Single so switching away doesn't leave stale state.
		playgroundModel.setProperty("/swapMode", key === "multiSwap" ? "Multi" : "Single");
		// Copy the items: TwoWay item bindings would otherwise write drags,
		// resizes and toolbar edits back into the shared preset objects.
		advancedtablarModel.setProperty(
			"/items",
			layout.items.map((it) => ({ ...it })),
		);
		playgroundModel.setProperty("/selectedItemKey", "");
		// Re-apply the active no-drop mode against the fresh items so that
		// placeholders persist across layout switches (silent: don't log).
		this.applyNoDropMode(false);
		this.logEvent(`Layout changed to: ${key}`);
	}

	public onResetLayout(): void {
		const advancedtablarModel = this.getView()!.getModel("advancedtablar") as JSONModel;
		advancedtablarModel.loadData(
			sap.ui.require.toUrl("demo/util/app/model/advancedtablarData.json"),
		);

		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setData({ ...GridvisAdvancedTablar.PLAYGROUND_DEFAULTS }, true);

		// Clear any active dropFilter and strip stale placeholders.
		this.applyNoDropMode(false);
		// Mute-focus/hover is applied imperatively via CSS classes; the model
		// reset alone does not strip the class from the controls.
		this._syncMuteFocusHover();
		this.restoreContentItems();

		this.logEvent("Layout reset to defaults");
	}

	private restoreContentItems(): void {
		for (const [item, settings] of this.contentItemDefaults) {
			item.applySettings(settings);
		}
	}
}
