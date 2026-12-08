/**
 * Shared Playwright QUnit runner configuration and helpers.
 */

import { createHash } from "node:crypto";
import { statSync } from "node:fs";
import { resolve } from "node:path";

const TEST_STARTER = "resources/sap/ui/test/starter/Test.qunit.html";
const WORKTREE_PORT_RANGE_START = 18_000;
const WORKTREE_PORT_SLOTS = 1000;
const WORKTREE_PORT_STRIDE = 10;

export const SUITES = {
	lib: {
		baseUrlEnv: "UI5_TEST_BASE_URL",
		defaultPort: 8083,
		portOffset: 1,
		workspace: "packages/lib",
		testSuite: "test-resources/ui5/misc/util/qunit/testsuite.qunit",
		testMatch: "lib.spec.mjs",
	},
	demo: {
		baseUrlEnv: "DEMO_TEST_BASE_URL",
		defaultPort: 8082,
		portOffset: 0,
		workspace: "packages/demo-app",
		testSuite: "test-resources/demo/util/app/testsuite.qunit",
		testMatch: "demo.spec.mjs",
	},
	e2e: {
		baseUrlEnv: "DEMO_TEST_BASE_URL",
		defaultPort: 8082,
		portOffset: 0,
		workspace: "packages/demo-app",
		testMatch: "e2e/**/*.spec.mjs",
		testIgnore: "e2e/flp-*.spec.mjs",
	},
	"e2e-flp": {
		baseUrlEnv: "DEMO_FLP_TEST_BASE_URL",
		defaultPort: 8084,
		portOffset: 2,
		workspace: "packages/demo-app",
		ui5Config: "ui5-flp.yaml",
		readyPath: "/test/flp.html",
		readyTimeoutMs: 120_000,
		testMatch: "e2e/**/*.spec.mjs",
		flpMode: true,
	},
};

/**
 * Return true when `repoRoot` is a linked Git worktree (`.git` is a regular file
 * pointing to the common gitdir) rather than the primary checkout (`.git` is a directory).
 *
 * @param {string} repoRoot
 * @returns {boolean}
 */
export function isLinkedWorktree(repoRoot) {
	try {
		return statSync(resolve(repoRoot, ".git")).isFile();
	} catch {
		return false;
	}
}

/**
 * Derive a deterministic base port in `[18000, 27990]` (stride 10) from a worktree
 * path so Playwright's coordinator and every worker process agree on the exact
 * same isolated ports without colliding with the main checkout or sibling worktrees.
 *
 * @param {string} repoRoot
 * @returns {number}
 */
export function computeWorktreePortBase(repoRoot) {
	const normalized = resolve(repoRoot).replaceAll("\\", "/").toLowerCase();
	const digest = createHash("sha256").update(normalized).digest();
	const slot = digest.readUInt32BE(0) % WORKTREE_PORT_SLOTS;
	return WORKTREE_PORT_RANGE_START + slot * WORKTREE_PORT_STRIDE;
}

/**
 * Resolve the effective base URL, server launch command, and reuse policy for a
 * Playwright suite. Linked worktrees (or `PLAYWRIGHT_ISOLATED=1`) get isolated
 * deterministic ports and never reuse an external server on `:8082`-`:8084`.
 *
 * @param {keyof typeof SUITES} suiteName
 * @param {{ repoRoot: string; env?: Record<string, string | undefined>; watchParentPid?: number; isolated?: boolean }} options
 * @returns {{ baseUrl: string; command: string | null; reuseExistingServer: boolean; port: number | null }}
 */
