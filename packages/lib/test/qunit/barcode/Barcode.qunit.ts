import Lib from "sap/ui/core/Lib";
import Element from "sap/ui/core/Element";
import Input from "sap/m/Input";
import Label from "sap/m/Label";
import VBox from "sap/m/VBox";
import ColumnLayout from "sap/ui/layout/form/ColumnLayout";
import Form from "sap/ui/layout/form/Form";
import FormContainer from "sap/ui/layout/form/FormContainer";
import FormElement from "sap/ui/layout/form/FormElement";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import JSONModel from "sap/ui/model/json/JSONModel";
import Barcode from "ui5/misc/util/barcode/Barcode";
import type { BarcodeEncoder, BarcodeRenderRequest } from "ui5/misc/util/barcode/BarcodeEncoder";
import BarcodeGenerator from "ui5/misc/util/barcode/BarcodeGenerator";
import type BarcodeSymbology from "ui5/misc/util/barcode/BarcodeSymbology";

function waitForEvent(
	control: Barcode,
	eventName: "rendered" | "error",
): Promise<Record<string, unknown>> {
	const opposite = eventName === "rendered" ? "error" : "rendered";
	return new Promise((resolve, reject) => {
		const cleanup = () => {
			control.detachEvent(eventName, onTarget);
			control.detachEvent(opposite, onOpposite);
		};
		const onTarget = (ev: { getParameters: () => Record<string, unknown> }) => {
			cleanup();
			resolve(ev.getParameters());
		};
		const onOpposite = (ev: { getParameters: () => Record<string, unknown> }) => {
			cleanup();
			reject(
				new Error(
					`Expected '${eventName}' event but received '${opposite}': ${JSON.stringify(ev.getParameters())}`,
				),
			);
		};
		control.attachEvent(eventName, onTarget);
		control.attachEvent(opposite, onOpposite);
	});
}

let control: Barcode | null = null;

QUnit.module("ui5.misc.util.barcode.Barcode", {
	afterEach() {
		control?.destroy();
		control = null;
	},
});

for (const [textColor, expected] of [
	["#123456", "#123456"],
	["rgba(0, 128, 255, 0)", "#0080ff"],
	["color(display-p3 1 0 0)", "#000000"],
]) {
	QUnit.test(
		"mounted and exported bars use the same theme text color for " + textColor,
		async (assert) => {
			control = new Barcode({
				value: "A",
				symbology: "Code128",
				preserveLightSurface: false,
			});
			const host = document.createElement("div");
			host.style.setProperty("--sapTextColor", textColor);
			host.style.setProperty("--sapContent_LabelColor", "#abcdef");
			document.getElementById("qunit-fixture")!.appendChild(host);
			const ready = waitForEvent(control, "rendered");
			control.placeAt(host);
			await nextUIUpdate();
			await ready;
			const stroke = control
				.getDomRef("surface")
				?.querySelector("[stroke]")
				?.getAttribute("stroke");
			assert.strictEqual(stroke?.toLowerCase(), expected, "initial bars use the text color");
			assert.ok(
				(await control.exportSVG()).toLowerCase().includes('stroke="' + expected + '"'),
				"export matches",
			);
		},
	);
}

QUnit.test("translucent theme text does not break barcode rendering", async (assert) => {
	control = new Barcode({ value: "A", symbology: "Code128", preserveLightSurface: false });
	const host = document.createElement("div");
	const style = document.createElement("style");
	style.textContent = ".testTranslucentTheme { color: rgba(0, 128, 255, 0.87) !important; }";
	host.appendChild(style);
	control.addStyleClass("testTranslucentTheme");
	document.getElementById("qunit-fixture")!.appendChild(host);
	const ready = waitForEvent(control, "rendered");
	control.placeAt(host);
	await nextUIUpdate();
	await ready;
	assert.strictEqual(getComputedStyle(control.getDomRef()!).color, "rgba(0, 128, 255, 0.87)");
	assert.ok((await control.exportSVG()).includes("#0080ff"));
	assert.ok(control.getDomRef("surface")?.querySelector("svg"));
});

QUnit.test(
	"ancestor contrast changes refresh mounted bars and exports together",
	async (assert) => {
		const host = document.createElement("div");
		host.style.setProperty("--sapTextColor", "#112233");
		document.getElementById("qunit-fixture")!.appendChild(host);
		control = new Barcode({ value: "A", symbology: "Code128", preserveLightSurface: false });
		const ready = waitForEvent(control, "rendered");
		control.placeAt(host);
		await nextUIUpdate();
		await ready;
		host.style.setProperty("--sapTextColor", "#cc2244");
		await new Promise((resolve) => setTimeout(resolve, 0));
		assert.strictEqual(
			control.getDomRef("surface")?.querySelector("[stroke]")?.getAttribute("stroke"),
			"#cc2244",
		);
		assert.ok((await control.exportSVG()).includes('stroke="#cc2244"'));
	},
);

