import type Rotation from "ui5/misc/util/spatial/cellgrid/Rotation";
export type TextFn = (key: string, args?: Array<string | number>) => string;
type Footprint = { columnSpan: number; rowSpan: number };
export const DEFAULT_SIZES = { cellWidth: "1fr", cellHeight: "5rem" };

export const PLAYGROUND_DEFAULTS = {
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
		activePreset: "default",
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
		activePreset: "default",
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
	const patch = TRY_IT[key];
	return patch && { ...patch };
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
