// Exercise the built VitePress page using a deterministic same-origin sample.
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const dist = resolve(import.meta.dirname, "../../site/.vitepress/dist");
const base = ("/" + (process.env.DOCS_BASE?.trim() ?? "") + "/").replace(/\/+/g, "/");
const browser = await chromium.launch();
try {
	const page = await browser.newPage();
	await page.route("**/*", (route) => {
		const url = new URL(route.request().url());
		if (!url.pathname.startsWith(base)) return route.fulfill({ status: 404 });
		const relative = url.pathname.slice(base.length);
		if (relative.startsWith("demo/"))
			return route.fulfill({
				contentType: "text/html",
				body: `<script id="sap-ui-bootstrap"></script>
					<div role="dialog"><button>First</button><button>Last</button></div>
					<div inert><button>Background</button></div>
					<fieldset disabled><button>Disabled</button></fieldset>`,
			});
		const path = resolve(dist, relative);
		return existsSync(path) && statSync(path).isFile()
			? route.fulfill({ path })
			: route.fulfill({ status: 404 });
	});
	await page.goto("https://docs.test" + base + "api/event/addEventDelegateOnce.html");
	const overview = page.locator("#sdk-panel-overview");
	const signatures = await overview.locator(".sdk-signature").allTextContents();
	assert.equal(signatures.length, 2);
	assert.match(signatures.join(" "), /ControlDelegateMethod/);
	assert.match(signatures.join(" "), /ElementDelegateMethod/);
	const details = await overview.innerText();
	for (const text of [
		"Parameters:",
		"callback",
		"Returns:",
		"cancel function",
		"Throws:",
		"TypeError",
	]) {
		assert.ok(details.includes(text), "Missing delegate API detail: " + text);
	}

	await page.locator("#sdk-tab-types").click();
	const types = await page.locator("#sdk-panel-types").innerText();
	assert.match(types, /onsapenter/);
	assert.match(types, /onAfterRendering/);
	assert.doesNotMatch(types, /ELEMENT_METHODS|RENDER_METHODS/);

	await page.goto("https://docs.test" + base + "guides/recipes/scanner.html");
	const sample = page.locator(".sdk-sample-wrap").first();
	const frame = sample.frameLocator("iframe");
	const button = sample.locator(".sdk-sample-actions button");
	const background = page.locator("a.header-anchor").first();
	await frame.getByText("First").waitFor();
	await button.click();
	assert.ok(await background.evaluate((el) => !!el.closest("[inert]")), "page is inert");
	const first = sample.locator("button").first();
	const hostChecks = [];
	const link = sample.locator(".sdk-sample-actions a");
	await sample.locator(".sdk-sample-card").evaluate((el) => {
		el.insertAdjacentHTML("afterbegin", '<div tabindex="-2">Skip</div>');
	});
	await first.focus();
	await page.keyboard.press("Shift+Tab");
	hostChecks.push(
		await frame.getByText("Last").evaluate((el) => el === el.ownerDocument.activeElement),
	);
	await sample.locator('[tabindex="-2"]').evaluate((el) => el.remove());
	await link.evaluate((el) => {
		el.tabIndex = 1;
	});
	await link.focus();
	await page.keyboard.press("Shift+Tab");
	hostChecks.push(
		await frame.getByText("Last").evaluate((el) => el === el.ownerDocument.activeElement),
	);
	await page.keyboard.press("Tab");
	hostChecks.push(await link.evaluate((el) => el === document.activeElement));
	await link.evaluate((el) => el.removeAttribute("tabindex"));
	await frame.getByText("First").focus();
	await page.keyboard.press("Tab");
	assert.ok(
		await frame.getByText("Last").evaluate((el) => el === el.ownerDocument.activeElement),
	);
	await page.keyboard.press("Tab");
	assert.ok(
		await first.evaluate((el) => el === document.activeElement),
		"Tab from the last iframe control wraps inside the modal",
	);
	await page.keyboard.press("Shift+Tab");
	assert.ok(
		await sample.locator("iframe").evaluate((el) => el === document.activeElement),
		"Shift+Tab moves focus out of the toolbar",
	);
	assert.ok(
		await frame.getByText("Last").evaluate((el) => el === el.ownerDocument.activeElement),
		"Shift+Tab wraps into the frame",
	);
	await page.keyboard.press("Shift+Tab");
	await page.keyboard.press("Shift+Tab");
	assert.ok(
		await sample
			.locator(".sdk-sample-actions a")
			.evaluate((el) => el === document.activeElement),
		"Shift+Tab from the first iframe control returns to the toolbar link",
	);
	await page.keyboard.press("Tab");
	assert.ok(
		await frame.getByText("First").evaluate((el) => el === el.ownerDocument.activeElement),
	);
	await frame.getByText("Last").evaluate((el) => {
		el.insertAdjacentHTML(
			"afterend",
			'<div contenteditable="true">Editor</div><button tabindex="-2">Skip</button><button tabindex="1">Early</button>',
		);
	});
	await first.focus();
	await page.keyboard.press("Shift+Tab");
	assert.ok(
		await frame.getByText("Editor").evaluate((el) => el === el.ownerDocument.activeElement),
		"native reverse navigation respects editable, negative and positive tab stops",
	);
	await page.keyboard.press("Tab");
	assert.ok(
		await first.evaluate((el) => el === document.activeElement),
		"Tab returns to the toolbar",
	);
	await frame.getByText("Last").evaluate((el) => {
		while (el.nextElementSibling) el.nextElementSibling.remove();
	});
	await first.evaluate((el) => {
		el.disabled = true;
	});
	await frame.getByText("Last").focus();
	await page.keyboard.press("Tab");
	assert.ok(
		await sample
			.locator("button:enabled, a[href]")
			.first()
			.evaluate((el) => el === document.activeElement),
		"wrap skips a disabled first action",
	);
	await first.evaluate((el) => {
		el.disabled = false;
	});
	await frame.getByText("First").focus();
	await page.keyboard.press("Escape");
	assert.ok(
		await button.evaluate((el) => el === document.activeElement),
		"Escape restores focus",
	);
	assert.equal(await sample.getAttribute("aria-modal"), null);
	assert.ok(await background.evaluate((el) => !el.closest("[inert]")), "page is restored");
	await page
		.locator(".vp-doc table")
		.first()
		.evaluate((el) => {
			const cell = el.insertRow().insertCell();
			cell.style.minWidth = "200vw";
			cell.innerHTML =
				'<a href="#tail">Tail link</a><details><summary>Tail summary</summary></details>';
		});
	const expandTable = page.getByLabel("Expand table", { exact: true }).first();
	await expandTable.focus();
	await page.keyboard.press("Enter");
	const table = page.locator(".sdk-table-modal-body");
	await table.getByText("Tail link").focus();
	assert.ok(
		await background.evaluate((el) => !!el.closest("[inert]")),
		"table isolates background",
	);
	await page.keyboard.press("Tab");
	hostChecks.push(
		await table
			.locator("summary")
			.last()
			.evaluate((el) => el === document.activeElement),
	);
	await page.keyboard.press("Tab");
	hostChecks.push(
		await page
			.locator(".sdk-table-modal-close")
			.evaluate((el) => el === document.activeElement),
	);
	assert.deepEqual(
		hostChecks,
		[true, true, true, true, true],
		"negative tab index, positive reverse and forward wrap, table summary and wrap",
	);
	await table.getByText("Tail link").evaluate((el) => {
		el.tabIndex = 1;
	});
	const close = page.locator(".sdk-table-modal-close");
	await close.focus();
	await page.keyboard.press("Shift+Tab");
	const backward = await table
		.getByText("Tail link")
		.evaluate((el) => el === document.activeElement);
	await table.getByText("Tail link").focus();
	await page.keyboard.press("Tab");
	assert.deepEqual(
		[backward, await close.evaluate((el) => el === document.activeElement)],
		[true, true],
		"positive indices stay inside the table modal",
	);
	await table.evaluate((el) => {
		const tail = document.createElement("div");
		tail.tabIndex = -1;
		el.append(tail);
		tail.focus();
	});
	await page.keyboard.press("Tab");
	assert.ok(
		await table.getByText("Tail link").evaluate((el) => el === document.activeElement),
		"Tab from a programmatically focused tail wraps to the first stop",
	);
	await page.keyboard.press("Escape");
	assert.ok(
		await background.evaluate((el) => !el.closest("[inert]")),
		"table restores background",
	);
	assert.ok(
		await expandTable.evaluate((el) => el === document.activeElement),
		"Escape returns focus to the table trigger",
	);
	await expandTable.evaluate((el) => el.click());
	await close.waitFor();
	await expandTable.evaluate((el) => {
		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		el.click();
	});
	await close.waitFor();
	assert.ok(
		await background.evaluate((el) => !!el.closest("[inert]")),
		"same-tick reopen keeps the background inert",
	);
	await page.keyboard.press("Escape");
} finally {
	await browser.close();
}
