import Lib from "sap/ui/core/Lib";
import DataType from "sap/ui/base/DataType";

// Register a custom type for CSS Grid track sizes (e.g. "1fr", "auto", "5rem",
// "repeat(3, 1fr)", "minmax(100px, 1fr)"). Modeled on sap.ui.layout.cssgrid.CSSGridTrack
// to avoid a dependency on sap.ui.layout.
const cssSizeRegex =
	/(auto|inherit|(([0-9]+|[0-9]*\.[0-9]+)([rR][eE][mM]|[eE][mM]|[eE][xX]|[pP][xX]|[cC][mM]|[mM][mM]|[iI][nN]|[pP][tT]|[pP][cC]|[vV][wW]|[vV][hH]|[vV][mM][iI][nN]|[vV][mM][aA][xX]|%)))/g;

DataType.createType(
	"ui5.misc.util.CSSGridTrack",
	{
		isValid(sValue: string): boolean {
			let v = sValue;
			v = v.replace(
				/(minmax|repeat|fit-content|max-content|min-content|auto-fill|auto-fit|fr|min|max)/g,
				"",
			);
			v = v.replace(cssSizeRegex, "");
			v = v.replace(/[()+\-*/calc%,]/g, "");
			v = v.replace(/[0-9]/g, "");
			v = v.replace(/\s/g, "");
			return v.length === 0;
		},
		parseValue(sValue: string): string {
			return sValue.trim().split(/\s+/).join(" ");
		},
	},
	DataType.getType("string"),
);

const library = Lib.init({
	apiVersion: 2,
	name: "ui5.misc.util",
	version: "${version}",
	dependencies: ["sap.ui.core", "sap.m"],
	types: ["ui5.misc.util.CSSGridTrack"],
	interfaces: [],
	controls: ["ui5.misc.util.gridvis.tablar.Tablar", "ui5.misc.util.gridvis.binvis.BinVis"],
	elements: [
		"ui5.misc.util.gridvis.tablar.TablarItem",
		"ui5.misc.util.gridvis.binvis.BinVisSegment",
	],
	noLibraryCSS: false,
});

export default library;
