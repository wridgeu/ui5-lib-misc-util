import { test } from "@playwright/test";
import { buildTestUrl, filterQUnitTests, formatQUnitFailure } from "./qunit-shared.mjs";

/** @import {QUnitFailure} from "./test-types" */

const QUNIT_WAIT_TIMEOUT_MS = 85_000;

/**
 * Browser-side init script that intercepts `window.QUnit` once the real QUnit
 * runtime loads (skipping preconfiguration objects that lack `QUnit.log`) and
 * collects assertion failures and suite completion into `window.__pwQUnitResult`.
 */
function installQUnitBridge() {
	const MAX_VALUE_LEN = 300;

	/** @param {unknown} value */
	function safeFormat(value) {
		if (value === null) return "null";
		if (value === undefined) return "undefined";
		if (typeof value === "string") {
			const quoted = JSON.stringify(value);
			return quoted.length > MAX_VALUE_LEN ? `${quoted.slice(0, MAX_VALUE_LEN)}...` : quoted;
		}
		if (typeof value !== "object") return String(value);
		if (value instanceof Error) return `${value.name}: ${value.message}`;
		if (value instanceof RegExp) return value.toString();
		const seen = new WeakSet();
		try {
			const json = JSON.stringify(value, (_key, val) => {
				if (typeof val === "object" && val !== null) {
					if (seen.has(val)) return "[Circular]";
					seen.add(val);
				}
				return val;
			});
			if (json === undefined) return String(value);
			return json.length > MAX_VALUE_LEN ? `${json.slice(0, MAX_VALUE_LEN)}...` : json;
		} catch {
			return Object.prototype.toString.call(value);
		}
	}

	// @types/qunit omits the testId exposed by QUnit 2.
	/** @param {QUnit.LogDetails | QUnit.TestDoneDetails} details */
	function testKey(details) {
		return "testId" in details && typeof details.testId === "string"
			? details.testId
			: JSON.stringify([details.module, details.name]);
	}

	/** @param {QUnit} qunit */
	function attachHooks(qunit) {
		/** @type {Map<string,QUnitFailure["assertions"]>} */
		const failedAssertions = new Map();
		/** @type {QUnitFailure[]} */
		const failures = [];

		qunit.log((details) => {
			if (details.result) return;
			const list = failedAssertions.get(testKey(details)) ?? [];
			list.push({
				message: details.message ?? "",
				expected: safeFormat(details.expected),
				actual: safeFormat(details.actual),
				source: details.source ?? "",
			});
			failedAssertions.set(testKey(details), list);
		});

		qunit.testDone((details) => {
			if (details.failed > 0) {
				failures.push({
					module: details.module ?? "",
					name: details.name ?? "",
					failed: details.failed,
					total: details.total,
					assertions: failedAssertions.get(testKey(details)) ?? [],
				});
			}
			failedAssertions.delete(testKey(details));
		});

		qunit.done((details) => {
			globalThis.__pwQUnitResult = {
				completed: true,
				passed: details.passed,
				failed: details.failed,
				total: details.total,
				runtime: details.runtime,
				failures,
			};
		});
	}

	if (globalThis.__pwQUnitHooked) return;
	globalThis.__pwQUnitHooked = true;

	let current = window.QUnit;
	if (typeof current?.log === "function") {
		attachHooks(current);
		return;
	}

	Object.defineProperty(globalThis, "QUnit", {
		configurable: true,
		enumerable: true,
		get() {
			return current;
		},
		set(next) {
			current = next;
			if (next?.log) {
				attachHooks(next);
			}
		},
	});
}

/**
 * Register one Playwright test per QUnit module in a UI5 Test Starter suite.
 *
 * @param {string} suiteTitle
 * @param {{ tests: Record<string, unknown> } | {default: {tests:Record<string,unknown>}}} testsuite
 * @param {string} testSuitePath
 */
export function registerQUnitSuite(suiteTitle, testsuite, testSuitePath) {
	const resolved = "tests" in testsuite ? testsuite : testsuite.default;
	const tests = filterQUnitTests(Object.keys(resolved.tests));

	test.describe(suiteTitle, () => {
		for (const name of tests) {
			test(name, async ({ page }, testInfo) => {
				/** @type {string[]} */
				const pageErrors = [];
				page.on("pageerror", (err) => {
					pageErrors.push(err.stack || err.message);
				});

				await page.addInitScript(installQUnitBridge);

				const url = buildTestUrl(testSuitePath, name);
				const response = await page.goto(url, { waitUntil: "load" });
				if (!response || !response.ok()) {
					throw new Error(
						`Failed to load ${url} (HTTP ${response?.status() ?? "no response"})`,
					);
				}

				try {
					await page.waitForFunction(
						() => Boolean(globalThis.__pwQUnitResult?.completed),
						null,
						{
							timeout: QUNIT_WAIT_TIMEOUT_MS,
						},
					);
				} catch (err) {
					const extra =
						pageErrors.length > 0
							? `\nPage errors:\n  - ${pageErrors.join("\n  - ")}`
							: "";
					throw new Error(`QUnit suite "${name}" did not finish in time.${extra}`, {
						cause: err,
					});
				}

				const summary = await page.evaluate(() => globalThis.__pwQUnitResult);
				if (!summary || summary.total === 0) {
					throw new Error(`QUnit suite "${name}" executed 0 assertions.`);
				}
				if (summary.failed > 0) {
					await testInfo.attach("qunit-summary.json", {
						body: JSON.stringify({ summary, pageErrors }, null, 2),
						contentType: "application/json",
					});
					throw new Error(formatQUnitFailure(name, summary, pageErrors));
				}
			});
		}
	});
}
