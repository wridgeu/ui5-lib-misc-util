import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import {
	SUITES,
	suiteNames,
	resolveSelectedProjects,
	resolveSuiteServerConfig,
} from "./qunit-shared.mjs";

const REPO_ROOT = resolve(import.meta.dirname, "../..");
const selectedProjects = resolveSelectedProjects();

const suiteServers = Object.fromEntries(
	suiteNames.map((name) => [name, resolveSuiteServerConfig(name, { repoRoot: REPO_ROOT })]),
);

const seenServerUrls = new Set();
const webServer = [];
for (const name of selectedProjects) {
	const suite = SUITES[name];
	const resolved = suiteServers[name];
	if (!resolved.command || seenServerUrls.has(resolved.baseUrl)) {
		continue;
	}
	seenServerUrls.add(resolved.baseUrl);
	webServer.push({
		name,
		command: resolved.command,
		url: "readyPath" in suite ? `${resolved.baseUrl}${suite.readyPath}` : resolved.baseUrl,
		cwd: REPO_ROOT,
		reuseExistingServer: resolved.reuseExistingServer,
		gracefulShutdown: { signal: /** @type {const} */ ("SIGTERM"), timeout: 5_000 },
		// A cold cache builds the pinned UI5 libraries before the server starts.
		timeout: 6 * 60_000,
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
		// Prebuilt SAPUI5 bundles allow two isolated shells to boot concurrently.
		...("flpMode" in suite && suite.flpMode ? { workers: 2 } : {}),
		testMatch: suite.testMatch,
		...("testIgnore" in suite ? { testIgnore: suite.testIgnore } : {}),
		use: {
			baseURL: suiteServers[name].baseUrl,
			...("flpMode" in suite && suite.flpMode ? { flpMode: true } : {}),
		},
	})),
	...(webServer.length > 0 ? { webServer } : {}),
});
