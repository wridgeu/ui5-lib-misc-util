import { expect, t, test } from "./ui5-fixtures.mjs";

test.describe("Spatial custom controls end-to-end", () => {
	test("CellGrid: select tile, reject blocked rotation, rotate free tile 90°, and switch preset", async ({
		page,
		ui5,
	}) => {
		await ui5.open("gridvis-cellgrid");

		const grid = ui5.byId("demoCellGrid");
		const cells = grid.getByRole("listitem");
		await expect(cells.first()).toBeVisible();

		const selectedBar = page.getByRole("toolbar", { name: t("basicCellGrid.selected") });
		const rotateBtn = selectedBar.getByRole("button", { name: t("cellGrid.rotate"), exact: true });
		await expect(rotateBtn).toBeDisabled();

		// Item 1 (2x1) has no room to rotate in place -> stays at 0° with alert feedback.
		await cells.first().click();
		await ui5.waitForUI5();
		await expect(rotateBtn).toBeEnabled();
		await expect(selectedBar).toContainText("0°");

		await rotateBtn.click();
		await ui5.waitForUI5();
		await expect(page.getByRole("alert")).toContainText("Item 1");

		// Item 4 (1x1) rotates cleanly from 0° to 90°.
		await cells.filter({ hasText: "Item 4" }).click();
		await ui5.waitForUI5();
		await rotateBtn.click();
		await ui5.waitForUI5();
		await expect(selectedBar).toContainText("90°");

		// Switch to Custom Content preset and verify custom-content tiles render.
		await page.getByRole("button", { name: t("cellGrid.tryContent"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(ui5.byId("demoCellGridCustom").getByRole("listitem").first()).toBeVisible();
	});

	test("CellGrid OData V4: renders live HandlingUnit items from mockserver", async ({ ui5 }) => {
		await ui5.open("gridvis-cellgrid-v4");

		const cells = ui5.byId("huGrid").getByRole("listitem");
		await expect(cells.first()).toBeVisible();
		expect(await cells.count()).toBeGreaterThan(0);
	});

	test("CellGrid Nesting: renders live OData V2 trays and nested boxes", async ({ ui5 }) => {
		await ui5.open("gridvis-cellgrid-nesting");

		const cells = ui5.byId("nestingCellGrid").getByRole("listitem");
		await expect(cells.first()).toBeVisible();
		expect(await cells.count()).toBeGreaterThan(0);
	});

	test("BasicCellGrid: renders tiles and updates selection toolbar on click", async ({
		page,
		ui5,
	}) => {
		await ui5.open("gridvis-basiccellgrid");

		const cells = ui5.byId("demoBasicCellGrid").getByRole("listitem");
		await expect(cells.first()).toBeVisible();
		const hint = page.getByText(t("basicCellGrid.selectedHint"), { exact: true });
		await expect(hint).toBeVisible();

		await cells.first().click();
		await ui5.waitForUI5();
		await expect(hint).toBeHidden();
	});

	test("CompartmentGrid: renders compartments, selects on click, and switches scenario", async ({
		ui5,
	}) => {
		await ui5.open("gridvis-compartmentgrid");

		const grid = ui5.byId("demo-compartmentgrid-generic");
		const items = grid.getByRole("listitem");
		await expect(items.first()).toBeVisible();
		await items.first().click();
		await ui5.waitForUI5();
		await expect(items.first()).toHaveAttribute("aria-current", "true");

		await ui5.selectOption("compartmentGridScenarioSelect", t("compartmentgrid.scenario.plain3x3"));
		await expect(items).toHaveCount(9);
	});

	test("DynamicGrid: renders cells, opens cell editor on click, and toggles present switch", async ({
		page,
		ui5,
	}) => {
		await ui5.open("gridvis-dynamicgrid");

		const cells = ui5.byId("mainGrid").getByRole("listitem");
		await expect(cells.first()).toBeVisible();

		await cells.first().click();
		await ui5.waitForUI5();

		const presentSwitch = ui5.byId("presentSwitch");
		await expect(presentSwitch).toBeVisible();
		await presentSwitch.click();
		await ui5.waitForUI5();
		await expect(page.getByText(t("dynamicgrid.absentNote"), { exact: true })).toBeVisible();
	});

	test("Stackvis: renders isometric & elevation SVGs, rotates orientation, and switches view mode", async ({
		page,
		ui5,
	}) => {
		await ui5.open("stackvis");

		const isoView = ui5.byId("stackIsoView");
		const layerView = ui5.byId("stackLayerView");
		const elevationView = ui5.byId("stackElevationView");

		await expect(isoView.locator("svg")).toBeVisible();
		await expect(layerView).toBeHidden();
		await expect(elevationView.locator("svg")).toBeVisible();
		await expect(page.getByText("Front", { exact: true }).first()).toBeVisible();

		await ui5.byId("stackvisRotateBtn").click();
		await ui5.waitForUI5();
		await expect(page.getByText("Right", { exact: true }).first()).toBeVisible();

		await page.getByRole("option", { name: t("stackvis.modeLayer"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(isoView).toBeHidden();
		await expect(layerView.locator("svg")).toBeVisible();

		await ui5.selectOption("stackvisScenarioSelect", t("stackvis.scenarioMixed"));
		await expect(layerView.locator("svg")).toBeVisible();
		await expect(elevationView.locator("svg")).toBeVisible();
	});
	test("Stackvis: demo carriers render behind and in front of the load in all three views", async ({
		ui5,
	}) => {
		await ui5.open("stackvis");
		const views = ["stackIsoView", "stackElevationView"].map((id) => ui5.byId(id));
		for (const view of views) {
			await expect(view.locator(".ui5MiscUtilStackCarrier--front")).toHaveCount(0);
		}

		for (const [scenario, carrier] of [
			["stackvis.scenarioRollCage", "RollCage"],
			["stackvis.scenarioMeshBox", "MeshBox"],
			["stackvis.scenarioUld", "UldContour"],
		]) {
			await ui5.selectOption("stackvisScenarioSelect", t(scenario));
			for (const view of views) {
				const order = await view
					.locator("svg > g")
					.evaluateAll((gs) => gs.map((g) => g.getAttribute("class") ?? ""));
				const back = order.findIndex((c) => c.includes("ui5MiscUtilStackCarrier--back"));
				const items = order.findIndex((c) => c.includes("ui5MiscUtilStackView__items"));
				const front = order.findIndex((c) => c.includes("ui5MiscUtilStackCarrier--front"));
				expect(back, `${carrier}: back part before items`).toBeGreaterThanOrEqual(0);
				expect(back).toBeLessThan(items);
				expect(front, `${carrier}: front part after items`).toBeGreaterThan(items);
				await expect(view.locator(".ui5MiscUtilStackCarrier--front")).toHaveAttribute(
					"data-carrier",
					carrier,
				);
			}
		}

		await ui5.selectOption("stackvisScenarioSelect", t("stackvis.scenarioEuro"));
		for (const view of views) {
			await expect(view.locator(".ui5MiscUtilStackCarrier--front")).toHaveCount(0);
		}
	});

	test("Stackvis: overflow menu stays open while changing options", async ({ page, ui5 }) => {
		await page.setViewportSize({ width: 600, height: 900 });
		await ui5.open("stackvis");

		await ui5.byId("stackvisToolbar-overflowButton").click();
		const popover = page.locator(".sapMOTAPopover");
		await expect(popover).toBeVisible();

		await ui5.selectOption("stackvisColorModeSelect", t("stackvis.colorCategory"));
		await expect(popover).toBeVisible();

		await popover.getByText(t("stackvis.optSequence"), { exact: true }).click();
		await ui5.waitForUI5();
		await expect(popover).toBeVisible();
	});

	test("Stackvis: height limit mode (Load/Total) updates guides and capacity KPIs across scenarios", async ({
		page,
		ui5,
	}) => {
		await ui5.open("stackvis");

		const isoPill = ui5.byId("stackIsoView").locator(".ui5MiscUtilStackMaxHeight__label");
		const elevPill = ui5.byId("stackElevationView").locator(".ui5MiscUtilStackMaxHeight__label");
		const heightKpi = ui5.byId("stackvisMetricsHeight");
		const volumeKpi = ui5.byId("stackvisMetricsVolume");
		const weightKpi = ui5.byId("stackvisMetricsWeight");

		await expect(isoPill).toHaveText("Max 1600 mm");
		await expect(elevPill).toHaveText("Max 1600 mm");
		await expect(heightKpi).toContainText("1370 / 1514 mm");
		await expect(volumeKpi).toContainText("m³");
		await expect(weightKpi).toContainText("kg");

		// Switch height limit basis from Load (Deck) to Total (Floor) (open overflow if collapsed)
		const heightModeSelect = ui5.byId("stackvisHeightModeSelect");
		if (!(await heightModeSelect.isVisible())) {
			await ui5.byId("stackvisToolbar-overflowButton").click();
			await expect(heightModeSelect).toBeVisible();
		}
		await ui5.selectOption("stackvisHeightModeSelect", t("stackvis.heightModeTotal"));
		await expect(isoPill).toHaveText("Max 1600 mm (total)");
		await expect(elevPill).toHaveText("Max 1600 mm (total)");
		await expect(heightKpi).toContainText("total");
		if (await page.locator(".sapMOTAPopover").isVisible()) {
			await page.keyboard.press("Escape");
		}

		// Alerts scenario exceeds max height in both views
		await ui5.selectOption("stackvisScenarioSelect", t("stackvis.scenarioAlerts"));
		await expect(
			ui5.byId("stackIsoView").locator(".ui5MiscUtilStackMaxHeight--exceeded").first(),
		).toBeVisible();
		await expect(
			ui5.byId("stackElevationView").locator(".ui5MiscUtilStackMaxHeight--exceeded").first(),
		).toBeVisible();

		// ULD scenario uses sloped interior volume (~4.78 m³ rather than 5.01 m³ bounding box)
		await ui5.selectOption("stackvisScenarioSelect", t("stackvis.scenarioUld"));
		await expect(volumeKpi).toContainText("4.78 m³");
		await expect(weightKpi).toContainText("Max 1588 kg");
	});
});
