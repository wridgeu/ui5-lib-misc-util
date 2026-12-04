import BasicCellGridItem from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";

QUnit.module("BasicCellGridItem properties");

QUnit.test("default property values", (assert: Assert) => {
	const item = new BasicCellGridItem();
	assert.strictEqual(item.getKey(), "", "default key");
	assert.strictEqual(item.getColumn(), 1, "default column");
	assert.strictEqual(item.getRow(), 1, "default row");
	assert.strictEqual(item.getColumnSpan(), 1, "default columnSpan");
	assert.strictEqual(item.getRowSpan(), 1, "default rowSpan");
	assert.strictEqual(item.getTitle(), "", "default title");
	assert.strictEqual(item.getSubtitle(), "", "default subtitle");
	assert.strictEqual(item.getState(), "", "default state");
	assert.strictEqual(item.getMovable(), true, "default movable");
	assert.strictEqual(item.getDisplaceable(), true, "default displaceable");

	item.destroy();
});
