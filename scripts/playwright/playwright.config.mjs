import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import { SUITES, resolveSelectedProjects } from "./qunit-shared.mjs";

const REPO_ROOT = resolve(import.meta.dirname, "../..");
const selectedProjects = resolveSelectedProjects();

const seenServerUrls = new Set();
const webServer = [];
for (const name of selectedProjects) {
	const suite = SUITES[name];
	if (process.env[suite.baseUrlEnv] || seenServerUrls.has(suite.defaultBaseUrl)) {
		continue;
	}
	seenServerUrls.add(suite.defaultBaseUrl);
	webServer.push({
		command: suite.serverCommand,
		url: suite.readyPath ? `${suite.defaultBaseUrl}${suite.readyPath}` : suite.defaultBaseUrl,
		cwd: REPO_ROOT,
		reuseExistingServer: !process.env.CI,
		timeout: suite.readyTimeoutMs ?? 60_000,
	});
}

export default defineConfig({
	testDir: ".",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	workers: process.env.CI ? 2 : 4,
	retries: process.env.CI ? 1 : 0,
	timeout: 90_000,
	reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
	use: {
		browserName: "chromium",
		ignoreHTTPSErrors: true,
		locale: "en-US",
		viewport: { width: 1280, height: 900 },
		trace: process.env.CI ? "on-first-retry" : "retain-on-failure",
		screenshot: "only-on-failure",
	},
	projects: Object.entries(SUITES).map(([name, suite]) => ({
		name,
		testMatch: suite.testMatch,
		...(suite.testIgnore ? { testIgnore: suite.testIgnore } : {}),
		use: {
			baseURL: process.env[suite.baseUrlEnv] || suite.defaultBaseUrl,
			...(suite.flpMode ? { flpMode: true } : {}),
		},
	})),
	...(webServer.length > 0 ? { webServer } : {}),
});