QUnit.test("style class changes refresh mounted bars and exports together", async (assert) => {
	control = new Barcode({
		value: "A",
		symbology: "Code128",
		preserveLightSurface: false,
		enlargeable: true,
	});
	const style = document.createElement("style");
	style.textContent = ".ui5MiscUtilBarcode.testDynamicColor { color: rgb(10, 20, 30); }";
	document.getElementById("qunit-fixture")!.appendChild(style);
	const ready = waitForEvent(control, "rendered");
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	await ready;
	const stroke = () =>
		control?.getDomRef("surface")?.querySelector("[stroke]")?.getAttribute("stroke");
	const initial = stroke();
	for (const enabled of [true, false]) {
		const updated = waitForEvent(control, "rendered");
		control.toggleStyleClass("testDynamicColor", enabled);
		await Promise.resolve();
		await nextUIUpdate();
		await updated;
		assert.strictEqual(stroke(), enabled ? "#0a141e" : initial);
		assert.ok((await control.exportSVG()).includes('stroke="' + stroke() + '"'));
	}
	const recolored = waitForEvent(control, "rendered");
	control.getDomRef()!.setAttribute("style", "color: rgb(30, 20, 10)");
	await Promise.resolve();
	await nextUIUpdate();
	await recolored;
	assert.strictEqual(stroke(), "#1e140a", "inline color changes reach the rendered barcode");
	assert.ok((await control.exportSVG()).includes('stroke="#1e140a"'));
	const generator = control.getGenerator();
	const encode = generator.toSVG.bind(generator);
	let resume!: () => void;
	const gate = new Promise<void>((resolve) => {
		resume = resolve;
	});
	generator.toSVG = async (request) => {
		await gate;
		return encode(request);
	};
	const restored = waitForEvent(control, "rendered");
	control.setWidth("15rem");
	await nextUIUpdate();
	assert.ok(control.getDomRef()?.classList.contains("ui5MiscUtilBarcode--loading"));
	assert.strictEqual(control.getDomRef()?.getAttribute("role"), "img");
	assert.notOk(control.getDomRef()?.hasAttribute("tabindex"));
	assert.ok(control.getDomRef("status")?.textContent);
	resume();
	await restored;
	assert.strictEqual(stroke(), initial);
	assert.strictEqual(control.getDomRef()?.getAttribute("role"), "button");
	assert.ok(
		(await control.exportSVG()).includes('stroke="' + stroke() + '"'),
		"cache matches the patched DOM",
	);
});

for (const value of ["A", "NOT-A-VALID-EAN13"]) {
	QUnit.test(
		"a color change cannot encode an empty or failed value after " + value,
		async (assert) => {
			const valid = value === "A";
			control = new Barcode({
				value,
				symbology: valid ? "Code128" : "EAN13",
				preserveLightSurface: false,
			});
			let errors = 0;
			let attempts = 0;
			const generator = control.getGenerator();
			const encode = generator.toSVG.bind(generator);
			generator.toSVG = (request) => {
				attempts++;
				return encode(request);
			};
			control.attachError(() => {
				errors++;
			});
			const settled = waitForEvent(control, valid ? "rendered" : "error");
			control.placeAt("qunit-fixture");
			await nextUIUpdate();
			await settled;
			control.getDomRef()!.setAttribute("style", "color: red");
			if (valid) control.setValue("   ");
			await nextUIUpdate();
			assert.strictEqual(attempts, 1, "color mutation did not start a second encode");
			assert.strictEqual(errors, valid ? 0 : 1);
			if (!valid) {
				const message = control.getDomRef("status")?.textContent;
				control.setWidth("12rem");
				await nextUIUpdate();
				assert.strictEqual(
					attempts,
					1,
					"discarded inline color does not retry the failure",
				);
				const style = document.createElement("style");
				style.textContent = ".ui5MiscUtilBarcode.failedTint { color: red; }";
				document.getElementById("qunit-fixture")!.appendChild(style);
				control.addStyleClass("failedTint");
				control.setWidth("13rem");
				await nextUIUpdate();
				assert.strictEqual(
					attempts,
					1,
					"persistent class changes do not retry the failure",
				);
				assert.strictEqual(control.getDomRef("status")?.textContent, message);
				control.onThemeChanged();
				await nextUIUpdate();
				assert.strictEqual(attempts, 1, "theme switches do not retry failed data");
				const recovered = waitForEvent(control, "rendered");
				control.setValue("4006381333931");
				await nextUIUpdate();
				await recovered;
				assert.strictEqual(attempts, 2, "correcting the data starts a new encode");
				assert.strictEqual(errors, 1);
				assert.ok(control.getDomRef("surface")?.querySelector("svg"));
			}
		},
	);
}

