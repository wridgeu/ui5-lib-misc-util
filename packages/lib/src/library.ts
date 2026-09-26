import Lib from "sap/ui/core/Lib";
import DataType from "sap/ui/base/DataType";
import "sap/ui/core/library"; // library dependency
import "sap/m/library"; // library dependency
import "sap/ui/layout/library"; // library dependency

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
		"ui5.misc.util.gridvis.Design",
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
}) as Record<string, unknown>;

const StartCorner = {
	TopLeft: "TopLeft",
	TopRight: "TopRight",
	BottomLeft: "BottomLeft",
	BottomRight: "BottomRight",
};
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

const PlacementMode = {
	Strict: "Strict",
	NearestFit: "NearestFit",
};
thisLib.PlacementMode = PlacementMode;
DataType.registerEnum("ui5.misc.util.gridvis.cellgrid.PlacementMode", PlacementMode);

const SwapMode = {
	Single: "Single",
	Multi: "Multi",
};
thisLib.SwapMode = SwapMode;
DataType.registerEnum("ui5.misc.util.gridvis.cellgrid.SwapMode", SwapMode);

const FillDirection = {
	Row: "Row",
	Column: "Column",
	None: "None",
};
thisLib.FillDirection = FillDirection;
DataType.registerEnum("ui5.misc.util.gridvis.dynamicgrid.FillDirection", FillDirection);

const FillScope = {
	All: "All",
	Neighbors: "Neighbors",
};
thisLib.FillScope = FillScope;
DataType.registerEnum("ui5.misc.util.gridvis.dynamicgrid.FillScope", FillScope);

const Design = { Grey: "Grey", Blue: "Blue", Red: "Red", White: "White", None: "None" };
thisLib.Design = Design;
DataType.registerEnum("ui5.misc.util.gridvis.Design", Design);

const CornerShape = { Rounded: "Rounded", Sharp: "Sharp" };
thisLib.CornerShape = CornerShape;
DataType.registerEnum("ui5.misc.util.gridvis.CornerShape", CornerShape);

const DropAction = {
	Move: "move",
	Swap: "swap",
	Stack: "stack",
	Unstack: "unstack",
	Blocked: "blocked",
};
thisLib.DropAction = DropAction;
DataType.registerEnum("ui5.misc.util.gridvis.DropAction", DropAction);

export default thisLib;
