// @ts-expect-error -- sap/ui/qunit/utils/nextUIUpdate has no type declaration in @openui5/types
import nextUIUpdate from "sap/ui/qunit/utils/nextUIUpdate";
import * as TablarGridHelper from "ui5/misc/util/gridvis/tablar/TablarGridHelper";
import Tablar, {
	SWAP_ANIMATION_ID,
	type $TablarSettings,
	type DisplacementPlacement,
} from "ui5/misc/util/gridvis/tablar/Tablar";
import type {
	Tablar$DropRequestedEvent,
	Tablar$DropRequestedEventParameters,
} from "ui5/misc/util/gridvis/tablar/Tablar";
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

QUnit.test("should be loadable", (assert: Assert) => {
	assert.ok(Tablar, "Module loaded");
});

QUnit.test("default property values", (assert: Assert) => {
	const tablar = createTablar();
	assert.strictEqual(tablar.getColumns(), 1, "Default columns");
	assert.strictEqual(tablar.getRows(), 1, "Default rows");
	assert.strictEqual(tablar.getRotation(), 0, "Default rotation");
	assert.strictEqual(tablar.getDragDropEnabled(), false, "DnD disabled by default");
	tablar.destroy();
});

QUnit.test("dropFilter property defaults to null", (assert: Assert) => {
	const tablar = createTablar();
	assert.strictEqual(tablar.getDropFilter(), null, "Default is null");
	tablar.destroy();
});

QUnit.test("dropFilter can be set to a function", (assert: Assert) => {
	const filter = (col: number, _row: number) => col !== 3;
	const tablar = createTablar();
	tablar.setDropFilter(filter);
	assert.strictEqual(tablar.getDropFilter(), filter, "Filter function stored");
	tablar.destroy();
});

QUnit.test("dropFilter can be reset to null", (assert: Assert) => {
	const tablar = createTablar();
	tablar.setDropFilter(() => true);
	tablar.setDropFilter(null);
	assert.strictEqual(tablar.getDropFilter(), null, "Filter cleared");
	tablar.destroy();
});

QUnit.test("items aggregation", (assert: Assert) => {
	const tablar = createTablar();
	const item = createItem({ key: "a", column: 1, row: 1 });
	tablar.addItem(item);
	assert.strictEqual(tablar.getItems().length, 1, "One item added");
	assert.strictEqual(tablar.getItems()[0].getKey(), "a", "Correct item");
	tablar.destroy();
});

QUnit.test("items expose grid coordinates via getters", (assert: Assert) => {
	const tablar = createTablar({ columns: 4, rows: 3 });
	tablar.addItem(createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }));
	tablar.addItem(createItem({ key: "b", column: 3, row: 2 }));

	const items = tablar.getItems();
	assert.strictEqual(items.length, 2);
	assert.strictEqual(items[0].getColumn(), 1);
	assert.strictEqual(items[0].getColumnSpan(), 2);
	assert.strictEqual(items[1].getColumn(), 3);
	assert.strictEqual(items[1].getRow(), 2);
	tablar.destroy();
});

// =================================================================
// Comprehensive additional tests
// =================================================================

// ============================================================
// Module: Tablar - all property defaults
// ============================================================
QUnit.module("Tablar - all property defaults");

QUnit.test("all defaults are correct", (assert: Assert) => {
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
	assert.strictEqual(
		tablar.getShowSwapDestination(),
		false,
		"Default showSwapDestination = false",
	);
	tablar.destroy();
});

// ============================================================
// Module: Tablar - property setters
// ============================================================
QUnit.module("Tablar - property setters");

QUnit.test("columns property", (assert: Assert) => {
	const tablar = createTablar({ columns: 4 });
	assert.strictEqual(tablar.getColumns(), 4, "Initial columns");
	tablar.setProperty("columns", 8);
	assert.strictEqual(tablar.getColumns(), 8, "Updated columns");
	tablar.destroy();
});

QUnit.test("rows property", (assert: Assert) => {
	const tablar = createTablar({ rows: 3 });
	assert.strictEqual(tablar.getRows(), 3, "Initial rows");
	tablar.setProperty("rows", 6);
	assert.strictEqual(tablar.getRows(), 6, "Updated rows");
	tablar.destroy();
});

QUnit.test("cellWidth property", (assert: Assert) => {
	const tablar = createTablar({ cellWidth: "100px" });
	assert.strictEqual(tablar.getCellWidth(), "100px", "Initial cellWidth");
	tablar.setProperty("cellWidth", "200px");
	assert.strictEqual(tablar.getCellWidth(), "200px", "Updated cellWidth");
	tablar.destroy();
});

QUnit.test("cellHeight property", (assert: Assert) => {
	const tablar = createTablar({ cellHeight: "10rem" });
	assert.strictEqual(tablar.getCellHeight(), "10rem", "Initial cellHeight");
	tablar.setProperty("cellHeight", "3rem");
	assert.strictEqual(tablar.getCellHeight(), "3rem", "Updated cellHeight");
	tablar.destroy();
});

QUnit.test("gap property", (assert: Assert) => {
	const tablar = createTablar({ gap: "1rem" });
	assert.strictEqual(tablar.getGap(), "1rem", "Initial gap");
	tablar.setProperty("gap", "0px");
	assert.strictEqual(tablar.getGap(), "0px", "Updated gap");
	tablar.destroy();
});

QUnit.test("rotation property", (assert: Assert) => {
	const tablar = createTablar({ rotation: 90 });
	assert.strictEqual(tablar.getRotation(), 90, "Initial rotation");
	tablar.setProperty("rotation", 270);
	assert.strictEqual(tablar.getRotation(), 270, "Updated rotation");
	tablar.destroy();
});

QUnit.test("dragDropEnabled property", (assert: Assert) => {
	const tablar = createTablar({ dragDropEnabled: true });
	assert.strictEqual(tablar.getDragDropEnabled(), true, "Enabled");
	tablar.setProperty("dragDropEnabled", false);
	assert.strictEqual(tablar.getDragDropEnabled(), false, "Disabled");
	tablar.destroy();
});

QUnit.test("dropSwapEnabled property", (assert: Assert) => {
	const tablar = createTablar({ dropSwapEnabled: true });
	assert.strictEqual(tablar.getDropSwapEnabled(), true, "Enabled");
	tablar.setProperty("dropSwapEnabled", false);
	assert.strictEqual(tablar.getDropSwapEnabled(), false, "Disabled");
	tablar.destroy();
});

QUnit.test("dragDropAutoUpdate property", (assert: Assert) => {
	const tablar = createTablar({ dragDropAutoUpdate: false });
	assert.strictEqual(tablar.getDragDropAutoUpdate(), false, "Disabled");
	tablar.setProperty("dragDropAutoUpdate", true);
	assert.strictEqual(tablar.getDragDropAutoUpdate(), true, "Enabled");
	tablar.destroy();
});

QUnit.test("showSwapDestination property", (assert: Assert) => {
	const tablar = createTablar({ showSwapDestination: true });
	assert.strictEqual(tablar.getShowSwapDestination(), true, "Enabled via constructor");
	tablar.setProperty("showSwapDestination", false);
	assert.strictEqual(tablar.getShowSwapDestination(), false, "Disabled via setProperty");
	tablar.destroy();
});

// ============================================================
// Module: Tablar - items aggregation operations
// ============================================================
QUnit.module("Tablar - items aggregation operations");

