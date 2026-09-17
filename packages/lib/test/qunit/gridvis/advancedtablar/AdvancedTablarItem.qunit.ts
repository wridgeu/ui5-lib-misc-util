import AdvancedTablarItem, {
	type $AdvancedTablarItemSettings,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";

function createItem(settings?: $AdvancedTablarItemSettings) {
	return new AdvancedTablarItem(settings);
}

// ============================================================
// Module: AdvancedTablarItem
// ============================================================
QUnit.module("AdvancedTablarItem");

QUnit.test("default property values", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.strictEqual(item.getKey(), "", "Default key");
	assert.strictEqual(item.getColumn(), 1, "Default column");
	assert.strictEqual(item.getRow(), 1, "Default row");
	assert.strictEqual(item.getColumnSpan(), 1, "Default columnSpan");
	assert.strictEqual(item.getRowSpan(), 1, "Default rowSpan");
	assert.strictEqual(item.getTitle(), "", "Default title");
	assert.strictEqual(item.getSubtitle(), "", "Default subtitle");
	assert.strictEqual(item.getState(), "", "Default state");
	assert.strictEqual(item.getResizable(), true, "Default resizable");
	item.destroy();
});

// ============================================================
// Module: AdvancedTablarItem - getEffectiveSpans() with rotation
// ============================================================
QUnit.module("AdvancedTablarItem - getEffectiveSpans() with rotation");

QUnit.test("rotation 0 preserves spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 0 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 3, rowSpan: 2 }, "Spans unchanged at rotation 0");
	item.destroy();
});

QUnit.test("rotation 90 swaps spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 90 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 2, rowSpan: 3 }, "Spans swapped at rotation 90");
	item.destroy();
});

QUnit.test("rotation 180 preserves spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 180 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 3, rowSpan: 2 }, "Spans unchanged at rotation 180");
	item.destroy();
});

QUnit.test("rotation 270 swaps spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 3, rowSpan: 2, rotation: 270 });
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 2, rowSpan: 3 }, "Spans swapped at rotation 270");
	item.destroy();
});

QUnit.test("default rotation is 0 and preserves spans", (assert: Assert) => {
	const item = createItem({ columnSpan: 4, rowSpan: 1 });
	assert.strictEqual(item.getRotation(), 0, "Default rotation is 0");
	const spans = item.getEffectiveSpans();
	assert.deepEqual(spans, { columnSpan: 4, rowSpan: 1 }, "Spans unchanged at default rotation");
	item.destroy();
});

QUnit.module("AdvancedTablarItem - enum type validation");

QUnit.test("Rotation: valid values accepted", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	for (const value of [0, 90, 180, 270]) {
		item.setProperty("rotation", value);
		assert.strictEqual(item.getRotation(), value, `accepts ${value}`);
	}
	item.destroy();
});

QUnit.test("Rotation: invalid value throws", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.throws(
		() => {
			item.setProperty("rotation", 45);
		},
		/rotation/,
		"rejects invalid value with property name in error",
	);
	item.destroy();
});

QUnit.test("Rotation: null resets to default", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	item.setProperty("rotation", 270);
	item.setProperty("rotation", null);
	assert.strictEqual(item.getRotation(), 0, "null resets to default");
	item.destroy();
});
