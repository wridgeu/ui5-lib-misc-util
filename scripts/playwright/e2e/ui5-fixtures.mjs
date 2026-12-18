import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test as base, expect } from "@playwright/test";

/** @import * as pw from "@playwright/test" */
/** @import CoreModule from "sap/ui/core/Core" */
/** @import ReplayModule from "sap/ui/test/RecordReplay" */

/** @param {pw.Locator} locator */
export async function visibleBox(locator) {
	await locator.scrollIntoViewIfNeeded();
	const box = await locator.boundingBox();
	if (!box) throw new Error(`Expected a visible bounding box for ${locator}`);
	return box;
}

// Only framework libraries are bundled by the source server.
const SOURCE_INDEX =
	"/index.html?sap-ui-xx-componentPreload=off&sap-ui-xx-libraryPreloadFiles=ui5.misc.util:none";
const UI5_READY_TIMEOUT_MS = 30_000;
const I18N_PATH = resolve(
	import.meta.dirname,
	"../../../packages/demo-app/webapp/i18n/i18n.properties",
);

/**
 * Decode standard Java `.properties` escape sequences (`\uXXXX`, `\n`, `\r`,
 * `\t`, `\\`, and escaped whitespace/delimiters) to match OpenUI5's
 * `sap/base/i18n/ResourceBundle`.
 *
 * @param {string} raw
 * @returns {string}
 */
function unescapePropertiesValue(raw) {
	return raw.replace(/\\(u[0-9a-fA-F]{4}|.)/g, (_match, seq) => {
		if (seq.startsWith("u")) return String.fromCodePoint(Number.parseInt(seq.slice(1), 16));
		if (seq === "n") return "\n";
		if (seq === "r") return "\r";
		if (seq === "t") return "\t";
		return seq;
	});
}

/**
 * Parse `i18n.properties` once so E2E specs reference the exact same UI labels
 * as the demo views instead of duplicating strings or relying on loose regexes.
 */
function loadI18nBundle() {
	/** @type {Map<string,string>} */
	const map = new Map();
	const lines = readFileSync(I18N_PATH, "utf8").split(/\r?\n/);
	for (let i = 0; i < lines.length; i++) {
		let line = lines[i].trimStart();
		if (!line || line.startsWith("#") || line.startsWith("!")) continue;
		// Join backslash-continued lines per Java .properties syntax.
		while (line.endsWith("\\") && !line.endsWith("\\\\") && i + 1 < lines.length) {
			line = line.slice(0, -1) + lines[++i].trimStart();
		}
		const sepIdx = line.indexOf("=");
		if (sepIdx <= 0) continue;
		const key = line.slice(0, sepIdx).trim();
		const value = unescapePropertiesValue(line.slice(sepIdx + 1).trimStart());
		map.set(key, value);
	}
	return map;
}

const i18nBundle = loadI18nBundle();

/**
 * Look up an exact i18n string from `packages/demo-app/webapp/i18n/i18n.properties`.
 * Throws loudly on typos so a renamed i18n key fails immediately.
 *
 * @param {string} key
 * @returns {string}
 */
export function t(key) {
	const value = i18nBundle.get(key);
	if (value === undefined) {
		throw new Error(`Unknown demo-app i18n key: "${key}"`);
	}
	return value;
}

/**
 * Wait until OpenUI5 Core is ready and `sap/ui/test/RecordReplay.waitForUI5()`
 * reports no pending rendering, XHR/OData, or animation work.
 *
 * @param {pw.Page} page
 */
async function waitForUI5(page) {
	await page.waitForFunction(() => typeof globalThis.sap?.ui?.require === "function", null, {
		timeout: UI5_READY_TIMEOUT_MS,
	});
	await page.evaluate(
		(timeout) =>
			new Promise((resolveWait, rejectWait) => {
				globalThis.sap.ui.require(
					["sap/ui/core/Core", "sap/ui/test/RecordReplay"],
					/** @param {typeof CoreModule} Core @param {typeof ReplayModule} RecordReplay */
					(Core, RecordReplay) => {
						Core.ready()
							.then(() => RecordReplay.waitForUI5({ timeout }))
							.then(resolveWait, rejectWait);
					},
					rejectWait,
				);
			}),
		UI5_READY_TIMEOUT_MS,
	);
}