QUnit.test("addItem adds items incrementally", (assert: Assert) => {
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

QUnit.test("removeItem removes specific item", (assert: Assert) => {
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

QUnit.test("destroyItems removes and destroys all items", (assert: Assert) => {
	const tablar = createTablar();
	tablar.addItem(createItem({ key: "a" }));
	tablar.addItem(createItem({ key: "b" }));
	tablar.addItem(createItem({ key: "c" }));
	assert.strictEqual(tablar.getItems().length, 3, "Three items before destroy");

	tablar.destroyItems();
	assert.strictEqual(tablar.getItems().length, 0, "No items after destroy");
	tablar.destroy();
});

QUnit.test("getItems returns empty array when no items", (assert: Assert) => {
	const tablar = createTablar();
	const items = tablar.getItems();
	assert.ok(Array.isArray(items), "Returns an array");
	assert.strictEqual(items.length, 0, "Empty array");
	tablar.destroy();
});

QUnit.test("constructor with items via settings", (assert: Assert) => {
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

QUnit.test("items preserve order", (assert: Assert) => {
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

QUnit.test("ariaLabelledBy association is declared", (assert: Assert) => {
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
	(assert: Assert) => {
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
	afterEach: () => {
		if (renderTablar && !renderTablar.isDestroyed()) renderTablar.destroy();
		renderTablar = undefined;
	},
};
QUnit.module("Tablar - regression: rendering and accessibility", renderHooks);

const render = async (control: Tablar) => {
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
};

QUnit.test("state appears in aria-label alongside title", async (assert: Assert) => {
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
	await render(renderTablar);
	const itemDom = renderTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.ok(itemDom, "Item rendered");
	const label = itemDom.getAttribute("aria-label") ?? "";
	assert.ok(label.includes("Slot A"), "aria-label contains title");
	assert.ok(label.includes("occupied"), "aria-label contains state");
});

QUnit.test("aria-label uses title-only when state is empty", async (assert: Assert) => {
	renderTablar = createTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "Only Title" })],
	});
	await render(renderTablar);
	const itemDom = renderTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.strictEqual(
		itemDom.getAttribute("aria-label"),
		"Only Title",
		"aria-label is just the title when state is empty",
	);
});

QUnit.test('aria-keyshortcuts="r" is rendered when dragDropEnabled', async (assert: Assert) => {
	renderTablar = createTablar({
		columns: 2,
		rows: 2,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	await render(renderTablar);
	const itemDom = renderTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.strictEqual(
		itemDom.getAttribute("aria-keyshortcuts"),
		"r",
		"aria-keyshortcuts is set when DnD enabled",
	);
});

QUnit.test("aria-keyshortcuts is absent when dragDropEnabled is false", async (assert: Assert) => {
	renderTablar = createTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	await render(renderTablar);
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
	afterEach: () => {
		if (listenerTablar && !listenerTablar.isDestroyed()) listenerTablar.destroy();
		listenerTablar = undefined;
	},
};
QUnit.module("Tablar - regression: event listener cleanup", listenerHooks);

QUnit.test(
	"abort controller exists after rendering and is reused across re-renders",
	async (assert: Assert) => {
		listenerTablar = createTablar({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		listenerTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const firstController = (
			listenerTablar as unknown as { _domListenerController: AbortController }
		)._domListenerController;
		assert.ok(firstController, "AbortController created after first render");
		assert.ok(typeof firstController.abort === "function", "Is an AbortController instance");

		// Force re-render by changing a property
		listenerTablar.setProperty("columns", 3);
		await nextUIUpdate();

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

QUnit.test("exit() aborts pending listeners", async (assert: Assert) => {
	listenerTablar = createTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	listenerTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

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

// ============================================================
// Module: Tablar - enum type validation
// ============================================================
QUnit.module("Tablar - enum type validation");

QUnit.test("Rotation: valid values accepted", (assert: Assert) => {
	const tablar = new Tablar();
	for (const value of [0, 90, 180, 270]) {
		tablar.setProperty("rotation", value);
		assert.strictEqual(tablar.getRotation(), value, `accepts ${value}`);
	}
	tablar.destroy();
});

QUnit.test("Rotation: invalid value throws", (assert: Assert) => {
	const tablar = new Tablar();
	assert.throws(
		() => {
			tablar.setProperty("rotation", 45);
		},
		/rotation/,
		"rejects invalid value with property name in error",
	);
	tablar.destroy();
});

QUnit.test("Rotation: null resets to default", (assert: Assert) => {
	const tablar = new Tablar();
	tablar.setProperty("rotation", 270);
	tablar.setProperty("rotation", null);
	assert.strictEqual(tablar.getRotation(), 0, "null resets to default");
	tablar.destroy();
});

// ============================================================
// Module: Tablar - regression: ItemNavigation delegate
// ============================================================
// Tablar delegates roving-tabindex management to a private
// TablarFocusDelegate subclass of sap/ui/core/delegate/ItemNavigation.
// The subclass keeps the inherited onfocusin tabindex handling and
// no-ops the delegate's navigation methods so Tablar's own spatial
// onsap* pseudo-event handlers stay authoritative. These tests lock in
// the wiring so the refactor cannot silently regress to the pre-fix
// manual tabindex code.
let itemNavTablar: InstanceType<typeof Tablar> | undefined;
const itemNavHooks = {
	afterEach: () => {
		if (itemNavTablar && !itemNavTablar.isDestroyed()) itemNavTablar.destroy();
		itemNavTablar = undefined;
	},
};
QUnit.module("Tablar - regression: ItemNavigation delegate", itemNavHooks);

QUnit.test("ItemNavigation delegate is created in init()", (assert: Assert) => {
	itemNavTablar = createTablar();
	const nav = itemNavTablar.getItemNavigation();
	assert.ok(nav, "ItemNavigation instance exists after init()");
	assert.strictEqual(
		typeof nav?.setItemDomRefs,
		"function",
		"Instance exposes ItemNavigation API (setItemDomRefs)",
	);
});

QUnit.test("ItemNavigation is registered as an event delegate", (assert: Assert) => {
	itemNavTablar = createTablar();
	const nav = itemNavTablar.getItemNavigation();
	// aDelegates is a UI5-private field on sap/ui/core/Element that holds
	// the addEventDelegate registrations. Inspecting it lets us assert the
	// delegate was actually wired without going through rendering.
	const delegates =
		(itemNavTablar as unknown as { aDelegates?: Array<{ oDelegate: unknown }> }).aDelegates ??
		[];
	const found = delegates.some((d) => d.oDelegate === nav);
	assert.ok(found, "Delegate appears in the control's aDelegates list");
});

QUnit.test(
	"onAfterRendering configures root DOM ref and item DOM refs on the delegate",
	async (assert: Assert) => {
		itemNavTablar = createTablar({
			columns: 3,
			rows: 2,
			items: [
				createItem({ key: "a", column: 1, row: 1, title: "A" }),
				createItem({ key: "b", column: 2, row: 1, title: "B" }),
				createItem({ key: "c", column: 3, row: 1, title: "C" }),
			],
		});
		itemNavTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const nav = itemNavTablar.getItemNavigation();
		assert.ok(nav, "Delegate exists after rendering");
		assert.strictEqual(
			nav?.getRootDomRef(),
			itemNavTablar.getDomRef(),
			"Root DOM ref is the control root",
		);
		const itemRefs = (nav?.getItemDomRefs() ?? []) as HTMLElement[];
		assert.strictEqual(
			itemRefs.length,
			3,
			"All three item DOM refs are registered on the delegate",
		);
		for (const ref of itemRefs) {
			assert.ok(ref.hasAttribute("data-tablar-key"), "Registered refs are the item cells");
		}
	},
);

QUnit.test(
	"destroy() tears down the ItemNavigation delegate",
	function (this: sinon.SinonSandbox, assert: Assert) {
		itemNavTablar = createTablar();
		const nav = itemNavTablar.getItemNavigation();
		assert.ok(nav, "Delegate exists before destroy");
		const destroySpy = this.spy(nav!, "destroy");

		itemNavTablar.destroy();

		assert.ok(destroySpy.calledOnce, "Delegate destroy() was called");
		assert.strictEqual(
			itemNavTablar.getItemNavigation(),
			undefined,
			"Delegate reference cleared after destroy",
		);
	},
);

QUnit.test(
	"delegate's navigation handlers are no-ops (Tablar's spatial handlers stay authoritative)",
	(assert: Assert) => {
		itemNavTablar = createTablar();
		const nav = itemNavTablar.getItemNavigation() as
			| {
					onsapnext?: (event?: unknown) => void;
					onsapprevious?: (event?: unknown) => void;
					onsaphome?: (event?: unknown) => void;
					onsapend?: (event?: unknown) => void;
					onsappageup?: (event?: unknown) => void;
					onsappagedown?: (event?: unknown) => void;
			  }
			| undefined;
		assert.ok(nav, "Delegate exists");
		// Each overridden method must exist on the delegate and must not
		// throw when called without an event payload. The subclass no-ops
		// the navigation handlers so Tablar's own onsap* pseudo-event
		// handlers are the only ones that react to arrow/Home/End/PageUp/
		// PageDown inputs.
		for (const fn of [
			nav?.onsapnext,
			nav?.onsapprevious,
			nav?.onsaphome,
			nav?.onsapend,
			nav?.onsappageup,
			nav?.onsappagedown,
		] as Array<((event?: unknown) => void) | undefined>) {
			assert.strictEqual(typeof fn, "function", "Navigation handler is present");
			let threw = false;
			try {
				fn?.();
			} catch {
				threw = true;
			}
			assert.strictEqual(threw, false, "Navigation handler executes without throwing");
		}
	},
);

// ============================================================
// Module: Tablar - regression: arrow navigation scans focused item footprint
// ============================================================
type ArrowEvent = { preventDefault(): void; target: null };

interface TablarNavInternals {
	_focusItem(index: number): void;
	_focusedItemIndex: number;
	onsapdown(event: ArrowEvent): void;
	onsapup(event: ArrowEvent): void;
	onsapleft(event: ArrowEvent): void;
	onsapright(event: ArrowEvent): void;
}
const navInternals = (t: InstanceType<typeof Tablar>): TablarNavInternals =>
	t as unknown as TablarNavInternals;

let navTablar: InstanceType<typeof Tablar> | undefined;
const navHooks = {
	afterEach: () => {
		if (navTablar && !navTablar.isDestroyed()) navTablar.destroy();
		navTablar = undefined;
	},
};
QUnit.module("Tablar - regression: arrow navigation scans focused item footprint", navHooks);

/**
 * Declarative description of the 4x3 demo layout used by every test in
 * this module.
 *
 * ```
 * +-------+-------+-------+-------+
 * |    Item 1     | Item2 | Item3 |
 * +-------+-------+       +-------+
 * |       | Item5 |       |       |
 * +-------+-------+-------+ Item7 |
 * |    Item 6     | Item4 |       |
 * +-------+-------+-------+-------+
 * ```
 */
const NAV_LAYOUT_ITEMS: ReadonlyArray<{
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
	title: string;
}> = [
	{ key: "item1", column: 1, row: 1, columnSpan: 2, rowSpan: 1, title: "Item 1" },
	{ key: "item2", column: 3, row: 1, columnSpan: 1, rowSpan: 2, title: "Item 2" },
	{ key: "item3", column: 4, row: 1, columnSpan: 1, rowSpan: 1, title: "Item 3" },
	{ key: "item5", column: 2, row: 2, columnSpan: 1, rowSpan: 1, title: "Item 5" },
	{ key: "item7", column: 4, row: 2, columnSpan: 1, rowSpan: 2, title: "Item 7" },
	{ key: "item6", column: 1, row: 3, columnSpan: 2, rowSpan: 1, title: "Item 6" },
	{ key: "item4", column: 3, row: 3, columnSpan: 1, rowSpan: 1, title: "Item 4" },
];

const renderNavLayout = async (): Promise<InstanceType<typeof Tablar>> => {
	const t = createTablar({
		columns: 4,
		rows: 3,
		items: NAV_LAYOUT_ITEMS.map((spec) => createItem(spec)),
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t;
};

const fakeArrowEvent = (): ArrowEvent => ({ preventDefault: () => {}, target: null });

const focusItemByKey = (t: InstanceType<typeof Tablar>, key: string): void => {
	const idx = t.getItems().findIndex((it) => it.getKey() === key);
	if (idx < 0) throw new Error(`No item with key "${key}"`);
	navInternals(t)._focusItem(idx);
};

const focusedKey = (t: InstanceType<typeof Tablar>): string =>
	t.getItems()[navInternals(t)._focusedItemIndex]?.getKey() ?? "";

QUnit.test(
	"Arrow Down from a wide item lands on an item below any cell of its footprint",
	async (assert: Assert) => {
		navTablar = await renderNavLayout();
		focusItemByKey(navTablar, "item1");
		navInternals(navTablar).onsapdown(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navTablar),
			"item5",
			"Arrow Down from wide Item 1 reaches Item 5 at (2, 2), not Item 6 below column 1",
		);
	},
);

QUnit.test(
	"Arrow Up from a wide item lands on an item above any cell of its footprint",
	async (assert: Assert) => {
		navTablar = await renderNavLayout();
		focusItemByKey(navTablar, "item6");
		navInternals(navTablar).onsapup(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navTablar),
			"item5",
			"Arrow Up from wide Item 6 reaches Item 5 at (2, 2) in the row above",
		);
	},
);

QUnit.test(
	"Arrow Right from a tall item lands on an item beside any cell of its footprint",
	async (assert: Assert) => {
		navTablar = await renderNavLayout();
		// Item 2 is tall (col 3, rows 1-2). Arrow Right should find
		// Item 3 at (4, 1), which is the first cell encountered when
		// scanning column 4 from row 1 downward across Item 2's footprint.
		focusItemByKey(navTablar, "item2");
		navInternals(navTablar).onsapright(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navTablar),
			"item3",
			"Arrow Right from tall Item 2 reaches Item 3 at (4, 1)",
		);
	},
);

QUnit.test(
	"Arrow Left from a tall item scans the rows of its footprint",
	async (assert: Assert) => {
		navTablar = await renderNavLayout();
		// Item 7 is tall (col 4, rows 2-3). Arrow Left should find Item 2
		// at (3, 1-2) — scanning column 3 from row 2 finds Item 2 (which
		// occupies (3, 2) as its bottom cell). Before the fix, the old
		// single-row scan starting at row 2 would also find Item 2, so
		// this case locks in that the fix did not regress tall items.
		focusItemByKey(navTablar, "item7");
		navInternals(navTablar).onsapleft(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navTablar),
			"item2",
			"Arrow Left from tall Item 7 reaches Item 2 at column 3",
		);
	},
);

QUnit.test(
	"Arrow Down at the bottom edge is a no-op (and does not loop forever)",
	async (assert: Assert) => {
		navTablar = await renderNavLayout();
		focusItemByKey(navTablar, "item6");
		const before = focusedKey(navTablar);
		navInternals(navTablar).onsapdown(fakeArrowEvent());
		const after = focusedKey(navTablar);

		assert.strictEqual(
			after,
			before,
			"Arrow Down from the bottom row keeps focus on Item 6 (loop is bounded and exits)",
		);
	},
);

// ============================================================
// Module: Tablar - regression: focus index hygiene
// ============================================================
QUnit.module("Tablar - regression: focus index hygiene", navHooks);

QUnit.test(
	"_focusedItemIndex resets to 0 when items aggregation empties",
	async (assert: Assert) => {
		navTablar = await renderNavLayout();
		focusItemByKey(navTablar, "item5");
		const before = navInternals(navTablar)._focusedItemIndex;
		assert.ok(before > 0, "Focused index moved past 0 by focusItem");

		navTablar.removeAllItems();
		await nextUIUpdate();

		assert.strictEqual(
			navInternals(navTablar)._focusedItemIndex,
			0,
			"Focused index reset to 0 after removeAllItems",
		);
	},
);

QUnit.test(
	"focusin records _focusedItemIndex against the render-time snapshot, not the live aggregation",
	async (assert: Assert) => {
		// The render-time `items` snapshot is the single source of truth for
		// focus indexing, because that is also the array `setItemDomRefs`
		// hands to ItemNavigation. If focusin re-derived the index from a
		// freshly-fetched `getItems()`, an aggregation mutation between
		// render and the next focusin (e.g. a binding refresh that defers
		// re-render) would produce indices that no longer match what
		// ItemNavigation believes its position is.
		navTablar = await renderNavLayout();
		const snapshot = navTablar.getItems().slice();
		const target = snapshot[2];
		const targetDom = target.getDomRef() as HTMLElement | null;
		assert.ok(targetDom, "Target item has a DOM ref");

		// Mutate aggregation order without re-rendering: live getItems() now
		// has the previously-last item at position 0, shifting every other
		// item by one. The DOM still reflects the snapshot.
		const last = snapshot[snapshot.length - 1];
		navTablar.removeItem(last);
		navTablar.insertItem(last, 0);

		const focusEvent = new FocusEvent("focusin", { bubbles: true });
		Object.defineProperty(focusEvent, "target", { value: targetDom });
		navTablar.getDomRef()?.dispatchEvent(focusEvent);

		assert.strictEqual(
			navInternals(navTablar)._focusedItemIndex,
			2,
			"Snapshot index (2), not live-aggregation index (3), is recorded",
		);
	},
);

// ============================================================
// Module: Tablar - regression: drag cancellation on dimension change
// ============================================================

interface TablarDragInternals {
	_keyboardDragState:
		| {
				draggedItem: InstanceType<typeof TablarItem>;
				indicatorCol: number;
				indicatorRow: number;
				indicatorState: "valid" | "swap" | "blocked";
				tentativeRotation: number;
		  }
		| undefined;
	_cancelKeyboardDrag(): void;
}

const dragInternals = (t: InstanceType<typeof Tablar>): TablarDragInternals =>
	t as unknown as TablarDragInternals;

let dragTablar: InstanceType<typeof Tablar> | undefined;
const dragHooks = {
	afterEach: () => {
		if (dragTablar && !dragTablar.isDestroyed()) dragTablar.destroy();
		dragTablar = undefined;
	},
};
QUnit.module("Tablar - regression: drag cancellation on dimension change", dragHooks);

const setupKeyboardDragState = async (): Promise<InstanceType<typeof Tablar>> => {
	const t = createTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 2, row: 1, title: "B" }),
		],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	// Simulate an active keyboard drag by poking the internal state directly.
	dragInternals(t)._keyboardDragState = {
		draggedItem: t.getItems()[0],
		indicatorCol: 1,
		indicatorRow: 1,
		indicatorState: "valid",
		tentativeRotation: 0,
	};
	return t;
};

QUnit.test("setColumns cancels active keyboard drag", async (assert: Assert) => {
	dragTablar = await setupKeyboardDragState();
	assert.ok(dragInternals(dragTablar)._keyboardDragState, "Keyboard drag active before change");

	dragTablar.setColumns(6);

	assert.strictEqual(
		dragInternals(dragTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setColumns",
	);
	assert.strictEqual(dragTablar.getColumns(), 6, "Property updated");
});

QUnit.test("setRows cancels active keyboard drag", async (assert: Assert) => {
	dragTablar = await setupKeyboardDragState();
	assert.ok(dragInternals(dragTablar)._keyboardDragState, "Keyboard drag active before change");

	dragTablar.setRows(5);

	assert.strictEqual(
		dragInternals(dragTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setRows",
	);
	assert.strictEqual(dragTablar.getRows(), 5, "Property updated");
});

QUnit.test("setRotation cancels active keyboard drag", async (assert: Assert) => {
	dragTablar = await setupKeyboardDragState();
	assert.ok(dragInternals(dragTablar)._keyboardDragState, "Keyboard drag active before change");

	dragTablar.setRotation(90);

	assert.strictEqual(
		dragInternals(dragTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setRotation",
	);
	assert.strictEqual(dragTablar.getRotation(), 90, "Property updated");
});

QUnit.test("setColumns is a no-op when no drag is active", async (assert: Assert) => {
	dragTablar = createTablar({ columns: 4, rows: 3, dragDropEnabled: true });
	dragTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	dragTablar.setColumns(6);

	assert.strictEqual(dragTablar.getColumns(), 6, "Property updated normally");
	assert.strictEqual(
		dragInternals(dragTablar)._keyboardDragState,
		undefined,
		"No drag state to cancel",
	);
});

QUnit.test("setting same value does not cancel keyboard drag", async (assert: Assert) => {
	dragTablar = await setupKeyboardDragState();
	assert.ok(dragInternals(dragTablar)._keyboardDragState, "Keyboard drag active");

	dragTablar.setColumns(4);

	assert.ok(
		dragInternals(dragTablar)._keyboardDragState,
		"Keyboard drag still active after setting same columns value",
	);
	assert.strictEqual(dragTablar.getColumns(), 4, "Property unchanged");
});

QUnit.test(
	"setProperty alone does not cancel keyboard drag (proves setter is the mechanism)",
	async (assert: Assert) => {
		dragTablar = await setupKeyboardDragState();
		assert.ok(dragInternals(dragTablar)._keyboardDragState, "Keyboard drag active");

		// Bypass the custom setter — call setProperty directly.
		dragTablar.setProperty("columns", 6);

		assert.ok(
			dragInternals(dragTablar)._keyboardDragState,
			"Keyboard drag survives setProperty (no custom setter cancellation)",
		);
		assert.strictEqual(dragTablar.getColumns(), 6, "Property still updated");
	},
);

// ============================================================
// Module: Tablar - placementMode
// ============================================================

// Internals cast retained only for `_findSwapPosition`. The swap algorithm is
// pure logic worth testing in isolation; routing it through a full simulated
// keyboard drag (Space -> arrows -> Enter) per test would couple coverage to
// rendering and add ~40 lines of setup per case for no behavior gain.
interface TablarSwapInternals {
	_findSwapPosition(
		draggedId: string,
		draggedColSpan: number,
		draggedRowSpan: number,
		targetCol: number,
		targetRow: number,
		occItem: TablarItem,
		sourceCol: number,
		sourceRow: number,
		items: TablarItem[],
	): { column: number; row: number } | null;
}
const swapInternals = (t: InstanceType<typeof Tablar>): TablarSwapInternals =>
	t as unknown as TablarSwapInternals;

// Behavior-driven rotation trigger: focus the item DOM (sets _focusedItemIndex
// via the focusin listener), then dispatch a real keydown that bubbles through
// UI5's event delegation to onkeydown on the Tablar. No internals access.
async function pressRotate(item: TablarItem): Promise<void> {
	const dom = item.getDomRef() as HTMLElement | null;
	if (!dom) throw new Error("Item not rendered; call placeAt + nextUIUpdate first");
	dom.focus();
	await nextUIUpdate();
	dom.dispatchEvent(new KeyboardEvent("keydown", { key: "r", bubbles: true, cancelable: true }));
	await nextUIUpdate();
}

let pmTablar: InstanceType<typeof Tablar> | undefined;
QUnit.module("Tablar - placementMode", {
	afterEach: () => {
		if (pmTablar && !pmTablar.isDestroyed()) pmTablar.destroy();
		pmTablar = undefined;
	},
});

QUnit.test("default placementMode is NearestFit", (assert: Assert) => {
	pmTablar = createTablar();
	assert.strictEqual(pmTablar.getPlacementMode(), "NearestFit", "Default is NearestFit");
});

QUnit.test("placementMode setter stores value", (assert: Assert) => {
	pmTablar = createTablar();
	pmTablar.setPlacementMode("Strict");
	assert.strictEqual(pmTablar.getPlacementMode(), "Strict", "Set to Strict");
});

QUnit.test(
	"Strict: rotation blocked when rotated footprint doesn't fit",
	async (assert: Assert) => {
		// 2x1 item at (1,2) in a 2x2 grid. Rotating to 1x2 spans col 1 rows 2-3, OOB.
		pmTablar = createTablar({
			columns: 2,
			rows: 2,
			placementMode: "Strict",
			items: [createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 1 })],
		});
		pmTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmTablar.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(item.getRotation(), 0, "Rotation blocked in Strict when OOB");
		assert.strictEqual(item.getColumn(), 1, "Column unchanged");
		assert.strictEqual(item.getRow(), 2, "Row unchanged");
	},
);

QUnit.test(
	"NearestFit: rotation repositions item when footprint doesn't fit at current",
	async (assert: Assert) => {
		// 1x2 at (3,1) in a 3x2 grid. Rotating to 2x1 at (3,1) spans cols 3-4 row 1, OOB.
		// NearestFit shifts to (2,1) distance 1, within cap 2.
		pmTablar = createTablar({
			columns: 3,
			rows: 2,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 2 })],
		});
		pmTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmTablar.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(item.getRotation(), 90, "Rotation applied");
		assert.ok(
			item.getColumn() !== 3 || item.getRow() !== 1,
			"Item repositioned (not at original)",
		);
		const dist = Math.abs(item.getColumn() - 3) + Math.abs(item.getRow() - 1);
		assert.ok(dist <= 2, "Shift within cap 2");
	},
);

QUnit.test("NearestFit: rotation blocked when no free slot within cap", async (assert: Assert) => {
	// 1x3 at (3,1) in 3x3 grid. Rotating to 3x1 needs 3 contiguous cols at some row.
	// All other rows filled with 2x1 + would still need col 3 vacant -> no slot.
	pmTablar = createTablar({
		columns: 3,
		rows: 3,
		placementMode: "NearestFit",
		items: [
			createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 3 }),
			createItem({ key: "f1", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			createItem({ key: "f2", column: 1, row: 2, columnSpan: 2, rowSpan: 1 }),
			createItem({ key: "f3", column: 1, row: 3, columnSpan: 2, rowSpan: 1 }),
		],
	});
	pmTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const item = pmTablar.getItems()[0];
	await pressRotate(item);

	assert.strictEqual(item.getRotation(), 0, "Rotation blocked - no free slot");
	assert.strictEqual(item.getColumn(), 3, "Column unchanged");
	assert.strictEqual(item.getRow(), 1, "Row unchanged");
});

QUnit.test("rotateRequested event: newColumn/newRow present always", async (assert: Assert) => {
	pmTablar = createTablar({
		columns: 2,
		rows: 2,
		placementMode: "Strict",
		items: [createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 })],
	});
	pmTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload:
		| { item: TablarItem; newColumn: number; newRow: number; newRotation: number }
		| undefined;
	pmTablar.attachRotateRequested((e) => {
		payload = e.getParameters() as typeof payload;
	});

	const item = pmTablar.getItems()[0];
	await pressRotate(item);

	assert.ok(payload, "Event fired");
	assert.strictEqual(payload!.newColumn, 1, "newColumn = current (no shift)");
	assert.strictEqual(payload!.newRow, 1, "newRow = current (no shift)");
});

QUnit.test(
	"rotateRequested event: newColumn/newRow reflect shift in NearestFit",
	async (assert: Assert) => {
		pmTablar = createTablar({
			columns: 3,
			rows: 2,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 2 })],
		});
		pmTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: { newColumn: number; newRow: number } | undefined;
		pmTablar.attachRotateRequested((e) => {
			payload = e.getParameters() as typeof payload;
		});

		const item = pmTablar.getItems()[0];
		await pressRotate(item);

		assert.ok(payload, "Event fired");
		assert.ok(
			payload!.newColumn !== 3 || payload!.newRow !== 1,
			"Shifted position reported in event",
		);
	},
);

QUnit.test("Strict swap: returns source when displaced fits there", (assert: Assert) => {
	// Dragged a at (1,1), displaced b at (2,1). Drop target (2,1).
	// Strict: displaced must fit at source (1,1), which is empty after dragged moves. Fits.
	pmTablar = createTablar({
		columns: 4,
		rows: 2,
		placementMode: "Strict",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
		],
	});
	const items = pmTablar.getItems();
	const result = swapInternals(pmTablar)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		1,
		items[1],
		1,
		1,
		items,
	);
	assert.deepEqual(result, { column: 1, row: 1 }, "Strict returns source position");
});