for (const failed of [false, true]) {
	QUnit.test(
		"ancestor observation ends on " + (failed ? "failure" : "aggregation removal"),
		async (assert) => {
			const barcode = new Barcode({
				value: "A",
				symbology: failed ? "EAN13" : "Code128",
				preserveLightSurface: false,
			});
			const host = new VBox({ items: [barcode] });
			const live = new Set<MutationObserver>();
			const { observe, disconnect } = MutationObserver.prototype;
			try {
				MutationObserver.prototype.observe = function (target, options) {
					if (
						target === barcode.getDomRef() &&
						options?.attributeFilter?.includes("style")
					)
						live.add(this);
					observe.call(this, target, options);
				};
				MutationObserver.prototype.disconnect = function () {
					live.delete(this);
					disconnect.call(this);
				};
				if (failed) {
					barcode.attachError(() => {
						assert.strictEqual(
							live.size,
							0,
							"observer disconnected before error delivery",
						);
					});
				}
				const done = waitForEvent(barcode, failed ? "error" : "rendered");
				host.placeAt("qunit-fixture");
				await nextUIUpdate();
				await done;
				if (!failed) {
					assert.strictEqual(live.size, 1);
					host.removeItem(barcode);
					await nextUIUpdate();
				}
				await Promise.resolve();
				assert.strictEqual(live.size, 0);
			} finally {
				MutationObserver.prototype.observe = observe;
				MutationObserver.prototype.disconnect = disconnect;
				host.destroy();
				barcode.destroy();
			}
		},
	);
}

QUnit.test("a theme change retires an in-flight render immediately", async (assert) => {
	control = new Barcode({ value: "A", preserveLightSurface: false });
	let complete!: (svg: string) => void;
	const generator = control.getGenerator();
	const original = generator.toSVG.bind(generator);
	generator.toSVG = () =>
		new Promise((resolve) => {
			complete = resolve;
		});
	let events = 0;
	control.attachRendered(() => {
		events++;
	});
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	control.onThemeChanged();
	generator.toSVG = original;
	complete('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>');
	await Promise.resolve();
	assert.strictEqual(events, 0);
});

QUnit.test("significant spaces survive rendering, export and enlargement", async (assert) => {
	const value = " A ";
	control = new Barcode({ value: "A", symbology: "Code128", enlargeable: true });
	const ready = waitForEvent(control, "rendered");
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	await ready;
	const label = () => control?.getDomRef()?.getAttribute("aria-label");
	const originalLabel = label();
	const mountedViewBox = (barcode: Barcode) =>
		barcode.getDomRef("surface")!.querySelector("svg")!.getAttribute("viewBox");
	const originalViewBox = mountedViewBox(control);
	const originalExport = await control.exportSVG();
	const updated = waitForEvent(control, "rendered");
	control.setValue(value);
	await nextUIUpdate();
	assert.strictEqual((await updated).value, value);
	assert.strictEqual(
		label(),
		originalLabel,
		"the default accessible label ignores edge whitespace",
	);
	const request: BarcodeRenderRequest = {
		value,
		symbology: "Code128",
		scale: control.getScale(),
		rotation: control.getRotation(),
		quietZone: control.getQuietZone(),
		showText: control.getShowText(),
		foregroundColor: "#000000",
		backgroundColor: "#ffffff",
	};
	const expected = await control.getGenerator().toSVG(request);
	const exported = await control.exportSVG();
	assert.notStrictEqual(exported, originalExport, "padding changes the exported barcode");
	assert.notStrictEqual(
		mountedViewBox(control),
		originalViewBox,
		"padding changes the mounted Code128 width",
	);
	assert.strictEqual(exported, expected, "matches the unmodified generator request");
	const viewBox = (svg: string) =>
		new DOMParser()
			.parseFromString(svg, "image/svg+xml")
			.documentElement.getAttribute("viewBox");
	assert.strictEqual(mountedViewBox(control), viewBox(expected));
	control.openEnlargeDialog();
	const enlarged = control
		.getDependents()[0]
		.findAggregatedObjects(true, (o) => o instanceof Barcode)[0] as Barcode;
	assert.strictEqual(enlarged.getValue(), value);
	assert.strictEqual(enlarged.getAlt(), label());
	await waitForEvent(enlarged, "rendered");
	const enlargedSvg = await control
		.getGenerator()
		.toSVG({ ...request, scale: enlarged.getScale() });
	assert.strictEqual(
		mountedViewBox(enlarged),
		viewBox(enlargedSvg),
		"dialog renders the padded barcode at its own scale",
	);
});

