import Text from "sap/m/Text";
import TablarItem from "ui5/misc/util/gridvis/tablar/TablarItem";

// UI5 metadata-driven properties are declared via `$TablarItemSettings`
// but the generated TS class constructor signature does not accept them
// directly. We capture the intended shape in a test-internal interface
// and forward to the TablarItem constructor via an `unknown` cast at
// this single boundary so the rest of the tests stay strictly typed.
interface MockTablarItemSettings {
	key?: string;
	column?: number;
	row?: number;
	columnSpan?: number;
	rowSpan?: number;
	title?: string;
	subtitle?: string;
	state?: string;
	rotation?: number;
}

type TablarItemCtorArg = ConstructorParameters<typeof TablarItem>[0];

function createItem(settings?: MockTablarItemSettings) {
	return new TablarItem(settings as unknown as TablarItemCtorArg);
}

// ============================================================
// Module: TablarItem
// ============================================================
QUnit.module("TablarItem");

QUnit.test("should be loadable", (assert: Assert) => {
	assert.ok(TablarItem, "Module loaded");
});

QUnit.test("default property values", (assert: Assert) => {
	const item = new TablarItem();
	assert.strictEqual(item.getColumn(), 1, "Default column");
	assert.strictEqual(item.getRow(), 1, "Default row");
	assert.strictEqual(item.getColumnSpan(), 1, "Default columnSpan");
	assert.strictEqual(item.getRowSpan(), 1, "Default rowSpan");
	assert.strictEqual(item.getTitle(), "", "Default title");
	assert.strictEqual(item.getState(), "", "Default state");
	item.destroy();
});

QUnit.test("toGridItem returns plain object", (assert: Assert) => {
	const item = createItem({
		key: "test",
		column: 2,
		row: 3,
		columnSpan: 2,
		rowSpan: 1,
	});
	const gridItem = item.toGridItem();
	assert.strictEqual(gridItem.key, "test");
	assert.strictEqual(gridItem.column, 2);
	assert.strictEqual(gridItem.row, 3);
	assert.strictEqual(gridItem.columnSpan, 2);
	assert.strictEqual(gridItem.rowSpan, 1);
	item.destroy();
});

// =================================================================
// Comprehensive additional tests
// =================================================================

// ============================================================
// Module: TablarItem - property setters and getters
// ============================================================
QUnit.module("TablarItem - property setters and getters");

QUnit.test("key property: get and set", (assert: Assert) => {
	const item = createItem({ key: "initial" });
	assert.strictEqual(item.getKey(), "initial", "Initial key");
	item.setProperty("key", "updated");
	assert.strictEqual(item.getKey(), "updated", "Updated key");
	item.destroy();
});

QUnit.test("column property: get and set", (assert: Assert) => {
	const item = createItem({ column: 3 });
	assert.strictEqual(item.getColumn(), 3, "Initial column");
	item.setProperty("column", 5);
	assert.strictEqual(item.getColumn(), 5, "Updated column");
	item.destroy();
});

QUnit.test("row property: get and set", (assert: Assert) => {
	const item = createItem({ row: 2 });
	assert.strictEqual(item.getRow(), 2, "Initial row");
	item.setProperty("row", 4);
	assert.strictEqual(item.getRow(), 4, "Updated row");
	item.destroy();
});

QUnit.test("columnSpan property: get and set", (assert: Assert) => {
	const item = createItem({ columnSpan: 3 });
	assert.strictEqual(item.getColumnSpan(), 3, "Initial columnSpan");
	item.setProperty("columnSpan", 2);
	assert.strictEqual(item.getColumnSpan(), 2, "Updated columnSpan");
	item.destroy();
});

QUnit.test("rowSpan property: get and set", (assert: Assert) => {
	const item = createItem({ rowSpan: 2 });
	assert.strictEqual(item.getRowSpan(), 2, "Initial rowSpan");
	item.setProperty("rowSpan", 4);
	assert.strictEqual(item.getRowSpan(), 4, "Updated rowSpan");
	item.destroy();
});

QUnit.test("title property: get and set", (assert: Assert) => {
	const item = createItem({ title: "Hello" });
	assert.strictEqual(item.getTitle(), "Hello", "Initial title");
	item.setProperty("title", "World");
	assert.strictEqual(item.getTitle(), "World", "Updated title");
	item.destroy();
});

QUnit.test("subtitle property: get and set", (assert: Assert) => {
	const item = createItem({ subtitle: "Sub" });
	assert.strictEqual(item.getSubtitle(), "Sub", "Initial subtitle");
	item.setProperty("subtitle", "Updated");
	assert.strictEqual(item.getSubtitle(), "Updated", "Updated subtitle");
	item.destroy();
});

QUnit.test("state property: get and set", (assert: Assert) => {
	const item = createItem({ state: "Error" });
	assert.strictEqual(item.getState(), "Error", "Initial state");
	item.setProperty("state", "Success");
	assert.strictEqual(item.getState(), "Success", "Updated state");
	item.destroy();
});

QUnit.test("default key is empty string", (assert: Assert) => {
	const item = new TablarItem();
	assert.strictEqual(item.getKey(), "", "Default key is empty");
	item.destroy();
});

QUnit.test("default subtitle is empty string", (assert: Assert) => {
	const item = new TablarItem();
	assert.strictEqual(item.getSubtitle(), "", "Default subtitle is empty");
	item.destroy();
});

// ============================================================
// Module: TablarItem - toGridItem with various configurations
// ============================================================
QUnit.module("TablarItem - toGridItem with various configurations");

