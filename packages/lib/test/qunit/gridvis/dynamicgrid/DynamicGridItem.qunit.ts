import Text from "sap/m/Text";
import DynamicGridItem from "ui5/misc/util/gridvis/dynamicgrid/DynamicGridItem";

// UI5 metadata-driven properties are declared via `$DynamicGridItemSettings`
// but the generated TS class constructor signature does not accept them
// directly. We capture the intended shape in a test-internal interface
// and forward to the DynamicGridItem constructor via an `unknown` cast at
// this single boundary so the rest of the tests stay strictly typed.
interface MockDynamicGridItemSettings {
	gridX?: number;
	gridY?: number;
	spanX?: number;
	spanY?: number;
	present?: boolean;
	fillDirection?: "Row" | "Column" | "None";
	fillScope?: "All" | "Neighbors";
	label?: string;
	sublabel?: string;
	status?: string;
	customClass?: string;
}

type DynamicGridItemCtorArg = ConstructorParameters<typeof DynamicGridItem>[0];

function createItem(settings?: MockDynamicGridItemSettings): DynamicGridItem {
	return new DynamicGridItem(settings as unknown as DynamicGridItemCtorArg);
}

// ============================================================
// Module: DynamicGridItem - defaults
// ============================================================
QUnit.module("DynamicGridItem - defaults");

QUnit.test("default property values", (assert: Assert) => {
	const item = new DynamicGridItem();
	assert.strictEqual(item.getGridX(), 1, "Default gridX");
	assert.strictEqual(item.getGridY(), 1, "Default gridY");
	assert.strictEqual(item.getSpanX(), 1, "Default spanX");
	assert.strictEqual(item.getSpanY(), 1, "Default spanY");
	assert.strictEqual(item.getPresent(), true, "Default present");
	assert.strictEqual(item.getFillDirection(), "Row", "Default fillDirection");
	assert.strictEqual(item.getFillScope(), "All", "Default fillScope");
	assert.strictEqual(item.getLabel(), "", "Default label");
	assert.strictEqual(item.getSublabel(), "", "Default sublabel");
	assert.strictEqual(item.getStatus(), "default", "Default status");
	assert.strictEqual(item.getCustomClass(), "", "Default customClass");
	item.destroy();
});

// ============================================================
// Module: DynamicGridItem - setters
// ============================================================
QUnit.module("DynamicGridItem - setters");

QUnit.test("custom property values round-trip", (assert: Assert) => {
	const item = createItem({
		gridX: 3,
		gridY: 4,
		spanX: 2,
		spanY: 5,
		present: false,
		fillDirection: "Column",
		fillScope: "Neighbors",
		label: "Main label",
		sublabel: "Secondary",
		status: "warning",
		customClass: "my-extra-class",
	});
	assert.strictEqual(item.getGridX(), 3, "gridX round-trip");
	assert.strictEqual(item.getGridY(), 4, "gridY round-trip");
	assert.strictEqual(item.getSpanX(), 2, "spanX round-trip");
	assert.strictEqual(item.getSpanY(), 5, "spanY round-trip");
	assert.strictEqual(item.getPresent(), false, "present round-trip");
	assert.strictEqual(item.getFillDirection(), "Column", "fillDirection round-trip");
	assert.strictEqual(item.getFillScope(), "Neighbors", "fillScope round-trip");
	assert.strictEqual(item.getLabel(), "Main label", "label round-trip");
	assert.strictEqual(item.getSublabel(), "Secondary", "sublabel round-trip");
	assert.strictEqual(item.getStatus(), "warning", "status round-trip");
	assert.strictEqual(item.getCustomClass(), "my-extra-class", "customClass round-trip");
	item.destroy();
});

// ============================================================
// Module: DynamicGridItem - keys
// ============================================================
QUnit.module("DynamicGridItem - keys");

QUnit.test('getKey returns "<gridX>-<gridY>"', (assert: Assert) => {
	const item = createItem({ gridX: 5, gridY: 7 });
	assert.strictEqual(item.getKey(), "5-7", "Key joins gridX and gridY with a dash");
	item.destroy();
});

QUnit.test("static keyOf matches instance getKey", (assert: Assert) => {
	const item = createItem({ gridX: 4, gridY: 9 });
	assert.strictEqual(
		DynamicGridItem.keyOf(item),
		item.getKey(),
		"keyOf(item) equals item.getKey()",
	);
	item.destroy();
});

QUnit.test("static keyOfXY builds the same key", (assert: Assert) => {
	assert.strictEqual(DynamicGridItem.keyOfXY(2, 3), "2-3", "keyOfXY joins coords with a dash");
});

// ============================================================
// Module: DynamicGridItem - toEngineItem
// ============================================================
QUnit.module("DynamicGridItem - toEngineItem");

QUnit.test("produces EngineItem with all engine fields and ref=self", (assert: Assert) => {
	const item = createItem({
		gridX: 6,
		gridY: 8,
		spanX: 3,
		spanY: 2,
		present: false,
		fillDirection: "None",
		fillScope: "Neighbors",
	});
	const engine = item.toEngineItem();
	assert.strictEqual(engine.gridX, 6, "engine.gridX");
	assert.strictEqual(engine.gridY, 8, "engine.gridY");
	assert.strictEqual(engine.spanX, 3, "engine.spanX");
	assert.strictEqual(engine.spanY, 2, "engine.spanY");
	assert.strictEqual(engine.present, false, "engine.present");
	assert.strictEqual(engine.fillDirection, "None", "engine.fillDirection");
	assert.strictEqual(engine.fillScope, "Neighbors", "engine.fillScope");
	assert.strictEqual(engine.ref, item, "engine.ref is the item itself");
	item.destroy();
});

// ============================================================
// Module: DynamicGridItem - content aggregation
// ============================================================
QUnit.module("DynamicGridItem - content aggregation");

QUnit.test("can add, get, and remove content controls", (assert: Assert) => {
	const item = new DynamicGridItem();
	const child = new Text({ text: "Hello" });
	item.addContent(child);
	assert.strictEqual(item.getContent().length, 1, "One content control after addContent");
	assert.strictEqual(item.getContent()[0], child, "Content matches the added child");
	item.removeContent(child);
	assert.strictEqual(item.getContent().length, 0, "No content controls after removeContent");
	child.destroy();
	item.destroy();
});
