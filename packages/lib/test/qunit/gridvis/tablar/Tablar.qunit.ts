import Tablar, { type $TablarSettings } from "ui5/misc/util/gridvis/tablar/Tablar";
import TablarItem, { type $TablarItemSettings } from "ui5/misc/util/gridvis/tablar/TablarItem";

// The generated `$TablarSettings` interface lists properties, aggregations
// and events, but the UI5 type generator does not emit associations. The
// `ariaLabelledBy` association (and its generated accessor methods) is
// therefore merged in locally so tests can exercise it end-to-end.
type TablarTestSettings = $TablarSettings & {
	ariaLabelledBy?: Array<string>;
};

declare module "ui5/misc/util/gridvis/tablar/Tablar" {
	export default interface Tablar {
		getAriaLabelledBy(): string[];
		addAriaLabelledBy(sId: string): this;
		removeAriaLabelledBy(sId: string): string | null;
	}
}

function createTablar(settings?: TablarTestSettings) {
	return new Tablar(settings);
}

function createItem(settings?: $TablarItemSettings) {
	return new TablarItem(settings);
}

// ============================================================
// Module: Tablar
// ============================================================
QUnit.module("Tablar");

QUnit.test("should be loadable", function (assert: Assert) {
	assert.ok(Tablar, "Module loaded");
});

QUnit.test("default property values", function (assert: Assert) {
	const tablar = createTablar();
	assert.strictEqual(tablar.getColumns(), 1, "Default columns");
	assert.strictEqual(tablar.getRows(), 1, "Default rows");
	assert.strictEqual(tablar.getRotation(), 0, "Default rotation");
	assert.strictEqual(tablar.getDragDropEnabled(), false, "DnD disabled by default");
	tablar.destroy();
});

QUnit.test("items aggregation", function (assert: Assert) {
	const tablar = createTablar();
	const item = createItem({ key: "a", column: 1, row: 1 });
	tablar.addItem(item);
	assert.strictEqual(tablar.getItems().length, 1, "One item added");
	assert.strictEqual(tablar.getItems()[0].getKey(), "a", "Correct item");
	tablar.destroy();
});

QUnit.test("items as GridItems for helper functions", function (assert: Assert) {
	const tablar = createTablar({ columns: 4, rows: 3 });
	tablar.addItem(createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }));
	tablar.addItem(createItem({ key: "b", column: 3, row: 2 }));

	const gridItems = tablar.getItems().map((i) => i.toGridItem());
	assert.strictEqual(gridItems.length, 2);
	assert.strictEqual(gridItems[0].column, 1);
	assert.strictEqual(gridItems[1].column, 3);
	tablar.destroy();
});

// =================================================================
// Comprehensive additional tests
// =================================================================

// ============================================================
// Module: Tablar - all property defaults
// ============================================================
QUnit.module("Tablar - all property defaults");

QUnit.test("all defaults are correct", function (assert: Assert) {
	const tablar = createTablar();
	assert.strictEqual(tablar.getColumns(), 1, "Default columns = 1");
	assert.strictEqual(tablar.getRows(), 1, "Default rows = 1");
	assert.strictEqual(tablar.getCellWidth(), "1fr", "Default cellWidth = 1fr");
	assert.strictEqual(tablar.getCellHeight(), "5rem", "Default cellHeight = 5rem");
	assert.strictEqual(tablar.getGap(), "0.25rem", "Default gap = 0.25rem");
	assert.strictEqual(tablar.getRotation(), 0, "Default rotation = 0");
	assert.strictEqual(tablar.getDragDropEnabled(), false, "Default dragDropEnabled = false");
	assert.strictEqual(tablar.getDropSwapEnabled(), false, "Default dropSwapEnabled = false");
	assert.strictEqual(tablar.getDragDropAutoUpdate(), true, "Default dragDropAutoUpdate = true");
	tablar.destroy();
});

// ============================================================
// Module: Tablar - property setters
// ============================================================
QUnit.module("Tablar - property setters");