QUnit.test("toGridItem with default values", (assert: Assert) => {
	const item = new TablarItem();
	const gi = item.toGridItem();
	assert.strictEqual(gi.key, "", "Default key");
	assert.strictEqual(gi.column, 1, "Default column");
	assert.strictEqual(gi.row, 1, "Default row");
	assert.strictEqual(gi.columnSpan, 1, "Default columnSpan");
	assert.strictEqual(gi.rowSpan, 1, "Default rowSpan");
	item.destroy();
});

QUnit.test("toGridItem with multi-span item", (assert: Assert) => {
	const item = createItem({
		key: "wide",
		column: 1,
		row: 1,
		columnSpan: 4,
		rowSpan: 2,
	});
	const gi = item.toGridItem();
	assert.strictEqual(gi.key, "wide");
	assert.strictEqual(gi.columnSpan, 4);
	assert.strictEqual(gi.rowSpan, 2);
	item.destroy();
});

QUnit.test("toGridItem after property update reflects new values", (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1 });
	item.setProperty("column", 3);
	item.setProperty("row", 2);
	const gi = item.toGridItem();
	assert.strictEqual(gi.column, 3, "Updated column");
	assert.strictEqual(gi.row, 2, "Updated row");
	item.destroy();
});

QUnit.test("toGridItem returns a new object each call", (assert: Assert) => {
	const item = createItem({ key: "test", column: 1, row: 1 });
	const gi1 = item.toGridItem();
	const gi2 = item.toGridItem();
	assert.notStrictEqual(gi1, gi2, "Different object references");
	assert.deepEqual(gi1, gi2, "Same values");
	item.destroy();
});

// ============================================================
// Module: TablarItem - content aggregation
// ============================================================
QUnit.module("TablarItem - content aggregation");

QUnit.test("getContent returns empty array by default", (assert: Assert) => {
	const item = new TablarItem();
	assert.deepEqual(item.getContent(), [], "Empty content");
	item.destroy();
});

QUnit.test("addContent and getContent", (assert: Assert) => {
	const item = new TablarItem();
	const text = new Text({ text: "Hello" });
	item.addContent(text);
	assert.strictEqual(item.getContent().length, 1, "One content item");
	assert.strictEqual(item.getContent()[0], text, "Correct content");
	item.destroy();
});

QUnit.test("removeContent", (assert: Assert) => {
	const item = new TablarItem();
	const text = new Text({ text: "Hello" });
	item.addContent(text);
	item.removeContent(text);
	assert.strictEqual(item.getContent().length, 0, "Content removed");
	text.destroy();
	item.destroy();
});

QUnit.test("destroyContent removes all", (assert: Assert) => {
	const item = new TablarItem();
	const t1 = new Text({ text: "A" });
	const t2 = new Text({ text: "B" });
	item.addContent(t1);
	item.addContent(t2);
	assert.strictEqual(item.getContent().length, 2, "Two items");
	item.destroyContent();
	assert.strictEqual(item.getContent().length, 0, "All content destroyed");
	item.destroy();
});

QUnit.test("multiple content items", (assert: Assert) => {
	const item = new TablarItem();
	const texts = [new Text({ text: "A" }), new Text({ text: "B" }), new Text({ text: "C" })];
	texts.forEach((t) => item.addContent(t));
	assert.strictEqual(item.getContent().length, 3, "Three content items");
	item.destroy();
});

// =================================================================
// getEffectiveSpans() with rotation
// =================================================================

// ============================================================
// Module: TablarItem - getEffectiveSpans() with rotation
// ============================================================
QUnit.module("TablarItem - getEffectiveSpans() with rotation");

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

QUnit.test("toGridItem() uses effective spans for all rotations", (assert: Assert) => {
	const cases: Array<{
		rotation: number;
		expectedColumnSpan: number;
		expectedRowSpan: number;
	}> = [
		{ rotation: 0, expectedColumnSpan: 3, expectedRowSpan: 2 },
		{ rotation: 90, expectedColumnSpan: 2, expectedRowSpan: 3 },
		{ rotation: 180, expectedColumnSpan: 3, expectedRowSpan: 2 },
		{ rotation: 270, expectedColumnSpan: 2, expectedRowSpan: 3 },
	];
	for (const c of cases) {
		const item = createItem({
			key: "k",
			column: 1,
			row: 1,
			columnSpan: 3,
			rowSpan: 2,
			rotation: c.rotation,
		});
		const gi = item.toGridItem();
		assert.strictEqual(
			gi.columnSpan,
			c.expectedColumnSpan,
			`rotation ${c.rotation}: columnSpan`,
		);
		assert.strictEqual(gi.rowSpan, c.expectedRowSpan, `rotation ${c.rotation}: rowSpan`);
		// column/row are preserved by toGridItem (not rotated)
		assert.strictEqual(gi.column, 1, `rotation ${c.rotation}: column`);
		assert.strictEqual(gi.row, 1, `rotation ${c.rotation}: row`);
		item.destroy();
	}
});

QUnit.module("TablarItem - enum type validation");

QUnit.test("Rotation: valid values accepted", (assert: Assert) => {
	const item = new TablarItem();
	for (const value of [0, 90, 180, 270]) {
		item.setProperty("rotation", value);
		assert.strictEqual(item.getRotation(), value, `accepts ${value}`);
	}
	item.destroy();
});

QUnit.test("Rotation: invalid value throws", (assert: Assert) => {
	const item = new TablarItem();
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
	const item = new TablarItem();
	item.setProperty("rotation", 270);
	item.setProperty("rotation", null);
	assert.strictEqual(item.getRotation(), 0, "null resets to default");
	item.destroy();
});