QUnit.test("Strict swap: returns null when source occupied", (assert: Assert) => {
	// Dragged a at (1,1) 1x1. Displaced b at (2,1) 2x1 (spans cols 2-3). Drop target (2,1).
	// Source of dragged is (1,1); displaced b is 2x1 and at (1,1) would span cols 1-2
	// but dragged-at-target occupies col 2. Strict blocks.
	pmTablar = createTablar({
		columns: 4,
		rows: 2,
		placementMode: "Strict",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
		],
	});
	const items = pmTablar.getItems();
	const result = swapInternals(pmTablar)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		1,
		items[1],
		1,
		1,
		items,
	);
	assert.strictEqual(result, null, "Strict returns null when source conflicts with dragged");
});

QUnit.test(
	"Strict swap: shifts occupant anchor so footprint contains source (1x1→top of 1x2)",
	(assert: Assert) => {
		// Tall 1x2 occupant spans (col 3, rows 1-2). Small 1x1 dragged at (col 3, row 3).
		// User targets (3, 1) — dragged fits there. Literal anchor-swap would place the
		// tall at (3, 3) which overflows row 4; shifted anchor (3, 2) fits and its
		// footprint (3, 2-3) still contains the source cell (3, 3).
		pmTablar = createTablar({
			columns: 3,
			rows: 3,
			placementMode: "Strict",
			items: [
				createItem({ key: "tall", column: 3, row: 1, columnSpan: 1, rowSpan: 2 }),
				createItem({ key: "small", column: 3, row: 3, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmTablar.getItems();
		const result = swapInternals(pmTablar)._findSwapPosition(
			items[1].getId(),
			1,
			1,
			3,
			1,
			items[0],
			3,
			3,
			items,
		);
		assert.deepEqual(result, { column: 3, row: 2 }, "occupant shifts up to contain source");
	},
);

QUnit.test(
	"Strict swap: shifts occupant anchor horizontally (1x1→left of 2x1)",
	(assert: Assert) => {
		// Wide 2x1 occupant spans (cols 2-3, row 1), 4-col grid. Small 1x1 at (col 4, row 1).
		// Target (2, 1) — literal anchor-swap puts wide at (4, 1) which overflows col 5;
		// shifted anchor (3, 1) fits and the footprint (3-4, 1) still contains source col 4.
		pmTablar = createTablar({
			columns: 4,
			rows: 1,
			placementMode: "Strict",
			items: [
				createItem({ key: "wide", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "small", column: 4, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmTablar.getItems();
		const result = swapInternals(pmTablar)._findSwapPosition(
			items[1].getId(),
			1,
			1,
			2,
			1,
			items[0],
			4,
			1,
			items,
		);
		assert.deepEqual(result, { column: 3, row: 1 }, "occupant shifts right to contain source");
	},
);

QUnit.test(
	"Strict swap: literal anchor preferred when it fits (regression for same-span)",
	(assert: Assert) => {
		// Two 1x1 items — anchor-search must still prefer the literal (source) anchor
		// over any equivalent shifted alternative.
		pmTablar = createTablar({
			columns: 3,
			rows: 1,
			placementMode: "Strict",
			items: [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmTablar.getItems();
		const result = swapInternals(pmTablar)._findSwapPosition(
			items[0].getId(),
			1,
			1,
			2,
			1,
			items[1],
			1,
			1,
			items,
		);
		assert.deepEqual(result, { column: 1, row: 1 }, "literal anchor-swap used");
	},
);

QUnit.test(
	"NearestFit swap (regression): finds alternative when source blocked",
	(assert: Assert) => {
		// Use same layout as above. NearestFit should find an alternative position for the displaced.
		pmTablar = createTablar({
			columns: 4,
			rows: 2,
			placementMode: "NearestFit",
			items: [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
			],
		});
		const items = pmTablar.getItems();
		const result = swapInternals(pmTablar)._findSwapPosition(
			items[0].getId(),
			1,
			1,
			2,
			1,
			items[1],
			1,
			1,
			items,
		);
		assert.ok(result, "NearestFit found a position");
	},
);

QUnit.test("NearestFit swap integration: displaced prefers axis-aligned slot", (assert: Assert) => {
	// 3x3 grid:
	//   col 1 row 1: dragged (1x1)
	//   col 2 row 2: displaced (1x1)
	// Drag from (1,1) to (2,2) — mixed direction. Source vacancy is (1,1).
	// Vertical-dominant tie goes to vertical: tier 0 candidates share col 1
	// and are toward-source (rows 1 or anything with dr <= 0 from source (1,1)).
	// (1,1) is the source itself — free after dragged moves, so displaced
	// lands there. Verifies the source-vacancy-first intuition end-to-end.
	pmTablar = createTablar({
		columns: 3,
		rows: 3,
		placementMode: "NearestFit",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }),
		],
	});
	const items = pmTablar.getItems();
	const result = swapInternals(pmTablar)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		2,
		items[1],
		1,
		1,
		items,
	);
	assert.deepEqual(result, { column: 1, row: 1 }, "Displaced lands at the vacated source slot");
});

QUnit.test(
	"NearestFit rotation: cap scales with item footprint (piece-relative)",
	async (assert: Assert) => {
		// 5x5 grid, 1x3 item at col 5 rows 1-3. Rotating to 3x1 at (5,1) spans
		// cols 5-7 row 1, OOB. Nearest 3x1 slot: (3,1) distance 2.
		// Cap for 3x1: max(2, ceil(max(3,1)/2)=2) = 2. Allowed.
		pmTablar = createTablar({
			columns: 5,
			rows: 5,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 5, row: 1, columnSpan: 1, rowSpan: 3 })],
		});
		pmTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmTablar.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(item.getRotation(), 90, "Rotation applied within cap");
		assert.strictEqual(item.getColumn(), 3, "Shifted to nearest valid column");
		assert.strictEqual(item.getRow(), 1, "Row unchanged");
	},
);

QUnit.test(
	"NearestFit rotation: small item on large grid does not teleport",
	async (assert: Assert) => {
		// 20x20 grid, 1x4 item at (20,1) rows 1-4. Rotate to 4x1 at (20,1) cols
		// 20-23 -> OOB. Cap for 4x1 = max(2, ceil(4/2)=2) = 2. Nearest 4x1 slot
		// from (20,1) is (17,1), distance 3. 3 > 2 -> blocked. The piece-relative
		// cap prevents the item from teleporting across a sparse large grid.
		pmTablar = createTablar({
			columns: 20,
			rows: 20,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 20, row: 1, columnSpan: 1, rowSpan: 4 })],
		});
		pmTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmTablar.getItems()[0];
		await pressRotate(item);

		assert.strictEqual(
			item.getRotation(),
			0,
			"Rotation blocked - cap is piece-relative, not grid-relative",
		);
		assert.strictEqual(item.getColumn(), 20, "Column unchanged - no teleport");
	},
);

QUnit.test("NearestFit rotation: very large item gets adequate leeway", async (assert: Assert) => {
	// 25x25 grid, 1x20 item at (16,1) rows 1-20. Rotate to 20x1 at (16,1) cols
	// 16-35 -> OOB. Cap for 20x1 = max(2, ceil(20/2)=10) = 10. Nearest 20x1 slot
	// (cols 1..6, row 1..25) from (16,1) is (6,1), distance 10. Equals cap ->
	// accepted. Validates that the formula scales up for genuinely large items
	// rather than capping them at the small-item floor.
	pmTablar = createTablar({
		columns: 25,
		rows: 25,
		placementMode: "NearestFit",
		items: [createItem({ key: "a", column: 16, row: 1, columnSpan: 1, rowSpan: 20 })],
	});
	pmTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const item = pmTablar.getItems()[0];
	await pressRotate(item);

	assert.strictEqual(item.getRotation(), 90, "Rotation applied at cap boundary");
	assert.strictEqual(item.getColumn(), 6, "Shifted to nearest valid column");
	assert.strictEqual(item.getRow(), 1, "Row unchanged");
});

// ============================================================
// Module: Tablar - drag lifecycle events (dragStart / dragEnd)
// ============================================================

interface KeyboardDragInternals {
	_keyboardDragState: object | undefined;
}
const dragStateOf = (t: InstanceType<typeof Tablar>): object | undefined =>
	(t as unknown as KeyboardDragInternals)._keyboardDragState;

async function pressKey(item: TablarItem, key: string): Promise<void> {
	const dom = item.getDomRef() as HTMLElement | null;
	if (!dom) throw new Error("Item not rendered; call placeAt + nextUIUpdate first");
	dom.focus();
	await nextUIUpdate();
	dom.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
	await nextUIUpdate();
}

let dragLifecycleTablar: InstanceType<typeof Tablar> | undefined;
QUnit.module("Tablar - drag lifecycle events", {
	afterEach: () => {
		if (dragLifecycleTablar && !dragLifecycleTablar.isDestroyed())
			dragLifecycleTablar.destroy();
		dragLifecycleTablar = undefined;
	},
});

QUnit.test("dragStart fires on keyboard pickup with source coords", async (assert: Assert) => {
	dragLifecycleTablar = createTablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 2 })],
	});
	dragLifecycleTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload: { item: TablarItem; sourceColumn: number; sourceRow: number } | undefined;
	dragLifecycleTablar.attachDragStart((e) => {
		payload = e.getParameters() as typeof payload;
	});

	const item = dragLifecycleTablar.getItems()[0];
	await pressKey(item, " ");

	assert.ok(payload, "dragStart fired");
	assert.strictEqual(payload!.item, item, "Payload references the picked item");
	assert.strictEqual(payload!.sourceColumn, 2, "Source column reported");
	assert.strictEqual(payload!.sourceRow, 2, "Source row reported");
	assert.ok(dragStateOf(dragLifecycleTablar), "Keyboard drag state established");
});

