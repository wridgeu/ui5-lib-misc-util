import { expect, t, test } from "./ui5-fixtures.mjs";

function getGlobalMessageCount(page) {
	return page.evaluate(
		() =>
			new Promise((resolve, reject) => {
				globalThis.sap.ui.require(
					["sap/ui/core/Messaging"],
					(Messaging) => {
						const data = Messaging.getMessageModel().getData();
						resolve(Array.isArray(data) ? data.length : 0);
					},
					reject,
				);
			}),
	);
}

test.describe("Fiori Launchpad (FLP) compliance", () => {
	test("ShellUIService title, shell Back button, hidden page Back button, and FLP density inheritance", async ({
		page,
		ui5,
	}) => {
		await ui5.open();
		await ui5.expectPageTitle(t("appTitle"));

		// Verify FLP container is active and density class is owned by document.body,
		// not duplicated by the component's getContentDensityClass().
		const flpState = await page.evaluate(async () => {
			const hasUshell = Boolean(globalThis.sap?.ushell?.Container);
			const bodyHasDensity =
				document.body.classList.contains("sapUiSizeCompact") ||
				document.body.classList.contains("sapUiSizeCozy");
			const componentDensity = await new Promise((resolve, reject) => {
				globalThis.sap.ui.require(
					["sap/ui/core/ComponentRegistry"],
					(ComponentRegistry) => {
						const appComp = Object.values(ComponentRegistry.all()).find(
							(c) => c.getMetadata().getName() === "demo.util.app.Component",
						);
						resolve(appComp ? appComp.getContentDensityClass() : null);
					},
					reject,
				);
			});
			return { hasUshell, bodyHasDensity, componentDensity };
		});
		expect(flpState.hasUshell).toBe(true);
		expect(flpState.bodyHasDensity).toBe(true);
		expect(flpState.componentDensity).toBe("");

		// Navigate into a sub-route: page-level Back button must be hidden (app>/inShell),
		// FLP shell title must update via ShellUIService, and shell #backBtn returns to Overview.
		const barcodeTitle = t("barcode.pageTitle");
		await page
			.getByRole("listitem")
			.filter({ has: page.getByText(barcodeTitle, { exact: true }) })
			.first()
			.click();
		await ui5.waitForUI5();

		await ui5.expectPageTitle(barcodeTitle);
		await expect(
			page.locator(".sapMPageHeader").getByRole("button", { name: "Back", exact: true }),
		).toHaveCount(0);

		await page.locator("#backBtn").click();
		await ui5.waitForUI5();
		await ui5.expectPageTitle(t("appTitle"));
	});

	test("App restart (#app-preview -> #Shell-home -> #app-preview) closes open DialogManager overlays and preserves body density", async ({
		page,
		ui5,
	}) => {
		await ui5.open("dialog");
		await page.getByRole("button", { name: t("dialog.openSampleDialog"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(page.getByRole("dialog").first()).toBeVisible();

		// Leave the app while a dialog is open -> Component.exit() must close and destroy it.
		await ui5.openFlpHash("Shell-home");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await expect(page.getByRole("alertdialog")).toHaveCount(0);

		const bodyStillHasDensity = await page.evaluate(
			() =>
				document.body.classList.contains("sapUiSizeCompact") ||
				document.body.classList.contains("sapUiSizeCozy"),
		);
		expect(bodyStillHasDensity).toBe(true);

		// Restart the app in the same page (AMD modules remain cached across FLP restarts).
		await ui5.open("dialog");
		await page.getByRole("button", { name: t("dialog.openSampleDialog"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(page.getByRole("dialog").first()).toBeVisible();

		await page.keyboard.press("Escape");
		await ui5.waitForUI5();
		await expect(page.getByRole("dialog")).toHaveCount(0);
	});

	test("App restart tears down in-flight MessageBoxSequencer, live WebSocket, and preserves Stackvis registries", async ({
		page,
		ui5,
	}) => {
		// 1. Leave app while MessageBoxSequencer has an active MessageBox + queued items.
		await ui5.open("message-box-sequencer");
		await page.getByRole("button", { name: t("sequencerStartHere"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(page.getByRole("alertdialog")).toHaveCount(1);

		await ui5.openFlpHash("Shell-home");
		await expect(page.getByRole("alertdialog")).toHaveCount(0);

		// 2. Restart into WebSocket demo, connect, and verify socket closes on #Shell-home.
		await ui5.open("websocket");
		const connectBtn = page.getByRole("button", {
			name: t("websocket.connectButton"),
			exact: true,
		});
		const sendRawBtn = page.getByRole("button", {
			name: t("websocket.rawSendButton"),
			exact: true,
		});
		const wsPromise = page.waitForEvent("websocket", (ws) =>
			ws.url().includes("/ws/notifications"),
		);
		await connectBtn.click();
		const ws = await wsPromise;
		await expect(sendRawBtn).toBeEnabled({ timeout: 10_000 });
		expect(ws.isClosed()).toBe(false);

		await ui5.openFlpHash("Shell-home");
		await expect.poll(() => ws.isClosed()).toBe(true);

		// 3. Open Stackvis, switch to custom RollCage carrier, leave to #Shell-home
		// (triggering Stackvis.controller.onExit() cleanup), then restart Stackvis and re-verify.
		await ui5.open("stackvis");
		const isoView = ui5.byId("stackIsoView");
		await expect(isoView.locator("svg")).toBeVisible();
		await ui5.selectOption("stackvisScenarioSelect", t("stackvis.scenarioRollCage"));
		await expect(
			isoView.locator('.ui5MiscUtilStackCarrier--front[data-carrier="RollCage"]'),
		).toBeVisible();

		await ui5.openFlpHash("Shell-home");

		await ui5.open("stackvis");
		await expect(isoView.locator("svg")).toBeVisible();
		await ui5.selectOption("stackvisScenarioSelect", t("stackvis.scenarioRollCage"));
		await expect(
			isoView.locator('.ui5MiscUtilStackCarrier--front[data-carrier="RollCage"]'),
		).toBeVisible();
	});

	test("App restart (#app-preview -> #Shell-home -> #app-preview) closes AudioFeedback AudioContext and recreates cleanly", async ({
		page,
		ui5,
	}) => {
		await ui5.installWebAudioSpy();
		await ui5.open("feedback");
		await ui5.expectPageTitle(t("feedback.pageTitle"));

		await page.getByRole("button", { name: t("feedback.playSuccess"), exact: true }).click();
		await ui5.waitForUI5();
		let spy = await ui5.readWebAudioSpy();
		expect(spy.contextsCreated).toBe(1);
		expect(spy.contextsClosed).toBe(0);

		// Leave the app -> Component.exit() must close the AudioContext and detach listeners.
		await ui5.openFlpHash("Shell-home");
		await expect.poll(async () => (await ui5.readWebAudioSpy()).contextsClosed).toBe(1);

		// Re-enter the app -> a fresh Component creates a new AudioContext cleanly.
		await ui5.open("feedback");
		await ui5.expectPageTitle(t("feedback.pageTitle"));
		await page.getByRole("button", { name: t("feedback.playError"), exact: true }).click();
		await ui5.waitForUI5();

		spy = await ui5.readWebAudioSpy();
		expect(spy.contextsCreated).toBe(2);
		expect(spy.oscillators.slice(-2)).toMatchObject([
			{ type: "sawtooth", frequencies: [330], startCalls: 1 },
			{ type: "sawtooth", frequencies: [220], startCalls: 1 },
		]);
	});

	test("Cross-app navigation (#app-preview <-> #companion-display) isolates global Messaging and restores target app route", async ({
		page,
		ui5,
	}) => {
		// Trigger both a V4 OData 404 message and a MessageHandler-owned message so
		// page-global sap/ui/core/Messaging holds messages from both sources.
		await ui5.open("odata-promisifier");
		await page
			.getByRole("button", { name: t("odataPromisifier.v4ReadMissing"), exact: true })
			.click();
		await ui5.waitForUI5();
		const lastCallPane = page.getByRole("region", { name: t("odataPromisifier.lastCall") });
		await expect(
			lastCallPane.getByText(t("odataPromisifier.status.rejected"), { exact: true }),
		).toBeVisible();

		await ui5.open("messaging");
		await page.getByRole("button", { name: t("messaging.addMessage"), exact: true }).click();
		await ui5.waitForUI5();
		await expect.poll(() => getGlobalMessageCount(page)).toBeGreaterThan(0);

		// Cross-app navigate to the companion app with startup parameters.
		await ui5.navigateCrossApp({
			semanticObject: "companion",
			action: "display",
			params: { from: "demo", item: "HU-42" },
		});
		await expect(
			page.getByText("Companion active (from=demo, item=HU-42)", { exact: true }),
		).toBeVisible();

		// Page-global Messaging must not retain leaked messages from the destroyed demo app.
		expect(await getGlobalMessageCount(page)).toBe(0);

		// Cross-app navigate from the companion app directly to a deep inner-app route in demo-app.
		await page.getByRole("button", { name: "Open Demo CellGrid", exact: true }).click();
		await ui5.waitForUI5();
		const cells = ui5.byId("demoCellGrid").getByRole("listitem");
		await expect(cells.first()).toBeVisible();

		// Cross-app navigate to companion again, then use FLP shell Back button to return.
		await ui5.navigateCrossApp({
			semanticObject: "companion",
			action: "display",
			params: { from: "cellgrid", item: "HU-99" },
		});
		await expect(
			page.getByText("Companion active (from=cellgrid, item=HU-99)", { exact: true }),
		).toBeVisible();

		await page.locator("#backBtn").click();
		await ui5.waitForUI5();
		await expect(cells.first()).toBeVisible();
	});

	test("App restart cleans up ConfirmAction armed/gesture state across #Shell-home", async ({
		page,
		ui5,
	}) => {
		await ui5.open("confirm-action");
		await ui5.expectPageTitle(t("confirmAction.pageTitle"));

		const cancelWtTrack = ui5.byId("confirmCancelWt-track");
		await cancelWtTrack.scrollIntoViewIfNeeded();
		await cancelWtTrack.focus();
		await expect(cancelWtTrack).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(ui5.byId("confirmCancelWt")).toHaveClass(/ui5MiscUtilConfirmAction--armed/);

		// Also start an active Hold gesture before leaving to #Shell-home.
		const box = await cancelWtTrack.boundingBox();
		expect(box).not.toBeNull();
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		try {
			await ui5.openFlpHash("Shell-home");
		} finally {
			await page.mouse.up();
		}

		// Verify window blur on #Shell-home triggers no leaked listeners or errors.
		await page.evaluate(() => window.dispatchEvent(new Event("blur")));

		// Re-enter the app: ConfirmAction starts cleanly un-armed and operable.
		await ui5.open("confirm-action");
		await ui5.expectPageTitle(t("confirmAction.pageTitle"));
		await expect(ui5.byId("confirmCancelWt")).not.toHaveClass(
			/ui5MiscUtilConfirmAction--armed/,
		);

		const restartedTrack = ui5.byId("confirmCancelWt-track");
		await restartedTrack.scrollIntoViewIfNeeded();
		await restartedTrack.focus();
		await expect(restartedTrack).toBeFocused();
		await page.keyboard.press("Enter");
		await expect(ui5.byId("confirmCancelWt")).toHaveClass(/ui5MiscUtilConfirmAction--armed/);
		await page.keyboard.press("Space");
		await ui5.waitForUI5();
		await expect(page.getByRole("textbox", { name: t("eventLog.eventLog") })).toHaveValue(
			/confirm\("cancelWt", method="keyboard"\)/,
		);
	});
});
