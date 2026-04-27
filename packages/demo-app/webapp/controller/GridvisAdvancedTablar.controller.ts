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
	AdvancedTablarDragResult,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import type AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import BaseController from "./BaseController";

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

	public onInit(): void {
		const advancedtablarModel = new JSONModel();
		advancedtablarModel.loadData(
			sap.ui.require.toUrl("demo/util/app/model/advancedtablarData.json"),
		);
		this.getView()!.setModel(advancedtablarModel, "advancedtablar");

		const playgroundModel = new JSONModel({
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
			activePreset: "default",
			rotationAwareContent: false,
			title: "",
			subtitle: "",
			selectedItemKey: "",
			selectedItemColumn: 0,
			selectedItemRow: 0,
			selectedItemColumnSpan: 1,
			selectedItemRowSpan: 1,
			selectedItemLocked: false,
			eventLog: "",
		});
		this.getView()!.setModel(playgroundModel, "playground");

		const shortcutsModel = new JSONModel([
			{ keys: "<span><kbd>Arrow</kbd> keys</span>", description: "Navigate between cells" },
			{ keys: "<span><kbd>Space</kbd></span>", description: "Pick up / drop focused item" },
			{ keys: "<span><kbd>R</kbd></span>", description: "Rotate item while dragging" },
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
		} else {
			playgroundModel.setProperty("/selectedItemKey", "");
		}
	}

	public onSelectedItemSpanChange(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const key = playgroundModel.getProperty("/selectedItemKey") as string;
		if (!key) return;
		const newColSpan = playgroundModel.getProperty("/selectedItemColumnSpan") as number;
		const newRowSpan = playgroundModel.getProperty("/selectedItemRowSpan") as number;
		const advancedtablar =
			(this.byId("demoAdvancedTablar") as AdvancedTablar | undefined) ??
			(this.byId("demoAdvancedTablarCustom") as AdvancedTablar | undefined);
		const item = advancedtablar?.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		item.setColumnSpan(newColSpan);
		item.setRowSpan(newRowSpan);
	}

	public onSelectedItemLockedChange(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const key = playgroundModel.getProperty("/selectedItemKey") as string;
		if (!key) return;
		const newLocked = playgroundModel.getProperty("/selectedItemLocked") as boolean;
		const advancedtablar =
			(this.byId("demoAdvancedTablar") as AdvancedTablar | undefined) ??
			(this.byId("demoAdvancedTablarCustom") as AdvancedTablar | undefined);
		const item = advancedtablar?.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		item.setLocked(newLocked);
		this.logEvent(`Locked changed: ${key} -> ${newLocked}`);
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
		const mode = (playgroundModel.getProperty("/noDropZoneMode") as string) || "";

		(this.byId("demoAdvancedTablar") as AdvancedTablar)?.setDropFilter(null);
		(this.byId("demoAdvancedTablarCustom") as AdvancedTablar)?.setDropFilter(null);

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
			(this.byId("demoAdvancedTablar") as AdvancedTablar)?.setDropFilter(filter);
			(this.byId("demoAdvancedTablarCustom") as AdvancedTablar)?.setDropFilter(filter);
			if (verbose) this.logEvent("No-drop: dropFilter set (non-visual)");
			return;
		}

		if (mode === "placeholder") {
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
			return;
		}

		if (verbose) this.logEvent("No-drop: cleared");
	}

	public onNoDropInfoPress(): void {
		const popover = this.byId("noDropInfoPopover") as Popover;
		const button = this.byId("noDropInfoBtn") as Control;
		popover.openBy(button);
	}

	public onCoordInfoPress(): void {
		const popover = this.byId("coordInfoPopover") as Popover;
		const button = this.byId("coordInfoBtn") as Control;
		popover.openBy(button);
	}

	public onDestInfoPress(): void {
		const popover = this.byId("destInfoPopover") as Popover;
		const button = this.byId("destInfoBtn") as Control;
		popover.openBy(button);
	}

	public onItemAction(itemKey: string): void {
		MessageToast.show(`Action triggered from item ${itemKey}`);
		this.logEvent(`Item action: ${itemKey}`);
	}

	public onRotAwareInfoPress(): void {
		const popover = this.byId("rotAwareInfoPopover") as Popover;
		const button = this.byId("rotAwareInfoBtn") as Control;
		popover.openBy(button);
	}

	public onAutoInfoPress(): void {
		const popover = this.byId("autoInfoPopover") as Popover;
		const button = this.byId("autoInfoBtn") as Control;
		popover.openBy(button);
	}

	public onMuteFocusHoverChange(event: CheckBox$SelectEvent): void {
		const enabled = event.getParameter("selected") === true;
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

	public onMuteFocusHoverInfoPress(): void {
		const popover = this.byId("muteFocusHoverInfoPopover") as Popover;
		const button = this.byId("muteFocusHoverInfoBtn") as Control;
		popover.openBy(button);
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
			const draggedItem = event.getParameter("draggedItem");
			if (selectedKey && draggedItem?.getKey() === selectedKey) {
				playgroundModel.setProperty("/selectedItemColumn", draggedItem.getColumn());
				playgroundModel.setProperty("/selectedItemRow", draggedItem.getRow());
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
		playgroundModel.setProperty("/activePreset", key);

		const layouts: Record<string, { columns: number; rows: number; items: object[] }> = {
			default: {
				columns: 4,
				rows: 3,
				items: [
					{
						key: "item1",
						column: 1,
						row: 1,
						columnSpan: 2,
						rowSpan: 1,
						title: "Item 1",
						subtitle: "Large item",
						state: "",
					},
					{
						key: "item2",
						column: 3,
						row: 1,
						columnSpan: 1,
						rowSpan: 2,
						title: "Item 2",
						subtitle: "Tall item",
						state: "",
					},
					{
						key: "item3",
						column: 4,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "Item 3",
						subtitle: "",
						state: "",
					},
					{
						key: "item4",
						column: 1,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "Item 4",
						subtitle: "Small",
						state: "",
					},
					{
						key: "item5",
						column: 2,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "Item 5",
						subtitle: "",
						state: "",
					},
					{
						key: "item6",
						column: 1,
						row: 3,
						columnSpan: 2,
						rowSpan: 1,
						title: "Item 6",
						subtitle: "Bottom row",
						state: "",
					},
					{
						key: "item7",
						column: 4,
						row: 2,
						columnSpan: 1,
						rowSpan: 2,
						title: "Item 7",
						subtitle: "Corner item",
						state: "",
					},
				],
			},
			states: {
				columns: 4,
				rows: 3,
				items: [
					{
						key: "state-success",
						column: 1,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "Success",
						subtitle: "library default",
						state: "success",
					},
					{
						key: "state-error",
						column: 2,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "Error",
						subtitle: "library default",
						state: "error",
					},
					{
						key: "state-warning",
						column: 3,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "Warning",
						subtitle: "library default",
						state: "warning",
					},
					{
						key: "state-information",
						column: 4,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "Information",
						subtitle: "library default",
						state: "information",
					},
					{
						key: "state-none",
						column: 1,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "None",
						subtitle: "base styling",
						state: "",
					},
					{
						key: "state-occupied",
						column: 2,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "Occupied",
						subtitle: "custom state",
						state: "occupied",
					},
					{
						key: "state-active",
						column: 3,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "Active",
						subtitle: "custom state",
						state: "active",
					},
					{
						key: "state-blocked",
						column: 4,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "Blocked",
						subtitle: "custom state",
						state: "blocked",
					},
				],
			},
			sparse: {
				columns: 5,
				rows: 4,
				items: [
					{
						key: "hu1",
						column: 1,
						row: 1,
						columnSpan: 2,
						rowSpan: 1,
						title: "HU-001",
						subtitle: "Rotatable",
						state: "occupied",
					},
					{
						key: "hu2",
						column: 4,
						row: 1,
						columnSpan: 1,
						rowSpan: 2,
						title: "HU-002",
						subtitle: "Tall",
						state: "active",
					},
					{
						key: "hu3",
						column: 2,
						row: 2,
						columnSpan: 2,
						rowSpan: 1,
						title: "HU-003",
						subtitle: "Rotatable",
						state: "",
					},
					{
						key: "hu4",
						column: 3,
						row: 3,
						columnSpan: 2,
						rowSpan: 1,
						title: "HU-004",
						subtitle: "Wide",
						state: "warning",
					},
				],
			},
			full: {
				columns: 3,
				rows: 3,
				items: [
					{
						key: "a",
						column: 1,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "A",
						subtitle: "",
						state: "occupied",
					},
					{
						key: "b",
						column: 2,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "B",
						subtitle: "",
						state: "active",
					},
					{
						key: "c",
						column: 3,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "C",
						subtitle: "",
						state: "",
					},
					{
						key: "d",
						column: 1,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "D",
						subtitle: "",
						state: "warning",
					},
					{
						key: "e",
						column: 2,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "E",
						subtitle: "",
						state: "",
					},
					{
						key: "f",
						column: 3,
						row: 2,
						columnSpan: 1,
						rowSpan: 1,
						title: "F",
						subtitle: "",
						state: "blocked",
					},
					{
						key: "g",
						column: 1,
						row: 3,
						columnSpan: 1,
						rowSpan: 1,
						title: "G",
						subtitle: "",
						state: "",
					},
					{
						key: "h",
						column: 2,
						row: 3,
						columnSpan: 1,
						rowSpan: 1,
						title: "H",
						subtitle: "",
						state: "occupied",
					},
					{
						key: "i",
						column: 3,
						row: 3,
						columnSpan: 1,
						rowSpan: 1,
						title: "I",
						subtitle: "",
						state: "active",
					},
				],
			},
			spanning: {
				columns: 6,
				rows: 4,
				items: [
					{
						key: "s1",
						column: 1,
						row: 1,
						columnSpan: 3,
						rowSpan: 2,
						title: "Large HU",
						subtitle: "3x2 item",
						state: "occupied",
					},
					{
						key: "s2",
						column: 5,
						row: 1,
						columnSpan: 2,
						rowSpan: 1,
						title: "Wide",
						subtitle: "2x1",
						state: "active",
					},
					{
						key: "s3",
						column: 1,
						row: 3,
						columnSpan: 1,
						rowSpan: 2,
						title: "Tall",
						subtitle: "1x2",
						state: "warning",
					},
					{
						key: "s4",
						column: 3,
						row: 3,
						columnSpan: 2,
						rowSpan: 1,
						title: "Medium",
						subtitle: "2x1",
						state: "",
					},
				],
			},
			content: {
				columns: 4,
				rows: 2,
				items: [],
			},
			multiSwap: {
				columns: 5,
				rows: 3,
				items: [
					{
						key: "drag-me",
						column: 1,
						row: 1,
						columnSpan: 2,
						rowSpan: 1,
						title: "Drag me",
						subtitle: "2x1 → try col 3..5",
						state: "occupied",
					},
					{
						key: "ms-a",
						column: 3,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "A",
						subtitle: "displaced",
						state: "",
					},
					{
						key: "ms-b",
						column: 4,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "B",
						subtitle: "displaced",
						state: "",
					},
					{
						key: "ms-c",
						column: 5,
						row: 1,
						columnSpan: 1,
						rowSpan: 1,
						title: "C",
						subtitle: "also displaced",
						state: "",
					},
					{
						key: "ms-anchor",
						column: 3,
						row: 3,
						columnSpan: 3,
						rowSpan: 1,
						title: "Anchor",
						subtitle: "doesn't move",
						state: "active",
					},
				],
			},
		};

		const layout = layouts[key];
		if (!layout) return;

		playgroundModel.setProperty("/columns", layout.columns);
		playgroundModel.setProperty("/rows", layout.rows);
		// Content preset uses square cells so 90/270 rotation looks correct
		if (key === "content") {
			playgroundModel.setProperty("/cellWidth", "8rem");
			playgroundModel.setProperty("/cellHeight", "8rem");
		}
		// The multi-swap preset wants swapMode=Multi; other presets revert to
		// the default Single so switching away doesn't leave stale state.
		playgroundModel.setProperty("/swapMode", key === "multiSwap" ? "Multi" : "Single");
		advancedtablarModel.setProperty("/items", layout.items);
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
		playgroundModel.setData(
			{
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
				showSwapDestination: true,
				placementMode: "NearestFit",
				cornerShape: "Rounded",
				design: "Grey",
				noDropZoneMode: "",
				activePreset: "default",
				rotationAwareContent: false,
				title: "",
				subtitle: "",
				selectedItemKey: "",
				selectedItemColumn: 0,
				selectedItemRow: 0,
				selectedItemColumnSpan: 1,
				selectedItemRowSpan: 1,
				selectedItemLocked: false,
			},
			true,
		);

		// Clear any active dropFilter and strip stale placeholders.
		this.applyNoDropMode(false);

		this.logEvent("Layout reset to defaults");
	}

	public onNavBack(): void {
		this.getOwnerComponent().getRouter().navTo("overview");
	}
}