QUnit.test(
	"default accessible labels trim spaces and tabs and respect explicit alt text",
	async (assert) => {
		control = new Barcode({ value: "  A\t", symbology: "Code128" });
		const ready = waitForEvent(control, "rendered");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		await ready;
		assert.strictEqual(control.getDomRef()?.getAttribute("aria-label"), "Code128 barcode: A");
		control.setAlt("Shipping label");
		await nextUIUpdate();
		assert.strictEqual(control.getDomRef()?.getAttribute("aria-label"), "Shipping label");
	},
);

QUnit.test("a missing translation falls back to readable label text", (assert) => {
	control = new Barcode({ value: " A ", symbology: "Code128" });
	const bundle = Lib.getResourceBundleFor("ui5.misc.util")!;
	const text = sinon
		.stub(bundle, "getText")
		.callsFake((key: string, _args?: unknown[], ignoreKeyFallback?: boolean) =>
			ignoreKeyFallback ? undefined : key,
		);
	try {
		assert.strictEqual(control._getAccessibleLabel(), "Code128 barcode: A");
	} finally {
		text.restore();
	}
});

QUnit.test("renders Empty state for blank values without firing error", async (assert) => {
	let errorCount = 0;
	control = new Barcode({
		value: "",
		symbology: "Code128",
		error: () => {
			errorCount++;
		},
	});
	control.placeAt("qunit-fixture");
	await nextUIUpdate();

	const dom = control.getDomRef();
	assert.ok(dom?.classList.contains("ui5MiscUtilBarcode--empty"), "renders Empty modifier class");
	assert.strictEqual(
		dom?.classList.contains("ui5MiscUtilBarcode--collapsed"),
		false,
		"default emptyBehavior is Placeholder",
	);
	assert.strictEqual(errorCount, 0, "does not fire error event when value is empty");

	control.setEmptyBehavior("Collapse");
	await nextUIUpdate();
	assert.ok(
		control.getDomRef()?.classList.contains("ui5MiscUtilBarcode--collapsed"),
		"Collapse emptyBehavior hides the empty control",
	);
});

QUnit.test("renders crisp SVG and fires rendered event for valid bound values", async (assert) => {
	const model = new JSONModel({ hu: "HU-000184920", symbology: "Code128" });
	control = new Barcode({
		value: "{/hu}",
		symbology: "{/symbology}",
		width: "16rem",
		height: "6rem",
	});
	control.setModel(model);

	const renderedPromise = waitForEvent(control, "rendered");
	control.placeAt("qunit-fixture");
	await nextUIUpdate();

	const params = await renderedPromise;
	assert.strictEqual(params.symbology, "Code128", "rendered event carries symbology");
	assert.strictEqual(params.value, "HU-000184920", "rendered event carries value");

	const dom = control.getDomRef();
	assert.ok(dom?.classList.contains("ui5MiscUtilBarcode--ready"), "control enters Ready state");
	assert.ok(
		dom?.classList.contains("ui5MiscUtilBarcode--lightSurface"),
		"preserveLightSurface defaults to true",
	);
	assert.strictEqual(dom?.getAttribute("role"), "img", "non-interactive barcode has role=img");
	assert.ok(
		dom?.getAttribute("aria-label")?.includes("HU-000184920"),
		"aria-label includes value",
	);

	const svg = dom?.querySelector("svg.ui5MiscUtilBarcodeSvg");
	assert.ok(svg instanceof SVGSVGElement, "mounted a native SVG inside the surface");
	assert.strictEqual(svg?.getAttribute("aria-hidden"), "true", "inner SVG is aria-hidden");

	// Export convenience methods work directly from the control
	const pngDataUrl = await control.exportDataURL();
	assert.ok(pngDataUrl.startsWith("data:image/png;base64,"), "exportDataURL produces PNG Base64");
});

for (const [description, markup] of [
	["missing SVG namespace", '<svg viewBox="0 0 2 2"><rect width="2" height="2"/></svg>'],
	[
		"uppercase XML root",
		'<SVG xmlns="http://www.w3.org/2000/svg"><rect width="2" height="2"/></SVG>',
	],
] as const) {
	QUnit.test(`rejects unrenderable encoder output with ${description}`, async (assert) => {
		control = new Barcode({ value: "invalid-root" });
		control.getGenerator().toSVG = async () => markup;
		const error = waitForEvent(control, "error");
		control.placeAt("qunit-fixture");
		assert.strictEqual((await error).code, "ENCODING_FAILED");
		assert.notOk(control.getDomRef("surface")?.firstElementChild);
	});
}

QUnit.test(
	"transitions to Error state and fires error event on invalid payload",
	async (assert) => {
		control = new Barcode({
			value: "NOT-A-VALID-EAN13",
			symbology: "EAN13",
		});

		const errorPromise = waitForEvent(control, "error");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const params = await errorPromise;
		assert.strictEqual(
			params.code,
			"ENCODING_FAILED",
			"error event carries ENCODING_FAILED code",
		);
		assert.strictEqual(params.symbology, "EAN13", "error event carries symbology");

		const dom = control.getDomRef();
		assert.ok(
			dom?.classList.contains("ui5MiscUtilBarcode--error"),
			"control enters Error state",
		);
		assert.strictEqual(dom?.querySelector("svg"), null, "surface is cleared on error");
	},
);

