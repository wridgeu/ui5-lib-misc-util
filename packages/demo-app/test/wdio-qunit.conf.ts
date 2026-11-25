const baseUrl = process.env.DEMO_TEST_BASE_URL ?? "http://localhost:8082";

const testSuite = "test-resources/demo/util/app/testsuite.qunit";
const testStarter = "resources/sap/ui/test/starter/Test.qunit.html";

// Mirror in webapp/test-resources/demo/util/app/testsuite.qunit.ts;
// there is no CLI filter flag.
const tests = [
	"formatter",
	"Component",
	"App",
	"Dialog",
	"DialogProgrammatic",
	"Messaging",
	"Actions",
	"packingActions",
	"Focus",
	"Scanner",
	"GridvisCompartmentGrid",
	"GridvisBasicCellGrid",
	"GridvisCellGrid",
	"GridvisCellGridNesting",
	"GridvisCellGridV4",
	"GridvisDynamicGrid",
	"MessageBoxSequencer",
	"MessagingOData",
	"ODataPromisifier",
	"ScannerGs1",
	"WebSocketDemo",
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
			// Same fixed pin as the library suite: never float onto a newer
			// Chrome or chromedriver bundle without a deliberate bump.
			browserVersion: "147.0.7727.56",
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