QUnit.test("dragStart preventDefault blocks keyboard pickup", async (assert: Assert) => {
	dragLifecycleTablar = createTablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 2 })],
	});
	dragLifecycleTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	dragLifecycleTablar.attachDragStart((e) => e.preventDefault());

	const item = dragLifecycleTablar.getItems()[0];
	await pressKey(item, " ");

	assert.notOk(dragStateOf(dragLifecycleTablar), "Pickup blocked - no keyboard drag state");
});

QUnit.test("dragEnd fires on Escape cancel", async (assert: Assert) => {
	dragLifecycleTablar = createTablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1 })],
	});
	dragLifecycleTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let endPayload: { item: TablarItem } | undefined;
	dragLifecycleTablar.attachDragEnd((e) => {
		endPayload = e.getParameters() as typeof endPayload;
	});

	const item = dragLifecycleTablar.getItems()[0];
	await pressKey(item, " "); // pickup
	assert.ok(dragStateOf(dragLifecycleTablar), "Drag state set");
	await pressKey(item, "Escape"); // cancel

	assert.ok(endPayload, "dragEnd fired on cancel");
	assert.strictEqual(endPayload!.item, item, "dragEnd carries the cancelled item");
	assert.notOk(dragStateOf(dragLifecycleTablar), "Drag state cleared");
});

QUnit.test(
	"dragStart and dragEnd payloads include browserEvent only for mouse path",
	async (assert: Assert) => {
		// Keyboard pickup -> browserEvent should be undefined.
		dragLifecycleTablar = createTablar({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1 })],
		});
		dragLifecycleTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let startPayload: { browserEvent: unknown } | undefined;
		let endPayload: { browserEvent: unknown } | undefined;
		dragLifecycleTablar.attachDragStart((e) => {
			startPayload = e.getParameters() as typeof startPayload;
		});
		dragLifecycleTablar.attachDragEnd((e) => {
			endPayload = e.getParameters() as typeof endPayload;
		});

		const item = dragLifecycleTablar.getItems()[0];
		await pressKey(item, " ");
		await pressKey(item, "Escape");

		assert.strictEqual(
			startPayload!.browserEvent,
			undefined,
			"Keyboard dragStart has no browserEvent",
		);
		assert.strictEqual(
			endPayload!.browserEvent,
			undefined,
			"Keyboard dragEnd has no browserEvent",
		);
	},
);

// ============================================================
// Module: Tablar - swap displacement animation
// ============================================================

interface ControlBehaviorStatic {
	getAnimationMode(): string;
}

let animTablar: InstanceType<typeof Tablar> | undefined;
let originalGetAnimationMode: (() => string) | undefined;
QUnit.module("Tablar - swap displacement animation", {
	afterEach: async () => {
		if (animTablar && !animTablar.isDestroyed()) animTablar.destroy();
		animTablar = undefined;
		if (originalGetAnimationMode !== undefined) {
			const cb = (await new Promise<unknown>((resolve) => {
				sap.ui.require(["sap/ui/core/ControlBehavior"], resolve);
			})) as ControlBehaviorStatic;
			cb.getAnimationMode = originalGetAnimationMode;
			originalGetAnimationMode = undefined;
		}
	},
});

