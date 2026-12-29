import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, t, test } from "./ui5-fixtures.mjs";

const MANIFEST_PATH = resolve(
	import.meta.dirname,
	"../../../packages/demo-app/webapp/manifest.json",
);
const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
const { rootView, routing } = manifest["sap.ui5"];
const { config, routes, targets } = routing;

/**
 * Resolve a manifest target's `{i18n>key}` title to the exact expected `<h1>` text.
 *
 * @param {string} targetName
 * @returns {string}
 */
function expectedTargetTitle(targetName) {
	const raw = targets[targetName]?.title ?? "";
	const match = raw.match(/^\{i18n>(.+)\}$/);
	return match ? t(match[1]) : raw;
}

test.describe("demo-app routes and navigation", () => {
	test("Overview navigates to a demo view, returns via Back button, and falls back on unknown hash", async ({
		page,
		ui5,
	}) => {
		await ui5.open();

		await ui5.expectPageTitle(t("appTitle"));
		const barcodeTitle = t("barcode.pageTitle");
		const barcodeItem = page
			.getByRole("listitem")
			.filter({ has: page.getByText(barcodeTitle, { exact: true }) })
			.first();
		await expect(barcodeItem).toBeVisible();

		await barcodeItem.click();
		await ui5.waitForUI5();
		await ui5.expectPageTitle(barcodeTitle);

		await ui5.goBack();
		await expect(barcodeItem).toBeVisible();

		// Unknown hash falls back to Overview (bypassed target) and replaces the hash.
		await ui5.open("non-existent-route");
		await expect(page).not.toHaveURL(/non-existent-route/);
		await ui5.expectPageTitle(t("appTitle"));
	});

	for (const route of routes) {
		const label = route.pattern || "(overview)";
		const title = expectedTargetTitle(route.target);
		test(`route #${label} renders its own view without uncaught errors`, async ({
			page,
			ui5,
		}) => {
			await ui5.open(route.pattern);
			await ui5.expectPageTitle(title);

			const warnings = (await page.consoleMessages())
				.filter(
					(message) =>
						message.type() === "warning" && message.text().includes("sap.m.App#"),
				)
				.map((message) => message.text());
			expect(warnings).toEqual([]);
			const stack = await ui5
				.byId(`${rootView.id}--${config.controlId}`)
				.evaluate((element) => {
					/** @type {import("sap/m/App").default} */
					const app = globalThis.sap.ui
						.require("sap/ui/core/Element")
						.getElementById(element.id);
					return {
						pageCount: app.getPages().length,
						hasPrevious: !!app.getPreviousPage(),
						busy: app.getBusy(),
					};
				});
			expect(stack).toEqual({ pageCount: 1, hasPrevious: false, busy: false });
		});
	}
});