export function resolveSuiteServerConfig(
	suiteName,
	{ repoRoot, env = process.env, watchParentPid = process.pid, isolated },
) {
	const suite = SUITES[suiteName];
	const explicitBaseUrl = env[suite.baseUrlEnv];
	if (explicitBaseUrl) {
		return {
			baseUrl: explicitBaseUrl,
			command: null,
			reuseExistingServer: true,
			port: null,
		};
	}

	const useIsolated = isolated ?? (env.PLAYWRIGHT_ISOLATED === "1" || isLinkedWorktree(repoRoot));
	const port = useIsolated
		? computeWorktreePortBase(repoRoot) + suite.portOffset
		: suite.defaultPort;
	const baseUrl = `http://localhost:${port}`;

	const cmdParts = [
		"node",
		"./scripts/run-server.mjs",
		"ui5",
		"--workspace",
		suite.workspace,
		...(suite.ui5Config ? ["--config", suite.ui5Config] : []),
		"--port",
		String(port),
		"--no-livereload",
		...(Number.isInteger(watchParentPid) && watchParentPid > 0
			? ["--watch-parent", String(watchParentPid)]
			: []),
	];

	return {
		baseUrl,
		command: cmdParts.join(" "),
		reuseExistingServer: !env.CI && !useIsolated,
		port,
	};
}

/**
 * Build the relative UI5 Test Starter URL for a single QUnit module.
 *
 * @param {string} testSuite UI5 testsuite module path
 * @param {string} name QUnit test entry key from `testsuite.qunit.ts`
 * @returns {string}
 */
export function buildTestUrl(testSuite, name) {
	return `${TEST_STARTER}?testsuite=${testSuite}&test=${name}`;
}

/**
 * Filter QUnit test names using `UI5_TEST_FILTER` (comma-separated,
 * case-insensitive substring match). Throws when a non-empty filter matches
 * nothing so typos fail loudly instead of silently passing 0 tests.
 *
 * @param {readonly string[]} tests
 * @param {string | undefined} [rawFilter]
 * @returns {string[]}
 */
export function filterQUnitTests(tests, rawFilter = process.env.UI5_TEST_FILTER) {
	const tokens = (rawFilter ?? "")
		.split(",")
		.map((token) => token.trim().toLowerCase())
		.filter(Boolean);
	if (tokens.length === 0) {
		return [...tests];
	}
	const matched = tests.filter((name) => {
		const lower = name.toLowerCase();
		return tokens.some((token) => lower.includes(token));
	});
	if (matched.length === 0) {
		throw new Error(
			`UI5_TEST_FILTER="${rawFilter}" matched no QUnit tests (${tests.length} available).`,
		);
	}
	return matched;
}

/**
 * Determine which Playwright project names are requested on the CLI so
 * `playwright.config.mjs` only starts the matching `ui5 serve` instance(s).
 *
 * @param {readonly string[]} [argv]
 * @returns {string[]}
 */
export function resolveSelectedProjects(argv = process.argv) {
	const selected = [];
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--project" && i + 1 < argv.length) {
			selected.push(argv[i + 1]);
			i++;
		} else if (arg.startsWith("--project=")) {
			selected.push(arg.slice("--project=".length));
		}
	}
	const known = Object.keys(SUITES);
	if (selected.length === 0) {
		return known;
	}
	return [...new Set(selected.filter((name) => known.includes(name)))];
}

/**
 * Format QUnit failure details for Playwright test output.
 *
 * @param {string} testName
 * @param {{ total: number; failed: number; failures: Array<{ module: string; name: string; assertions: Array<{ message: string; expected: string; actual: string; source?: string }> }> }} summary
 * @param {readonly string[]} [pageErrors]
 * @returns {string}
 */
export function formatQUnitFailure(testName, summary, pageErrors = []) {
	const lines = [
		`QUnit suite "${testName}" failed (${summary.failed}/${summary.total} assertions):`,
	];
	for (const failure of summary.failures) {
		const label = failure.module ? `${failure.module} > ${failure.name}` : failure.name;
		lines.push(`  • ${label}`);
		for (const assertion of failure.assertions) {
			lines.push(`    - ${assertion.message || "(no message)"}`);
			lines.push(`      expected: ${assertion.expected}`);
			lines.push(`      actual:   ${assertion.actual}`);
			if (assertion.source) {
				lines.push(`      source:   ${assertion.source.trim()}`);
			}
		}
	}
	if (pageErrors.length > 0) {
		lines.push("  Page errors:");
		for (const err of pageErrors) {
			lines.push(`    - ${err}`);
		}
	}
	return lines.join("\n");
}