// Stub ControlBehavior.getAnimationMode for the duration of one test. Honest
// unit-test approach: target the API the SUT actually consumes rather than
// the deprecated Configuration setter.
async function stubAnimationMode(mode: string): Promise<void> {
	const cb = (await new Promise<unknown>((resolve) => {
		sap.ui.require(["sap/ui/core/ControlBehavior"], resolve);
	})) as ControlBehaviorStatic;
	if (originalGetAnimationMode === undefined) {
		originalGetAnimationMode = cb.getAnimationMode;
	}
	cb.getAnimationMode = () => mode;
}

async function performKeyboardSwap(
	draggedItem: TablarItem,
	steps: ReadonlyArray<string>,
): Promise<void> {
	await pressKey(draggedItem, " ");
	for (const step of steps) {
		await pressKey(draggedItem, step);
	}
	await pressKey(draggedItem, " ");
}

function getSwapAnimations(dom: HTMLElement): Animation[] {
	return dom.getAnimations().filter((a) => a.id === SWAP_ANIMATION_ID);
}

QUnit.test("swap creates a Web Animations FLIP on the displaced item", async (assert: Assert) => {
	animTablar = createTablar({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1 }),
			createItem({ key: "b", column: 2, row: 1 }),
		],
	});
	animTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a, b] = animTablar.getItems();
	await performKeyboardSwap(a, ["ArrowRight"]);

	const bDom = b.getDomRef() as HTMLElement;
	const swapAnims = getSwapAnimations(bDom);
	assert.strictEqual(swapAnims.length, 1, "Exactly one swap animation on the displaced item");
	assert.strictEqual(swapAnims[0].playState, "running", "Animation is running");
});

QUnit.test(
	"swap animation fires under Strict placementMode too (mode-agnostic)",
	async (assert: Assert) => {
		// Animation lives in _updateItemPositions and fires whenever a swap
		// commits, regardless of how _findSwapPosition computed the
		// destination. Strict and NearestFit both lead through the same
		// commit path; the animation must fire in both.
		animTablar = createTablar({
			columns: 4,
			rows: 2,
			placementMode: "Strict",
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		animTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = animTablar.getItems();
		// Under Strict, b (1x1) must fit at a's source (1,1); it does.
		await performKeyboardSwap(a, ["ArrowRight"]);

		const bDom = b.getDomRef() as HTMLElement;
		assert.strictEqual(
			getSwapAnimations(bDom).length,
			1,
			"Strict-mode swap also triggers FLIP on the displaced item",
		);
		assert.strictEqual(b.getColumn(), 1, "b moved to a's source under Strict");
	},
);

QUnit.test(
	"animation skipped when ControlBehavior.getAnimationMode() is 'none'",
	async (assert: Assert) => {
		await stubAnimationMode("none");
		animTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		animTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = animTablar.getItems();
		await performKeyboardSwap(a, ["ArrowRight"]);

		const bDom = b.getDomRef() as HTMLElement;
		assert.strictEqual(
			getSwapAnimations(bDom).length,
			0,
			"No swap animation when animation mode is 'none'",
		);
	},
);

QUnit.test("animation skipped when no displacement happens (move-only)", async (assert: Assert) => {
	animTablar = createTablar({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1 })],
	});
	animTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a] = animTablar.getItems();
	// Move to empty cell (3,1): no displacement, no animation candidate.
	await performKeyboardSwap(a, ["ArrowRight", "ArrowRight"]);

	const aDom = a.getDomRef() as HTMLElement;
	assert.strictEqual(getSwapAnimations(aDom).length, 0, "No swap animation on move-only");
	assert.strictEqual(a.getColumn(), 3, "Item moved to target column");
});

QUnit.test(
	"back-to-back swaps each displaced item gets its own animation",
	async (assert: Assert) => {
		// Each swap displaces a different item; each gets its own WAAPI
		// animation tagged with SWAP_ANIMATION_ID. Verifies animations are
		// per-element (via dom.getAnimations()), not globally tracked.
		// (Cancellation when the SAME item is displaced repeatedly is
		// covered by the WAAPI cancel() call in _runPendingFlip; testing
		// that case in QUnit is contrived because at swap 1 t=0 the FLIP
		// inverse keeps the item visually at its old position, so a same-
		// item swap 2 in the same microtask sees zero delta and correctly
		// no-ops. Real users get frame time between drags.)
		animTablar = createTablar({
			columns: 5,
			rows: 1,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
				createItem({ key: "c", column: 3, row: 1 }),
			],
		});
		animTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b, c] = animTablar.getItems();
		// Swap 1: a → col 2 displaces b → col 1.
		await performKeyboardSwap(a, ["ArrowRight"]);
		// Swap 2: a (now col 2) → col 3 displaces c → col 2 (b's old, now free).
		await performKeyboardSwap(a, ["ArrowRight"]);

		const bDom = b.getDomRef() as HTMLElement;
		const cDom = c.getDomRef() as HTMLElement;
		const bAnims = getSwapAnimations(bDom);
		const cAnims = getSwapAnimations(cDom);
		assert.strictEqual(bAnims.length, 1, "b carries swap 1's animation, untouched by swap 2");
		assert.strictEqual(cAnims.length, 1, "c gets its own animation from swap 2");
		assert.notStrictEqual(bAnims[0], cAnims[0], "b's and c's animations are independent");
	},
);

QUnit.test("destroy mid-animation does not throw", async (assert: Assert) => {
	animTablar = createTablar({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1 }),
			createItem({ key: "b", column: 2, row: 1 }),
		],
	});
	animTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a] = animTablar.getItems();
	await performKeyboardSwap(a, ["ArrowRight"]);

	// Destroy the Tablar mid-animation. Should clear _pendingFlip and cancel
	// any in-flight swap animations on items. Detached DOM nodes get GC'd;
	// no throw.
	let threw = false;
	try {
		animTablar!.destroy();
	} catch {
		threw = true;
	}
	assert.notOk(threw, "Destroy mid-animation does not throw");
	animTablar = undefined; // afterEach already destroys, prevent double
});

// ============================================================
// Module: Tablar - mouse drag pixel-to-cell mapping (regression)
// ============================================================
//
// Regression suite for the bug where calculatePosition assumed uniform tracks
// (containerWidth / cols), producing wrong target cells whenever cellWidth was
// fixed-size (e.g. "8rem"), "auto", or any non-1fr value where the grid did
// not exactly fill its container. Mouse drag would map cursor to the wrong
// column; keyboard drag was unaffected because it operates on logical grid
// coordinates without any pixel math.
//
// These tests render a real Tablar at various sizings and verify the
// pixel-to-cell chain (_readGridTracks + calculatePosition) lands on the
// right cell when handed a known cursor offset within a known item.

interface MouseMappingInternals {
	_readGridTracks(domRef: Element): {
		columnTracks: number[];
		rowTracks: number[];
		columnGap: number;
		rowGap: number;
	};
}
const mouseMappingInternals = (t: InstanceType<typeof Tablar>): MouseMappingInternals =>
	t as unknown as MouseMappingInternals;

function calcCellAtClientPoint(
	t: InstanceType<typeof Tablar>,
	clientX: number,
	clientY: number,
): { column: number; row: number } {
	const dom = t.getDomRef() as HTMLElement;
	const rect = dom.getBoundingClientRect();
	const tracks = mouseMappingInternals(t)._readGridTracks(dom);
	// Mirror the chain in _onDragStart / _onDragOver / _onDrop.
	return TablarGridHelper.calculatePosition(
		t.getRotation(),
		tracks.columnTracks,
		tracks.rowTracks,
		tracks.columnGap,
		tracks.rowGap,
		clientX - rect.left,
		clientY - rect.top,
		t.getRows(),
		t.getColumns(),
	);
}

let mouseMapTablar: InstanceType<typeof Tablar> | undefined;
QUnit.module("Tablar - mouse drag pixel-to-cell mapping (regression)", {
	afterEach: () => {
		if (mouseMapTablar && !mouseMapTablar.isDestroyed()) mouseMapTablar.destroy();
		mouseMapTablar = undefined;
	},
});

QUnit.test(
	"fixed cellWidth in wide container: cursor over col 4 reports col 4",
	async (assert: Assert) => {
		// The exact demo scenario: 4 cols of 8rem in a wide playground area.
		// Old uniform math would split the container width by 4 and place a
		// cursor over col 4's actual pixel range into col 2 or 3.
		mouseMapTablar = createTablar({
			columns: 4,
			rows: 2,
			cellWidth: "8rem",
			cellHeight: "8rem",
			gap: "0.25rem",
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 4, row: 1 }),
			],
		});
		mouseMapTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const b = mouseMapTablar.getItems().find((i) => i.getKey() === "b") as TablarItem;
		const bRect = (b.getDomRef() as HTMLElement).getBoundingClientRect();
		const cell = calcCellAtClientPoint(mouseMapTablar, bRect.left + 10, bRect.top + 10);
		assert.deepEqual(cell, { column: 4, row: 1 }, "Cursor inside b maps to col 4 row 1");
	},
);

QUnit.test(
	"default cellWidth (1fr): cursor mapping correct across all columns",
	async (assert: Assert) => {
		mouseMapTablar = createTablar({
			columns: 4,
			rows: 2,
			cellWidth: "1fr",
			cellHeight: "5rem",
			items: [
				createItem({ key: "c1", column: 1, row: 1 }),
				createItem({ key: "c2", column: 2, row: 1 }),
				createItem({ key: "c3", column: 3, row: 1 }),
				createItem({ key: "c4", column: 4, row: 1 }),
			],
		});
		mouseMapTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapTablar.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapTablar,
				r.left + r.width / 2,
				r.top + r.height / 2,
			);
			assert.deepEqual(
				cell,
				{ column: item.getColumn(), row: item.getRow() },
				`1fr ${item.getKey()}: cursor center maps to its own cell`,
			);
		}
	},
);

QUnit.test(
	"larger grid (6x4) with fixed cellWidth: every cell maps to itself",
	async (assert: Assert) => {
		mouseMapTablar = createTablar({
			columns: 6,
			rows: 4,
			cellWidth: "6rem",
			cellHeight: "4rem",
			gap: "0.5rem",
			items: [
				createItem({ key: "tl", column: 1, row: 1 }),
				createItem({ key: "tr", column: 6, row: 1 }),
				createItem({ key: "br", column: 6, row: 4 }),
				createItem({ key: "bl", column: 1, row: 4 }),
				createItem({ key: "mid", column: 3, row: 2 }),
			],
		});
		mouseMapTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapTablar.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapTablar,
				r.left + r.width / 2,
				r.top + r.height / 2,
			);
			assert.deepEqual(
				cell,
				{ column: item.getColumn(), row: item.getRow() },
				`6x4 fixed-cell: ${item.getKey()} center maps to its own cell`,
			);
		}
	},
);

QUnit.test(
	"large gap is honored: cursor mapping accounts for inter-track gap",
	async (assert: Assert) => {
		// Big gap exposes any gap-ignoring math: cells' actual pixel positions
		// are offset by gap*N, but uniform math would treat positions as if
		// gap were zero.
		mouseMapTablar = createTablar({
			columns: 3,
			rows: 1,
			cellWidth: "10rem",
			cellHeight: "5rem",
			gap: "2rem",
			items: [
				createItem({ key: "left", column: 1, row: 1 }),
				createItem({ key: "mid", column: 2, row: 1 }),
				createItem({ key: "right", column: 3, row: 1 }),
			],
		});
		mouseMapTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapTablar.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapTablar,
				r.left + r.width / 2,
				r.top + r.height / 2,
			);
			assert.deepEqual(
				cell,
				{ column: item.getColumn(), row: item.getRow() },
				`Big gap: ${item.getKey()} center maps to its own cell`,
			);
		}
	},
);

// ============================================================
// Module: Tablar - swapMode (single vs multi)
// ============================================================
let swapModeTablar: InstanceType<typeof Tablar> | undefined;
QUnit.module("Tablar - swapMode", {
	afterEach: () => {
		if (swapModeTablar && !swapModeTablar.isDestroyed()) swapModeTablar.destroy();
		swapModeTablar = undefined;
	},
});

