const baseUrl = process.env.UI5_TEST_BASE_URL ?? "http://localhost:8080";

const testSuite = "test-resources/ui5/misc/util/qunit/testsuite.qunit";
const testStarter = "resources/sap/ui/test/starter/Test.qunit.html";

const tests = [
	"dialog/AbstractDialogController",
	"dialog/DialogManager",
	"dialog/DialogProvider",
	"focus/FocusHandler",
	"gridvis/binvis/BinVis",
	"gridvis/binvis/BinVisSegment",
	"gridvis/basictablar/BasicTablar",
	"gridvis/basictablar/BasicTablarGridHelper",
	"gridvis/basictablar/BasicTablarItem",
	"gridvis/dynamicgrid/DynamicGrid",
	"gridvis/dynamicgrid/DynamicGridItem",
	"gridvis/dynamicgrid/GridEngine",
	"gridvis/dynamicgrid/GridEngine.fuzz",
	"gridvis/tablar/Tablar",
	"gridvis/tablar/TablarGridHelper",
	"gridvis/tablar/TablarItem",
	"messageBoxSequencer/MessageBoxSequencer",
	"messaging/MessageHandler",
	"odata/ODataV2ModelPromisifier",
	"websocket/RetryStrategy",
	"websocket/WebSocketService",
];

export const config: WebdriverIO.Config = {
	runner: "local",
	specs: [],
	maxInstances: 1,
	capabilities: [
		{
			browserName: "chrome",
			// Pinned to insulate the test runner from `"stable"` floating
			// to a broken upstream bundle. The 147.0.7727.57 archive on
			// Google's CDN is missing chrome_elf.dll, causing
			// "DevToolsActivePort file doesn't exist" at session creation.
			// Bump intentionally when validating a newer Chrome.
			browserVersion: "147.0.7727.56",
			"goog:chromeOptions": {
				args: [
					"--headless=new",
					"--no-sandbox",
					"--disable-gpu",
					"--disable-dev-shm-usage",
				],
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
				paths: tests.map((name) => `${testStarter}?testsuite=${testSuite}&test=${name}`),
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
