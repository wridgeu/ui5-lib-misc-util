import Lib from "sap/ui/core/Lib";
import DataType from "sap/ui/base/DataType";
import "sap/ui/core/library"; // library dependency
import "sap/m/library"; // library dependency
import type ErrorCorrectionLevel from "./barcode/BarcodeErrorCorrectionLevel";
import type Symbology from "./barcode/BarcodeSymbology";
import type BarcodeEmptyBehaviorType from "./barcode/BarcodeEmptyBehavior";
import type BarcodeRotationType from "./barcode/BarcodeRotation";
import type BarcodeErrorCodeType from "./barcode/BarcodeErrorCode";
import type StartCornerType from "./spatial/compartmentgrid/StartCorner";
import type RotationType from "./spatial/cellgrid/Rotation";
import type PlacementModeType from "./spatial/cellgrid/PlacementMode";
import type SwapModeType from "./spatial/cellgrid/SwapMode";
import type FillDirectionType from "./spatial/dynamicgrid/FillDirection";
import type FillScopeType from "./spatial/dynamicgrid/FillScope";
import type AccentType from "./spatial/Accent";
import type CornerShapeType from "./spatial/CornerShape";
import type DropActionType from "./spatial/DropAction";
import type DebounceModeType from "./scanner/DebounceMode";
import type StackOrientationType from "./spatial/stack/StackOrientation";
import type StackCarrierType from "./spatial/stack/StackCarrier";
import type StackLabelModeType from "./spatial/stack/StackLabelMode";
import type StackLimitModeType from "./spatial/stack/StackLimitMode";
import type StackShapeType from "./spatial/stack/StackShape";
import type ConfirmModeType from "./actions/ConfirmMode";
import type ConfirmActionTypeUnion from "./actions/ConfirmActionType";
import type ConfirmHoldVariantType from "./actions/ConfirmHoldVariant";
import type ConfirmMethodType from "./actions/ConfirmMethod";

type LiteralPreset<T> = T extends string ? (string extends T ? never : T) : never;

/**
 * Runtime enum values for `ui5.misc.util.spatial.compartmentgrid.StartCorner`.
 *
 * @since 0.1.0
 */