QUnit.test("default swapMode is Single", (assert: Assert) => {
	swapModeTablar = createTablar();
	assert.strictEqual(swapModeTablar.getSwapMode(), "Single", "Default swapMode = Single");
});

QUnit.test(
	"swapMode=Single: N=1 collision still produces a single-item swap",
	async (assert: Assert) => {
		swapModeTablar = createTablar({
			columns: 4,
			rows: 1,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = swapModeTablar.getItems();
		await performKeyboardSwap(a, ["ArrowRight"]);

		assert.strictEqual(a.getColumn(), 2, "a moved to b's old cell");
		assert.strictEqual(b.getColumn(), 1, "b displaced to a's source");
	},
);

QUnit.test(
	"swapMode=Single: N=2 collision is blocked (drop does not commit)",
	async (assert: Assert) => {
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Single",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 4, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeTablar.getItems();
		// Move dragged 2x1 onto cols 3..4 where a and b both live.
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not move (blocked)");
		assert.strictEqual(a.getColumn(), 3, "a stayed");
		assert.strictEqual(b.getColumn(), 4, "b stayed");
	},
);

QUnit.test(
	"swapMode=Multi + NearestFit: two items relocate on a multi-item swap",
	async (assert: Assert) => {
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 4, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 3, "Dragged landed at col 3");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");
		const newCells = new Set([
			`${a.getColumn()},${a.getRow()}`,
			`${b.getColumn()},${b.getRow()}`,
		]);
		assert.deepEqual(
			Array.from(newCells).sort(),
			["1,1", "2,1"],
			"Displaced items relocated into the vacated source area",
		);
	},
);

QUnit.test(
	"swapMode=Multi + Strict: blocked when displaced items cannot tile into source",
	async (assert: Assert) => {
		swapModeTablar = createTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 4, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 2 }),
				createItem({ key: "b", column: 3, row: 2, columnSpan: 2, rowSpan: 2 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeTablar.getItems();
		// Move dragged 4x1 down into row 2 — would need to displace a and b into
		// source (4x1 at row 1), but a and b are 2x2 so they can't fit one row tall.
		await performKeyboardSwap(d, ["ArrowDown"]);

		assert.strictEqual(d.getRow(), 1, "Dragged stayed (blocked in Strict)");
		assert.strictEqual(a.getRow(), 2, "a stayed");
		assert.strictEqual(b.getRow(), 2, "b stayed");
	},
);

QUnit.test(
	"dropRequested payload includes displacedPlacements for swap",
	async (assert: Assert) => {
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1 }),
				createItem({ key: "b", column: 4, row: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: Tablar$DropRequestedEventParameters | undefined;
		swapModeTablar.attachDropRequested((evt: Tablar$DropRequestedEvent) => {
			payload = evt.getParameters();
		});

		const [d] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.ok(payload, "dropRequested fired");
		assert.strictEqual(payload!.action, "swap", "Action is swap");
		const placements = payload!.displacedPlacements as DisplacementPlacement[];
		assert.strictEqual(placements.length, 2, "Two placements reported");
		const keys = placements.map((p) => p.item.getKey()).sort();
		assert.deepEqual(keys, ["a", "b"], "Placements reference both displaced items by key");
		for (const p of placements) {
			assert.ok(p.column >= 1 && p.column <= 2, `${p.item.getKey()} column in source area`);
			assert.strictEqual(p.row, 1, `${p.item.getKey()} row in source area`);
		}
	},
);

QUnit.test(
	"swapMode=Multi + NearestFit: rotation onto two occupants commits as a swap",
	async (assert: Assert) => {
		// Scenario: 3x1 dragged at (1,1). Pickup, then R rotates the tentative
		// footprint to 1x3 at (1,1) spanning col 1 rows 1-3. Cells (1,2) and
		// (1,3) are occupied by two 1x1 items -> N=2 collision. Under
		// swapMode=Multi + NearestFit, the rotated drop must commit with both
		// occupants displaced into the vacated source area (cols 2-3 row 1).
		swapModeTablar = createTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 1, row: 3, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeTablar.getItems();
		// Pickup, rotate (R cycles 0 -> 90), drop.
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged column unchanged");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");

		// NearestFit greedy picks minimum-movement placements: each 1x1
		// occupant shifts one column right of its origin rather than packing
		// into the vacated source row. Pinned to catch unintended algorithm
		// drift; the non-overlap assertion below remains the durable
		// invariant if the algorithm's tiebreak ever changes.
		const displacedCells = [
			`${a.getColumn()},${a.getRow()}`,
			`${b.getColumn()},${b.getRow()}`,
		].sort();
		assert.deepEqual(
			displacedCells,
			["2,2", "2,3"],
			"Occupants displaced one column right of origin (NearestFit minimum-movement)",
		);

		// Sanity: no displaced cell falls inside d's new 1x3 footprint at
		// col 1 rows 1-3, and a and b don't share a cell.
		const draggedCells = new Set(["1,1", "1,2", "1,3"]);
		for (const cell of displacedCells) {
			assert.notOk(
				draggedCells.has(cell),
				`Displaced cell ${cell} does not overlap dragged footprint`,
			);
		}
		assert.notStrictEqual(
			displacedCells[0],
			displacedCells[1],
			"Displaced occupants do not share a cell",
		);
	},
);

QUnit.test(
	"swapMode=Multi + Strict: rotation swaps when occupants tile into the source area",
	async (assert: Assert) => {
		// 3x1 dragged at (1,1), rotates to 1x3 covering col 1 rows 1-3.
		// Two 1x1 occupants at (1,2) and (1,3) -> N=2. Strict tiles them
		// into the vacated source rect (cols 2-3 row 1) — exact fit, swap commits.
		swapModeTablar = createTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2 }),
				createItem({ key: "b", column: 1, row: 3 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged column unchanged");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");
		const cells = [`${a.getColumn()},${a.getRow()}`, `${b.getColumn()},${b.getRow()}`].sort();
		assert.deepEqual(
			cells,
			["2,1", "3,1"],
			"Strict tiles both occupants exactly into the vacated source area",
		);
	},
);

QUnit.test(
	"swapMode=Multi + Strict: rotation blocked when occupants cannot tile into the source area",
	async (assert: Assert) => {
		// 3x1 dragged at (1,1), rotates to 1x3. Occupants are two 2x1 items
		// (combined footprint 4 cells) that cannot fit into the vacated 2-cell
		// source area (cols 2-3 row 1). Strict refuses; nothing moves.
		swapModeTablar = createTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "b", column: 1, row: 3, columnSpan: 2, rowSpan: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not commit (column)");
		assert.strictEqual(d.getRow(), 1, "Dragged did not commit (row)");
		assert.strictEqual(`${a.getColumn()},${a.getRow()}`, "1,2", "a unchanged");
		assert.strictEqual(`${b.getColumn()},${b.getRow()}`, "1,3", "b unchanged");
	},
);

QUnit.test(
	"swapMode=Single: rotation onto a single occupant still swaps (regression guard)",
	async (assert: Assert) => {
		// 2x1 dragged at (1,1) rotates to 1x2 covering col 1 rows 1-2.
		// One 1x1 occupant at (1,2) -> N=1 single-swap (pre-existing behavior).
		swapModeTablar = createTablar({
			columns: 3,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Single",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2, columnSpan: 1, rowSpan: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.notStrictEqual(
			`${a.getColumn()},${a.getRow()}`,
			"1,2",
			"Single-swap displaced the occupant from its origin",
		);
	},
);

QUnit.test(
	"swapMode=Single + Strict: rotation refuses to displace more than one occupant",
	async (assert: Assert) => {
		// Same 3x1-rotated-to-1x3 footprint as the primary test, but Single+Strict.
		// Single mode refuses any rotation that would displace >1 occupant; Strict
		// has no shift fallback, so the drop is blocked outright and nothing moves.
		swapModeTablar = createTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Single",
			placementMode: "Strict",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 }),
				createItem({ key: "a", column: 1, row: 2 }),
				createItem({ key: "b", column: 1, row: 3 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not commit (column)");
		assert.strictEqual(d.getRow(), 1, "Dragged did not commit (row)");
		assert.strictEqual(`${a.getColumn()},${a.getRow()}`, "1,2", "a unchanged");
		assert.strictEqual(`${b.getColumn()},${b.getRow()}`, "1,3", "b unchanged");
	},
);

QUnit.test(
	"rotation: an out-of-bounds footprint refuses the rotation entirely (no commit, spans unchanged)",
	async (assert: Assert) => {
		// 1x3 dragged in a 2-column / 3-row grid. Rotation to 3x1 needs 3 cols
		// — exceeds physical bounds. Method early-returns: no tentativeRotation
		// advance, no indicator update, dragged's persisted state is unchanged.
		swapModeTablar = createTablar({
			columns: 2,
			rows: 3,
			dragDropEnabled: true,
			items: [createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 3 })],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "OOB rotation did not commit (column)");
		assert.strictEqual(d.getRow(), 1, "OOB rotation did not commit (row)");
		assert.strictEqual(d.getColumnSpan(), 1, "Spans unchanged (column)");
		assert.strictEqual(d.getRowSpan(), 3, "Spans unchanged (row)");
	},
);

QUnit.test(
	"dropRequested preventDefault blocks multi-item swap from committing",
	async (assert: Assert) => {
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [
				createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "a", column: 3, row: 1 }),
				createItem({ key: "b", column: 4, row: 1 }),
			],
		});
		swapModeTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		swapModeTablar.attachDropRequested((evt: Tablar$DropRequestedEvent) => {
			evt.preventDefault();
		});

		const [d, a, b] = swapModeTablar.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not move");
		assert.strictEqual(a.getColumn(), 3, "a did not move");
		assert.strictEqual(b.getColumn(), 4, "b did not move");
	},
);

QUnit.test(
	"regression: out-of-bounds drop target with empty occupyingItems stays blocked (not silent swap with 0 displacements)",
	(assert: Assert) => {
		// Reproducer for a bug where mouse-drag could produce targetCol=0 after
		// grab-offset arithmetic. checkCollision short-circuits out-of-bounds to
		// occupyingItems=[], and findMultiItemDisplacement returns [] for empty
		// input — the Multi branch previously treated that as a successful swap,
		// committing the dragged item to the invalid target coordinate.
		const d = createItem({ key: "d", column: 2, row: 1, columnSpan: 2, rowSpan: 1 });
		const a = createItem({ key: "a", column: 1, row: 1 });
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [d, a],
		});

		interface ResolveDropActionInternals {
			_resolveDropAction(
				draggedItem: TablarItem,
				targetCol: number,
				targetRow: number,
				draggedSpans: { columnSpan: number; rowSpan: number },
			): {
				action: "move" | "swap" | "blocked";
				occupyingItems: TablarItem[];
				displacedPlacements: DisplacementPlacement[];
			};
		}
		const internals = swapModeTablar as unknown as ResolveDropActionInternals;
		const resolved = internals._resolveDropAction(d, 0, 1, { columnSpan: 2, rowSpan: 1 });

		assert.strictEqual(resolved.action, "blocked", "Out-of-bounds target is blocked");
		assert.deepEqual(resolved.occupyingItems, [], "No occupying items (out of bounds)");
		assert.deepEqual(resolved.displacedPlacements, [], "No placements");
	},
);