/**
 * @param {string} url
 */
function isBenignFlpSandboxProbe(url) {
	return (
		url.includes("library-preload.") ||
		url.includes("Component-preload.") ||
		url.includes("flexibility-bundle.json") ||
		url.includes("changes-bundle.json") ||
		url.includes("fioriSandboxConfig.json") ||
		url.includes("SAP-icons-TNT") ||
		url.includes("/sap/bc/lrep/") ||
		url.includes("/resources/sap/ushell/") ||
		url.includes("/test/i18n/i18n.properties") ||
		url.includes("/i18n/i18n_")
	);
}

/**
 * @typedef {{
 *   isFlp: boolean, t: typeof t, byId(localId: string): pw.Locator,
 *   waitForUI5(): Promise<void>, open(hashPattern?: string): Promise<void>,
 *   openFlpHash(hash: string): Promise<void>, expectPageTitle(title:string): Promise<void>,
 *   navigateCrossApp(target:NavigationTarget): Promise<void>,
 *   selectOption(localId:string, label:string): Promise<void>,
 *   eventLog(): pw.Locator, goBack(): Promise<void>,
 *   touchDrag(fromX:number, fromY:number, toX:number, toY:number, steps?:number): Promise<void>,
 *   touchHold(locator:pw.Locator, untilFn:() => Promise<void>): Promise<void>,
 *   installWebAudioSpy(): Promise<void>, readWebAudioSpy(): Promise<AudioSpy>
 * }} Ui5Helpers
 * @typedef {{flpMode:boolean, pageErrorGuard:void, consoleErrors:string[], ui5:Ui5Helpers}} Fixtures
 */

/**
 * Extended Playwright `test` fixture for OpenUI5 E2E specs:
 * - Auto-fixture fails teardown if any uncaught `pageerror` fired (preserving stacks).
 * - Exposes `ui5` helpers for route navigation, `RecordReplay.waitForUI5()`,
 *   view-scoped ID lookup, `sap.m.Select` interaction, touch gestures, and console tracking.
 * @type {pw.TestType<pw.PlaywrightTestArgs & pw.PlaywrightTestOptions & Fixtures, pw.PlaywrightWorkerArgs & pw.PlaywrightWorkerOptions>}
 */
