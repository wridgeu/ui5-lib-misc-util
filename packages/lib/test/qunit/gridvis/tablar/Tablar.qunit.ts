sap.ui.define(
	["ui5/misc/util/gridvis/tablar/Tablar", "ui5/misc/util/gridvis/tablar/TablarItem"],
	(
		Tablar: typeof import("ui5/misc/util/gridvis/tablar/Tablar").default,
		TablarItem: typeof import("ui5/misc/util/gridvis/tablar/TablarItem").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		// UI5 metadata properties/aggregations are not reflected in TS constructor
		// types, so we cast through `any` when passing settings or calling generated
		// aggregation helpers like `addItem`.
		const createTablar = (settings?: Record<string, unknown>) =>
			new (Tablar as any)(settings) as InstanceType<typeof Tablar>;
		const createItem = (settings?: Record<string, unknown>) =>
			new (TablarItem as any)(settings) as InstanceType<typeof TablarItem>;

		module("Tablar", () => {
			test("should be loadable", (assert) => {
				assert.ok(Tablar, "Module loaded");
			});

			test("default property values", (assert) => {
				const tablar = createTablar();
				assert.strictEqual(tablar.getColumns(), 1, "Default columns");
				assert.strictEqual(tablar.getRows(), 1, "Default rows");
				assert.strictEqual(tablar.getRotation(), 0, "Default rotation");
				assert.strictEqual(tablar.getDragDropEnabled(), false, "DnD disabled by default");
				tablar.destroy();
			});

			test("items aggregation", (assert) => {
				const tablar = createTablar();
				const item = createItem({ key: "a", column: 1, row: 1 });
				(tablar as any).addItem(item);
				assert.strictEqual(tablar.getItems().length, 1, "One item added");
				assert.strictEqual(tablar.getItems()[0].getKey(), "a", "Correct item");
				tablar.destroy();
			});

			test("items as GridItems for helper functions", (assert) => {
				const tablar = createTablar({ columns: 4, rows: 3 });
				(tablar as any).addItem(
					createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				);
				(tablar as any).addItem(createItem({ key: "b", column: 3, row: 2 }));

				const gridItems = tablar.getItems().map((i) => i.toGridItem());
				assert.strictEqual(gridItems.length, 2);
				assert.strictEqual(gridItems[0].column, 1);
				assert.strictEqual(gridItems[1].column, 3);
				tablar.destroy();
			});
		});

		// =================================================================
		// Comprehensive additional tests
		// =================================================================

		module("Tablar - all property defaults", () => {
			test("all defaults are correct", (assert) => {
				const tablar = createTablar();
				assert.strictEqual(tablar.getColumns(), 1, "Default columns = 1");
				assert.strictEqual(tablar.getRows(), 1, "Default rows = 1");
				assert.strictEqual(tablar.getCellWidth(), "1fr", "Default cellWidth = 1fr");
				assert.strictEqual(tablar.getCellHeight(), "5rem", "Default cellHeight = 5rem");
				assert.strictEqual(tablar.getGap(), "0.25rem", "Default gap = 0.25rem");
				assert.strictEqual(tablar.getRotation(), 0, "Default rotation = 0");
				assert.strictEqual(
					tablar.getDragDropEnabled(),
					false,
					"Default dragDropEnabled = false",
				);
				assert.strictEqual(
					tablar.getDropSwapEnabled(),
					false,
					"Default dropSwapEnabled = false",
				);
				assert.strictEqual(
					tablar.getDragDropAutoUpdate(),
					true,
					"Default dragDropAutoUpdate = true",
				);
				tablar.destroy();
			});
		});

		module("Tablar - property setters", () => {
			test("columns property", (assert) => {
				const tablar = createTablar({ columns: 4 });
				assert.strictEqual(tablar.getColumns(), 4, "Initial columns");
				tablar.setProperty("columns", 8);
				assert.strictEqual(tablar.getColumns(), 8, "Updated columns");
				tablar.destroy();
			});

			test("rows property", (assert) => {
				const tablar = createTablar({ rows: 3 });
				assert.strictEqual(tablar.getRows(), 3, "Initial rows");
				tablar.setProperty("rows", 6);
				assert.strictEqual(tablar.getRows(), 6, "Updated rows");
				tablar.destroy();
			});

			test("cellWidth property", (assert) => {
				const tablar = createTablar({ cellWidth: "100px" });
				assert.strictEqual(tablar.getCellWidth(), "100px", "Initial cellWidth");
				tablar.setProperty("cellWidth", "200px");
				assert.strictEqual(tablar.getCellWidth(), "200px", "Updated cellWidth");
				tablar.destroy();
			});

			test("cellHeight property", (assert) => {
				const tablar = createTablar({ cellHeight: "10rem" });
				assert.strictEqual(tablar.getCellHeight(), "10rem", "Initial cellHeight");
				tablar.setProperty("cellHeight", "3rem");
				assert.strictEqual(tablar.getCellHeight(), "3rem", "Updated cellHeight");
				tablar.destroy();
			});

			test("gap property", (assert) => {
				const tablar = createTablar({ gap: "1rem" });
				assert.strictEqual(tablar.getGap(), "1rem", "Initial gap");
				tablar.setProperty("gap", "0px");
				assert.strictEqual(tablar.getGap(), "0px", "Updated gap");
				tablar.destroy();
			});

			test("rotation property", (assert) => {
				const tablar = createTablar({ rotation: 90 });
				assert.strictEqual(tablar.getRotation(), 90, "Initial rotation");
				tablar.setProperty("rotation", 270);
				assert.strictEqual(tablar.getRotation(), 270, "Updated rotation");
				tablar.destroy();
			});

			test("dragDropEnabled property", (assert) => {
				const tablar = createTablar({ dragDropEnabled: true });
				assert.strictEqual(tablar.getDragDropEnabled(), true, "Enabled");
				tablar.setProperty("dragDropEnabled", false);
				assert.strictEqual(tablar.getDragDropEnabled(), false, "Disabled");
				tablar.destroy();
			});

			test("dropSwapEnabled property", (assert) => {
				const tablar = createTablar({ dropSwapEnabled: true });
				assert.strictEqual(tablar.getDropSwapEnabled(), true, "Enabled");
				tablar.setProperty("dropSwapEnabled", false);
				assert.strictEqual(tablar.getDropSwapEnabled(), false, "Disabled");
				tablar.destroy();
			});

			test("dragDropAutoUpdate property", (assert) => {
				const tablar = createTablar({ dragDropAutoUpdate: false });
				assert.strictEqual(tablar.getDragDropAutoUpdate(), false, "Disabled");
				tablar.setProperty("dragDropAutoUpdate", true);
				assert.strictEqual(tablar.getDragDropAutoUpdate(), true, "Enabled");
				tablar.destroy();
			});
		});

		module("Tablar - items aggregation operations", () => {
			test("addItem adds items incrementally", (assert) => {
				const tablar = createTablar();
				assert.strictEqual(tablar.getItems().length, 0, "Empty initially");

				(tablar as any).addItem(createItem({ key: "a" }));
				assert.strictEqual(tablar.getItems().length, 1, "After first add");

				(tablar as any).addItem(createItem({ key: "b" }));
				assert.strictEqual(tablar.getItems().length, 2, "After second add");

				(tablar as any).addItem(createItem({ key: "c" }));
				assert.strictEqual(tablar.getItems().length, 3, "After third add");
				tablar.destroy();
			});

			test("removeItem removes specific item", (assert) => {
				const tablar = createTablar();
				const item1 = createItem({ key: "a" });
				const item2 = createItem({ key: "b" });
				(tablar as any).addItem(item1);
				(tablar as any).addItem(item2);

				(tablar as any).removeItem(item1);
				assert.strictEqual(tablar.getItems().length, 1, "One item remaining");
				assert.strictEqual(tablar.getItems()[0].getKey(), "b", "Correct item remains");

				item1.destroy();
				tablar.destroy();
			});

			test("destroyItems removes and destroys all items", (assert) => {
				const tablar = createTablar();
				(tablar as any).addItem(createItem({ key: "a" }));
				(tablar as any).addItem(createItem({ key: "b" }));
				(tablar as any).addItem(createItem({ key: "c" }));
				assert.strictEqual(tablar.getItems().length, 3, "Three items before destroy");

				(tablar as any).destroyItems();
				assert.strictEqual(tablar.getItems().length, 0, "No items after destroy");
				tablar.destroy();
			});

			test("getItems returns empty array when no items", (assert) => {
				const tablar = createTablar();
				const items = tablar.getItems();
				assert.ok(Array.isArray(items), "Returns an array");
				assert.strictEqual(items.length, 0, "Empty array");
				tablar.destroy();
			});

			test("constructor with items via settings", (assert) => {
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

			test("items preserve order", (assert) => {
				const tablar = createTablar();
				const keys = ["z", "a", "m", "b"];
				keys.forEach((k) => (tablar as any).addItem(createItem({ key: k })));
				const resultKeys = tablar.getItems().map((i) => i.getKey());
				assert.deepEqual(resultKeys, keys, "Items maintain insertion order");
				tablar.destroy();
			});
		});

		// =================================================================
		// Regression tests for comprehensive review fixes
		// =================================================================

		module("Tablar - regression: metadata associations", () => {
			test("ariaLabelledBy association is declared", (assert) => {
				const metadata = (Tablar as any).getMetadata();
				const assoc = metadata.getAssociation("ariaLabelledBy");
				assert.ok(assoc, "ariaLabelledBy association exists");
				assert.strictEqual(assoc.multiple, true, "ariaLabelledBy is multiple");
				assert.strictEqual(
					assoc.type,
					"sap.ui.core.Control",
					"ariaLabelledBy targets sap.ui.core.Control",
				);
			});

			test("ariaLabelledBy can be set via constructor and get/add/remove work", (assert) => {
				const tablar = createTablar({ ariaLabelledBy: ["labelId1"] });
				const ids = (tablar as any).getAriaLabelledBy() as string[];
				assert.deepEqual(ids, ["labelId1"], "Constructor sets association");
				(tablar as any).addAriaLabelledBy("labelId2");
				assert.deepEqual(
					(tablar as any).getAriaLabelledBy(),
					["labelId1", "labelId2"],
					"addAriaLabelledBy appends",
				);
				(tablar as any).removeAriaLabelledBy("labelId1");
				assert.deepEqual(
					(tablar as any).getAriaLabelledBy(),
					["labelId2"],
					"removeAriaLabelledBy removes",
				);
				tablar.destroy();
			});
		});

		module("Tablar - regression: rendering and accessibility", (hooks) => {
			let tablar: InstanceType<typeof Tablar>;

			hooks.afterEach(() => {
				if (tablar && !tablar.isDestroyed()) tablar.destroy();
			});

			const render = (control: any) => {
				control.placeAt("qunit-fixture");
				sap.ui.getCore().applyChanges();
			};

			test("state appears in aria-label alongside title", (assert) => {
				tablar = createTablar({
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
				render(tablar);
				const itemDom = tablar.getItems()[0].getDomRef() as HTMLElement;
				assert.ok(itemDom, "Item rendered");
				const label = itemDom.getAttribute("aria-label") ?? "";
				assert.ok(label.includes("Slot A"), "aria-label contains title");
				assert.ok(label.includes("occupied"), "aria-label contains state");
			});

			test("aria-label uses title-only when state is empty", (assert) => {
				tablar = createTablar({
					columns: 2,
					rows: 2,
					items: [createItem({ key: "a", column: 1, row: 1, title: "Only Title" })],
				});
				render(tablar);
				const itemDom = tablar.getItems()[0].getDomRef() as HTMLElement;
				assert.strictEqual(
					itemDom.getAttribute("aria-label"),
					"Only Title",
					"aria-label is just the title when state is empty",
				);
			});

			test('aria-keyshortcuts="r" is rendered when dragDropEnabled', (assert) => {
				tablar = createTablar({
					columns: 2,
					rows: 2,
					dragDropEnabled: true,
					items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
				});
				render(tablar);
				const itemDom = tablar.getItems()[0].getDomRef() as HTMLElement;
				assert.strictEqual(
					itemDom.getAttribute("aria-keyshortcuts"),
					"r",
					"aria-keyshortcuts is set when DnD enabled",
				);
			});

			test("aria-keyshortcuts is absent when dragDropEnabled is false", (assert) => {
				tablar = createTablar({
					columns: 2,
					rows: 2,
					items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
				});
				render(tablar);
				const itemDom = tablar.getItems()[0].getDomRef() as HTMLElement;
				assert.notOk(
					itemDom.hasAttribute("aria-keyshortcuts"),
					"aria-keyshortcuts is omitted when DnD disabled",
				);
			});
		});

		module("Tablar - regression: event listener cleanup", (hooks) => {
			let tablar: InstanceType<typeof Tablar>;
			hooks.afterEach(() => {
				if (tablar && !tablar.isDestroyed()) tablar.destroy();
			});

			test("abort controller exists after rendering and is reused across re-renders", (assert) => {
				tablar = createTablar({
					columns: 2,
					rows: 2,
					items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
				});
				(tablar as any).placeAt("qunit-fixture");
				sap.ui.getCore().applyChanges();

				const firstController = (tablar as any)._domListenerController;
				assert.ok(firstController, "AbortController created after first render");
				assert.ok(
					typeof firstController.abort === "function",
					"Is an AbortController instance",
				);

				// Force re-render by changing a property
				tablar.setProperty("columns", 3);
				sap.ui.getCore().applyChanges();

				const secondController = (tablar as any)._domListenerController;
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
			});

			test("exit() aborts pending listeners", (assert) => {
				tablar = createTablar({
					columns: 2,
					rows: 2,
					items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
				});
				(tablar as any).placeAt("qunit-fixture");
				sap.ui.getCore().applyChanges();

				const controller = (tablar as any)._domListenerController;
				assert.ok(controller, "Controller exists before destroy");

				tablar.destroy();
				assert.strictEqual(
					(controller.signal as AbortSignal).aborted,
					true,
					"Controller aborted on destroy",
				);
			});
		});
	},
);
