import type { Select$ChangeEvent } from "sap/m/Select";
import type Popover from "sap/m/Popover";
import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import type {
	default as BasicCellGrid,
	BasicCellGrid$PressEvent,
	BasicCellGrid$DropRequestedEvent,
	BasicCellGrid$DropEvent,
	BasicCellGridDragResult,
} from "ui5/misc/util/gridvis/basiccellgrid/BasicCellGrid";
import type {
	default as BasicCellGridItem,
	$BasicCellGridItemSettings,
} from "ui5/misc/util/gridvis/basiccellgrid/BasicCellGridItem";
import BaseController from "./BaseController";

type NoDropZoneMode = "" | "filter" | "placeholder";

interface BasicCellGridItemSpec {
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
export default class GridvisBasicCellGrid extends BaseController {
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
		dragDropEnabled: true,
		dropSwapEnabled: true,
		showDebugGrid: false,
		noDropZoneMode: "",
		cornerShape: "Rounded",
		accent: "Grey",
		title: "",
		subtitle: "",
		scenario: "",
		activePreset: "default",
		selectedItemKey: "",
		selectedItemColumn: 0,
		selectedItemRow: 0,
		selectedItemColumnSpan: 1,
		selectedItemRowSpan: 1,
		selectedItemMovable: true,
		selectedItemDisplaceable: true,
		eventLog: "",
	};
	// XML-declared state of the Content preset's hardcoded items. They have no
	// model data to reload, so Reset and re-picking Content re-apply this
	// snapshot to undo toolbar and drag-and-drop edits.
	private readonly contentItemDefaults = new Map<BasicCellGridItem, $BasicCellGridItemSettings>();

	public onInit(): void {
		const basicCellGridModel = new JSONModel(
			sap.ui.require.toUrl("demo/util/app/model/basicCellGridData.json"),
		);
		this.getView()!.setModel(basicCellGridModel, "basiccellgrid");

		const playgroundModel = new JSONModel({ ...GridvisBasicCellGrid.PLAYGROUND_DEFAULTS });
		this.getView()!.setModel(playgroundModel, "playground");

		for (const item of (this.byId("demoBasicCellGridCustom") as BasicCellGrid).getItems()) {
			this.contentItemDefaults.set(item, {
				column: item.getColumn(),
				row: item.getRow(),
				columnSpan: item.getColumnSpan(),
				rowSpan: item.getRowSpan(),
				movable: item.getMovable(),
				displaceable: item.getDisplaceable(),
			});
		}

		const shortcutsModel = new JSONModel([
			{ keys: "<span><kbd>Arrow</kbd> keys</span>", description: "Navigate between cells" },
			{ keys: "<span><kbd>Space</kbd></span>", description: "Pick up / drop focused item" },
			{ keys: "<span><kbd>Enter</kbd></span>", description: "Activate focused item (press)" },
			{ keys: "<span><kbd>Escape</kbd></span>", description: "Cancel drag" },
			{
				keys: "<span><kbd>Home</kbd> / <kbd>End</kbd></span>",
				description: "Jump to first / last cell",
			},
		]);
		this.getView()!.setModel(shortcutsModel, "shortcuts");
	}

	public onCellPress(event: BasicCellGrid$PressEvent): void {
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
			playgroundModel.setProperty("/selectedItemMovable", item.getMovable());
			playgroundModel.setProperty("/selectedItemDisplaceable", item.getDisplaceable());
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
		const basicCellGrid = this.byId(
			playgroundModel.getProperty("/activePreset") === "content"
				? "demoBasicCellGridCustom"
				: "demoBasicCellGrid",
		) as BasicCellGrid;
		const item = basicCellGrid.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		item.setColumnSpan(newColSpan);
		item.setRowSpan(newRowSpan);
	}

	public onSelectedItemMovableChange(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const key = playgroundModel.getProperty("/selectedItemKey") as string;
		if (!key) return;
		const newMovable = playgroundModel.getProperty("/selectedItemMovable") as boolean;
		const basicCellGrid = this.byId(
			playgroundModel.getProperty("/activePreset") === "content"
				? "demoBasicCellGridCustom"
				: "demoBasicCellGrid",
		) as BasicCellGrid;
		const item = basicCellGrid.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		item.setMovable(newMovable);
		this.logEvent(`Movable changed: ${key} -> ${newMovable}`);
	}

	public onSelectedItemDisplaceableChange(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const key = playgroundModel.getProperty("/selectedItemKey") as string;
		if (!key) return;
		const newDisplaceable = playgroundModel.getProperty("/selectedItemDisplaceable") as boolean;
		const basicCellGrid = this.byId(
			playgroundModel.getProperty("/activePreset") === "content"
				? "demoBasicCellGridCustom"
				: "demoBasicCellGrid",
		) as BasicCellGrid;
		const item = basicCellGrid.getItems().find((it) => it.getKey() === key);
		if (!item) return;
		item.setDisplaceable(newDisplaceable);
		this.logEvent(`Displaceable changed: ${key} -> ${newDisplaceable}`);
	}