QUnit.test("columns property", function (assert: Assert) {
	const tablar = createTablar({ columns: 4 });
	assert.strictEqual(tablar.getColumns(), 4, "Initial columns");
	tablar.setProperty("columns", 8);
	assert.strictEqual(tablar.getColumns(), 8, "Updated columns");
	tablar.destroy();
});

QUnit.test("rows property", function (assert: Assert) {
	const tablar = createTablar({ rows: 3 });
	assert.strictEqual(tablar.getRows(), 3, "Initial rows");
	tablar.setProperty("rows", 6);
	assert.strictEqual(tablar.getRows(), 6, "Updated rows");
	tablar.destroy();
});

QUnit.test("cellWidth property", function (assert: Assert) {
	const tablar = createTablar({ cellWidth: "100px" });
	assert.strictEqual(tablar.getCellWidth(), "100px", "Initial cellWidth");
	tablar.setProperty("cellWidth", "200px");
	assert.strictEqual(tablar.getCellWidth(), "200px", "Updated cellWidth");
	tablar.destroy();
});

QUnit.test("cellHeight property", function (assert: Assert) {
	const tablar = createTablar({ cellHeight: "10rem" });
	assert.strictEqual(tablar.getCellHeight(), "10rem", "Initial cellHeight");
	tablar.setProperty("cellHeight", "3rem");
	assert.strictEqual(tablar.getCellHeight(), "3rem", "Updated cellHeight");
	tablar.destroy();
});

QUnit.test("gap property", function (assert: Assert) {
	const tablar = createTablar({ gap: "1rem" });
	assert.strictEqual(tablar.getGap(), "1rem", "Initial gap");
	tablar.setProperty("gap", "0px");
	assert.strictEqual(tablar.getGap(), "0px", "Updated gap");
	tablar.destroy();
});

QUnit.test("rotation property", function (assert: Assert) {
	const tablar = createTablar({ rotation: 90 });
	assert.strictEqual(tablar.getRotation(), 90, "Initial rotation");
	tablar.setProperty("rotation", 270);
	assert.strictEqual(tablar.getRotation(), 270, "Updated rotation");
	tablar.destroy();
});

QUnit.test("dragDropEnabled property", function (assert: Assert) {
	const tablar = createTablar({ dragDropEnabled: true });
	assert.strictEqual(tablar.getDragDropEnabled(), true, "Enabled");
	tablar.setProperty("dragDropEnabled", false);
	assert.strictEqual(tablar.getDragDropEnabled(), false, "Disabled");
	tablar.destroy();
});

QUnit.test("dropSwapEnabled property", function (assert: Assert) {
	const tablar = createTablar({ dropSwapEnabled: true });
	assert.strictEqual(tablar.getDropSwapEnabled(), true, "Enabled");
	tablar.setProperty("dropSwapEnabled", false);
	assert.strictEqual(tablar.getDropSwapEnabled(), false, "Disabled");
	tablar.destroy();
});

QUnit.test("dragDropAutoUpdate property", function (assert: Assert) {
	const tablar = createTablar({ dragDropAutoUpdate: false });
	assert.strictEqual(tablar.getDragDropAutoUpdate(), false, "Disabled");
	tablar.setProperty("dragDropAutoUpdate", true);
	assert.strictEqual(tablar.getDragDropAutoUpdate(), true, "Enabled");
	tablar.destroy();
});

// ============================================================
// Module: Tablar - items aggregation operations
// ============================================================
QUnit.module("Tablar - items aggregation operations");

QUnit.test("addItem adds items incrementally", function (assert: Assert) {
	const tablar = createTablar();
	assert.strictEqual(tablar.getItems().length, 0, "Empty initially");

	tablar.addItem(createItem({ key: "a" }));
	assert.strictEqual(tablar.getItems().length, 1, "After first add");

	tablar.addItem(createItem({ key: "b" }));
	assert.strictEqual(tablar.getItems().length, 2, "After second add");

	tablar.addItem(createItem({ key: "c" }));
	assert.strictEqual(tablar.getItems().length, 3, "After third add");
	tablar.destroy();
});