export const StartCorner = {
	/** Start at the top of the first column in the current text direction. */
	TopLeft: "TopLeft",
	/** Mirror columns while keeping row order. */
	TopRight: "TopRight",
	/** Mirror rows while keeping column order. */
	BottomLeft: "BottomLeft",
	/** Mirror both rows and columns. */
	BottomRight: "BottomRight",
} as const satisfies { [K in StartCornerType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.cellgrid.Rotation`.
 *
 * @since 0.1.0
 */
export const Rotation = {
	/** Keep the original footprint and orientation. */
	None: 0,
	/** Turn 90 degrees, exchanging the row and column spans. */
	Quarter: 90,
	/** Turn 180 degrees, keeping the original footprint. */
	Half: 180,
	/** Turn 270 degrees, exchanging the row and column spans. */
	ThreeQuarter: 270,
} as const satisfies { [K in keyof typeof RotationType]: (typeof RotationType)[K] };

/**
 * Runtime enum values for `ui5.misc.util.spatial.cellgrid.PlacementMode`.
 *
 * @since 0.1.0
 */
export const PlacementMode = {
	/** Require an exact fit at the proposed position. */
	Strict: "Strict",
	/** Search by Manhattan distance for an available position when the target is blocked. */
	NearestFit: "NearestFit",
} as const satisfies { [K in PlacementModeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.cellgrid.SwapMode`.
 *
 * @since 0.1.0
 */
export const SwapMode = {
	/** Block drops onto occupied cells. */
	None: "None",
	/** Allow a swap with one occupant. */
	Single: "Single",
	/** Allow a swap only if every displaced item can be placed. */
	Multi: "Multi",
} as const satisfies { [K in SwapModeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.dynamicgrid.FillDirection`.
 *
 * @since 0.1.0
 */
export const FillDirection = {
	/** Share the missing cell's width across its row. */
	Row: "Row",
	/** Share the missing cell's height along its column. */
	Column: "Column",
	/** Leave the missing cell's space empty. */
	None: "None",
} as const satisfies { [K in FillDirectionType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.dynamicgrid.FillScope`.
 *
 * @since 0.1.0
 */
export const FillScope = {
	/** Distribute the gap across eligible cells in the row. */
	All: "All",
	/** Give the gap to adjacent cells. A row-spanning cell forces row-wide distribution. */
	Neighbors: "Neighbors",
} as const satisfies { [K in FillScopeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.Accent`.
 *
 * @since 0.1.0
 */
export const Accent = {
	/** Use the fixed grey surface across themes. */
	Grey: "Grey",
	/** Use the fixed blue surface across themes. */
	Blue: "Blue",
	/** Use the fixed red surface across themes. */
	Red: "Red",
	/** Use the active theme's group background and border colors. */
	White: "White",
	/** Keep the grid transparent and borderless. */
	None: "None",
} as const satisfies { [K in AccentType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.CornerShape`.
 *
 * @since 0.1.0
 */
export const CornerShape = {
	/** Follow the theme's corner radius for the container and its cells. */
	Rounded: "Rounded",
	/** Use square corners regardless of the active theme. */
	Sharp: "Sharp",
} as const satisfies { [K in CornerShapeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.DropAction`.
 *
 * @since 0.1.0
 */
export const DropAction = {
	/** Place the item in free space in its current grid. */
	Move: "Move",
	/** Relocate occupants to make room for the dragged item. */
	Swap: "Swap",
	/** Place the item inside a container's inner grid. */
	Nest: "Nest",
	/** Move the item out of a container into the root grid. */
	Unnest: "Unnest",
	/** The target cannot accept the item or a drop filter vetoed the move. */
	Blocked: "Blocked",
} as const satisfies { [K in DropActionType]: K };

/**
 * Runtime enum values for `ui5.misc.util.scanner.DebounceMode`.
 *
 * @since 0.1.0
 */
export const DebounceMode = {
	/** Submit the last value after a pause of `debounceMs`. */
	Trailing: "Trailing",
	/** Submit the first value immediately and ignore Enter for `debounceMs`. */
	Leading: "Leading",
	/** Allow distinct scans immediately. Suppress repeats of the last raw or parsed value. */
	Dedupe: "Dedupe",
} as const satisfies { [K in DebounceModeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.stack.StackOrientation`.
 *
 * @since 0.1.0
 */
export const StackOrientation = {
	/** Look toward the front edge at `y = baseWidth`. */
	Front: "Front",
	/** Look toward the right edge at `x = baseLength`. */
	Right: "Right",
	/** Look toward the back edge at `y = 0`. */
	Back: "Back",
	/** Look toward the left edge at `x = 0`. */
	Left: "Left",
} as const satisfies { [K in StackOrientationType]: K };

/**
 * Built-in carrier constants for `ui5.misc.util.spatial.stack.StackCarrier`.
 *
 * @since 0.1.0
 */
export const StackCarrier = {
	/** Draw a pallet with deck boards and supports. */
	Pallet: "Pallet",
	/** Use a solid slab under the load. */
	Platform: "Platform",
	/** Show the footprint outline without a carrier underneath. */
	None: "None",
} as const satisfies { [K in LiteralPreset<StackCarrierType>]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.stack.StackLabelMode`.
 *
 * @since 0.1.0
 */
export const StackLabelMode = {
	/** Show labels where there is room on an uncovered face. */
	Auto: "Auto",
	/** Show labels even on small or covered faces. */
	Always: "Always",
	/** Hide visual labels while keeping tooltips and accessible names. */
	Never: "Never",
} as const satisfies { [K in StackLabelModeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.spatial.stack.StackLimitMode`.
 *
 * @since 0.1.0
 */
export const StackLimitMode = {
	/** Measure cargo height from the deck or weight without the carrier. */
	Load: "Load",
	/** Measure height from the floor or weight including the carrier. */
	Total: "Total",
} as const satisfies { [K in StackLimitModeType]: K };

/**
 * Built-in shape preset constants for `ui5.misc.util.spatial.stack.StackShape`.
 *
 * @since 0.1.0
 */
export const StackShape = {
	/** Closed rectangular carton or case. */
	Box: "Box",
	/** Open container with an inner rim, such as a tote. */
	OpenCrate: "OpenCrate",
	/** Curved faces for drums or rolls. */
	Cylinder: "Cylinder",
	/** Thin separator between layers. */
	Sheet: "Sheet",
} as const satisfies { [K in LiteralPreset<StackShapeType>]: K };

/**
 * Built-in symbology preset constants for `ui5.misc.util.barcode.BarcodeSymbology`.
 *
 * @since 0.1.0
 */
export const BarcodeSymbology = {
	/** QR Code for plain text or URLs. */
	QR: "QR",
	/** QR Code with GS1 application identifiers. */
	GS1_QR: "GS1_QR",
	/** Data Matrix for general data. */
	DataMatrix: "DataMatrix",
	/** Data Matrix with GS1 application identifiers. */
	GS1_DataMatrix: "GS1_DataMatrix",
	/** GS1 application identifiers in Code 128. */
	GS1_128: "GS1_128",
	/** Serial Shipping Container Code for a logistics unit. */
	SSCC18: "SSCC18",
	/** General-purpose linear barcode. */
	Code128: "Code128",
	/** Linear code for uppercase letters, digits and a limited punctuation set. */
	Code39: "Code39",
	/** Retail barcode for a GTIN-13. */
	EAN13: "EAN13",
	/** Compact retail barcode for a GTIN-8. */
	EAN8: "EAN8",
	/** UPC-A retail barcode for a GTIN-12. */
	UPCA: "UPCA",
	/** Interleaved 2 of 5 for a GTIN-14. */
	ITF14: "ITF14",
	/** Stacked linear barcode. */
	PDF417: "PDF417",
	/** Aztec Code with a central finder pattern. */
	Aztec: "Aztec",
} as const satisfies { [K in LiteralPreset<Symbology>]: K };

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeEmptyBehavior`.
 *
 * @since 0.1.0
 */
export const BarcodeEmptyBehavior = {
	/** Keep the empty frame visible while waiting for a value. */
	Placeholder: "Placeholder",
	/** Remove the empty barcode from the layout until a value arrives. */
	Collapse: "Collapse",
} as const satisfies { [K in BarcodeEmptyBehaviorType]: K };

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeRotation`.
 *
 * @since 0.1.0
 */
export const BarcodeRotation = {
	/** Use the encoder's original orientation. */
	None: 0,
	/** Turn the barcode 90 degrees clockwise. */
	Quarter: 90,
	/** Turn the barcode upside down. */
	Half: 180,
	/** Turn the barcode 90 degrees counterclockwise. */
	ThreeQuarter: 270,
} as const satisfies {
	[K in keyof typeof Rotation]: (typeof Rotation)[K] & BarcodeRotationType;
};
// Ensure every angle in BarcodeRotationType is present as a runtime constant.
type _MissingBarcodeRotation = Exclude<
	BarcodeRotationType,
	(typeof BarcodeRotation)[keyof typeof BarcodeRotation]
>;
const _allBarcodeRotationsCovered: _MissingBarcodeRotation extends never ? true : never = true;
void _allBarcodeRotationsCovered;

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeErrorCode`.
 *
 * @since 0.1.0
 */
export const BarcodeErrorCode = {
	/** The generator received an empty or whitespace-only payload. */
	EMPTY_VALUE: "EMPTY_VALUE",
	/** No available encoder accepted the requested format. */
	UNSUPPORTED_SYMBOLOGY: "UNSUPPORTED_SYMBOLOGY",
	/** The encoder failed or returned unusable output. */
	ENCODING_FAILED: "ENCODING_FAILED",
	/** Loading the encoder runtime failed. */
	ENCODER_LOAD_FAILED: "ENCODER_LOAD_FAILED",
	/** The generator was destroyed before the operation could finish. */
	GENERATOR_DESTROYED: "GENERATOR_DESTROYED",
} as const satisfies { [K in BarcodeErrorCodeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeErrorCorrectionLevel`.
 *
 * @since 0.1.0
 */
export const BarcodeErrorCorrectionLevel = {
	/** Low QR error correction, leaving the most room for payload. */
	L: "L",
	/** Medium QR error correction. */
	M: "M",
	/** Quartile QR error correction. */
	Q: "Q",
	/** Highest QR error correction, leaving less room for payload. */
	H: "H",
} as const satisfies { [K in Exclude<ErrorCorrectionLevel, "">]: K };

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmMode`.
 *
 * @since 0.1.0
 */
export const ConfirmMode = {
	/** Confirm by dragging the thumb across the track. */
	Slide: "Slide",
	/** Confirm by pressing for `holdDurationMs`. */
	Hold: "Hold",
} as const satisfies { [K in ConfirmModeType]: K };

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmActionType`.
 *
 * @since 0.1.0
 */
export const ConfirmActionType = {
	/** Neutral confirmation for a secondary action. */
	Default: "Default",
	/** Highlight the primary confirmation action. */
	Emphasized: "Emphasized",
	/** Positive confirmation, such as approving a request. */
	Accept: "Accept",
	/** Negative or destructive confirmation, such as cancelling a task. */
	Reject: "Reject",
	/** Call attention to a decision that needs caution, such as confirming zero stock. */
	Attention: "Attention",
} as const satisfies { [K in ConfirmActionTypeUnion]: K };

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmHoldVariant`.
 *
 * @since 0.1.0
 */
export const ConfirmHoldVariant = {
	/** Fill a horizontal bar as the hold progresses. */
	Bar: "Bar",
	/** Fill a circle outward from its center. */
	CircleFill: "CircleFill",
	/** Trace the circular outline clockwise. */
	CircleRing: "CircleRing",
} as const satisfies { [K in ConfirmHoldVariantType]: K };

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmMethod`.
 *
 * @since 0.1.0
 */
export const ConfirmMethod = {
	/** The drag reached the confirmation threshold. */
	Slide: "slide",
	/** The press lasted for the required duration. */
	Hold: "hold",
	/** The user completed the two-step keyboard interaction. */
	Keyboard: "keyboard",
	/** The user confirmed with a second tap. */
	Tap: "tap",
} as const satisfies { [K in Capitalize<ConfirmMethodType>]: Lowercase<K> };

/**
 * Global namespace shape returned by `ui5/misc/util/library` (`Lib.init`).
 *
 * @namespace ui5.misc.util
 * @since 0.1.0
 */
export interface LibraryNamespace {
	/** Corner that receives logical cell (1, 1) in a compartment grid. */
	StartCorner: typeof StartCorner;
	/** Rotation of a CellGrid or item in degrees. Nested grids keep their orientation. */
	Rotation: typeof Rotation;
	/** How CellGrid handles conflicting positions during a swap or rotation. */
	PlacementMode: typeof PlacementMode;
	/** How many occupants a CellGrid drop may displace. */
	SwapMode: typeof SwapMode;
	/** Axis along which a dynamic grid redistributes space from missing cells. */
	FillDirection: typeof FillDirection;
	/** Which cells share a gap when `fillDirection` is `Row`. */
	FillScope: typeof FillScope;
	/** Surface color of a cell grid. */
	Accent: typeof Accent;
	/** Corner treatment for grid and stack containers. */
	CornerShape: typeof CornerShape;
	/** Outcome reported by the grid's drop events, including blocked drops. */
	DropAction: typeof DropAction;
	/** How ScannerInput treats repeated Enter presses within `debounceMs`. */
	DebounceMode: typeof DebounceMode;
	/** Side of the carrier facing the viewer. */
	StackOrientation: typeof StackOrientation;
	/** Built-in load carriers for stack views. Custom carriers use their registered names. */
	StackCarrier: typeof StackCarrier;
	/** When stack views draw item labels. */
	StackLabelMode: typeof StackLabelMode;
	/** Whether height and weight limits include the carrier. */
	StackLimitMode: typeof StackLimitMode;
	/** Built-in StackItem shapes. Custom shapes use their registered names. */
	StackShape: typeof StackShape;
	/** Barcode formats supported by the built-in encoder. */
	BarcodeSymbology: typeof BarcodeSymbology;
	/** How Barcode displays an empty or whitespace-only value. */
	BarcodeEmptyBehavior: typeof BarcodeEmptyBehavior;
	/** Clockwise rotation of the barcode in degrees. */
	BarcodeRotation: typeof BarcodeRotation;
	/** Machine-readable failure codes for the barcode control and generator. */
	BarcodeErrorCode: typeof BarcodeErrorCode;
	/** Redundancy levels for barcode formats that support error correction. */
	BarcodeErrorCorrectionLevel: typeof BarcodeErrorCorrectionLevel;
	/** Gesture required to activate a ConfirmAction. */
	ConfirmMode: typeof ConfirmMode;
	/** Visual emphasis and semantic color of a ConfirmAction. */
	ConfirmActionType: typeof ConfirmActionType;
	/** How ConfirmAction displays progress during a hold gesture. */
	ConfirmHoldVariant: typeof ConfirmHoldVariant;
	/** Input method reported by the `confirm` event. */
	ConfirmMethod: typeof ConfirmMethod;
}

const namespace = Lib.init({
	apiVersion: 2,
	name: "ui5.misc.util",
	version: "${version}",
	dependencies: ["sap.ui.core", "sap.m"],
	types: [
		"ui5.misc.util.spatial.CSSGridTrack",
		"ui5.misc.util.spatial.cellgrid.Rotation",
		"ui5.misc.util.spatial.cellgrid.PlacementMode",
		"ui5.misc.util.spatial.cellgrid.SwapMode",
		"ui5.misc.util.spatial.dynamicgrid.FillDirection",
		"ui5.misc.util.spatial.dynamicgrid.FillScope",
		"ui5.misc.util.spatial.compartmentgrid.StartCorner",
		"ui5.misc.util.spatial.Accent",
		"ui5.misc.util.spatial.CornerShape",
		"ui5.misc.util.spatial.DropAction",
		"ui5.misc.util.scanner.DebounceMode",
		"ui5.misc.util.spatial.stack.StackOrientation",
		"ui5.misc.util.spatial.stack.StackCarrier",
		"ui5.misc.util.spatial.stack.StackLabelMode",
		"ui5.misc.util.spatial.stack.StackLimitMode",
		"ui5.misc.util.spatial.stack.StackShape",
		"ui5.misc.util.barcode.BarcodeSymbology",
		"ui5.misc.util.barcode.BarcodeEmptyBehavior",
		"ui5.misc.util.barcode.BarcodeRotation",
		"ui5.misc.util.barcode.BarcodeErrorCode",
		"ui5.misc.util.barcode.BarcodeErrorCorrectionLevel",
		"ui5.misc.util.actions.ConfirmMode",
		"ui5.misc.util.actions.ConfirmActionType",
		"ui5.misc.util.actions.ConfirmHoldVariant",
		"ui5.misc.util.actions.ConfirmMethod",
	],
	interfaces: [],
	controls: [
		"ui5.misc.util.spatial.cellgrid.CellGrid",
		"ui5.misc.util.spatial.dynamicgrid.DynamicGrid",
		"ui5.misc.util.spatial.basiccellgrid.BasicCellGrid",
		"ui5.misc.util.spatial.compartmentgrid.CompartmentGrid",
		"ui5.misc.util.scanner.ScannerInput",
		"ui5.misc.util.spatial.stack.StackViewBase",
		"ui5.misc.util.spatial.stack.StackIsoView",
		"ui5.misc.util.spatial.stack.StackElevationView",
		"ui5.misc.util.spatial.stack.StackLayerView",
		"ui5.misc.util.barcode.Barcode",
		"ui5.misc.util.actions.ConfirmAction",
	],
	elements: [
		"ui5.misc.util.spatial.cellgrid.CellGridItem",
		"ui5.misc.util.spatial.dynamicgrid.DynamicGridItem",
		"ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem",
		"ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem",
		"ui5.misc.util.spatial.stack.StackItem",
	],
	noLibraryCSS: false,
});

/**
 * Initialized `ui5.misc.util` library namespace returned by `Lib.init`.
 *
 * @namespace ui5.misc.util
 * @since 0.1.0
 */
const thisLib: LibraryNamespace = Object.assign(namespace, {
	StartCorner,
	Rotation,
	PlacementMode,
	SwapMode,
	FillDirection,
	FillScope,
	Accent,
	CornerShape,
	DropAction,
	DebounceMode,
	StackOrientation,
	StackCarrier,
	StackLabelMode,
	StackLimitMode,
	StackShape,
	BarcodeSymbology,
	BarcodeEmptyBehavior,
	BarcodeRotation,
	BarcodeErrorCode,
	BarcodeErrorCorrectionLevel,
	ConfirmMode,
	ConfirmActionType,
	ConfirmHoldVariant,
	ConfirmMethod,
});

function hasBalancedParens(value: string): boolean {
	let depth = 0;
	for (let i = 0; i < value.length; i++) {
		if (value[i] === "(") depth++;
		else if (value[i] === ")") {
			depth--;
			if (depth < 0) return false;
		}
	}
	return depth === 0;
}

DataType.createType(
	"ui5.misc.util.spatial.CSSGridTrack",
	{
		isValid(v: string): boolean {
			if (typeof v !== "string" || !v.trim() || !hasBalancedParens(v)) return false;
			// The browser defers validation of substitutions until computed-value time.
			// Grid settings must be complete track lists at the point of assignment.
			// Reject CSS comments too: CSS.supports auto-closes unclosed `/*` comments.
			if (/[^\w\s.%,()+*/-]|\/\*|\*\/|\b(?:var|env|attr)\(/i.test(v)) return false;
			return (
				v.trim().toLowerCase() === "inherit" ||
				window.CSS.supports("grid-template-columns", `1px ${v}`)
			);
		},
		parseValue(v: string): string {
			return v.trim().split(/\s+/).join(" ");
		},
	},
	DataType.getType("string"),
);

DataType.registerEnum("ui5.misc.util.spatial.compartmentgrid.StartCorner", StartCorner);

const rotationValues = new Set<number>(Object.values(Rotation));
DataType.createType(
	"ui5.misc.util.spatial.cellgrid.Rotation",
	{
		isValid(v: number): boolean {
			return rotationValues.has(v);
		},
	},
	DataType.getType("int"),
);

DataType.registerEnum("ui5.misc.util.spatial.cellgrid.PlacementMode", PlacementMode);
DataType.registerEnum("ui5.misc.util.spatial.cellgrid.SwapMode", SwapMode);
DataType.registerEnum("ui5.misc.util.spatial.dynamicgrid.FillDirection", FillDirection);
DataType.registerEnum("ui5.misc.util.spatial.dynamicgrid.FillScope", FillScope);
DataType.registerEnum("ui5.misc.util.spatial.Accent", Accent);
DataType.registerEnum("ui5.misc.util.spatial.CornerShape", CornerShape);
DataType.registerEnum("ui5.misc.util.spatial.DropAction", DropAction);
DataType.registerEnum("ui5.misc.util.scanner.DebounceMode", DebounceMode);
DataType.registerEnum("ui5.misc.util.spatial.stack.StackOrientation", StackOrientation);

DataType.createType(
	"ui5.misc.util.spatial.stack.StackCarrier",
	{
		defaultValue: StackCarrier.Pallet,
		isValid(v: string): boolean {
			return typeof v === "string";
		},
		parseValue(v: string): string {
			return (typeof v === "string" && v.trim()) || StackCarrier.Pallet;
		},
	},
	DataType.getType("string"),
);

DataType.registerEnum("ui5.misc.util.spatial.stack.StackLabelMode", StackLabelMode);
DataType.registerEnum("ui5.misc.util.spatial.stack.StackLimitMode", StackLimitMode);

DataType.createType(
	"ui5.misc.util.spatial.stack.StackShape",
	{
		isValid(v: string): boolean {
			return typeof v === "string";
		},
		parseValue(v: string): string {
			return (typeof v === "string" && v.trim()) || StackShape.Box;
		},
	},
	DataType.getType("string"),
);

DataType.createType(
	"ui5.misc.util.barcode.BarcodeSymbology",
	{
		isValid(v: string): boolean {
			return typeof v === "string" && v.trim().length > 0;
		},
		parseValue(v: string): string {
			return (typeof v === "string" && v.trim()) || BarcodeSymbology.Code128;
		},
	},
	DataType.getType("string"),
);

DataType.registerEnum("ui5.misc.util.barcode.BarcodeEmptyBehavior", BarcodeEmptyBehavior);

const barcodeRotationValues = new Set<number>(Object.values(BarcodeRotation));
DataType.createType(
	"ui5.misc.util.barcode.BarcodeRotation",
	{
		isValid(v: number): boolean {
			return barcodeRotationValues.has(v);
		},
	},
	DataType.getType("int"),
);

DataType.registerEnum("ui5.misc.util.barcode.BarcodeErrorCode", BarcodeErrorCode);

DataType.createType(
	"ui5.misc.util.barcode.BarcodeErrorCorrectionLevel",
	{
		isValid(v: string): boolean {
			if (typeof v !== "string") return false;
			const upper = v.trim().toUpperCase();
			return upper === "" || Object.hasOwn(BarcodeErrorCorrectionLevel, upper);
		},
		parseValue(v: string): string {
			return typeof v === "string" ? v.trim().toUpperCase() : "";
		},
	},
	DataType.getType("string"),
);

DataType.registerEnum("ui5.misc.util.actions.ConfirmMode", ConfirmMode);
DataType.registerEnum("ui5.misc.util.actions.ConfirmActionType", ConfirmActionType);
DataType.registerEnum("ui5.misc.util.actions.ConfirmHoldVariant", ConfirmHoldVariant);
DataType.registerEnum("ui5.misc.util.actions.ConfirmMethod", ConfirmMethod);

export default thisLib;
