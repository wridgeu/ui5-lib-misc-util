import { CHROME_VERSION, filterQUnitTests } from "../../../scripts/wdio-qunit-shared.ts";
import testsuite from "../webapp/test-resources/demo/util/app/testsuite.qunit.ts";

const baseUrl = process.env.DEMO_TEST_BASE_URL ?? "http://localhost:8082";

const testSuite = "test-resources/demo/util/app/testsuite.qunit";
const testStarter = "resources/sap/ui/test/starter/Test.qunit.html";

const tests = Object.keys(testsuite.tests);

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
