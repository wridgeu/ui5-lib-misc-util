import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as fc from "fast-check";
import { toSVG } from "bwip-js/node";
import BarcodeError from "../../src/barcode/BarcodeError.ts";
import BarcodeGenerator from "../../src/barcode/BarcodeGenerator.ts";
import BwipJsEncoder from "../../src/barcode/BwipJsEncoder.ts";
/** @import {BwipJsRuntime, BwipJsRenderOptions} from "../../src/barcode/BwipJsEncoder.ts" */
/** @import {BarcodeEncoder} from "../../src/barcode/BarcodeEncoder.ts" */

// The Node build of bwip-js only provides the SVG path used here.
/** @type {BwipJsRuntime} */
const svgRuntime = {
	toSVG,
	toCanvas() {
		throw new Error("Canvas is unavailable in Node");
	},
};

it("renders CSS opaque white and percentage RGB without interpreting alpha as CMYK", async () => {
	const encoder = new BwipJsEncoder({ bwipjs: svgRuntime });
	const svg = await encoder.toSVG({
		value: "A",
		symbology: "Code128",
		foregroundColor: "rgb(100%, 0%, 0%)",
		backgroundColor: "#FFFFFFFF",
	});
	assert.match(svg, /fill="#ffffff"/i);
	assert.match(svg, /stroke="#ff0000"/i);
});

for (const foregroundColor of [
	"rgb(0 128 255 / 100.0%)",
	"rgba(0, 128, 255, 100.00%)",
	"rgb(0, 127.5, 255)",
	"rgb(.4 128 255)",
	"rgb(+0 128 255 / 01)",
	"rgb(0 1.28e2 255 / +100%)",
	"rgb(0\t128\n255 / 100%)",
]) {
	it(`renders opaque decimal channels and alpha in ${foregroundColor}`, async () => {
		const encoder = new BwipJsEncoder({ bwipjs: svgRuntime });
		const svg = await encoder.toSVG({
			value: "A",
			symbology: "Code128",
			foregroundColor,
			backgroundColor: "#FFFF",
		});
		assert.match(svg, /stroke="#0080ff"/i);
		assert.match(svg, /fill="#ffffff"/i);
	});
}

const CANONICAL_PRESETS = [
	"QR",
	"GS1_QR",
	"DataMatrix",
	"GS1_DataMatrix",
	"GS1_128",
	"SSCC18",
	"Code128",
	"Code39",
	"EAN13",
	"EAN8",
	"UPCA",
	"ITF14",
	"PDF417",
	"Aztec",
];

const ROTATION_MAP = { 0: "N", 90: "R", 180: "I", 270: "L" };

const arbNonEmptyString = fc.string({ minLength: 1, maxLength: 40 }).filter((s) => s.trim() !== "");
const arbRawBcid = fc
	.array(fc.constantFrom(..."abcdefghijklmnopqrstuvwxyz0123456789-"), {
		minLength: 1,
		maxLength: 16,
	})
	.map((chars) => chars.join(""));

function createMockRuntime() {
	/** @type {BwipJsRenderOptions | undefined} */
	let options;
	/** @type {BwipJsRuntime & {readonly captured: BwipJsRenderOptions}} */
	return {
		get captured() {
			assert.ok(options);
			return options;
		},
		toSVG(opts) {
			options = opts;
			return `<svg viewBox="0 0 10 10">${opts.text}</svg>`;
		},
		toCanvas(canvas, opts) {
			options = opts;
			return canvas;
		},
	};
}

