import Button from "sap/m/Button";
import TablarItem from "ui5/misc/util/gridvis/tablar/TablarItem";

QUnit.module("TablarItem properties");

QUnit.test("defaults + round-trip for all 9 properties", (assert: Assert) => {
	const item = new TablarItem();
	assert.strictEqual(item.getKey(), "", "default key");
	assert.strictEqual(item.getColumn(), 1, "default column");
	assert.strictEqual(item.getRow(), 1, "default row");
	assert.strictEqual(item.getColumnSpan(), 1, "default columnSpan");
	assert.strictEqual(item.getRowSpan(), 1, "default rowSpan");
	assert.strictEqual(item.getTitle(), "", "default title");
	assert.strictEqual(item.getSubtitle(), "", "default subtitle");
	assert.strictEqual(item.getState(), "", "default state");
	assert.strictEqual(item.getLocked(), false, "default locked");

	item.setKey("K1")
		.setColumn(3)
		.setRow(4)
		.setColumnSpan(2)
		.setRowSpan(2)
		.setTitle("T")
		.setSubtitle("S")
		.setState("error")
		.setLocked(true);

	assert.strictEqual(item.getKey(), "K1");
	assert.strictEqual(item.getColumn(), 3);
	assert.strictEqual(item.getRow(), 4);
	assert.strictEqual(item.getColumnSpan(), 2);
	assert.strictEqual(item.getRowSpan(), 2);
	assert.strictEqual(item.getTitle(), "T");
	assert.strictEqual(item.getSubtitle(), "S");
	assert.strictEqual(item.getState(), "error");
	assert.strictEqual(item.getLocked(), true);

	item.destroy();
});

QUnit.test("content aggregation accepts controls", (assert: Assert) => {
	const item = new TablarItem({ content: [new Button({ text: "X" })] });
	assert.strictEqual(item.getContent().length, 1);
	assert.ok(item.getContent()[0] instanceof Button);
	item.destroy();
});
