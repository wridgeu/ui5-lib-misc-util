/**
 * Shared Playwright QUnit runner configuration and helpers.
 */

import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { matchesGlob, resolve } from "node:path";
import { parseArgs } from "node:util";

/** @import {QUnitSummary} from "./test-types" */

const TEST_STARTER = "resources/sap/ui/test/starter/Test.qunit.html";
// Stay below Linux's default ephemeral port range (32768-60999); 4400 slots of stride 5.
const WORKTREE_PORT_RANGE_START = 10_000;
const WORKTREE_PORT_SLOTS = 4400;
const WORKTREE_PORT_STRIDE = 5;
const MIN_PORT_BASE = 1024;
const MAX_PORT_BASE = 65_535 - WORKTREE_PORT_STRIDE;

// Matches the `gitdir: <path>` pointer inside a linked worktree's `.git` file.
const GITDIR_POINTER_PATTERN = /^gitdir:\s*(.+)$/m;
const SAFE_UNQUOTED_ARG_PATTERN = /^[A-Za-z0-9_./:=+-]+$/;

export const SUITES = {
	lib: {
		baseUrlEnv: "UI5_TEST_BASE_URL",
		defaultPort: 8083,
		portOffset: 1,
		workspace: "packages/lib",
		testSuite: "test-resources/ui5/misc/util/qunit/testsuite.qunit",
		project: { testMatch: "lib.spec.mjs" },
	},
	demo: {
		baseUrlEnv: "DEMO_TEST_BASE_URL",
		defaultPort: 8082,
		portOffset: 0,
		workspace: "packages/demo-app",
		testSuite: "test-resources/demo/util/app/testsuite.qunit",
		project: { testMatch: "demo.spec.mjs" },
	},
	e2e: {
		baseUrlEnv: "DEMO_TEST_BASE_URL",
		defaultPort: 8082,
		portOffset: 3,
		workspace: "packages/demo-app",
		project: { testMatch: "e2e/**/*.spec.mjs", testIgnore: "e2e/flp-*.spec.mjs" },
	},
	"e2e-flp": {
		baseUrlEnv: "DEMO_FLP_TEST_BASE_URL",
		defaultPort: 8084,
		portOffset: 2,
		workspace: "packages/demo-app",
		ui5Config: "ui5-flp.yaml",
		readyPath: "/test/flp.html",
		readyTimeoutMs: 120_000,
		project: {
			// Limit concurrent launchpad startups on developer machines.
			workers: 2,
			testMatch: "e2e/**/*.spec.mjs",
			use: { flpMode: true },
		},
	},
};

/** @typedef {keyof typeof SUITES} SuiteName */
export const suiteNames = /** @type {SuiteName[]} */ (Object.keys(SUITES));

/**
 * Quote a single command argument for Playwright's `webServer.command` shell
 * (`cmd.exe` on Windows, `/bin/sh` on POSIX).
 *
 * @param {string} arg
 * @param {NodeJS.Platform} [platform]
 * @returns {string}
 */