describe("barcode/BwipJsEncoder property-based verification", () => {
	it("resolves canonical presets regardless of surrounding whitespace and respects allowRawBcid", () => {
		const permissive = new BwipJsEncoder({ allowRawBcid: true });
		const strict = new BwipJsEncoder({ allowRawBcid: false });

		fc.assert(
			fc.property(
				fc.constantFrom(...CANONICAL_PRESETS),
				fc.constantFrom("", " ", "  ", "\t"),
				fc.constantFrom("", " ", "\n"),
				(preset, lead, trail) => {
					const padded = `${lead}${preset}${trail}`;
					assert.ok(permissive.supports(padded));
					assert.ok(strict.supports(padded));
					assert.equal(permissive.resolveBcid(padded), strict.resolveBcid(padded));
				},
			),
		);

		fc.assert(
			fc.property(arbRawBcid, (rawBcid) => {
				assert.equal(permissive.resolveBcid(rawBcid), rawBcid);
				assert.equal(permissive.supports(rawBcid), true);
				assert.equal(strict.supports(rawBcid), false);
			}),
		);

		assert.equal(permissive.resolveBcid("   "), undefined);
		assert.equal(permissive.supports("Invalid Uppercase!"), false);
		assert.equal(strict.resolveBcid("constructor"), undefined);
		assert.equal(permissive.resolveBcid("toString"), undefined);
		assert.equal(strict.supports("__proto__"), false);
	});

	it("normalizes hex and rgb colors, pins bcid/text over encoderOptions, and maps rotations bijectively", async () => {
		await fc.assert(
			fc.asyncProperty(
				fc.constantFrom(...CANONICAL_PRESETS),
				arbNonEmptyString,
				fc.constantFrom(0, 90, 180, 270),
				fc.integer({ min: 0, max: 255 }),
				fc.integer({ min: 0, max: 255 }),
				fc.integer({ min: 0, max: 255 }),
				fc.boolean(),
				async (symbology, value, rotation, r, g, b, showText) => {
					const runtime = createMockRuntime();
					const encoder = new BwipJsEncoder({ bwipjs: runtime });

					await encoder.toSVG({
						value,
						symbology,
						rotation,
						showText,
						foregroundColor: `rgb(${r}, ${g}, ${b})`,
						backgroundColor: "#abc",
						errorCorrectionLevel: "Q",
						encoderOptions: {
							bcid: "hijacked",
							text: "hijacked",
							textxalign: "left",
						},
					});

					const { captured } = runtime;
					assert.equal(captured.bcid, encoder.resolveBcid(symbology));
					assert.equal(captured.text, value);
					assert.equal(captured.rotate, ROTATION_MAP[rotation]);
					assert.equal(captured.textxalign, "left");
					if (symbology === "QR" || symbology === "GS1_QR") {
						assert.equal(captured.eclevel, "Q");
					} else {
						assert.equal("eclevel" in captured, false);
					}
					const expectedHex = [r, g, b]
						.map((c) => c.toString(16).padStart(2, "0"))
						.join("");
					assert.equal(captured.barcolor, expectedHex);
					assert.equal(captured.textcolor, expectedHex);
					assert.equal(captured.backgroundcolor, "aabbcc");
					const is2D = [
						"QR",
						"GS1_QR",
						"DataMatrix",
						"GS1_DataMatrix",
						"PDF417",
						"Aztec",
					].includes(symbology);
					if (showText && is2D) {
						assert.equal(captured.alttext, value);
						assert.equal(captured.textyalign, "below");
						assert.equal(captured.textyoffset, -2);
					} else {
						assert.equal(Boolean(captured.includetext), showText && !is2D);
						assert.equal("alttext" in captured, false);
					}
				},
			),
			{ numRuns: 50 },
		);
	});

	it("rejects unsupported colors, preserves option defaults, and maps runtime errors to typed BarcodeError codes", async () => {
		const runtime = createMockRuntime();
		const encoder = new BwipJsEncoder({ bwipjs: runtime });
		for (const foregroundColor of [
			"rgb(300, 0, 0)",
			"rgb(100%, 0, 0)",
			"rgb(255 0 0, 1)",
			"rgb(255, 0, 0 / 1)",
			"rgb(255 0, 0)",
			"rgb(0\u00a0128\u00a0255)",
			"rgb(0,\u2003128, 255)",
			"rgb(0 128 255 / 0.9999)",
			"rgb(0 128 255 / 0.99999999999999999999)",
			"rgb(0 128 255 /)",
			"rgb(0 128 255 / 1 / 1)",
			"rgb(0 1e3 255)",
			"f00f",
			"0080ffff",
			"not-a-color",
			"#12345680",
			"rgba(0,0,0,0.5)",
		]) {
			await assert.rejects(
				encoder.toSVG({ value: "123", symbology: "Code128", foregroundColor }),
				{ code: "ENCODING_FAILED" },
			);
		}
		await encoder.toSVG({
			value: "123",
			symbology: "Code128",
			foregroundColor: "rgb(100% 0 0 / 1)",
		});
		assert.equal(runtime.captured.barcolor, "ff0000");
		await encoder.toSVG({ value: "123", symbology: "Code128" });
		const { captured } = runtime;
		assert.equal(captured.scale, 2);
		assert.equal(captured.padding, 10);
		assert.equal(captured.rotate, "N");
		assert.equal(captured.includetext, true);
		assert.equal(captured.textxalign, "center");
		assert.equal("eclevel" in captured, false);
		assert.equal("barcolor" in captured, false);
		assert.equal("backgroundcolor" in captured, false);

		await encoder.toSVG({
			value: "123",
			symbology: "Code128",
			scale: 3,
			quietZone: 0,
			showText: false,
			foregroundColor: "#112233",
			backgroundColor: "ffffff",
		});
		const custom = runtime.captured;
		assert.equal(custom.scale, 3);
		assert.equal(custom.padding, 0);
		assert.equal("includetext" in custom, false);
		assert.equal(custom.barcolor, "112233");
		assert.equal(custom.backgroundcolor, "ffffff");

		const strictEncoder = new BwipJsEncoder({
			bwipjs: createMockRuntime(),
			allowRawBcid: false,
		});
		await assert.rejects(
			() => strictEncoder.toSVG({ value: "123", symbology: "unknown-id" }),
			(err) =>
				err instanceof BarcodeError &&
				err.name === "BarcodeError" &&
				err.code === "UNSUPPORTED_SYMBOLOGY" &&
				err.symbology === "unknown-id" &&
				err.message.includes("unknown-id"),
		);

		const cause = new Error("bwip-js: unknown encoder 'foo'");
		const throwingUnknown = new BwipJsEncoder({
			bwipjs: {
				toSVG() {
					throw cause;
				},
				toCanvas() {
					throw new Error("bad checksum");
				},
			},
		});
		await assert.rejects(
			() => throwingUnknown.toSVG({ value: "123", symbology: "foo" }),
			(err) =>
				err instanceof BarcodeError &&
				err.code === "UNSUPPORTED_SYMBOLOGY" &&
				err.symbology === "foo" &&
				err.cause === cause,
		);
		await assert.rejects(
			() =>
				throwingUnknown.toCanvas(
					{ value: "123", symbology: "foo" },
					/** @type {HTMLCanvasElement} */ ({}),
				),
			(err) =>
				err instanceof BarcodeError &&
				err.code === "ENCODING_FAILED" &&
				err.message.includes("bad checksum"),
		);
	});
});

