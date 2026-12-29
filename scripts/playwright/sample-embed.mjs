// Exercise the built VitePress page using a deterministic same-origin sample.
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import {
	GITHUB_REPO_URL,
	normalizeBase,
	resolveRepoRefFromBase,
	versionsManifestPath,
} from "../docs/versions.mjs";
import { chromium } from "@playwright/test";
import {
	assertLatestTheme,
	assertImageDragEnds,
	assertSidebarDragEnds,
	assertVersionSwitch,
} from "./docs-interactions.mjs";

const dist = resolve(import.meta.dirname, "../../site/.vitepress/dist");
const base = normalizeBase(process.env.DOCS_BASE);
const manifestPath = versionsManifestPath(base);

/** @param {import("@playwright/test").Locator} locator @param {string} message */
async function assertFocused(locator, message) {
	assert.ok(await locator.evaluate((el) => el === el.ownerDocument.activeElement), message);
}

const browser = await chromium.launch();
try {
	const page = await browser.newPage();
	let searchRequests = 0;

	await page.route("**/*", (route) => {
		const url = new URL(route.request().url());
		if (url.pathname === manifestPath) {
			return route.fulfill({
				contentType: "application/json",
				body: JSON.stringify({
					latest: "v0.1.2",
					versions: [
						{
							label: "v0.1.2 (latest)",
							path: "/ui5-lib-misc-util/v0.1.2/",
							tag: "v0.1.2",
						},
						{ label: "next (main)", path: "/ui5-lib-misc-util/next/", tag: "main" },
					],
				}),
			});
		}
		if (!url.pathname.startsWith(base)) return route.fulfill({ status: 404 });
		const relative = url.pathname.slice(base.length);
		if (relative.startsWith("assets/search-") && relative.endsWith(".json")) searchRequests++;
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
	assert.equal(
		await page.locator('head link[rel="describedby"]').getAttribute("href"),
		base + "llms.txt",
	);
	assert.equal(
		await page.locator('head link[rel="alternate"][type="text/markdown"]').getAttribute("href"),
		base + "api/event/addEventDelegateOnce.md",
	);
	const overview = page.locator("#sdk-panel-overview");
	assert.equal(
		await page.getByRole("link", { name: "View source" }).getAttribute("href"),
		`${GITHUB_REPO_URL}/blob/${resolveRepoRefFromBase(base)}/packages/lib/src/event/addEventDelegateOnce.ts`,
	);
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

	assert.equal(searchRequests, 0, "search data loads on demand");
	const search = page.getByRole("searchbox");
	for (const [query, route] of [
		["addEventDelegateOnce", "api/event/addEventDelegateOnce"],
		["extraction", "guides/getting-started/extraction-guide"],
	]) {
		await page.keyboard.press("Control+k");
		await search.fill(query);
		await page.getByRole("listbox").locator(`a[href^="${base}${route}"]`).first().waitFor();
		await page.keyboard.press("Escape");
		await search.waitFor({ state: "hidden" });
	}
	assert.equal(searchRequests, 1, "reopening search reuses the loaded index");

	await page.locator("#sdk-tab-types").click();
	const types = await page.locator("#sdk-panel-types").innerText();
	assert.match(types, /onsapenter/);
	assert.match(types, /onAfterRendering/);
	assert.doesNotMatch(types, /ELEMENT_METHODS|RENDER_METHODS/);

	await page.goto(`https://docs.test${base}api/actions/ActionState.html`);
	await page.locator("#sdk-tab-constructor").click();
	assert.match(
		await page.locator("#sdk-panel-constructor").innerText(),
		/Throws:\s+When an action id is reserved/,
	);

	await page.goto(`https://docs.test${base}api/messaging/MessageHandler.html`);
	await page.locator("#sdk-tab-types").click();
	const messageType = page
		.locator("#sdk-panel-types .sdk-member-card")
		.filter({ hasText: "sap/ui/core/message/MessageType" });
	assert.match(await messageType.innerText(), /Warning/);

	await page.goto(`https://docs.test${base}api/spatial/stack/StackCarrierRegistry.html`);
	await page.locator("#sdk-tab-types").click();
	assert.match(await page.locator("#sdk-panel-types").innerText(), /getWallHeight\?\(/);

	for (const name of ["StackViewBase", "StackIsoView"]) {
		await page.goto(`https://docs.test${base}api/spatial/stack/${name}.html`);
		await page.locator("#sdk-tab-constructor").click();
		const panel = await page.locator("#sdk-panel-constructor").innerText();
		if (name === "StackViewBase") {
			assert.match(panel, /subclasses only/i);
			assert.doesNotMatch(panel, /new StackViewBase/);
		} else {
			assert.match(panel, /new StackIsoView/);
		}
	}
	await page.goto("https://docs.test" + base + "guides/recipes/scanner.html");
	const sample = page.locator(".sdk-sample-wrap").first();
	const frame = sample.frameLocator("iframe");
	const frameFirst = frame.getByText("First");
	const frameLast = frame.getByText("Last");
	const button = sample.locator(".sdk-sample-actions button");
	const background = page.locator("a.header-anchor").first();
	await frameFirst.waitFor();
	await assertLatestTheme(page, frame);
	await button.click();
	assert.ok(await background.evaluate((el) => !!el.closest("[inert]")), "page is inert");
	const first = sample.locator("button").first();

	const link = sample.locator(".sdk-sample-actions a");
	await sample.locator(".sdk-sample-card").evaluate((el) => {
		el.insertAdjacentHTML("afterbegin", '<div tabindex="-2">Skip</div>');
	});
	await first.focus();
	await page.keyboard.press("Shift+Tab");
	await assertFocused(frameLast, "Reverse wrap skips negative tab indices");
	await sample.locator('[tabindex="-2"]').evaluate((el) => el.remove());
	await link.evaluate((el) => {
		el.tabIndex = 1;
	});
	await link.focus();
	await page.keyboard.press("Shift+Tab");
	await assertFocused(frameLast, "Shift+Tab from the positive tab stop wraps into the frame");
	await page.keyboard.press("Tab");
	await assertFocused(link, "Tab wraps to the positive tab stop");
	await link.evaluate((el) => el.removeAttribute("tabindex"));
	await frameFirst.focus();
	await page.keyboard.press("Tab");
	await assertFocused(frameLast, "Tab reaches the last enabled button in the frame");
	await page.keyboard.press("Tab");
	await assertFocused(first, "Tab from the last iframe control wraps inside the modal");
	await page.keyboard.press("Shift+Tab");
	await assertFocused(sample.locator("iframe"), "Shift+Tab moves focus out of the toolbar");
	await assertFocused(frameLast, "Shift+Tab wraps into the frame");
	await page.keyboard.press("Shift+Tab");
	await page.keyboard.press("Shift+Tab");
	await assertFocused(
		link,
		"Shift+Tab from the first iframe control returns to the toolbar link",
	);
	await page.keyboard.press("Tab");
	await assertFocused(frameFirst, "Tab enters the frame from the toolbar link");
	await frameLast.evaluate((el) => {
		el.insertAdjacentHTML(
			"afterend",
			'<div contenteditable="true">Editor</div><button tabindex="-2">Skip</button><button tabindex="1">Early</button>',
		);
	});
	await first.focus();
	await page.keyboard.press("Shift+Tab");
	await assertFocused(
		frame.getByText("Editor"),
		"native reverse navigation respects editable, negative and positive tab stops",
	);
	await page.keyboard.press("Tab");
	await assertFocused(first, "Tab returns to the toolbar");
	await frameLast.evaluate((el) => {
		while (el.nextElementSibling) el.nextElementSibling.remove();
	});
	await first.evaluate((el) => {
		el.setAttribute("disabled", "");
	});
	await frameLast.focus();
	await page.keyboard.press("Tab");
	await assertFocused(
		sample.locator("button:enabled, a[href]").first(),
		"wrap skips a disabled first action",
	);
	await first.evaluate((el) => {
		el.removeAttribute("disabled");
	});
	await frameFirst.focus();
	await page.keyboard.press("Escape");
	await assertFocused(button, "Escape restores focus");
	assert.equal(await sample.getAttribute("aria-modal"), null);
	assert.ok(await background.evaluate((el) => !el.closest("[inert]")), "page is restored");
	await page
		.locator(".vp-doc table")
		.first()
		.evaluate((el) => {
			if (!(el instanceof HTMLTableElement)) throw new Error("Expected a table");
			const cell = el.insertRow().insertCell();
			cell.style.minWidth = "200vw";
			cell.innerHTML =
				'<a href="#tail">Tail link</a><details><summary>Tail summary</summary></details>';
		});
	const expandTable = page.getByLabel("Expand table", { exact: true }).first();
	await expandTable.focus();
	await page.keyboard.press("Enter");
	const table = page.locator(".sdk-table-modal-body");
	const tailLink = table.getByText("Tail link");
	await tailLink.focus();
	assert.ok(
		await background.evaluate((el) => !!el.closest("[inert]")),
		"table isolates background",
	);
	await page.keyboard.press("Tab");
	await assertFocused(table.locator("summary").last(), "Tab reaches the disclosure summary");
	await page.keyboard.press("Tab");
	const close = page.locator(".sdk-table-modal-close");
	await assertFocused(close, "Tab from the summary wraps to Close");
	await tailLink.evaluate((el) => {
		el.tabIndex = 1;
	});
	await page.keyboard.press("Shift+Tab");
	await assertFocused(tailLink, "Shift+Tab from Close reaches the positive tab stop");
	await page.keyboard.press("Tab");
	await assertFocused(close, "Tab from the positive tab stop returns to Close");
	await close.evaluate((el) => {
		const head = document.createElement("div");
		head.tabIndex = -1;
		el.before(head);
		head.focus();
	});
	await page.keyboard.press("Shift+Tab");
	await assertFocused(
		tailLink,
		"Shift+Tab before the first ordinary stop reaches the positive tab stop",
	);
	await table.evaluate((el) => {
		const tail = document.createElement("div");
		tail.tabIndex = -1;
		el.append(tail);
		tail.focus();
	});
	await page.keyboard.press("Tab");
	await assertFocused(
		tailLink,
		"Tab from a programmatically focused tail wraps to the first stop",
	);
	await page.keyboard.press("Escape");
	assert.ok(
		await background.evaluate((el) => !el.closest("[inert]")),
		"table restores background",
	);
	await assertFocused(expandTable, "Escape returns focus to the table trigger");
	await expandTable.click();
	await close.waitFor();
	await expandTable.evaluate((el) => {
		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
		if (!(el instanceof HTMLElement)) throw new Error("Expected a table trigger");
		el.click();
	});
	await close.waitFor();
	assert.ok(
		await background.evaluate((el) => !!el.closest("[inert]")),
		"same-tick reopen keeps the background inert",
	);
	await page.keyboard.press("Escape");

	await assertImageDragEnds(page, base);

	// Verify responsive navbar (no clipping with VersionSwitcher) and movable desktop sidebar at 960px.
	await page.setViewportSize({ width: 960, height: 820 });
	await page.goto("https://docs.test" + base + "migration/index.html");
	const versionSelect = page.locator(".VPNavBar .sdk-version-select");
	await versionSelect.waitFor();
	assert.equal(
		await versionSelect.inputValue(),
		base,
		"The selected snapshot matches the page even before deployment",
	);
	const navBounds = await page.evaluate(() => {
		const vw = window.innerWidth;
		const selectRect = document
			.querySelector(".VPNavBar .sdk-version-select")
			?.getBoundingClientRect();
		return {
			overflow: document.documentElement.scrollWidth - vw,
			selectRight: selectRect ? Math.round(selectRect.right) : Infinity,
			vw,
		};
	});
	assert.ok(
		navBounds.overflow <= 0,
		`Unexpected horizontal overflow at 960px: ${navBounds.overflow}`,
	);
	assert.ok(
		navBounds.selectRight <= navBounds.vw,
		`Version switcher clipped at 960px (${navBounds.selectRight} > ${navBounds.vw})`,
	);

	const resizer = page.locator(".sdk-sidebar-resizer");
	await resizer.focus();
	const initialWidth = Number(await resizer.getAttribute("aria-valuenow"));
	await page.keyboard.press("ArrowLeft");
	assert.equal(Number(await resizer.getAttribute("aria-valuenow")), initialWidth - 16);
	await page.keyboard.press("Enter");
	assert.equal(Number(await resizer.getAttribute("aria-valuenow")), initialWidth);

	const sidebarToggle = page.locator(".sdk-sidebar-toggle");
	await sidebarToggle.click();
	assert.equal(await sidebarToggle.getAttribute("aria-expanded"), "false");
	assert.equal(await resizer.count(), 0);
	await sidebarToggle.click();
	assert.equal(await sidebarToggle.getAttribute("aria-expanded"), "true");
	await resizer.waitFor();
	await assertSidebarDragEnds(resizer);
	await assertVersionSwitch(versionSelect);
} finally {
	await browser.close();
}
