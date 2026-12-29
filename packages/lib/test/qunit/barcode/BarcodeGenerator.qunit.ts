import { BarcodeSymbology as Presets } from "ui5/misc/util/library";
import type { BarcodeEncoder, BarcodeRenderRequest } from "ui5/misc/util/barcode/BarcodeEncoder";
import BarcodeError from "ui5/misc/util/barcode/BarcodeError";
import BarcodeGenerator from "ui5/misc/util/barcode/BarcodeGenerator";
import BwipJsEncoder from "ui5/misc/util/barcode/BwipJsEncoder";
import type BarcodeSymbology from "ui5/misc/util/barcode/BarcodeSymbology";

let generator: BarcodeGenerator;

QUnit.module("ui5.misc.util.barcode.BarcodeGenerator", {
	beforeEach() {
		generator = new BarcodeGenerator();
	},
	afterEach() {
		generator.destroy();
	},
});

QUnit.test("strict encoder handles every library preset", (assert) => {
	const encoder = new BwipJsEncoder({ allowRawBcid: false });
	for (const name of Object.values(Presets)) {
		assert.ok(encoder.supports(name), name);
	}
});

QUnit.test(
	"generates SVG for representative logistics symbologies via lazy-loaded bwip-js",
	async (assert) => {
		const cases: ReadonlyArray<{ symbology: BarcodeSymbology; value: string }> = [
			{ symbology: "QR", value: "https://example.com/hu/100042" },
			{ symbology: "DataMatrix", value: "BIN-A01-02-03" },
			{ symbology: "GS1_128", value: "(00)123456789012345675(10)LOT42" },
			{ symbology: "Code128", value: "HU-000018293" },
			{ symbology: "EAN13", value: "4006381333931" },
			{ symbology: "SSCC18", value: "(00)006141411234567890" },
		];

		for (const entry of cases) {
			const svg = await generator.toSVG({
				value: entry.value,
				symbology: entry.symbology,
			});
			assert.ok(svg.includes("<svg"), `${entry.symbology}: returned SVG markup`);
			assert.ok(svg.includes("</svg>"), `${entry.symbology}: closed SVG markup`);
		}
	},
);

QUnit.test("exports Canvas, PNG DataURL, SVG DataURL, and Blobs", async (assert) => {
	const request: BarcodeRenderRequest = {
		value: "PALLET-9910",
		symbology: "Code128",
		showText: true,
		foregroundColor: "#000000",
		backgroundColor: "#ffffff",
	};

	const providedCanvas = document.createElement("canvas");
	const returnedCanvas = await generator.toCanvas(request, providedCanvas);
	assert.strictEqual(returnedCanvas, providedCanvas, "reuses caller-provided canvas");
	assert.ok(
		returnedCanvas.width > 0 && returnedCanvas.height > 0,
		"canvas has non-zero dimensions",
	);

	const pngUrl = await generator.toDataURL(request);
	assert.ok(pngUrl.startsWith("data:image/png;base64,"), "default toDataURL returns PNG base64");

	const svgUrl = await generator.toDataURL(request, { mimeType: "image/svg+xml" });
	assert.ok(svgUrl.startsWith("data:image/svg+xml;base64,"), "SVG toDataURL returns SVG base64");

	const pngBlob = await generator.toBlob(request);
	assert.strictEqual(pngBlob.type, "image/png", "default toBlob returns image/png");
	assert.ok(pngBlob.size > 0, "PNG blob is non-empty");

	const svgBlob = await generator.toBlob(request, { mimeType: "image/svg+xml" });
	assert.ok(svgBlob.type.startsWith("image/svg+xml"), "SVG blob has image/svg+xml MIME type");
	assert.ok(svgBlob.size > 0, "SVG blob is non-empty");
});