QUnit.test(
	"dropFilter that rejects a multi-swap demotes action to blocked and clears displacedPlacements",
	(assert: Assert) => {
		// Targets the _resolveDropAction branch that zeroes displacedPlacements
		// after the filter demotes a candidate swap to blocked. Direct internals
		// cast keeps the test tight against the logic branch rather than routing
		// through keyboard-drop (which short-circuits on indicator=blocked).
		const d = createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
		const a = createItem({ key: "a", column: 3, row: 1 });
		const b = createItem({ key: "b", column: 4, row: 1 });
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			dropFilter: () => false,
			items: [d, a, b],
		});

		interface ResolveDropActionInternals {
			_resolveDropAction(
				draggedItem: TablarItem,
				targetCol: number,
				targetRow: number,
				draggedSpans: { columnSpan: number; rowSpan: number },
			): {
				action: "move" | "swap" | "blocked";
				occupyingItems: TablarItem[];
				displacedPlacements: DisplacementPlacement[];
			};
		}
		const internals = swapModeTablar as unknown as ResolveDropActionInternals;
		const resolved = internals._resolveDropAction(d, 3, 1, { columnSpan: 2, rowSpan: 1 });

		assert.strictEqual(resolved.action, "blocked", "Filter demoted swap → blocked");
		assert.deepEqual(
			resolved.displacedPlacements,
			[],
			"displacedPlacements cleared when action is not swap",
		);
		assert.deepEqual(
			resolved.occupyingItems.map((it) => it.getKey()).sort(),
			["a", "b"],
			"occupyingItems still reports the items that would have been displaced",
		);
	},
);

QUnit.test(
	"dropFilter is invoked with (draggedItem, column, row, occupyingItems, displacedPlacements)",
	(assert: Assert) => {
		const d = createItem({ key: "d", column: 1, row: 1 });
		const calls: {
			item: TablarItem;
			column: number;
			row: number;
			occupyingItems: TablarItem[];
			displacedPlacements: DisplacementPlacement[];
		}[] = [];
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: false,
			dropFilter: (
				item: TablarItem,
				column: number,
				row: number,
				occupyingItems: TablarItem[],
				displacedPlacements: DisplacementPlacement[],
			) => {
				calls.push({ item, column, row, occupyingItems, displacedPlacements });
				return true;
			},
			items: [d],
		});

		interface ResolveDropActionInternals {
			_resolveDropAction(
				draggedItem: TablarItem,
				targetCol: number,
				targetRow: number,
				draggedSpans: { columnSpan: number; rowSpan: number },
			): {
				action: "move" | "swap" | "blocked";
				occupyingItems: TablarItem[];
				displacedPlacements: DisplacementPlacement[];
			};
		}
		const internals = swapModeTablar as unknown as ResolveDropActionInternals;
		internals._resolveDropAction(d, 3, 2, { columnSpan: 1, rowSpan: 1 });

		assert.strictEqual(calls.length, 1, "dropFilter invoked once");
		assert.strictEqual(calls[0].item, d, "First arg is the dragged TablarItem");
		assert.strictEqual(calls[0].column, 3, "Second arg is the target column");
		assert.strictEqual(calls[0].row, 2, "Third arg is the target row");
		assert.deepEqual(
			calls[0].occupyingItems,
			[],
			"Fourth arg is the occupyingItems list (empty for a plain move)",
		);
		assert.deepEqual(
			calls[0].displacedPlacements,
			[],
			"Fifth arg is the displacedPlacements list (empty for a plain move)",
		);
	},
);

QUnit.test(
	"dropFilter receives populated occupyingItems and displacedPlacements on a swap",
	(assert: Assert) => {
		const d = createItem({ key: "d", column: 1, row: 1 });
		const occ = createItem({ key: "occ", column: 3, row: 1 });
		const calls: {
			occupyingItems: TablarItem[];
			displacedPlacements: DisplacementPlacement[];
		}[] = [];
		swapModeTablar = createTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Single",
			dropFilter: (
				_item: TablarItem,
				_column: number,
				_row: number,
				occupyingItems: TablarItem[],
				displacedPlacements: DisplacementPlacement[],
			) => {
				calls.push({ occupyingItems, displacedPlacements });
				return true;
			},
			items: [d, occ],
		});

		interface ResolveDropActionInternals {
			_resolveDropAction(
				draggedItem: TablarItem,
				targetCol: number,
				targetRow: number,
				draggedSpans: { columnSpan: number; rowSpan: number },
			): {
				action: "move" | "swap" | "blocked";
				occupyingItems: TablarItem[];
				displacedPlacements: DisplacementPlacement[];
			};
		}
		const internals = swapModeTablar as unknown as ResolveDropActionInternals;
		internals._resolveDropAction(d, 3, 1, { columnSpan: 1, rowSpan: 1 });

		assert.strictEqual(calls.length, 1, "dropFilter invoked once");
		assert.deepEqual(
			calls[0].occupyingItems.map((it) => it.getKey()),
			["occ"],
			"occupyingItems exposed to filter on swap",
		);
		assert.strictEqual(
			calls[0].displacedPlacements.length,
			1,
			"displacedPlacements exposed to filter on swap",
		);
		assert.strictEqual(
			calls[0].displacedPlacements[0].item,
			occ,
			"Placement references the displaced item",
		);
	},
);

QUnit.module("Tablar - findNearestFreePosition");

QUnit.test("returns the anchor cell itself when it is free", (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const tablar = createTablar({ columns: 4, rows: 3, items: [a] });
	const spot = tablar.findNearestFreePosition(3, 2, 1, 1);
	assert.deepEqual(spot, { column: 3, row: 2 }, "Free anchor returned unchanged");
});

QUnit.test("returns the nearest free cell when the anchor is occupied", (assert: Assert) => {
	const a = createItem({ key: "a", column: 2, row: 2 });
	const tablar = createTablar({ columns: 4, rows: 3, items: [a] });
	const spot = tablar.findNearestFreePosition(2, 2, 1, 1);
	assert.ok(spot !== null, "A nearby free spot exists");
	assert.notDeepEqual(spot, { column: 2, row: 2 }, "Did not return the occupied anchor");
});

QUnit.test("excludeId lets the item's own footprint be ignored", (assert: Assert) => {
	const a = createItem({ key: "a", column: 2, row: 2 });
	const tablar = createTablar({ columns: 2, rows: 2, items: [a] });
	// Grid is 2x2 and "a" occupies one cell; without excludeId, the anchor at
	// (2,2) is blocked by `a` itself. With excludeId, the anchor is free.
	const withoutExclude = tablar.findNearestFreePosition(2, 2, 1, 1);
	const withExclude = tablar.findNearestFreePosition(2, 2, 1, 1, a.getId());
	assert.notDeepEqual(withoutExclude, { column: 2, row: 2 }, "Anchor blocked without exclude");
	assert.deepEqual(
		withExclude,
		{ column: 2, row: 2 },
		"Anchor free once item is excluded from the scan",
	);
});

QUnit.test("returns null when no cell in the grid fits the rectangle", (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const tablar = createTablar({ columns: 2, rows: 2, items: [a] });
	const spot = tablar.findNearestFreePosition(1, 1, 2, 2);
	assert.strictEqual(spot, null, "No 2x2 fit on a 2x2 grid with an item present");
});
QUnit.module("Tablar design");

