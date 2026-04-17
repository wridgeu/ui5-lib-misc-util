import Tote from "ui5/misc/util/gridvis/tote/Tote";
import ToteSegment, { type $ToteSegmentSettings } from "ui5/misc/util/gridvis/tote/ToteSegment";

function createSegment(settings?: $ToteSegmentSettings) {
	return new ToteSegment(settings);
}

QUnit.module("Tote");

QUnit.test("module loads", (assert: Assert) => {
	assert.ok(Tote);
});

QUnit.test("default property values", (assert: Assert) => {
	const t = new Tote();
	assert.strictEqual(t.getHuident(), "");
	assert.strictEqual(t.getTitle(), "");
	assert.strictEqual(t.getSubtitle(), "");
	assert.strictEqual(t.getColumns(), 2);
	assert.strictEqual(t.getRows(), 2);
	assert.strictEqual(t.getStartCorner(), "TopLeft");
	assert.strictEqual(t.getSelectedKey(), "");
	t.destroy();
});

QUnit.test("segments aggregation default is empty", (assert: Assert) => {
	const t = new Tote();
	assert.deepEqual(t.getSegments(), []);
	t.destroy();
});

QUnit.test("segments aggregation accepts ToteSegment", (assert: Assert) => {
	const t = new Tote();
	t.addAggregation("segments", createSegment({ key: "A", logPos: 11 }));
	assert.strictEqual(t.getSegments().length, 1);
	t.destroy();
});

QUnit.module("Tote - dimension clamp");

QUnit.test("columns > 9 clamps to 9 with warning", (assert: Assert) => {
	const t = new Tote();
	t.setColumns(12);
	assert.strictEqual(t.getColumns(), 9, "clamped to 9");
	t.destroy();
});

QUnit.test("rows > 9 clamps to 9 with warning", (assert: Assert) => {
	const t = new Tote();
	t.setRows(15);
	assert.strictEqual(t.getRows(), 9, "clamped to 9");
	t.destroy();
});

QUnit.test("columns < 1 clamps to 1", (assert: Assert) => {
	const t = new Tote();
	t.setColumns(0);
	assert.strictEqual(t.getColumns(), 1);
	t.destroy();
});

QUnit.test("columns = 9 is accepted verbatim", (assert: Assert) => {
	const t = new Tote();
	t.setColumns(9);
	assert.strictEqual(t.getColumns(), 9);
	t.destroy();
});

QUnit.module("Tote - lifecycle");

QUnit.test("ItemNavigation delegate is attached after init", (assert: Assert) => {
	const t = new Tote();
	assert.ok(t.getItemNavigation(), "delegate present");
	t.destroy();
});

QUnit.test("delegate cleaned up on exit", (assert: Assert) => {
	const t = new Tote();
	t.destroy();
	assert.strictEqual(t.getItemNavigation(), undefined);
});
