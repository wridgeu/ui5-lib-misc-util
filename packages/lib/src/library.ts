import Lib from "sap/ui/core/Lib";
import DataType from "sap/ui/base/DataType";

const thisLib = Lib.init({
	apiVersion: 2,
	name: "ui5.misc.util",
	version: "${version}",
	dependencies: ["sap.ui.core", "sap.m", "sap.ui.layout"],
	types: [
		"ui5.misc.util.gridvis.binvis.StartCorner",
		"ui5.misc.util.gridvis.binvis.FillOrder",
		"ui5.misc.util.gridvis.tablar.Rotation",
		"ui5.misc.util.gridvis.tablar.PlacementMode",
		"ui5.misc.util.gridvis.tablar.SwapMode",
		"ui5.misc.util.gridvis.dynamicgrid.FillDirection",
		"ui5.misc.util.gridvis.dynamicgrid.FillScope",
		"ui5.misc.util.gridvis.tote.StartCorner",
		"ui5.misc.util.gridvis.Design",
	],
	interfaces: [],
	controls: [
		"ui5.misc.util.gridvis.tablar.Tablar",
		"ui5.misc.util.gridvis.binvis.BinVis",
		"ui5.misc.util.gridvis.dynamicgrid.DynamicGrid",
		"ui5.misc.util.gridvis.basictablar.BasicTablar",
		"ui5.misc.util.gridvis.tote.Tote",
	],
	elements: [
		"ui5.misc.util.gridvis.tablar.TablarItem",
		"ui5.misc.util.gridvis.binvis.BinVisSegment",
		"ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem",
		"ui5.misc.util.gridvis.basictablar.BasicTablarItem",
		"ui5.misc.util.gridvis.tote.ToteSegment",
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
DataType.registerEnum("ui5.misc.util.gridvis.binvis.StartCorner", StartCorner);

const FillOrder = {
	Spiral: "Spiral",
	Row: "Row",
};
thisLib.FillOrder = FillOrder;
DataType.registerEnum("ui5.misc.util.gridvis.binvis.FillOrder", FillOrder);

const ToteStartCorner = {
	TopLeft: "TopLeft",
	TopRight: "TopRight",
	BottomLeft: "BottomLeft",
	BottomRight: "BottomRight",
};
// NOTE: thisLib.StartCorner is already assigned above for binvis; reassign
// here so XML `core:require={ lib: 'ui5/misc/util/library' }` resolves
// `lib.StartCorner` to the tote enum during the transition window. Final
// cleanup in Task 12 removes the binvis-scoped block entirely.
thisLib.StartCorner = ToteStartCorner;
DataType.registerEnum("ui5.misc.util.gridvis.tote.StartCorner", ToteStartCorner);

DataType.createType(
	"ui5.misc.util.gridvis.tablar.Rotation",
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
DataType.registerEnum("ui5.misc.util.gridvis.tablar.PlacementMode", PlacementMode);

const SwapMode = {
	Single: "Single",
	Multi: "Multi",
};
thisLib.SwapMode = SwapMode;
DataType.registerEnum("ui5.misc.util.gridvis.tablar.SwapMode", SwapMode);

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

export default thisLib;
