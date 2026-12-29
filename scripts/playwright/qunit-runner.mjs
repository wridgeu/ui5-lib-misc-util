import { test } from "@playwright/test";
import { buildTestUrl, filterQUnitTests, formatQUnitFailure } from "./qunit-shared.mjs";

/** @import {BrowserQUnit, QUnitFailure} from "./test-types" */

const QUNIT_WAIT_TIMEOUT_MS = 85_000;

// UI5 assigns a configuration object to window.QUnit before loading QUnit itself.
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

	/** @param {BrowserQUnit} qunit */
	function attachHooks(qunit) {
		/** @type {QUnitFailure[]} */
		const failures = [];
		qunit.on("testEnd", ({ name, fullName, status, assertions, errors }) => {
			if (status !== "failed") return;
			failures.push({
				module: fullName.slice(0, -1).join(" > "),
				name,
				failed: errors.length,
				total: assertions.length,
				assertions: errors.map(({ message, expected, actual, stack }) => ({
					message: message ?? "",
					expected: safeFormat(expected),
					actual: safeFormat(actual),
					source: stack ?? "",
				})),
			});
		});

		// QUnit 2's runEnd counts tests. The runner reports assertion totals.
		qunit.done(({ passed, failed, total, runtime }) => {
			globalThis.__pwQUnitResult = { passed, failed, total, runtime, failures };
		});
	}

	let current = window.QUnit;
	if (typeof current?.on === "function") {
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
			if (typeof next?.on === "function") {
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

				let summary;
				try {
					const result = await page.waitForFunction(
						() => globalThis.__pwQUnitResult,
						undefined,
						{ timeout: QUNIT_WAIT_TIMEOUT_MS },
					);
					summary = await result.jsonValue();
				} catch (err) {
					const extra =
						pageErrors.length > 0
							? `\nPage errors:\n  - ${pageErrors.join("\n  - ")}`
							: "";
					throw new Error(`QUnit suite "${name}" did not finish in time.${extra}`, {
						cause: err,
					});
				}

				if (!summary || summary.total === 0) {
					throw new Error(`QUnit suite "${name}" executed 0 assertions.`);
				}
				const failure = formatQUnitFailure(name, summary, pageErrors);
				if (failure) {
					await testInfo.attach("qunit-summary.json", {
						body: JSON.stringify({ summary, pageErrors }, null, 2),
						contentType: "application/json",
					});
					throw new Error(failure);
				}
			});
		}
	});
}