export const test = base.extend({
	flpMode: [false, { option: true }],
	pageErrorGuard: [
		/** @param {{page:pw.Page}} args @param {() => Promise<void>} use @param {pw.TestInfo} testInfo */
		async ({ page }, use, testInfo) => {
			/** @type {string[]} */
			const pageErrors = [];
			/** @param {Error} err */
			const onPageError = (err) => {
				pageErrors.push(err.stack || err.message);
			};
			page.on("pageerror", onPageError);

			await use();

			page.off("pageerror", onPageError);
			if (pageErrors.length > 0) {
				await testInfo.attach("page-errors.txt", {
					body: pageErrors.join("\n\n"),
					contentType: "text/plain",
				});
				if (testInfo.status === testInfo.expectedStatus) {
					expect(pageErrors, `Uncaught page errors:\n${pageErrors.join("\n")}`).toEqual(
						[],
					);
				}
			}
		},
		{ auto: true },
	],
	consoleErrors: async ({ page, flpMode }, use) => {
		/** @type {string[]} */
		const errors = [];
		/** @param {pw.Response} res */
		const onResponse = (res) => {
			if (res.status() === 404 && !isBenignFlpSandboxProbe(res.url())) {
				errors.push(`HTTP 404: ${res.url()}`);
			}
		};
		/** @param {pw.ConsoleMessage} msg */
		const onConsole = (msg) => {
			if (msg.type() !== "error") return;
			const text = msg.text();
			if (text.includes("Permissions policy violation: unload")) return;
			if (
				flpMode &&
				(text.includes("library-preload.") ||
					text.includes("LrepConnector") ||
					text.includes("flexibility-bundle.json") ||
					text.includes("changes-bundle.json") ||
					text.includes("SAP-icons-TNT") ||
					text ===
						"Failed to load resource: the server responded with a status of 404 (Not Found)")
			) {
				return;
			}
			errors.push(text);
		};
		if (flpMode) {
			page.on("response", onResponse);
		}
		page.on("console", onConsole);

		await use(errors);

		if (flpMode) {
			page.off("response", onResponse);
		}
		page.off("console", onConsole);
	},
	/** @param {{page: pw.Page, flpMode:boolean}} args @param {(helpers: Ui5Helpers) => Promise<void>} use */
	ui5: async ({ page, flpMode }, use) => {
		/** @param {string} localId */
		const byId = (localId) => page.locator(`[id$="--${localId}"]`);

		/** @param {string} componentName @param {boolean} shouldExist */
		const waitForComponentPresence = async (componentName, shouldExist) => {
			await page.waitForFunction(
				({ name, expected }) => {
					const Registry = globalThis.sap?.ui?.require?.("sap/ui/core/ComponentRegistry");
					if (!Registry) return !expected;
					const present = Object.values(Registry.all()).some(
						(c) => c.getMetadata().getName() === name,
					);
					return present === expected;
				},
				{ name: componentName, expected: shouldExist },
				{ timeout: UI5_READY_TIMEOUT_MS },
			);
		};

		/** @param {string} url @param {{name:string, present:boolean}} [expectedComponent] */
		const gotoAndWait = async (url, expectedComponent) => {
			// When already inside `/test/flp.html`, update the hash in place rather than
			// calling `page.goto()` so query params added by ushell/preview-middleware
			// never trigger an accidental full-page reload (true FLP in-page navigation).
			const hashIdx = url.indexOf("#");
			const currentUrl = page.url();
			const sameFlpDocument =
				flpMode &&
				hashIdx >= 0 &&
				currentUrl.startsWith("http") &&
				new URL(currentUrl).pathname === url.slice(0, hashIdx);

			if (sameFlpDocument) {
				const targetHash = url.slice(hashIdx);
				await page.evaluate((h) => {
					window.location.hash = h;
				}, targetHash);
			} else {
				const response = await page.goto(url, { waitUntil: "domcontentloaded" });
				// Same-document hash navigations return `null` (no new HTTP request).
				if (response && !response.ok()) {
					throw new Error(`Failed to load ${url} (HTTP ${response.status()})`);
				}
			}
			if (expectedComponent) {
				await waitForComponentPresence(expectedComponent.name, expectedComponent.present);
			}
			// Wait for the target lifecycle transition before checking for pending UI5 work.
			await waitForUI5(page);
		};

		/** @type {Ui5Helpers} */
		const ui5 = {
			isFlp: flpMode,
			t,
			byId,
			waitForUI5: () => waitForUI5(page),
			async open(hashPattern = "") {
				const url = flpMode
					? hashPattern
						? `/test/flp.html#app-preview&/${hashPattern}`
						: "/test/flp.html#app-preview"
					: hashPattern
						? `${SOURCE_INDEX}#${hashPattern}`
						: SOURCE_INDEX;
				await gotoAndWait(
					url,
					flpMode ? { name: "demo.util.app.Component", present: true } : undefined,
				);
			},
			async openFlpHash(flpHash) {
				if (!flpMode) {
					throw new Error(
						"openFlpHash() is only available in FLP mode (e2e-flp project).",
					);
				}
				const normalized = flpHash.startsWith("#") ? flpHash.slice(1) : flpHash;
				const expectedComponent =
					normalized === "Shell-home"
						? { name: "demo.util.app.Component", present: false }
						: normalized.startsWith("app-preview")
							? { name: "demo.util.app.Component", present: true }
							: normalized.startsWith("companion-display")
								? { name: "demo.flp.companion.Component", present: true }
								: undefined;
				await gotoAndWait(
					normalized ? `/test/flp.html#${normalized}` : "/test/flp.html",
					expectedComponent,
				);
			},
			async expectPageTitle(title) {
				if (flpMode) {
					const titleText = page.locator("#shellAppTitle .sapUshellAppTitleText");
					await expect(titleText).toBeVisible();
					await expect(titleText).toHaveText(title);
				} else {
					await expect(
						page.getByRole("heading", { level: 1, name: title, exact: true }),
					).toBeVisible();
				}
			},
			async navigateCrossApp({ semanticObject, action, params, appSpecificRoute }) {
				if (!flpMode) {
					throw new Error(
						"navigateCrossApp() is only available in FLP mode (e2e-flp project).",
					);
				}
				const normalizedRoute = appSpecificRoute
					? appSpecificRoute.startsWith("&/")
						? appSpecificRoute
						: `&/${appSpecificRoute}`
					: undefined;
				await page.evaluate(
					async ({
						semanticObject: so,
						action: act,
						params: p,
						appSpecificRoute: route,
					}) => {
						const container = globalThis.sap?.ushell?.Container;
						if (!container) {
							throw new Error("sap.ushell.Container is not available");
						}
						const navService = await container.getServiceAsync("Navigation");
						await navService.navigate({
							target: { semanticObject: so, action: act },
							...(p ? { params: p } : {}),
							...(route ? { appSpecificRoute: route } : {}),
						});
					},
					{ semanticObject, action, params, appSpecificRoute: normalizedRoute },
				);
				if (semanticObject === "companion" && action === "display") {
					await waitForComponentPresence("demo.flp.companion.Component", true);
				} else if (semanticObject === "app" && action === "preview") {
					await waitForComponentPresence("demo.util.app.Component", true);
				}
				await waitForUI5(page);
			},
			async selectOption(selectLocalId, exactLabel) {
				await byId(selectLocalId).click();
				await page
					.locator("[role='listbox'].sapMSelectList")
					.getByRole("option", { name: exactLabel, exact: true })
					.click();
				await waitForUI5(page);
			},
			eventLog() {
				return page.getByRole("textbox", { name: t("eventLog.eventLog"), exact: true });
			},
			async goBack() {
				if (flpMode) {
					await page.locator("#backBtn").click();
				} else {
					await page.getByRole("button", { name: "Back", exact: true }).click();
				}
				await waitForUI5(page);
			},
			/**
			 * Dispatches a real Chromium touch drag via CDP `Input.dispatchTouchEvent`
			 * (Playwright's `page.touchscreen` only provides `tap()`).
			 */
			async touchDrag(fromX, fromY, toX, toY, steps = 10) {
				const cdp = await page.context().newCDPSession(page);
				try {
					await cdp.send("Input.dispatchTouchEvent", {
						type: "touchStart",
						touchPoints: [{ x: fromX, y: fromY, id: 1 }],
					});
					try {
						for (let i = 1; i <= steps; i++) {
							const ratio = i / steps;
							await cdp.send("Input.dispatchTouchEvent", {
								type: "touchMove",
								touchPoints: [
									{
										x: fromX + (toX - fromX) * ratio,
										y: fromY + (toY - fromY) * ratio,
										id: 1,
									},
								],
							});
						}
					} finally {
						await cdp
							.send("Input.dispatchTouchEvent", {
								type: "touchEnd",
								touchPoints: [],
							})
							.catch(() => {});
					}
				} finally {
					await cdp.detach().catch(() => {});
				}
			},
			/**
			 * Holds a real Chromium touch point on the center of `locator` until `untilFn()`
			 * resolves, guaranteeing `touchEnd` and CDP detach in `finally`.
			 */
			async touchHold(locator, untilFn) {
				const box = await visibleBox(locator);
				const cdp = await page.context().newCDPSession(page);
				try {
					await cdp.send("Input.dispatchTouchEvent", {
						type: "touchStart",
						touchPoints: [
							{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 },
						],
					});
					try {
						await untilFn();
					} finally {
						await cdp
							.send("Input.dispatchTouchEvent", {
								type: "touchEnd",
								touchPoints: [],
							})
							.catch(() => {});
					}
				} finally {
					await cdp.detach().catch(() => {});
				}
			},
			/**
			 * Transparently wraps Chromium's real `window.AudioContext` before page scripts run so
			 * E2E specs can assert real oscillator synthesis, `AudioBuffer` decoding, mute/volume
			 * changes, and FLP `AudioContext.close()` teardown without faking the Web Audio engine.
			 */
			async installWebAudioSpy() {
				await page.addInitScript(() => {
					const NativeAudioContext = window.AudioContext;
					if (!NativeAudioContext || window.__webAudioSpy) {
						return;
					}
					/** @type {AudioSpy} */
					const spy = {
						contextsCreated: 0,
						contextsClosed: 0,
						resumeCalls: 0,
						oscillators: [],
						bufferSources: [],
						masterGainValues: [],
					};
					window.__webAudioSpy = spy;

					class InstrumentedAudioContext extends NativeAudioContext {
						/** @param {AudioContextOptions} [options] */
						constructor(options) {
							super(options);
							spy.contextsCreated++;
							this._isFirstGain = true;
						}

						resume() {
							spy.resumeCalls++;
							return super.resume();
						}

						close() {
							spy.contextsClosed++;
							return super.close();
						}

						createGain() {
							const node = super.createGain();
							if (this._isFirstGain) {
								this._isFirstGain = false;
								const origSet = node.gain.setValueAtTime.bind(node.gain);
								node.gain.setValueAtTime = (value, time) => {
									spy.masterGainValues.push(value);
									return origSet(value, time);
								};
								if (typeof node.gain.setTargetAtTime === "function") {
									const origTarget = node.gain.setTargetAtTime.bind(node.gain);
									node.gain.setTargetAtTime = (target, time, tc) => {
										spy.masterGainValues.push(target);
										return origTarget(target, time, tc);
									};
								}
							}
							return node;
						}

						createOscillator() {
							const osc = super.createOscillator();
							/** @type {AudioSpy["oscillators"][number]} */
							const record = {
								type: osc.type,
								frequencies: [],
								startCalls: 0,
								stopCalls: 0,
							};
							spy.oscillators.push(record);
							const origSetFreq = osc.frequency.setValueAtTime.bind(osc.frequency);
							osc.frequency.setValueAtTime = (value, time) => {
								record.type = osc.type;
								record.frequencies.push(value);
								return origSetFreq(value, time);
							};
							const origStart = osc.start.bind(osc);
							osc.start = (when) => {
								record.type = osc.type;
								record.startCalls++;
								return origStart(when);
							};
							const origStop = osc.stop.bind(osc);
							osc.stop = (when) => {
								record.stopCalls++;
								return origStop(when);
							};
							return osc;
						}

						createBufferSource() {
							const src = super.createBufferSource();
							const record = { duration: 0, startCalls: 0 };
							spy.bufferSources.push(record);
							const origStart = src.start.bind(src);
							src.start = (when) => {
								record.duration = src.buffer?.duration ?? 0;
								record.startCalls++;
								return origStart(when);
							};
							return src;
						}
					}

					window.AudioContext = InstrumentedAudioContext;
				});
			},
			readWebAudioSpy() {
				return page.evaluate(() => {
					if (!window.__webAudioSpy) throw new Error("Web Audio spy was not installed");
					return window.__webAudioSpy;
				});
			},
		};

		await use(ui5);
	},
});

export { expect };
