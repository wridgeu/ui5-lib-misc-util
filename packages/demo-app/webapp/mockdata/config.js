// SAP FE loads this CommonJS config before resolving TypeScript mock handlers.
require("tsx/cjs/api").register();
process.env.CDS_TYPESCRIPT = "tsx";

module.exports = [
	{
		urlPath: "/sap/opu/odata/sap/API_WAREHOUSEORDER_2",
		metadataPath: "./v2/metadata.xml",
		generateMockData: false,
	},
	{
		urlPath: "/sap/opu/odata4/sap/api_warehouseorder/srvd_a2x/sap/api_warehouseorder/0001",
		metadataPath: "./v4/metadata.xml",
		generateMockData: false,
	},
	{
		urlPath: "/sap/opu/odata4/sap/api_handlingunit/srvd_a2x/sap/handlingunit/0001",
		metadataPath: "./v4-hu/metadata.xml",
		generateMockData: false,
	},
	{
		urlPath: "/sap/opu/odata/sap/API_HANDLINGUNIT_TRAY",
		metadataPath: "./v2-hu/metadata.xml",
		generateMockData: false,
	},
	{
		urlPath: "/sap/opu/odata/sap/API_EWM_PACKSTATION",
		metadataPath: "./v2-packstation/metadata.xml",
		generateMockData: false,
	},
];
