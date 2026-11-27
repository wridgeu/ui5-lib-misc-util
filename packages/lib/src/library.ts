import Lib from "sap/ui/core/Lib";
import DataType from "sap/ui/base/DataType";
import "sap/ui/core/library"; // library dependency
import "sap/m/library"; // library dependency
import "sap/ui/layout/library"; // library dependency

export const StartCorner = {
	TopLeft: "TopLeft",
	TopRight: "TopRight",
	BottomLeft: "BottomLeft",
	BottomRight: "BottomRight",
} as const;

export const PlacementMode = {
	Strict: "Strict",
	NearestFit: "NearestFit",
} as const;

export const SwapMode = {
	Single: "Single",
	Multi: "Multi",
} as const;

export const FillDirection = {
	Row: "Row",
	Column: "Column",
	None: "None",
} as const;

export const FillScope = {
	All: "All",
	Neighbors: "Neighbors",
} as const;

export const Accent = {
	Grey: "Grey",
	Blue: "Blue",
	Red: "Red",
	White: "White",
	None: "None",
} as const;

export const CornerShape = {
	Rounded: "Rounded",
	Sharp: "Sharp",
} as const;

export const DropAction = {
	Move: "Move",
	Swap: "Swap",
	Nest: "Nest",
	Unnest: "Unnest",
	Blocked: "Blocked",
} as const;

export interface LibraryNamespace {
	StartCorner: typeof StartCorner;
	PlacementMode: typeof PlacementMode;
	SwapMode: typeof SwapMode;
	FillDirection: typeof FillDirection;
	FillScope: typeof FillScope;
	Accent: typeof Accent;
	CornerShape: typeof CornerShape;
	DropAction: typeof DropAction;
}

const thisLib = Lib.init({
	apiVersion: 2,
	name: "ui5.misc.util",
	version: "${version}",
	dependencies: ["sap.ui.core", "sap.m", "sap.ui.layout"],
	types: [
		"ui5.misc.util.gridvis.cellgrid.Rotation",
		"ui5.misc.util.gridvis.cellgrid.PlacementMode",
		"ui5.misc.util.gridvis.cellgrid.SwapMode",
		"ui5.misc.util.gridvis.dynamicgrid.FillDirection",
		"ui5.misc.util.gridvis.dynamicgrid.FillScope",
		"ui5.misc.util.gridvis.compartmentgrid.StartCorner",
		"ui5.misc.util.gridvis.Accent",
		"ui5.misc.util.gridvis.CornerShape",
		"ui5.misc.util.gridvis.DropAction",
	],
	interfaces: [],
	controls: [
		"ui5.misc.util.gridvis.cellgrid.CellGrid",
		"ui5.misc.util.gridvis.dynamicgrid.DynamicGrid",
		"ui5.misc.util.gridvis.basiccellgrid.BasicCellGrid",
		"ui5.misc.util.gridvis.compartmentgrid.CompartmentGrid",
		"ui5.misc.util.scanner.ScannerInput",
	],
	elements: [
		"ui5.misc.util.gridvis.cellgrid.CellGridItem",
		"ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem",
		"ui5.misc.util.gridvis.basiccellgrid.BasicCellGridItem",
		"ui5.misc.util.gridvis.compartmentgrid.CompartmentGridItem",
	],
	noLibraryCSS: false,
}) as LibraryNamespace;

thisLib.StartCorner = StartCorner;
DataType.registerEnum("ui5.misc.util.gridvis.compartmentgrid.StartCorner", StartCorner);

DataType.createType(
	"ui5.misc.util.gridvis.cellgrid.Rotation",
	{
		isValid(v: number): boolean {
			return v === 0 || v === 90 || v === 180 || v === 270;
		},
	},
	DataType.getType("int"),
);

thisLib.PlacementMode = PlacementMode;
DataType.registerEnum("ui5.misc.util.gridvis.cellgrid.PlacementMode", PlacementMode);

thisLib.SwapMode = SwapMode;
DataType.registerEnum("ui5.misc.util.gridvis.cellgrid.SwapMode", SwapMode);

thisLib.FillDirection = FillDirection;
DataType.registerEnum("ui5.misc.util.gridvis.dynamicgrid.FillDirection", FillDirection);

thisLib.FillScope = FillScope;
DataType.registerEnum("ui5.misc.util.gridvis.dynamicgrid.FillScope", FillScope);

thisLib.Accent = Accent;
DataType.registerEnum("ui5.misc.util.gridvis.Accent", Accent);

thisLib.CornerShape = CornerShape;
DataType.registerEnum("ui5.misc.util.gridvis.CornerShape", CornerShape);

thisLib.DropAction = DropAction;
DataType.registerEnum("ui5.misc.util.gridvis.DropAction", DropAction);

export default thisLib;