QUnit.test("design property emits the expected modifier class", async (assert: Assert) => {
	const t = createTablar({ design: "Blue" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	assert.ok(
		t.getDomRef()!.classList.contains("ui5MiscUtilTablar--design-blue"),
		"Blue variant class present",
	);
	t.setDesign("Red");
	await nextUIUpdate();
	assert.ok(
		t.getDomRef()!.classList.contains("ui5MiscUtilTablar--design-red"),
		"Red variant class present after setDesign",
	);
	assert.notOk(
		t.getDomRef()!.classList.contains("ui5MiscUtilTablar--design-blue"),
		"Blue variant class removed after switching to Red",
	);
	t.destroy();
});

QUnit.test("design=None sets border: 0 on the DOM element", async (assert: Assert) => {
	const t = createTablar({ design: "None" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const style = window.getComputedStyle(t.getDomRef()!);
	assert.strictEqual(style.borderTopWidth, "0px", "border-top-width is 0 for None");
	assert.strictEqual(style.borderRightWidth, "0px", "border-right-width is 0 for None");
	assert.strictEqual(style.borderBottomWidth, "0px", "border-bottom-width is 0 for None");
	assert.strictEqual(style.borderLeftWidth, "0px", "border-left-width is 0 for None");
	t.destroy();
});

QUnit.module("Tablar - corner shape");

QUnit.test("default cornerShape is Rounded - no --sharp class on shell", async (assert: Assert) => {
	const t = createTablar({
		columns: 2,
		rows: 1,
		items: [createItem({ key: "A", column: 1, row: 1 })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const dom = t.getDomRef() as HTMLElement;
	assert.notOk(
		dom.classList.contains("ui5MiscUtilTablar--sharp"),
		"shell has no --sharp class by default",
	);
	const cell = dom.querySelector('[data-tablar-key="A"]') as HTMLElement;
	assert.notOk(
		cell.classList.contains("ui5MiscUtilTablarCell--sharp"),
		"cell has no --sharp class by default",
	);
	t.destroy();
});

QUnit.test(
	"cornerShape=Sharp adds --sharp class to shell and every cell",
	async (assert: Assert) => {
		const t = createTablar({
			cornerShape: "Sharp",
			columns: 2,
			rows: 1,
			items: [
				createItem({ key: "A", column: 1, row: 1 }),
				createItem({ key: "B", column: 2, row: 1 }),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dom = t.getDomRef() as HTMLElement;
		assert.ok(dom.classList.contains("ui5MiscUtilTablar--sharp"), "shell carries --sharp");
		const cells = dom.querySelectorAll("[data-tablar-key]");
		assert.strictEqual(cells.length, 2);
		cells.forEach((c) =>
			assert.ok(
				c.classList.contains("ui5MiscUtilTablarCell--sharp"),
				`cell ${c.getAttribute("data-tablar-key")} has --sharp`,
			),
		);
		t.destroy();
	},
);

function makeCheckPlacementTablar() {
	return createTablar({
		columns: 4,
		rows: 3,
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			createItem({ key: "b", column: 3, row: 2, columnSpan: 1, rowSpan: 2 }),
		],
	});
}

QUnit.module("Tablar - checkPlacement");

QUnit.test("fits in empty cell", (assert: Assert) => {
	const tablar = makeCheckPlacementTablar();
	const result = tablar.checkPlacement(1, 3, 1, 1);
	assert.ok(result.fits, "empty cell fits");
	assert.deepEqual(result.collidingItems, [], "no colliding items");
	tablar.destroy();
});

QUnit.test("reports colliding item", (assert: Assert) => {
	const tablar = makeCheckPlacementTablar();
	const result = tablar.checkPlacement(1, 1, 1, 1);
	assert.notOk(result.fits, "collision detected");
	assert.strictEqual(result.collidingItems.length, 1, "one colliding item");
	assert.strictEqual(result.collidingItems[0].getKey(), "a", "correct item reported");
	tablar.destroy();
});

QUnit.test("reports multiple colliding items", (assert: Assert) => {
	const tablar = makeCheckPlacementTablar();
	const result = tablar.checkPlacement(1, 1, 4, 3);
	assert.notOk(result.fits, "spans collide");
	assert.strictEqual(result.collidingItems.length, 2, "both items reported");
	tablar.destroy();
});

QUnit.test("excludeId ignores self at target", (assert: Assert) => {
	const tablar = makeCheckPlacementTablar();
	const a = tablar.getItems()[0];
	const result = tablar.checkPlacement(1, 1, 2, 1, a.getId());
	assert.ok(result.fits, "item does not collide with its own position when excluded");
	tablar.destroy();
});

QUnit.test("out-of-bounds returns fits=false with empty list", (assert: Assert) => {
	const tablar = makeCheckPlacementTablar();
	const belowOne = tablar.checkPlacement(0, 1, 1, 1);
	assert.notOk(belowOne.fits, "column below 1 blocked");
	assert.deepEqual(belowOne.collidingItems, [], "no items listed for out-of-bounds");

	const exceedsCols = tablar.checkPlacement(4, 1, 2, 1);
	assert.notOk(exceedsCols.fits, "span exceeds columns blocked");
	assert.deepEqual(exceedsCols.collidingItems, [], "no items listed");

	const rowBelowOne = tablar.checkPlacement(1, 0, 1, 1);
	assert.notOk(rowBelowOne.fits, "row below 1 blocked");
	assert.deepEqual(rowBelowOne.collidingItems, [], "no items listed for row out-of-bounds");

	const exceedsRows = tablar.checkPlacement(1, 3, 1, 2);
	assert.notOk(exceedsRows.fits, "row+rowSpan exceeds grid height blocked");
	assert.deepEqual(exceedsRows.collidingItems, [], "no items listed for row overflow");
	tablar.destroy();
});

QUnit.test(
	"rotation-invariant: same logical coords return same result at all rotations",
	(assert: Assert) => {
		const tablar = makeCheckPlacementTablar();
		const baseline = tablar.checkPlacement(3, 2, 1, 1);
		for (const rot of [90, 180, 270] as const) {
			tablar.setRotation(rot);
			const result = tablar.checkPlacement(3, 2, 1, 1);
			assert.strictEqual(result.fits, baseline.fits, `fits stable at rotation ${rot}`);
			assert.strictEqual(
				result.collidingItems.length,
				baseline.collidingItems.length,
				`collidingItems count stable at rotation ${rot}`,
			);
		}
		tablar.destroy();
	},
);

QUnit.test("empty grid: any in-bounds rectangle fits", (assert: Assert) => {
	const tablar = createTablar({ columns: 4, rows: 3 });
	const r1 = tablar.checkPlacement(1, 1, 1, 1);
	assert.ok(r1.fits, "1x1 in empty grid fits");
	assert.deepEqual(r1.collidingItems, [], "no items to collide with");

	const r2 = tablar.checkPlacement(1, 1, 4, 3);
	assert.ok(r2.fits, "grid-filling span in empty grid fits");
	assert.deepEqual(r2.collidingItems, [], "still no collisions");

	tablar.destroy();
});

QUnit.test("does not mutate control state", (assert: Assert) => {
	const tablar = makeCheckPlacementTablar();
	const snapshot = () =>
		tablar.getItems().map((it) => ({
			key: it.getKey(),
			col: it.getColumn(),
			row: it.getRow(),
			cs: it.getColumnSpan(),
			rs: it.getRowSpan(),
		}));
	const before = snapshot();
	tablar.checkPlacement(1, 1, 1, 1);
	tablar.checkPlacement(3, 2, 1, 1, tablar.getItems()[1].getId());
	assert.deepEqual(snapshot(), before, "item positions and spans unchanged");
	tablar.destroy();
});

// ============================================================
// Module: TablarItem - locked property
// ============================================================
QUnit.module("TablarItem - locked property");

QUnit.test("defaults to false", (assert: Assert) => {
	const item = createItem();
	assert.strictEqual(item.getLocked(), false, "default is false");
	item.destroy();
});

QUnit.test("settable and readable", (assert: Assert) => {
	const item = createItem({ locked: true });
	assert.strictEqual(item.getLocked(), true, "settable via constructor");
	item.setLocked(false);
	assert.strictEqual(item.getLocked(), false, "settable via setter");
	item.destroy();
});

QUnit.test("renders --locked class when locked=true", async (assert: Assert) => {
	const item = createItem({ key: "x", column: 1, row: 1, locked: true });
	const tablar = createTablar({ columns: 2, rows: 2, items: [item] });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const dom = item.getDomRef() as HTMLElement | null;
	assert.ok(dom, "item is rendered");
	assert.ok(dom!.classList.contains("ui5MiscUtilTablarCell--locked"), "locked class present");

	item.setLocked(false);
	await nextUIUpdate();
	assert.notOk(
		item.getDomRef()!.classList.contains("ui5MiscUtilTablarCell--locked"),
		"class removed when unlocked",
	);

	tablar.destroy();
});

// ============================================================
QUnit.module("Tablar - locked keyboard drag");

QUnit.test("locked item: keyboard Space does not start a drag", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, locked: true });
	const tablar = createTablar({ columns: 3, rows: 3, items: [item], dragDropEnabled: true });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	await pressKey(item, " ");

	assert.strictEqual(dragStateOf(tablar), undefined, "keyboard drag never entered");

	tablar.destroy();
});

// ============================================================
// Module: Tablar - locked swap target
// ============================================================
QUnit.module("Tablar - locked swap target");

QUnit.test(
	"locked item: _findSwapPosition returns null when target is locked",
	(assert: Assert) => {
		const a = createItem({ key: "a", column: 1, row: 1 });
		const b = createItem({ key: "b", column: 2, row: 1, locked: true });
		const tablar = createTablar({ columns: 4, rows: 3, items: [a, b], swapMode: "Single" });

		const swapResult = swapInternals(tablar)._findSwapPosition(
			a.getId(),
			1,
			1,
			2,
			1,
			b,
			1,
			1,
			tablar.getItems(),
		);

		assert.strictEqual(swapResult, null, "_findSwapPosition returns null for locked target");

		// Inverse sanity: same call with b unlocked returns a valid position.
		b.setLocked(false);
		const swapResultUnlocked = swapInternals(tablar)._findSwapPosition(
			a.getId(),
			1,
			1,
			2,
			1,
			b,
			1,
			1,
			tablar.getItems(),
		);
		assert.notStrictEqual(
			swapResultUnlocked,
			null,
			"_findSwapPosition returns a position for unlocked target",
		);

		tablar.destroy();
	},
);

QUnit.test("swap onto locked item: _resolveDropAction returns blocked", (assert: Assert) => {
	// The Tablar keyboard-drop path short-circuits when indicatorState="blocked"
	// and does NOT fire the drop event in that case (it only announces via a11y).
	// The closest accessible entry point that verifies the locked-target gate is
	// _resolveDropAction, which both keyboard and mouse drop paths call to determine
	// whether a swap is legal before committing.
	const a = createItem({ key: "a", column: 1, row: 1 });
	const b = createItem({ key: "b", column: 2, row: 1, locked: true });
	const tablar = createTablar({
		columns: 4,
		rows: 3,
		items: [a, b],
		swapMode: "Single",
		dragDropEnabled: true,
		dropSwapEnabled: true,
	});

	interface ResolveDropInternals {
		_resolveDropAction(
			draggedItem: TablarItem,
			targetCol: number,
			targetRow: number,
			draggedSpans: { columnSpan: number; rowSpan: number },
		): {
			action: "move" | "swap" | "blocked";
			occupyingItems: TablarItem[];
			displacedPlacements: DisplacementPlacement[];
		};
	}
	const internals = tablar as unknown as ResolveDropInternals;
	const resolved = internals._resolveDropAction(a, 2, 1, { columnSpan: 1, rowSpan: 1 });

	assert.strictEqual(resolved.action, "blocked", "swap onto locked target resolves to blocked");

	tablar.destroy();
});

QUnit.module("Tablar - locked mouse drag");

QUnit.test(
	"locked item: _onDragStart calls preventDefault and skips fireDragStart",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1, locked: true });
		const tablar = createTablar({ columns: 3, rows: 3, items: [item], dragDropEnabled: true });
		tablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let dragStartFired = false;
		tablar.attachDragStart(() => {
			dragStartFired = true;
		});

		let prevented = false;
		const fakeEvent = {
			getParameter(name: string): unknown {
				if (name === "target") return item;
				if (name === "browserEvent")
					return { clientX: 0, clientY: 0 } as Pick<MouseEvent, "clientX" | "clientY">;
				if (name === "dragSession") return { setComplexData() {} };
				return undefined;
			},
			preventDefault() {
				prevented = true;
			},
		};

		type Internals = {
			_onDragStart(event: typeof fakeEvent): void;
		};
		(tablar as unknown as Internals)._onDragStart(fakeEvent);

		assert.ok(prevented, "preventDefault called");
		assert.notOk(dragStartFired, "Tablar.dragStart event did not fire");

		tablar.destroy();
	},
);

QUnit.test("setLocked(false) restores mouse drag", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, locked: true });
	const tablar = createTablar({ columns: 3, rows: 3, items: [item], dragDropEnabled: true });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	// Build the fake event in the same shape used by the existing
	// "locked item: _onDragStart calls preventDefault and skips fireDragStart" test.
	const buildFakeEvent = (targetItem: InstanceType<typeof TablarItem>) => {
		let prevented = false;
		const event = {
			getParameter(name: string): unknown {
				if (name === "target") return targetItem;
				if (name === "browserEvent")
					return { clientX: 0, clientY: 0 } as Pick<MouseEvent, "clientX" | "clientY">;
				if (name === "dragSession") return { setComplexData() {} };
				return undefined;
			},
			preventDefault() {
				prevented = true;
			},
			wasPrevented() {
				return prevented;
			},
		};
		return event;
	};

	type DragStartInternals = { _onDragStart(event: ReturnType<typeof buildFakeEvent>): void };
	const internals = tablar as unknown as DragStartInternals;

	// With locked=true: preventDefault must be called, dragStart must not fire.
	let dragStartFired = false;
	const lockedHandler = () => {
		dragStartFired = true;
	};
	tablar.attachDragStart(lockedHandler);
	const ev1 = buildFakeEvent(item);
	internals._onDragStart(ev1);
	assert.ok(ev1.wasPrevented(), "preventDefault called when locked");
	assert.notOk(dragStartFired, "dragStart did not fire when locked");
	tablar.detachDragStart(lockedHandler);

	// Unlock: with locked=false, preventDefault must NOT be called, dragStart fires.
	item.setLocked(false);
	let dragStartFiredAfterUnlock = false;
	tablar.attachDragStart(() => {
		dragStartFiredAfterUnlock = true;
	});
	const ev2 = buildFakeEvent(item);
	internals._onDragStart(ev2);
	assert.notOk(ev2.wasPrevented(), "preventDefault not called after unlock");
	assert.ok(dragStartFiredAfterUnlock, "dragStart fires after unlock");

	tablar.destroy();
});

// ============================================================
// Module: Tablar - locked cancels pending keyboard drag
// ============================================================

let lockedDragTablar: InstanceType<typeof Tablar> | undefined;
QUnit.module("Tablar - locked cancels pending keyboard drag", {
	afterEach: () => {
		if (lockedDragTablar && !lockedDragTablar.isDestroyed()) lockedDragTablar.destroy();
		lockedDragTablar = undefined;
	},
});

QUnit.test(
	"setLocked(true) on the keyboard-drag source cancels the drag",
	async (assert: Assert) => {
		lockedDragTablar = await setupKeyboardDragState();
		const draggedItem = dragInternals(lockedDragTablar)._keyboardDragState!.draggedItem;
		assert.ok(dragInternals(lockedDragTablar)._keyboardDragState, "drag active before");

		let dragEndFired = false;
		lockedDragTablar.attachDragEnd(() => {
			dragEndFired = true;
		});

		draggedItem.setLocked(true);
		await nextUIUpdate();

		assert.strictEqual(
			dragInternals(lockedDragTablar)._keyboardDragState,
			undefined,
			"drag cancelled",
		);
		assert.ok(dragEndFired, "dragEnd fired");
	},
);

QUnit.test(
	"setLocked(true) on a non-source item leaves drag state intact",
	async (assert: Assert) => {
		lockedDragTablar = await setupKeyboardDragState();
		assert.ok(dragInternals(lockedDragTablar)._keyboardDragState, "drag active before");

		// The second item (index 1) is not the drag source; locking it must not cancel the drag.
		const nonSource = lockedDragTablar.getItems()[1];
		nonSource.setLocked(true);
		await nextUIUpdate();

		assert.ok(
			dragInternals(lockedDragTablar)._keyboardDragState,
			"drag still active after locking non-source",
		);
	},
);

// ============================================================
// Module: Tablar - locked press regression
// ============================================================

QUnit.module("Tablar - locked press regression");

QUnit.test("press event still fires on a locked item", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, locked: true });
	const tablar = createTablar({ columns: 2, rows: 2, items: [item] });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let pressed = false;
	tablar.attachPress(() => {
		pressed = true;
	});

	// Simulate using ontap directly to check if press works at all
	const tablarInternal = tablar as unknown as {
		ontap(event: { originalEvent?: { clientX: number; clientY: number } }): void;
	};
	const tablarDom = tablar.getDomRef() as HTMLElement;
	const rect = tablarDom.getBoundingClientRect();

	tablarInternal.ontap({
		originalEvent: {
			clientX: rect.left + 10,
			clientY: rect.top + 10,
		},
	});

	assert.ok(pressed, "press fired on locked item");

	tablar.destroy();
});
