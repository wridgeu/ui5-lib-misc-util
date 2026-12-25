import { readFileSync } from "node:fs";
import { devices } from "@playwright/test";
import { expect, t, test, visibleBox } from "./ui5-fixtures.mjs";

test.describe("Utility modules end-to-end", () => {
	test("Barcode: renders live SVG, switches encoders, opens enlarge dialog, exports PNG, and previews/exports SSCC shipping label", async ({
		page,
		ui5,
		consoleErrors,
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

		// SSCC / shipping label preview: renders live SSCC-18 SVG, toggles format directly, escapes HTML in downloaded print sheet, and validates invalid SSCC.
		const labelBarcode = ui5.byId("shippingLabelBarcode");
		await expect(labelBarcode.locator("svg")).toBeVisible();
		const labelPreview = ui5.byId("shippingLabelPreview");
		await expect(labelPreview).toHaveAttribute("data-format", "4x6");

		// Direct SegmentedButton format toggle to A6 and back to 4x6.
		const formatSeg = ui5.byId("labelFormatSegmented");
		await formatSeg
			.getByRole("option", { name: t("barcode.labelFormatA6"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(labelPreview).toHaveAttribute("data-format", "A6");
		await formatSeg
			.getByRole("option", { name: t("barcode.labelFormat4x6"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(labelPreview).toHaveAttribute("data-format", "4x6");

		await page
			.getByRole("button", { name: t("barcode.labelPresetParcel"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(labelPreview).toHaveAttribute("data-format", "A6");
		await expect(labelPreview).toContainText("MAT-8820");
		await expect(labelBarcode.locator("svg")).toBeVisible();

		// Inject HTML metacharacters into Ship To to verify XSS escaping in downloaded HTML.
		const shipToInput = ui5.byId("labelShipToInput").locator("input");
		await shipToInput.fill('Acme <script>alert("xss")</script> & Sons');
		await ui5.waitForUI5();

		// Clearing Handling hides the black handling banner.
		const handlingInput = ui5.byId("labelHandlingInput").locator("input");
		await handlingInput.fill("   ");
		await ui5.waitForUI5();
		await expect(labelPreview.locator(".demoShippingLabel__handling")).toBeHidden();

		const downloadPromise = page.waitForEvent("download");
		await page
			.getByRole("button", { name: t("barcode.labelExportHtmlBtn"), exact: true })
			.click();
		const download = await downloadPromise;
		expect(download.suggestedFilename()).toMatch(/^label-.*\.html$/);
		const downloadedPath = await download.path();
		expect(downloadedPath).toBeTruthy();
		const html = readFileSync(downloadedPath, "utf8");
		expect(html).toContain("@page { size: 105mm 148mm; margin: 0; }");
		expect(html).toContain('src="data:image/png;base64,');
		expect(html).toContain("&lt;script&gt;");
		expect(html).toContain("&quot;xss&quot;");
		expect(html).not.toContain("<script>");

		await ui5.waitForUI5();
		await expect(ui5.byId("labelExportStatus")).toContainText("A6");
		expect(consoleErrors).toEqual([]);

		// Invalid SSCC-18 disables both Print and Download buttons, flags input, and recovers on valid input.
		const ssccInput = ui5.byId("labelSsccInput").locator("input");
		await ssccInput.fill("INVALID-SSCC");
		await ui5.waitForUI5();
		const exportBtn = page.getByRole("button", {
			name: t("barcode.labelExportHtmlBtn"),
			exact: true,
		});
		const printBtn = page.getByRole("button", {
			name: t("barcode.labelPrintBtn"),
			exact: true,
		});
		await expect(exportBtn).toBeDisabled();
		await expect(printBtn).toBeDisabled();

		await ssccInput.fill("(00)006141411234567890");
		await ui5.waitForUI5();
		await expect(exportBtn).toBeEnabled();
		await expect(printBtn).toBeEnabled();
	});

	test("Scanner: submits parsed input on Enter and clears clearOnSubmit field", async ({
		page,
		ui5,
	}) => {
		await ui5.open("scanner");

		const logGrid = page.getByRole("grid", { name: t("scanner.logTitle") });

		const digitsInput = ui5.byId("digitsOnlyInput").locator("input");
		await digitsInput.fill("abc123def");
		await digitsInput.press("Enter");
		await ui5.waitForUI5();
		await expect(logGrid.getByRole("gridcell", { name: '"123"', exact: true })).toBeVisible();

		for (const [id, expected] of [
			["digitsThenStripInput", "42"],
			["paddedInput", "00000042"],
		]) {
			const field = ui5.byId(id).locator("input");
			await field.fill("abc00042");
			await field.press("Enter");
			await ui5.waitForUI5();
			await expect(
				logGrid.getByRole("gridcell", { name: JSON.stringify(expected), exact: true }),
			).toBeVisible();
		}

		const clearInput = ui5.byId("clearInput").locator("input");
		await clearInput.fill("B-200");
		await clearInput.press("Enter");
		await ui5.waitForUI5();
		await expect(clearInput).toHaveValue("");
		await expect(
			logGrid.getByRole("gridcell", { name: '"B-200"', exact: true }).first(),
		).toBeVisible();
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

		await page
			.getByRole("button", { name: t("dialog.openStackedDialogs"), exact: true })
			.click();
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

	test("MessageBoxSequencer: drains 3 queued MessageBoxes one at a time in FIFO order", async ({
		page,
		ui5,
	}) => {
		await ui5.open("message-box-sequencer");

		await page.getByRole("button", { name: t("sequencerStartHere"), exact: true }).click();
		await ui5.waitForUI5();

		const expectedMessages = [
			"First message in the queue.",
			"Second message - shown after the first is closed.",
			"Third and final message.",
		];
		for (const expectedText of expectedMessages) {
			const alertDialog = page.getByRole("alertdialog");
			await expect(alertDialog).toHaveCount(1);
			await expect(alertDialog).toContainText(expectedText);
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

		const lastCallPane = page.getByRole("region", { name: t("odataPromisifier.lastCall") });

		// V2 Read
		await page
			.getByRole("button", { name: t("odataPromisifier.read"), exact: true })
			.first()
			.click();
		await ui5.waitForUI5();
		await expect(lastCallPane).toContainText("V2");
		await expect(
			lastCallPane.getByText(t("odataPromisifier.status.resolved"), { exact: true }),
		).toBeVisible();

		// V4 Read (must replace the V2 operation label in Last Call pane)
		await page
			.getByRole("button", { name: t("odataPromisifier.v4Read"), exact: true })
			.nth(1)
			.click();
		await ui5.waitForUI5();
		await expect(lastCallPane).toContainText("V4");
		await expect(
			lastCallPane.getByText(t("odataPromisifier.status.resolved"), { exact: true }),
		).toBeVisible();

		// V4 404 failure
		await page
			.getByRole("button", { name: t("odataPromisifier.v4ReadMissing"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(
			lastCallPane.getByText(t("odataPromisifier.status.rejected"), { exact: true }),
		).toBeVisible();
	});

	test("ODataPromisifier: loads order statuses separately and keeps a filtered task", async ({
		page,
		ui5,
	}) => {
		await ui5.open("odata-promisifier");
		const list = ui5.byId("liveTaskList");
		const detail = ui5.byId("keptTask");
		const task = list.getByText("2000002", { exact: true });
		// Hold only the expansion so the first assertion is independent of server speed.
		const gate = Promise.withResolvers();
		let expansionPending = false;
		await page.route("**/api_warehouseorder/**/$batch", async (route) => {
			if (route.request().postData()?.includes("$expand=_WarehouseOrder")) {
				expansionPending = true;
				await gate.promise;
			}
			await route.continue();
		});
		try {
			await page.getByRole("button", { name: t("odataPromisifier.loadTasks") }).click();
			await expect(task).toBeVisible();
			await expect.poll(() => expansionPending).toBe(true);
			await expect(list).not.toContainText("Started");
		} finally {
			gate.resolve(undefined);
		}
		await expect(list.getByText("Started", { exact: true })).toHaveCount(3);
		// A copied value would look the same in the detail. Observe the actual row context.
		const row = await list.evaluateHandle((element) => {
			const control = globalThis.sap.ui
				.require("sap/ui/core/Element")
				.getElementById(element.id);
			for (const context of control.getBinding("items").getCurrentContexts()) {
				if (context.getProperty("WarehouseTask") === "2000002") return context;
			}
			throw new Error("Missing warehouse task 2000002");
		});
		const isKept = () => row.evaluate((context) => Boolean(context.isKeepAlive()));
		await task.click();
		await expect(task).toHaveCount(0);
		expect(await isKept()).toBe(true);
		await expect(detail).toContainText("2000002");
		await expect(detail).toContainText("MAT-002");
		await list.getByText("2000003", { exact: true }).click();
		await expect(detail).toContainText("MAT-003");
		expect(await isKept()).toBe(false);
		await expect(task).toBeVisible();
		await detail.getByRole("button", { name: t("odataPromisifier.releaseTask") }).click();
		await expect(detail).toBeHidden();
		await expect(list.getByText("2000003", { exact: true })).toBeVisible();
		await task.click();
		await expect(detail).toBeVisible();
		await ui5.open("messaging");
		await ui5.open("odata-promisifier");
		await expect(detail).toBeHidden();
	});

	test("Messaging: the footer counts messages added through the view", async ({ page, ui5 }) => {
		await ui5.open("messaging");
		const add = page.getByRole("button", { name: t("messaging.addMessage"), exact: true });
		await add.click();
		await expect(ui5.byId("messagesButton")).toHaveAccessibleName("1");
		await add.click();
		await expect(ui5.byId("messagesButton")).toHaveAccessibleName("2");
	});

	test("WebSocketDemo: connects to mock WebSocket server, exchanges a message, and disconnects cleanly", async ({
		page,
		ui5,
	}) => {
		await ui5.open("websocket");
		await expect(page.getByText(/^Plain wire: .*PING/)).toBeVisible();

		const connectBtn = page.getByRole("button", {
			name: t("websocket.connectButton"),
			exact: true,
		});
		const disconnectBtn = page.getByRole("button", {
			name: t("websocket.disconnectButton"),
			exact: true,
		});
		const sendRawBtn = page.getByRole("button", {
			name: t("websocket.rawSendButton"),
			exact: true,
		});

		await expect(connectBtn).toBeEnabled();
		await expect(disconnectBtn).toBeDisabled();
		await expect(sendRawBtn).toBeDisabled();

		await connectBtn.click();
		// sendRawBtn is bound exclusively to `playground>/connected` (not `retrying`).
		await expect(sendRawBtn).toBeEnabled({ timeout: 10_000 });

		await sendRawBtn.click();
		await expect(page.getByText("recv", { exact: true }).first()).toBeVisible({
			timeout: 10_000,
		});

		await disconnectBtn.click();
		await expect(connectBtn).toBeEnabled({ timeout: 10_000 });
		await expect(sendRawBtn).toBeDisabled();
	});

	test("Feedback: synthesizes real Web Audio profiles, preempts rapid scans, decodes WAV AudioBuffer, and enforces mute", async ({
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
		expect(spy.oscillators.slice(-2)).toMatchObject([
			{ type: "triangle", frequencies: [880], startCalls: 1 },
			{ type: "triangle", frequencies: [1318.5], startCalls: 1 },
		]);

		// Rapid scan: Success followed 40 ms later by Error preempts the previous voices
		const oscBeforeRapid = spy.oscillators.length;
		await page.getByRole("button", { name: t("feedback.rapidScanBtn"), exact: true }).click();
		await expect
			.poll(async () => (await ui5.readWebAudioSpy()).oscillators.length)
			.toBe(oscBeforeRapid + 4);
		spy = await ui5.readWebAudioSpy();
		const rapidOscs = spy.oscillators.slice(oscBeforeRapid);
		// Note 2 of Success (65..160ms) is preempted early at +40ms.
		expect(rapidOscs[1].stopCalls).toBe(2);
		expect(rapidOscs[2]).toMatchObject({ type: "sawtooth", frequencies: [330], startCalls: 1 });
		expect(rapidOscs[3]).toMatchObject({ type: "sawtooth", frequencies: [220], startCalls: 1 });

		// Custom ToneStep profile
		const oscBeforeCustom = spy.oscillators.length;
		await page
			.getByRole("button", { name: t("feedback.playCustomToneBtn"), exact: true })
			.click();
		await ui5.waitForUI5();
		spy = await ui5.readWebAudioSpy();
		expect(spy.oscillators.slice(oscBeforeCustom)).toMatchObject([
			{ type: "triangle", frequencies: [740], startCalls: 1 },
		]);

		// Real Chromium AudioContext.decodeAudioData() on PCM WAV -> AudioBufferSourceNode
		await page.getByRole("button", { name: t("feedback.playWavBtn"), exact: true }).click();
		await expect.poll(async () => (await ui5.readWebAudioSpy()).bufferSources.length).toBe(1);
		spy = await ui5.readWebAudioSpy();
		expect(spy.bufferSources[0].startCalls).toBe(1);
		expect(spy.bufferSources[0].duration).toBeGreaterThan(0.15);

		const logBox = ui5.eventLog();
		await expect(logBox).toHaveValue(/play\("success"\) -> true/);
		await expect(logBox).toHaveValue(/play\("customTone":/);
		await expect(logBox).toHaveValue(/play\("customWav": AudioBuffer/);

		// Long test tone schedules 10 oscillators; Mute silences without stopping them, Unmute restores gain, Stop cancels them
		const oscBeforeLong = spy.oscillators.length;
		await page
			.getByRole("button", { name: t("feedback.playLongTestBtn"), exact: true })
			.click();
		await ui5.waitForUI5();
		spy = await ui5.readWebAudioSpy();
		expect(spy.oscillators.length).toBe(oscBeforeLong + 10);
		const muteBtn = page.getByRole("button", { name: t("feedback.muteBtn"), exact: true });
		await muteBtn.click();
		await ui5.waitForUI5();
		spy = await ui5.readWebAudioSpy();
		expect(spy.masterGainValues.at(-1)).toBe(0);
		// Scheduled oscillators were not aborted by mute (still only their initial scheduled stop)
		expect(spy.oscillators.at(-1)?.stopCalls).toBe(1);
		await muteBtn.click();
		await ui5.waitForUI5();
		spy = await ui5.readWebAudioSpy();
		expect(spy.masterGainValues.at(-1)).toBeGreaterThan(0);
		await page.getByRole("button", { name: t("feedback.stopBtn"), exact: true }).click();
		await ui5.waitForUI5();
		spy = await ui5.readWebAudioSpy();
		// Future steps in the 5 s sequence received both their scheduled stop and the immediate stop() call.
		expect(spy.oscillators.at(-1)?.stopCalls).toBe(2);
		await expect(logBox).toHaveValue(/stop\(\)/);

		// Simulate Suspended creates an autoUnlock:false instance; Unlock Audio resumes it
		await page
			.getByRole("button", { name: t("feedback.simulateSuspendedBtn"), exact: true })
			.click();
		await ui5.waitForUI5();
		await expect(page.getByText(t("feedback.unlockedNo"), { exact: true })).toBeVisible();
		await page.getByRole("button", { name: t("feedback.unlockBtn"), exact: true }).click();
		await ui5.waitForUI5();
		await expect(page.getByText(t("feedback.unlockedYes"), { exact: true })).toBeVisible();

		// Muting drops master gain to 0 and prevents new oscillators from being scheduled
		await muteBtn.click();
		await ui5.waitForUI5();
		await expect(muteBtn).toHaveAttribute("aria-pressed", "true");
		const oscBeforeMutedPlay = (await ui5.readWebAudioSpy()).oscillators.length;
		await page.getByRole("button", { name: t("feedback.playSuccess"), exact: true }).click();
		await ui5.waitForUI5();
		spy = await ui5.readWebAudioSpy();
		expect(spy.masterGainValues.at(-1)).toBe(0);
		expect(spy.oscillators.length).toBe(oscBeforeMutedPlay);
	});

	test("ConfirmAction: blockedPress, Slide drag, Hold press, and keyboard two-step confirm", async ({
		page,
		ui5,
	}) => {
		await ui5.open("confirm-action");
		await ui5.expectPageTitle(t("confirmAction.pageTitle"));

		const closeHuTrack = ui5.byId("confirmCloseHu-track");
		const logBox = ui5.eventLog();
		await expect(closeHuTrack).toBeVisible();

		await test.step("Blocked tap on explainWhenDisabled Close HU fires blockedPress", async () => {
			await closeHuTrack.click();
			await expect(ui5.byId("confirmActionMessage")).toContainText(
				t("confirmAction.reason.weighHuFirst"),
			);
			await expect(logBox).toHaveValue(/blockedPress\("closeHu"/);
		});

		await test.step("Slide drag across threshold closes HU and enables Post GI", async () => {
			await page
				.getByRole("checkbox", { name: t("confirmAction.huWeighed"), exact: true })
				.click();
			await expect(ui5.byId("confirmCloseHu")).not.toHaveClass(
				/ui5MiscUtilConfirmAction--blocked/,
			);
			const box = await visibleBox(closeHuTrack);
			await closeHuTrack.dragTo(closeHuTrack, {
				sourcePosition: { x: 16, y: box.height / 2 },
				targetPosition: { x: box.width - 4, y: box.height / 2 },
				steps: 10,
			});
			await expect(logBox).toHaveValue(/confirm\("closeHu", method="slide"\)/);
		});

		const postGiTrack = ui5.byId("confirmPostGi-track");
		await test.step("Hold-to-confirm on Post GI (Bar variant)", async () => {
			await expect(ui5.byId("confirmPostGi")).not.toHaveClass(
				/ui5MiscUtilConfirmAction--disabled/,
			);
			await postGiTrack.hover();
			await page.mouse.down();
			try {
				await expect(logBox).toHaveValue(/confirm\("postGi", method="hold"\)/);
			} finally {
				await page.mouse.up();
			}
		});

		await test.step("Switch Hold variant to CircleFill and CircleRing, then hold CircleRing", async () => {
			const variantSelector = ui5.byId("holdVariantSelector");
			await variantSelector
				.getByRole("option", {
					name: t("confirmAction.holdVariant.circleFill"),
					exact: true,
				})
				.click();
			await expect(ui5.byId("confirmPostGi")).toHaveClass(
				/ui5MiscUtilConfirmAction--hold-circlefill/,
			);
			await variantSelector
				.getByRole("option", {
					name: t("confirmAction.holdVariant.circleRing"),
					exact: true,
				})
				.click();
			await expect(ui5.byId("confirmPostGi")).toHaveClass(
				/ui5MiscUtilConfirmAction--hold-circlering/,
			);
			await expect(ui5.byId("confirmPostGi-ring")).toBeVisible();

			await page.getByRole("button", { name: t("eventLog.clear"), exact: true }).click();
			await expect(logBox).toBeHidden();
			await postGiTrack.hover();
			await page.mouse.down();
			try {
				await expect(logBox).toHaveValue(/confirm\("postGi", method="hold"\)/);
			} finally {
				await page.mouse.up();
			}
		});

		await test.step("Keyboard two-step Arm -> Confirm on Cancel WT (CircleRing)", async () => {
			const cancelWtTrack = ui5.byId("confirmCancelWt-track");
			await cancelWtTrack.press("Enter");
			await expect(ui5.byId("confirmCancelWt")).toHaveClass(
				/ui5MiscUtilConfirmAction--armed/,
			);
			await cancelWtTrack.press("Space");
			await expect(logBox).toHaveValue(/confirm\("cancelWt", method="keyboard"\)/);
		});
	});
});

const { defaultBrowserType: _pixelBrowser, ...pixel7 } = devices["Pixel 7"];

test.describe("Barcode touch activation (mobile viewport)", () => {
	test.use(pixel7);

	// UI5 delivers a tap to onclick as a simulated click made from touchend and
	// suppresses the browser's own click, so mouse tests cannot cover this path.
	test("Barcode: one tap opens the enlarge dialog once and it stays open", async ({
		page,
		ui5,
	}) => {
		await ui5.open("barcode");
		const barcode = ui5.byId("liveBarcode");
		await expect(barcode.locator("svg")).toBeVisible();
		// A second activation replaces the dialog, so counting dialogs would miss it.
		await barcode.evaluate((element) => {
			element.dataset.presses = "0";
			globalThis.sap.ui
				.require("sap/ui/core/Element")
				.getElementById(element.id)
				.attachPress(() => {
					element.dataset.presses = String(Number(element.dataset.presses) + 1);
				});
		});

		await barcode.tap();
		await ui5.waitForUI5();
		await expect(barcode).toHaveAttribute("data-presses", "1");

		const dialog = page.getByRole("dialog");
		await expect(dialog.locator("svg")).toBeVisible();

		await dialog.getByRole("button", { name: "Close", exact: true }).tap();
		await ui5.waitForUI5();
		await expect(dialog).toHaveCount(0);
	});
});

test.describe("ConfirmAction touch ergonomics (mobile viewport)", () => {
	test.use(pixel7);

	test("ConfirmAction: real touch tap-twice, vertical swipe disambiguation, touch slide, and CircleFill touch hold", async ({
		page,
		ui5,
	}) => {
		await ui5.open("confirm-action");

		const logBox = ui5.eventLog();
		const closeHuTrack = ui5.byId("confirmCloseHu-track");
		await expect(closeHuTrack).toBeVisible();

		await test.step("Touch tap on explainWhenDisabled Close HU fires blockedPress", async () => {
			await closeHuTrack.tap();
			await expect(logBox).toHaveValue(/blockedPress\("closeHu"/);
		});

		const zeroStockRoot = ui5.byId("confirmZeroStock");
		const zeroStockTrack = ui5.byId("confirmZeroStock-track");
		await test.step("Vertical touch swipe on Slide track does not arm or confirm", async () => {
			const zsBox = await visibleBox(zeroStockTrack);
			await ui5.touchDrag(
				zsBox.x + 24,
				zsBox.y + zsBox.height / 2,
				zsBox.x + 26,
				zsBox.y + zsBox.height / 2 + 64,
				6,
			);
			await expect(zeroStockRoot).not.toHaveClass(/ui5MiscUtilConfirmAction--armed/);
			await expect(logBox).not.toHaveValue(/confirm\("zeroStock"/);
		});

		await test.step("Touch two-step tap-twice fallback (WCAG 2.5.7) confirms Zero Stock", async () => {
			await zeroStockTrack.tap();
			await expect(zeroStockRoot).toHaveClass(/ui5MiscUtilConfirmAction--armed/);
			await zeroStockTrack.tap();
			await expect(logBox).toHaveValue(/confirm\("zeroStock", method="tap"\)/);
		});

		await test.step("Real touch horizontal slide drag closes HU", async () => {
			await page
				.getByRole("checkbox", { name: t("confirmAction.huWeighed"), exact: true })
				.tap();
			await expect(ui5.byId("confirmCloseHu")).not.toHaveClass(
				/ui5MiscUtilConfirmAction--blocked/,
			);
			const closeBox = await visibleBox(closeHuTrack);
			await ui5.touchDrag(
				closeBox.x + 18,
				closeBox.y + closeBox.height / 2,
				closeBox.x + closeBox.width - 4,
				closeBox.y + closeBox.height / 2,
				12,
			);
			await expect(logBox).toHaveValue(/confirm\("closeHu", method="slide"\)/);
		});

		await test.step("Real touch press-and-hold on CircleFill confirms Post GI", async () => {
			await expect(ui5.byId("confirmPostGi")).not.toHaveClass(
				/ui5MiscUtilConfirmAction--disabled/,
			);
			const variantSelector = ui5.byId("holdVariantSelector");
			await variantSelector
				.getByRole("option", {
					name: t("confirmAction.holdVariant.circleFill"),
					exact: true,
				})
				.tap();
			await expect(ui5.byId("confirmPostGi")).toHaveClass(
				/ui5MiscUtilConfirmAction--hold-circlefill/,
			);

			await ui5.touchHold(ui5.byId("confirmPostGi-track"), async () => {
				await expect(logBox).toHaveValue(/confirm\("postGi", method="hold"\)/);
			});
		});
	});
});
