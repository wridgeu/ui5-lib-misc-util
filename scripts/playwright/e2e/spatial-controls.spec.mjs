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
		const rotateBtn = selectedBar.getByRole("button", {
			name: t("cellGrid.rotate"),
			exact: true,
		});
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
		await expect(cells).not.toHaveCount(0);
	});

	test("CellGrid Nesting: renders live OData V2 trays and nested boxes", async ({ ui5 }) => {
		await ui5.open("gridvis-cellgrid-nesting");

		const cells = ui5.byId("nestingCellGrid").getByRole("listitem");
		await expect(cells.first()).toBeVisible();
		await expect(cells).not.toHaveCount(0);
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

	test("CompartmentGrid: renders compartments, selects on click, switches scenario, and drives 1x5 virtual light bar", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("gridvis-compartmentgrid");

		const grid = ui5.byId("demo-compartmentgrid-generic");
		const items = grid.getByRole("listitem");
		await expect(items.first()).toBeVisible();
		await items.first().click();
		await ui5.waitForUI5();
		await expect(items.first()).toHaveAttribute("aria-current", "true");

		await ui5.selectOption(
			"compartmentGridScenarioSelect",
			t("compartmentgrid.scenario.plain3x3"),
		);
		await expect(items).toHaveCount(9);

		// 1xN Virtual Pick/Put Light Bar: 5 slots, dual-operator mode, keyboard Enter confirm preserving focus, mode switch preserving state, and next step.
		const lightBar = ui5.byId("demo-compartmentgrid-lightbar");
		const lightBarItems = lightBar.getByRole("listitem");
		await expect(lightBarItems).toHaveCount(5);
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-opA"),
		).toHaveAttribute("data-compartmentgrid-key", "SLOT-3");

		// Clicking a dimmed slot leaves states untouched.
		await lightBar.locator('[data-compartmentgrid-key="SLOT-1"]').click();
		await ui5.waitForUI5();
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-done"),
		).toHaveCount(0);

		const modeSeg = ui5.byId("lightBarModeSegmented");
		await modeSeg
			.getByRole("option", { name: t("compartmentgrid.lightBarModeBoth"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-opA"),
		).toHaveAttribute("data-compartmentgrid-key", "SLOT-3");
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-opB"),
		).toHaveAttribute("data-compartmentgrid-key", "SLOT-5");

		// Confirm OP-A via keyboard Enter and verify focus stays on SLOT-3 and aria-current is NOT set.
		const slot3 = lightBar.locator('[data-compartmentgrid-key="SLOT-3"]');
		await slot3.focus();
		await page.keyboard.press("Enter");
		await ui5.waitForUI5();
		await expect(slot3).toHaveClass(/ui5MiscUtilCompartmentGridItem--lightbar-done/);
		await expect(slot3).not.toHaveAttribute("aria-current", "true");
		await expect(slot3).toBeFocused();

		// Switching mode to OP-A and back to Both preserves SLOT-3 confirmation.
		await modeSeg
			.getByRole("option", { name: t("compartmentgrid.lightBarModeOpA"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(slot3).toHaveClass(/ui5MiscUtilCompartmentGridItem--lightbar-done/);
		await modeSeg
			.getByRole("option", { name: t("compartmentgrid.lightBarModeBoth"), exact: true })
			.click();
		await ui5.waitForUI5();

		// Confirm OP-B via click -> both slots done and status reports all confirmed.
		const slot5 = lightBar.locator('[data-compartmentgrid-key="SLOT-5"]');
		await slot5.click();
		await ui5.waitForUI5();
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-done"),
		).toHaveCount(2);
		await expect(ui5.byId("lightBarStatus")).toContainText("All active puts confirmed");

		// Advancing to next step illuminates fresh slots (SLOT-1 for OP-A, SLOT-3 for OP-B).
		await page
			.getByRole("button", { name: t("compartmentgrid.lightBarNextStep"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-done"),
		).toHaveCount(0);
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-opA"),
		).toHaveAttribute("data-compartmentgrid-key", "SLOT-1");
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-opB"),
		).toHaveAttribute("data-compartmentgrid-key", "SLOT-3");

		// Reset returns to step 0 (SLOT-3 for OP-A, SLOT-5 for OP-B).
		await page
			.getByRole("button", { name: t("compartmentgrid.lightBarReset"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-opA"),
		).toHaveAttribute("data-compartmentgrid-key", "SLOT-3");
		await expect(
			lightBar.locator(".ui5MiscUtilCompartmentGridItem--lightbar-opB"),
		).toHaveAttribute("data-compartmentgrid-key", "SLOT-5");

		expect(consoleErrors).toEqual([]);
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

		const presentSwitch = page.getByRole("switch", {
			name: t("dynamicGrid.present"),
			exact: true,
		});
		await expect(presentSwitch).toBeVisible();
		await presentSwitch.click();
		await expect(page.getByText(t("dynamicgrid.absentNote"), { exact: true })).toBeVisible();
	});

	/** @param {import("@playwright/test").Page} page @param {import("./ui5-fixtures.mjs").Ui5Helpers} ui5 @param {string} selectLocalId @param {string} exactLabel */
	async function selectToolbarOption(page, ui5, selectLocalId, exactLabel) {
		const select = ui5.byId(selectLocalId);
		if (!(await select.isVisible())) {
			await ui5.byId("stackvisToolbar-overflowButton").click();
			await expect(select).toBeVisible();
		}
		await ui5.selectOption(selectLocalId, exactLabel);
		const popover = page.locator(".sapMOTAPopover");
		if (await popover.isVisible()) {
			await page.keyboard.press("Escape");
			await expect(popover).toBeHidden();
		}
	}

	test("Stackvis: 4-way synchronized rotation across Iso, Elevation, and Layer views", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("stackvis");

		const isoView = ui5.byId("stackIsoView");
		const layerView = ui5.byId("stackLayerView");
		const elevationView = ui5.byId("stackElevationView");
		const isoBadge = isoView.locator(".ui5MiscUtilStackView__annotation");
		const elevBaseLabel = elevationView.locator(
			".ui5MiscUtilStackBase .ui5MiscUtilStackView__annotation",
		);
		const rotateBtn = ui5.byId("stackvisRotateBtn");

		await expect(isoView.locator("svg")).toBeVisible();
		await expect(layerView).toBeHidden();
		await expect(elevationView.locator("svg")).toBeVisible();

		for (const [badge, elevLabel] of [
			["View: Front", "Front (1200 mm)"],
			["View: Right", "Right (800 mm)"],
			["View: Back", "Back (1200 mm)"],
			["View: Left", "Left (800 mm)"],
		]) {
			await expect(isoBadge).toHaveText(badge);
			await expect(elevBaseLabel).toHaveText(elevLabel);
			await rotateBtn.click();
		}
		await expect(isoBadge).toHaveText("View: Front");
		await expect(elevBaseLabel).toHaveText("Front (1200 mm)");

		await page.getByRole("option", { name: t("stackvis.modeLayer"), exact: true }).click();
		await expect(isoView).toBeHidden();
		await expect(layerView.locator("svg")).toBeVisible();

		const layerBaseLabels = layerView.locator(
			".ui5MiscUtilStackBase .ui5MiscUtilStackView__annotation",
		);
		await expect(layerBaseLabels).toHaveText(["Back", "Front (1200x800 mm)"]);

		await rotateBtn.click();
		await expect(layerBaseLabels).toHaveText(["Left", "Right (800x1200 mm)"]);
		await expect(elevBaseLabel).toHaveText("Right (800 mm)");
		expect(consoleErrors, `Unexpected console errors:\n${consoleErrors.join("\n")}`).toEqual(
			[],
		);
	});

	test("Stackvis: demo carriers z-order across all three views and unobstructed RollCage 2D elevation", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("stackvis");
		const isoView = ui5.byId("stackIsoView");
		const layerView = ui5.byId("stackLayerView");
		const elevationView = ui5.byId("stackElevationView");
		const sideBySide = [isoView, elevationView];

		for (const view of sideBySide) {
			await expect(view.locator(".ui5MiscUtilStackCarrier--front")).toHaveCount(0);
		}

		/** @param {import("@playwright/test").Locator} view @param {string} carrier */
		async function assertCarrierZOrder(view, carrier) {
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

		for (const [scenario, carrier] of [
			["stackvis.scenarioRollCage", "RollCage"],
			["stackvis.scenarioMeshBox", "MeshBox"],
			["stackvis.scenarioUld", "UldContour"],
		]) {
			await selectToolbarOption(page, ui5, "stackvisScenarioSelect", t(scenario));
			for (const view of sideBySide) {
				await assertCarrierZOrder(view, carrier);
			}
			if (carrier === "RollCage") {
				// 2D elevation front draws only outer left/right posts (0 rails) so boxes stay unobstructed
				await expect(
					elevationView.locator(
						'.ui5MiscUtilStackCarrier--front[data-carrier="RollCage"] .demoCarrier__post',
					),
				).toHaveCount(2);
				await expect(
					elevationView.locator(
						'.ui5MiscUtilStackCarrier--front[data-carrier="RollCage"] .demoCarrier__rail',
					),
				).toHaveCount(0);
				await expect(
					elevationView.locator(
						'.ui5MiscUtilStackCarrier--back[data-carrier="RollCage"] .demoCarrier__rail',
					),
				).toHaveCount(4);
				await expect(
					isoView.locator(
						'.ui5MiscUtilStackCarrier--front[data-carrier="RollCage"] .demoCarrier__rail',
					),
				).toHaveCount(4);

				// Also verify StackLayerView carrier z-order
				await page
					.getByRole("option", { name: t("stackvis.modeLayer"), exact: true })
					.click();
				await ui5.waitForUI5();
				await assertCarrierZOrder(layerView, "RollCage");
				await page
					.getByRole("option", { name: t("stackvis.modeIso"), exact: true })
					.click();
				await ui5.waitForUI5();
			}
		}

		await selectToolbarOption(page, ui5, "stackvisScenarioSelect", t("stackvis.scenarioEuro"));
		for (const view of sideBySide) {
			await expect(view.locator(".ui5MiscUtilStackCarrier--front")).toHaveCount(0);
		}
		expect(consoleErrors).toEqual([]);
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

	test("Stackvis: scenario switching updates SVG shapes, visual alerts, and height/volume/weight KPIs", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("stackvis");

		const isoView = ui5.byId("stackIsoView");
		const elevationView = ui5.byId("stackElevationView");
		const heightKpi = ui5.byId("stackvisMetricsHeight");
		const volumeKpi = ui5.byId("stackvisMetricsVolume");
		const weightKpi = ui5.byId("stackvisMetricsWeight");

		// Euro Pallet (default)
		await expect(isoView.locator("[data-stackvis-key]")).toHaveCount(8);
		await expect(elevationView.locator("[data-stackvis-key]")).toHaveCount(8);
		await expect(heightKpi).toContainText("1370 / 1514 mm (Max 1600 mm)");
		await expect(weightKpi).toContainText("132 / 157 kg (Max 1000 kg");

		// Mixed Shapes: custom ShrinkBundle renders strap lines
		await selectToolbarOption(page, ui5, "stackvisScenarioSelect", t("stackvis.scenarioMixed"));
		await expect(isoView.locator("[data-stackvis-key]")).toHaveCount(7);
		await expect(
			isoView.locator('[data-stackvis-key="BND-01"] .demoStackvisShrinkStrap'),
		).toHaveCount(2);
		await expect(
			elevationView.locator('[data-stackvis-key="BND-01"] .demoStackvisShrinkStrap'),
		).toHaveCount(2);
		await expect(heightKpi).toContainText("955 / 1099 mm");

		// Alerts: overhang + exceedsHeight contours
		await selectToolbarOption(
			page,
			ui5,
			"stackvisScenarioSelect",
			t("stackvis.scenarioAlerts"),
		);
		await expect(isoView.locator("[data-stackvis-key]")).toHaveCount(4);
		await expect(isoView.locator('[data-stackvis-key="B-102"]')).toHaveClass(
			/ui5MiscUtilStackItem--overhang/,
		);
		await expect(isoView.locator('[data-stackvis-key="B-301"]')).toHaveClass(
			/ui5MiscUtilStackItem--exceedsHeight/,
		);
		await expect(isoView.locator(".ui5MiscUtilStackMaxHeight--exceeded").first()).toBeVisible();
		await expect(
			elevationView.locator(".ui5MiscUtilStackMaxHeight--exceeded").first(),
		).toBeVisible();

		// ULD: sloped interior capacity (4.78 m³) + contour misfit error item
		await selectToolbarOption(page, ui5, "stackvisScenarioSelect", t("stackvis.scenarioUld"));
		await expect(isoView.locator("[data-stackvis-key]")).toHaveCount(15);
		await expect(isoView.locator('[data-stackvis-key="U-109"]')).toHaveClass(
			/ui5MiscUtilStackItem--error/,
		);
		await expect(volumeKpi).toContainText("4.78 m³");
		await expect(weightKpi).toContainText("Max 1588 kg");
		expect(consoleErrors).toEqual([]);
	});

	test("Stackvis: maxHeightMode Load vs Total flips threshold violation contours in MeshBox", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("stackvis");

		const isoView = ui5.byId("stackIsoView");
		const elevationView = ui5.byId("stackElevationView");
		const isoPill = isoView.locator(".ui5MiscUtilStackMaxHeight__label");
		const elevPill = elevationView.locator(".ui5MiscUtilStackMaxHeight__label");
		const heightKpi = ui5.byId("stackvisMetricsHeight");

		// MeshBox: totalHeight 700, baseHeight 144, maxHeight 800 -> fits in Load (700 <= 800), exceeds in Total (844 > 800)
		await selectToolbarOption(
			page,
			ui5,
			"stackvisScenarioSelect",
			t("stackvis.scenarioMeshBox"),
		);
		await expect(isoPill).toHaveText("Max 800 mm");
		await expect(elevPill).toHaveText("Max 800 mm");
		await expect(isoView.locator(".ui5MiscUtilStackMaxHeight--exceeded")).toHaveCount(0);
		await expect(isoView.locator(".ui5MiscUtilStackItem--exceedsHeight")).toHaveCount(0);
		await expect(elevationView.locator(".ui5MiscUtilStackItem--exceedsHeight")).toHaveCount(0);
		await expect(heightKpi).toContainText("700 / 844 mm (Max 800 mm)");

		await selectToolbarOption(
			page,
			ui5,
			"stackvisHeightModeSelect",
			t("stackvis.heightModeTotal"),
		);
		await expect(isoPill).toHaveText("Max 800 mm (total)");
		await expect(elevPill).toHaveText("Max 800 mm (total)");
		await expect(isoView.locator(".ui5MiscUtilStackMaxHeight--exceeded").first()).toBeVisible();
		await expect(
			elevationView.locator(".ui5MiscUtilStackMaxHeight--exceeded").first(),
		).toBeVisible();
		await expect(isoView.locator(".ui5MiscUtilStackItem--exceedsHeight")).toHaveCount(3);
		await expect(elevationView.locator(".ui5MiscUtilStackItem--exceedsHeight")).toHaveCount(3);
		await expect(heightKpi).toContainText("700 / 844 mm (Max 800 mm total)");

		await selectToolbarOption(
			page,
			ui5,
			"stackvisHeightModeSelect",
			t("stackvis.heightModeLoad"),
		);
		await expect(isoPill).toHaveText("Max 800 mm");
		await expect(isoView.locator(".ui5MiscUtilStackMaxHeight--exceeded")).toHaveCount(0);
		await expect(isoView.locator(".ui5MiscUtilStackItem--exceedsHeight")).toHaveCount(0);
		expect(consoleErrors).toEqual([]);
	});

	test("Stackvis: layer focus sync via elevation band click and keyboard roving tabindex", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("stackvis");

		const isoView = ui5.byId("stackIsoView");
		const layerView = ui5.byId("stackLayerView");
		const elevationView = ui5.byId("stackElevationView");
		const allLayersBtn = ui5.byId("stackvisAllLayersBtn");

		await expect(allLayersBtn).toBeDisabled();
		await expect(isoView.locator(".ui5MiscUtilStackItem--dimmed")).toHaveCount(0);

		// Click band L2 pill in the unobstructed left gutter
		await elevationView
			.locator('[data-stackvis-band-layer="2"] .ui5MiscUtilStackElevation__bandPill')
			.click();
		await ui5.waitForUI5();

		await expect(elevationView.locator('[data-stackvis-band-layer="2"]')).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expect(isoView.locator(".ui5MiscUtilStackItem--dimmed")).toHaveCount(5);
		await expect(
			elevationView.locator(".ui5MiscUtilStackView__dimmedGroup [data-stackvis-key]"),
		).toHaveCount(5);
		await expect(allLayersBtn).toBeEnabled();

		// Switch to Top 2D: shows L1 underlay and only the 3 L2 items
		await page.getByRole("option", { name: t("stackvis.modeLayer"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(layerView.locator(".ui5MiscUtilStackLayer__underlay")).toBeVisible();
		await expect(layerView.locator("[data-stackvis-key]")).toHaveCount(3);

		// Return to Iso 3D and reset to All Layers
		await page.getByRole("option", { name: t("stackvis.modeIso"), exact: true }).click();
		await ui5.waitForUI5();
		await allLayersBtn.click();
		await ui5.waitForUI5();
		await expect(allLayersBtn).toBeDisabled();
		await expect(isoView.locator(".ui5MiscUtilStackItem--dimmed")).toHaveCount(0);

		// Keyboard roving tabindex on elevation layer bands
		const band1 = elevationView.locator('[data-stackvis-band-layer="1"]');
		const band2 = elevationView.locator('[data-stackvis-band-layer="2"]');
		const band3 = elevationView.locator('[data-stackvis-band-layer="3"]');
		await expect(band1).toHaveAttribute("tabindex", "0");
		await band1.press("ArrowUp");
		await expect(band2).toHaveAttribute("tabindex", "0");
		await expect(band1).toHaveAttribute("tabindex", "-1");
		await expect(band2).toBeFocused();

		await page.keyboard.press("Enter");
		await ui5.waitForUI5();
		await expect(band2).toHaveAttribute("aria-pressed", "true");
		await expect(isoView.locator(".ui5MiscUtilStackItem--dimmed")).toHaveCount(5);
		await expect(band2).toBeFocused();

		await page.keyboard.press("ArrowUp");
		await expect(band3).toBeFocused();
		await page.keyboard.press("Space");
		await ui5.waitForUI5();
		await expect(band3).toHaveAttribute("aria-pressed", "true");
		await expect(isoView.locator(".ui5MiscUtilStackItem--dimmed")).toHaveCount(7);

		// Space again toggles back to all layers
		await page.keyboard.press("Space");
		await ui5.waitForUI5();
		await expect(band3).toHaveAttribute("aria-pressed", "false");
		await expect(isoView.locator(".ui5MiscUtilStackItem--dimmed")).toHaveCount(0);
		await expect(allLayersBtn).toBeDisabled();

		// Home/End jump to first/last band and direct focus syncs tabindex via onfocusin
		await page.keyboard.press("Home");
		await expect(band1).toBeFocused();
		await expect(band1).toHaveAttribute("tabindex", "0");
		await page.keyboard.press("End");
		await expect(band3).toBeFocused();
		await expect(band3).toHaveAttribute("tabindex", "0");
		await band2.focus();
		await expect(band2).toHaveAttribute("tabindex", "0");
		await expect(band3).toHaveAttribute("tabindex", "-1");
		expect(consoleErrors).toEqual([]);
	});

	test("Stackvis: item selection syncs across all views via pointer click and keyboard navigation", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("stackvis");

		const isoView = ui5.byId("stackIsoView");
		const layerView = ui5.byId("stackLayerView");
		const elevationView = ui5.byId("stackElevationView");

		// Default selected item C-202
		await expect(isoView.locator('[data-stackvis-key="C-202"]')).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await expect(elevationView.locator('[data-stackvis-key="C-202"]')).toHaveAttribute(
			"aria-selected",
			"true",
		);

		// Pointer click on top-most C-301 syncs across Iso, Elevation, and Layer views
		await isoView.locator('[data-stackvis-key="C-301"]').click();
		await ui5.waitForUI5();
		await expect(isoView.locator('[data-stackvis-key="C-301"]')).toHaveClass(
			/ui5MiscUtilStackItem--selected/,
		);
		await expect(elevationView.locator('[data-stackvis-key="C-301"]')).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await expect(isoView.locator('[data-stackvis-key="C-202"]')).toHaveAttribute(
			"aria-selected",
			"false",
		);

		await page.getByRole("option", { name: t("stackvis.modeLayer"), exact: true }).click();
		await ui5.waitForUI5();
		// Top 2D defaults to Layer 1 when activeLayer was 0; switch to All Layers to inspect L3's C-301
		await ui5.byId("stackvisAllLayersBtn").click();
		await ui5.waitForUI5();
		await expect(layerView.locator('[data-stackvis-key="C-301"]')).toHaveAttribute(
			"aria-selected",
			"true",
		);

		// Keyboard roving tabindex + Enter selection + Space toggle-off
		await page.getByRole("option", { name: t("stackvis.modeIso"), exact: true }).click();
		const c301 = isoView.locator('[data-stackvis-key="C-301"]');
		await c301.press("ArrowRight");

		const activeItem = isoView.locator('[data-stackvis-key][tabindex="0"]');
		await expect(activeItem).not.toHaveAttribute("data-stackvis-key", "C-301");
		const nextKey = await activeItem.getAttribute("data-stackvis-key");
		expect(nextKey).toBeTruthy();

		await page.keyboard.press("Enter");
		await expect(isoView.locator(`[data-stackvis-key="${nextKey}"]`)).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await expect(elevationView.locator(`[data-stackvis-key="${nextKey}"]`)).toHaveAttribute(
			"aria-selected",
			"true",
		);

		await page.keyboard.press("Space");
		await expect(isoView.locator(".ui5MiscUtilStackItem--selected")).toHaveCount(0);
		await expect(elevationView.locator(".ui5MiscUtilStackItem--selected")).toHaveCount(0);
		expect(consoleErrors, `Unexpected console errors:\n${consoleErrors.join("\n")}`).toEqual(
			[],
		);
	});

	test("Stackvis: label modes, category coloring, ULD spanning-layer continuation, and pill bounds", async ({
		page,
		ui5,
		consoleErrors,
	}) => {
		await ui5.open("stackvis");

		const isoView = ui5.byId("stackIsoView");
		const layerView = ui5.byId("stackLayerView");
		const elevationView = ui5.byId("stackElevationView");

		// Color Mode = Packaging Category applies --cat-* classes
		await selectToolbarOption(
			page,
			ui5,
			"stackvisColorModeSelect",
			t("stackvis.colorCategory"),
		);
		await expect(isoView.locator('[data-stackvis-key="C-101"]')).toHaveClass(
			/ui5MiscUtilStackItem--cat-carton/,
		);

		// Labels = Never hides all labels; Labels = Always shows all 8 item labels in both views
		await selectToolbarOption(page, ui5, "stackvisLabelsSelect", t("stackvis.labelsNever"));
		await expect(isoView.locator(".ui5MiscUtilStackItem__label")).toHaveCount(0);
		await expect(elevationView.locator(".ui5MiscUtilStackItem__label")).toHaveCount(0);

		await selectToolbarOption(page, ui5, "stackvisLabelsSelect", t("stackvis.labelsAlways"));
		await expect(isoView.locator(".ui5MiscUtilStackItem__label")).toHaveCount(8);
		await expect(elevationView.locator(".ui5MiscUtilStackItem__label")).toHaveCount(8);

		await selectToolbarOption(page, ui5, "stackvisLabelsSelect", t("stackvis.labelsAuto"));

		// ULD L2 focus: tall crate U-107 (spanning L1-L2) stays un-dimmed in Iso and marked --continued in Top 2D
		await selectToolbarOption(page, ui5, "stackvisScenarioSelect", t("stackvis.scenarioUld"));
		await elevationView
			.locator('[data-stackvis-band-layer="2"] .ui5MiscUtilStackElevation__bandPill')
			.click();
		await ui5.waitForUI5();
		await expect(isoView.locator('[data-stackvis-key="U-107"]')).not.toHaveClass(
			/ui5MiscUtilStackItem--dimmed/,
		);
		await page.getByRole("option", { name: t("stackvis.modeLayer"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(layerView.locator('[data-stackvis-key="U-107"]')).toHaveClass(
			/ui5MiscUtilStackItem--continued/,
		);

		// Max-height pill stays strictly inside SVG viewBox bounds in Elevation
		const pillInBounds = await elevationView.locator("svg").evaluate((svg) => {
			if (!(svg instanceof SVGSVGElement)) return false;
			const vb = svg.viewBox.baseVal;
			const pill = svg.querySelector(".ui5MiscUtilStackMaxHeight__pill");
			if (!pill) return false;
			const x = Number(pill.getAttribute("x"));
			const y = Number(pill.getAttribute("y"));
			const w = Number(pill.getAttribute("width"));
			const h = Number(pill.getAttribute("height"));
			return x >= 0 && y >= 0 && x + w <= vb.width + 0.5 && y + h <= vb.height + 0.5;
		});
		expect(pillInBounds).toBe(true);
		expect(consoleErrors).toEqual([]);
	});
});
