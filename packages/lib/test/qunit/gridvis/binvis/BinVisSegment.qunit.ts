import Text from "sap/m/Text";
import BinVisSegment, {
	type $BinVisSegmentSettings,
} from "ui5/misc/util/gridvis/binvis/BinVisSegment";

function createSegment(settings?: $BinVisSegmentSettings) {
	return new BinVisSegment(settings);
}

// ============================================================
// Module: BinVisSegment
// ============================================================
QUnit.module("BinVisSegment");

QUnit.test("should be loadable", function (assert: Assert) {
	assert.ok(BinVisSegment, "Module loaded");
});

QUnit.test("default property values", function (assert: Assert) {
	const seg = new BinVisSegment();
	assert.strictEqual(seg.getKey(), "", "Default key");
	assert.strictEqual(seg.getTitle(), "", "Default title");
	assert.strictEqual(seg.getSubtitle(), "", "Default subtitle");
	assert.strictEqual(seg.getState(), "", "Default state");
	seg.destroy();
});

// =================================================================
// Comprehensive additional tests
// =================================================================

// ============================================================
// Module: BinVisSegment - property setters and getters
// ============================================================
QUnit.module("BinVisSegment - property setters and getters");

QUnit.test("key property: get and set", function (assert: Assert) {
	const seg = createSegment({ key: "initial" });
	assert.strictEqual(seg.getKey(), "initial", "Initial key");
	seg.setProperty("key", "updated");
	assert.strictEqual(seg.getKey(), "updated", "Updated key");
	seg.destroy();
});

QUnit.test("title property: get and set", function (assert: Assert) {
	const seg = createSegment({ title: "Hello" });
	assert.strictEqual(seg.getTitle(), "Hello", "Initial title");
	seg.setProperty("title", "World");
	assert.strictEqual(seg.getTitle(), "World", "Updated title");
	seg.destroy();
});

QUnit.test("subtitle property: get and set", function (assert: Assert) {
	const seg = createSegment({ subtitle: "Sub A" });
	assert.strictEqual(seg.getSubtitle(), "Sub A", "Initial subtitle");
	seg.setProperty("subtitle", "Sub B");
	assert.strictEqual(seg.getSubtitle(), "Sub B", "Updated subtitle");
	seg.destroy();
});

QUnit.test("state property: get and set with various values", function (assert: Assert) {
	const seg = createSegment({ state: "Error" });
	assert.strictEqual(seg.getState(), "Error", "Error state");

	seg.setProperty("state", "Warning");
	assert.strictEqual(seg.getState(), "Warning", "Warning state");

	seg.setProperty("state", "Success");
	assert.strictEqual(seg.getState(), "Success", "Success state");

	seg.setProperty("state", "Information");
	assert.strictEqual(seg.getState(), "Information", "Information state");

	seg.setProperty("state", "");
	assert.strictEqual(seg.getState(), "", "Empty state");
	seg.destroy();
});

QUnit.test("constructor with all properties", function (assert: Assert) {
	const seg = createSegment({
		key: "seg-1",
		title: "Segment One",
		subtitle: "First segment",
		state: "Success",
	});
	assert.strictEqual(seg.getKey(), "seg-1", "Key from constructor");
	assert.strictEqual(seg.getTitle(), "Segment One", "Title from constructor");
	assert.strictEqual(seg.getSubtitle(), "First segment", "Subtitle from constructor");
	assert.strictEqual(seg.getState(), "Success", "State from constructor");
	seg.destroy();
});

// ============================================================
// Module: BinVisSegment - content aggregation
// ============================================================
QUnit.module("BinVisSegment - content aggregation");

QUnit.test("getContent returns empty array by default", function (assert: Assert) {
	const seg = new BinVisSegment();
	assert.deepEqual(seg.getContent(), [], "Empty content");
	seg.destroy();
});

QUnit.test("addContent and getContent", function (assert: Assert) {
	const seg = new BinVisSegment();
	const text = new Text({ text: "Hello" });
	seg.addContent(text);
	assert.strictEqual(seg.getContent().length, 1, "One content item");
	assert.strictEqual(seg.getContent()[0], text, "Correct content");
	seg.destroy();
});

QUnit.test("multiple content items", function (assert: Assert) {
	const seg = new BinVisSegment();
	const t1 = new Text({ text: "A" });
	const t2 = new Text({ text: "B" });
	const t3 = new Text({ text: "C" });
	seg.addContent(t1);
	seg.addContent(t2);
	seg.addContent(t3);
	assert.strictEqual(seg.getContent().length, 3, "Three content items");
	seg.destroy();
});

QUnit.test("removeContent", function (assert: Assert) {
	const seg = new BinVisSegment();
	const text = new Text({ text: "Hello" });
	seg.addContent(text);
	seg.removeContent(text);
	assert.strictEqual(seg.getContent().length, 0, "Content removed");
	text.destroy();
	seg.destroy();
});

QUnit.test("destroyContent removes all", function (assert: Assert) {
	const seg = new BinVisSegment();
	const t1 = new Text({ text: "A" });
	const t2 = new Text({ text: "B" });
	seg.addContent(t1);
	seg.addContent(t2);
	assert.strictEqual(seg.getContent().length, 2, "Two items before destroy");
	seg.destroyContent();
	assert.strictEqual(seg.getContent().length, 0, "All content destroyed");
	seg.destroy();
});
