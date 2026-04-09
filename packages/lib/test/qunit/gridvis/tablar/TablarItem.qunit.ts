sap.ui.define(
	["ui5/misc/util/gridvis/tablar/TablarItem", "sap/m/Text"],
	(
		TablarItem: typeof import("ui5/misc/util/gridvis/tablar/TablarItem").default,
		Text: typeof import("sap/m/Text").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		const createItem = (settings?: Record<string, unknown>) =>
			new (TablarItem as any)(settings) as InstanceType<typeof TablarItem>;

		module("TablarItem", () => {
			test("should be loadable", (assert) => {
				assert.ok(TablarItem, "Module loaded");
			});

			test("default property values", (assert) => {
				const item = new TablarItem();
				assert.strictEqual(item.getColumn(), 1, "Default column");
				assert.strictEqual(item.getRow(), 1, "Default row");
				assert.strictEqual(item.getColumnSpan(), 1, "Default columnSpan");
				assert.strictEqual(item.getRowSpan(), 1, "Default rowSpan");
				assert.strictEqual(item.getTitle(), "", "Default title");
				assert.strictEqual(item.getState(), "", "Default state");
				item.destroy();
			});

			test("toGridItem returns plain object", (assert) => {
				// UI5 metadata properties are not reflected in TS constructor types
				const item = new (TablarItem as any)({
					key: "test",
					column: 2,
					row: 3,
					columnSpan: 2,
					rowSpan: 1,
				}) as InstanceType<typeof TablarItem>;
				const gridItem = item.toGridItem();
				assert.strictEqual(gridItem.key, "test");
				assert.strictEqual(gridItem.column, 2);
				assert.strictEqual(gridItem.row, 3);
				assert.strictEqual(gridItem.columnSpan, 2);
				assert.strictEqual(gridItem.rowSpan, 1);
				item.destroy();
			});
		});

		// =================================================================
		// Comprehensive additional tests
		// =================================================================

		module("TablarItem - property setters and getters", () => {
			test("key property: get and set", (assert) => {
				const item = createItem({ key: "initial" });
				assert.strictEqual(item.getKey(), "initial", "Initial key");
				item.setProperty("key", "updated");
				assert.strictEqual(item.getKey(), "updated", "Updated key");
				item.destroy();
			});

			test("column property: get and set", (assert) => {
				const item = createItem({ column: 3 });
				assert.strictEqual(item.getColumn(), 3, "Initial column");
				item.setProperty("column", 5);
				assert.strictEqual(item.getColumn(), 5, "Updated column");
				item.destroy();
			});

			test("row property: get and set", (assert) => {
				const item = createItem({ row: 2 });
				assert.strictEqual(item.getRow(), 2, "Initial row");
				item.setProperty("row", 4);
				assert.strictEqual(item.getRow(), 4, "Updated row");
				item.destroy();
			});

			test("columnSpan property: get and set", (assert) => {
				const item = createItem({ columnSpan: 3 });
				assert.strictEqual(item.getColumnSpan(), 3, "Initial columnSpan");
				item.setProperty("columnSpan", 2);
				assert.strictEqual(item.getColumnSpan(), 2, "Updated columnSpan");
				item.destroy();
			});

			test("rowSpan property: get and set", (assert) => {
				const item = createItem({ rowSpan: 2 });
				assert.strictEqual(item.getRowSpan(), 2, "Initial rowSpan");
				item.setProperty("rowSpan", 4);
				assert.strictEqual(item.getRowSpan(), 4, "Updated rowSpan");
				item.destroy();
			});

			test("title property: get and set", (assert) => {
				const item = createItem({ title: "Hello" });
				assert.strictEqual(item.getTitle(), "Hello", "Initial title");
				item.setProperty("title", "World");
				assert.strictEqual(item.getTitle(), "World", "Updated title");
				item.destroy();
			});

			test("subtitle property: get and set", (assert) => {
				const item = createItem({ subtitle: "Sub" });
				assert.strictEqual(item.getSubtitle(), "Sub", "Initial subtitle");
				item.setProperty("subtitle", "Updated");
				assert.strictEqual(item.getSubtitle(), "Updated", "Updated subtitle");
				item.destroy();
			});

			test("state property: get and set", (assert) => {
				const item = createItem({ state: "Error" });
				assert.strictEqual(item.getState(), "Error", "Initial state");
				item.setProperty("state", "Success");
				assert.strictEqual(item.getState(), "Success", "Updated state");
				item.destroy();
			});

			test("default key is empty string", (assert) => {
				const item = new TablarItem();
				assert.strictEqual(item.getKey(), "", "Default key is empty");
				item.destroy();
			});

			test("default subtitle is empty string", (assert) => {
				const item = new TablarItem();
				assert.strictEqual(item.getSubtitle(), "", "Default subtitle is empty");
				item.destroy();
			});
		});

		module("TablarItem - toGridItem with various configurations", () => {
			test("toGridItem with default values", (assert) => {
				const item = new TablarItem();
				const gi = item.toGridItem();
				assert.strictEqual(gi.key, "", "Default key");
				assert.strictEqual(gi.column, 1, "Default column");
				assert.strictEqual(gi.row, 1, "Default row");
				assert.strictEqual(gi.columnSpan, 1, "Default columnSpan");
				assert.strictEqual(gi.rowSpan, 1, "Default rowSpan");
				item.destroy();
			});

			test("toGridItem with multi-span item", (assert) => {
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

			test("toGridItem after property update reflects new values", (assert) => {
				const item = createItem({ key: "a", column: 1, row: 1 });
				item.setProperty("column", 3);
				item.setProperty("row", 2);
				const gi = item.toGridItem();
				assert.strictEqual(gi.column, 3, "Updated column");
				assert.strictEqual(gi.row, 2, "Updated row");
				item.destroy();
			});

			test("toGridItem returns a new object each call", (assert) => {
				const item = createItem({ key: "test", column: 1, row: 1 });
				const gi1 = item.toGridItem();
				const gi2 = item.toGridItem();
				assert.notStrictEqual(gi1, gi2, "Different object references");
				assert.deepEqual(gi1, gi2, "Same values");
				item.destroy();
			});
		});

		module("TablarItem - content aggregation", () => {
			test("getContent returns empty array by default", (assert) => {
				const item = new TablarItem();
				assert.deepEqual(item.getContent(), [], "Empty content");
				item.destroy();
			});

			test("addContent and getContent", (assert) => {
				const item = new TablarItem();
				const text = new Text({ text: "Hello" });
				(item as any).addContent(text);
				assert.strictEqual(item.getContent().length, 1, "One content item");
				assert.strictEqual(item.getContent()[0], text, "Correct content");
				item.destroy();
			});

			test("removeContent", (assert) => {
				const item = new TablarItem();
				const text = new Text({ text: "Hello" });
				(item as any).addContent(text);
				(item as any).removeContent(text);
				assert.strictEqual(item.getContent().length, 0, "Content removed");
				text.destroy();
				item.destroy();
			});

			test("destroyContent removes all", (assert) => {
				const item = new TablarItem();
				const t1 = new Text({ text: "A" });
				const t2 = new Text({ text: "B" });
				(item as any).addContent(t1);
				(item as any).addContent(t2);
				assert.strictEqual(item.getContent().length, 2, "Two items");
				(item as any).destroyContent();
				assert.strictEqual(item.getContent().length, 0, "All content destroyed");
				item.destroy();
			});

			test("multiple content items", (assert) => {
				const item = new TablarItem();
				const texts = [
					new Text({ text: "A" }),
					new Text({ text: "B" }),
					new Text({ text: "C" }),
				];
				texts.forEach((t) => (item as any).addContent(t));
				assert.strictEqual(item.getContent().length, 3, "Three content items");
				item.destroy();
			});
		});
	},
);