QUnit.test(
	"discards stale async renders when value updates rapidly and preserves injected generator on exit",
	async (assert) => {
		const pendingResolvers: Array<(svg: string) => void> = [];
		const slowEncoder: BarcodeEncoder = {
			id: "slow-test",
			supports: (s: BarcodeSymbology) => s === "Code128",
			toSVG(request: BarcodeRenderRequest): Promise<string> {
				if (request.value === "FIRST") {
					return new Promise((resolve) => {
						pendingResolvers.push(resolve);
					});
				}
				return Promise.resolve(
					`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" data-v="${request.value}"></svg>`,
				);
			},
			async toCanvas(
				_r: BarcodeRenderRequest,
				canvas?: HTMLCanvasElement,
			): Promise<HTMLCanvasElement> {
				return canvas ?? document.createElement("canvas");
			},
		};

		const injected = new BarcodeGenerator({ encoders: [slowEncoder] });
		control = new Barcode({ value: "FIRST", symbology: "Code128" });
		control.setGenerator(injected);
		control.placeAt("qunit-fixture");
		await nextUIUpdate();

		const secondRendered = waitForEvent(control, "rendered");
		control.setValue("SECOND");
		await nextUIUpdate();
		await secondRendered;

		// Resolve the stale FIRST request after SECOND has already mounted
		assert.strictEqual(pendingResolvers.length, 1, "first async render was queued");
		pendingResolvers[0](
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" data-v="FIRST"></svg>',
		);
		await Promise.resolve();

		const svg = control.getDomRef()?.querySelector("svg");
		assert.strictEqual(
			svg?.getAttribute("data-v"),
			"SECOND",
			"stale async completion was discarded",
		);

		control.destroy();
		control = null;
		assert.strictEqual(
			injected.isDestroyed(),
			false,
			"caller-injected generator is NOT destroyed by control.exit()",
		);
		injected.destroy();
	},
);

QUnit.test(
	"fires press event on click and exposes button semantics when press listener is attached",
	async (assert) => {
		let pressed = 0;
		control = new Barcode({
			value: "SCAN-ME",
			symbology: "QR",
			press: () => {
				pressed++;
			},
		});
		const renderedPromise = waitForEvent(control, "rendered");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		await renderedPromise;

		const dom = control.getDomRef();
		assert.strictEqual(
			dom?.getAttribute("role"),
			"button",
			"interactive barcode exposes role=button",
		);
		assert.strictEqual(
			dom?.getAttribute("tabindex"),
			"0",
			"interactive barcode is keyboard focusable",
		);

		(dom as HTMLElement | null)?.click();
		assert.strictEqual(pressed, 1, "click fires press event");
	},
);

QUnit.test(
	"press registration forwards handler data and updates keyboard access",
	async (assert) => {
		control = new Barcode({ value: "A" });
		const ready = waitForEvent(control, "rendered");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		await ready;

		const data = { id: 1 };
		const listener = {
			hits: 0,
			press(_event: unknown, payload: typeof data) {
				assert.strictEqual(payload, data);
				this.hits++;
			},
		};
		control.attachEvent("press", data, listener.press, listener);
		await nextUIUpdate();
		assert.strictEqual(control.getDomRef()?.getAttribute("role"), "button");
		control.firePress();
		assert.strictEqual(listener.hits, 1);

		control.detachEvent("press", listener.press, listener);
		await nextUIUpdate();
		assert.notOk(control.getDomRef()?.hasAttribute("tabindex"));
		control.firePress();
		assert.strictEqual(listener.hits, 1);
	},
);

QUnit.test("enlargeable makes the barcode interactive with a localized tooltip", async (assert) => {
	control = new Barcode({
		value: "HU-ZOOM-01",
		symbology: "Code128",
		enlargeable: true,
	});
	const renderedPromise = waitForEvent(control, "rendered");
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	const params = await renderedPromise;

	assert.strictEqual(params.encoderId, "bwip-js", "rendered event reports encoderId");
	const dom = control.getDomRef();
	assert.strictEqual(dom?.getAttribute("role"), "button", "enlargeable barcode has role=button");
	assert.strictEqual(dom?.getAttribute("tabindex"), "0", "enlargeable barcode is focusable");
	assert.strictEqual(dom?.getAttribute("title"), "Enlarge barcode", "exposes localized tooltip");
});