	public onDeselectItem(): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setProperty("/selectedItemKey", "");
	}

	public onDropRequested(event: BasicCellGrid$DropRequestedEvent): void {
		const action = event.getParameter("action");
		const col = event.getParameter("targetColumn");
		const row = event.getParameter("targetRow");
		this.logEvent(`DropRequested: action=${action} at (${col}, ${row})`);
	}

	public onNoDropZonesChange(): void {
		this.applyNoDropMode(true);
	}

	/**
	 * Reads `/noDropZoneMode` from the playground model and reconfigures the
	 * BasicCellGrid and items model to match. Modes:
	 * - `""`            → off: clear dropFilter, strip placeholder items.
	 * - `"filter"`      → set a dropFilter that vetoes NO_DROP_CELLS.
	 * - `"placeholder"` → insert a pinned BasicCellGridItem at each free cell.
	 *
	 * Always strips prior placeholders first so re-entry from layout switches
	 * does not duplicate them. `verbose` controls whether the change is logged.
	 */
	private applyNoDropMode(verbose: boolean): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const basicCellGridModel = this.getView()!.getModel("basiccellgrid") as JSONModel;
		const mode = (playgroundModel.getProperty("/noDropZoneMode") as NoDropZoneMode) || "";

		(this.byId("demoBasicCellGrid") as BasicCellGrid).setDropFilter(null);

		const items =
			(basicCellGridModel.getProperty("/items") as BasicCellGridItemSpec[] | undefined) ?? [];
		const stripped = items.filter(
			(it) => !it.key?.startsWith(GridvisBasicCellGrid.NO_DROP_KEY_PREFIX),
		);
		if (stripped.length !== items.length) {
			basicCellGridModel.setProperty("/items", stripped);
		}

		if (mode === "filter") {
			const filter = (_draggedItem: BasicCellGridItem, col: number, row: number) =>
				!GridvisBasicCellGrid.NO_DROP_CELLS.some((c) => c.col === col && c.row === row);
			(this.byId("demoBasicCellGrid") as BasicCellGrid).setDropFilter(filter);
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
	private insertNoDropPlaceholders(stripped: BasicCellGridItemSpec[], verbose: boolean): void {
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		const basicCellGridModel = this.getView()!.getModel("basiccellgrid") as JSONModel;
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
		const inserted: BasicCellGridItemSpec[] = [];
		const skipped: string[] = [];
		for (const { col, row } of GridvisBasicCellGrid.NO_DROP_CELLS) {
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
				displaceable: false,
			});
		}
		basicCellGridModel.setProperty("/items", [...stripped, ...inserted]);
		if (verbose) {
			const skipNote = skipped.length ? `; skipped ${skipped.join(", ")}` : "";
			this.logEvent(
				`No-drop: ${inserted.length} pinned placeholder(s) inserted (visual)${skipNote}`,
			);
		}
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

	public onCellDrop(event: BasicCellGrid$DropEvent): void {
		const result = event.getParameter("result") as BasicCellGridDragResult | undefined;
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
			const selected = (event.getSource() as BasicCellGrid)
				.getItems()
				.find((it) => it.getKey() === selectedKey);
			if (selectedKey && selected) {
				playgroundModel.setProperty("/selectedItemColumn", selected.getColumn());
				playgroundModel.setProperty("/selectedItemRow", selected.getRow());
			}
		}
	}

	public onAccentChange(event: Select$ChangeEvent): void {
		const selectedItem = event.getParameter("selectedItem");
		if (!selectedItem) return;
		this.logEvent(`Accent changed to: ${selectedItem.getKey()}`);
	}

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
		const basicCellGridModel = this.getView()!.getModel("basiccellgrid") as JSONModel;
		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;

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
						subtitle: "",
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
						subtitle: "",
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
			// The "content" preset renders a separate BasicCellGrid in the view
			// (demoBasicCellGridCustom) whose items are hardcoded with custom
			// control children (Button, ProgressIndicator, ...). Here we only
			// set grid dimensions and clear the model-driven items list.
			content: {
				columns: 4,
				rows: 2,
				items: [],
			},
		};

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
			this.restoreContentItems();
		}
		basicCellGridModel.setProperty("/items", layout.items);
		playgroundModel.setProperty("/selectedItemKey", "");
		// Re-apply the active no-drop mode against the fresh items so that
		// placeholders persist across layout switches (silent: don't log).
		this.applyNoDropMode(false);
		this.logEvent(`Layout changed to: ${key}`);
	}

	public onItemAction(key: string): void {
		this.logEvent(`Item action: ${key}`);
	}

	public onResetLayout(): void {
		const basicCellGridModel = this.getView()!.getModel("basiccellgrid") as JSONModel;
		basicCellGridModel.loadData(
			sap.ui.require.toUrl("demo/util/app/model/basicCellGridData.json"),
		);

		const playgroundModel = this.getView()!.getModel("playground") as JSONModel;
		playgroundModel.setData({ ...GridvisBasicCellGrid.PLAYGROUND_DEFAULTS }, true);

		// Clear any active dropFilter and strip stale placeholders.
		this.applyNoDropMode(false);
		this.restoreContentItems();

		this.logEvent("Layout reset to defaults");
	}

	private restoreContentItems(): void {
		for (const [item, settings] of this.contentItemDefaults) {
			item.applySettings(settings);
		}
	}
}
