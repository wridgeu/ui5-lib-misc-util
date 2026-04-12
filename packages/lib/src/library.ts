import Lib from "sap/ui/core/Lib";

// sap.ui.layout is required for the sap.ui.layout.cssgrid.CSSGridTrack DataType
// used by Tablar's cellWidth/cellHeight properties.
const library = Lib.init({
	apiVersion: 2,
	name: "ui5.misc.util",
	version: "${version}",
	dependencies: ["sap.ui.core", "sap.m", "sap.ui.layout"],
	types: [],
	interfaces: [],
	controls: ["ui5.misc.util.gridvis.tablar.Tablar", "ui5.misc.util.gridvis.binvis.BinVis"],
	elements: [
		"ui5.misc.util.gridvis.tablar.TablarItem",
		"ui5.misc.util.gridvis.binvis.BinVisSegment",
	],
	noLibraryCSS: false,
});

export default library;