QUnit.test(
	"routes custom symbologies to custom encoders while preserving default fallback",
	async (assert) => {
		const customEncoder: BarcodeEncoder = {
			id: "custom-zebra",
			supports(symbology: BarcodeSymbology): boolean {
				return symbology === "CustomZebra" || symbology === "QR";
			},
			async toSVG(request: BarcodeRenderRequest): Promise<string> {
				return `<svg data-encoder="custom-zebra" data-value="${request.value}"></svg>`;
			},
			async toCanvas(
				_request: BarcodeRenderRequest,
				canvas?: HTMLCanvasElement,
			): Promise<HTMLCanvasElement> {
				const el = canvas ?? document.createElement("canvas");
				el.width = 40;
				el.height = 20;
				return el;
			},
		};

		generator.registerEncoder(customEncoder);
		assert.strictEqual(
			generator.getEncoders()[0]?.id,
			"custom-zebra",
			"prepended custom encoder has priority",
		);

		const customSvg = await generator.toSVG({ value: "Z1", symbology: "CustomZebra" });
		assert.ok(
			customSvg.includes('data-encoder="custom-zebra"'),
			"custom symbology routed to custom encoder",
		);

		const overriddenQr = await generator.toSVG({ value: "Q1", symbology: "QR" });
		assert.ok(
			overriddenQr.includes('data-encoder="custom-zebra"'),
			"overridden QR routed to custom encoder",
		);

		const fallbackCode128 = await generator.toSVG({ value: "C128", symbology: "Code128" });
		assert.ok(
			!fallbackCode128.includes('data-encoder="custom-zebra"'),
			"Code128 falls through to BwipJsEncoder",
		);

		assert.strictEqual(
			generator.unregisterEncoder("custom-zebra"),
			true,
			"unregisterEncoder removes registered encoder",
		);
		assert.strictEqual(
			generator.unregisterEncoder("custom-zebra"),
			false,
			"unregisterEncoder returns false if absent",
		);

		const restoredQr = await generator.toSVG({ value: "Q2", symbology: "QR" });
		assert.ok(
			!restoredQr.includes('data-encoder="custom-zebra"'),
			"QR falls back to BwipJsEncoder after unregister",
		);
	},
);

async function expectBarcodeError(
	assert: Assert,
	promise: Promise<unknown>,
	expectedCode: string,
	message: string,
): Promise<void> {
	try {
		await promise;
		assert.ok(false, `${message} (expected rejection with ${expectedCode})`);
	} catch (err) {
		assert.ok(err instanceof BarcodeError, `${message} (instanceof BarcodeError)`);
		assert.strictEqual((err as BarcodeError).code, expectedCode, message);
	}
}

QUnit.test(
	"throws typed BarcodeError for empty, invalid, and unsupported inputs",
	async (assert) => {
		await expectBarcodeError(
			assert,
			generator.toSVG({ value: "   ", symbology: "Code128" }),
			"EMPTY_VALUE",
			"empty value throws EMPTY_VALUE",
		);

		await expectBarcodeError(
			assert,
			generator.toSVG({ value: "NOT-DIGITS", symbology: "EAN13" }),
			"ENCODING_FAILED",
			"invalid EAN13 payload throws ENCODING_FAILED",
		);

		const strictGenerator = new BarcodeGenerator({
			encoders: [new BwipJsEncoder({ allowRawBcid: false })],
		});
		try {
			assert.strictEqual(
				strictGenerator.supports("totally-unknown-code"),
				false,
				"strict encoder rejects unknown symbology",
			);
			await expectBarcodeError(
				assert,
				strictGenerator.toSVG({ value: "123", symbology: "totally-unknown-code" }),
				"UNSUPPORTED_SYMBOLOGY",
				"unsupported symbology throws UNSUPPORTED_SYMBOLOGY",
			);
		} finally {
			strictGenerator.destroy();
		}
	},
);

QUnit.test("respects destroy() and isDestroyed() lifecycle contract", async (assert) => {
	assert.strictEqual(generator.isDestroyed(), false, "fresh generator is not destroyed");
	assert.strictEqual(generator.supports("QR"), true, "supports QR before destroy");

	generator.destroy();
	assert.strictEqual(generator.isDestroyed(), true, "isDestroyed() returns true after destroy()");
	assert.strictEqual(generator.supports("QR"), false, "supports() returns false after destroy()");

	await expectBarcodeError(
		assert,
		generator.toSVG({ value: "123", symbology: "QR" }),
		"GENERATOR_DESTROYED",
		"toSVG rejects with GENERATOR_DESTROYED after destroy()",
	);
});
