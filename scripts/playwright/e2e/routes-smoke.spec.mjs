import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, t, test } from "./ui5-fixtures.mjs";

const MANIFEST_PATH = resolve(
	import.meta.dirname,
	"../../../packages/demo-app/webapp/manifest.json",
);
const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
const routes = manifest["sap.ui5"].routing.routes;

test.describe("demo-app routes and navigation", () => {
	test("Overview navigates to a demo view, returns via Back button, and falls back on unknown hash", async ({
		page,
		ui5,
	}) => {
		await ui5.open();

		await expect(page.getByRole("heading", { level: 1, name: t("appTitle") })).toBeVisible();
		const barcodeTitle = t("barcode.pageTitle");
		const barcodeItem = page
			.getByRole("listitem")
			.filter({ has: page.getByText(barcodeTitle, { exact: true }) })
			.first();
		await expect(barcodeItem).toBeVisible();

		await barcodeItem.click();
		await ui5.waitForUI5();
		await expect(page.getByRole("heading", { level: 1, name: barcodeTitle })).toBeVisible();

		await page.getByRole("button", { name: "Back", exact: true }).click();
		await ui5.waitForUI5();
		await expect(barcodeItem).toBeVisible();

		// Unknown hash falls back to Overview (bypassed target).
		await ui5.open("non-existent-route");
		await expect(barcodeItem).toBeVisible();
	});

	for (const route of routes) {
		const label = route.pattern || "(overview)";
		test(`route #${label} boots cleanly without uncaught errors`, async ({ page, ui5 }) => {
			await ui5.open(route.pattern);
			await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
		});
	}
});