QUnit.test("removeItem removes specific item", function (assert: Assert) {
	const tablar = createTablar();
	const item1 = createItem({ key: "a" });
	const item2 = createItem({ key: "b" });
	tablar.addItem(item1);
	tablar.addItem(item2);

	tablar.removeItem(item1);
	assert.strictEqual(tablar.getItems().length, 1, "One item remaining");
	assert.strictEqual(tablar.getItems()[0].getKey(), "b", "Correct item remains");

	item1.destroy();
	tablar.destroy();
});

QUnit.test("destroyItems removes and destroys all items", function (assert: Assert) {
	const tablar = createTablar();
	tablar.addItem(createItem({ key: "a" }));
	tablar.addItem(createItem({ key: "b" }));
	tablar.addItem(createItem({ key: "c" }));
	assert.strictEqual(tablar.getItems().length, 3, "Three items before destroy");

	tablar.destroyItems();
	assert.strictEqual(tablar.getItems().length, 0, "No items after destroy");
	tablar.destroy();
});

QUnit.test("getItems returns empty array when no items", function (assert: Assert) {
	const tablar = createTablar();
	const items = tablar.getItems();
	assert.ok(Array.isArray(items), "Returns an array");
	assert.strictEqual(items.length, 0, "Empty array");
	tablar.destroy();
});

QUnit.test("constructor with items via settings", function (assert: Assert) {
	const tablar = createTablar({
		columns: 4,
		rows: 3,
		items: [
			createItem({ key: "a", column: 1, row: 1 }),
			createItem({ key: "b", column: 2, row: 1 }),
		],
	});
	assert.strictEqual(tablar.getItems().length, 2, "Two items from constructor");
	assert.strictEqual(tablar.getItems()[0].getKey(), "a", "First item");
	assert.strictEqual(tablar.getItems()[1].getKey(), "b", "Second item");
	tablar.destroy();
});

QUnit.test("items preserve order", function (assert: Assert) {
	const tablar = createTablar();
	const keys = ["z", "a", "m", "b"];
	keys.forEach((k) => tablar.addItem(createItem({ key: k })));
	const resultKeys = tablar.getItems().map((i) => i.getKey());
	assert.deepEqual(resultKeys, keys, "Items maintain insertion order");
	tablar.destroy();
});

// =================================================================
// Regression tests for comprehensive review fixes
// =================================================================

// ============================================================
// Module: Tablar - regression: metadata associations
// ============================================================
QUnit.module("Tablar - regression: metadata associations");

QUnit.test("ariaLabelledBy association is declared", function (assert: Assert) {
	const metadata = Tablar.getMetadata();
	const assoc = metadata.getAssociation("ariaLabelledBy");
	assert.ok(assoc, "ariaLabelledBy association exists");
	assert.strictEqual(assoc?.multiple, true, "ariaLabelledBy is multiple");
	assert.strictEqual(
		assoc?.type,
		"sap.ui.core.Control",
		"ariaLabelledBy targets sap.ui.core.Control",
	);
});

QUnit.test(
	"ariaLabelledBy can be set via constructor and get/add/remove work",
	function (assert: Assert) {
		const tablar = createTablar({ ariaLabelledBy: ["labelId1"] });
		const ids = tablar.getAriaLabelledBy();
		assert.deepEqual(ids, ["labelId1"], "Constructor sets association");
		tablar.addAriaLabelledBy("labelId2");
		assert.deepEqual(
			tablar.getAriaLabelledBy(),
			["labelId1", "labelId2"],
			"addAriaLabelledBy appends",
		);
		tablar.removeAriaLabelledBy("labelId1");
		assert.deepEqual(tablar.getAriaLabelledBy(), ["labelId2"], "removeAriaLabelledBy removes");
		tablar.destroy();
	},
);

