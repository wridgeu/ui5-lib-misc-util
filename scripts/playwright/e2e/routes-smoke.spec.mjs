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
const initial = routes.find((/** @type {{pattern: string}} */ route) => route.pattern === "");
const unknownRoute = { pattern: "non-existent-route", target: initial.target };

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
	test("a delayed initial route shows the native busy indicator until the view is ready", async ({
		page,
		ui5,
	}) => {
		const filename = `${targets[initial.target].name}.view.${config.viewType.toLowerCase()}`;
		const requested = Promise.withResolvers();
		const release = Promise.withResolvers();
		await page.route(
			(url) => url.pathname.endsWith(`/${filename}`),
			async (route) => {
				requested.resolve(undefined);
				await release.promise;
				await route.continue();
			},
			{ times: 1 },
		);
		const host = ui5.byId(`${rootView.id}--pageHost`);
		const opening = ui5.open();
		try {
			await Promise.race([requested.promise, opening]);
			await expect(host).toHaveAttribute("aria-busy", "true");
			await expect(host.getByRole("progressbar")).toBeVisible();
		} finally {
			release.resolve(undefined);
			await opening;
		}
		await ui5.expectPageTitle(expectedTargetTitle(initial.target));
		await expect(host.getByRole("progressbar")).toHaveCount(0);
	});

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

		// A warm redirect also replaces the unknown hash.
		await ui5.open(unknownRoute.pattern);
		await expect(page).not.toHaveURL((url) => url.hash.includes(unknownRoute.pattern));
		await ui5.expectPageTitle(t("appTitle"));
	});

	for (const route of [...routes, unknownRoute]) {
		const label = route.pattern || "(overview)";
		const title = expectedTargetTitle(route.target);
		const name =
			route === unknownRoute
				? `route #${label} redirects to the overview once on cold start`
				: `route #${label} renders its own view without uncaught errors`;
		test(name, async ({ page, ui5 }) => {
			await ui5.open(route.pattern);
			if (route === unknownRoute) {
				await expect(page).not.toHaveURL((url) => url.hash.includes(route.pattern));
				const history = await page.evaluate(() =>
					window.navigation.entries().map((entry) => entry.url),
				);
				expect(history).not.toContainEqual(expect.stringContaining(route.pattern));
			}
			await ui5.expectPageTitle(title);

			const stack = await ui5
				.byId(`${rootView.id}--${config.controlId}`)
				.evaluate((element) => {
					/** @type {import("sap/m/App").default} */
					const app = globalThis.sap.ui
						.require("sap/ui/core/Element")
						.getElementById(element.id);
					const pageHost = /** @type {import("sap/ui/core/Control").default} */ (
						app.getParent()
					);
					const root = app.getCurrentPage();
					app.back();
					app.backToTop();
					return {
						pageCount: app.getPages().length,
						hasPrevious: !!app.getPreviousPage(),
						atRoot: !!root && root === app.getCurrentPage(),
						busy: app.getBusy() || pageHost.getBusy(),
					};
				});
			expect(stack).toEqual({ pageCount: 1, hasPrevious: false, atRoot: true, busy: false });
			const warnings = (await page.consoleMessages())
				.filter(
					(message) =>
						message.type() === "warning" && message.text().includes("sap.m.App#"),
				)
				.map((message) => message.text());
			expect(warnings).toEqual([]);
		});
	}
});