QUnit.test(
	"transitions to Error state when a custom encoder returns malformed SVG",
	async (assert) => {
		const brokenEncoder: BarcodeEncoder = {
			id: "broken-svg",
			supports: () => true,
			async toSVG(): Promise<string> {
				return "<div>not an svg</div>";
			},
			async toCanvas(
				_r: BarcodeRenderRequest,
				c?: HTMLCanvasElement,
			): Promise<HTMLCanvasElement> {
				return c ?? document.createElement("canvas");
			},
		};
		const gen = new BarcodeGenerator({ encoders: [brokenEncoder] });
		try {
			control = new Barcode({ value: "ABC", symbology: "Code128" }).setGenerator(gen);
			const errorPromise = waitForEvent(control, "error");
			control.placeAt("qunit-fixture");
			await nextUIUpdate();
			const params = await errorPromise;
			assert.strictEqual(
				params.code,
				"ENCODING_FAILED",
				"malformed SVG fires ENCODING_FAILED",
			);
			assert.ok(
				control.getDomRef()?.classList.contains("ui5MiscUtilBarcode--error"),
				"control enters Error state on malformed SVG",
			);
		} finally {
			control?.destroy();
			control = null;
			gen.destroy();
		}
	},
);

QUnit.test("press preventDefault() cancels the built-in enlarge dialog", async (assert) => {
	let shouldPrevent = true;
	control = new Barcode({
		value: "HU-CANCEL-01",
		symbology: "Code128",
		enlargeable: true,
		press: (ev) => {
			if (shouldPrevent) {
				ev.preventDefault();
			}
		},
	});
	const renderedPromise = waitForEvent(control, "rendered");
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
	await renderedPromise;

	(control.getDomRef() as HTMLElement | null)?.click();
	await nextUIUpdate();
	assert.strictEqual(
		document.querySelector(".sapMDialog"),
		null,
		"preventDefault() in press prevented the real sap.m.Dialog from opening",
	);

	shouldPrevent = false;
	(control.getDomRef() as HTMLElement | null)?.click();
	await nextUIUpdate();
	const dialogDom = document.querySelector(".sapMDialog");
	assert.ok(dialogDom, "allowing press opens the real sap.m.Dialog");
	const enlargedDom = dialogDom?.querySelector<HTMLElement>(".ui5MiscUtilBarcode");
	assert.ok(enlargedDom, "enlarge dialog renders an enlarged Barcode control inside");
	const enlargedControl = enlargedDom ? (Element.closestTo(enlargedDom) as Barcode | null) : null;
	if (enlargedControl && enlargedControl._getVisualState() !== "Ready") {
		await waitForEvent(enlargedControl, "rendered");
		await nextUIUpdate();
	}
	assert.ok(
		enlargedDom?.classList.contains("ui5MiscUtilBarcode--ready"),
		"enlarged Barcode finishes rendering in Ready state",
	);
	assert.ok(
		(enlargedDom?.getBoundingClientRect().width ?? 0) > 300,
		"enlarged Barcode stretches across the dialog instead of collapsing to a narrow strip",
	);
	const enlargedSvg = enlargedDom?.querySelector<SVGSVGElement>("svg.ui5MiscUtilBarcodeSvg");
	assert.ok(
		(enlargedSvg?.getBoundingClientRect().width ?? 0) > 200,
		"enlarged Barcode SVG fills the dialog surface",
	);
});

