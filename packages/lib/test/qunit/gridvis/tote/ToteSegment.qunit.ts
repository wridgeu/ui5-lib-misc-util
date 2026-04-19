import Text from "sap/m/Text";
import ToteSegment, { type $ToteSegmentSettings } from "ui5/misc/util/gridvis/tote/ToteSegment";

function createSegment(settings?: $ToteSegmentSettings) {
	return new ToteSegment(settings);
}

QUnit.module("ToteSegment");

QUnit.test("module loads", (assert: Assert) => {
	assert.ok(ToteSegment, "Module loaded");
});

QUnit.test("default property values", (assert: Assert) => {
	const seg = new ToteSegment();
	assert.strictEqual(seg.getKey(), "");
	assert.strictEqual(seg.getLogPos(), 0);
	assert.strictEqual(seg.getColumnSpan(), 1);
	assert.strictEqual(seg.getRowSpan(), 1);
	assert.strictEqual(seg.getTitle(), "");
	assert.strictEqual(seg.getSubtitle(), "");
	assert.strictEqual(seg.getState(), "");
	seg.destroy();
});

QUnit.module("ToteSegment - property round-trip");

QUnit.test("constructor settings apply", (assert: Assert) => {
	const seg = createSegment({
		key: "HU-A",
		logPos: 12,
		columnSpan: 2,
		rowSpan: 1,
		title: "Bay A",
		subtitle: "Batch 42",
		state: "warning",
	});
	assert.strictEqual(seg.getKey(), "HU-A");
	assert.strictEqual(seg.getLogPos(), 12);
	assert.strictEqual(seg.getColumnSpan(), 2);
	assert.strictEqual(seg.getRowSpan(), 1);
	assert.strictEqual(seg.getTitle(), "Bay A");
	assert.strictEqual(seg.getSubtitle(), "Batch 42");
	assert.strictEqual(seg.getState(), "warning");
	seg.destroy();
});

QUnit.test("setters update values", (assert: Assert) => {
	const seg = new ToteSegment();
	seg.setProperty("logPos", 22);
	seg.setProperty("columnSpan", 2);
	seg.setProperty("rowSpan", 2);
	assert.strictEqual(seg.getLogPos(), 22);
	assert.strictEqual(seg.getColumnSpan(), 2);
	assert.strictEqual(seg.getRowSpan(), 2);
	seg.destroy();
});

QUnit.module("ToteSegment - content aggregation");

QUnit.test("default content is empty", (assert: Assert) => {
	const seg = new ToteSegment();
	assert.deepEqual(seg.getContent(), []);
	seg.destroy();
});

QUnit.test("addContent appends", (assert: Assert) => {
	const seg = new ToteSegment();
	const t = new Text({ text: "hi" });
	seg.addContent(t);
	assert.strictEqual(seg.getContent().length, 1);
	assert.strictEqual(seg.getContent()[0], t);
	seg.destroy();
});

QUnit.test("destroyContent clears all", (assert: Assert) => {
	const seg = new ToteSegment();
	seg.addContent(new Text({ text: "a" }));
	seg.addContent(new Text({ text: "b" }));
	seg.destroyContent();
	assert.strictEqual(seg.getContent().length, 0);
	seg.destroy();
});
