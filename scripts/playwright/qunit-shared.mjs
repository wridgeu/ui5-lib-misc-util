/**
 * Shared Playwright QUnit runner configuration and helpers.
 */

const TEST_STARTER = "resources/sap/ui/test/starter/Test.qunit.html";

export const SUITES = {
	lib: {
		baseUrlEnv: "UI5_TEST_BASE_URL",
		defaultBaseUrl: "http://localhost:8083",
		serverCommand: "npm run start:lib-test",
		testSuite: "test-resources/ui5/misc/util/qunit/testsuite.qunit",
		testMatch: "lib.spec.mjs",
	},
	demo: {
		baseUrlEnv: "DEMO_TEST_BASE_URL",
		defaultBaseUrl: "http://localhost:8082",
		serverCommand: "npm run start:demo-test",
		testSuite: "test-resources/demo/util/app/testsuite.qunit",
		testMatch: "demo.spec.mjs",
	},
	e2e: {
		baseUrlEnv: "DEMO_TEST_BASE_URL",
		defaultBaseUrl: "http://localhost:8082",
		serverCommand: "npm run start:demo-test",
		testMatch: "e2e/**/*.spec.mjs",
		testIgnore: "e2e/flp-*.spec.mjs",
	},
	"e2e-flp": {
		baseUrlEnv: "DEMO_FLP_TEST_BASE_URL",
		defaultBaseUrl: "http://localhost:8084",
		readyPath: "/test/flp.html",
		readyTimeoutMs: 120_000,
		serverCommand: "npm run start:flp-test",
		testMatch: "e2e/**/*.spec.mjs",
		flpMode: true,
	},
};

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