QUnit.test(
	"custom barcodes mount as static graphics without focus or linked resources",
	async (assert) => {
		const encoder: BarcodeEncoder = {
			id: "artwork",
			supports: () => true,
			async toSVG() {
				return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:ref="http://www.w3.org/1999/xlink" viewBox="0 0 10 10">
				<g tabindex="0"><rect width="8" height="10" ref:href="#label"/></g>
				<a href="#label"><text id="label">A</text></a>
				<filter><feImage href="#label"/></filter>
			</svg>`;
			},
			async toCanvas() {
				return document.createElement("canvas");
			},
		};
		const gen = new BarcodeGenerator({ encoders: [encoder] });
		try {
			control = new Barcode({ value: "A" }).setGenerator(gen);
			const done = waitForEvent(control, "rendered");
			control.placeAt("qunit-fixture");
			await nextUIUpdate();
			await done;
			const svg = control.getDomRef()!.querySelector("svg")!;
			assert.ok(svg.querySelector("rect"), "barcode geometry retained");
			assert.notOk(
				svg.querySelector("a, feImage, [tabindex]"),
				"no linked or focusable content",
			);
			assert.notOk(
				svg.querySelector("rect")!.hasAttributeNS("http://www.w3.org/1999/xlink", "href"),
			);
		} finally {
			control?.destroy();
			control = null;
			gen.destroy();
		}
	},
);

QUnit.test(
	"sanitizes unsafe scripts and event attributes from custom-encoder SVG",
	async (assert) => {
		const xssEncoder: BarcodeEncoder = {
			id: "xss-test",
			supports: () => true,
			async toSVG(): Promise<string> {
				return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)"><script>alert(1)</script><rect width="10" height="10" onclick="alert(2)"/></svg>';
			},
			async toCanvas(
				_r: BarcodeRenderRequest,
				c?: HTMLCanvasElement,
			): Promise<HTMLCanvasElement> {
				return c ?? document.createElement("canvas");
			},
		};
		const gen = new BarcodeGenerator({ encoders: [xssEncoder] });
		try {
			control = new Barcode({ value: "SAFE", symbology: "Code128" }).setGenerator(gen);
			const renderedPromise = waitForEvent(control, "rendered");
			control.placeAt("qunit-fixture");
			await nextUIUpdate();
			await renderedPromise;

			const svg = control.getDomRef()?.querySelector("svg");
			assert.ok(svg, "mounted sanitized SVG");
			assert.strictEqual(svg?.querySelector("script"), null, "stripped <script> element");
			assert.strictEqual(svg?.getAttribute("onload"), null, "stripped onload attribute");
			assert.strictEqual(
				svg?.querySelector("rect")?.getAttribute("onclick"),
				null,
				"stripped onclick attribute on child",
			);
		} finally {
			control?.destroy();
			control = null;
			gen.destroy();
		}
	},
);

QUnit.test("a failed encoder probe cannot break the next render", async (assert) => {
	const encoder: BarcodeEncoder = {
		id: "offline",
		supports() {
			throw new Error("offline");
		},
		toSVG: async () => '<svg xmlns="http://www.w3.org/2000/svg"/>',
		toCanvas: async () => document.createElement("canvas"),
	};
	const gen = new BarcodeGenerator({ encoders: [encoder] });
	try {
		control = new Barcode({ value: "A" }).setGenerator(gen);
		let failures = 0;
		control.attachError(() => {
			failures++;
		});
		const failed = waitForEvent(control, "error");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		assert.strictEqual((await failed).message, "offline");
		control.onBeforeRendering();
		control.onAfterRendering();
		assert.strictEqual(failures, 1, "keeps the existing error through an unrelated render");
		gen.registerEncoder({ ...encoder, supports: () => true });
		const recovered = waitForEvent(control, "rendered");
		control.setWidth("15rem");
		await nextUIUpdate();
		assert.strictEqual((await recovered).encoderId, "offline");
	} finally {
		gen.destroy();
	}
});

for (const fail of [false, true]) {
	QUnit.test(
		`replacing an encoder invalidates a cached ${fail ? "error" : "image"}`,
		async (assert) => {
			const svg = (width: number) =>
				`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="${width}" height="10"/></svg>`;
			const first: BarcodeEncoder = {
				id: "replaceable",
				supports: () => true,
				async toSVG() {
					if (fail) throw new Error("unavailable");
					return svg(1);
				},
				async toCanvas() {
					return document.createElement("canvas");
				},
			};
			const gen = new BarcodeGenerator({ encoders: [first] });
			try {
				control = new Barcode({ value: "A", symbology: "Code128" }).setGenerator(gen);
				const done = waitForEvent(control, fail ? "error" : "rendered");
				control.placeAt("qunit-fixture");
				await nextUIUpdate();
				await done;
				let calls = 0;
				gen.registerEncoder({
					...first,
					async toSVG() {
						calls++;
						return svg(2);
					},
				});
				const rerendered = waitForEvent(control, "rendered");
				control.setWidth("15rem");
				await nextUIUpdate();
				assert.strictEqual(calls, 1, "same id, new encoder");
				await rerendered;
				assert.strictEqual(
					control.getDomRef()?.querySelector("svg rect")?.getAttribute("width"),
					"2",
				);
			} finally {
				control?.destroy();
				control = null;
				gen.destroy();
			}
		},
	);
}

QUnit.test("caches failed key to avoid re-encoding on unrelated re-renders", async (assert) => {
	let calls = 0;
	const failingEncoder: BarcodeEncoder = {
		id: "fail-once",
		supports: () => true,
		async toSVG(): Promise<string> {
			calls++;
			throw new Error("boom");
		},
		async toCanvas(
			_r: BarcodeRenderRequest,
			c?: HTMLCanvasElement,
		): Promise<HTMLCanvasElement> {
			return c ?? document.createElement("canvas");
		},
	};
	const gen = new BarcodeGenerator({ encoders: [failingEncoder] });
	try {
		control = new Barcode({ value: "BAD", symbology: "Code128" }).setGenerator(gen);
		const errorPromise = waitForEvent(control, "error");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		await errorPromise;
		assert.strictEqual(calls, 1, "encoded once on initial render");

		control.setWidth("12rem");
		await nextUIUpdate();
		assert.strictEqual(
			calls,
			1,
			"unrelated property update does not re-trigger failing encode",
		);
	} finally {
		control?.destroy();
		control = null;
		gen.destroy();
	}
});

QUnit.test(
	"CSS regression: interactive Barcode disables transitions under data-sap-ui-animation='off' and data-sap-ui-animation-mode='minimal'",
	async (assert) => {
		const prevAnim = document.documentElement.getAttribute("data-sap-ui-animation");
		const prevAnimMode = document.documentElement.getAttribute("data-sap-ui-animation-mode");
		control = new Barcode({
			value: "ANIM-OFF-01",
			symbology: "Code128",
			enlargeable: true,
		});
		try {
			document.documentElement.setAttribute("data-sap-ui-animation", "off");
			const renderedPromise = waitForEvent(control, "rendered");
			control.placeAt("qunit-fixture");
			await nextUIUpdate();
			await renderedPromise;

			const dom = control.getDomRef() as HTMLElement;
			assert.strictEqual(
				window.getComputedStyle(dom).transitionDuration,
				"0s",
				"interactive Barcode transition is disabled when data-sap-ui-animation='off'",
			);

			document.documentElement.setAttribute("data-sap-ui-animation", "on");
			document.documentElement.setAttribute("data-sap-ui-animation-mode", "minimal");
			assert.strictEqual(
				window.getComputedStyle(dom).transitionDuration,
				"0s",
				"interactive Barcode transition is disabled when data-sap-ui-animation-mode='minimal'",
			);
		} finally {
			if (prevAnim === null) {
				document.documentElement.removeAttribute("data-sap-ui-animation");
			} else {
				document.documentElement.setAttribute("data-sap-ui-animation", prevAnim);
			}
			if (prevAnimMode === null) {
				document.documentElement.removeAttribute("data-sap-ui-animation-mode");
			} else {
				document.documentElement.setAttribute("data-sap-ui-animation-mode", prevAnimMode);
			}
			control?.destroy();
			control = null;
		}
	},
);

QUnit.test("renders in a ColumnLayout form at its own width", async (assert) => {
	control = new Barcode({ value: "A", symbology: "Code128" });
	const form = new Form({
		editable: true,
		width: "900px",
		layout: new ColumnLayout(),
		formContainers: new FormContainer({
			formElements: new FormElement({ label: "Handling unit", fields: control }),
		}),
	});
	try {
		const ready = waitForEvent(control, "rendered");
		form.placeAt("qunit-fixture");
		await nextUIUpdate();
		await ready;

		const root = control.getDomRef() as HTMLElement;
		assert.strictEqual(root.style.width, "auto");
	} finally {
		form.destroy();
	}
});

QUnit.test("a form names every barcode of a line by its label and its own text", async (assert) => {
	control = new Barcode({ value: "A", symbology: "Code128", ariaLabelledBy: "external-id" });
	const first = new Barcode({ value: "B", symbology: "Code128" });
	const firstLabel = new Label({ text: "Pallet", required: true });
	const label = new Label({ text: "Handling unit", required: true });
	const form = new Form({
		editable: true,
		layout: new ColumnLayout(),
		formContainers: new FormContainer({
			formElements: [
				new FormElement({ label: firstLabel, fields: first }),
				new FormElement({ label, fields: [new Input(), control] }),
			],
		}),
	});
	try {
		form.placeAt("qunit-fixture");
		await nextUIUpdate();
		assert.strictEqual(
			control.getDomRef()?.getAttribute("aria-labelledby"),
			`${label.getId()} external-id ${control.getId()}`,
			"line label, ariaLabelledBy ids, then the aria-label of the barcode itself",
		);
		assert.strictEqual(
			first.getDomRef()?.getAttribute("aria-labelledby"),
			`${firstLabel.getId()} ${first.getId()}`,
			"the first field keeps its own text as well",
		);
		for (const barcode of [first, control]) {
			assert.notOk(
				barcode.getDomRef()?.hasAttribute("aria-required"),
				"a required label does not put aria-required on an image",
			);
		}
	} finally {
		form.destroy();
	}
});

QUnit.test(
	"recreates a destroyed owned generator after an unsupported-symbology error",
	async (assert) => {
		control = new Barcode({ value: "RECOVER-01", symbology: "Code128" });
		const owned = control.getGenerator();
		owned.unregisterEncoder("bwip-js");
		const errPromise = waitForEvent(control, "error");
		control.placeAt("qunit-fixture");
		await nextUIUpdate();
		await errPromise;

		owned.destroy();
		const rendered = waitForEvent(control, "rendered");
		control.invalidate();
		await nextUIUpdate();
		await rendered;

		assert.notStrictEqual(control.getGenerator(), owned, "replaced destroyed owned generator");
		assert.ok(
			control.getDomRef()?.classList.contains("ui5MiscUtilBarcode--ready"),
			"recovered into Ready visual state",
		);
	},
);
