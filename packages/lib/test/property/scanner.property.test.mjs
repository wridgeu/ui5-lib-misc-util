import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as fc from "fast-check";
import { alphaInput, pipe, stripLeadingZeros } from "../../src/scanner/parsers.ts";

const arbDigits = fc
	.array(fc.constantFrom("0", "1", "2", "3", "4", "5", "6", "7", "8", "9"), {
		minLength: 1,
		maxLength: 18,
	})
	.map((chars) => chars.join(""));

describe("scanner/parsers property-based verification", () => {
	it("alphaInput is idempotent, pads multi-digit strings with '0', and rejects non-digits or non-positive/non-integer widths", () => {
		fc.assert(
			fc.property(
				fc.oneof(fc.string(), arbDigits),
				fc.oneof(
					fc.integer({ min: -5, max: 30 }),
					fc.double({ min: 0.1, max: 10, noNaN: true }),
				),
				(raw, width) => {
					const once = alphaInput(raw, width);
					const twice = alphaInput(once, width);
					assert.equal(twice, once, "alphaInput must be idempotent");

					if (!Number.isInteger(width) || width <= 0 || !/^\d+$/.test(raw)) {
						assert.equal(once, raw);
					} else {
						assert.equal(once.length, Math.max(width, raw.length));
						assert.ok(once.endsWith(raw));
						assert.ok(/^0*$/.test(once.slice(0, once.length - raw.length)));
					}
				},
			),
		);
	});

	it("stripLeadingZeros is idempotent, collapses all-zeros to '0', preserves non-zero content, and inverts alphaInput", () => {
		fc.assert(
			fc.property(
				fc.oneof(
					fc.string(),
					arbDigits,
					fc.integer({ min: 1, max: 12 }).map((n) => "0".repeat(n)),
				),
				(raw) => {
					const once = stripLeadingZeros(raw);
					const twice = stripLeadingZeros(once);
					assert.equal(twice, once, "stripLeadingZeros must be idempotent");
					if (raw === "") {
						assert.equal(once, "");
					} else if (/^0+$/.test(raw)) {
						assert.equal(once, "0");
					} else {
						assert.notEqual(once, "");
						assert.notEqual(once[0], "0");
						assert.ok(raw.endsWith(once));
						assert.ok(/^0*$/.test(raw.slice(0, raw.length - once.length)));
					}
				},
			),
		);

		fc.assert(
			fc.property(arbDigits, fc.integer({ min: 1, max: 24 }), (digits, width) => {
				assert.equal(
					stripLeadingZeros(alphaInput(digits, width)),
					stripLeadingZeros(digits),
				);
			}),
		);
	});

	it("pipe satisfies identity, left-to-right composition, and associativity laws", () => {
		/** @type {(s:string)=>string} */
		const f = (s) => alphaInput(s, 8);
		const g = stripLeadingZeros;
		/** @type {typeof f} */
		const h = (s) => `${s}!`;

		fc.assert(
			fc.property(fc.oneof(fc.string(), arbDigits), (raw) => {
				assert.equal(pipe()(raw), raw);
				assert.equal(pipe(f, g)(raw), g(f(raw)));
				assert.equal(pipe(f, pipe(g, h))(raw), pipe(pipe(f, g), h)(raw));
			}),
		);
	});
});