describe("barcode/BarcodeGenerator property-based verification", () => {
	/** @type {BarcodeEncoder["toCanvas"]} */
	async function toCanvas(_request, canvas) {
		assert.ok(canvas);
		return canvas;
	}
	it("preserves UTF-8 SVG round-trips for toDataURL and toBlob across arbitrary Unicode payloads", async () => {
		/** @type {BarcodeEncoder} */
		const echoEncoder = {
			id: "echo",
			supports: () => true,
			async toSVG(req) {
				return `<svg>${req.value}</svg>`;
			},
			toCanvas,
		};
		const gen = new BarcodeGenerator({ encoders: [echoEncoder] });

		try {
			await fc.assert(
				fc.asyncProperty(arbNonEmptyString, async (value) => {
					const expectedSvg = `<svg>${value}</svg>`;
					const dataUrl = await gen.toDataURL(
						{ value, symbology: "QR" },
						{ mimeType: "image/svg+xml" },
					);
					assert.ok(dataUrl.startsWith("data:image/svg+xml;base64,"));
					const decoded = Buffer.from(
						dataUrl.slice("data:image/svg+xml;base64,".length),
						"base64",
					).toString("utf8");
					assert.equal(decoded, expectedSvg);

					const blob = await gen.toBlob(
						{ value, symbology: "QR" },
						{ mimeType: "image/svg+xml" },
					);
					assert.equal(await blob.text(), expectedSvg);
				}),
				{ numRuns: 40 },
			);
		} finally {
			gen.destroy();
		}
	});

	it("enforces priority routing, duplicate-id replacement, validation guards, and destroy invariants", async () => {
		/** @type {BarcodeEncoder} */
		const fallback = {
			id: "fallback",
			supports: () => true,
			async toSVG() {
				return "<svg data-enc='fallback'/>";
			},
			toCanvas,
		};
		/** @type {BarcodeEncoder} */
		const override = {
			id: "override",
			supports: (s) => s === "QR",
			async toSVG() {
				return "<svg data-enc='override'/>";
			},
			toCanvas,
		};
		const gen = new BarcodeGenerator({ encoders: [fallback] });

		gen.registerEncoder(override);
		assert.equal(gen.resolveEncoder("QR")?.id, "override");
		assert.equal(gen.resolveEncoder("Code128")?.id, "fallback");

		// Re-registering same id with prepend:false moves it behind fallback without duplicating
		gen.registerEncoder(override, { prepend: false });
		assert.equal(gen.getEncoders().length, 2);
		assert.equal(gen.resolveEncoder("QR")?.id, "fallback");

		// Invalid scale / quietZone / empty value guards
		await fc.assert(
			fc.asyncProperty(
				fc.oneof(
					fc.double({ max: 0, noNaN: false }),
					fc.constant(Number.POSITIVE_INFINITY),
				),
				async (badScale) => {
					await assert.rejects(
						() => gen.toSVG({ value: "OK", symbology: "QR", scale: badScale }),
						(err) => err instanceof BarcodeError && err.code === "ENCODING_FAILED",
					);
				},
			),
			{ numRuns: 20 },
		);

		await fc.assert(
			fc.asyncProperty(
				fc.oneof(fc.integer({ min: -100, max: -1 }), fc.constant(Number.NaN)),
				async (badQuiet) => {
					await assert.rejects(
						() => gen.toSVG({ value: "OK", symbology: "QR", quietZone: badQuiet }),
						(err) => err instanceof BarcodeError && err.code === "ENCODING_FAILED",
					);
				},
			),
			{ numRuns: 20 },
		);

		assert.equal(gen.unregisterEncoder("override"), true);
		assert.equal(gen.unregisterEncoder("override"), false);

		gen.destroy();
		gen.destroy();
		assert.equal(gen.isDestroyed(), true);
		assert.equal(gen.supports("QR"), false);
		assert.equal(gen.resolveEncoder("QR"), undefined);
		assert.throws(
			() => gen.registerEncoder(override),
			(err) => err instanceof BarcodeError && err.code === "GENERATOR_DESTROYED",
		);
	});
});

