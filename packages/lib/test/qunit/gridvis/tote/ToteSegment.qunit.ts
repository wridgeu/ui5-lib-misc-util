import ToteSegment from "ui5/misc/util/gridvis/tote/ToteSegment";

QUnit.module("ToteSegment");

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
