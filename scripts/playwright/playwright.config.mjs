import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import { SUITES, resolveSelectedProjects } from "./qunit-shared.mjs";

const REPO_ROOT = resolve(import.meta.dirname, "../..");
const selectedProjects = resolveSelectedProjects();

const webServer = selectedProjects
	.filter((name) => !process.env[SUITES[name].baseUrlEnv])
	.map((name) => ({
		command: SUITES[name].serverCommand,
		url: SUITES[name].defaultBaseUrl,
		cwd: REPO_ROOT,
		reuseExistingServer: false,
		timeout: 60_000,
	}));

export default defineConfig({
	testDir: ".",
	fullyParallel: true,
	workers: process.env.CI ? 2 : 4,
	retries: 0,
	timeout: 90_000,
	reporter: [["list"]],
	use: {
		browserName: "chromium",
		headless: true,
		ignoreHTTPSErrors: true,
	},
	projects: Object.entries(SUITES).map(([name, suite]) => ({
		name,
		testMatch: suite.testMatch,
		use: {
			baseURL: process.env[suite.baseUrlEnv] || suite.defaultBaseUrl,
		},
	})),
	...(webServer.length > 0 ? { webServer } : {}),
});
