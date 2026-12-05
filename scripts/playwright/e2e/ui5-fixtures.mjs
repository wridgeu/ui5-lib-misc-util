import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test as base, expect } from "@playwright/test";

const UI5_READY_TIMEOUT_MS = 30_000;
const I18N_PATH = resolve(
	import.meta.dirname,
	"../../../packages/demo-app/webapp/i18n/i18n.properties",
);

/**
 * Parse `i18n.properties` once so E2E specs reference the exact same UI labels
 * as the demo views instead of duplicating strings or relying on loose regexes.
 */
function loadI18nBundle() {
	const map = new Map();
	const raw = readFileSync(I18N_PATH, "utf8");
	for (const line of raw.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("!")) continue;
		const sepIdx = trimmed.indexOf("=");
		if (sepIdx <= 0) continue;
		const key = trimmed.slice(0, sepIdx).trim();
		const value = trimmed.slice(sepIdx + 1).trim();
		map.set(key, value);
	}
	return map;
}

const i18nBundle = loadI18nBundle();

/**
 * Look up an exact i18n string from `packages/demo-app/webapp/i18n/i18n.properties`.
 * Throws loudly on typos so a renamed i18n key fails immediately.
 *
 * @param {string} key
 * @returns {string}
 */
export function t(key) {
	const value = i18nBundle.get(key);
	if (value === undefined) {
		throw new Error(`Unknown demo-app i18n key: "${key}"`);
	}
	return value;
}

/**
 * Wait until OpenUI5 has booted and `sap/ui/test/RecordReplay.waitForUI5()`
 * reports no pending rendering, XHR/OData, or animation work.
 *
 * @param {import("@playwright/test").Page} page
 */
async function waitForUI5(page) {
	await page.waitForFunction(() => typeof globalThis.sap?.ui?.require === "function", null, {
		timeout: UI5_READY_TIMEOUT_MS,
	});
	await page.evaluate(
		() =>
			new Promise((resolveWait, rejectWait) => {
				globalThis.sap.ui.require(
					["sap/ui/test/RecordReplay"],
					(RecordReplay) => {
						RecordReplay.waitForUI5().then(resolveWait, rejectWait);
					},
					rejectWait,
				);
			}),
	);
}

/**
 * Extended Playwright `test` fixture for OpenUI5 E2E specs:
 * - Automatically fails the test in teardown if any uncaught `pageerror` fired.
 * - Exposes `ui5` helpers for route navigation, `RecordReplay.waitForUI5()`,
 *   view-scoped ID lookup, and `sap.m.Select` interaction.
 */
export const test = base.extend({
	ui5: async ({ page }, use) => {
		const pageErrors = [];
		const onPageError = (err) => {
			pageErrors.push(err.message);
		};
		page.on("pageerror", onPageError);

		const byId = (localId) => page.locator(`[id$="--${localId}"]`);

		const ui5 = {
			t,
			byId,
			waitForUI5: () => waitForUI5(page),
			async open(hashPattern = "") {
				const url = hashPattern ? `/index.html#${hashPattern}` : "/index.html";
				const response = await page.goto(url, { waitUntil: "domcontentloaded" });
				// Same-document hash navigations return `null` (no new HTTP request).
				if (response && !response.ok()) {
					throw new Error(`Failed to load ${url} (HTTP ${response.status()})`);
				}
				await waitForUI5(page);
			},
			async selectOption(selectLocalId, exactLabel) {
				await byId(selectLocalId).click();
				await page.getByRole("option", { name: exactLabel, exact: true }).click();
				await waitForUI5(page);
			},
		};

		await use(ui5);

		page.off("pageerror", onPageError);
		expect(pageErrors, `Uncaught page errors:\n${pageErrors.join("\n")}`).toEqual([]);
	},
});

export { expect };
