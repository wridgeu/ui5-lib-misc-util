import "ui5/misc/util/library";
import { getStateText, normalizeBuiltInState } from "ui5/misc/util/gridvis/StateText";
import { toCssTextAlign } from "ui5/misc/util/gridvis/TextAlign";

QUnit.module("gridvis StateText");

QUnit.test("built-in states resolve to library texts case-insensitively", (assert: Assert) => {
	assert.strictEqual(getStateText("error"), "Error");
	assert.strictEqual(getStateText("warning"), "Warning");
	assert.strictEqual(getStateText("success"), "Success");
	assert.strictEqual(getStateText("information"), "Information");
	assert.strictEqual(getStateText("Error"), "Error");
	assert.strictEqual(getStateText("Warning"), "Warning");
	assert.strictEqual(getStateText("Success"), "Success");
	assert.strictEqual(getStateText("Information"), "Information");
});

QUnit.test("normalizeBuiltInState lowercases built-in ValueState names only", (assert: Assert) => {
	assert.strictEqual(normalizeBuiltInState("Error"), "error");
	assert.strictEqual(normalizeBuiltInState("WARNING"), "warning");
	assert.strictEqual(normalizeBuiltInState("Success"), "success");
	assert.strictEqual(normalizeBuiltInState("Information"), "information");
	assert.strictEqual(normalizeBuiltInState("Picked"), "Picked", "custom states keep original case");
	assert.strictEqual(
		normalizeBuiltInState("toString"),
		"toString",
		"prototype keys are not states",
	);
	assert.strictEqual(normalizeBuiltInState(""), "");
});

QUnit.test("consumer-defined and empty states are returned verbatim", (assert: Assert) => {
	assert.strictEqual(getStateText("picked"), "picked");
	assert.strictEqual(getStateText("Picked"), "Picked");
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
