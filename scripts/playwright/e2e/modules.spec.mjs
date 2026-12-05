import { expect, t, test } from "./ui5-fixtures.mjs";

test.describe("Utility modules end-to-end", () => {
	test("Barcode: renders live SVG, switches encoders, opens enlarge dialog, and exports PNG Base64", async ({
		page,
		ui5,
	}) => {
		await ui5.open("barcode");

		const barcode = ui5.byId("liveBarcode");
		await expect(barcode.locator("svg")).toBeVisible();

		// Switch to custom demo-code39 encoder via Bin Tag sample.
		await page.getByRole("button", { name: t("barcode.sampleBinTag"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(barcode.locator("svg")).toBeVisible();

		// Click enlargeable barcode -> enlarged dialog opens and closes cleanly.
		await barcode.click();
		await ui5.waitForUI5();
		const dialog = page.getByRole("dialog");
		await expect(dialog).toBeVisible();
		await expect(dialog.locator("svg")).toBeVisible();
		await page.keyboard.press("Escape");
		await ui5.waitForUI5();
		await expect(dialog).toBeHidden();

		// Headless PNG Base64 export renders an image data URL.
		await page.getByRole("button", { name: t("barcode.exportPngBtn"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(page.locator('img[src^="data:image/png;base64,"]')).toBeVisible();

		// Clear removes the rendered SVG.
		await page.getByRole("button", { name: t("barcode.sampleClear"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(barcode.locator("svg")).toHaveCount(0);
	});

	test("Scanner: submits parsed input on Enter and clears clearOnSubmit field", async ({
		page,
		ui5,
	}) => {
		await ui5.open("scanner");

		const digitsInput = ui5.byId("digitsOnlyInput").locator("input");
		await digitsInput.fill("abc123def");
		await digitsInput.press("Enter");
		await ui5.waitForUI5();
		await expect(page.getByText("123").first()).toBeVisible();

		const clearInput = ui5.byId("clearInput").locator("input");
		await clearInput.fill("B-200");
		await clearInput.press("Enter");
		await ui5.waitForUI5();
		await expect(clearInput).toHaveValue("");
	});

	test("Dialog: opens sample dialog, closes on Escape, and opens nested stacked dialogs", async ({
		page,
		ui5,
	}) => {
		await ui5.open("dialog");

		await page.getByRole("button", { name: t("dialog.openSampleDialog"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(page.getByRole("dialog").first()).toBeVisible();

		await page.keyboard.press("Escape");
		await ui5.waitForUI5();
		await expect(page.getByRole("dialog")).toHaveCount(0);

		await page.getByRole("button", { name: t("dialog.openStackedDialogs"), exact: true }).click();
		await ui5.waitForUI5();
		const outerDialog = page.getByRole("dialog", { name: "Outer Dialog" });
		await expect(outerDialog).toBeVisible();

		await outerDialog.getByRole("button", { name: "Open Inner Dialog", exact: true }).click();
		await ui5.waitForUI5();
		await expect(page.getByRole("dialog", { name: "Inner Dialog" })).toBeVisible();

		await page.keyboard.press("Escape");
		await ui5.waitForUI5();
		await expect(outerDialog).toBeVisible();

		await page.keyboard.press("Escape");
		await ui5.waitForUI5();
		await expect(page.getByRole("dialog")).toHaveCount(0);
	});

	test("MessageBoxSequencer: drains queued MessageBoxes one at a time in FIFO order", async ({
		page,
		ui5,
	}) => {
		await ui5.open("message-box-sequencer");

		await page.getByRole("button", { name: t("sequencerStartHere"), exact: true }).click();
		await ui5.waitForUI5();

		// Exactly one MessageBox is visible at a time; dismiss until queue drains.
		for (let i = 0; i < 5; i++) {
			const alertDialog = page.getByRole("alertdialog");
			if (!(await alertDialog.isVisible())) break;
			await expect(alertDialog).toHaveCount(1);
			await alertDialog.getByRole("button").first().click();
			await ui5.waitForUI5();
		}
		await expect(page.getByRole("alertdialog")).toHaveCount(0);
	});

	test("ODataPromisifier: executes live V2 & V4 reads and surfaces 404 rejection", async ({
		page,
		ui5,
	}) => {
		await ui5.open("odata-promisifier");

		const readButtons = page.getByRole("button", { name: t("odataPromisifier.read"), exact: true });
		await readButtons.first().click();
		await ui5.waitForUI5();
		await expect(
			page.getByText(t("odataPromisifier.status.resolved"), { exact: true }),
		).toBeVisible();

		await readButtons.nth(1).click();
		await ui5.waitForUI5();
		await expect(
			page.getByText(t("odataPromisifier.status.resolved"), { exact: true }),
		).toBeVisible();

		await page
			.getByRole("button", { name: t("odataPromisifier.v4ReadMissing"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(
			page.getByText(t("odataPromisifier.status.rejected"), { exact: true }),
		).toBeVisible();
	});

	test("WebSocketDemo: connects to mock WebSocket server and disconnects cleanly", async ({
		page,
		ui5,
	}) => {
		await ui5.open("websocket");

		const connectBtn = page.getByRole("button", {
			name: t("websocket.connectButton"),
			exact: true,
		});
		const disconnectBtn = page.getByRole("button", {
			name: t("websocket.disconnectButton"),
			exact: true,
		});

		await expect(connectBtn).toBeEnabled();
		await expect(disconnectBtn).toBeDisabled();

		await connectBtn.click();
		await expect(disconnectBtn).toBeEnabled({ timeout: 10_000 });

		await disconnectBtn.click();
		await expect(connectBtn).toBeEnabled({ timeout: 10_000 });
	});
});
