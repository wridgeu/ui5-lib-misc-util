import {
	alphaInput,
	compose,
	padLeadingZeros,
	stripLeadingZeros,
} from "ui5/misc/util/scanner/parsers";

QUnit.module("scanner/parsers - stripLeadingZeros");

QUnit.test("empty input stays empty", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros(""), "");
});

QUnit.test("single non-zero digit unchanged", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros("5"), "5");
});

QUnit.test("single zero collapses to '0'", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros("0"), "0");
});

QUnit.test("all-zeros collapses to '0'", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros("0000"), "0");
});

QUnit.test("strips zeros before non-zero digits", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros("00012"), "12");
});

QUnit.test("preserves interior zeros", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros("001020"), "1020");
});

QUnit.test("no-op when no leading zeros", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros("12345"), "12345");
});

QUnit.test("strips zeros before non-digit characters", (assert: Assert) => {
	assert.strictEqual(stripLeadingZeros("00abc"), "abc");
});

QUnit.module("scanner/parsers - padLeadingZeros");

QUnit.test("empty input padded to full width", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("", 5), "00000");
});

QUnit.test("shorter input padded", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("1", 5), "00001");
});

QUnit.test("input equal to width unchanged", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("12345", 5), "12345");
});

QUnit.test("longer input returned unchanged (no truncation)", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("123456", 3), "123456");
});

QUnit.test("pads non-digit input", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("abc", 5), "00abc");
});

QUnit.test("negative width returns raw", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("1", -5), "1");
});

QUnit.test("non-integer width returns raw", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("1", 5.5), "1");
});

QUnit.test("zero width returns raw", (assert: Assert) => {
	assert.strictEqual(padLeadingZeros("1", 0), "1");
});

QUnit.module("scanner/parsers - compose");

QUnit.test("empty compose returns identity", (assert: Assert) => {
	assert.strictEqual(compose()("raw"), "raw");
});

QUnit.test("single parser composed applies that parser", (assert: Assert) => {
	const shout = (v: string) => v.toUpperCase();
	assert.strictEqual(compose(shout)("hello"), "HELLO");
});

QUnit.test("multiple parsers apply left-to-right", (assert: Assert) => {
	const digits = (v: string) => v.replace(/\D/g, "");
	const composed = compose(digits, stripLeadingZeros);
	assert.strictEqual(composed("abc 0042xyz"), "42");
});

QUnit.test("round-trip strip then pad", (assert: Assert) => {
	const composed = compose(stripLeadingZeros, (v) => padLeadingZeros(v, 10));
	assert.strictEqual(composed("000000042"), "0000000042");
});

QUnit.module("scanner/parsers - alphaInput");

QUnit.test("purely numeric input is zero-padded to width", (assert: Assert) => {
	assert.strictEqual(alphaInput("123", 18), "000000000000000123");
	assert.strictEqual(alphaInput("0", 5), "00000");
});

QUnit.test("alphanumeric input is returned unchanged", (assert: Assert) => {
	assert.strictEqual(alphaInput("MAT-01", 18), "MAT-01");
	assert.strictEqual(alphaInput("abc", 5), "abc");
	assert.strictEqual(alphaInput(" 123", 5), " 123");
});

QUnit.test("empty input is returned unchanged", (assert: Assert) => {
	assert.strictEqual(alphaInput("", 5), "");
});

QUnit.test("input at or above width is returned unchanged (no truncation)", (assert: Assert) => {
	assert.strictEqual(alphaInput("12345", 5), "12345");
	assert.strictEqual(alphaInput("123456", 4), "123456");
});

QUnit.test("invalid width returns raw unchanged", (assert: Assert) => {
	assert.strictEqual(alphaInput("123", 0), "123");
	assert.strictEqual(alphaInput("123", -5), "123");
	assert.strictEqual(alphaInput("123", 5.5), "123");
});
