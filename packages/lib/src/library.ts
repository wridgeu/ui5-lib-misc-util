import Lib from "sap/ui/core/Lib";
import DataType from "sap/ui/base/DataType";
import "sap/ui/core/library"; // library dependency
import "sap/m/library"; // library dependency

/**
 * Runtime enum values for `ui5.misc.util.spatial.compartmentgrid.StartCorner`.
 *
 * @since 0.1.0
 */
export const StartCorner = {
	TopLeft: "TopLeft",
	TopRight: "TopRight",
	BottomLeft: "BottomLeft",
	BottomRight: "BottomRight",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.cellgrid.Rotation`.
 *
 * @since 0.1.0
 */
export const Rotation = {
	None: 0,
	Quarter: 90,
	Half: 180,
	ThreeQuarter: 270,
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.cellgrid.PlacementMode`.
 *
 * @since 0.1.0
 */
export const PlacementMode = {
	Strict: "Strict",
	NearestFit: "NearestFit",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.cellgrid.SwapMode`.
 *
 * @since 0.1.0
 */
export const SwapMode = {
	None: "None",
	Single: "Single",
	Multi: "Multi",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.dynamicgrid.FillDirection`.
 *
 * @since 0.1.0
 */
export const FillDirection = {
	Row: "Row",
	Column: "Column",
	None: "None",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.dynamicgrid.FillScope`.
 *
 * @since 0.1.0
 */
export const FillScope = {
	All: "All",
	Neighbors: "Neighbors",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.Accent`.
 *
 * @since 0.1.0
 */
export const Accent = {
	Grey: "Grey",
	Blue: "Blue",
	Red: "Red",
	White: "White",
	None: "None",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.CornerShape`.
 *
 * @since 0.1.0
 */
export const CornerShape = {
	Rounded: "Rounded",
	Sharp: "Sharp",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.DropAction`.
 *
 * @since 0.1.0
 */
export const DropAction = {
	Move: "Move",
	Swap: "Swap",
	Nest: "Nest",
	Unnest: "Unnest",
	Blocked: "Blocked",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.scanner.DebounceMode`.
 *
 * @since 0.1.0
 */
export const DebounceMode = {
	Trailing: "Trailing",
	Leading: "Leading",
	Dedupe: "Dedupe",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.stack.StackOrientation`.
 *
 * @since 0.2.0
 */
export const StackOrientation = {
	Front: "Front",
	Right: "Right",
	Back: "Back",
	Left: "Left",
} as const;

/**
 * Built-in carrier constants for `ui5.misc.util.spatial.stack.StackCarrier`.
 *
 * @since 0.2.0
 */
export const StackCarrier = {
	Pallet: "Pallet",
	Platform: "Platform",
	None: "None",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.stack.StackLabelMode`.
 *
 * @since 0.2.0
 */
export const StackLabelMode = {
	Auto: "Auto",
	Always: "Always",
	Never: "Never",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.spatial.stack.StackLimitMode`.
 *
 * @since 0.2.0
 */
export const StackLimitMode = {
	Load: "Load",
	Total: "Total",
} as const;

/**
 * Built-in shape preset constants for `ui5.misc.util.spatial.stack.StackShape`.
 *
 * @since 0.2.0
 */
export const StackShape = {
	Box: "Box",
	OpenCrate: "OpenCrate",
	Cylinder: "Cylinder",
	Sheet: "Sheet",
} as const;

/**
 * Built-in symbology preset constants for `ui5.misc.util.barcode.BarcodeSymbology`.
 *
 * @since 0.2.0
 */
export const BarcodeSymbology = {
	QR: "QR",
	GS1_QR: "GS1_QR",
	DataMatrix: "DataMatrix",
	GS1_DataMatrix: "GS1_DataMatrix",
	GS1_128: "GS1_128",
	SSCC18: "SSCC18",
	Code128: "Code128",
	Code39: "Code39",
	EAN13: "EAN13",
	EAN8: "EAN8",
	UPCA: "UPCA",
	ITF14: "ITF14",
	PDF417: "PDF417",
	Aztec: "Aztec",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeEmptyBehavior`.
 *
 * @since 0.2.0
 */
export const BarcodeEmptyBehavior = {
	Placeholder: "Placeholder",
	Collapse: "Collapse",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeRotation`.
 *
 * @since 0.2.0
 */
export const BarcodeRotation = {
	None: 0,
	Quarter: 90,
	Half: 180,
	ThreeQuarter: 270,
} as const;

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeErrorCode`.
 *
 * @since 0.2.0
 */
export const BarcodeErrorCode = {
	EMPTY_VALUE: "EMPTY_VALUE",
	UNSUPPORTED_SYMBOLOGY: "UNSUPPORTED_SYMBOLOGY",
	ENCODING_FAILED: "ENCODING_FAILED",
	ENCODER_LOAD_FAILED: "ENCODER_LOAD_FAILED",
	GENERATOR_DESTROYED: "GENERATOR_DESTROYED",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.barcode.BarcodeErrorCorrectionLevel`.
 *
 * @since 0.2.0
 */
export const BarcodeErrorCorrectionLevel = {
	L: "L",
	M: "M",
	Q: "Q",
	H: "H",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmMode`.
 *
 * @since 0.2.0
 */
export const ConfirmMode = {
	Slide: "Slide",
	Hold: "Hold",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmActionType`.
 *
 * @since 0.2.0
 */
export const ConfirmActionType = {
	Default: "Default",
	Emphasized: "Emphasized",
	Accept: "Accept",
	Reject: "Reject",
	Attention: "Attention",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmHoldVariant`.
 *
 * @since 0.2.0
 */
export const ConfirmHoldVariant = {
	Bar: "Bar",
	CircleFill: "CircleFill",
	CircleRing: "CircleRing",
} as const;

/**
 * Runtime enum values for `ui5.misc.util.actions.ConfirmMethod`.
 *
 * @since 0.2.0
 */
export const ConfirmMethod = {
	Slide: "slide",
	Hold: "hold",
	Keyboard: "keyboard",
	Tap: "tap",
} as const;

/**
 * Global namespace shape returned by `ui5/misc/util/library` (`Lib.init`).
 *
 * @namespace ui5.misc.util
 * @since 0.1.0
 */
export interface LibraryNamespace {
	StartCorner: typeof StartCorner;
	Rotation: typeof Rotation;
	PlacementMode: typeof PlacementMode;
	SwapMode: typeof SwapMode;
	FillDirection: typeof FillDirection;
	FillScope: typeof FillScope;
	Accent: typeof Accent;
	CornerShape: typeof CornerShape;
	DropAction: typeof DropAction;
	DebounceMode: typeof DebounceMode;
	StackOrientation: typeof StackOrientation;
	StackCarrier: typeof StackCarrier;
	StackLabelMode: typeof StackLabelMode;
	StackLimitMode: typeof StackLimitMode;
	StackShape: typeof StackShape;
	BarcodeSymbology: typeof BarcodeSymbology;
	BarcodeEmptyBehavior: typeof BarcodeEmptyBehavior;
	BarcodeRotation: typeof BarcodeRotation;
	BarcodeErrorCode: typeof BarcodeErrorCode;
	BarcodeErrorCorrectionLevel: typeof BarcodeErrorCorrectionLevel;
	ConfirmMode: typeof ConfirmMode;
	ConfirmActionType: typeof ConfirmActionType;
	ConfirmHoldVariant: typeof ConfirmHoldVariant;
	ConfirmMethod: typeof ConfirmMethod;
}

/**
 * Initialized `ui5.misc.util` library namespace returned by `Lib.init`.
 *
 * @namespace ui5.misc.util
 * @since 0.1.0
 */
const thisLib = Lib.init({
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
}) as LibraryNamespace;

const CSS_SIZE_REGEX =
	/(auto|inherit|(([0-9]+|[0-9]*\.[0-9]+)([rR][eE][mM]|[eE][mM]|[eE][xX]|[cC][hH]|[pP][xX]|[cC][mM]|[mM][mM]|[iI][nN]|[pP][tT]|[pP][cC]|[vV][wW]|[vV][hH]|[vV][mM][iI][nN]|[vV][mM][aA][xX]|%))|calc\(\s*(\(\s*)*[-+]?(([0-9]+|[0-9]*\.[0-9]+)([rR][eE][mM]|[eE][mM]|[eE][xX]|[cC][hH]|[pP][xX]|[cC][mM]|[mM][mM]|[iI][nN]|[pP][tT]|[pP][cC]|[vV][wW]|[vV][hH]|[vV][mM][iI][nN]|[vV][mM][aA][xX]|%)?)(\s*(\)\s*)*(\s[-+]\s|[*/])\s*(\(\s*)*([-+]?(([0-9]+|[0-9]*\.[0-9]+)([rR][eE][mM]|[eE][mM]|[eE][xX]|[cC][hH]|[pP][xX]|[cC][mM]|[mM][mM]|[iI][nN]|[pP][tT]|[pP][cC]|[vV][wW]|[vV][hH]|[vV][mM][iI][nN]|[vV][mM][aA][xX]|%)?)))*\s*(\)\s*)*\))/g;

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
			if (typeof v !== "string") return false;
			if (!v.trim()) return false;
			if (!hasBalancedParens(v)) return false;
			let remaining = v.replace(
				/\b(minmax|repeat|fit-content|max-content|min-content|auto-fill|auto-fit)\b/g,
				"",
			);
			remaining = remaining.replace(CSS_SIZE_REGEX, "");
			remaining = remaining.replace(/\b(min|max)\b|fr\b/g, "");
			remaining = remaining.replace(/\(|\)|\+|-|\*|\/|calc|%|,/g, "");
			remaining = remaining.replace(/[0-9]/g, "");
			remaining = remaining.replace(/\s/g, "");
			return remaining.length === 0;
		},
		parseValue(v: string): string {
			return v.trim().split(/\s+/).join(" ");
		},
	},
	DataType.getType("string"),
);

thisLib.StartCorner = StartCorner;
DataType.registerEnum("ui5.misc.util.spatial.compartmentgrid.StartCorner", StartCorner);

thisLib.Rotation = Rotation;
DataType.createType(
	"ui5.misc.util.spatial.cellgrid.Rotation",
	{
		isValid(v: number): boolean {
			return v === 0 || v === 90 || v === 180 || v === 270;
		},
	},
	DataType.getType("int"),
);

thisLib.PlacementMode = PlacementMode;
DataType.registerEnum("ui5.misc.util.spatial.cellgrid.PlacementMode", PlacementMode);

thisLib.SwapMode = SwapMode;
DataType.registerEnum("ui5.misc.util.spatial.cellgrid.SwapMode", SwapMode);

thisLib.FillDirection = FillDirection;
DataType.registerEnum("ui5.misc.util.spatial.dynamicgrid.FillDirection", FillDirection);

thisLib.FillScope = FillScope;
DataType.registerEnum("ui5.misc.util.spatial.dynamicgrid.FillScope", FillScope);

thisLib.Accent = Accent;
DataType.registerEnum("ui5.misc.util.spatial.Accent", Accent);

thisLib.CornerShape = CornerShape;
DataType.registerEnum("ui5.misc.util.spatial.CornerShape", CornerShape);

thisLib.DropAction = DropAction;
DataType.registerEnum("ui5.misc.util.spatial.DropAction", DropAction);

thisLib.DebounceMode = DebounceMode;
DataType.registerEnum("ui5.misc.util.scanner.DebounceMode", DebounceMode);

thisLib.StackOrientation = StackOrientation;
DataType.registerEnum("ui5.misc.util.spatial.stack.StackOrientation", StackOrientation);

thisLib.StackCarrier = StackCarrier;
DataType.createType(
	"ui5.misc.util.spatial.stack.StackCarrier",
	{
		defaultValue: StackCarrier.Pallet,
		isValid(v: string): boolean {
			return typeof v === "string";
		},
		parseValue(v: string): string {
			return typeof v === "string" ? v.trim() || StackCarrier.Pallet : StackCarrier.Pallet;
		},
	},
	DataType.getType("string"),
);

thisLib.StackLabelMode = StackLabelMode;
DataType.registerEnum("ui5.misc.util.spatial.stack.StackLabelMode", StackLabelMode);

thisLib.StackLimitMode = StackLimitMode;
DataType.registerEnum("ui5.misc.util.spatial.stack.StackLimitMode", StackLimitMode);

thisLib.StackShape = StackShape;
DataType.createType(
	"ui5.misc.util.spatial.stack.StackShape",
	{
		isValid(v: string): boolean {
			return typeof v === "string";
		},
		parseValue(v: string): string {
			return typeof v === "string" ? v.trim() || "Box" : "Box";
		},
	},
	DataType.getType("string"),
);

thisLib.BarcodeSymbology = BarcodeSymbology;
DataType.createType(
	"ui5.misc.util.barcode.BarcodeSymbology",
	{
		isValid(v: string): boolean {
			return typeof v === "string" && v.trim().length > 0;
		},
		parseValue(v: string): string {
			return typeof v === "string" ? v.trim() || "Code128" : "Code128";
		},
	},
	DataType.getType("string"),
);

thisLib.BarcodeEmptyBehavior = BarcodeEmptyBehavior;
DataType.registerEnum("ui5.misc.util.barcode.BarcodeEmptyBehavior", BarcodeEmptyBehavior);

thisLib.BarcodeRotation = BarcodeRotation;
DataType.createType(
	"ui5.misc.util.barcode.BarcodeRotation",
	{
		isValid(v: number): boolean {
			return v === 0 || v === 90 || v === 180 || v === 270;
		},
	},
	DataType.getType("int"),
);

thisLib.BarcodeErrorCode = BarcodeErrorCode;
DataType.registerEnum("ui5.misc.util.barcode.BarcodeErrorCode", BarcodeErrorCode);

thisLib.BarcodeErrorCorrectionLevel = BarcodeErrorCorrectionLevel;
DataType.createType(
	"ui5.misc.util.barcode.BarcodeErrorCorrectionLevel",
	{
		isValid(v: string): boolean {
			if (typeof v !== "string") return false;
			const upper = v.trim().toUpperCase();
			return upper === "" || upper === "L" || upper === "M" || upper === "Q" || upper === "H";
		},
		parseValue(v: string): string {
			return typeof v === "string" ? v.trim().toUpperCase() : "";
		},
	},
	DataType.getType("string"),
);

thisLib.ConfirmMode = ConfirmMode;
DataType.registerEnum("ui5.misc.util.actions.ConfirmMode", ConfirmMode);

thisLib.ConfirmActionType = ConfirmActionType;
DataType.registerEnum("ui5.misc.util.actions.ConfirmActionType", ConfirmActionType);

thisLib.ConfirmHoldVariant = ConfirmHoldVariant;
DataType.registerEnum("ui5.misc.util.actions.ConfirmHoldVariant", ConfirmHoldVariant);

thisLib.ConfirmMethod = ConfirmMethod;
DataType.registerEnum("ui5.misc.util.actions.ConfirmMethod", ConfirmMethod);

export default thisLib;
