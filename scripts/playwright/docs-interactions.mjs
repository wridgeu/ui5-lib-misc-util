import assert from "node:assert/strict";

/** Resolve the simulated UI5 module loads in reverse order.
 * @param {import("@playwright/test").Page} page
 * @param {import("@playwright/test").FrameLocator} frame
 */
export async function assertLatestTheme(page, frame) {
	const themeSwitch = page.locator(".VPSwitchAppearance:visible").first();
	const body = frame.locator("body");
	await body.evaluate((el) => {
		/** @type {Array<(module: {setTheme: (theme: string) => void}) => void>} */
		const pending = [];
		/** @param {unknown} _modules @param {(typeof pending)[number]} callback */
		function requireTheme(_modules, callback) {
			pending.unshift(callback);
			el.dataset.queued = String(pending.length);
		}
		Object.assign(window, { sap: { ui: { require: requireTheme } } });
		el.addEventListener("applyThemes", () => {
			for (const apply of pending)
				apply({
					setTheme: (theme) => {
						el.dataset.theme = theme;
					},
				});
		});
	});
	await themeSwitch.click();
	await frame.locator('body[data-queued="1"]').waitFor();
	await themeSwitch.click();
	await frame.locator('body[data-queued="2"]').waitFor();
	await body.dispatchEvent("applyThemes");
	const expected =
		(await themeSwitch.getAttribute("aria-checked")) === "true"
			? "sap_horizon_dark"
			: "sap_horizon";
	assert.equal(
		await body.getAttribute("data-theme"),
		expected,
		"old UI5 loaders must apply the current theme",
	);
}

/** Release a real mouse pointer without lifting the button.
 * @param {import("@playwright/test").Locator} target
 * @param {string} activeClass
 */
async function interruptDrag(target, activeClass) {
	const { mouse } = target.page();
	await target.evaluate((el) =>
		el.addEventListener(
			"pointerdown",
			(e) => {
				if (e instanceof PointerEvent) el.setAttribute("data-pointer", String(e.pointerId));
			},
			{ once: true },
		),
	);
	const rect = await target.boundingBox();
	assert.ok(rect);
	const x = rect.x + rect.width / 2;
	const y = rect.y + rect.height / 2;
	await mouse.move(x, y);
	await mouse.down();
	try {
		await mouse.move(x + 18, y);
		assert.ok(await target.evaluate((el, key) => el.classList.contains(key), activeClass));
		await target.evaluate((el) =>
			el.releasePointerCapture(Number(el.getAttribute("data-pointer"))),
		);
		await mouse.move(x + 26, y);
		assert.equal(
			await target.evaluate((el, key) => el.classList.contains(key), activeClass),
			false,
			activeClass + " survived loss of capture",
		);
	} finally {
		await mouse.up();
	}
}

/** @param {import("@playwright/test").Page} page @param {string} base */
export async function assertImageDragEnds(page, base) {
	await page
		.locator(".vp-doc")
		.first()
		.evaluate((el, path) => {
			const image = new Image();
			image.alt = "Capture test";
			image.src = path + "images/feedback/waveforms.svg";
			el.prepend(image);
		}, base);
	await page.locator('img.sdk-zoomable-image[alt="Capture test"]').click();
	await page
		.locator(".sdk-image-modal-controls")
		.getByRole("button", { name: "Zoom in", exact: true })
		.click();
	await interruptDrag(
		page.locator(".sdk-image-modal-canvas"),
		"sdk-image-modal-canvas--dragging",
	);
	await page.keyboard.press("Escape");
}

/** @param {import("@playwright/test").Locator} resizer */
export async function assertSidebarDragEnds(resizer) {
	await interruptDrag(resizer, "sdk-sidebar-resizer--active");
	assert.equal(
		await resizer.evaluate(() =>
			document.documentElement.classList.contains("sdk-sidebar-resizing"),
		),
		false,
	);
	assert.equal(
		await resizer.evaluate(() => localStorage.getItem("ui5-docs-sidebar-width")),
		await resizer.getAttribute("aria-valuenow"),
	);
}

/** @param {import("@playwright/test").Locator} select */
export async function assertVersionSwitch(select) {
	const page = select.page();
	const target = await select.evaluate((el) => {
		if (!(el instanceof HTMLSelectElement)) throw new Error("Missing version selector");
		const choice = Array.from(el.options).find((o) => !o.disabled && !o.selected);
		if (!choice) throw new Error("Missing alternate version");
		const current = el.value;
		const fetch = window.fetch;
		/** @type {AbortSignal[]} */
		const probes = [];
		window.fetch = (_url, options) => {
			if (options?.signal) probes.push(options.signal);
			return new Promise(() => {});
		};
		try {
			el.value = choice.value;
			el.dispatchEvent(new Event("change"));
			el.value = current;
			el.dispatchEvent(new Event("change"));
			return { path: choice.value, cancelled: probes[0]?.aborted };
		} finally {
			window.fetch = fetch;
		}
	});
	assert.ok(target.cancelled, "returning to the current snapshot cancels a stale probe");
	await page.evaluate(() => history.replaceState(null, "", "?test=1#heading"));
	const destination = new URL(target.path, page.url());
	await page.route(destination.href + "**", (route) =>
		route.fulfill({ status: route.request().method() === "HEAD" ? 405 : 200, body: "ok" }),
	);
	await Promise.all([
		page.waitForURL((u) => u.pathname.startsWith(destination.pathname)),
		select.selectOption(target.path),
	]);
	assert.equal(
		page.url(),
		destination.href + "migration/index.html?test=1#heading",
		"HEAD unsupported, deep link retained",
	);
}
