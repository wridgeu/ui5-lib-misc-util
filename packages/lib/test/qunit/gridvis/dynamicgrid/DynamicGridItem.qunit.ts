import type FillDirection from "ui5/misc/util/gridvis/dynamicgrid/FillDirection";
import type FillScope from "ui5/misc/util/gridvis/dynamicgrid/FillScope";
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
	fillDirection?: FillDirection;
	fillScope?: FillScope;
	title?: string;
	subtitle?: string;
	state?: string;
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
	assert.strictEqual(item.getTitle(), "", "Default title");
	assert.strictEqual(item.getSubtitle(), "", "Default subtitle");
	assert.strictEqual(item.getState(), "", "Default state");
	assert.strictEqual(item.getCustomClass(), "", "Default customClass");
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
	assert.strictEqual(
		engine.label,
		item.getId(),
		"engine.label falls back to id when key/title empty",
	);
	item.destroy();
});

QUnit.test("toEngineItem populates label from key, else title, else id", (assert: Assert) => {
	const withKey = new DynamicGridItem({ key: "BIN-1", title: "Title 1" });
	const withTitle = new DynamicGridItem({ title: "Title 2" });
	assert.strictEqual(withKey.toEngineItem().label, "BIN-1", "prefers explicit key");
	assert.strictEqual(withTitle.toEngineItem().label, "Title 2", "falls back to title");
	withKey.destroy();
	withTitle.destroy();
});