// ============================================================
// Module: Tablar - regression: rendering and accessibility
// ============================================================
let renderTablar: InstanceType<typeof Tablar> | undefined;
const renderHooks = {
	afterEach: function () {
		if (renderTablar && !renderTablar.isDestroyed()) renderTablar.destroy();
		renderTablar = undefined;
	},
};
QUnit.module("Tablar - regression: rendering and accessibility", renderHooks);

const render = (control: Tablar) => {
	control.placeAt("qunit-fixture");
	sap.ui.getCore().applyChanges();
};

QUnit.test("state appears in aria-label alongside title", function (assert: Assert) {
	renderTablar = createTablar({
		columns: 2,
		rows: 2,
		items: [
			createItem({
				key: "a",
				column: 1,
				row: 1,
				title: "Slot A",
				state: "occupied",
			}),
		],
	});
	render(renderTablar);
	const itemDom = renderTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.ok(itemDom, "Item rendered");
	const label = itemDom.getAttribute("aria-label") ?? "";
	assert.ok(label.includes("Slot A"), "aria-label contains title");
	assert.ok(label.includes("occupied"), "aria-label contains state");
});

QUnit.test("aria-label uses title-only when state is empty", function (assert: Assert) {
	renderTablar = createTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "Only Title" })],
	});
	render(renderTablar);
	const itemDom = renderTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.strictEqual(
		itemDom.getAttribute("aria-label"),
		"Only Title",
		"aria-label is just the title when state is empty",
	);
});

QUnit.test('aria-keyshortcuts="r" is rendered when dragDropEnabled', function (assert: Assert) {
	renderTablar = createTablar({
		columns: 2,
		rows: 2,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	render(renderTablar);
	const itemDom = renderTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.strictEqual(
		itemDom.getAttribute("aria-keyshortcuts"),
		"r",
		"aria-keyshortcuts is set when DnD enabled",
	);
});

QUnit.test("aria-keyshortcuts is absent when dragDropEnabled is false", function (assert: Assert) {
	renderTablar = createTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	render(renderTablar);
	const itemDom = renderTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.notOk(
		itemDom.hasAttribute("aria-keyshortcuts"),
		"aria-keyshortcuts is omitted when DnD disabled",
	);
});

// ============================================================
// Module: Tablar - regression: event listener cleanup
// ============================================================
let listenerTablar: InstanceType<typeof Tablar> | undefined;
const listenerHooks = {
	afterEach: function () {
		if (listenerTablar && !listenerTablar.isDestroyed()) listenerTablar.destroy();
		listenerTablar = undefined;
	},
};
QUnit.module("Tablar - regression: event listener cleanup", listenerHooks);

QUnit.test(
	"abort controller exists after rendering and is reused across re-renders",
	function (assert: Assert) {
		listenerTablar = createTablar({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		listenerTablar.placeAt("qunit-fixture");
		sap.ui.getCore().applyChanges();

		const firstController = (
			listenerTablar as unknown as { _domListenerController: AbortController }
		)._domListenerController;
		assert.ok(firstController, "AbortController created after first render");
		assert.ok(typeof firstController.abort === "function", "Is an AbortController instance");

		// Force re-render by changing a property
		listenerTablar.setProperty("columns", 3);
		sap.ui.getCore().applyChanges();

		const secondController = (
			listenerTablar as unknown as { _domListenerController: AbortController }
		)._domListenerController;
		assert.notStrictEqual(
			secondController,
			firstController,
			"New AbortController created on re-render (old one was aborted)",
		);
		assert.strictEqual(
			(firstController.signal as AbortSignal).aborted,
			true,
			"Previous controller is aborted",
		);
	},
);

QUnit.test("exit() aborts pending listeners", function (assert: Assert) {
	listenerTablar = createTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	listenerTablar.placeAt("qunit-fixture");
	sap.ui.getCore().applyChanges();

	const controller = (listenerTablar as unknown as { _domListenerController: AbortController })
		._domListenerController;
	assert.ok(controller, "Controller exists before destroy");

	listenerTablar.destroy();
	assert.strictEqual(
		(controller.signal as AbortSignal).aborted,
		true,
		"Controller aborted on destroy",
	);
});
