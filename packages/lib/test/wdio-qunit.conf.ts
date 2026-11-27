import { CHROME_VERSION, filterQUnitTests } from "../../../scripts/wdio-qunit-shared.ts";

const baseUrl = process.env.UI5_TEST_BASE_URL ?? "http://localhost:8083";

const testSuite = "test-resources/ui5/misc/util/qunit/testsuite.qunit";
const testStarter = "resources/sap/ui/test/starter/Test.qunit.html";

const tests = [
	"actions/ActionState",
	"actions/StateMachine",
	"dialog/AbstractDialogController",
	"dialog/DialogManager",
	"dialog/DialogProvider",
	"dialog/DialogProvider.content",
	"focus/FocusHandler",
	"gridvis/StateText",
	"gridvis/basiccellgrid/BasicCellGrid",
	"gridvis/basiccellgrid/BasicCellGridHelper",
	"gridvis/basiccellgrid/BasicCellGridItem",
	"gridvis/dynamicgrid/DynamicGrid",
	"gridvis/dynamicgrid/DynamicGridItem",
	"gridvis/dynamicgrid/GridEngine",
	"gridvis/dynamicgrid/GridEngine.behavior",
	"gridvis/dynamicgrid/GridEngine.fuzz",
	"gridvis/dynamicgrid/GridEngine.validation",
	"gridvis/library",
	"gridvis/cellgrid/CellGrid",
	"gridvis/cellgrid/CellGridHelper",
	"gridvis/cellgrid/CellGridItem",
	"gridvis/cellgrid/CellGridV4Binding",
	"gridvis/compartmentgrid/CompartmentGrid",
	"gridvis/compartmentgrid/CompartmentGridHelper",
	"gridvis/compartmentgrid/CompartmentGridItem",
	"messageBoxSequencer/MessageBoxSequencer",
	"messaging/MessageHandler",
	"odata/ODataV2ModelPromisifier",
	"odata/ODataV2ModelPromisifier.realMetadata",
	"odata/ODataV4ModelHelper",
	"odata/ODataV4ModelHelper.realMetadata",
	"scanner/ScannerInput",
	"scanner/parsers",
	"websocket/RetryStrategy",
	"websocket/WebSocketService",
	"websocket/WebSocketActionRouter",
];

export const config: WebdriverIO.Config = {
	runner: "local",
	// Chrome runs --headless=new; @wdio/xvfb's xvfb-run wrapper breaks Node 22
	// worker IPC on Linux CI with `write EINVAL`.
	autoXvfb: false,
	specs: [],
	maxInstances: 1,
	capabilities: [
		{
			browserName: "chrome",
			browserVersion: CHROME_VERSION,
			"goog:chromeOptions": {
				args: ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
			},
			acceptInsecureCerts: true,
		},
	],
	logLevel: "warn",
	bail: 0,
	baseUrl,
	waitforTimeout: 90000,
	connectionRetryTimeout: 120000,
	connectionRetryCount: 3,
	services: [
		[
			"qunit",
			{
				paths: filterQUnitTests(tests).map(
					(name) => `${testStarter}?testsuite=${testSuite}&test=${name}`,
				),
			},
		],
	],
	framework: "mocha",
	reporters: ["spec"],
	mochaOpts: {
		ui: "bdd",
		timeout: 60000,
	},
};
