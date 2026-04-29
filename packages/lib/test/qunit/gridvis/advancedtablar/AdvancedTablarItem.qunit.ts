import Text from "sap/m/Text";
import AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";

// UI5 metadata-driven properties are declared via `$AdvancedTablarItemSettings`
// but the generated TS class constructor signature does not accept them
// directly. We capture the intended shape in a test-internal interface
// and forward to the AdvancedTablarItem constructor via an `unknown` cast at
// this single boundary so the rest of the tests stay strictly typed.
interface MockAdvancedTablarItemSettings {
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

type AdvancedTablarItemCtorArg = ConstructorParameters<typeof AdvancedTablarItem>[0];

function createItem(settings?: MockAdvancedTablarItemSettings) {
	return new AdvancedTablarItem(settings as unknown as AdvancedTablarItemCtorArg);
}

// ============================================================
// Module: AdvancedTablarItem
// ============================================================
QUnit.module("AdvancedTablarItem");

QUnit.test("default property values", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.strictEqual(item.getColumn(), 1, "Default column");
	assert.strictEqual(item.getRow(), 1, "Default row");
	assert.strictEqual(item.getColumnSpan(), 1, "Default columnSpan");
	assert.strictEqual(item.getRowSpan(), 1, "Default rowSpan");
	assert.strictEqual(item.getTitle(), "", "Default title");
	assert.strictEqual(item.getState(), "", "Default state");
	item.destroy();
});

QUnit.test("getters return configured values", (assert: Assert) => {
	const item = createItem({
		key: "test",
		column: 2,
		row: 3,
		columnSpan: 2,
		rowSpan: 1,
	});
	assert.strictEqual(item.getKey(), "test");
	assert.strictEqual(item.getColumn(), 2);
	assert.strictEqual(item.getRow(), 3);
	assert.strictEqual(item.getColumnSpan(), 2);
	assert.strictEqual(item.getRowSpan(), 1);
	item.destroy();
});

// =================================================================
// Comprehensive additional tests
// =================================================================

// ============================================================
// Module: AdvancedTablarItem - property setters and getters
// ============================================================
QUnit.module("AdvancedTablarItem - property setters and getters");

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
	const item = new AdvancedTablarItem();
	assert.strictEqual(item.getKey(), "", "Default key is empty");
	item.destroy();
});

QUnit.test("default subtitle is empty string", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.strictEqual(item.getSubtitle(), "", "Default subtitle is empty");
	item.destroy();
});

QUnit.test("resizable property", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.strictEqual(item.getResizable(), true, "default true");
	item.setResizable(false);
	assert.strictEqual(item.getResizable(), false, "setter writes through");
	item.destroy();
});

// ============================================================
// Module: AdvancedTablarItem - getters with various configurations
// ============================================================
QUnit.module("AdvancedTablarItem - getters with various configurations");

QUnit.test("default values via getters", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.strictEqual(item.getKey(), "", "Default key");
	assert.strictEqual(item.getColumn(), 1, "Default column");
	assert.strictEqual(item.getRow(), 1, "Default row");
	assert.strictEqual(item.getColumnSpan(), 1, "Default columnSpan");
	assert.strictEqual(item.getRowSpan(), 1, "Default rowSpan");
	item.destroy();
});

QUnit.test("multi-span item via getters", (assert: Assert) => {
	const item = createItem({
		key: "wide",
		column: 1,
		row: 1,
		columnSpan: 4,
		rowSpan: 2,
	});
	assert.strictEqual(item.getKey(), "wide");
	assert.strictEqual(item.getColumnSpan(), 4);
	assert.strictEqual(item.getRowSpan(), 2);
	item.destroy();
});

QUnit.test("getters reflect property updates", (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1 });
	item.setProperty("column", 3);
	item.setProperty("row", 2);
	assert.strictEqual(item.getColumn(), 3, "Updated column");
	assert.strictEqual(item.getRow(), 2, "Updated row");
	item.destroy();
});

// ============================================================
// Module: AdvancedTablarItem - content aggregation
// ============================================================
QUnit.module("AdvancedTablarItem - content aggregation");

QUnit.test("getContent returns empty array by default", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	assert.deepEqual(item.getContent(), [], "Empty content");
	item.destroy();
});

QUnit.test("addContent and getContent", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	const text = new Text({ text: "Hello" });
	item.addContent(text);
	assert.strictEqual(item.getContent().length, 1, "One content item");
	assert.strictEqual(item.getContent()[0], text, "Correct content");
	item.destroy();
});

QUnit.test("removeContent", (assert: Assert) => {
	const item = new AdvancedTablarItem();
	const text = new Text({ text: "Hello" });
	item.addContent(text);
	item.removeContent(text);
	assert.strictEqual(item.getContent().length, 0, "Content removed");
	text.destroy();
	item.destroy();
});

QUnit.test("destroyContent removes all", (assert: Assert) => {
	const item = new AdvancedTablarItem();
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
	const item = new AdvancedTablarItem();
	const texts = [new Text({ text: "A" }), new Text({ text: "B" }), new Text({ text: "C" })];
	texts.forEach((t) => item.addContent(t));
	assert.strictEqual(item.getContent().length, 3, "Three content items");
	item.destroy();
});

// =================================================================
// getEffectiveSpans() with rotation
// =================================================================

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

QUnit.test("getEffectiveSpans() returns correct spans for all rotations", (assert: Assert) => {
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
		const spans = item.getEffectiveSpans();
		assert.strictEqual(
			spans.columnSpan,
			c.expectedColumnSpan,
			`rotation ${c.rotation}: columnSpan`,
		);
		assert.strictEqual(spans.rowSpan, c.expectedRowSpan, `rotation ${c.rotation}: rowSpan`);
		// column/row are not affected by getEffectiveSpans
		assert.strictEqual(item.getColumn(), 1, `rotation ${c.rotation}: column`);
		assert.strictEqual(item.getRow(), 1, `rotation ${c.rotation}: row`);
		item.destroy();
	}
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
