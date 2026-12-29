import type View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import type Rotation from "ui5/misc/util/spatial/cellgrid/Rotation";
export type TextFn = (key: string, args?: Array<string | number>) => string;
type Footprint = { columnSpan: number; rowSpan: number };
export const DEFAULT_PRESET = "default";
export const DEFAULT_SIZES = { cellWidth: "1fr", cellHeight: "5rem" };

/** Content and Resize use square tracks for rotation and corner grips respectively. */
export function layoutSizes(preset: string): typeof DEFAULT_SIZES {
	switch (preset) {
		case "content":
			return { cellWidth: "8rem", cellHeight: "8rem" };
		case "resize":
			return { cellWidth: "6rem", cellHeight: "6rem" };
		default:
			return DEFAULT_SIZES;
	}
}

export interface CellGridItemSpec {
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

interface GridLayout {
	columns: number;
	rows: number;
	items: CellGridItemSpec[];
}

/** Two-way item bindings need their own rows; the manifest model is shared across resets. */
export function copyLayout(layouts: JSONModel, key: string): GridLayout | undefined {
	const presets = layouts.getData() as Record<string, GridLayout>;
	if (!Object.hasOwn(presets, key)) return undefined;
	const layout = presets[key];
	return {
		...layout,
		items: layout.items.map((item) => ({ movable: true, displaceable: true, ...item })),
	};
}

/** On a cold start, apply the selection current when the manifest model finishes loading. */
export function installGridModel(
	view: View,
	name: string,
	layouts: JSONModel,
	applySelection: () => void,
): void {
	const initial = copyLayout(layouts, DEFAULT_PRESET);
	const model = new JSONModel(initial ?? { items: [] });
	view.setModel(model, name);
	if (!initial) {
		void layouts.dataLoaded().then(() => {
			if (!view.isDestroyed() && view.getModel(name) === model) applySelection();
		});
	}
}

const NO_DROP_CELLS = [
	{ column: 3, row: 3 },
	{ column: 4, row: 3 },
];
const NO_DROP_KEY_PREFIX = "__nodrop-";

/** Both playgrounds reserve the same demo cells for filtering or vetoing a drop. */
export function isNoDropCell(column: number | undefined, row: number | undefined): boolean {
	return NO_DROP_CELLS.some((cell) => cell.column === column && cell.row === row);
}

/** Replace old placeholders and pin only free cells within the current layout. */
export function noDropItems(
	items: CellGridItemSpec[],
	mode: string,
	columns: number,
	rows: number,
): { items: CellGridItemSpec[]; message: string } {
	const stripped = items.filter((item) => !item.key?.startsWith(NO_DROP_KEY_PREFIX));
	if (mode !== "placeholder") {
		return {
			items: stripped.length === items.length ? items : stripped,
			message:
				mode === "filter" ? "No-drop: dropFilter set (non-visual)" : "No-drop: cleared",
		};
	}

	const skipped: string[] = [];
	for (const { column, row } of NO_DROP_CELLS) {
		if (column > columns || row > rows) {
			skipped.push(`(${column},${row}) out of bounds`);
			continue;
		}
		if (
			stripped.some(
				(item) =>
					column >= item.column &&
					column < item.column + (item.columnSpan || 1) &&
					row >= item.row &&
					row < item.row + (item.rowSpan || 1),
			)
		) {
			skipped.push(`(${column},${row}) occupied`);
			continue;
		}
		stripped.push({
			key: `${NO_DROP_KEY_PREFIX}${column}-${row}`,
			column,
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
	const inserted = NO_DROP_CELLS.length - skipped.length;
	const skipNote = skipped.length ? `; skipped ${skipped.join(", ")}` : "";
	return {
		items: stripped,
		message: `No-drop: ${inserted} pinned placeholder(s) inserted (visual)${skipNote}`,
	};
}

export const PLAYGROUND_DEFAULTS = {
	columns: 4,
	rows: 3,
	...DEFAULT_SIZES,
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
	activePreset: DEFAULT_PRESET,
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
	eventLog: "",
};
/** What each "Try this" button sets; the layout preset it names then loads its items. */
type Preset = Pick<
	typeof PLAYGROUND_DEFAULTS,
	"activePreset" | "swapMode" | "resizeEnabled" | "noDropZoneMode"
> &
	Partial<typeof DEFAULT_SIZES>;
const TRY_IT: Record<string, Preset> = {
	swap: {
		activePreset: DEFAULT_PRESET,
		swapMode: "Single",
		resizeEnabled: false,
		noDropZoneMode: "",
		...DEFAULT_SIZES,
	},
	multiSwap: {
		activePreset: "multiSwap",
		swapMode: "Multi",
		resizeEnabled: false,
		noDropZoneMode: "",
		...DEFAULT_SIZES,
	},
	resize: {
		activePreset: "resize",
		swapMode: "Single",
		resizeEnabled: true,
		noDropZoneMode: "",
		cellWidth: "6rem",
		cellHeight: "6rem",
	},
	block: {
		activePreset: DEFAULT_PRESET,
		swapMode: "Single",
		resizeEnabled: false,
		noDropZoneMode: "placeholder",
		...DEFAULT_SIZES,
	},
	content: {
		activePreset: "content",
		swapMode: "Single",
		resizeEnabled: false,
		noDropZoneMode: "",
	},
};

/** The playground patch for a "Try this" button, or undefined for an unknown key. */
export function tryItPatch(key: string): Preset | undefined {
	return Object.hasOwn(TRY_IT, key) ? { ...TRY_IT[key] } : undefined;
}

/** The rotation after one more quarter turn and the spans that footprint occupies. */
export function nextRotation(
	rotation: number,
	columnSpan: number,
	rowSpan: number,
): Footprint & { rotation: Rotation } {
	const next = (rotation + 90) % 360;
	const swapped = next === 90 || next === 270;
	return {
		rotation: next as Rotation,
		columnSpan: swapped ? rowSpan : columnSpan,
		rowSpan: swapped ? columnSpan : rowSpan,
	};
}

/** "2x1", or "2x1 (shown as 1x2 after rotation)" when the effective footprint differs. */
export function spanLabel(text: TextFn, requested: Footprint, effective: Footprint): string {
	const asked = `${requested.columnSpan}x${requested.rowSpan}`;
	const shown = `${effective.columnSpan}x${effective.rowSpan}`;
	return asked === shown ? asked : text("cellGrid.spanRotated", [asked, shown]);
}

/** Rows of the shared Keyboard Shortcuts panel. */
export function shortcutRows(text: TextFn): Array<{ keys: string; description: string }> {
	const rows: Array<[string, string]> = [
		["<span><kbd>Arrow</kbd> keys</span>", "cellGrid.shortcutNavigate"],
		["<span><kbd>Space</kbd></span>", "cellGrid.shortcutPickUp"],
		["<span><kbd>R</kbd></span>", "cellGrid.shortcutRotate"],
		["<span><kbd>Shift</kbd>+<kbd>Space</kbd></span>", "cellGrid.shortcutResizeMode"],
		["<span><kbd>Arrow</kbd> keys (resize mode)</span>", "cellGrid.shortcutResizeKeys"],
		[
			"<span><kbd>Space</kbd> / <kbd>Escape</kbd> (resize mode)</span>",
			"cellGrid.shortcutResizeCommit",
		],
		["<span><kbd>Enter</kbd> / click</span>", "cellGrid.shortcutSelect"],
		["<span><kbd>Escape</kbd></span>", "cellGrid.shortcutCancelDrag"],
		["<span><kbd>Home</kbd> / <kbd>End</kbd></span>", "cellGrid.shortcutHomeEnd"],
	];
	return rows.map(([keys, key]) => ({ keys, description: text(key) }));
}