export function quoteShellArg(arg, platform = process.platform) {
	if (SAFE_UNQUOTED_ARG_PATTERN.test(arg)) {
		return arg;
	}
	if (platform === "win32") {
		if (/[\r\n\0"%!]/.test(arg)) {
			throw new Error(`Unsafe Windows shell argument: ${JSON.stringify(arg)}`);
		}
		return `"${arg}"`;
	}
	return `'${arg.replaceAll("'", "'\\''")}'`;
}

/**
 * Return true when `repoRoot` is a linked Git worktree (`.git` is a regular file
 * whose `gitdir:` points to a directory containing a `commondir` file, per
 * `gitrepository-layout(5)`). Submodules and `--separate-git-dir` checkouts
 * lack `commondir` and return false.
 *
 * @param {string} repoRoot
 * @returns {boolean}
 */
export function isLinkedWorktree(repoRoot) {
	const dotGitPath = resolve(repoRoot, ".git");
	try {
		if (!statSync(dotGitPath).isFile()) {
			return false;
		}
		const content = readFileSync(dotGitPath, "utf8");
		const match = content.match(GITDIR_POINTER_PATTERN);
		if (!match) {
			return false;
		}
		const gitDir = resolve(repoRoot, match[1].trim());
		return statSync(resolve(gitDir, "commondir")).isFile();
	} catch {
		return false;
	}
}

/**
 * Derive a deterministic base port in `[10000, 31995]` (stride 5, 4400 slots)
 * from a worktree path so Playwright's coordinator and every worker process
 * agree on identical isolated ports without colliding with the main checkout
 * or sibling worktrees.
 *
 * @param {string} repoRoot
 * @param {NodeJS.Platform} [platform]
 * @returns {number}
 */
export function computeWorktreePortBase(repoRoot, platform = process.platform) {
	const slashNormalized = resolve(repoRoot).replaceAll("\\", "/");
	const key = platform === "win32" ? slashNormalized.toLowerCase() : slashNormalized;
	const digest = createHash("sha256").update(key).digest();
	const slot = digest.readUInt32BE(0) % WORKTREE_PORT_SLOTS;
	return WORKTREE_PORT_RANGE_START + slot * WORKTREE_PORT_STRIDE;
}

/**
 * @param {string | undefined} raw
 */
function parsePortBaseOverride(raw) {
	if (raw === undefined || raw.trim() === "") {
		return null;
	}
	const trimmed = raw.trim();
	if (!/^\d+$/.test(trimmed)) {
		throw new Error(`PLAYWRIGHT_PORT_BASE must be an integer (got "${raw}").`);
	}
	const base = Number.parseInt(trimmed, 10);
	if (base < MIN_PORT_BASE || base > MAX_PORT_BASE) {
		throw new Error(
			`PLAYWRIGHT_PORT_BASE must be between ${MIN_PORT_BASE} and ${MAX_PORT_BASE} (got ${base}).`,
		);
	}
	return base;
}

/**
 * @param {Record<string,string | undefined>} env
 * @param {string} repoRoot
 * @param {number | null} portBaseOverride
 * @param {SuiteName} suiteName
 */
function shouldIsolatePorts(env, repoRoot, portBaseOverride, suiteName) {
	if (portBaseOverride !== null) return true;
	if (env.PLAYWRIGHT_ISOLATED === "0") return false;
	return suiteName === "e2e-flp" || env.PLAYWRIGHT_ISOLATED === "1" || isLinkedWorktree(repoRoot);
}

/**
 * Resolve the effective base URL, server launch command, and reuse policy for a
 * Playwright suite.
 *
 * FLP and linked worktrees (or `PLAYWRIGHT_ISOLATED=1`, unless `PLAYWRIGHT_ISOLATED=0`)
 * get isolated deterministic ports and disable server reuse. Setting
 * `PLAYWRIGHT_PORT_BASE` overrides the isolated port base explicitly.
 *
 * @param {SuiteName} suiteName
 * @param {{
 *   repoRoot: string;
 *   env?: Record<string, string | undefined>;
 *   watchParentPid?: number;
 *   nodeExecPath?: string;
 *   platform?: NodeJS.Platform;
 * }} options
 * @returns {{ baseUrl: string; command: string | null; reuseExistingServer: boolean; port: number | null }}
 */
export function resolveSuiteServerConfig(
	suiteName,
	{
		repoRoot,
		env = process.env,
		watchParentPid = process.pid,
		nodeExecPath = process.execPath,
		platform = process.platform,
	},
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

	const portBaseOverride = parsePortBaseOverride(env.PLAYWRIGHT_PORT_BASE);
	const useIsolated = shouldIsolatePorts(env, repoRoot, portBaseOverride, suiteName);
	const port = useIsolated
		? (portBaseOverride ?? computeWorktreePortBase(repoRoot, platform)) + suite.portOffset
		: suite.defaultPort;
	const baseUrl = `http://localhost:${port}`;

	const cmdParts = [
		nodeExecPath,
		"./scripts/run-server.mjs",
		"ui5",
		"--workspace",
		suite.workspace,
		...("ui5Config" in suite ? ["--config", suite.ui5Config] : []),
		"--port",
		String(port),
		...(suite.workspace === "packages/demo-app" ? ["--no-livereload"] : []),
		...(Number.isInteger(watchParentPid) && watchParentPid > 0
			? ["--watch-pid", String(watchParentPid)]
			: []),
	];

	return {
		baseUrl,
		command: cmdParts.map((part) => quoteShellArg(part, platform)).join(" "),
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
 * @returns {SuiteName[]}
 */
export function resolveSelectedProjects(argv = process.argv) {
	const { tokens } = parseArgs({
		args: [...argv],
		options: { project: { type: "string", multiple: true } },
		strict: false,
		tokens: true,
	});
	/** @type {string[]} */
	const patterns = [];
	let collecting = false;
	for (const token of tokens) {
		// Playwright accepts "--project lib demo" but "--project=lib" ends at lib.
		if (token.kind === "option" && token.name === "project" && token.value) {
			patterns.push(token.value.toLowerCase());
			collecting = !token.inlineValue;
		} else if (collecting && token.kind === "positional") {
			patterns.push(token.value.toLowerCase());
		} else {
			collecting = false;
		}
	}
	if (!patterns.length) return [...suiteNames];
	return suiteNames.filter((name) => patterns.some((pattern) => matchesGlob(name, pattern)));
}

/**
 * Report failed assertions and uncaught browser errors, or an empty string on success.
 *
 * @param {string} testName
 * @param {QUnitSummary} summary
 * @param {readonly string[]} [pageErrors]
 * @returns {string}
 */
export function formatQUnitFailure(testName, summary, pageErrors = []) {
	if (summary.failed === 0 && pageErrors.length === 0) return "";
	const lines = [
		summary.failed > 0
			? `QUnit suite "${testName}" failed (${summary.failed}/${summary.total} assertions):`
			: `QUnit suite "${testName}" had uncaught browser errors:`,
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
