import { expect, t, test } from "./ui5-fixtures.mjs";

test.describe("Packstation & Actions end-to-end scenarios", () => {
	test("EWM Packstation: scan source tote, create shipping HU, pick active EAN into CellGrid, and inspect summary", async ({
		page,
		ui5,
	}) => {
		await ui5.open("ewm-packstation");

		const sourceGrid = ui5.byId("sourceHuCompartmentGrid");
		await expect(sourceGrid).toBeHidden();

		// Quick-scan Tote 1 against live OData V2 mockserver (API_EWM_PACKSTATION).
		await page.getByRole("button", { name: t("ewmPackstation.tryTote1"), exact: true }).click();
		await ui5.waitForUI5();

		await expect(sourceGrid).toBeVisible();
		await expect(sourceGrid.getByRole("listitem")).toHaveCount(6);
		await expect(page.getByText("HU-TOTE-1710-01").first()).toBeVisible();

		// Create a shipping HU via the dialog.
		const createHuLabel = t("ewmPackstation.btnCreateHu");
		await page.getByRole("button", { name: createHuLabel, exact: true }).first().click();
		await ui5.waitForUI5();

		const dialog = page.getByRole("dialog", { name: t("ewmPackstation.createDialogTitle") });
		await expect(dialog).toBeVisible();
		await dialog
			.getByRole("button", { name: t("ewmPackstation.createDialogConfirm"), exact: true })
			.click();
		await ui5.waitForUI5();

		const destGrid = ui5.byId("shippingHuCellGrid");
		await expect(destGrid).toBeVisible();

		// Pick active EAN -> packed item renders in CellGrid as a listitem.
		await page.getByRole("button", { name: t("ewmPackstation.tryActiveEan"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(destGrid.getByRole("listitem")).toHaveCount(1);

		// Switch destination panel between Summary and Layout modes (SegmentedButton uses role="option").
		await page.getByRole("option", { name: t("ewmPackstation.viewSummary"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(destGrid).toBeHidden();
		await page.getByRole("option", { name: t("ewmPackstation.viewLayout"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(destGrid).toBeVisible();

		// Scanning an unknown HU surfaces an error without crashing.
		await page.getByRole("button", { name: t("ewmPackstation.tryMissing"), exact: true }).click();
		await ui5.waitForUI5();
	});

	test("Packstation: open, locked, and unknown warehouse orders against live OData V2 mockserver", async ({
		page,
		ui5,
	}) => {
		await ui5.open("packstation");

		// Open WO 1000001: sample button fills & focuses scanner, Enter submits.
		await page.getByRole("button", { name: t("packstation.tryOpen"), exact: true }).click();
		await page.keyboard.press("Enter");
		await ui5.waitForUI5();
		const openDialog = page.getByRole("dialog");
		await expect(openDialog).toBeVisible();
		await page.keyboard.press("Escape");
		await ui5.waitForUI5();
		await expect(openDialog).toBeHidden();

		// Locked WO 1000091 and unknown WO 1000999 surface dialogs/errors cleanly.
		for (const key of ["packstation.tryLocked", "packstation.tryMissing"]) {
			await page.getByRole("button", { name: t(key), exact: true }).click();
			await page.keyboard.press("Enter");
			await ui5.waitForUI5();
			const feedbackDialog = page.getByRole("dialog").or(page.getByRole("alertdialog"));
			if (await feedbackDialog.first().isVisible()) {
				await page.keyboard.press("Escape");
				await ui5.waitForUI5();
			}
		}
	});

	test("Actions: derived action availability transitions through Open HU -> Pack -> Weigh -> Close -> Print", async ({
		page,
		ui5,
	}) => {
		await ui5.open("actions");

		const openHuBtn = page.getByRole("button", { name: t("actions.openHu"), exact: true });
		const packBtn = page.getByRole("button", { name: t("actions.packItem"), exact: true });
		const weighBtn = page.getByRole("button", { name: t("actions.weighHu"), exact: true });
		const closeBtn = page.getByRole("button", { name: t("actions.closeHu"), exact: true });
		const printBtn = page.getByRole("button", { name: t("actions.printLabel"), exact: true });

		// Select Crate so Weigh HU is required and enabled during packing.
		await ui5.selectOption("packagingTypeSelect", t("actions.crate"));

		await expect(openHuBtn).toBeEnabled();
		await expect(packBtn).toBeDisabled();

		await openHuBtn.click();
		await ui5.waitForUI5();
		await expect(openHuBtn).toBeDisabled();
		await expect(packBtn).toBeEnabled();

		for (let i = 0; i < 5; i++) {
			if (await packBtn.isDisabled()) break;
			await packBtn.click();
			await ui5.waitForUI5();
		}
		await expect(packBtn).toBeDisabled();
		await expect(weighBtn).toBeEnabled();

		await weighBtn.click();
		await ui5.waitForUI5();

		await closeBtn.click();
		await ui5.waitForUI5();
		await expect(printBtn).toBeEnabled();

		await printBtn.click();
		await ui5.waitForUI5();
	});
});