/** @param {string} svg */
function parseSvgViewBox(svg) {
	const match = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
	assert.ok(match, `expected valid SVG viewBox in: ${svg.slice(0, 120)}`);
	return { width: Number(match[1]), height: Number(match[2]) };
}

const arbPrintableAscii = fc
	.array(fc.integer({ min: 33, max: 126 }), { minLength: 1, maxLength: 28 })
	.map((codes) => String.fromCharCode(...codes));

describe("BwipJsEncoder + BarcodeGenerator real bwip-js property tests", () => {
	const realGenerator = new BarcodeGenerator({
		encoders: [new BwipJsEncoder({ bwipjs: svgRuntime })],
	});

	it("encodes arbitrary printable ASCII payloads across 1D/2D symbologies, rotations, and showText into valid SVG", async () => {
		await fc.assert(
			fc.asyncProperty(
				fc.constantFrom("Code128", "QR", "DataMatrix", "PDF417", "Aztec"),
				arbPrintableAscii,
				fc.constantFrom(0, 90, 180, 270),
				fc.boolean(),
				async (symbology, value, rotation, showText) => {
					const svg = await realGenerator.toSVG({
						value,
						symbology,
						rotation,
						showText,
					});
					assert.ok(svg.startsWith("<svg "), "output starts with <svg");
					assert.ok(svg.includes("</svg>"), "output ends with </svg>");
					assert.ok(svg.includes("<path "), "output contains vector path geometry");
					const { width, height } = parseSvgViewBox(svg);
					assert.ok(Number.isFinite(width) && width > 0, "positive SVG width");
					assert.ok(Number.isFinite(height) && height > 0, "positive SVG height");
				},
			),
			{ numRuns: 40 },
		);
	});

	it("reserves vertical space below the matrix when showText is true for all 6 2D symbologies", async () => {
		const samples = [
			["QR", "HU-1000042"],
			["DataMatrix", "MAT-4711-BATCH-01"],
			["PDF417", "DELIVERY-8000012345"],
			["Aztec", "BIN-01-02-03"],
			["GS1_QR", "(01)04012345678901(10)ABC123"],
			["GS1_DataMatrix", "(01)04012345678901(10)ABC123"],
		];

		for (const [symbology, value] of samples) {
			const withoutText = await realGenerator.toSVG({ value, symbology, showText: false });
			const withText = await realGenerator.toSVG({ value, symbology, showText: true });
			const boxWithout = parseSvgViewBox(withoutText);
			const boxWith = parseSvgViewBox(withText);
			assert.ok(
				boxWith.height > boxWithout.height,
				`${symbology}: expected showText=true height (${boxWith.height}) > showText=false height (${boxWithout.height})`,
			);
			assert.ok(
				withText.length > withoutText.length,
				`${symbology}: expected showText=true SVG to include rendered text paths`,
			);
		}
	});

	it("propagates real bwip-js encoding errors as BarcodeError(ENCODING_FAILED) with cause", async () => {
		const arbBadEan13 = fc.oneof(
			fc
				.array(fc.constantFrom(..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"), {
					minLength: 1,
					maxLength: 12,
				})
				.map((c) => c.join("")),
			fc
				.array(fc.constantFrom(..."0123456789"), { minLength: 1, maxLength: 11 })
				.map((c) => c.join("")),
			fc
				.array(fc.constantFrom(..."0123456789"), { minLength: 14, maxLength: 20 })
				.map((c) => c.join("")),
		);

		await fc.assert(
			fc.asyncProperty(arbBadEan13, async (badValue) => {
				await assert.rejects(
					() => realGenerator.toSVG({ value: badValue, symbology: "EAN13" }),
					(err) =>
						err instanceof BarcodeError &&
						err.code === "ENCODING_FAILED" &&
						err.symbology === "EAN13" &&
						err.cause !== undefined,
				);
			}),
			{ numRuns: 25 },
		);
	});
});
