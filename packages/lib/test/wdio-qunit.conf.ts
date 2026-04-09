export const config: WebdriverIO.Config = {
	runner: "local",
	specs: ["./**/*.qunit.html"],
	exclude: [],
	maxInstances: 1,
	capabilities: [
		{
			browserName: "chrome",
			"goog:chromeOptions": {
				args: ["--headless", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
			},
		},
	],
	logLevel: "warn",
	bail: 0,
	baseUrl: "http://localhost:8080",
	waitforTimeout: 10000,
	connectionRetryTimeout: 120000,
	connectionRetryCount: 3,
	services: ["qunit"],
	framework: "mocha",
	reporters: ["spec"],
	mochaOpts: {
		ui: "bdd",
		timeout: 60000,
	},
};
