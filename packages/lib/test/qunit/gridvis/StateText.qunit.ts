import "ui5/misc/util/library";
import { getStateText } from "ui5/misc/util/gridvis/StateText";
import { toCssTextAlign } from "ui5/misc/util/gridvis/TextAlign";

QUnit.module("gridvis StateText");

QUnit.test("built-in states resolve to library texts", (assert: Assert) => {
	assert.strictEqual(getStateText("error"), "Error");
	assert.strictEqual(getStateText("warning"), "Warning");
	assert.strictEqual(getStateText("success"), "Success");
	assert.strictEqual(getStateText("information"), "Information");
});

QUnit.test("consumer-defined and empty states are returned verbatim", (assert: Assert) => {
	assert.strictEqual(getStateText("picked"), "picked");
	assert.strictEqual(getStateText("Error"), "Error", "case-sensitive: only lowercase keys map");
	assert.strictEqual(getStateText("toString"), "toString", "prototype keys are not states");
	assert.strictEqual(getStateText(""), "");
});

QUnit.module("gridvis TextAlign");

QUnit.test("toCssTextAlign maps to logical values for Begin/End", (assert: Assert) => {
	assert.strictEqual(toCssTextAlign("Begin"), "start");
	assert.strictEqual(toCssTextAlign("End"), "end");
	assert.strictEqual(toCssTextAlign("Left"), "left");
	assert.strictEqual(toCssTextAlign("Right"), "right");
	assert.strictEqual(toCssTextAlign("Center"), "center");
	assert.strictEqual(toCssTextAlign("Initial"), "start");
});
