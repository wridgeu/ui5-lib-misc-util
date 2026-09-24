import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import XMLView from "sap/ui/core/mvc/XMLView";
import JSONModel from "sap/ui/model/json/JSONModel";
import Log from "sap/base/Log";
import Localization from "sap/base/i18n/Localization";
import Dialog from "sap/m/Dialog";
import Input from "sap/m/Input";
import Label from "sap/m/Label";
import Text from "sap/m/Text";
import ControlBehavior from "sap/ui/core/ControlBehavior";
import type RenderManager from "sap/ui/core/RenderManager";
import * as AdvancedTablarGridHelper from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarGridHelper";
import AdvancedTablar, {
	SWAP_ANIMATION_ID,
	type $AdvancedTablarSettings,
	type AdvancedTablarDragResult,
	type DisplacementPlacement,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import type {
	AdvancedTablar$DropRequestedEvent,
	AdvancedTablar$DropRequestedEventParameters,
	AdvancedTablar$ResizeEventParameters,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import AdvancedTablarItem, {
	type $AdvancedTablarItemSettings,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import type Rotation from "ui5/misc/util/gridvis/advancedtablar/Rotation";
import type Design from "ui5/misc/util/gridvis/Design";
import type DropAction from "ui5/misc/util/gridvis/DropAction";

function createAdvancedTablar(settings?: $AdvancedTablarSettings) {
	return new AdvancedTablar(settings);
}

function createItem(settings?: $AdvancedTablarItemSettings) {
	return new AdvancedTablarItem(settings);
}

// `_itemNavigation` holds the `NoNavigationItemDelegate` (an `ItemNavigation`
// subclass) created in `init`. Reached via the project's internals-cast
// pattern instead of a public test-only accessor.
type ItemNavigationInternals = {
	setItemDomRefs: unknown;
	getRootDomRef(): Element | null;
	getItemDomRefs(): Element[];
	destroy(): void;
};
const itemNavOf = (t: InstanceType<typeof AdvancedTablar>): ItemNavigationInternals | undefined =>
	(t as unknown as { _itemNavigation: ItemNavigationInternals | undefined })._itemNavigation;

// ============================================================
// Module: AdvancedTablar
// ============================================================
QUnit.module("AdvancedTablar");

QUnit.test("dropFilter property defaults to null", (assert: Assert) => {
	const advancedtablar = createAdvancedTablar();
	assert.strictEqual(advancedtablar.getDropFilter(), null, "Default is null");
	advancedtablar.destroy();
});

QUnit.test("dropFilter can be set to a function", (assert: Assert) => {
	const filter = (col: number, _row: number) => col !== 3;
	const advancedtablar = createAdvancedTablar();
	advancedtablar.setDropFilter(filter);
	assert.strictEqual(advancedtablar.getDropFilter(), filter, "Filter function stored");
	advancedtablar.destroy();
});

QUnit.test("dropFilter can be reset to null", (assert: Assert) => {
	const advancedtablar = createAdvancedTablar();
	advancedtablar.setDropFilter(() => true);
	advancedtablar.setDropFilter(null);
	assert.strictEqual(advancedtablar.getDropFilter(), null, "Filter cleared");
	advancedtablar.destroy();
});

QUnit.test("items expose grid coordinates via getters", (assert: Assert) => {
	const advancedtablar = createAdvancedTablar({ columns: 4, rows: 3 });
	advancedtablar.addItem(createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }));
	advancedtablar.addItem(createItem({ key: "b", column: 3, row: 2 }));

	const items = advancedtablar.getItems();
	assert.strictEqual(items.length, 2);
	assert.strictEqual(items[0].getColumn(), 1);
	assert.strictEqual(items[0].getColumnSpan(), 2);
	assert.strictEqual(items[1].getColumn(), 3);
	assert.strictEqual(items[1].getRow(), 2);
	advancedtablar.destroy();
});

// ============================================================
// Module: AdvancedTablar - all property defaults
// ============================================================
QUnit.module("AdvancedTablar - all property defaults");

QUnit.test("all defaults are correct", (assert: Assert) => {
	const advancedtablar = createAdvancedTablar();
	assert.strictEqual(advancedtablar.getColumns(), 1, "Default columns = 1");
	assert.strictEqual(advancedtablar.getRows(), 1, "Default rows = 1");
	assert.strictEqual(advancedtablar.getCellWidth(), "1fr", "Default cellWidth = 1fr");
	assert.strictEqual(advancedtablar.getCellHeight(), "5rem", "Default cellHeight = 5rem");
	assert.strictEqual(advancedtablar.getGap(), "0.25rem", "Default gap = 0.25rem");
	assert.strictEqual(advancedtablar.getRotation(), 0, "Default rotation = 0");
	assert.strictEqual(
		advancedtablar.getDragDropEnabled(),
		false,
		"Default dragDropEnabled = false",
	);
	assert.strictEqual(
		advancedtablar.getDropSwapEnabled(),
		false,
		"Default dropSwapEnabled = false",
	);
	assert.strictEqual(
		advancedtablar.getDragDropAutoUpdate(),
		true,
		"Default dragDropAutoUpdate = true",
	);
	assert.strictEqual(advancedtablar.getResizeEnabled(), false, "resizeEnabled defaults to false");
	assert.strictEqual(
		advancedtablar.getShowSwapDestination(),
		false,
		"Default showSwapDestination = false",
	);
	advancedtablar.destroy();
});

// ============================================================
// Module: AdvancedTablar - items aggregation operations
// ============================================================
QUnit.module("AdvancedTablar - items aggregation operations");

QUnit.test("getItems returns empty array when no items", (assert: Assert) => {
	const advancedtablar = createAdvancedTablar();
	const items = advancedtablar.getItems();
	assert.ok(Array.isArray(items), "Returns an array");
	assert.strictEqual(items.length, 0, "Empty array");
	advancedtablar.destroy();
});

QUnit.test("items preserve order", (assert: Assert) => {
	const advancedtablar = createAdvancedTablar();
	const keys = ["z", "a", "m", "b"];
	keys.forEach((k) => advancedtablar.addItem(createItem({ key: k })));
	const resultKeys = advancedtablar.getItems().map((i) => i.getKey());
	assert.deepEqual(resultKeys, keys, "Items maintain insertion order");
	advancedtablar.destroy();
});

// ============================================================
// Module: AdvancedTablar - regression: metadata associations
// ============================================================
QUnit.module("AdvancedTablar - regression: metadata associations");

QUnit.test("ariaLabelledBy association is declared", (assert: Assert) => {
	const metadata = AdvancedTablar.getMetadata();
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
		const advancedtablar = createAdvancedTablar({ ariaLabelledBy: ["labelId1"] });
		assert.deepEqual(
			advancedtablar.getAriaLabelledBy(),
			["labelId1"],
			"Constructor sets association",
		);
		advancedtablar.addAriaLabelledBy("labelId2");
		assert.deepEqual(
			advancedtablar.getAriaLabelledBy(),
			["labelId1", "labelId2"],
			"addAriaLabelledBy appends",
		);
		advancedtablar.removeAriaLabelledBy("labelId1");
		assert.deepEqual(
			advancedtablar.getAriaLabelledBy(),
			["labelId2"],
			"removeAriaLabelledBy removes",
		);
		advancedtablar.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - regression: rendering and accessibility
// ============================================================
let renderAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
const renderHooks = {
	afterEach: () => {
		if (renderAdvancedTablar && !renderAdvancedTablar.isDestroyed())
			renderAdvancedTablar.destroy();
		renderAdvancedTablar = undefined;
	},
};
QUnit.module("AdvancedTablar - regression: rendering and accessibility", renderHooks);

const render = async (control: AdvancedTablar) => {
	control.placeAt("qunit-fixture");
	await nextUIUpdate();
};

QUnit.test(
	"state is announced via a visually-hidden span inside the cell body",
	async (assert: Assert) => {
		// role=listitem cells derive their accessible name from content, not
		// from aria-label (NVDA / JAWS ignore aria-label on listitem). The
		// visible title span covers the title; state is emitted as a
		// visually-hidden span appended after the title so AT reads
		// "title, state".
		renderAdvancedTablar = createAdvancedTablar({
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
		await render(renderAdvancedTablar);
		const itemDom = renderAdvancedTablar.getItems()[0].getDomRef() as HTMLElement;
		assert.ok(itemDom, "Item rendered");
		const titleSpan = itemDom.querySelector(".ui5MiscUtilAdvancedTablarCell__title");
		assert.strictEqual(
			titleSpan?.textContent,
			"Slot A",
			"visible title span carries the title",
		);
		const a11ySpan = itemDom.querySelector(".ui5MiscUtilAdvancedTablarCell__a11yText");
		assert.strictEqual(
			a11ySpan?.textContent,
			"occupied",
			"visually-hidden span carries the state text",
		);
	},
);

QUnit.test("no a11y-text span is emitted when state is empty", async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "Only Title" })],
	});
	await render(renderAdvancedTablar);
	const itemDom = renderAdvancedTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.strictEqual(
		itemDom.querySelector(".ui5MiscUtilAdvancedTablarCell__a11yText"),
		null,
		"no visually-hidden state span when state is empty",
	);
});

QUnit.test("cell has role=listitem with posinset and setsize", async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar({
		columns: 3,
		rows: 1,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 2, row: 1, title: "B" }),
			createItem({ key: "c", column: 3, row: 1, title: "C" }),
		],
	});
	await render(renderAdvancedTablar);
	const items = renderAdvancedTablar.getItems();
	items.forEach((item, idx) => {
		const dom = item.getDomRef() as HTMLElement;
		assert.strictEqual(
			dom.getAttribute("role"),
			"listitem",
			`item ${idx} carries role=listitem`,
		);
		assert.strictEqual(
			dom.getAttribute("aria-posinset"),
			String(idx + 1),
			`item ${idx} has aria-posinset=${idx + 1}`,
		);
		assert.strictEqual(dom.getAttribute("aria-setsize"), "3", `item ${idx} has aria-setsize=3`);
	});
});

QUnit.test(
	"grid drops aria-colcount/aria-rowcount after role=list switch",
	async (assert: Assert) => {
		// aria-colcount and aria-rowcount are only valid on role=grid/treegrid
		// per ARIA 1.2. Since `__grid` is now role=list, these attributes
		// must not appear on the container.
		renderAdvancedTablar = createAdvancedTablar({ columns: 3, rows: 2 });
		await render(renderAdvancedTablar);
		const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
		const grid = dom.querySelector(".ui5MiscUtilAdvancedTablar__grid") as HTMLElement;
		assert.notOk(grid.hasAttribute("aria-colcount"), "no aria-colcount on role=list");
		assert.notOk(grid.hasAttribute("aria-rowcount"), "no aria-rowcount on role=list");
	},
);

QUnit.test('aria-keyshortcuts="r" is rendered when dragDropEnabled', async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar({
		columns: 2,
		rows: 2,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	await render(renderAdvancedTablar);
	const itemDom = renderAdvancedTablar.getItems()[0].getDomRef() as HTMLElement;
	assert.strictEqual(
		itemDom.getAttribute("aria-keyshortcuts"),
		"r",
		"aria-keyshortcuts is set when DnD enabled",
	);
});

QUnit.test(
	"aria-keyshortcuts is rendered when dragDropEnabled is false",
	async (assert: Assert) => {
		// The R rotation shortcut works without DnD, so it is always advertised.
		renderAdvancedTablar = createAdvancedTablar({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		await render(renderAdvancedTablar);
		const itemDom = renderAdvancedTablar.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			itemDom.getAttribute("aria-keyshortcuts"),
			"r",
			"aria-keyshortcuts is set when DnD disabled",
		);
	},
);

QUnit.test("fit-content() cell tracks are not wrapped in minmax()", async (assert: Assert) => {
	// `minmax(0, fit-content(8rem))` is invalid CSS; the browser would drop
	// the whole grid-template declaration.
	renderAdvancedTablar = createAdvancedTablar({
		columns: 2,
		rows: 2,
		cellWidth: "fit-content(8rem)",
		showGrid: true,
	});
	await render(renderAdvancedTablar);
	const id = renderAdvancedTablar.getId();
	for (const suffix of ["-grid", "-debugGrid"]) {
		const el = document.getElementById(id + suffix) as HTMLElement;
		assert.ok(
			el.style.gridTemplateColumns.includes("fit-content"),
			`${suffix} grid-template-columns kept (actual: "${el.style.gridTemplateColumns}")`,
		);
	}
});

QUnit.test(
	"subclass renderer override of renderIndicatorOverlay is used",
	async (assert: Assert) => {
		const OverlayTablar = AdvancedTablar.extend("test.advancedtablar.OverlayTablar", {
			renderer: {
				apiVersion: 4,
				renderIndicatorOverlay(rm: RenderManager, control: AdvancedTablar) {
					rm.openStart("div", `${control.getId()}-customOverlay`).openEnd();
					rm.close("div");
				},
			},
		}) as unknown as typeof AdvancedTablar;
		renderAdvancedTablar = new OverlayTablar();
		await render(renderAdvancedTablar);
		const id = renderAdvancedTablar.getId();
		assert.ok(document.getElementById(`${id}-customOverlay`), "overridden hook rendered");
		assert.notOk(document.getElementById(`${id}-indicatorOverlay`), "base hook not rendered");
	},
);

// ============================================================
// Module: AdvancedTablar - outer shell rendering
// ============================================================
QUnit.module("AdvancedTablar - outer shell rendering", renderHooks);

QUnit.test(
	"outer wrapper has ui5MiscUtilAdvancedTablar class and no role",
	async (assert: Assert) => {
		renderAdvancedTablar = createAdvancedTablar({ title: "Labelled" });
		await render(renderAdvancedTablar);
		const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
		assert.ok(
			dom.classList.contains("ui5MiscUtilAdvancedTablar"),
			"outer wrapper has control class",
		);
		assert.strictEqual(dom.getAttribute("role"), null, "outer wrapper has no role");
		const shell = dom.querySelector(".ui5MiscUtilAdvancedTablar__shell") as HTMLElement;
		assert.ok(shell, "shell element present");
		// The shell is promoted to role=region only when a label source is
		// present (title, header aggregation, or ariaLabelledBy). The
		// `title: "Labelled"` setup above covers that path.
		assert.strictEqual(
			shell.getAttribute("role"),
			"region",
			"shell carries role=region when labelled",
		);
		const grid = dom.querySelector(".ui5MiscUtilAdvancedTablar__grid") as HTMLElement;
		assert.ok(grid, "grid element present");
		assert.strictEqual(grid.getAttribute("role"), "list", "grid carries role=list");
	},
);

QUnit.test("header omitted when title / header aggregation both empty", async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar();
	await render(renderAdvancedTablar);
	const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
	assert.strictEqual(dom.querySelector(".ui5MiscUtilAdvancedTablar__header"), null);
});

QUnit.test("header renders when title is set", async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar({ title: "HU-001" });
	await render(renderAdvancedTablar);
	const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
	const header = dom.querySelector(".ui5MiscUtilAdvancedTablar__header");
	assert.ok(header);
	assert.strictEqual(
		header?.querySelector(".ui5MiscUtilAdvancedTablar__title")?.textContent,
		"HU-001",
	);
});

QUnit.test("subtitle renders only when set", async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar({ title: "X", subtitle: "Ready to ship" });
	await render(renderAdvancedTablar);
	const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
	assert.strictEqual(
		dom.querySelector(".ui5MiscUtilAdvancedTablar__subtitle")?.textContent,
		"Ready to ship",
	);
});

QUnit.test(
	"shell aria-labelledby resolves to header id when title is set",
	async (assert: Assert) => {
		renderAdvancedTablar = createAdvancedTablar({ title: "Dock Y" });
		await render(renderAdvancedTablar);
		const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
		const header = dom.querySelector(".ui5MiscUtilAdvancedTablar__header") as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilAdvancedTablar__shell") as HTMLElement;
		assert.ok(header, "header rendered");
		assert.strictEqual(
			shell.getAttribute("aria-labelledby"),
			header.id,
			"shell aria-labelledby points to header",
		);
	},
);

QUnit.test(
	"shell has no role=region and no aria-labelledby when no label source is present",
	async (assert: Assert) => {
		renderAdvancedTablar = createAdvancedTablar();
		await render(renderAdvancedTablar);
		const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilAdvancedTablar__shell") as HTMLElement;
		// An unnamed region landmark is an ARIA 1.2 / APG violation and SRs
		// drop it from the landmarks list; the shell falls back to a plain
		// div when neither `title`, `header` aggregation, nor `ariaLabelledBy`
		// provides a name source.
		assert.notOk(shell.hasAttribute("role"), "no role on shell when unlabelled");
		assert.notOk(
			shell.hasAttribute("aria-labelledby"),
			"no aria-labelledby when no label source",
		);
	},
);

QUnit.test(
	"shell carries role=region when the only label source is a Label labelFor",
	async (assert: Assert) => {
		renderAdvancedTablar = createAdvancedTablar();
		const label = new Label({ text: "Tray", labelFor: renderAdvancedTablar });
		label.placeAt("qunit-fixture");
		await render(renderAdvancedTablar);
		const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilAdvancedTablar__shell") as HTMLElement;
		assert.strictEqual(shell.getAttribute("role"), "region", "labelled shell is a region");
		assert.ok(
			shell.getAttribute("aria-labelledby")?.split(" ").includes(label.getId()),
			"aria-labelledby references the Label",
		);
		label.destroy();
	},
);

QUnit.test("header aggregation overrides property-based header", async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar({
		title: "Hidden",
		header: [new Text({ text: "Custom header" })],
	});
	await render(renderAdvancedTablar);
	const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
	const header = dom.querySelector(".ui5MiscUtilAdvancedTablar__header") as HTMLElement;
	assert.ok(header, "header element present");
	assert.strictEqual(
		header.querySelector(".ui5MiscUtilAdvancedTablar__title"),
		null,
		"property-based title span is not rendered",
	);
	assert.ok(header.textContent?.includes("Custom header"), "consumer control text is present");
});

QUnit.test("design variant class moved from root to shell", async (assert: Assert) => {
	renderAdvancedTablar = createAdvancedTablar({ design: "Blue" });
	await render(renderAdvancedTablar);
	const dom = renderAdvancedTablar.getDomRef() as HTMLElement;
	const shell = dom.querySelector(".ui5MiscUtilAdvancedTablar__shell") as HTMLElement;
	assert.ok(
		shell.classList.contains("ui5MiscUtilAdvancedTablar__shell--design-blue"),
		"shell carries design variant class",
	);
	assert.notOk(
		dom.classList.contains("ui5MiscUtilAdvancedTablar--design-blue"),
		"root wrapper does not carry design variant class",
	);
});

// ============================================================
// Module: AdvancedTablar - regression: event listener cleanup
// ============================================================
let listenerAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
const listenerHooks = {
	afterEach: () => {
		if (listenerAdvancedTablar && !listenerAdvancedTablar.isDestroyed())
			listenerAdvancedTablar.destroy();
		listenerAdvancedTablar = undefined;
	},
};
QUnit.module("AdvancedTablar - regression: event listener cleanup", listenerHooks);

QUnit.test(
	"abort controller exists after rendering and is replaced on re-render",
	async (assert: Assert) => {
		listenerAdvancedTablar = createAdvancedTablar({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		listenerAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const firstController = (
			listenerAdvancedTablar as unknown as { _domListenerController: AbortController }
		)._domListenerController;
		assert.ok(firstController, "AbortController created after first render");
		assert.ok(firstController instanceof AbortController, "Is an AbortController instance");

		// Force re-render by changing a property
		listenerAdvancedTablar.setProperty("columns", 3);
		await nextUIUpdate();

		const secondController = (
			listenerAdvancedTablar as unknown as { _domListenerController: AbortController }
		)._domListenerController;
		assert.notStrictEqual(
			secondController,
			firstController,
			"New AbortController created on re-render (old one was aborted)",
		);
		assert.strictEqual(firstController.signal.aborted, true, "Previous controller is aborted");
	},
);

QUnit.test("exit() aborts pending listeners", async (assert: Assert) => {
	listenerAdvancedTablar = createAdvancedTablar({
		columns: 2,
		rows: 2,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	listenerAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const controller = (
		listenerAdvancedTablar as unknown as { _domListenerController: AbortController }
	)._domListenerController;
	assert.ok(controller, "Controller exists before destroy");

	listenerAdvancedTablar.destroy();
	assert.strictEqual(controller.signal.aborted, true, "Controller aborted on destroy");
});

// ============================================================
// Module: AdvancedTablar - enum type validation
// ============================================================
QUnit.module("AdvancedTablar - enum type validation");

QUnit.test("Rotation: valid values accepted", (assert: Assert) => {
	const advancedtablar = new AdvancedTablar();
	for (const value of [0, 90, 180, 270]) {
		advancedtablar.setProperty("rotation", value);
		assert.strictEqual(advancedtablar.getRotation(), value, `accepts ${value}`);
	}
	advancedtablar.destroy();
});

QUnit.test("Rotation: invalid value throws", (assert: Assert) => {
	const advancedtablar = new AdvancedTablar();
	assert.throws(
		() => {
			advancedtablar.setProperty("rotation", 45);
		},
		/rotation/,
		"rejects invalid value with property name in error",
	);
	advancedtablar.destroy();
});

QUnit.test("Rotation: null resets to default", (assert: Assert) => {
	const advancedtablar = new AdvancedTablar();
	advancedtablar.setProperty("rotation", 270);
	advancedtablar.setProperty("rotation", null);
	assert.strictEqual(advancedtablar.getRotation(), 0, "null resets to default");
	advancedtablar.destroy();
});

// ============================================================
// Module: AdvancedTablar - regression: ItemNavigation delegate
// ============================================================
// AdvancedTablar delegates roving-tabindex management to the shared
// NoNavigationItemDelegate (an ItemNavigation subclass that keeps the inherited
// onfocusin tabindex handling and no-ops the navigation methods) so
// AdvancedTablar's own spatial onsap* handlers stay authoritative. These tests
// lock in that wiring.
let itemNavAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
const itemNavHooks = {
	afterEach: () => {
		if (itemNavAdvancedTablar && !itemNavAdvancedTablar.isDestroyed())
			itemNavAdvancedTablar.destroy();
		itemNavAdvancedTablar = undefined;
	},
};
QUnit.module("AdvancedTablar - regression: ItemNavigation delegate", itemNavHooks);

QUnit.test("ItemNavigation delegate is created in init()", (assert: Assert) => {
	itemNavAdvancedTablar = createAdvancedTablar();
	const nav = itemNavOf(itemNavAdvancedTablar);
	assert.ok(nav, "ItemNavigation instance exists after init()");
	assert.strictEqual(
		typeof nav?.setItemDomRefs,
		"function",
		"Instance exposes ItemNavigation API (setItemDomRefs)",
	);
});

QUnit.test("ItemNavigation is registered as an event delegate", (assert: Assert) => {
	itemNavAdvancedTablar = createAdvancedTablar();
	const nav = itemNavOf(itemNavAdvancedTablar);
	// aDelegates is a UI5-private field on sap/ui/core/Element that holds
	// the addEventDelegate registrations. Inspecting it lets us assert the
	// delegate was actually wired without going through rendering.
	const delegates =
		(itemNavAdvancedTablar as unknown as { aDelegates?: Array<{ oDelegate: unknown }> })
			.aDelegates ?? [];
	const found = delegates.some((d) => d.oDelegate === nav);
	assert.ok(found, "Delegate appears in the control's aDelegates list");
});

QUnit.test(
	"onAfterRendering configures root DOM ref and item DOM refs on the delegate",
	async (assert: Assert) => {
		itemNavAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 2,
			items: [
				createItem({ key: "a", column: 1, row: 1, title: "A" }),
				createItem({ key: "b", column: 2, row: 1, title: "B" }),
				createItem({ key: "c", column: 3, row: 1, title: "C" }),
			],
		});
		itemNavAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const nav = itemNavOf(itemNavAdvancedTablar);
		assert.ok(nav, "Delegate exists after rendering");
		assert.strictEqual(
			nav?.getRootDomRef(),
			itemNavAdvancedTablar.getDomRef(),
			"Root DOM ref is the control root",
		);
		const itemRefs = (nav?.getItemDomRefs() ?? []) as HTMLElement[];
		assert.strictEqual(
			itemRefs.length,
			3,
			"All three item DOM refs are registered on the delegate",
		);
		for (const ref of itemRefs) {
			assert.ok(
				ref.hasAttribute("data-advancedtablar-key"),
				"Registered refs are the item cells",
			);
		}
	},
);

QUnit.test(
	"destroy() tears down the ItemNavigation delegate",
	function (this: sinon.SinonSandbox, assert: Assert) {
		itemNavAdvancedTablar = createAdvancedTablar();
		const nav = itemNavOf(itemNavAdvancedTablar);
		assert.ok(nav, "Delegate exists before destroy");
		const destroySpy = this.spy(nav!, "destroy");

		itemNavAdvancedTablar.destroy();

		assert.ok(destroySpy.calledOnce, "Delegate destroy() was called");
		assert.strictEqual(
			itemNavOf(itemNavAdvancedTablar),
			undefined,
			"Delegate reference cleared after destroy",
		);
	},
);

QUnit.test(
	"delegate's navigation handlers are no-ops (AdvancedTablar's spatial handlers stay authoritative)",
	(assert: Assert) => {
		itemNavAdvancedTablar = createAdvancedTablar();
		const nav = itemNavOf(itemNavAdvancedTablar) as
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
		// the navigation handlers so AdvancedTablar's own onsap* pseudo-event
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

QUnit.test(
	"roving tabindex survives re-render with non-zero focused index (iFocusedIndex pre-seed)",
	async (assert: Assert) => {
		// Pins the `iFocusedIndex` pre-seed in onAfterRendering: without it
		// setItemDomRefs resets every tabindex to -1 on re-render and the
		// roving stop is lost. A UI5 rename of the field regresses this.
		const a = createItem({ key: "A", column: 1, row: 1 });
		const b = createItem({ key: "B", column: 2, row: 1 });
		const c = createItem({ key: "C", column: 3, row: 1 });
		itemNavAdvancedTablar = createAdvancedTablar({ columns: 3, rows: 1, items: [a, b, c] });
		itemNavAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		// The focusin listener installed in onAfterRendering picks this up.
		(b.getDomRef() as HTMLElement).focus();
		await nextUIUpdate();
		const internals = itemNavAdvancedTablar as unknown as { _getFocusedItemIndex(): number };
		assert.strictEqual(internals._getFocusedItemIndex(), 1, "focused index moved to B");

		// setColumns invalidates: the renderer re-emits tabindex from the
		// focused item, then setItemDomRefs runs against the pre-seed.
		itemNavAdvancedTablar.setColumns(4);
		await nextUIUpdate();

		assert.strictEqual(
			a.getDomRef()!.getAttribute("tabindex"),
			"-1",
			"A is not the roving target after re-render",
		);
		assert.strictEqual(
			b.getDomRef()!.getAttribute("tabindex"),
			"0",
			"B remains the roving target after re-render",
		);
		assert.strictEqual(
			c.getDomRef()!.getAttribute("tabindex"),
			"-1",
			"C is not the roving target after re-render",
		);
	},
);

// ============================================================
// Module: AdvancedTablar - regression: arrow navigation scans focused item footprint
// ============================================================
type ArrowEvent = { preventDefault(): void; target: Element | null };

interface AdvancedTablarNavInternals {
	_focusItem(index: number): void;
	_focusItemRef(item: AdvancedTablarItem): void;
	_focusedItem: AdvancedTablarItem | null;
	_getFocusedItemIndex(): number;
	onsapdown(event: ArrowEvent): void;
	onsapup(event: ArrowEvent): void;
	onsapleft(event: ArrowEvent): void;
	onsapright(event: ArrowEvent): void;
}
const navInternals = (t: InstanceType<typeof AdvancedTablar>): AdvancedTablarNavInternals =>
	t as unknown as AdvancedTablarNavInternals;

const focusedTitle = (t: InstanceType<typeof AdvancedTablar>): string =>
	navInternals(t)._focusedItem?.getTitle() ?? "";

let navAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
const navHooks = {
	afterEach: () => {
		if (navAdvancedTablar && !navAdvancedTablar.isDestroyed()) navAdvancedTablar.destroy();
		navAdvancedTablar = undefined;
	},
};
QUnit.module(
	"AdvancedTablar - regression: arrow navigation scans focused item footprint",
	navHooks,
);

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

const renderNavLayout = async (): Promise<InstanceType<typeof AdvancedTablar>> => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		items: NAV_LAYOUT_ITEMS.map((spec) => createItem(spec)),
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t;
};

// The grid ignores keys whose target is not one of its cells, so the fake
// event targets the cell `focusItemByKey` just focused.
const fakeArrowEvent = (): ArrowEvent => ({
	preventDefault: () => {},
	target: document.activeElement,
});

const focusItemByKey = (t: InstanceType<typeof AdvancedTablar>, key: string): void => {
	const idx = t.getItems().findIndex((it) => it.getKey() === key);
	if (idx < 0) throw new Error(`No item with key "${key}"`);
	navInternals(t)._focusItem(idx);
};

const focusedKey = (t: InstanceType<typeof AdvancedTablar>): string =>
	navInternals(t)._focusedItem?.getKey() ?? "";

QUnit.test(
	"Arrow Down from a wide item lands on an item below any cell of its footprint",
	async (assert: Assert) => {
		navAdvancedTablar = await renderNavLayout();
		focusItemByKey(navAdvancedTablar, "item1");
		navInternals(navAdvancedTablar).onsapdown(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navAdvancedTablar),
			"item5",
			"Arrow Down from wide Item 1 reaches Item 5 at (2, 2), not Item 6 below column 1",
		);
	},
);

QUnit.test(
	"Arrow Up from a wide item lands on an item above any cell of its footprint",
	async (assert: Assert) => {
		navAdvancedTablar = await renderNavLayout();
		focusItemByKey(navAdvancedTablar, "item6");
		navInternals(navAdvancedTablar).onsapup(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navAdvancedTablar),
			"item5",
			"Arrow Up from wide Item 6 reaches Item 5 at (2, 2) in the row above",
		);
	},
);

QUnit.test(
	"Arrow Right from a tall item lands on an item beside any cell of its footprint",
	async (assert: Assert) => {
		navAdvancedTablar = await renderNavLayout();
		// Item 2 is tall (col 3, rows 1-2). Arrow Right should find
		// Item 3 at (4, 1), which is the first cell encountered when
		// scanning column 4 from row 1 downward across Item 2's footprint.
		focusItemByKey(navAdvancedTablar, "item2");
		navInternals(navAdvancedTablar).onsapright(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navAdvancedTablar),
			"item3",
			"Arrow Right from tall Item 2 reaches Item 3 at (4, 1)",
		);
	},
);

QUnit.test(
	"Arrow Left from a tall item scans the rows of its footprint",
	async (assert: Assert) => {
		navAdvancedTablar = await renderNavLayout();
		// Item 7 is tall (col 4, rows 2-3). Arrow Left should find Item 2
		// at (3, 1-2); scanning column 3 from row 2 finds Item 2 (which
		// occupies (3, 2) as its bottom cell).
		focusItemByKey(navAdvancedTablar, "item7");
		navInternals(navAdvancedTablar).onsapleft(fakeArrowEvent());

		assert.strictEqual(
			focusedKey(navAdvancedTablar),
			"item2",
			"Arrow Left from tall Item 7 reaches Item 2 at column 3",
		);
	},
);

QUnit.test(
	"Arrow Down at the bottom edge is a no-op (and does not loop forever)",
	async (assert: Assert) => {
		navAdvancedTablar = await renderNavLayout();
		focusItemByKey(navAdvancedTablar, "item6");
		const before = focusedKey(navAdvancedTablar);
		navInternals(navAdvancedTablar).onsapdown(fakeArrowEvent());
		const after = focusedKey(navAdvancedTablar);

		assert.strictEqual(
			after,
			before,
			"Arrow Down from the bottom row keeps focus on Item 6 (loop is bounded and exits)",
		);
	},
);

// ============================================================
// Module: AdvancedTablar - regression: focus index hygiene
// ============================================================
QUnit.module("AdvancedTablar - regression: focus index hygiene", navHooks);

QUnit.test(
	"the focus index resets to 0 when the items aggregation empties",
	async (assert: Assert) => {
		navAdvancedTablar = await renderNavLayout();
		focusItemByKey(navAdvancedTablar, "item5");
		const before = navInternals(navAdvancedTablar)._getFocusedItemIndex();
		assert.ok(before > 0, "Focused index moved past 0 by focusItem");

		navAdvancedTablar.removeAllItems();
		await nextUIUpdate();

		assert.strictEqual(
			navInternals(navAdvancedTablar)._getFocusedItemIndex(),
			0,
			"Focused index reset to 0 after removeAllItems",
		);
	},
);

QUnit.test(
	"the focus index follows the focused item through an aggregation reorder",
	async (assert: Assert) => {
		// Regression: the index used to be stored and only clamped on
		// re-render, so inserting in front of the focused item left it
		// naming whichever item had taken that slot. The renderer is
		// apiVersion 4 and patches cells in place, so no focusin re-fires
		// to correct it.
		navAdvancedTablar = await renderNavLayout();
		focusItemByKey(navAdvancedTablar, "item5");
		const before = navInternals(navAdvancedTablar)._getFocusedItemIndex();

		navAdvancedTablar.insertItem(
			createItem({ key: "item0", column: 4, row: 3, title: "Item 0" }),
			0,
		);
		await nextUIUpdate();

		assert.strictEqual(
			navInternals(navAdvancedTablar)._getFocusedItemIndex(),
			before + 1,
			"The index shifted with the item the insert displaced it by",
		);
		assert.strictEqual(
			navAdvancedTablar.getItems()[navInternals(navAdvancedTablar)._getFocusedItemIndex()],
			navInternals(navAdvancedTablar)._focusedItem,
			"and still names the item that holds focus",
		);
	},
);

// ============================================================
// Module: AdvancedTablar - regression: drag cancellation on dimension change
// ============================================================

interface AdvancedTablarDragInternals {
	_keyboardDragState:
		| {
				draggedItem: InstanceType<typeof AdvancedTablarItem>;
				indicatorCol: number;
				indicatorRow: number;
				indicatorAction: DropAction;
				tentativeRotation: number;
		  }
		| undefined;
	_cancelKeyboardDrag(): void;
}

const dragInternals = (t: InstanceType<typeof AdvancedTablar>): AdvancedTablarDragInternals =>
	t as unknown as AdvancedTablarDragInternals;

let dragAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
const dragHooks = {
	afterEach: () => {
		if (dragAdvancedTablar && !dragAdvancedTablar.isDestroyed()) dragAdvancedTablar.destroy();
		dragAdvancedTablar = undefined;
	},
};
QUnit.module("AdvancedTablar - regression: drag cancellation on dimension change", dragHooks);

const setupKeyboardDragState = async (): Promise<InstanceType<typeof AdvancedTablar>> => {
	const t = createAdvancedTablar({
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
		indicatorAction: "move",
		tentativeRotation: 0,
	};
	return t;
};

QUnit.test("setColumns cancels active keyboard drag", async (assert: Assert) => {
	dragAdvancedTablar = await setupKeyboardDragState();
	assert.ok(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		"Keyboard drag active before change",
	);

	dragAdvancedTablar.setColumns(6);

	assert.strictEqual(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setColumns",
	);
	assert.strictEqual(dragAdvancedTablar.getColumns(), 6, "Property updated");
});

QUnit.test("setRows cancels active keyboard drag", async (assert: Assert) => {
	dragAdvancedTablar = await setupKeyboardDragState();
	assert.ok(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		"Keyboard drag active before change",
	);

	dragAdvancedTablar.setRows(5);

	assert.strictEqual(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setRows",
	);
	assert.strictEqual(dragAdvancedTablar.getRows(), 5, "Property updated");
});

QUnit.test("setRotation cancels active keyboard drag", async (assert: Assert) => {
	dragAdvancedTablar = await setupKeyboardDragState();
	assert.ok(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		"Keyboard drag active before change",
	);

	dragAdvancedTablar.setRotation(90);

	assert.strictEqual(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setRotation",
	);
	assert.strictEqual(dragAdvancedTablar.getRotation(), 90, "Property updated");
});

QUnit.test("setCellWidth cancels active keyboard drag", async (assert: Assert) => {
	dragAdvancedTablar = await setupKeyboardDragState();
	assert.ok(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		"Keyboard drag active before change",
	);

	dragAdvancedTablar.setCellWidth("8rem");

	assert.strictEqual(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setCellWidth",
	);
	assert.strictEqual(dragAdvancedTablar.getCellWidth(), "8rem", "Property updated");
});

QUnit.test("setCellHeight cancels active keyboard drag", async (assert: Assert) => {
	dragAdvancedTablar = await setupKeyboardDragState();
	assert.ok(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		"Keyboard drag active before change",
	);

	dragAdvancedTablar.setCellHeight("6rem");

	assert.strictEqual(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setCellHeight",
	);
	assert.strictEqual(dragAdvancedTablar.getCellHeight(), "6rem", "Property updated");
});

QUnit.test("setGap cancels active keyboard drag", async (assert: Assert) => {
	dragAdvancedTablar = await setupKeyboardDragState();
	assert.ok(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		"Keyboard drag active before change",
	);

	dragAdvancedTablar.setGap("1rem");

	assert.strictEqual(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		undefined,
		"Keyboard drag cancelled after setGap",
	);
	assert.strictEqual(dragAdvancedTablar.getGap(), "1rem", "Property updated");
});

QUnit.test("setColumns is a no-op when no drag is active", async (assert: Assert) => {
	dragAdvancedTablar = createAdvancedTablar({ columns: 4, rows: 3, dragDropEnabled: true });
	dragAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	dragAdvancedTablar.setColumns(6);

	assert.strictEqual(dragAdvancedTablar.getColumns(), 6, "Property updated normally");
	assert.strictEqual(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		undefined,
		"No drag state to cancel",
	);
});

QUnit.test("setting same value does not cancel keyboard drag", async (assert: Assert) => {
	dragAdvancedTablar = await setupKeyboardDragState();
	assert.ok(dragInternals(dragAdvancedTablar)._keyboardDragState, "Keyboard drag active");

	dragAdvancedTablar.setColumns(4);

	assert.ok(
		dragInternals(dragAdvancedTablar)._keyboardDragState,
		"Keyboard drag still active after setting same columns value",
	);
	assert.strictEqual(dragAdvancedTablar.getColumns(), 4, "Property unchanged");
});

QUnit.test(
	"setProperty alone does not cancel keyboard drag (proves setter is the mechanism)",
	async (assert: Assert) => {
		dragAdvancedTablar = await setupKeyboardDragState();
		assert.ok(dragInternals(dragAdvancedTablar)._keyboardDragState, "Keyboard drag active");

		// Bypass the custom setter; call setProperty directly.
		dragAdvancedTablar.setProperty("columns", 6);

		assert.ok(
			dragInternals(dragAdvancedTablar)._keyboardDragState,
			"Keyboard drag survives setProperty (no custom setter cancellation)",
		);
		assert.strictEqual(dragAdvancedTablar.getColumns(), 6, "Property still updated");
	},
);

// ============================================================
// Module: AdvancedTablar - regression: resize cancellation on dimension change
// ============================================================

let resizeAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
const resizeHooks = {
	afterEach: () => {
		if (resizeAdvancedTablar && !resizeAdvancedTablar.isDestroyed())
			resizeAdvancedTablar.destroy();
		resizeAdvancedTablar = undefined;
	},
};
QUnit.module("AdvancedTablar - regression: resize cancellation on dimension change", resizeHooks);

const dispatchKey = (target: Element, key: string, code: string, shiftKey = false): void => {
	target.dispatchEvent(
		new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, code, shiftKey }),
	);
};

const enterResizeAndGrow = async (t: InstanceType<typeof AdvancedTablar>): Promise<HTMLElement> => {
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true); // enter resize mode at 1x1
	dispatchKey(cell, "ArrowRight", "ArrowRight"); // proposed colSpan -> 2
	await nextUIUpdate();
	return cell;
};

const indicatorVisible = (t: InstanceType<typeof AdvancedTablar>): boolean => {
	const node = t.getDomRef("dropIndicator") as HTMLElement | null;
	return !!node && !node.classList.contains("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
};

const setupResizeFixture = async (): Promise<InstanceType<typeof AdvancedTablar>> => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t;
};

QUnit.test("setColumns cancels active keyboard resize", async (assert: Assert) => {
	resizeAdvancedTablar = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeAdvancedTablar);
	assert.ok(indicatorVisible(resizeAdvancedTablar), "Indicator visible during resize");

	resizeAdvancedTablar.setColumns(6);
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeAdvancedTablar), "Indicator hidden after setColumns");
	dispatchKey(cell, " ", "Space"); // would commit if mode were still active
	assert.strictEqual(
		resizeAdvancedTablar.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setRows cancels active keyboard resize", async (assert: Assert) => {
	resizeAdvancedTablar = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeAdvancedTablar);
	assert.ok(indicatorVisible(resizeAdvancedTablar), "Indicator visible during resize");

	resizeAdvancedTablar.setRows(5);
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeAdvancedTablar), "Indicator hidden after setRows");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeAdvancedTablar.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setRotation cancels active keyboard resize", async (assert: Assert) => {
	resizeAdvancedTablar = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeAdvancedTablar);
	assert.ok(indicatorVisible(resizeAdvancedTablar), "Indicator visible during resize");

	resizeAdvancedTablar.setRotation(90);
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeAdvancedTablar), "Indicator hidden after setRotation");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeAdvancedTablar.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setCellWidth cancels active keyboard resize", async (assert: Assert) => {
	resizeAdvancedTablar = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeAdvancedTablar);
	assert.ok(indicatorVisible(resizeAdvancedTablar), "Indicator visible during resize");

	resizeAdvancedTablar.setCellWidth("8rem");
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeAdvancedTablar), "Indicator hidden after setCellWidth");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeAdvancedTablar.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setCellHeight cancels active keyboard resize", async (assert: Assert) => {
	resizeAdvancedTablar = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeAdvancedTablar);
	assert.ok(indicatorVisible(resizeAdvancedTablar), "Indicator visible during resize");

	resizeAdvancedTablar.setCellHeight("6rem");
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeAdvancedTablar), "Indicator hidden after setCellHeight");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeAdvancedTablar.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

QUnit.test("setGap cancels active keyboard resize", async (assert: Assert) => {
	resizeAdvancedTablar = await setupResizeFixture();
	const cell = await enterResizeAndGrow(resizeAdvancedTablar);
	assert.ok(indicatorVisible(resizeAdvancedTablar), "Indicator visible during resize");

	resizeAdvancedTablar.setGap("1rem");
	await nextUIUpdate();

	assert.notOk(indicatorVisible(resizeAdvancedTablar), "Indicator hidden after setGap");
	dispatchKey(cell, " ", "Space");
	assert.strictEqual(
		resizeAdvancedTablar.getItems()[0].getColumnSpan(),
		1,
		"Item columnSpan unchanged - no commit happened",
	);
});

// ============================================================
// Module: AdvancedTablar - placementMode
// ============================================================

// Internals cast retained only for `_findSwapPosition`. The swap algorithm is
// pure logic worth testing in isolation; routing it through a full simulated
// keyboard drag (Space -> arrows -> Enter) per test would couple coverage to
// rendering and add ~40 lines of setup per case for no behavior gain.
interface SwapFrame {
	parent: AdvancedTablarItem | null;
	items: AdvancedTablarItem[];
	columns: number;
	rows: number;
	rotation: number;
}
interface AdvancedTablarSwapInternals {
	_findSwapPosition(
		draggedId: string,
		draggedColSpan: number,
		draggedRowSpan: number,
		targetCol: number,
		targetRow: number,
		occItem: AdvancedTablarItem,
		sourceCol: number,
		sourceRow: number,
		frame: SwapFrame,
	): { column: number; row: number } | null;
}
const swapInternals = (t: InstanceType<typeof AdvancedTablar>): AdvancedTablarSwapInternals =>
	t as unknown as AdvancedTablarSwapInternals;

/** The root coordinate frame of `t`, as `_findSwapPosition` expects it. */
const rootFrame = (t: InstanceType<typeof AdvancedTablar>): SwapFrame => ({
	parent: null,
	items: t.getItems(),
	columns: t.getColumns(),
	rows: t.getRows(),
	rotation: t.getRotation(),
});

// Behavior-driven rotation trigger: focus the item DOM (sets _focusedItemIndex
// via the focusin listener), then dispatch a real keydown that bubbles through
// UI5's event delegation to onkeydown on the AdvancedTablar. No internals access.
async function pressRotate(item: AdvancedTablarItem): Promise<void> {
	const dom = item.getDomRef() as HTMLElement | null;
	if (!dom) throw new Error("Item not rendered; call placeAt + nextUIUpdate first");
	dom.focus();
	await nextUIUpdate();
	dom.dispatchEvent(new KeyboardEvent("keydown", { key: "r", bubbles: true, cancelable: true }));
	await nextUIUpdate();
}

let pmAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - placementMode", {
	afterEach: () => {
		if (pmAdvancedTablar && !pmAdvancedTablar.isDestroyed()) pmAdvancedTablar.destroy();
		pmAdvancedTablar = undefined;
	},
});

QUnit.test("default placementMode is NearestFit", (assert: Assert) => {
	pmAdvancedTablar = createAdvancedTablar();
	assert.strictEqual(pmAdvancedTablar.getPlacementMode(), "NearestFit", "Default is NearestFit");
});

QUnit.test(
	"Strict: rotation blocked when rotated footprint doesn't fit",
	async (assert: Assert) => {
		// 2x1 item at (1,2) in a 2x2 grid. Rotating to 1x2 spans col 1 rows 2-3, OOB.
		pmAdvancedTablar = createAdvancedTablar({
			columns: 2,
			rows: 2,
			placementMode: "Strict",
			items: [createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 1 })],
		});
		pmAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmAdvancedTablar.getItems()[0];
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
		pmAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 2,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 2 })],
		});
		pmAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmAdvancedTablar.getItems()[0];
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
	pmAdvancedTablar = createAdvancedTablar({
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
	pmAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const item = pmAdvancedTablar.getItems()[0];
	await pressRotate(item);

	assert.strictEqual(item.getRotation(), 0, "Rotation blocked - no free slot");
	assert.strictEqual(item.getColumn(), 3, "Column unchanged");
	assert.strictEqual(item.getRow(), 1, "Row unchanged");
});

QUnit.test("rotateRequested event: newColumn/newRow present always", async (assert: Assert) => {
	pmAdvancedTablar = createAdvancedTablar({
		columns: 2,
		rows: 2,
		placementMode: "Strict",
		items: [createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 })],
	});
	pmAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload:
		| { item: AdvancedTablarItem; newColumn: number; newRow: number; newRotation: number }
		| undefined;
	pmAdvancedTablar.attachRotateRequested((e) => {
		payload = e.getParameters() as typeof payload;
	});

	const item = pmAdvancedTablar.getItems()[0];
	await pressRotate(item);

	assert.ok(payload, "Event fired");
	assert.strictEqual(payload!.newColumn, 1, "newColumn = current (no shift)");
	assert.strictEqual(payload!.newRow, 1, "newRow = current (no shift)");
});

QUnit.test(
	"rotateRequested event: newColumn/newRow reflect shift in NearestFit",
	async (assert: Assert) => {
		pmAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 2,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 2 })],
		});
		pmAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: { newColumn: number; newRow: number } | undefined;
		pmAdvancedTablar.attachRotateRequested((e) => {
			payload = e.getParameters() as typeof payload;
		});

		const item = pmAdvancedTablar.getItems()[0];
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
	pmAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 2,
		placementMode: "Strict",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
		],
	});
	const items = pmAdvancedTablar.getItems();
	const result = swapInternals(pmAdvancedTablar)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		1,
		items[1],
		1,
		1,
		rootFrame(pmAdvancedTablar),
	);
	assert.deepEqual(result, { column: 1, row: 1 }, "Strict returns source position");
});

QUnit.test("Strict swap: returns null when source occupied", (assert: Assert) => {
	// Dragged a at (1,1) 1x1. Displaced b at (2,1) 2x1 (spans cols 2-3). Drop target (2,1).
	// Source of dragged is (1,1); displaced b is 2x1 and at (1,1) would span cols 1-2
	// but dragged-at-target occupies col 2. Strict blocks.
	pmAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 2,
		placementMode: "Strict",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
		],
	});
	const items = pmAdvancedTablar.getItems();
	const result = swapInternals(pmAdvancedTablar)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		1,
		items[1],
		1,
		1,
		rootFrame(pmAdvancedTablar),
	);
	assert.strictEqual(result, null, "Strict returns null when source conflicts with dragged");
});

QUnit.test(
	"Strict swap: shifts occupant anchor so footprint contains source (1x1→top of 1x2)",
	(assert: Assert) => {
		// Tall 1x2 occupant spans (col 3, rows 1-2). Small 1x1 dragged at (col 3, row 3).
		// User targets (3, 1); dragged fits there. Literal anchor-swap would place the
		// tall at (3, 3) which overflows row 4; shifted anchor (3, 2) fits and its
		// footprint (3, 2-3) still contains the source cell (3, 3).
		pmAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 3,
			placementMode: "Strict",
			items: [
				createItem({ key: "tall", column: 3, row: 1, columnSpan: 1, rowSpan: 2 }),
				createItem({ key: "small", column: 3, row: 3, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmAdvancedTablar.getItems();
		const result = swapInternals(pmAdvancedTablar)._findSwapPosition(
			items[1].getId(),
			1,
			1,
			3,
			1,
			items[0],
			3,
			3,
			rootFrame(pmAdvancedTablar),
		);
		assert.deepEqual(result, { column: 3, row: 2 }, "occupant shifts up to contain source");
	},
);

QUnit.test(
	"Strict swap: shifts occupant anchor horizontally (1x1→left of 2x1)",
	(assert: Assert) => {
		// Wide 2x1 occupant spans (cols 2-3, row 1), 4-col grid. Small 1x1 at (col 4, row 1).
		// Target (2, 1); literal anchor-swap puts wide at (4, 1) which overflows col 5;
		// shifted anchor (3, 1) fits and the footprint (3-4, 1) still contains source col 4.
		pmAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 1,
			placementMode: "Strict",
			items: [
				createItem({ key: "wide", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "small", column: 4, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmAdvancedTablar.getItems();
		const result = swapInternals(pmAdvancedTablar)._findSwapPosition(
			items[1].getId(),
			1,
			1,
			2,
			1,
			items[0],
			4,
			1,
			rootFrame(pmAdvancedTablar),
		);
		assert.deepEqual(result, { column: 3, row: 1 }, "occupant shifts right to contain source");
	},
);

QUnit.test(
	"Strict swap: literal anchor preferred when it fits (regression for same-span)",
	(assert: Assert) => {
		// Two 1x1 items; anchor-search must still prefer the literal (source) anchor
		// over any equivalent shifted alternative.
		pmAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 1,
			placementMode: "Strict",
			items: [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
			],
		});
		const items = pmAdvancedTablar.getItems();
		const result = swapInternals(pmAdvancedTablar)._findSwapPosition(
			items[0].getId(),
			1,
			1,
			2,
			1,
			items[1],
			1,
			1,
			rootFrame(pmAdvancedTablar),
		);
		assert.deepEqual(result, { column: 1, row: 1 }, "literal anchor-swap used");
	},
);

QUnit.test(
	"NearestFit swap (regression): finds alternative when source blocked",
	(assert: Assert) => {
		// Use same layout as above. NearestFit should find an alternative position for the displaced.
		pmAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 2,
			placementMode: "NearestFit",
			items: [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
			],
		});
		const items = pmAdvancedTablar.getItems();
		const result = swapInternals(pmAdvancedTablar)._findSwapPosition(
			items[0].getId(),
			1,
			1,
			2,
			1,
			items[1],
			1,
			1,
			rootFrame(pmAdvancedTablar),
		);
		assert.ok(result, "NearestFit found a position");
	},
);

QUnit.test("NearestFit swap integration: displaced prefers axis-aligned slot", (assert: Assert) => {
	// 3x3 grid:
	//   col 1 row 1: dragged (1x1)
	//   col 2 row 2: displaced (1x1)
	// Drag from (1,1) to (2,2); mixed direction. Source vacancy is (1,1).
	// Vertical-dominant tie goes to vertical: tier 0 candidates share col 1
	// and are toward-source (rows 1 or anything with dr <= 0 from source (1,1)).
	// (1,1) is the source itself; free after dragged moves, so displaced
	// lands there. Verifies the source-vacancy-first intuition end-to-end.
	pmAdvancedTablar = createAdvancedTablar({
		columns: 3,
		rows: 3,
		placementMode: "NearestFit",
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
			createItem({ key: "b", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }),
		],
	});
	const items = pmAdvancedTablar.getItems();
	const result = swapInternals(pmAdvancedTablar)._findSwapPosition(
		items[0].getId(),
		1,
		1,
		2,
		2,
		items[1],
		1,
		1,
		rootFrame(pmAdvancedTablar),
	);
	assert.deepEqual(result, { column: 1, row: 1 }, "Displaced lands at the vacated source slot");
});

QUnit.test(
	"NearestFit rotation: cap scales with item footprint (piece-relative)",
	async (assert: Assert) => {
		// 5x5 grid, 1x3 item at col 5 rows 1-3. Rotating to 3x1 at (5,1) spans
		// cols 5-7 row 1, OOB. Nearest 3x1 slot: (3,1) distance 2.
		// Cap for 3x1: max(2, ceil(max(3,1)/2)=2) = 2. Allowed.
		pmAdvancedTablar = createAdvancedTablar({
			columns: 5,
			rows: 5,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 5, row: 1, columnSpan: 1, rowSpan: 3 })],
		});
		pmAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmAdvancedTablar.getItems()[0];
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
		pmAdvancedTablar = createAdvancedTablar({
			columns: 20,
			rows: 20,
			placementMode: "NearestFit",
			items: [createItem({ key: "a", column: 20, row: 1, columnSpan: 1, rowSpan: 4 })],
		});
		pmAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = pmAdvancedTablar.getItems()[0];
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
	pmAdvancedTablar = createAdvancedTablar({
		columns: 25,
		rows: 25,
		placementMode: "NearestFit",
		items: [createItem({ key: "a", column: 16, row: 1, columnSpan: 1, rowSpan: 20 })],
	});
	pmAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const item = pmAdvancedTablar.getItems()[0];
	await pressRotate(item);

	assert.strictEqual(item.getRotation(), 90, "Rotation applied at cap boundary");
	assert.strictEqual(item.getColumn(), 6, "Shifted to nearest valid column");
	assert.strictEqual(item.getRow(), 1, "Row unchanged");
});

// ============================================================
// Module: AdvancedTablar - drag lifecycle events (dragStart / dragEnd)
// ============================================================

interface KeyboardDragInternals {
	_keyboardDragState: object | undefined;
}
const dragStateOf = (t: InstanceType<typeof AdvancedTablar>): object | undefined =>
	(t as unknown as KeyboardDragInternals)._keyboardDragState;

async function pressKey(item: AdvancedTablarItem, key: string): Promise<void> {
	const dom = item.getDomRef() as HTMLElement | null;
	if (!dom) throw new Error("Item not rendered; call placeAt + nextUIUpdate first");
	dom.focus();
	await nextUIUpdate();
	dom.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
	await nextUIUpdate();
}

let dragLifecycleAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - drag lifecycle events", {
	afterEach: () => {
		if (dragLifecycleAdvancedTablar && !dragLifecycleAdvancedTablar.isDestroyed())
			dragLifecycleAdvancedTablar.destroy();
		dragLifecycleAdvancedTablar = undefined;
	},
});

QUnit.test("dragStart fires on keyboard pickup with source coords", async (assert: Assert) => {
	dragLifecycleAdvancedTablar = createAdvancedTablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 2 })],
	});
	dragLifecycleAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let payload:
		| { draggedItem: AdvancedTablarItem; sourceColumn: number; sourceRow: number }
		| undefined;
	dragLifecycleAdvancedTablar.attachDragStart((e) => {
		payload = e.getParameters() as typeof payload;
	});

	const item = dragLifecycleAdvancedTablar.getItems()[0];
	await pressKey(item, " ");

	assert.ok(payload, "dragStart fired");
	assert.strictEqual(payload!.draggedItem, item, "Payload references the picked item");
	assert.strictEqual(payload!.sourceColumn, 2, "Source column reported");
	assert.strictEqual(payload!.sourceRow, 2, "Source row reported");
	assert.ok(dragStateOf(dragLifecycleAdvancedTablar), "Keyboard drag state established");
});

QUnit.test("dragStart preventDefault blocks keyboard pickup", async (assert: Assert) => {
	dragLifecycleAdvancedTablar = createAdvancedTablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 2 })],
	});
	dragLifecycleAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	dragLifecycleAdvancedTablar.attachDragStart((e) => e.preventDefault());

	const item = dragLifecycleAdvancedTablar.getItems()[0];
	await pressKey(item, " ");

	assert.notOk(
		dragStateOf(dragLifecycleAdvancedTablar),
		"Pickup blocked - no keyboard drag state",
	);
});

QUnit.test("dragEnd fires on Escape cancel", async (assert: Assert) => {
	dragLifecycleAdvancedTablar = createAdvancedTablar({
		columns: 3,
		rows: 3,
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1 })],
	});
	dragLifecycleAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let endPayload: { draggedItem: AdvancedTablarItem } | undefined;
	dragLifecycleAdvancedTablar.attachDragEnd((e) => {
		endPayload = e.getParameters() as typeof endPayload;
	});

	const item = dragLifecycleAdvancedTablar.getItems()[0];
	await pressKey(item, " "); // pickup
	assert.ok(dragStateOf(dragLifecycleAdvancedTablar), "Drag state set");
	await pressKey(item, "Escape"); // cancel

	assert.ok(endPayload, "dragEnd fired on cancel");
	assert.strictEqual(endPayload!.draggedItem, item, "dragEnd carries the cancelled item");
	assert.notOk(dragStateOf(dragLifecycleAdvancedTablar), "Drag state cleared");
});

QUnit.test(
	"dragStart and dragEnd payloads carry the originating native event polymorphically",
	async (assert: Assert) => {
		// Keyboard pickup / Escape -> browserEvent is the originating
		// KeyboardEvent. Mouse paths would deliver a DragEvent here
		// (covered by the mouse-drag pixel-mapping suite).
		dragLifecycleAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1 })],
		});
		dragLifecycleAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let startPayload: { browserEvent: unknown } | undefined;
		let endPayload: { browserEvent: unknown } | undefined;
		dragLifecycleAdvancedTablar.attachDragStart((e) => {
			startPayload = e.getParameters() as typeof startPayload;
		});
		dragLifecycleAdvancedTablar.attachDragEnd((e) => {
			endPayload = e.getParameters() as typeof endPayload;
		});

		const item = dragLifecycleAdvancedTablar.getItems()[0];
		await pressKey(item, " ");
		await pressKey(item, "Escape");

		assert.ok(
			startPayload!.browserEvent instanceof KeyboardEvent,
			"Keyboard dragStart browserEvent is the originating KeyboardEvent",
		);
		assert.ok(
			endPayload!.browserEvent instanceof KeyboardEvent,
			"Keyboard dragEnd browserEvent is the Escape KeyboardEvent",
		);
	},
);

// ============================================================
// Module: AdvancedTablar - keys from nested controls
// ============================================================

let nestedKeysAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - keys from nested controls", {
	afterEach: () => {
		if (nestedKeysAdvancedTablar && !nestedKeysAdvancedTablar.isDestroyed())
			nestedKeysAdvancedTablar.destroy();
		nestedKeysAdvancedTablar = undefined;
	},
});

QUnit.test(
	"keys typed into a header or item-content control stay with that control",
	async (assert: Assert) => {
		const headerInput = new Input();
		const contentInput = new Input();
		nestedKeysAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 1,
			dragDropEnabled: true,
			resizeEnabled: true,
			header: [headerInput],
			items: [
				createItem({ key: "a", column: 1, row: 1, content: [contentInput] }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		nestedKeysAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const keys: KeyboardEventInit[] = [
			{ key: "r" },
			{ key: " " },
			{ key: " ", shiftKey: true },
			{ key: "ArrowRight" },
			{ key: "ArrowLeft" },
			{ key: "ArrowDown" },
			{ key: "ArrowUp" },
			{ key: "Home" },
			{ key: "End" },
		];
		for (const [name, input] of [
			["header", headerInput],
			["content", contentInput],
		] as const) {
			const inner = input.getFocusDomRef() as HTMLElement;
			for (const init of keys) {
				inner.focus();
				const event = new KeyboardEvent("keydown", {
					bubbles: true,
					cancelable: true,
					...init,
				});
				inner.dispatchEvent(event);
				const label = `${name} input, key "${init.key}"${init.shiftKey ? " + Shift" : ""}`;
				assert.notOk(event.defaultPrevented, `${label}: default action kept`);
				assert.strictEqual(document.activeElement, inner, `${label}: focus stays`);
			}
		}
		await nextUIUpdate();

		assert.strictEqual(nestedKeysAdvancedTablar.getItems()[0].getRotation(), 0, "no rotation");
		assert.notOk(dragStateOf(nestedKeysAdvancedTablar), "no keyboard drag picked up");
		assert.notOk(
			(nestedKeysAdvancedTablar as unknown as { _keyboardResizeState: object | undefined })
				._keyboardResizeState,
			"no keyboard resize entered",
		);
	},
);

QUnit.test(
	"R with Ctrl, Cmd or Alt on a focused cell is left to the browser",
	async (assert: Assert) => {
		nestedKeysAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 3,
			items: [createItem({ key: "a", column: 1, row: 1 })],
		});
		nestedKeysAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const item = nestedKeysAdvancedTablar.getItems()[0];
		const cell = item.getDomRef() as HTMLElement;
		cell.focus();
		for (const modifier of ["ctrlKey", "metaKey", "altKey"] as const) {
			const event = new KeyboardEvent("keydown", {
				key: "r",
				bubbles: true,
				cancelable: true,
				[modifier]: true,
			});
			cell.dispatchEvent(event);
			assert.notOk(event.defaultPrevented, `${modifier}: default action (e.g. reload) kept`);
		}
		await nextUIUpdate();
		assert.strictEqual(item.getRotation(), 0, "item not rotated");
	},
);

// ============================================================
// Module: AdvancedTablar - swap displacement animation
// ============================================================
let animAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - swap displacement animation", {
	afterEach: () => {
		if (animAdvancedTablar && !animAdvancedTablar.isDestroyed()) animAdvancedTablar.destroy();
		animAdvancedTablar = undefined;
	},
});

async function performKeyboardSwap(
	draggedItem: AdvancedTablarItem,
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
	animAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1 }),
			createItem({ key: "b", column: 2, row: 1 }),
		],
	});
	animAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a, b] = animAdvancedTablar.getItems();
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
		animAdvancedTablar = createAdvancedTablar({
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
		animAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = animAdvancedTablar.getItems();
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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(ControlBehavior, "getAnimationMode").returns("none");
		animAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		animAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = animAdvancedTablar.getItems();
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
	animAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1 })],
	});
	animAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a] = animAdvancedTablar.getItems();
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
		animAdvancedTablar = createAdvancedTablar({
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
		animAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b, c] = animAdvancedTablar.getItems();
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

QUnit.test("destroy cancels in-flight swap animations", async (assert: Assert) => {
	animAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 2,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1 }),
			createItem({ key: "b", column: 2, row: 1 }),
		],
	});
	animAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const [a] = animAdvancedTablar.getItems();
	await performKeyboardSwap(a, ["ArrowRight"]);

	const [bAnim] = getSwapAnimations(animAdvancedTablar.getItems()[1].getDomRef() as HTMLElement);
	assert.ok(bAnim, "swap animation in flight before destroy");
	animAdvancedTablar.destroy();
	assert.strictEqual(bAnim.playState, "idle", "destroy cancelled the swap animation");
});

// ============================================================
// Module: AdvancedTablar - mouse drag pixel-to-cell mapping (regression)
// ============================================================
//
// Regression suite for the bug where calculatePosition assumed uniform tracks
// (containerWidth / cols), producing wrong target cells whenever cellWidth was
// fixed-size (e.g. "8rem"), "auto", or any non-1fr value where the grid did
// not exactly fill its container. Mouse drag would map cursor to the wrong
// column; keyboard drag was unaffected because it operates on logical grid
// coordinates without any pixel math.
//
// These tests render a real AdvancedTablar at various sizings and verify the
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
const mouseMappingInternals = (t: InstanceType<typeof AdvancedTablar>): MouseMappingInternals =>
	t as unknown as MouseMappingInternals;

function calcCellAtClientPoint(
	t: InstanceType<typeof AdvancedTablar>,
	clientX: number,
	clientY: number,
): { column: number; row: number } {
	// Runtime pixel-to-cell math reads from the inner `.ui5MiscUtilAdvancedTablar__grid`
	// element, not the outer control DOM (which is a flex wrapper around header + shell).
	// Mirror that here so the test exercises the same lookup path.
	const root = t.getDomRef() as HTMLElement;
	const grid = root.querySelector(".ui5MiscUtilAdvancedTablar__grid") as HTMLElement;
	const rect = grid.getBoundingClientRect();
	const tracks = mouseMappingInternals(t)._readGridTracks(grid);
	// Mirror the chain in _onDragStart / _onDragOver / _onDrop.
	return AdvancedTablarGridHelper.calculatePosition(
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

let mouseMapAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - mouse drag pixel-to-cell mapping (regression)", {
	afterEach: () => {
		if (mouseMapAdvancedTablar && !mouseMapAdvancedTablar.isDestroyed())
			mouseMapAdvancedTablar.destroy();
		mouseMapAdvancedTablar = undefined;
	},
});

QUnit.test(
	"fixed cellWidth in wide container: cursor over col 4 reports col 4",
	async (assert: Assert) => {
		// The exact demo scenario: 4 cols of 8rem in a wide playground area.
		// Old uniform math would split the container width by 4 and place a
		// cursor over col 4's actual pixel range into col 2 or 3.
		mouseMapAdvancedTablar = createAdvancedTablar({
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
		mouseMapAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const b = mouseMapAdvancedTablar
			.getItems()
			.find((i) => i.getKey() === "b") as AdvancedTablarItem;
		const bRect = (b.getDomRef() as HTMLElement).getBoundingClientRect();
		const cell = calcCellAtClientPoint(mouseMapAdvancedTablar, bRect.left + 10, bRect.top + 10);
		assert.deepEqual(cell, { column: 4, row: 1 }, "Cursor inside b maps to col 4 row 1");
	},
);

QUnit.test(
	"default cellWidth (1fr): cursor mapping correct across all columns",
	async (assert: Assert) => {
		mouseMapAdvancedTablar = createAdvancedTablar({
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
		mouseMapAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapAdvancedTablar.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapAdvancedTablar,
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
		mouseMapAdvancedTablar = createAdvancedTablar({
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
		mouseMapAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapAdvancedTablar.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapAdvancedTablar,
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
		mouseMapAdvancedTablar = createAdvancedTablar({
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
		mouseMapAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		for (const item of mouseMapAdvancedTablar.getItems()) {
			const r = (item.getDomRef() as HTMLElement).getBoundingClientRect();
			const cell = calcCellAtClientPoint(
				mouseMapAdvancedTablar,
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

QUnit.test("a drop released outside the grid tracks commits nothing", async (assert: Assert) => {
	// The drag-over path hides the indicator outside the tracks; the drop
	// must agree instead of clamping the pointer to the nearest edge cell.
	mouseMapAdvancedTablar = createAdvancedTablar({
		columns: 3,
		rows: 3,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
		title: "HU-001",
		dragDropEnabled: true,
		items: [createItem({ key: "a", column: 2, row: 3 })],
	});
	mouseMapAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const t = mouseMapAdvancedTablar;
	const [a] = t.getItems();
	let dropEvents = 0;
	t.attachDropRequested(() => {
		dropEvents++;
	});
	t.attachDrop(() => {
		dropEvents++;
	});

	const grid = t.getDomRef("grid") as HTMLElement;
	const gridRect = grid.getBoundingClientRect();
	const cellRect = (a.getDomRef() as HTMLElement).getBoundingClientRect();
	const tracks = mouseMappingInternals(t)._readGridTracks(grid);
	const internals = t as unknown as {
		_onDrop(event: { getParameter(name: string): unknown }): void;
	};
	const outside = [
		{ label: "above the grid (over the header)", x: cellRect.left + 5, y: gridRect.top - 5 },
		{ label: "right of the fixed-size tracks", x: gridRect.left + 200, y: cellRect.top + 5 },
	];
	for (const { label, x, y } of outside) {
		const complexData: Record<string, unknown> = {
			advancedtablarStartPos: { column: 2, row: 3 },
			advancedtablarGridTracks: tracks,
		};
		internals._onDrop({
			getParameter(name: string): unknown {
				if (name === "dragSession")
					return { getComplexData: (key: string) => complexData[key] };
				if (name === "browserEvent") return { clientX: x, clientY: y };
				if (name === "draggedControl") return a;
				return undefined;
			},
		});
		assert.strictEqual(dropEvents, 0, `${label}: no dropRequested / drop`);
		assert.strictEqual(`${a.getColumn()},${a.getRow()}`, "2,3", `${label}: item not moved`);
	}
});

// ============================================================
// Module: AdvancedTablar - mouse drag across controls
// ============================================================

QUnit.module("AdvancedTablar - mouse drag across controls");

QUnit.test(
	"an item dragged out of one AdvancedTablar is not dropped into another",
	async (assert: Assert) => {
		const settings = (key: string): $AdvancedTablarSettings => ({
			columns: 3,
			rows: 1,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			items: [createItem({ key, column: 1, row: 1 })],
		});
		const source = createAdvancedTablar(settings("a"));
		const target = createAdvancedTablar(settings("b"));
		source.placeAt("qunit-fixture");
		target.placeAt("qunit-fixture");
		await nextUIUpdate();

		let targetDropEvents = 0;
		target.attachDropRequested(() => {
			targetDropEvents++;
		});
		target.attachDrop(() => {
			targetDropEvents++;
		});

		const [a] = source.getItems();
		const aDom = a.getDomRef() as HTMLElement;
		const aRect = aDom.getBoundingClientRect();
		const targetGrid = target.getDomRef("grid") as HTMLElement;
		const targetRect = targetGrid.getBoundingClientRect();
		const dataTransfer = new DataTransfer();
		const drag = (el: Element, type: string, x: number, y: number): void => {
			el.dispatchEvent(
				new DragEvent(type, {
					bubbles: true,
					cancelable: true,
					dataTransfer,
					clientX: x,
					clientY: y,
				}),
			);
		};
		drag(aDom, "dragstart", aRect.left + 5, aRect.top + 5);
		drag(targetGrid, "dragenter", targetRect.left + 150, targetRect.top + 5);
		drag(targetGrid, "dragover", targetRect.left + 150, targetRect.top + 5);
		drag(targetGrid, "drop", targetRect.left + 150, targetRect.top + 5);
		drag(aDom, "dragend", targetRect.left + 150, targetRect.top + 5);
		await nextUIUpdate();

		assert.strictEqual(targetDropEvents, 0, "the other AdvancedTablar did not handle the drop");
		assert.strictEqual(a.getColumn(), 1, "the dragged item kept its column");

		// Same simulated sequence within the source still drops.
		const sourceGrid = source.getDomRef("grid") as HTMLElement;
		const sourceRect = sourceGrid.getBoundingClientRect();
		drag(aDom, "dragstart", aRect.left + 5, aRect.top + 5);
		drag(sourceGrid, "dragenter", sourceRect.left + 150, sourceRect.top + 5);
		drag(sourceGrid, "dragover", sourceRect.left + 150, sourceRect.top + 5);
		drag(sourceGrid, "drop", sourceRect.left + 150, sourceRect.top + 5);
		drag(aDom, "dragend", sourceRect.left + 150, sourceRect.top + 5);
		await nextUIUpdate();
		assert.strictEqual(a.getColumn(), 3, "a drop within the source moves the item");
		source.destroy();
		target.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - swapMode (single vs multi)
// ============================================================
let swapModeAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - swapMode", {
	afterEach: () => {
		if (swapModeAdvancedTablar && !swapModeAdvancedTablar.isDestroyed())
			swapModeAdvancedTablar.destroy();
		swapModeAdvancedTablar = undefined;
	},
});

QUnit.test("default swapMode is Single", (assert: Assert) => {
	swapModeAdvancedTablar = createAdvancedTablar();
	assert.strictEqual(swapModeAdvancedTablar.getSwapMode(), "Single", "Default swapMode = Single");
});

QUnit.test(
	"swapMode=Single: N=1 collision still produces a single-item swap",
	async (assert: Assert) => {
		swapModeAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 1,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1 }),
				createItem({ key: "b", column: 2, row: 1 }),
			],
		});
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [a, b] = swapModeAdvancedTablar.getItems();
		await performKeyboardSwap(a, ["ArrowRight"]);

		assert.strictEqual(a.getColumn(), 2, "a moved to b's old cell");
		assert.strictEqual(b.getColumn(), 1, "b displaced to a's source");
	},
);

QUnit.test(
	"swapMode=Single: N=2 collision is blocked (drop does not commit)",
	async (assert: Assert) => {
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeAdvancedTablar.getItems();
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
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeAdvancedTablar.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 3, "Dragged landed at col 3");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");
		const newCells = new Set([
			`${a.getColumn()},${a.getRow()}`,
			`${b.getColumn()},${b.getRow()}`,
		]);
		assert.deepEqual(
			Array.from(newCells).toSorted(),
			["1,1", "2,1"],
			"Displaced items relocated into the vacated source area",
		);
	},
);

QUnit.test(
	"swapMode=Multi + Strict: blocked when displaced items cannot tile into source",
	async (assert: Assert) => {
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeAdvancedTablar.getItems();
		// Move dragged 4x1 down into row 2; would need to displace a and b into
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
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload: AdvancedTablar$DropRequestedEventParameters | undefined;
		swapModeAdvancedTablar.attachDropRequested((evt: AdvancedTablar$DropRequestedEvent) => {
			payload = evt.getParameters();
		});

		const [d] = swapModeAdvancedTablar.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.ok(payload, "dropRequested fired");
		assert.strictEqual(payload!.action, "swap", "Action is swap");
		const placements = payload!.displacedPlacements as DisplacementPlacement[];
		assert.strictEqual(placements.length, 2, "Two placements reported");
		const keys = placements.map((p) => p.item.getKey()).toSorted();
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
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeAdvancedTablar.getItems();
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
		].toSorted();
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
		// into the vacated source rect (cols 2-3 row 1); exact fit, swap commits.
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeAdvancedTablar.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged column unchanged");
		assert.strictEqual(d.getRow(), 1, "Dragged row unchanged");
		const cells = [
			`${a.getColumn()},${a.getRow()}`,
			`${b.getColumn()},${b.getRow()}`,
		].toSorted();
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
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeAdvancedTablar.getItems();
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
		// One 1x1 occupant at (1,2) -> N=1 single-swap.
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a] = swapModeAdvancedTablar.getItems();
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
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d, a, b] = swapModeAdvancedTablar.getItems();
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
		// and exceeds physical bounds. Method early-returns: no tentativeRotation
		// advance, no indicator update, dragged's persisted state is unchanged.
		swapModeAdvancedTablar = createAdvancedTablar({
			columns: 2,
			rows: 3,
			dragDropEnabled: true,
			items: [createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 3 })],
		});
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d] = swapModeAdvancedTablar.getItems();
		let dropResult: AdvancedTablarDragResult | undefined;
		swapModeAdvancedTablar.attachDrop((e) => {
			dropResult = e.getParameter("result") as AdvancedTablarDragResult;
		});
		await performKeyboardSwap(d, ["r"]);

		assert.ok(dropResult?.success, "Drop committed in the unrotated orientation");
		assert.strictEqual(d.getRotation(), 0, "Rotation unchanged");
		assert.strictEqual(d.getColumn(), 1, "OOB rotation did not commit (column)");
		assert.strictEqual(d.getRow(), 1, "OOB rotation did not commit (row)");
		assert.strictEqual(d.getColumnSpan(), 1, "Spans unchanged (column)");
		assert.strictEqual(d.getRowSpan(), 3, "Spans unchanged (row)");
	},
);

QUnit.test(
	"rotation: an out-of-bounds footprint is refused under every control rotation",
	async (assert: Assert) => {
		// Each item's rotated footprint overflows the logical grid by one
		// cell. Under control rotation the overflow maps to a physical start
		// <= 0, so a check on the far physical edges alone would miss it.
		const cases: { rotation: Rotation; item: $AdvancedTablarItemSettings }[] = [
			{ rotation: 90, item: { key: "d", column: 1, row: 3, columnSpan: 2, rowSpan: 1 } },
			{ rotation: 180, item: { key: "d", column: 3, row: 1, columnSpan: 1, rowSpan: 2 } },
			{ rotation: 270, item: { key: "d", column: 3, row: 1, columnSpan: 1, rowSpan: 2 } },
		];
		for (const { rotation, item } of cases) {
			const t = createAdvancedTablar({
				columns: 3,
				rows: 3,
				rotation,
				placementMode: "Strict",
				dragDropEnabled: true,
				items: [createItem(item)],
			});
			t.placeAt("qunit-fixture");
			await nextUIUpdate();

			const [d] = t.getItems();
			await pressKey(d, " ");
			await pressKey(d, "r");
			assert.strictEqual(
				dragInternals(t)._keyboardDragState?.tentativeRotation,
				0,
				`rotation ${rotation}: tentative rotation refused`,
			);
			await pressKey(d, " ");
			assert.strictEqual(d.getRotation(), 0, `rotation ${rotation}: item rotation unchanged`);
			assert.strictEqual(
				`${d.getColumn()},${d.getRow()}`,
				`${item.column},${item.row}`,
				`rotation ${rotation}: item position unchanged`,
			);
			t.destroy();
		}
	},
);

QUnit.test(
	"rotation: a keyboard drop that rotates without moving re-renders the rotated footprint",
	async (assert: Assert) => {
		swapModeAdvancedTablar = createAdvancedTablar({
			columns: 3,
			rows: 3,
			dragDropEnabled: true,
			items: [createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 })],
		});
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		const [d] = swapModeAdvancedTablar.getItems();
		await performKeyboardSwap(d, ["r"]);

		assert.strictEqual(d.getRotation(), 90, "Rotation committed");
		const cell = d.getDomRef() as HTMLElement;
		assert.strictEqual(cell.style.gridColumn, "1 / span 1", "Cell rendered 1 column wide");
		assert.strictEqual(cell.style.gridRow, "1 / span 2", "Cell rendered 2 rows tall");
	},
);

QUnit.test(
	"dropRequested preventDefault blocks multi-item swap from committing",
	async (assert: Assert) => {
		swapModeAdvancedTablar = createAdvancedTablar({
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
		swapModeAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		swapModeAdvancedTablar.attachDropRequested((evt: AdvancedTablar$DropRequestedEvent) => {
			evt.preventDefault();
		});

		const [d, a, b] = swapModeAdvancedTablar.getItems();
		await performKeyboardSwap(d, ["ArrowRight", "ArrowRight"]);

		assert.strictEqual(d.getColumn(), 1, "Dragged did not move");
		assert.strictEqual(a.getColumn(), 3, "a did not move");
		assert.strictEqual(b.getColumn(), 4, "b did not move");
	},
);

interface AdvancedTablarResolveDropInternals {
	_resolveDropAction(
		draggedItem: AdvancedTablarItem,
		targetCol: number,
		targetRow: number,
		draggedSpans: { columnSpan: number; rowSpan: number },
		targetParent?: AdvancedTablarItem | null,
	): {
		action: DropAction;
		occupyingItems: AdvancedTablarItem[];
		displacedPlacements: DisplacementPlacement[];
		targetParent: AdvancedTablarItem | null;
	};
}
const resolveDropInternals = (
	t: InstanceType<typeof AdvancedTablar>,
): AdvancedTablarResolveDropInternals => t as unknown as AdvancedTablarResolveDropInternals;

QUnit.test(
	"regression: out-of-bounds drop target with empty occupyingItems stays blocked (not silent swap with 0 displacements)",
	(assert: Assert) => {
		// Reproducer for a bug where mouse-drag could produce targetCol=0 after
		// grab-offset arithmetic. checkCollision short-circuits out-of-bounds to
		// occupyingItems=[], and findMultiItemDisplacement returns [] for empty
		// input; the Multi branch previously treated that as a successful swap,
		// committing the dragged item to the invalid target coordinate.
		const d = createItem({ key: "d", column: 2, row: 1, columnSpan: 2, rowSpan: 1 });
		const a = createItem({ key: "a", column: 1, row: 1 });
		swapModeAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			items: [d, a],
		});

		const resolved = resolveDropInternals(swapModeAdvancedTablar)._resolveDropAction(d, 0, 1, {
			columnSpan: 2,
			rowSpan: 1,
		});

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
		swapModeAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Multi",
			placementMode: "NearestFit",
			dropFilter: () => false,
			items: [d, a, b],
		});

		const resolved = resolveDropInternals(swapModeAdvancedTablar)._resolveDropAction(d, 3, 1, {
			columnSpan: 2,
			rowSpan: 1,
		});

		assert.strictEqual(resolved.action, "blocked", "Filter demoted swap → blocked");
		assert.deepEqual(
			resolved.displacedPlacements,
			[],
			"displacedPlacements cleared when action is not swap",
		);
		assert.deepEqual(
			resolved.occupyingItems.map((it) => it.getKey()).toSorted(),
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
			item: AdvancedTablarItem;
			column: number;
			row: number;
			occupyingItems: AdvancedTablarItem[];
			displacedPlacements: DisplacementPlacement[];
		}[] = [];
		swapModeAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: false,
			dropFilter: (
				item: AdvancedTablarItem,
				column: number,
				row: number,
				occupyingItems: AdvancedTablarItem[],
				displacedPlacements: DisplacementPlacement[],
			) => {
				calls.push({ item, column, row, occupyingItems, displacedPlacements });
				return true;
			},
			items: [d],
		});

		resolveDropInternals(swapModeAdvancedTablar)._resolveDropAction(d, 3, 2, {
			columnSpan: 1,
			rowSpan: 1,
		});

		assert.strictEqual(calls.length, 1, "dropFilter invoked once");
		assert.strictEqual(calls[0].item, d, "First arg is the dragged AdvancedTablarItem");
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
			occupyingItems: AdvancedTablarItem[];
			displacedPlacements: DisplacementPlacement[];
		}[] = [];
		swapModeAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 2,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Single",
			dropFilter: (
				_item: AdvancedTablarItem,
				_column: number,
				_row: number,
				occupyingItems: AdvancedTablarItem[],
				displacedPlacements: DisplacementPlacement[],
			) => {
				calls.push({ occupyingItems, displacedPlacements });
				return true;
			},
			items: [d, occ],
		});

		resolveDropInternals(swapModeAdvancedTablar)._resolveDropAction(d, 3, 1, {
			columnSpan: 1,
			rowSpan: 1,
		});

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

QUnit.module("AdvancedTablar - findNearestFreePosition");

QUnit.test("returns the anchor cell itself when it is free", (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const advancedtablar = createAdvancedTablar({ columns: 4, rows: 3, items: [a] });
	const spot = advancedtablar.findNearestFreePosition(3, 2, 1, 1);
	assert.deepEqual(spot, { column: 3, row: 2 }, "Free anchor returned unchanged");
});

QUnit.test("returns the nearest free cell when the anchor is occupied", (assert: Assert) => {
	const a = createItem({ key: "a", column: 2, row: 2 });
	const advancedtablar = createAdvancedTablar({ columns: 4, rows: 3, items: [a] });
	const spot = advancedtablar.findNearestFreePosition(2, 2, 1, 1);
	assert.ok(spot !== null, "A nearby free spot exists");
	assert.notDeepEqual(spot, { column: 2, row: 2 }, "Did not return the occupied anchor");
});

QUnit.test("excludeId lets the item's own footprint be ignored", (assert: Assert) => {
	const a = createItem({ key: "a", column: 2, row: 2 });
	const advancedtablar = createAdvancedTablar({ columns: 2, rows: 2, items: [a] });
	// Grid is 2x2 and "a" occupies one cell; without excludeId, the anchor at
	// (2,2) is blocked by `a` itself. With excludeId, the anchor is free.
	const withoutExclude = advancedtablar.findNearestFreePosition(2, 2, 1, 1);
	const withExclude = advancedtablar.findNearestFreePosition(2, 2, 1, 1, a.getId());
	assert.notDeepEqual(withoutExclude, { column: 2, row: 2 }, "Anchor blocked without exclude");
	assert.deepEqual(
		withExclude,
		{ column: 2, row: 2 },
		"Anchor free once item is excluded from the scan",
	);
});

QUnit.test("returns null when no cell in the grid fits the rectangle", (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const advancedtablar = createAdvancedTablar({ columns: 2, rows: 2, items: [a] });
	const spot = advancedtablar.findNearestFreePosition(1, 1, 2, 2);
	assert.strictEqual(spot, null, "No 2x2 fit on a 2x2 grid with an item present");
});
QUnit.module("AdvancedTablar design");

QUnit.test("design property emits the expected modifier class", async (assert: Assert) => {
	const t = createAdvancedTablar({ design: "Blue" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = () =>
		t.getDomRef()!.querySelector(".ui5MiscUtilAdvancedTablar__shell") as HTMLElement;
	assert.ok(
		shell().classList.contains("ui5MiscUtilAdvancedTablar__shell--design-blue"),
		"Blue variant class present on shell",
	);
	t.setDesign("Red");
	await nextUIUpdate();
	assert.ok(
		shell().classList.contains("ui5MiscUtilAdvancedTablar__shell--design-red"),
		"Red variant class present on shell after setDesign",
	);
	assert.notOk(
		shell().classList.contains("ui5MiscUtilAdvancedTablar__shell--design-blue"),
		"Blue variant class removed after switching to Red",
	);
	t.destroy();
});

QUnit.test("design=None sets border: 0 on the shell", async (assert: Assert) => {
	const t = createAdvancedTablar({ design: "None" });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const shell = t.getDomRef()!.querySelector(".ui5MiscUtilAdvancedTablar__shell") as HTMLElement;
	const style = window.getComputedStyle(shell);
	assert.strictEqual(style.borderTopWidth, "0px", "border-top-width is 0 for None");
	assert.strictEqual(style.borderRightWidth, "0px", "border-right-width is 0 for None");
	assert.strictEqual(style.borderBottomWidth, "0px", "border-bottom-width is 0 for None");
	assert.strictEqual(style.borderLeftWidth, "0px", "border-left-width is 0 for None");
	t.destroy();
});

// Regression: the nested-cell rule is a descendant selector, so it
// outranks the single-class state modifiers. It used to set `border-color`
// directly, which meant a nested cell painted its state background with a
// neutral border - the state styling contract silently stopped applying
// one level down.
QUnit.test("state border survives inside a container's inner grid", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const nested = createItem({ key: "nested", column: 1, row: 1, state: "error" });
	const root = createItem({ key: "root", column: 3, row: 1, state: "error" });
	const t = createAdvancedTablar({ columns: 4, rows: 3, items: [container, nested, root] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	nested.setStackParentKey(container.getKey());
	await nextUIUpdate();

	const borderOf = (item: AdvancedTablarItem): string =>
		window.getComputedStyle(item.getDomRef() as HTMLElement).borderTopColor;

	assert.strictEqual(
		borderOf(nested),
		borderOf(root),
		"A nested error cell borders the same as a root error cell",
	);
	t.destroy();
});

QUnit.module("AdvancedTablar - corner shape");

QUnit.test("default cornerShape is Rounded - no --sharp class on shell", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 2,
		rows: 1,
		items: [createItem({ key: "A", column: 1, row: 1 })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const dom = t.getDomRef() as HTMLElement;
	assert.notOk(
		dom.classList.contains("ui5MiscUtilAdvancedTablar--sharp"),
		"shell has no --sharp class by default",
	);
	const cell = dom.querySelector('[data-advancedtablar-key="A"]') as HTMLElement;
	assert.notOk(
		cell.classList.contains("ui5MiscUtilAdvancedTablarCell--sharp"),
		"cell has no --sharp class by default",
	);
	t.destroy();
});

QUnit.test(
	"cornerShape=Sharp adds --sharp class to shell and every cell",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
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
		assert.ok(
			dom.classList.contains("ui5MiscUtilAdvancedTablar--sharp"),
			"shell carries --sharp",
		);
		const cells = dom.querySelectorAll("[data-advancedtablar-key]");
		assert.strictEqual(cells.length, 2);
		cells.forEach((c) =>
			assert.ok(
				c.classList.contains("ui5MiscUtilAdvancedTablarCell--sharp"),
				`cell ${c.getAttribute("data-advancedtablar-key")} has --sharp`,
			),
		);
		t.destroy();
	},
);

function makeCheckPlacementAdvancedTablar() {
	return createAdvancedTablar({
		columns: 4,
		rows: 3,
		items: [
			createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			createItem({ key: "b", column: 3, row: 2, columnSpan: 1, rowSpan: 2 }),
		],
	});
}

QUnit.module("AdvancedTablar - checkPlacement");

QUnit.test("fits in empty cell", (assert: Assert) => {
	const advancedtablar = makeCheckPlacementAdvancedTablar();
	const result = advancedtablar.checkPlacement(1, 3, 1, 1);
	assert.ok(result.fits, "empty cell fits");
	assert.deepEqual(result.collidingItems, [], "no colliding items");
	advancedtablar.destroy();
});

QUnit.test("reports colliding item", (assert: Assert) => {
	const advancedtablar = makeCheckPlacementAdvancedTablar();
	const result = advancedtablar.checkPlacement(1, 1, 1, 1);
	assert.notOk(result.fits, "collision detected");
	assert.strictEqual(result.collidingItems.length, 1, "one colliding item");
	assert.strictEqual(result.collidingItems[0].getKey(), "a", "correct item reported");
	advancedtablar.destroy();
});

QUnit.test("reports multiple colliding items", (assert: Assert) => {
	const advancedtablar = makeCheckPlacementAdvancedTablar();
	const result = advancedtablar.checkPlacement(1, 1, 4, 3);
	assert.notOk(result.fits, "spans collide");
	assert.strictEqual(result.collidingItems.length, 2, "both items reported");
	advancedtablar.destroy();
});

QUnit.test("excludeId ignores self at target", (assert: Assert) => {
	const advancedtablar = makeCheckPlacementAdvancedTablar();
	const a = advancedtablar.getItems()[0];
	const result = advancedtablar.checkPlacement(1, 1, 2, 1, a.getId());
	assert.ok(result.fits, "item does not collide with its own position when excluded");
	advancedtablar.destroy();
});

QUnit.test("out-of-bounds returns fits=false with empty list", (assert: Assert) => {
	const advancedtablar = makeCheckPlacementAdvancedTablar();
	const belowOne = advancedtablar.checkPlacement(0, 1, 1, 1);
	assert.notOk(belowOne.fits, "column below 1 blocked");
	assert.deepEqual(belowOne.collidingItems, [], "no items listed for out-of-bounds");

	const exceedsCols = advancedtablar.checkPlacement(4, 1, 2, 1);
	assert.notOk(exceedsCols.fits, "span exceeds columns blocked");
	assert.deepEqual(exceedsCols.collidingItems, [], "no items listed");

	const rowBelowOne = advancedtablar.checkPlacement(1, 0, 1, 1);
	assert.notOk(rowBelowOne.fits, "row below 1 blocked");
	assert.deepEqual(rowBelowOne.collidingItems, [], "no items listed for row out-of-bounds");

	const exceedsRows = advancedtablar.checkPlacement(1, 3, 1, 2);
	assert.notOk(exceedsRows.fits, "row+rowSpan exceeds grid height blocked");
	assert.deepEqual(exceedsRows.collidingItems, [], "no items listed for row overflow");
	advancedtablar.destroy();
});

QUnit.test(
	"rotation-invariant: same logical coords return same result at all rotations",
	(assert: Assert) => {
		const advancedtablar = makeCheckPlacementAdvancedTablar();
		const baseline = advancedtablar.checkPlacement(3, 2, 1, 1);
		for (const rot of [90, 180, 270] as const) {
			advancedtablar.setRotation(rot);
			const result = advancedtablar.checkPlacement(3, 2, 1, 1);
			assert.strictEqual(result.fits, baseline.fits, `fits stable at rotation ${rot}`);
			assert.strictEqual(
				result.collidingItems.length,
				baseline.collidingItems.length,
				`collidingItems count stable at rotation ${rot}`,
			);
		}
		advancedtablar.destroy();
	},
);

QUnit.test("empty grid: any in-bounds rectangle fits", (assert: Assert) => {
	const advancedtablar = createAdvancedTablar({ columns: 4, rows: 3 });
	const r1 = advancedtablar.checkPlacement(1, 1, 1, 1);
	assert.ok(r1.fits, "1x1 in empty grid fits");
	assert.deepEqual(r1.collidingItems, [], "no items to collide with");

	const r2 = advancedtablar.checkPlacement(1, 1, 4, 3);
	assert.ok(r2.fits, "grid-filling span in empty grid fits");
	assert.deepEqual(r2.collidingItems, [], "still no collisions");

	advancedtablar.destroy();
});

QUnit.test("does not mutate control state", (assert: Assert) => {
	const advancedtablar = makeCheckPlacementAdvancedTablar();
	const snapshot = () =>
		advancedtablar.getItems().map((it) => ({
			key: it.getKey(),
			col: it.getColumn(),
			row: it.getRow(),
			cs: it.getColumnSpan(),
			rs: it.getRowSpan(),
		}));
	const before = snapshot();
	advancedtablar.checkPlacement(1, 1, 1, 1);
	advancedtablar.checkPlacement(3, 2, 1, 1, advancedtablar.getItems()[1].getId());
	assert.deepEqual(snapshot(), before, "item positions and spans unchanged");
	advancedtablar.destroy();
});

// ============================================================
// Module: AdvancedTablarItem - locked property
// ============================================================
QUnit.module("AdvancedTablarItem - locked property");

QUnit.test("defaults to false", (assert: Assert) => {
	const item = createItem();
	assert.strictEqual(item.getLocked(), false, "default is false");
	item.destroy();
});

QUnit.test("renders --locked class when locked=true", async (assert: Assert) => {
	const item = createItem({ key: "x", column: 1, row: 1, locked: true });
	const advancedtablar = createAdvancedTablar({ columns: 2, rows: 2, items: [item] });
	advancedtablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const dom = item.getDomRef() as HTMLElement | null;
	assert.ok(dom, "item is rendered");
	assert.ok(
		dom!.classList.contains("ui5MiscUtilAdvancedTablarCell--locked"),
		"locked class present",
	);

	item.setLocked(false);
	await nextUIUpdate();
	assert.notOk(
		item.getDomRef()!.classList.contains("ui5MiscUtilAdvancedTablarCell--locked"),
		"class removed when unlocked",
	);

	advancedtablar.destroy();
});

// ============================================================
QUnit.module("AdvancedTablar - locked keyboard drag");

QUnit.test("locked item: keyboard Space does not start a drag", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, locked: true });
	const advancedtablar = createAdvancedTablar({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	advancedtablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	await pressKey(item, " ");

	assert.strictEqual(dragStateOf(advancedtablar), undefined, "keyboard drag never entered");

	advancedtablar.destroy();
});

// ============================================================
// Module: AdvancedTablar - locked swap target
// ============================================================
QUnit.module("AdvancedTablar - locked swap target");

QUnit.test(
	"locked item: _findSwapPosition returns null when target is locked",
	(assert: Assert) => {
		const a = createItem({ key: "a", column: 1, row: 1 });
		const b = createItem({ key: "b", column: 2, row: 1, locked: true });
		const advancedtablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [a, b],
			swapMode: "Single",
		});

		const swapResult = swapInternals(advancedtablar)._findSwapPosition(
			a.getId(),
			1,
			1,
			2,
			1,
			b,
			1,
			1,
			rootFrame(advancedtablar),
		);

		assert.strictEqual(swapResult, null, "_findSwapPosition returns null for locked target");

		// Inverse sanity: same call with b unlocked returns a valid position.
		b.setLocked(false);
		const swapResultUnlocked = swapInternals(advancedtablar)._findSwapPosition(
			a.getId(),
			1,
			1,
			2,
			1,
			b,
			1,
			1,
			rootFrame(advancedtablar),
		);
		assert.notStrictEqual(
			swapResultUnlocked,
			null,
			"_findSwapPosition returns a position for unlocked target",
		);

		advancedtablar.destroy();
	},
);

QUnit.test("swap onto locked item: _resolveDropAction returns blocked", (assert: Assert) => {
	// The AdvancedTablar keyboard-drop path short-circuits when indicatorState="blocked"
	// and does NOT fire the drop event in that case (it only announces via a11y).
	// The closest accessible entry point that verifies the locked-target gate is
	// _resolveDropAction, which both keyboard and mouse drop paths call to determine
	// whether a swap is legal before committing.
	const a = createItem({ key: "a", column: 1, row: 1 });
	const b = createItem({ key: "b", column: 2, row: 1, locked: true });
	const advancedtablar = createAdvancedTablar({
		columns: 4,
		rows: 3,
		items: [a, b],
		swapMode: "Single",
		dragDropEnabled: true,
		dropSwapEnabled: true,
	});

	const resolved = resolveDropInternals(advancedtablar)._resolveDropAction(a, 2, 1, {
		columnSpan: 1,
		rowSpan: 1,
	});

	assert.strictEqual(resolved.action, "blocked", "swap onto locked target resolves to blocked");

	advancedtablar.destroy();
});

QUnit.module("AdvancedTablar - locked mouse drag");

QUnit.test("setLocked(false) restores mouse drag", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, locked: true });
	const advancedtablar = createAdvancedTablar({
		columns: 3,
		rows: 3,
		items: [item],
		dragDropEnabled: true,
	});
	advancedtablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const buildFakeEvent = (targetItem: InstanceType<typeof AdvancedTablarItem>) => {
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
	const internals = advancedtablar as unknown as DragStartInternals;

	// With locked=true: preventDefault must be called, dragStart must not fire.
	let dragStartFired = false;
	const lockedHandler = () => {
		dragStartFired = true;
	};
	advancedtablar.attachDragStart(lockedHandler);
	const ev1 = buildFakeEvent(item);
	internals._onDragStart(ev1);
	assert.ok(ev1.wasPrevented(), "preventDefault called when locked");
	assert.notOk(dragStartFired, "dragStart did not fire when locked");
	advancedtablar.detachDragStart(lockedHandler);

	// Unlock: with locked=false, preventDefault must NOT be called, dragStart fires.
	item.setLocked(false);
	let dragStartFiredAfterUnlock = false;
	advancedtablar.attachDragStart(() => {
		dragStartFiredAfterUnlock = true;
	});
	const ev2 = buildFakeEvent(item);
	internals._onDragStart(ev2);
	assert.notOk(ev2.wasPrevented(), "preventDefault not called after unlock");
	assert.ok(dragStartFiredAfterUnlock, "dragStart fires after unlock");

	advancedtablar.destroy();
});

// ============================================================
// Module: AdvancedTablar - locked cancels pending keyboard drag
// ============================================================

let lockedDragAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - locked cancels pending keyboard drag", {
	afterEach: () => {
		if (lockedDragAdvancedTablar && !lockedDragAdvancedTablar.isDestroyed())
			lockedDragAdvancedTablar.destroy();
		lockedDragAdvancedTablar = undefined;
	},
});

QUnit.test(
	"setLocked(true) on the keyboard-drag source cancels the drag",
	async (assert: Assert) => {
		lockedDragAdvancedTablar = await setupKeyboardDragState();
		const draggedItem = dragInternals(lockedDragAdvancedTablar)._keyboardDragState!.draggedItem;
		assert.ok(dragInternals(lockedDragAdvancedTablar)._keyboardDragState, "drag active before");

		let dragEndFired = false;
		lockedDragAdvancedTablar.attachDragEnd(() => {
			dragEndFired = true;
		});

		draggedItem.setLocked(true);
		await nextUIUpdate();

		assert.strictEqual(
			dragInternals(lockedDragAdvancedTablar)._keyboardDragState,
			undefined,
			"drag cancelled",
		);
		assert.ok(dragEndFired, "dragEnd fired");
	},
);

QUnit.test(
	"setLocked(true) on a non-source item leaves drag state intact",
	async (assert: Assert) => {
		lockedDragAdvancedTablar = await setupKeyboardDragState();
		assert.ok(dragInternals(lockedDragAdvancedTablar)._keyboardDragState, "drag active before");

		// The second item (index 1) is not the drag source; locking it must not cancel the drag.
		const nonSource = lockedDragAdvancedTablar.getItems()[1];
		nonSource.setLocked(true);
		await nextUIUpdate();

		assert.ok(
			dragInternals(lockedDragAdvancedTablar)._keyboardDragState,
			"drag still active after locking non-source",
		);
	},
);

// ============================================================
// Module: AdvancedTablar - keyboard gestures across re-renders
// ============================================================

let rerenderAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - keyboard gestures across re-renders", {
	afterEach: () => {
		if (rerenderAdvancedTablar && !rerenderAdvancedTablar.isDestroyed())
			rerenderAdvancedTablar.destroy();
		rerenderAdvancedTablar = undefined;
	},
});

QUnit.test("setDragDropEnabled(false) cancels an active keyboard drag", async (assert: Assert) => {
	rerenderAdvancedTablar = await setupKeyboardDragState();
	let dragEndFired = false;
	rerenderAdvancedTablar.attachDragEnd(() => {
		dragEndFired = true;
	});

	rerenderAdvancedTablar.setDragDropEnabled(false);
	await nextUIUpdate();

	assert.strictEqual(
		dragInternals(rerenderAdvancedTablar)._keyboardDragState,
		undefined,
		"drag cancelled",
	);
	assert.ok(dragEndFired, "dragEnd fired");
});

QUnit.test(
	"locking, opting out or disabling resize cancels an active keyboard resize",
	async (assert: Assert) => {
		const disablers: [string, (t: InstanceType<typeof AdvancedTablar>) => void][] = [
			["setLocked(true)", (t) => t.getItems()[0].setLocked(true)],
			["setResizable(false)", (t) => t.getItems()[0].setResizable(false)],
			["setResizeEnabled(false)", (t) => t.setResizeEnabled(false)],
		];
		for (const [label, disable] of disablers) {
			const t = await setupResizeFixture();
			await enterResizeAndGrow(t);
			let resizeFired = false;
			t.attachResize(() => {
				resizeFired = true;
			});

			disable(t);
			await nextUIUpdate();

			assert.notOk(indicatorVisible(t), `${label}: indicator hidden`);
			const cell = t.getItems()[0].getDomRef() as HTMLElement;
			cell.focus();
			dispatchKey(cell, " ", "Space"); // would commit if resize mode were still active
			await nextUIUpdate();
			assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, `${label}: no commit`);
			assert.notOk(resizeFired, `${label}: resize did not fire`);
			t.destroy();
		}
	},
);

QUnit.test(
	"a re-render during a keyboard drag keeps the indicator and the dragging class",
	async (assert: Assert) => {
		rerenderAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1, title: "A" }),
				createItem({ key: "b", column: 2, row: 1, title: "B" }),
			],
		});
		rerenderAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		const [a, b] = rerenderAdvancedTablar.getItems();
		await pressKey(a, " ");
		await pressKey(a, "ArrowDown");

		b.setTitle("B2");
		await nextUIUpdate();

		const indicator = rerenderAdvancedTablar.getDomRef("dropIndicator") as HTMLElement;
		assert.ok(indicatorVisible(rerenderAdvancedTablar), "indicator still visible");
		assert.strictEqual(indicator.style.gridRow, "2 / span 1", "indicator still at row 2");
		assert.ok(
			(a.getDomRef() as HTMLElement).classList.contains(
				"ui5MiscUtilAdvancedTablarCell--keyboardDragging",
			),
			"dragged cell keeps the dragging class",
		);
	},
);

QUnit.test("a re-render during a keyboard resize keeps the indicator", async (assert: Assert) => {
	rerenderAdvancedTablar = await setupResizeFixture();
	await enterResizeAndGrow(rerenderAdvancedTablar);

	rerenderAdvancedTablar.getItems()[0].setTitle("A2");
	await nextUIUpdate();

	const indicator = rerenderAdvancedTablar.getDomRef("dropIndicator") as HTMLElement;
	assert.ok(indicatorVisible(rerenderAdvancedTablar), "indicator still visible");
	assert.strictEqual(indicator.style.gridColumn, "1 / span 2", "indicator keeps the proposal");
});

// ============================================================
// Module: AdvancedTablar - locked press regression
// ============================================================

QUnit.module("AdvancedTablar - locked press regression");

QUnit.test("press event still fires on a locked item", async (assert: Assert) => {
	const item = createItem({ key: "a", column: 1, row: 1, locked: true });
	const advancedtablar = createAdvancedTablar({ columns: 2, rows: 2, items: [item] });
	advancedtablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	let pressed = false;
	advancedtablar.attachPress(() => {
		pressed = true;
	});

	// Synthetic ontap with the locked item as target. Matches what the
	// browser sets event.target to when a user clicks the rendered cell. The
	// dispatch resolves the item whose DOM contains the target.
	const advancedtablarInternal = advancedtablar as unknown as {
		ontap(event: { target: Node; clientX: number; clientY: number }): void;
	};
	const itemDom = item.getDomRef() as HTMLElement;
	const rect = itemDom.getBoundingClientRect();

	advancedtablarInternal.ontap({
		target: itemDom,
		clientX: rect.left + 5,
		clientY: rect.top + 5,
	});

	assert.ok(pressed, "press fired on locked item");

	advancedtablar.destroy();
});

QUnit.test(
	"press does not fire when the click lands on the property-driven header",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1 });
		const advancedtablar = createAdvancedTablar({
			columns: 2,
			rows: 2,
			title: "HU-001",
			subtitle: "Bay A",
			items: [item],
		});
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		advancedtablar.attachPress(() => {
			pressed = true;
		});

		const advancedtablarInternal = advancedtablar as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const headerDom = advancedtablar
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablar__header") as HTMLElement;
		assert.ok(headerDom, "property-driven header rendered");
		const rect = headerDom.getBoundingClientRect();

		advancedtablarInternal.ontap({
			target: headerDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});

		assert.notOk(pressed, "press did not fire for header click");

		advancedtablar.destroy();
	},
);

QUnit.test(
	"press does not fire when the click lands inside the header aggregation",
	async (assert: Assert) => {
		const headerChild = new Text({ text: "HU-001" });
		const item = createItem({ key: "a", column: 1, row: 1 });
		const advancedtablar = createAdvancedTablar({
			columns: 2,
			rows: 2,
			items: [item],
		});
		advancedtablar.addAggregation("header", headerChild);
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		advancedtablar.attachPress(() => {
			pressed = true;
		});

		const advancedtablarInternal = advancedtablar as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const headerChildDom = headerChild.getDomRef() as HTMLElement;
		assert.ok(headerChildDom, "aggregation header child rendered");
		const rect = headerChildDom.getBoundingClientRect();

		advancedtablarInternal.ontap({
			target: headerChildDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});

		assert.notOk(pressed, "press did not fire for header aggregation click");

		advancedtablar.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - press dispatch under rotation
// ============================================================
//
// Rotation rotates the *physical* grid relative to the logical model. The
// press payload is logical (consumers think in model coordinates), so a
// click on the same physical cell must yield different `column`/`row`
// values per rotation. The dispatch primitives (DOM containment for
// items, `_pixelToLogical` -> `mapPhysicalToLogical` for cell coords) are
// rotation-agnostic by construction; this module locks that in.

QUnit.module("AdvancedTablar - press dispatch under rotation");

type RotationDeg = 0 | 90 | 180 | 270;

interface RotatedScenario {
	rotation: RotationDeg;
	// Expected logical (column, row) when clicking the visual top-left cell of
	// a 4-col x 3-row grid.
	visualTopLeftLogical: { column: number; row: number };
}

// Expected logical (column, row) per rotation when the click hits the visual
// top-left of a 4-col x 3-row grid (maxColumns=4, maxRows=3 in the model).
// Derived from `mapPhysicalToLogical(physCol=1, physRow=1, 4, 3, rot)`:
// - 0°:   identity                                  -> (1, 1)
// - 90°:  { col: physRow, row: maxRows-physCol+1 }  -> (1, 3)
// - 180°: { col: maxCols-physCol+1, row: maxRows-physRow+1 } -> (4, 3)
// - 270°: { col: maxCols-physRow+1, row: physCol }  -> (4, 1)
const rotationScenarios: RotatedScenario[] = [
	{ rotation: 0, visualTopLeftLogical: { column: 1, row: 1 } },
	{ rotation: 90, visualTopLeftLogical: { column: 1, row: 3 } },
	{ rotation: 180, visualTopLeftLogical: { column: 4, row: 3 } },
	{ rotation: 270, visualTopLeftLogical: { column: 4, row: 1 } },
];

for (const scenario of rotationScenarios) {
	QUnit.test(
		`item click resolves to the underlying item at rotation ${scenario.rotation}°`,
		async (assert: Assert) => {
			const item = createItem({ key: "a", column: 1, row: 1 });
			const advancedtablar = createAdvancedTablar({
				columns: 4,
				rows: 3,
				cellWidth: "60px",
				cellHeight: "60px",
				gap: "0px",
				rotation: scenario.rotation,
				items: [item],
			});
			advancedtablar.placeAt("qunit-fixture");
			await nextUIUpdate();

			let pressed: { column: number; row: number; itemKey: string | null } | undefined;
			advancedtablar.attachPress((e) => {
				pressed = {
					column: e.getParameter("column") as number,
					row: e.getParameter("row") as number,
					itemKey:
						(e.getParameter("item") as AdvancedTablarItem | null)?.getKey() ?? null,
				};
			});

			const advancedtablarInternal = advancedtablar as unknown as {
				ontap(event: { target: Node; clientX: number; clientY: number }): void;
			};
			const itemDom = item.getDomRef() as HTMLElement;
			const rect = itemDom.getBoundingClientRect();

			advancedtablarInternal.ontap({
				target: itemDom,
				clientX: rect.left + rect.width / 2,
				clientY: rect.top + rect.height / 2,
			});

			assert.ok(pressed, "press fired");
			assert.strictEqual(pressed!.itemKey, "a", "the rotated item was resolved");
			// Item-hit press always reports the item's logical anchor,
			// regardless of rotation or sub-cell click position.
			assert.strictEqual(pressed!.column, 1, "press column == item.getColumn()");
			assert.strictEqual(pressed!.row, 1, "press row == item.getRow()");
			advancedtablar.destroy();
		},
	);

	QUnit.test(
		`empty-cell click reports logical coordinates at rotation ${scenario.rotation}°`,
		async (assert: Assert) => {
			const advancedtablar = createAdvancedTablar({
				columns: 4,
				rows: 3,
				cellWidth: "60px",
				cellHeight: "60px",
				gap: "0px",
				rotation: scenario.rotation,
			});
			advancedtablar.placeAt("qunit-fixture");
			await nextUIUpdate();

			let pressed: { column: number; row: number; itemKey: string | null } | undefined;
			advancedtablar.attachPress((e) => {
				pressed = {
					column: e.getParameter("column") as number,
					row: e.getParameter("row") as number,
					itemKey:
						(e.getParameter("item") as AdvancedTablarItem | null)?.getKey() ?? null,
				};
			});

			const grid = advancedtablar
				.getDomRef()!
				.querySelector(".ui5MiscUtilAdvancedTablar__grid") as HTMLElement;
			const rect = grid.getBoundingClientRect();

			const advancedtablarInternal = advancedtablar as unknown as {
				ontap(event: { target: Node; clientX: number; clientY: number }): void;
			};

			// Click the visual top-left cell. The expected logical coordinates
			// flip per rotation per the table above.
			advancedtablarInternal.ontap({
				target: grid,
				clientX: rect.left + 5,
				clientY: rect.top + 5,
			});

			assert.ok(pressed, "press fired");
			assert.strictEqual(pressed!.itemKey, null, "no item under empty cell");
			assert.strictEqual(
				pressed!.column,
				scenario.visualTopLeftLogical.column,
				`logical column for rotation ${scenario.rotation}°`,
			);
			assert.strictEqual(
				pressed!.row,
				scenario.visualTopLeftLogical.row,
				`logical row for rotation ${scenario.rotation}°`,
			);
			advancedtablar.destroy();
		},
	);

	QUnit.test(
		`header click does not fire press at rotation ${scenario.rotation}°`,
		async (assert: Assert) => {
			const advancedtablar = createAdvancedTablar({
				columns: 4,
				rows: 3,
				cellWidth: "60px",
				cellHeight: "60px",
				gap: "0px",
				rotation: scenario.rotation,
				title: "HU-001",
				subtitle: "Bay A",
			});
			advancedtablar.placeAt("qunit-fixture");
			await nextUIUpdate();

			let pressed = false;
			advancedtablar.attachPress(() => {
				pressed = true;
			});

			const headerDom = advancedtablar
				.getDomRef()!
				.querySelector(".ui5MiscUtilAdvancedTablar__header") as HTMLElement;
			const rect = headerDom.getBoundingClientRect();

			const advancedtablarInternal = advancedtablar as unknown as {
				ontap(event: { target: Node; clientX: number; clientY: number }): void;
			};
			advancedtablarInternal.ontap({
				target: headerDom,
				clientX: rect.left + 5,
				clientY: rect.top + 5,
			});

			assert.notOk(pressed, "header click suppressed by surface guard");
			advancedtablar.destroy();
		},
	);
}

// ============================================================
// Module: AdvancedTablar - pointer mapping under RTL
// ============================================================
// In RTL, CSS Grid places column 1 at the physical right edge.
QUnit.module("AdvancedTablar - pointer mapping under RTL", {
	beforeEach() {
		Localization.setRTL(true);
	},
	afterEach() {
		Localization.setRTL(false);
	},
});

QUnit.test("RTL: empty-cell press maps the rightmost cell to column 1", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 3,
		rows: 1,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	let column: number | undefined;
	t.attachPress((e) => {
		column = e.getParameter("column") as number;
	});
	const internals = t as unknown as {
		ontap(event: { target: Node; clientX: number; clientY: number }): void;
	};
	const grid = t.getDomRef("grid") as HTMLElement;
	const rect = grid.getBoundingClientRect();

	internals.ontap({ target: grid, clientX: rect.right - 5, clientY: rect.top + 5 });
	assert.strictEqual(column, 1, "rightmost cell is column 1");
	internals.ontap({ target: grid, clientX: rect.right - 125, clientY: rect.top + 5 });
	assert.strictEqual(column, 3, "third cell from the right is column 3");
	t.destroy();
});

QUnit.test("RTL: pointer resize grows toward the inline end (left)", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const cell = item.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	const gridRect = (t.getDomRef("grid") as HTMLElement).getBoundingClientRect();
	assert.ok(Math.abs(gridRect.right - cellRect.right) < 1, "column 1 renders at the right edge");

	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.left + 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.left - 1.2 * stepX,
		cellRect.bottom + 1.2 * stepY,
	);
	dispatchPointer(grip, "pointerup", cellRect.left - 1.2 * stepX, cellRect.bottom + 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grown to 2");
	assert.strictEqual(item.getRowSpan(), 2, "rowSpan grown to 2");
	t.destroy();
});

// ============================================================
// Module: AdvancedTablar - press dispatch on the touch path
// ============================================================

QUnit.module("AdvancedTablar - press dispatch on the touch path");

QUnit.test(
	"empty-cell press fires when client coords live on the wrapper but not on the raw TouchEvent",
	async (assert: Assert) => {
		const advancedtablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
		});
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed: { column: number; row: number; itemKey: string | null } | undefined;
		advancedtablar.attachPress((e) => {
			pressed = {
				column: e.getParameter("column") as number,
				row: e.getParameter("row") as number,
				itemKey: (e.getParameter("item") as AdvancedTablarItem | null)?.getKey() ?? null,
			};
		});

		const grid = advancedtablar
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablar__grid") as HTMLElement;
		const rect = grid.getBoundingClientRect();

		// On a real handheld device, UI5's tap-event normalisation copies
		// clientX/Y onto the wrapper while the underlying TouchEvent carries
		// no client coords (those live on changedTouches[0]). Reading off
		// the wrapper recovers the empty-cell hit; reading off the unwrapped
		// originalEvent silently drops it.
		(advancedtablar as unknown as { ontap(event: unknown): void }).ontap({
			target: grid,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
			originalEvent: new Event("touchend"),
		});

		assert.ok(pressed, "press fired on touch-path tap");
		assert.strictEqual(pressed!.column, 1, "logical column");
		assert.strictEqual(pressed!.row, 1, "logical row");
		assert.strictEqual(pressed!.itemKey, null, "no item under empty cell");
		advancedtablar.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - press on nested item content
// ============================================================

QUnit.module("AdvancedTablar - press on nested item content");

QUnit.test(
	"press on a control nested in an item's content reports that item",
	async (assert: Assert) => {
		const text = new Text({ text: "x" });
		const item = createItem({ key: "A", column: 2, row: 1, columnSpan: 2, content: [text] });
		const advancedtablar = createAdvancedTablar({ columns: 3, rows: 2, items: [item] });
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let payload:
			| { column: number; row: number; item: AdvancedTablarItem | undefined }
			| undefined;
		advancedtablar.attachPress((e) => {
			payload = e.getParameters() as typeof payload;
		});

		const textDom = text.getDomRef() as HTMLElement;
		const rect = textDom.getBoundingClientRect();
		(advancedtablar as unknown as { ontap(event: unknown): void }).ontap({
			target: textDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});
		assert.ok(payload, "press fired");
		assert.strictEqual(
			payload!.item,
			item,
			"item is the AdvancedTablarItem holding the content",
		);
		assert.strictEqual(payload!.column, 2, "column is the item's anchor");
		assert.strictEqual(payload!.row, 1, "row is the item's anchor");

		advancedtablar.destroy();
	},
);

QUnit.test(
	"a handled tap is marked, so an enclosing AdvancedTablar does not fire a second press",
	async (assert: Assert) => {
		const innerItem = createItem({ key: "in", column: 1, row: 1 });
		const inner = createAdvancedTablar({ columns: 2, rows: 1, items: [innerItem] });
		const outer = createAdvancedTablar({
			columns: 1,
			rows: 1,
			items: [createItem({ key: "out", column: 1, row: 1, content: [inner] })],
		});
		outer.placeAt("qunit-fixture");
		await nextUIUpdate();

		let innerPresses = 0;
		let outerPresses = 0;
		inner.attachPress(() => innerPresses++);
		outer.attachPress(() => outerPresses++);

		// UIArea hands the same event object to the inner AdvancedTablar and
		// then to each ancestor control; the mark set by the inner one travels
		// with it. First tap an item, then the empty column 2.
		const itemRect = (innerItem.getDomRef() as HTMLElement).getBoundingClientRect();
		const innerGrid = inner
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablar__grid") as HTMLElement;
		const gridRect = innerGrid.getBoundingClientRect();
		for (const [target, clientX, clientY] of [
			[innerItem.getDomRef() as HTMLElement, itemRect.left + 5, itemRect.top + 5],
			[innerGrid, gridRect.right - 5, gridRect.top + 5],
		] as const) {
			let marked = false;
			const event = {
				target,
				clientX,
				clientY,
				setMarked: () => {
					marked = true;
				},
				isMarked: () => marked,
			};
			(inner as unknown as { ontap(event: unknown): void }).ontap(event);
			(outer as unknown as { ontap(event: unknown): void }).ontap(event);
		}

		assert.strictEqual(
			innerPresses,
			2,
			"inner AdvancedTablar fired press for the item and the empty cell",
		);
		assert.strictEqual(outerPresses, 0, "outer AdvancedTablar did not fire a second press");

		outer.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - press dispatch across cell sizes / designs
// ============================================================

QUnit.module("AdvancedTablar - press dispatch across configurations");

const cellSizeScenarios: Array<{ name: string; cellWidth: string; cellHeight: string }> = [
	{ name: "fr-distributed", cellWidth: "1fr", cellHeight: "1fr" },
	{ name: "fixed-px", cellWidth: "80px", cellHeight: "60px" },
	{ name: "auto-content", cellWidth: "auto", cellHeight: "auto" },
	{ name: "minmax-clamped", cellWidth: "minmax(40px, 80px)", cellHeight: "60px" },
];

for (const sizing of cellSizeScenarios) {
	QUnit.test(`item click resolves with cell sizing ${sizing.name}`, async (assert: Assert) => {
		const item = createItem({ key: "a", column: 2, row: 2 });
		const advancedtablar = createAdvancedTablar({
			columns: 3,
			rows: 3,
			cellWidth: sizing.cellWidth,
			cellHeight: sizing.cellHeight,
			gap: "0px",
			width: "300px",
			height: "180px",
			items: [item],
		});
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed: { itemKey: string | null } | undefined;
		advancedtablar.attachPress((e) => {
			pressed = { itemKey: e.getParameter("item")?.getKey() ?? null };
		});

		const advancedtablarInternal = advancedtablar as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const itemDom = item.getDomRef() as HTMLElement;
		const rect = itemDom.getBoundingClientRect();

		advancedtablarInternal.ontap({
			target: itemDom,
			clientX: rect.left + rect.width / 2,
			clientY: rect.top + rect.height / 2,
		});

		assert.ok(pressed, "press fired");
		assert.strictEqual(pressed!.itemKey, "a", "the item resolves regardless of track sizing");
		advancedtablar.destroy();
	});
}

const designScenarios: Design[] = ["Grey", "Blue", "Red", "White", "None"];

for (const design of designScenarios) {
	QUnit.test(`header click suppressed under design ${design}`, async (assert: Assert) => {
		const advancedtablar = createAdvancedTablar({
			columns: 3,
			rows: 2,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			design,
			title: "HU-001",
		});
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		advancedtablar.attachPress(() => {
			pressed = true;
		});

		const headerDom = advancedtablar
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablar__header") as HTMLElement;
		const rect = headerDom.getBoundingClientRect();

		const advancedtablarInternal = advancedtablar as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		advancedtablarInternal.ontap({
			target: headerDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
		});

		assert.notOk(pressed, `header click suppressed for design=${design}`);
		advancedtablar.destroy();
	});
}

QUnit.test(
	"isMarked guard: a child handler that calls setMarked suppresses the parent press",
	async (assert: Assert) => {
		const item = createItem({ key: "a", column: 1, row: 1 });
		const advancedtablar = createAdvancedTablar({
			columns: 2,
			rows: 2,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			items: [item],
		});
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed = false;
		advancedtablar.attachPress(() => {
			pressed = true;
		});

		const advancedtablarInternal = advancedtablar as unknown as {
			ontap(event: {
				target: Node;
				clientX: number;
				clientY: number;
				isMarked: () => boolean;
			}): void;
		};
		const itemDom = item.getDomRef() as HTMLElement;
		const rect = itemDom.getBoundingClientRect();

		advancedtablarInternal.ontap({
			target: itemDom,
			clientX: rect.left + 5,
			clientY: rect.top + 5,
			isMarked: () => true,
		});

		assert.notOk(pressed, "isMarked() === true suppresses the parent press");
		advancedtablar.destroy();
	},
);

QUnit.test(
	"item-hit press reports the item's anchor, not the clicked sub-cell of a spanning footprint",
	async (assert: Assert) => {
		// Item at (1, 1) spanning 2 columns. A click on the second sub-cell
		// must still report column 1, row 1 (the anchor), matching Tablar
		// and sap.m.List#itemPress semantics.
		const item = createItem({ key: "spanned", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
		const advancedtablar = createAdvancedTablar({
			columns: 3,
			rows: 1,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			items: [item],
		});
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressed: { column: number; row: number; itemKey: string | null } | undefined;
		advancedtablar.attachPress((e) => {
			pressed = {
				column: e.getParameter("column") as number,
				row: e.getParameter("row") as number,
				itemKey: (e.getParameter("item") as AdvancedTablarItem | null)?.getKey() ?? null,
			};
		});

		const advancedtablarInternal = advancedtablar as unknown as {
			ontap(event: { target: Node; clientX: number; clientY: number }): void;
		};
		const itemDom = item.getDomRef() as HTMLElement;
		const rect = itemDom.getBoundingClientRect();
		// Aim for the second sub-cell (75% across the spanning footprint).
		advancedtablarInternal.ontap({
			target: itemDom,
			clientX: rect.left + rect.width * 0.75,
			clientY: rect.top + rect.height / 2,
		});

		assert.deepEqual(
			pressed,
			{ column: 1, row: 1, itemKey: "spanned" },
			"press reports the item's anchor (1, 1), not the clicked sub-cell (2, 1)",
		);
		advancedtablar.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - state class suffix contract
// ============================================================
QUnit.module("AdvancedTablar - cell tooltip");

// Regression: an item's `tooltip` never reached its cell, so a label cut
// off by the ellipsis, or a nested cell too small to show any text, had no
// hover fallback.
QUnit.test("an item's tooltip is its cell's hover text at any depth", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, stackParentKey: "pallet" });
	const plain = createItem({ key: "plain", column: 3, row: 1 });
	pallet.setTooltip("HU-1001 PALLET-EUR");
	carton.setTooltip("HU-2001 CARTON-M");
	const at = createAdvancedTablar({ columns: 4, rows: 2, items: [pallet, carton, plain] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.strictEqual(
		(pallet.getDomRef() as HTMLElement).getAttribute("title"),
		"HU-1001 PALLET-EUR",
		"root cell",
	);
	assert.strictEqual(
		(carton.getDomRef() as HTMLElement).getAttribute("title"),
		"HU-2001 CARTON-M",
		"nested cell",
	);
	assert.notOk((plain.getDomRef() as HTMLElement).hasAttribute("title"), "none when unset");
	at.destroy();
});

QUnit.module("AdvancedTablar - state class suffix contract");

QUnit.test('default state ("") emits no --{state} class', async (assert: Assert) => {
	const item = createItem({ key: "A", column: 1, row: 1 });
	const at = createAdvancedTablar({ columns: 2, rows: 2, items: [item] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	const offending = Array.from(cell.classList).filter(
		(c) =>
			c.startsWith("ui5MiscUtilAdvancedTablarCell--") &&
			!["sharp", "locked"].includes(c.replace("ui5MiscUtilAdvancedTablarCell--", "")),
	);
	assert.deepEqual(offending, [], "No state-suffix class for default state");
	at.destroy();
});

QUnit.test("ValueState state emits suffix verbatim", async (assert: Assert) => {
	const item = createItem({ key: "A", column: 1, row: 1, state: "warning" });
	const at = createAdvancedTablar({ columns: 2, rows: 2, items: [item] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	assert.ok(cell.classList.contains("ui5MiscUtilAdvancedTablarCell--warning"));
	at.destroy();
});

QUnit.test("custom state emits suffix verbatim", async (assert: Assert) => {
	const item = createItem({ key: "A", column: 1, row: 1, state: "consumer-state" });
	const at = createAdvancedTablar({ columns: 2, rows: 2, items: [item] });
	at.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = item.getDomRef() as HTMLElement;
	assert.ok(cell.classList.contains("ui5MiscUtilAdvancedTablarCell--consumer-state"));
	at.destroy();
});

// ============================================================
// Module: AdvancedTablar - resize grip rendering
// ============================================================
QUnit.module("AdvancedTablar - resize grip rendering");

QUnit.test("grip not rendered when resizeEnabled is false", async (assert: Assert) => {
	const t = createAdvancedTablar({
		resizeEnabled: false,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getDomRef()!.querySelector(".ui5MiscUtilAdvancedTablarCell")!;
	assert.notOk(
		cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip"),
		"no grip when feature is off",
	);
	t.destroy();
});

QUnit.test(
	"grip rendered on resizable, non-locked cell when resizeEnabled is true",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getDomRef()!.querySelector(".ui5MiscUtilAdvancedTablarCell")!;
		assert.ok(
			cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip"),
			"grip rendered",
		);
		t.destroy();
	},
);

QUnit.test("grip opts out of browser touch panning", async (assert: Assert) => {
	// Without touch-action: none, a touch drag on the grip is claimed by the
	// browser for panning and the resize gesture gets a pointercancel.
	const t = createAdvancedTablar({
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const grip = t.getDomRef()!.querySelector("[data-advancedtablar-resize-grip]") as HTMLElement;
	assert.strictEqual(window.getComputedStyle(grip).touchAction, "none", "touch-action: none");
	t.destroy();
});

QUnit.test("grip suppressed when item is locked", async (assert: Assert) => {
	const t = createAdvancedTablar({
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A", locked: true })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getDomRef()!.querySelector(".ui5MiscUtilAdvancedTablarCell")!;
	assert.notOk(
		cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip"),
		"no grip on locked",
	);
	t.destroy();
});

QUnit.test("grip suppressed when item.resizable is false", async (assert: Assert) => {
	const t = createAdvancedTablar({
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A", resizable: false })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getDomRef()!.querySelector(".ui5MiscUtilAdvancedTablarCell")!;
	assert.notOk(
		cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip"),
		"no grip on opted-out item",
	);
	t.destroy();
});

// `_validateResize` rotation variant has no clean public driver: it requires
// driving the validator with logical spans on a rotation=90 item, and the
// keyboard arrow paths translate logical/visual implicitly. The other cases
// (collision, overrun, span clamp) are covered end-to-end by the keyboard
// resize tests below ("blocked arrow press paints indicator blocked",
// "ArrowLeft clamps to 1", etc.) and by the resize commit tests below.
interface AdvancedTablarValidateInternals {
	_validateResize(
		item: InstanceType<typeof AdvancedTablarItem>,
		newColSpan: number,
		newRowSpan: number,
	): { fits: boolean; collidingItems: InstanceType<typeof AdvancedTablarItem>[] };
}

const validateInternals = (
	t: InstanceType<typeof AdvancedTablar>,
): AdvancedTablarValidateInternals => t as unknown as AdvancedTablarValidateInternals;

QUnit.module("AdvancedTablar - resize validation under rotation");

QUnit.test(
	"rotated item: validator operates on logical spans regardless of visual orientation",
	(assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A", rotation: 90 })],
		});
		// Rotation 90: logical 1x3 has visual 3x1, fits in a 4-col grid.
		const fits = validateInternals(t)._validateResize(t.getItems()[0], 1, 3);
		assert.ok(fits.fits, "logical 1x3 fits at rotation 90 (visual 3x1)");
		// Logical 3x1 has visual 1x3, fits in a 3-row grid.
		const alsoFits = validateInternals(t)._validateResize(t.getItems()[0], 3, 1);
		assert.ok(alsoFits.fits, "logical 3x1 fits at rotation 90 (visual 1x3)");
		t.destroy();
	},
);

QUnit.module("AdvancedTablar - resize commit semantics");

QUnit.test(
	"keyboard commit writes spans and fires resize when dragDropAutoUpdate is true",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			dragDropAutoUpdate: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let payload: AdvancedTablar$ResizeEventParameters | undefined;
		t.attachResize((e) => {
			payload = e.getParameters() as AdvancedTablar$ResizeEventParameters;
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true); // enter
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		dispatchKey(cell, "ArrowDown", "ArrowDown");
		dispatchKey(cell, " ", "Space"); // commit
		await nextUIUpdate();
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 2, "column span written");
		assert.strictEqual(t.getItems()[0].getRowSpan(), 2, "row span written");
		assert.ok(payload, "resize fired");
		assert.deepEqual(
			{ newColumnSpan: payload!.newColumnSpan, newRowSpan: payload!.newRowSpan },
			{ newColumnSpan: 2, newRowSpan: 2 },
			"payload reports new spans",
		);
		t.destroy();
	},
);

QUnit.test(
	"keyboard commit fires resize but does not write spans when dragDropAutoUpdate is false",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			dragDropAutoUpdate: false,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let fired = false;
		t.attachResize(() => {
			fired = true;
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		dispatchKey(cell, "ArrowDown", "ArrowDown");
		dispatchKey(cell, " ", "Space");
		await nextUIUpdate();
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "column span untouched");
		assert.strictEqual(t.getItems()[0].getRowSpan(), 1, "row span untouched");
		assert.ok(fired, "resize fired so consumer can write spans");
		t.destroy();
	},
);

QUnit.test(
	"preventDefault on resizeRequested blocks the keyboard commit",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			dragDropAutoUpdate: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		t.attachResizeRequested((e) => e.preventDefault());
		let resizeFired = false;
		t.attachResize(() => {
			resizeFired = true;
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		dispatchKey(cell, " ", "Space");
		await nextUIUpdate();
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "spans untouched");
		assert.notOk(resizeFired, "resize did not fire after preventDefault");
		t.destroy();
	},
);

QUnit.module("AdvancedTablar - resize pointer drag");

const dispatchPointer = (
	target: Element,
	type: string,
	x: number,
	y: number,
	shiftKey = false,
): void => {
	target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			clientX: x,
			clientY: y,
			pointerType: "mouse",
			pointerId: 1,
			shiftKey,
		}),
	);
};

QUnit.test("pointer drag from grip commits a 2x2 resize", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const grip = item
		.getDomRef()!
		.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	const cellRect = item.getDomRef()!.getBoundingClientRect();
	// Derive per-cell pixel size from the rendered DOM so the test is
	// independent of rem-to-px conversion (browser default font, OS DPI
	// scaling). The implementation rounds dx / cellSize.width to a span
	// delta; a 1.2 multiplier sits cleanly inside the [0.5, 1.5) Math.round
	// +1 bucket regardless of the actual cell pixel width.
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 1.2 * stepY,
	);
	dispatchPointer(grip, "pointerup", cellRect.right + 1.2 * stepX, cellRect.bottom + 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grown to 2");
	assert.strictEqual(item.getRowSpan(), 2, "rowSpan grown to 2");
	t.destroy();
});

QUnit.test("Shift held during pointer drag locks to the dominant axis", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const grip = item
		.getDomRef()!
		.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	const cellRect = item.getDomRef()!.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	// Horizontally dominant move: visual width grows by ~1 cell, vertical
	// stays inside the start cell so Shift locks the row span.
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 0.2 * stepY,
		true,
	);
	dispatchPointer(
		grip,
		"pointerup",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 0.2 * stepY,
		true,
	);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grew");
	assert.strictEqual(item.getRowSpan(), 1, "rowSpan locked");
	t.destroy();
});

QUnit.test("blocked drag does not commit", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 2, row: 1, title: "B" }),
		],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const grip = item
		.getDomRef()!
		.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	const cellRect = item.getDomRef()!.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(grip, "pointermove", cellRect.right + 1.2 * stepX, cellRect.bottom);
	dispatchPointer(grip, "pointerup", cellRect.right + 1.2 * stepX, cellRect.bottom);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 1, "columnSpan untouched");
	t.destroy();
});

QUnit.test(
	"pointer drag on rotation=90 item maps visual deltas to logical spans",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 4,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [
				createItem({
					key: "r",
					column: 2,
					row: 2,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "R",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		// rotation=90 swaps visual axes: visual width = logical rowSpan,
		// visual height = logical columnSpan. Per-cell pixel size derives
		// from those visual spans so the deltas land cleanly in the +1
		// round bucket regardless of rem-to-px conversion.
		const stepX = cellRect.width / item.getRowSpan();
		const stepY = cellRect.height / item.getColumnSpan();
		// One cell to the right (visual) + one cell down (visual). User
		// expectation: rowSpan +1, columnSpan +1.
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		await nextUIUpdate();
		assert.strictEqual(item.getColumnSpan(), 2, "logical columnSpan grew (visual height +1)");
		assert.strictEqual(item.getRowSpan(), 3, "logical rowSpan grew (visual width +1)");
		t.destroy();
	},
);

QUnit.test(
	"Shift axis-lock on rotation=90 item locks visual axis, not logical",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 4,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [
				createItem({
					key: "r",
					column: 2,
					row: 2,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "R",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		const stepX = cellRect.width / item.getRowSpan();
		const stepY = cellRect.height / item.getColumnSpan();
		// Visual-horizontal-dominant move with Shift: visual height stays
		// the same; for rotation 90 that means logical columnSpan stays.
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 0.2 * stepY,
			true,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 0.2 * stepY,
			true,
		);
		await nextUIUpdate();
		assert.strictEqual(item.getColumnSpan(), 1, "logical columnSpan locked (visual height)");
		assert.strictEqual(item.getRowSpan(), 3, "logical rowSpan grew (visual width +1)");
		t.destroy();
	},
);

QUnit.test("Pointer-down on the grip stops the press path", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	let bubbled = false;
	cell.addEventListener("pointerdown", () => {
		bubbled = true;
	});
	const down = new PointerEvent("pointerdown", {
		bubbles: true,
		cancelable: true,
		button: 0,
		pointerId: 1,
		pointerType: "mouse",
	});
	grip.dispatchEvent(down);
	// A cancelled pointerdown suppresses the compatibility mousedown that
	// starts UI5's tap, and a stopped one never reaches UI5's event dispatch.
	assert.ok(down.defaultPrevented, "grip pointerdown is default-prevented");
	assert.notOk(bubbled, "grip pointerdown does not bubble to the cell");
	dispatchPointer(grip, "pointerup", 0, 0);
	t.destroy();
});

QUnit.test("Escape mid pointer drag cancels without committing", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	let resizeFired = 0;
	t.attachResize(() => {
		resizeFired++;
	});
	const item = t.getItems()[0];
	const cell = item.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * stepX,
		cellRect.bottom + 1.2 * stepY,
	);
	dispatchKey(cell, "Escape", "Escape");
	dispatchPointer(grip, "pointerup", cellRect.right + 1.2 * stepX, cellRect.bottom + 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 1, "columnSpan untouched");
	assert.strictEqual(item.getRowSpan(), 1, "rowSpan untouched");
	assert.strictEqual(resizeFired, 0, "no resize event fired");
	t.destroy();
});

QUnit.test("a re-render mid pointer drag ends the resize gesture", async (assert: Assert) => {
	// The render drops the drag's pointer listeners, so the gesture cannot
	// finish; leaving its state behind would swallow the next Escape.
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		dragDropEnabled: true,
		resizeEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 1, row: 2, title: "B" }),
		],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as { _pointerResizeState: object | undefined };
	const [a, b] = t.getItems();
	const cell = a.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
	dispatchPointer(
		grip,
		"pointermove",
		cellRect.right + 1.2 * cellRect.width,
		cellRect.bottom - 1,
	);
	assert.ok(internals._pointerResizeState, "pointer resize active");

	b.setTitle("B2");
	await nextUIUpdate();
	assert.strictEqual(internals._pointerResizeState, undefined, "pointer resize ended");

	let dragEndFired = false;
	t.attachDragEnd(() => {
		dragEndFired = true;
	});
	await pressKey(b, " ");
	await pressKey(b, "Escape");
	assert.ok(dragEndFired, "a single Escape cancels the keyboard drag started afterwards");
	t.destroy();
});

QUnit.test(
	"resizeRequested.preventDefault on pointer drag denies the commit",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let requestedFired = 0;
		let resizeFired = 0;
		t.attachResizeRequested((e) => {
			requestedFired++;
			e.preventDefault();
		});
		t.attachResize(() => {
			resizeFired++;
		});
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		const stepX = cellRect.width / item.getColumnSpan();
		const stepY = cellRect.height / item.getRowSpan();
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		await nextUIUpdate();
		assert.strictEqual(requestedFired, 1, "resizeRequested fired once");
		assert.strictEqual(resizeFired, 0, "resize did not fire after preventDefault");
		assert.strictEqual(item.getColumnSpan(), 1, "columnSpan unchanged");
		assert.strictEqual(item.getRowSpan(), 1, "rowSpan unchanged");
		t.destroy();
	},
);

QUnit.test(
	"pointer drag with dragDropAutoUpdate=false fires resize but does not write spans",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			dragDropAutoUpdate: false,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		let observedNewCols = 0;
		let observedNewRows = 0;
		t.attachResize((e) => {
			observedNewCols = e.getParameter("newColumnSpan") as number;
			observedNewRows = e.getParameter("newRowSpan") as number;
		});
		const item = t.getItems()[0];
		const grip = item
			.getDomRef()!
			.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
		const cellRect = item.getDomRef()!.getBoundingClientRect();
		const stepX = cellRect.width / item.getColumnSpan();
		const stepY = cellRect.height / item.getRowSpan();
		dispatchPointer(grip, "pointerdown", cellRect.right - 1, cellRect.bottom - 1);
		dispatchPointer(
			grip,
			"pointermove",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		dispatchPointer(
			grip,
			"pointerup",
			cellRect.right + 1.2 * stepX,
			cellRect.bottom + 1.2 * stepY,
		);
		await nextUIUpdate();
		assert.strictEqual(observedNewCols, 2, "resize event reported newColumnSpan=2");
		assert.strictEqual(observedNewRows, 2, "resize event reported newRowSpan=2");
		assert.strictEqual(item.getColumnSpan(), 1, "columnSpan not auto-written");
		assert.strictEqual(item.getRowSpan(), 1, "rowSpan not auto-written");
		t.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - keyboard resize mode
// ============================================================

QUnit.module("AdvancedTablar - keyboard resize mode");

const indicatorEl = (t: InstanceType<typeof AdvancedTablar>): HTMLElement | null =>
	t.getDomRef("dropIndicator") as HTMLElement | null;

const indicatorIsVisible = (t: InstanceType<typeof AdvancedTablar>): boolean => {
	const node = indicatorEl(t);
	return !!node && !node.classList.contains("ui5MiscUtilAdvancedTablarDropIndicator--hidden");
};

const indicatorSpan = (
	t: InstanceType<typeof AdvancedTablar>,
): { col: number; row: number } | null => {
	const node = indicatorEl(t);
	if (!node) return null;
	const colMatch = /span\s+(\d+)/.exec(node.style.gridColumn);
	const rowMatch = /span\s+(\d+)/.exec(node.style.gridRow);
	if (!colMatch || !rowMatch) return null;
	return { col: Number(colMatch[1]), row: Number(rowMatch[1]) };
};

QUnit.test("Shift+Space enters resize mode on focused cell", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	await nextUIUpdate();
	assert.ok(indicatorIsVisible(t), "indicator painted at item footprint");
	assert.deepEqual(indicatorSpan(t), { col: 1, row: 1 }, "indicator matches 1x1 item");
	t.destroy();
});

QUnit.test("Shift+Space is a no-op when resizeEnabled is false", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: false,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	await nextUIUpdate();
	assert.notOk(indicatorIsVisible(t), "indicator stays hidden when resize is disabled");
	t.destroy();
});

QUnit.test("ArrowRight in resize mode grows columnSpan by 1", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	await nextUIUpdate();
	assert.deepEqual(indicatorSpan(t), { col: 2, row: 1 }, "indicator grew to 2x1");
});

QUnit.test("ArrowLeft clamps to 1", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowLeft", "ArrowLeft");
	assert.deepEqual(indicatorSpan(t), { col: 1, row: 1 }, "indicator clamped at 1x1");
	assert.notOk(
		indicatorEl(t)!.classList.contains("ui5MiscUtilAdvancedTablarDropIndicator--blocked"),
		"clamped, not blocked",
	);
	t.destroy();
});

QUnit.test("Space commits, item spans updated", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		dragDropAutoUpdate: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	dispatchKey(cell, "ArrowDown", "ArrowDown");
	dispatchKey(cell, " ", "Space");
	await nextUIUpdate();
	assert.strictEqual(t.getItems()[0].getColumnSpan(), 2, "col span committed");
	assert.strictEqual(t.getItems()[0].getRowSpan(), 2, "row span committed");
	assert.notOk(indicatorIsVisible(t), "indicator gone after commit");
	t.destroy();
});

QUnit.test("Escape cancels resize mode without committing", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	dispatchKey(cell, "Escape", "Escape");
	assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "no commit");
	assert.notOk(indicatorIsVisible(t), "indicator gone after Escape");
	dispatchKey(cell, " ", "Space"); // would commit if mode were still active
	assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "subsequent Space is a no-op");
	t.destroy();
});

QUnit.test(
	"Escape cancelling a keyboard or pointer resize does not close an enclosing Dialog",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			cellWidth: "5rem",
			cellHeight: "5rem",
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		const dialog = new Dialog({ content: [t] });
		await new Promise<void>((resolve) => {
			dialog.attachEventOnce("afterOpen", () => resolve());
			dialog.open();
		});
		// `isOpen()` stays true through the close animation; `beforeClose`
		// fires as soon as the Dialog starts closing.
		let closing = 0;
		dialog.attachBeforeClose(() => {
			closing++;
		});
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();

		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "Escape", "Escape");
		await nextUIUpdate();
		assert.strictEqual(closing, 0, "keyboard resize: dialog not closed");

		const grip = cell.querySelector(
			".ui5MiscUtilAdvancedTablarCell__resizeGrip",
		) as HTMLElement;
		const rect = cell.getBoundingClientRect();
		dispatchPointer(grip, "pointerdown", rect.right - 1, rect.bottom - 1);
		dispatchKey(cell, "Escape", "Escape");
		await nextUIUpdate();
		assert.strictEqual(closing, 0, "pointer resize: dialog not closed");
		dialog.destroy();
	},
);

QUnit.test("R is ignored in resize mode", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "r", "KeyR");
	assert.strictEqual(t.getItems()[0].getRotation(), 0, "rotation ignored");
	assert.ok(indicatorIsVisible(t), "still in resize mode (indicator visible)");
	t.destroy();
});

QUnit.test(
	"entering resize cancels active keyboard drag (mutual exclusion)",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space"); // drag pickup
		await nextUIUpdate();
		assert.ok(indicatorIsVisible(t), "drag indicator visible");
		dispatchKey(cell, " ", "Space", true); // resize toggle
		await nextUIUpdate();
		// In resize mode, ArrowRight grows the resize span; if drag were still
		// active it would move the indicator instead. Observe the resize-mode
		// behaviour to confirm the takeover.
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		await nextUIUpdate();
		assert.deepEqual(indicatorSpan(t), { col: 2, row: 1 }, "ArrowRight grew the resize span");
		t.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - resize gating contract
// ============================================================

QUnit.module("AdvancedTablar - resize gating contract");

QUnit.test("locked neighbour blocks resize commit", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [
			createItem({ key: "a", column: 1, row: 1, title: "A" }),
			createItem({ key: "b", column: 2, row: 1, title: "B", locked: true }),
		],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true); // enter resize mode on A
	dispatchKey(cell, "ArrowRight", "ArrowRight"); // would collide with locked B
	await nextUIUpdate();
	const indicator = indicatorEl(t)!;
	assert.ok(
		indicator.classList.contains("ui5MiscUtilAdvancedTablarDropIndicator--blocked"),
		"locked neighbour paints indicator blocked",
	);
	dispatchKey(cell, " ", "Space"); // attempt commit
	await nextUIUpdate();
	assert.strictEqual(t.getItems()[0].getColumnSpan(), 1, "no commit through locked neighbour");
	t.destroy();
});

QUnit.test("Shift+Space on locked item does not enter resize mode", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A", locked: true })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	assert.notOk(indicatorIsVisible(t), "no entry: indicator never painted");
	t.destroy();
});

QUnit.test(
	"Shift+Space on item with resizable=false does not enter resize mode",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A", resizable: false })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		assert.notOk(indicatorIsVisible(t), "no entry: indicator never painted");
		t.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - keyboard resize indicator with rotation
// ============================================================

QUnit.module("AdvancedTablar - keyboard resize indicator with rotation");

QUnit.test(
	"keyboard entry on rotation=90 item paints indicator with visual spans",
	async (assert: Assert) => {
		// Logical 1x2 + rotation 90 renders as visual 2x1. The indicator must
		// match the cell's painted footprint (`grid-column: 1 / span 2`,
		// `grid-row: 1 / span 1`), not the logical spans.
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			resizeEnabled: true,
			items: [
				createItem({
					key: "a",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "A",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		assert.strictEqual(
			indicator.style.gridColumn,
			"1 / span 2",
			"indicator visual columnSpan = item's rowSpan after item rotation",
		);
		assert.strictEqual(
			indicator.style.gridRow,
			"1 / span 1",
			"indicator visual rowSpan = item's columnSpan after item rotation",
		);
		t.destroy();
	},
);

QUnit.test(
	"blocked arrow press paints indicator in blocked state at current valid spans",
	async (assert: Assert) => {
		// Two items side by side, no room for A to grow right. ArrowRight is
		// rejected; the indicator should turn blocked at A's current footprint
		// so keyboard users see the same visual feedback as pointer drag.
		const t = createAdvancedTablar({
			columns: 2,
			rows: 2,
			resizeEnabled: true,
			items: [
				createItem({ key: "a", column: 1, row: 1, title: "A" }),
				createItem({ key: "b", column: 2, row: 1, title: "B" }),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true); // enter resize mode
		await nextUIUpdate();
		dispatchKey(cell, "ArrowRight", "ArrowRight"); // blocked by B
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		assert.ok(
			indicator.classList.contains("ui5MiscUtilAdvancedTablarDropIndicator--blocked"),
			"indicator paints blocked state on rejected arrow press",
		);
		assert.strictEqual(
			indicator.style.gridColumn,
			"1 / span 1",
			"blocked indicator footprint = current valid spans",
		);
		// Commit at this point: if the blocked arrow had advanced the proposed
		// span, the commit would write 2; the contract is that it stays at 1.
		dispatchKey(cell, " ", "Space");
		await nextUIUpdate();
		assert.strictEqual(
			t.getItems()[0].getColumnSpan(),
			1,
			"commit writes the still-valid span, not the rejected one",
		);
		t.destroy();
	},
);

QUnit.test(
	"ArrowRight on a rotation=90 item widens the footprint the user sees",
	async (assert: Assert) => {
		// Regression: the arrow delta was applied straight to the logical
		// spans, so on a rotated item ArrowRight grew the cell downwards.
		// The pointer path has always translated through the same axis
		// swap; "Right grows" is the documented contract for both.
		const t = createAdvancedTablar({
			columns: 4,
			rows: 4,
			resizeEnabled: true,
			items: [
				createItem({
					key: "a",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 2,
					rotation: 90,
					title: "A",
				}),
			],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowRight", "ArrowRight");
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		// Logical 1x2 + item rotation 90 paints 2 wide, 1 tall. ArrowRight
		// grows the logical rowSpan to 3, which is the visual width.
		assert.strictEqual(indicator.style.gridColumn, "1 / span 3", "visual columnSpan grew to 3");
		assert.strictEqual(indicator.style.gridRow, "1 / span 1", "visual rowSpan is untouched");
		t.destroy();
	},
);

QUnit.test(
	"ArrowLeft under control rotation 90 grows the edge the arrow points at",
	async (assert: Assert) => {
		// Control rotation swaps the axes the same way item rotation does,
		// and it also maps the logical origin onto the physical top-right, so
		// the cell extends leftward from a fixed right edge. The arrow names
		// the edge that moves: ArrowLeft grows here, ArrowRight shrinks.
		const t = createAdvancedTablar({
			columns: 4,
			rows: 4,
			rotation: 90,
			resizeEnabled: true,
			items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		cell.focus();
		dispatchKey(cell, " ", "Space", true);
		dispatchKey(cell, "ArrowLeft", "ArrowLeft");
		await nextUIUpdate();
		const indicator = indicatorEl(t)!;
		assert.strictEqual(
			indicator.style.gridColumn,
			"3 / span 2",
			"the painted footprint is two tracks wide",
		);
		assert.strictEqual(indicator.style.gridRow, "1 / span 1", "and one track tall");

		dispatchKey(cell, "ArrowRight", "ArrowRight");
		await nextUIUpdate();
		assert.strictEqual(
			indicator.style.gridColumn,
			"4 / span 1",
			"ArrowRight pulls the same edge back",
		);
		t.destroy();
	},
);

// ============================================================
// Module: AdvancedTablar - resize direction under control rotation
// ============================================================

QUnit.module("AdvancedTablar - resize direction under control rotation");

/** The cell corner a resize grows away from, per control rotation in LTR. */
const GRIP_CORNER: Record<number, { x: "left" | "right"; y: "top" | "bottom" }> = {
	0: { x: "right", y: "bottom" },
	90: { x: "left", y: "bottom" },
	180: { x: "left", y: "top" },
	270: { x: "right", y: "top" },
};

// Which half of the cell the grip's centre falls in. Comparing centres rather
// than edges keeps the assertion independent of the cell's border width.
const horizontalHalf = (cell: HTMLElement, grip: HTMLElement): "left" | "right" => {
	const c = cell.getBoundingClientRect();
	const g = grip.getBoundingClientRect();
	return (g.left + g.right) / 2 > (c.left + c.right) / 2 ? "right" : "left";
};

const verticalHalf = (cell: HTMLElement, grip: HTMLElement): "top" | "bottom" => {
	const c = cell.getBoundingClientRect();
	const g = grip.getBoundingClientRect();
	return (g.top + g.bottom) / 2 > (c.top + c.bottom) / 2 ? "bottom" : "top";
};

for (const rotation of [0, 90, 180, 270] as const) {
	QUnit.test(
		`rotation ${rotation}: the grip sits on the corner that moves`,
		async (assert: Assert) => {
			const t = createAdvancedTablar({
				columns: 4,
				rows: 3,
				cellWidth: "5rem",
				cellHeight: "5rem",
				rotation,
				resizeEnabled: true,
				items: [createItem({ key: "a", column: 2, row: 2, title: "A" })],
			});
			t.placeAt("qunit-fixture");
			await nextUIUpdate();
			const cell = t.getItems()[0].getDomRef() as HTMLElement;
			const grip = cell.querySelector(
				".ui5MiscUtilAdvancedTablarCell__resizeGrip",
			) as HTMLElement;
			const corner = GRIP_CORNER[rotation];
			assert.strictEqual(
				horizontalHalf(cell, grip),
				corner.x,
				`grip sits in the cell's ${corner.x} half`,
			);
			assert.strictEqual(
				verticalHalf(cell, grip),
				corner.y,
				`grip sits in the cell's ${corner.y} half`,
			);
			t.destroy();
		},
	);
}

QUnit.test("rotation 180: pointer drag up-left grows the cell", async (assert: Assert) => {
	// At 180 the logical origin renders at the physical bottom-right, so a
	// growing span extends up and to the left. Dragging the grip the way the
	// cell actually expands has to be what commits the resize.
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		rotation: 180,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const item = t.getItems()[0];
	const cell = item.getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	const cellRect = cell.getBoundingClientRect();
	const stepX = cellRect.width / item.getColumnSpan();
	const stepY = cellRect.height / item.getRowSpan();
	dispatchPointer(grip, "pointerdown", cellRect.left + 1, cellRect.top + 1);
	dispatchPointer(grip, "pointermove", cellRect.left - 1.2 * stepX, cellRect.top - 1.2 * stepY);
	dispatchPointer(grip, "pointerup", cellRect.left - 1.2 * stepX, cellRect.top - 1.2 * stepY);
	await nextUIUpdate();
	assert.strictEqual(item.getColumnSpan(), 2, "columnSpan grown to 2");
	assert.strictEqual(item.getRowSpan(), 2, "rowSpan grown to 2");
	t.destroy();
});

QUnit.test("rotation 180: ArrowUp grows the vertical axis", async (assert: Assert) => {
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		rotation: 180,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowUp", "ArrowUp");
	await nextUIUpdate();
	const indicator = indicatorEl(t)!;
	assert.strictEqual(indicator.style.gridRow, "2 / span 2", "the footprint grew upward");
	assert.strictEqual(indicator.style.gridColumn, "4 / span 1", "horizontal axis untouched");
	t.destroy();
});

QUnit.test("rotation 270: ArrowRight grows the horizontal axis", async (assert: Assert) => {
	// 270 pins the bottom-left corner: horizontal growth runs rightward
	// again, but the vertical axis is the inverted one.
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		rotation: 270,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	await nextUIUpdate();
	const indicator = indicatorEl(t)!;
	assert.strictEqual(indicator.style.gridColumn, "1 / span 2", "the footprint grew rightward");
	assert.strictEqual(indicator.style.gridRow, "4 / span 1", "vertical axis untouched");
	t.destroy();
});

QUnit.module("AdvancedTablar - resize direction under rotation and RTL", {
	beforeEach() {
		Localization.setRTL(true);
	},
	afterEach() {
		Localization.setRTL(false);
	},
});

QUnit.test("RTL rotation 90: the two horizontal flips cancel", async (assert: Assert) => {
	// Rotation 90 grows leftward in the physical grid; RTL mirrors the grid
	// onto the screen. Composed, the grip is back on the visual right and
	// ArrowRight grows again.
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "5rem",
		cellHeight: "5rem",
		rotation: 90,
		resizeEnabled: true,
		items: [createItem({ key: "a", column: 1, row: 1, title: "A" })],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const cell = t.getItems()[0].getDomRef() as HTMLElement;
	const grip = cell.querySelector(".ui5MiscUtilAdvancedTablarCell__resizeGrip") as HTMLElement;
	assert.strictEqual(horizontalHalf(cell, grip), "right", "grip is back on the visual right");

	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	dispatchKey(cell, "ArrowRight", "ArrowRight");
	await nextUIUpdate();
	assert.strictEqual(
		indicatorEl(t)!.style.gridColumn,
		"2 / span 2",
		"ArrowRight grows the horizontal axis again",
	);
	t.destroy();
});

// ============================================================
// Module: AdvancedTablar - renderer clamps misconfigured spans
// ============================================================

QUnit.module("AdvancedTablar - renderer clamps misconfigured spans");

QUnit.test(
	"item placed past the right edge renders with clamped grid-column",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 2, row: 1, columnSpan: 3, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			cell.style.gridColumn,
			"2 / span 1",
			"columnSpan clamped from 3 to 1 (grid is 2 wide, anchor at col 2)",
		);
		// Item data unchanged: only the rendered span is reduced.
		assert.strictEqual(t.getItems()[0].getColumnSpan(), 3, "logical columnSpan preserved");
		t.destroy();
	},
);

QUnit.test(
	"item placed past the bottom edge renders with clamped grid-row",
	async (assert: Assert) => {
		const t = createAdvancedTablar({
			columns: 3,
			rows: 2,
			items: [createItem({ key: "a", column: 1, row: 2, rowSpan: 3, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			cell.style.gridRow,
			"2 / span 1",
			"rowSpan clamped from 3 to 1 (grid is 2 tall, anchor at row 2)",
		);
		t.destroy();
	},
);

QUnit.test(
	"an item anchored past the last track renders inside the grid",
	async (assert: Assert) => {
		// Regression: only the span was clamped, so an anchor past the last
		// track kept its value and CSS Grid opened an implicit track for it -
		// exactly the overflow the clamp exists to prevent.
		const t = createAdvancedTablar({
			columns: 2,
			rows: 2,
			items: [createItem({ key: "a", column: 4, row: 3, title: "A" })],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		assert.strictEqual(
			cell.style.gridColumn,
			"2 / span 1",
			"anchor clamped to the last column",
		);
		assert.strictEqual(cell.style.gridRow, "2 / span 1", "anchor clamped to the last row");
		assert.strictEqual(t.getItems()[0].getColumn(), 4, "item data is left unchanged");
		t.destroy();
	},
);

QUnit.test("span overflow is clamped under control rotation 90 and 180", async (assert: Assert) => {
	// Rotation maps a logical overflow to a physical start <= 0, so the
	// clamp has to run on logical spans before rotating.
	const cases: {
		settings: $AdvancedTablarSettings;
		item: $AdvancedTablarItemSettings;
	}[] = [
		{
			settings: { columns: 3, rows: 2, rotation: 90 },
			item: { key: "a", column: 1, row: 2, rowSpan: 3 },
		},
		{
			settings: { columns: 2, rows: 2, rotation: 180 },
			item: { key: "a", column: 2, row: 2, columnSpan: 3 },
		},
	];
	for (const { settings, item } of cases) {
		const t = createAdvancedTablar({ ...settings, items: [createItem(item)] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const cell = t.getItems()[0].getDomRef() as HTMLElement;
		const label = `rotation ${settings.rotation}`;
		assert.strictEqual(cell.style.gridColumn, "1 / span 1", `${label}: grid-column`);
		assert.strictEqual(cell.style.gridRow, "1 / span 1", `${label}: grid-row`);
		t.destroy();
	}
});

// ============================================================
// Module: AdvancedTablar - frame-aware drop resolution
// ============================================================
QUnit.module("AdvancedTablar - frame-aware drop resolution");

QUnit.test("within-frame move resolves to move", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const b = createItem({ key: "b", column: 2, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [a, b],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(a, 4, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "move", "Empty cell in same frame → move");
	assert.strictEqual(resolved.targetParent, null, "Target parent is the root frame");
	assert.deepEqual(resolved.displacedPlacements, [], "No displacements for a plain move");
	t.destroy();
});

QUnit.test("within-frame swap resolves to swap with one displacement", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const b = createItem({ key: "b", column: 2, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		swapMode: "Single",
		items: [a, b],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(a, 2, 1, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "swap", "Occupied cell → swap");
	assert.strictEqual(resolved.displacedPlacements.length, 1, "Exactly one displaced item");
	assert.strictEqual(resolved.displacedPlacements[0].item, b, "B is the displaced item");
	t.destroy();
});

QUnit.test("cross-frame stack into container resolves to stack", async (assert: Assert) => {
	const root = createItem({ key: "root", column: 1, row: 1 });
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [root, container],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(
		root,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "stack", "Root item → container's empty cell is stack");
	assert.strictEqual(resolved.targetParent, container, "Target parent is the container");
	t.destroy();
});

QUnit.test("cross-frame unstack to root resolves to unstack", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [container, child],
	});
	child.setStackParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(child, 1, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "unstack", "Child → root empty cell is unstack");
	assert.strictEqual(resolved.targetParent, null, "Target parent is root");
	t.destroy();
});

QUnit.test("cross-frame stack between containers resolves to stack", async (assert: Assert) => {
	const containerA = createItem({
		key: "A",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const containerB = createItem({
		key: "B",
		column: 3,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [containerA, containerB, child],
	});
	child.setStackParentKey(containerA.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(
		child,
		2,
		2,
		{ columnSpan: 1, rowSpan: 1 },
		containerB,
	);
	assert.strictEqual(resolved.action, "stack", "Container A's child → container B is stack");
	assert.strictEqual(resolved.targetParent, containerB, "Target parent is container B");
	t.destroy();
});

// Regression: a Single-mode swap inside a container's inner frame must
// bound the displaced occupant by the container's innerColumns/innerRows,
// not by the root grid's columns/rows.
QUnit.test(
	"within-inner-frame swap keeps the displaced child inside the frame",
	async (assert: Assert) => {
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
		});
		const a = createItem({ key: "a", column: 1, row: 1 });
		const b = createItem({ key: "b", column: 2, row: 1 });
		const t = createAdvancedTablar({
			columns: 6,
			rows: 4,
			dragDropEnabled: true,
			dropSwapEnabled: true,
			swapMode: "Single",
			placementMode: "NearestFit",
			items: [container, a, b],
		});
		a.setStackParentKey(container.getKey());
		b.setStackParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const internals = t as unknown as AdvancedTablarResolveDropInternals;
		const resolved = internals._resolveDropAction(
			a,
			2,
			1,
			{ columnSpan: 1, rowSpan: 1 },
			container,
		);
		assert.strictEqual(resolved.action, "swap", "Occupied inner cell resolves to a swap");
		assert.strictEqual(resolved.displacedPlacements.length, 1, "One displaced child");
		const placement = resolved.displacedPlacements[0];
		assert.strictEqual(placement.item, b, "The inner occupant is the displaced item");
		assert.ok(
			placement.column >= 1 && placement.column <= container.getInnerColumns(),
			`Displaced column ${placement.column} is inside innerColumns=${container.getInnerColumns()}`,
		);
		assert.ok(
			placement.row >= 1 && placement.row <= container.getInnerRows(),
			`Displaced row ${placement.row} is inside innerRows=${container.getInnerRows()}`,
		);
		t.destroy();
	},
);

// A cross-frame drop onto a taken cell is an exchange: the dragged item
// takes the cell, the occupant takes the slot being vacated, frame
// included. The action still names where the dragged item ends up.
const exchangeFixture = (settings?: Partial<$AdvancedTablarSettings>) => {
	const container = createItem({
		key: "c",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const dragged = createItem({ key: "d", column: 1, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		swapMode: "Single",
		items: [container, child, dragged],
		...settings,
	});
	child.setStackParentKey(container.getKey());
	return { t, container, child, dragged };
};

QUnit.test("stack onto an occupied inner cell exchanges with the child", async (assert: Assert) => {
	const { t, container, child, dragged } = exchangeFixture();
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "stack", "the action still names where the drag lands");
	assert.strictEqual(resolved.displacedPlacements.length, 1, "one displaced item");
	const placement = resolved.displacedPlacements[0];
	assert.strictEqual(placement.item, child, "the inner occupant is displaced");
	assert.strictEqual(placement.parent, null, "it takes the root frame the drag came from");
	assert.strictEqual(placement.column, 1, "at the vacated column");
	assert.strictEqual(placement.row, 1, "at the vacated row");
	t.destroy();
});

QUnit.test("unstack onto an occupied root cell exchanges", async (assert: Assert) => {
	const { t, container, child, dragged } = exchangeFixture();
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		child,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		null,
	);
	assert.strictEqual(resolved.action, "unstack", "the child leaves the container");
	assert.strictEqual(resolved.displacedPlacements.length, 1, "one displaced item");
	assert.strictEqual(resolved.displacedPlacements[0].item, dragged, "the root occupant moves");
	assert.strictEqual(
		resolved.displacedPlacements[0].parent,
		container,
		"into the container the child vacated",
	);
	t.destroy();
});

QUnit.test("the exchange is refused when the occupant cannot fit", async (assert: Assert) => {
	// The dragged item sits in the last root column, so the two-wide child
	// has nowhere to land once it swaps out.
	const { t, container, dragged } = exchangeFixture();
	dragged.setColumn(4);
	dragged.setRow(3);
	container.getStackChildren()[0].setColumnSpan(2);
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "blocked", "no room for the counter-move, no exchange");
	t.destroy();
});

QUnit.test("the exchange is refused with more than one occupant", async (assert: Assert) => {
	const { t, container, dragged } = exchangeFixture();
	const second = createItem({ key: "child2", column: 2, row: 1 });
	t.addItem(second);
	second.setStackParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 2, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "blocked", "two occupants have no single vacated slot");
	t.destroy();
});

QUnit.test("a locked occupant refuses the exchange", async (assert: Assert) => {
	const { t, container, child, dragged } = exchangeFixture();
	child.setLocked(true);
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "blocked", "a locked item is not displaced");
	t.destroy();
});

QUnit.test(
	"dropSwapEnabled=false keeps the occupied cross-frame cell blocked",
	async (assert: Assert) => {
		const { t, container, dragged } = exchangeFixture({ dropSwapEnabled: false });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const resolved = resolveDropInternals(t)._resolveDropAction(
			dragged,
			1,
			1,
			{ columnSpan: 1, rowSpan: 1 },
			container,
		);
		assert.strictEqual(resolved.action, "blocked", "the exchange is gated by dropSwapEnabled");
		t.destroy();
	},
);

// Regression: releasing a child over its own container's root cell made
// the container the occupant, and the exchange traded it into the slot
// the child vacated, which is inside the container itself.
QUnit.test("the exchange never trades a container into itself", async (assert: Assert) => {
	const { t, child } = exchangeFixture();
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const resolved = resolveDropInternals(t)._resolveDropAction(
		child,
		2,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		null,
	);
	assert.strictEqual(resolved.action, "blocked", "the container cannot host itself");
	assert.strictEqual(resolved.displacedPlacements.length, 0, "no counter-move is planned");
	t.destroy();
});

QUnit.test("atomic target rejects with blocked", async (assert: Assert) => {
	const atomic = createItem({ key: "atom", column: 1, row: 1 });
	const dragged = createItem({ key: "d", column: 2, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [atomic, dragged],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(
		dragged,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		atomic,
	);
	assert.strictEqual(resolved.action, "blocked", "Atomic targetParent rejects stack drops");
	t.destroy();
});

QUnit.test("cycle prevention in resolve blocks parent → descendant", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const inner = createItem({
		key: "inner",
		column: 1,
		row: 1,
		innerColumns: 2,
		innerRows: 2,
	});
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [root, inner],
	});
	inner.setStackParentKey(root.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(root, 1, 1, { columnSpan: 1, rowSpan: 1 }, inner);
	assert.strictEqual(
		resolved.action,
		"blocked",
		"Dropping a container into its own descendant is blocked",
	);
	t.destroy();
});

QUnit.test(
	"cycle prevention in resolve blocks item dropped into itself",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			items: [root],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const internals = t as unknown as AdvancedTablarResolveDropInternals;
		const resolved = internals._resolveDropAction(
			root,
			1,
			1,
			{ columnSpan: 1, rowSpan: 1 },
			root,
		);
		assert.strictEqual(
			resolved.action,
			"blocked",
			"Dropping a container into itself is blocked",
		);
		t.destroy();
	},
);

QUnit.test("dropFilter veto resolves to blocked", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		dropFilter: () => false,
		items: [a],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(a, 4, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "blocked", "dropFilter returning false → blocked");
	t.destroy();
});

// `locked` is positional: it governs whether the item itself can move,
// not whether its inner frame can gain or lose children. The control
// models the nesting, not the warehouse, so it has no basis for deciding
// that a container is sealed - a locked container still admits children
// and still lets them leave. Consumers that need a sealed container hold
// the domain model and veto in `dropRequested` on `action === "stack"`.
QUnit.test("a locked container still admits a stack", async (assert: Assert) => {
	const root = createItem({ key: "root", column: 1, row: 1 });
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		locked: true,
	});
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [root, container],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(
		root,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "stack", "locked target does not block membership");
	t.destroy();
});

QUnit.test("a child of a locked container still unstacks", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 2,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		locked: true,
	});
	const child = createItem({
		key: "child",
		column: 1,
		row: 1,
		stackParentKey: "container",
	});
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [container, child],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(child, 1, 3, { columnSpan: 1, rowSpan: 1 }, null);
	assert.strictEqual(resolved.action, "unstack", "locked parent does not trap its children");
	t.destroy();
});

// ============================================================
// Module: AdvancedTablar - model-driven stacking
// ============================================================
QUnit.module("AdvancedTablar - model-driven stacking");

// A container whose `key` is empty cannot be named by a child: the commit
// writes `stackParentKey = ""`, which resolution maps straight back to the
// root frame. The drop used to report `stack` + success while the item
// landed in the root grid at inner-frame coordinates.
QUnit.test("a keyless container is not a stack target", async (assert: Assert) => {
	const container = createItem({
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const loose = createItem({ key: "loose", column: 4, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		items: [container, loose],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const internals = t as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(
		loose,
		2,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		container,
	);
	assert.strictEqual(resolved.action, "blocked", "Unnameable container refuses the stack");
	t.destroy();
});

// The approved spec says a child naming an atomic parent "renders in the
// root frame because an atomic item has no inner frame to render into".
// Without a container check the child was adopted anyway: dropped from the
// root slice, and never rendered because its parent draws no inner grid.
QUnit.test("a child naming an atomic parent renders in the root frame", async (assert: Assert) => {
	const atomic = createItem({ key: "tray", column: 1, row: 1 });
	const orphan = createItem({ key: "box", column: 2, row: 1, stackParentKey: "tray" });
	const t = createAdvancedTablar({ columns: 4, rows: 3, items: [atomic, orphan] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.ok(orphan.getDomRef(), "Child still renders");
	assert.deepEqual(
		atomic.getStackChildren().map((i) => i.getKey()),
		[],
		"Atomic item adopts nobody",
	);
	t.destroy();
});

/** The bound clone carrying `key`, or `undefined`. */
function byKey(tablar: AdvancedTablar, key: string): AdvancedTablarItem | undefined {
	return tablar.getItems().find((it) => it.getKey() === key);
}

// Compare stack relations by key, never by control reference: QUnit dumps
// both operands when a deepEqual fails, and an AdvancedTablarItem's object
// graph reaches the whole core, which overflows the stack before the
// reporter prints anything.
const keysOf = (items: AdvancedTablarItem[]) => items.map((it) => it.getKey());

// The regression the key-based API exists for. An association could never
// express this: `ManagedObject#clone` remaps an association id only when it
// is inside the template's own subtree (`aLocalIds`, ManagedObject.js:4510
// to 4514 in 1.127), so a pointer at a sibling item was copied verbatim
// into every clone and every clone resolved to the template element.
QUnit.test("aggregation-bound items nest from a parent key", async (assert: Assert) => {
	const view = await XMLView.create({
		id: "boundStackView",
		definition: `<mvc:View xmlns:mvc="sap.ui.core.mvc"
				xmlns:at="ui5.misc.util.gridvis.advancedtablar">
				<at:AdvancedTablar id="tablar" key="TRAY-1" columns="4" rows="3"
					items="{/hus}">
					<at:AdvancedTablarItem
						key="{key}"
						stackParentKey="{parentKey}"
						column="{column}" row="{row}"
						columnSpan="{columnSpan}" rowSpan="{rowSpan}"
						innerColumns="{innerColumns}" innerRows="{innerRows}" />
				</at:AdvancedTablar>
			</mvc:View>`,
	});
	view.setModel(
		new JSONModel({
			hus: [
				{
					key: "pallet",
					parentKey: "",
					column: 1,
					row: 1,
					columnSpan: 2,
					rowSpan: 2,
					innerColumns: 2,
					innerRows: 2,
				},
				{
					key: "carton",
					parentKey: "pallet",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 1,
					innerColumns: 2,
					innerRows: 2,
				},
				{
					key: "tote",
					parentKey: "carton",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 1,
					innerColumns: 1,
					innerRows: 1,
				},
				// Names the tray, not a sibling: a root-level item in a
				// service whose parent column is always populated.
				{
					key: "loose",
					parentKey: "TRAY-1",
					column: 3,
					row: 1,
					columnSpan: 1,
					rowSpan: 1,
					innerColumns: 1,
					innerRows: 1,
				},
			],
		}),
	);
	view.placeAt("qunit-fixture");
	await nextUIUpdate();

	const tablar = view.byId("tablar") as AdvancedTablar;
	const pallet = byKey(tablar, "pallet") as AdvancedTablarItem;
	const carton = byKey(tablar, "carton") as AdvancedTablarItem;
	const tote = byKey(tablar, "tote") as AdvancedTablarItem;
	const loose = byKey(tablar, "loose") as AdvancedTablarItem;

	assert.deepEqual(keysOf(pallet.getStackChildren()), ["carton"], "Pallet adopted the carton");
	assert.deepEqual(keysOf(carton.getStackChildren()), ["tote"], "Carton adopted the tote");
	assert.deepEqual(
		keysOf(tote.getStackAncestors()),
		["pallet", "carton"],
		"Ancestors resolve root-first across two levels",
	);
	assert.deepEqual(
		keysOf(loose.getStackAncestors()),
		[],
		"A parent key naming the tablar itself leaves the item at root level",
	);

	const palletInner = (pallet.getDomRef() as HTMLElement).querySelector(
		':scope > [data-advancedtablar-grid="inner"]',
	) as HTMLElement;
	assert.ok(
		palletInner.contains(carton.getDomRef() as HTMLElement),
		"Carton renders inside the pallet's inner grid",
	);
	assert.ok(
		(carton.getDomRef() as HTMLElement).contains(tote.getDomRef() as HTMLElement),
		"Tote renders inside the carton at the next nesting level",
	);

	const rootGrid = (tablar.getDomRef() as HTMLElement).querySelector(
		'[data-advancedtablar-grid="root"]',
	) as HTMLElement;
	assert.strictEqual(
		(loose.getDomRef() as HTMLElement).parentElement,
		rootGrid,
		"The tray-keyed item renders in the root grid",
	);

	view.destroy();
});

// ============================================================
// Module: AdvancedTablar - binding refresh during a gesture
// ============================================================
// The view is torn down in afterEach rather than at the end of each test:
// a failed assertion leaves the rest of the test running, and a view left
// in the shared fixture both clashes on its id and sits under the pixel
// hit test of any later module that drives a real drop.
let refreshView: XMLView | undefined;
QUnit.module("AdvancedTablar - binding refresh during a gesture", {
	afterEach: () => {
		refreshView?.destroy();
		refreshView = undefined;
	},
});

type GestureInternals = {
	_keyboardDragState: { draggedItem: AdvancedTablarItem } | undefined;
	_keyboardResizeState: { item: AdvancedTablarItem } | undefined;
	_pendingFlip: Map<AdvancedTablarItem, DOMRect> | undefined;
	_focusedItem: AdvancedTablarItem | null;
};

/** A tablar whose items come from a list binding, as a real route's do. */
async function createBoundTablar() {
	const view = await XMLView.create({
		definition: `<mvc:View xmlns:mvc="sap.ui.core.mvc"
				xmlns:at="ui5.misc.util.gridvis.advancedtablar">
				<at:AdvancedTablar id="tablar" columns="4" rows="3" dragDropEnabled="true"
					items="{/hus}">
					<at:AdvancedTablarItem key="{key}" column="{column}" row="{row}" />
				</at:AdvancedTablar>
			</mvc:View>`,
	});
	const model = new JSONModel({
		hus: [
			{ key: "a", column: 1, row: 1 },
			{ key: "b", column: 2, row: 1 },
		],
	});
	view.setModel(model);
	view.placeAt("qunit-fixture");
	await nextUIUpdate();
	refreshView = view;
	return { model, tablar: view.byId("tablar") as AdvancedTablar };
}

/**
 * Forces the list binding to rebuild its contexts, which is what an OData
 * refresh does to the aggregation and what the demo route calls after
 * committing a drop. `updateAggregation` reuses the item clones across it
 * and only re-sets their binding contexts.
 */
async function refreshBinding(model: JSONModel) {
	model.refresh(true);
	await nextUIUpdate();
}

QUnit.test("a refresh mid keyboard drag does not strand the gesture", async (assert: Assert) => {
	const { model, tablar } = await createBoundTablar();
	const internals = tablar as unknown as GestureInternals;
	const [a] = tablar.getItems();
	const cell = a.getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space");
	// Assert on primitives only: a failing assertion makes QUnit dump both
	// operands, and the gesture state holds a control whose object graph
	// reaches the whole core, which overflows the reporter's stack.
	assert.strictEqual(!!internals._keyboardDragState, true, "Keyboard drag picked the item up");

	await refreshBinding(model);

	assert.strictEqual(
		!!internals._keyboardDragState,
		false,
		"The gesture is ended rather than left holding a destroyed item",
	);
	assert.strictEqual(!!internals._pendingFlip, false, "No captured rectangles survive either");
	assert.strictEqual(
		internals._focusedItem?.isDestroyed() ?? false,
		false,
		"The focus reference does not point at a destroyed element",
	);
});

QUnit.test("a refresh mid keyboard resize does not strand the gesture", async (assert: Assert) => {
	const { model, tablar } = await createBoundTablar();
	tablar.setResizeEnabled(true);
	await nextUIUpdate();
	const internals = tablar as unknown as GestureInternals;
	const [a] = tablar.getItems();
	const cell = a.getDomRef() as HTMLElement;
	cell.focus();
	dispatchKey(cell, " ", "Space", true);
	assert.strictEqual(!!internals._keyboardResizeState, true, "Keyboard resize mode entered");

	await refreshBinding(model);

	assert.strictEqual(
		!!internals._keyboardResizeState,
		false,
		"The resize session is ended rather than left holding a destroyed item",
	);
});

// Regression: `updateItems` nulled the focus reference on every binding
// update, on the premise that a refresh destroys every item clone. It does
// not - `ManagedObjectBindingSupport`'s `update` reuses the existing
// children and only re-sets their binding contexts - so the reference was
// dropped for a cell that was still rendered. The renderer then handed the
// tab stop to the first root item, and the next arrow key navigated from
// there instead of from the cell the user was on.
QUnit.test("a refresh keeps the focus reference on a surviving cell", async (assert: Assert) => {
	const { model, tablar } = await createBoundTablar();
	const internals = tablar as unknown as GestureInternals;
	const [, b] = tablar.getItems();
	(b.getDomRef() as HTMLElement).focus();
	assert.strictEqual(internals._focusedItem?.getKey(), "b", "The focused cell is recorded");

	await refreshBinding(model);

	assert.strictEqual(
		internals._focusedItem?.getKey(),
		"b",
		"The refresh leaves the reference on the same cell",
	);
	assert.strictEqual(
		(tablar.getItems()[1].getDomRef() as HTMLElement).getAttribute("tabindex"),
		"0",
		"So the tab stop stays there rather than jumping to the first root cell",
	);
});

// ============================================================
// Module: AdvancedTablar - renderer warns on an out-of-range position
// ============================================================
QUnit.module("AdvancedTablar - renderer warns on an out-of-range position");

QUnit.test(
	"a position at or below zero is named in the log",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const item = createItem({ key: "A", column: 0, row: -1 });
		const t = createAdvancedTablar({ columns: 3, rows: 3, items: [item] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const call = warningStub
			.getCalls()
			.find((c) => String(c.args[0]).includes("out-of-range position"));
		assert.ok(call, "Log.warning reports the position");
		assert.ok(String(call!.args[0]).includes("'A'"), "Warning names the item by key");
		t.destroy();
	},
);

QUnit.test(
	"a valid position stays quiet, and so does an absent item",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const ok = createItem({ key: "A", column: 1, row: 1 });
		const absent = createItem({ key: "B", column: 0, row: 0, present: false });
		const t = createAdvancedTablar({ columns: 3, rows: 3, items: [ok, absent] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const call = warningStub
			.getCalls()
			.find((c) => String(c.args[0]).includes("out-of-range position"));
		assert.notOk(call, "No position warning");
		t.destroy();
	},
);

// Regression: the warning above shipped without the clamp that belongs
// with it. `clampItemRect` only clamped the high end, so a 0 or negative
// anchor reached CSS untouched - `grid-column: 0 / span 1` is invalid
// grammar and the browser auto-places the cell, and a negative line counts
// from the far edge. Either way the cell rendered somewhere arbitrary
// instead of inside the explicit tracks.
QUnit.test("a position at or below zero renders inside the tracks", async (assert: Assert) => {
	const item = createItem({ key: "A", column: 0, row: -1 });
	const t = createAdvancedTablar({ columns: 3, rows: 3, items: [item] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const style = (item.getDomRef() as HTMLElement).style;
	assert.strictEqual(style.gridColumnStart, "1", "Column is clamped to the first track");
	assert.strictEqual(style.gridRowStart, "1", "Row is clamped to the first track");
	t.destroy();
});

// ============================================================
// Module: AdvancedTablar - frame keys and commit policy
// ============================================================
// The real drop path resolves the destination frame with
// `document.elementsFromPoint`, which returns nothing for the negative
// coordinates qunit-fixture normally sits at. These tests move the fixture
// on-screen so a cross-frame drop can be driven through the same code a
// user's pointer goes through, and put it back afterwards.
QUnit.module("AdvancedTablar - frame keys and commit policy", {
	beforeEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		fixture.style.position = "absolute";
		fixture.style.top = "0";
		fixture.style.left = "0";
		fixture.style.zIndex = "10000";
	},
	afterEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		for (const prop of ["position", "top", "left", "z-index"]) {
			fixture.style.removeProperty(prop);
		}
	},
});

type DropInternals = { _onDrop(event: { getParameter(name: string): unknown }): void };

// Regression: `_pixelToLogical` measured the pointer from the grid's
// border-box edge but walked content-box track sizes. The root grid has no
// padding so it never showed, but this PR gives every inner grid 2px, which
// shifts every boundary and leaves a dead band at the far edge where
// `inTracks` reads false and the drop is silently discarded.
QUnit.test("the far edge of an inner frame is still inside its tracks", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 3,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 1,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		width: "800px",
		height: "600px",
		items: [container, child],
	});
	child.setStackParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const innerGrid = (t.getDomRef() as HTMLElement).querySelector(
		'[data-advancedtablar-grid="inner"]',
	) as HTMLElement;
	const cs = window.getComputedStyle(innerGrid);
	const rect = innerGrid.getBoundingClientRect();
	const padRight = Number.parseFloat(cs.paddingRight) + Number.parseFloat(cs.borderRightWidth);
	// One pixel inside the last track's true right edge.
	const x = rect.right - padRight - 1;
	const y = rect.top + rect.height / 2;

	const mapped = (
		t as unknown as {
			_pixelToLogical(
				el: HTMLElement,
				x: number,
				y: number,
				tracks?: unknown,
				frame?: { columns: number; rows: number; rotation: number },
			): { column: number; row: number; inTracks: boolean };
		}
	)._pixelToLogical(innerGrid, x, y, undefined, { columns: 2, rows: 1, rotation: 0 });

	assert.ok(mapped.inTracks, "Far edge of the inner frame is inside its tracks");
	assert.strictEqual(mapped.column, 2, "It maps to the last inner column");
	t.destroy();
});

// Regression: the grab cell was always mapped against the ROOT grid, but
// a nested item's own column/row are inner-frame coordinates. The drag
// offset subtracted one from the other, so dragging a nested child inside
// its own container resolved to the wrong cell - blocked, or committed
// somewhere the user did not aim.
QUnit.test(
	"dragstart records the grab cell in the dragged item's own frame",
	async (assert: Assert) => {
		// Root column 3 so the container's inner (1,1) and the root cell under
		// it are different coordinates; at root (1,1) the bug is invisible.
		const container = createItem({
			key: "container",
			column: 3,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const child = createItem({ key: "child", column: 1, row: 1 });
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			dragDropEnabled: true,
			width: "800px",
			height: "600px",
			items: [container, child],
		});
		child.setStackParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const rect = (child.getDomRef() as HTMLElement).getBoundingClientRect();
		let startPos: { column: number; row: number } | undefined;
		const event = {
			getParameter(name: string): unknown {
				if (name === "target") return child;
				if (name === "browserEvent")
					return {
						clientX: rect.left + rect.width / 2,
						clientY: rect.top + rect.height / 2,
					};
				if (name === "dragSession")
					return {
						setComplexData(key: string, value: unknown): void {
							if (key === "advancedtablarStartPos")
								startPos = value as { column: number; row: number };
						},
					};
				return undefined;
			},
			preventDefault() {},
		};
		(t as unknown as { _onDragStart(e: typeof event): void })._onDragStart(event);

		assert.strictEqual(startPos?.column, 1, "Grab column is the inner-frame column");
		assert.strictEqual(startPos?.row, 1, "Grab row is the inner-frame row");
		t.destroy();
	},
);

// Regression: the mirror image of the case above. `_pointToFrameCell`
// hit-tests the frame *under the cursor*, and a container's inner grid
// fills its cell, so grabbing a container anywhere over its own inner
// well recorded a grab cell in INNER coordinates while the container's
// own column/row are ROOT coordinates. The offset subtracted one frame
// from the other and the container became undraggable except by its
// header strip.
QUnit.test(
	"dragstart records a container's grab cell in the root frame",
	async (assert: Assert) => {
		// No title, so the inner grid fills the cell with no header strip
		// to offset. Root (3,1) span 2x2 at 60px cells puts the container
		// over root columns 3-4 and rows 1-2.
		const container = createItem({
			key: "container",
			column: 3,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const child = createItem({ key: "child", column: 1, row: 1 });
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			items: [container, child],
		});
		child.setStackParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		const innerGrid = (container.getDomRef() as HTMLElement).querySelector(
			':scope > [data-advancedtablar-grid="inner"]',
		) as HTMLElement;
		// Over inner cell (2,2), which lies in root cell (4,2).
		const point = cellCentre(innerGrid, 2, 2, 2, 2);

		let startPos: { column: number; row: number } | undefined;
		const event = {
			getParameter(name: string): unknown {
				if (name === "target") return container;
				if (name === "browserEvent") return point;
				if (name === "dragSession")
					return {
						setComplexData(key: string, value: unknown): void {
							if (key === "advancedtablarStartPos")
								startPos = value as { column: number; row: number };
						},
					};
				return undefined;
			},
			preventDefault() {},
		};
		(t as unknown as { _onDragStart(e: typeof event): void })._onDragStart(event);

		assert.strictEqual(startPos?.column, 4, "Grab column is the root cell under the cursor");
		assert.strictEqual(startPos?.row, 2, "Grab row is the root cell under the cursor");
		t.destroy();
	},
);

/** Centre of the frame grid's cell at 1-based (column, row). */
function cellCentre(grid: HTMLElement, column: number, row: number, columns: number, rows: number) {
	const rect = grid.getBoundingClientRect();
	return {
		clientX: rect.left + (rect.width / columns) * (column - 0.5),
		clientY: rect.top + (rect.height / rows) * (row - 0.5),
	};
}

/** Releases `item` over a point, driving the control's real drop path. */
function dropAt(
	tablar: AdvancedTablar,
	item: AdvancedTablarItem,
	point: { clientX: number; clientY: number },
) {
	(tablar as unknown as DropInternals)._onDrop({
		getParameter(name: string): unknown {
			if (name === "dragSession") {
				return {
					getComplexData: (key: string) =>
						key === "advancedtablarStartPos"
							? { column: item.getColumn(), row: item.getRow() }
							: undefined,
				};
			}
			if (name === "browserEvent") return point;
			if (name === "draggedControl") return item;
			return undefined;
		},
	});
}

/**
 * A tray holding one container and one loose item, sized so every cell is
 * a known 60px box. The container carries no title, so its inner grid
 * fills the cell with no header strip to offset.
 */
async function createTray() {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, stackParentKey: "pallet" });
	const loose = createItem({ key: "loose", column: 4, row: 1 });
	const tablar = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
		dragDropEnabled: true,
		items: [pallet, carton, loose],
	});
	tablar.setKey("TRAY-1");
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();
	const innerGrid = (pallet.getDomRef() as HTMLElement).querySelector(
		':scope > [data-advancedtablar-grid="inner"]',
	) as HTMLElement;
	return { tablar, pallet, carton, loose, innerGrid };
}

QUnit.test("a stack drop reports both frame keys", async (assert: Assert) => {
	const { tablar, pallet, loose, innerGrid } = await createTray();
	let payload: Record<string, unknown> | null = null;
	tablar.attachDrop((event) => {
		payload = event.getParameters() as unknown as Record<string, unknown>;
	});

	dropAt(tablar, loose, cellCentre(innerGrid, 2, 1, 2, 2));

	assert.ok(payload, "drop fired");
	assert.strictEqual(payload!.action, "stack", "Cross-frame drop into a container is a stack");
	assert.strictEqual(payload!.targetParentKey, "pallet", "Destination frame reported by key");
	assert.strictEqual(
		payload!.sourceParentKey,
		"TRAY-1",
		"Root source frame reported as the tablar's own key",
	);
	assert.strictEqual(payload!.targetParent, pallet, "Control reference still carried alongside");
	assert.strictEqual(loose.getStackParentKey(), "pallet", "Commit wrote the parent key");
	tablar.destroy();
});

QUnit.test("a stack drop onto a taken cell trades the two items", async (assert: Assert) => {
	const { tablar, carton, loose, innerGrid } = await createTray();
	tablar.setDropSwapEnabled(true);
	await nextUIUpdate();
	let payload: Record<string, unknown> | null = null;
	tablar.attachDrop((event) => {
		payload = event.getParameters() as unknown as Record<string, unknown>;
	});

	// Inner (1,1) is the carton's cell, so the drop is cross-frame onto an
	// occupied target: the loose item takes it, the carton takes the root
	// cell the loose item is leaving.
	dropAt(tablar, loose, cellCentre(innerGrid, 1, 1, 2, 2));

	assert.strictEqual(payload!.action, "stack", "still named for where the drag landed");
	assert.strictEqual(loose.getStackParentKey(), "pallet", "the dragged item joined the pallet");
	assert.strictEqual(loose.getColumn(), 1, "at the contested inner column");
	assert.strictEqual(carton.getStackParentKey(), "TRAY-1", "the carton left the pallet");
	assert.strictEqual(carton.getColumn(), 4, "into the vacated root column");
	assert.strictEqual(carton.getRow(), 1, "and the vacated root row");
	tablar.destroy();
});

QUnit.test("an unstack drop reports the tablar key as the destination", async (assert: Assert) => {
	const { tablar, carton } = await createTray();
	const rootGrid = tablar.getDomRef("grid") as HTMLElement;
	let payload: Record<string, unknown> | null = null;
	tablar.attachDrop((event) => {
		payload = event.getParameters() as unknown as Record<string, unknown>;
	});

	dropAt(tablar, carton, cellCentre(rootGrid, 4, 3, 4, 3));

	assert.ok(payload, "drop fired");
	assert.strictEqual(payload!.action, "unstack", "Drop back onto the root grid is an unstack");
	assert.strictEqual(payload!.targetParentKey, "TRAY-1", "Root destination reported by tray key");
	assert.strictEqual(
		payload!.sourceParentKey,
		"pallet",
		"Source frame reported by container key",
	);
	assert.strictEqual(
		carton.getStackParentKey(),
		"TRAY-1",
		"Commit writes the tray key, matching what the payload reported",
	);
	tablar.destroy();
});

// Regression: a container's inner grid fills its cell and stays hit-testable
// while it is dragged, so a cursor still over the old footprint resolved to
// the container's own frame and the nudge was blocked as a self-stack.
QUnit.test("a container moves onto a cell under its own footprint", async (assert: Assert) => {
	const { tablar, pallet, innerGrid } = await createTray();
	let payload: Record<string, unknown> | null = null;
	tablar.attachDrop((event) => {
		payload = event.getParameters() as unknown as Record<string, unknown>;
	});

	// Inner (2,1) is empty and lies over root (2,1), one column right.
	dropAt(tablar, pallet, cellCentre(innerGrid, 2, 1, 2, 2));

	assert.strictEqual(payload!.action, "move", "resolved in the frame the container lives in");
	assert.strictEqual(pallet.getColumn(), 2, "the container moved one column right");
	assert.strictEqual(pallet.getStackParentKey(), "", "and stayed at the root");
	tablar.destroy();
});

QUnit.test("dragDropAutoUpdate false writes nothing on a stack drop", async (assert: Assert) => {
	const { tablar, loose, innerGrid } = await createTray();
	tablar.setDragDropAutoUpdate(false);
	await nextUIUpdate();
	let payload: Record<string, unknown> | null = null;
	tablar.attachDrop((event) => {
		payload = event.getParameters() as unknown as Record<string, unknown>;
	});

	dropAt(tablar, loose, cellCentre(innerGrid, 2, 1, 2, 2));

	assert.strictEqual(payload!.action, "stack", "The event still reports the resolved action");
	assert.strictEqual(payload!.targetParentKey, "pallet", "And still names the destination frame");
	assert.strictEqual(loose.getStackParentKey(), "", "Parent key untouched");
	assert.strictEqual(loose.getColumn(), 4, "Column untouched");
	assert.strictEqual(loose.getRow(), 1, "Row untouched");
	tablar.destroy();
});

QUnit.test("a non-present item is absent from the grid", async (assert: Assert) => {
	const placed = createItem({ key: "placed", column: 1, row: 1 });
	const unplaced = createItem({ key: "unplaced", column: 1, row: 1, present: false });
	const tablar = createAdvancedTablar({
		columns: 3,
		rows: 2,
		dragDropEnabled: true,
		items: [placed, unplaced],
	});
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	assert.strictEqual(unplaced.getDomRef(), null, "Not rendered");
	assert.ok(placed.getDomRef(), "The present item sharing its cell still renders");

	// The point of the property: both items bind column 1 / row 1 because
	// validateProperty turned the unplaced one's null into the default, and
	// the collision engine must not see them as sharing a cell.
	const internals = tablar as unknown as AdvancedTablarResolveDropInternals;
	const resolved = internals._resolveDropAction(
		placed,
		1,
		1,
		{ columnSpan: 1, rowSpan: 1 },
		null,
	);
	assert.deepEqual(resolved.occupyingItems, [], "Absent item is not a collision occupant");
	tablar.destroy();
});

QUnit.test("arrow navigation skips a non-present item", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1, title: "a" });
	const gap = createItem({ key: "gap", column: 2, row: 1, title: "gap", present: false });
	const c = createItem({ key: "c", column: 3, row: 1, title: "c" });
	const tablar = createAdvancedTablar({ columns: 4, rows: 3, items: [a, gap, c] });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	navInternals(tablar)._focusItemRef(a);
	navInternals(tablar).onsapright(fakeArrowEvent());

	assert.strictEqual(
		focusedTitle(tablar),
		"c",
		"Focus lands past the absent cell rather than on it",
	);
	tablar.destroy();
});

// Without this the grid loses its only tab stop: the renderer hands the
// roving tabindex to the focused item, and an item that stopped being
// present never renders a cell to carry it.
QUnit.test("a focused item going absent releases the tab stop", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1, title: "a" });
	const b = createItem({ key: "b", column: 2, row: 1, title: "b" });
	const tablar = createAdvancedTablar({ columns: 4, rows: 3, items: [a, b] });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();
	navInternals(tablar)._focusItemRef(b);
	await nextUIUpdate();

	b.setProperty("present", false);
	await nextUIUpdate();

	const tabStops = (tablar.getDomRef() as HTMLElement).querySelectorAll(
		'.ui5MiscUtilAdvancedTablarCell[tabindex="0"]',
	);
	assert.strictEqual(tabStops.length, 1, "Exactly one cell still carries the tab stop");
	assert.strictEqual(
		tabStops[0].id,
		a.getId(),
		"And it fell back to the first remaining root item",
	);
	tablar.destroy();
});

QUnit.test("a non-present container hides its children", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, stackParentKey: "pallet" });
	const tablar = createAdvancedTablar({ columns: 4, rows: 3, items: [pallet, carton] });
	tablar.placeAt("qunit-fixture");
	await nextUIUpdate();
	assert.ok(carton.getDomRef(), "Child renders while the container is present");

	pallet.setProperty("present", false);
	await nextUIUpdate();

	assert.strictEqual(pallet.getDomRef(), null, "Container gone");
	assert.strictEqual(
		carton.getDomRef(),
		null,
		"Child goes with it rather than falling back to the root frame",
	);
	tablar.destroy();
});

// ============================================================
// Module: AdvancedTablar - nested renderer DOM
// ============================================================
QUnit.module("AdvancedTablar - nested renderer DOM");

QUnit.test("container item emits inner grid DOM", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		title: "Container",
	});
	const child = createItem({ key: "child", column: 1, row: 1, title: "Child" });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		items: [container, child],
	});
	child.setStackParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const containerCell = container.getDomRef() as HTMLElement;
	assert.ok(
		containerCell.classList.contains("ui5MiscUtilAdvancedTablarCell--container"),
		"Container cell carries the --container class",
	);
	assert.ok(
		containerCell.hasAttribute("data-stack-child-count"),
		"Container cell carries data-stack-child-count",
	);
	const innerGrid = containerCell.querySelector(
		'[data-advancedtablar-grid="inner"]',
	) as HTMLElement | null;
	assert.ok(innerGrid !== null, "Inner grid is rendered inside the container cell");
	const childCell = child.getDomRef() as HTMLElement;
	assert.ok(
		innerGrid !== null && innerGrid.contains(childCell),
		"Child cell renders as a descendant of the inner grid",
	);
	t.destroy();
});

QUnit.test("inner grid carries parent id", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		items: [container, child],
	});
	child.setStackParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const innerGrid = (container.getDomRef() as HTMLElement).querySelector(
		'[data-advancedtablar-grid="inner"]',
	) as HTMLElement | null;
	assert.ok(innerGrid !== null, "Inner grid exists");
	assert.strictEqual(
		innerGrid!.getAttribute("data-advancedtablar-parent-id"),
		container.getId(),
		"data-advancedtablar-parent-id matches the container's UI5 id",
	);
	t.destroy();
});

QUnit.test(
	"container item with content aggregation logs warning",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warningStub = this.stub(Log, "warning");
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		container.addContent(new Text({ text: "ignored" }));
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [container],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const call = warningStub
			.getCalls()
			.find(
				(c) =>
					typeof c.args[0] === "string" &&
					(c.args[0] as string).includes("'content' aggregation"),
			);
		assert.ok(call, "Log.warning names the ignored content aggregation");
		assert.ok(
			(call!.args[0] as string).includes("'container'"),
			"Warning identifies the misconfigured item by key",
		);
		t.destroy();
	},
);

QUnit.test(
	"non-rendered children: stacked items are not direct children of the root grid",
	async (assert: Assert) => {
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const child = createItem({ key: "child", column: 1, row: 1 });
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [container, child],
		});
		child.setStackParentKey(container.getKey());
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const rootGrid = (t.getDomRef() as HTMLElement).querySelector(
			'[data-advancedtablar-grid="root"]',
		) as HTMLElement;
		assert.ok(rootGrid !== null, "Root grid present");
		const childCell = child.getDomRef() as HTMLElement;
		assert.notStrictEqual(
			childCell.parentElement,
			rootGrid,
			"Stacked child is not a direct child of the root grid",
		);
		const innerGrid = (container.getDomRef() as HTMLElement).querySelector(
			'[data-advancedtablar-grid="inner"]',
		) as HTMLElement;
		assert.strictEqual(
			childCell.parentElement,
			innerGrid,
			"Stacked child is rendered under the inner grid",
		);
		t.destroy();
	},
);

QUnit.test("data-stack-child-count equals direct children count", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 3,
		rowSpan: 2,
		innerColumns: 3,
		innerRows: 2,
	});
	const c1 = createItem({ key: "c1", column: 1, row: 1 });
	const c2 = createItem({ key: "c2", column: 2, row: 1 });
	const c3 = createItem({ key: "c3", column: 3, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		items: [container, c1, c2, c3],
	});
	c1.setStackParentKey(container.getKey());
	c2.setStackParentKey(container.getKey());
	c3.setStackParentKey(container.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const containerCell = container.getDomRef() as HTMLElement;
	assert.strictEqual(
		containerCell.getAttribute("data-stack-child-count"),
		"3",
		"data-stack-child-count reflects the direct children count",
	);
	t.destroy();
});

// Frame-aware keyboard navigation: drill-in on container Down,
// edge-cross on inner Up/Left/Right, within-frame nav otherwise.
QUnit.module("AdvancedTablar - nested keyboard navigation", navHooks);

// The grip is an affordance for a gesture both paths can perform in any
// frame: the keyboard path enters resize mode on the focused cell and the
// pointer path validates the proposal against that cell's own frame.
QUnit.test("a nested cell gets a resize grip too", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1 });
	const root = createItem({ key: "root", column: 4, row: 1 });
	navAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 3,
		resizeEnabled: true,
		items: [container, child, root],
	});
	child.setStackParentKey(container.getKey());
	navAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	const grip = (i: AdvancedTablarItem): boolean =>
		!!(i.getDomRef() as HTMLElement)?.querySelector(
			":scope > [data-advancedtablar-resize-grip]",
		);
	assert.ok(grip(root), "Root cell keeps its grip");
	assert.ok(grip(child), "Nested cell gets one as well");
});

// Regression: `R` resolved its operand through `_focusedItemIndex`, which
// is pinned to the root ancestor, so pressing it on a nested cell rotated
// the container instead of the cell the user was on.
QUnit.test("R on a nested cell rotates that cell", async (assert: Assert) => {
	const container = createItem({
		key: "container",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
		title: "container",
	});
	const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
	navAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 3,
		items: [container, child],
	});
	child.setStackParentKey(container.getKey());
	navAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();

	await pressKey(child, "r");

	assert.strictEqual(child.getRotation(), 90, "The focused nested cell turned");
	assert.strictEqual(container.getRotation(), 0, "Its container was left alone");
	assert.strictEqual(
		(child.getDomRef() as HTMLElement).getAttribute("aria-keyshortcuts"),
		"r",
		"Nested cell advertises the shortcut it can perform",
	);
});

// Regression: same root cause as the focusin case below - Enter on a
// nested cell reported the enclosing container as the pressed item.
QUnit.test(
	"Enter on a nested cell presses that cell, not its container",
	async (assert: Assert) => {
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
			title: "container",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		navAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [container, child],
		});
		child.setStackParentKey(container.getKey());
		navAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		let pressedKey = "";
		navAdvancedTablar.attachPress((e) => {
			pressedKey = (e.getParameter("item") as AdvancedTablarItem | undefined)?.getKey() ?? "";
		});
		await pressKey(child, "Enter");

		assert.strictEqual(pressedKey, "child", "press reports the nested cell");
	},
);

// Regression: a container's DOM contains its nested children's DOM, so a
// `find` over the flat aggregation returned whichever came first - the
// container - whenever it was declared before its child. The demo's own
// data is ordered that way. Focusing a nested cell then recorded the
// container as the focused item, which is what the keyboard-drag and
// rotation guards read.
QUnit.test(
	"focusing a nested cell records that cell, not its container",
	async (assert: Assert) => {
		// Container declared BEFORE its child, as the bound HU service orders them.
		const container = createItem({
			key: "container",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
			title: "container",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		navAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [container, child],
		});
		child.setStackParentKey(container.getKey());
		navAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();

		(child.getDomRef() as HTMLElement).focus();
		await nextUIUpdate();

		assert.strictEqual(
			focusedTitle(navAdvancedTablar),
			"child",
			"Nested cell is the focused item",
		);
	},
);

// Regression: an item carrying its own `rotation` renders with swapped
// spans (the renderer uses `getEffectiveSpans`), so navigation has to
// hit-test the same footprint. The unrotated-frame path used to read the
// raw `getColumnSpan()` / `getRowSpan()`, which made a rotated item's
// footprint the transpose of what was on screen: ArrowDown started below
// a footprint that was never there and skipped the row underneath.
QUnit.test(
	"ArrowDown clears a rotated item using its rendered footprint",
	async (assert: Assert) => {
		// rotation 90 swaps the spans: 1x3 logical renders as 3 wide, 1 tall.
		const rotated = createItem({
			key: "rotated",
			column: 1,
			row: 1,
			columnSpan: 1,
			rowSpan: 3,
			rotation: 90,
			title: "rotated",
		});
		// Directly beneath the rendered footprint, inside the raw one.
		const below = createItem({ key: "below", column: 1, row: 2, title: "below" });
		navAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 4,
			items: [rotated, below],
		});
		navAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navAdvancedTablar)._focusItemRef(rotated);
		navInternals(navAdvancedTablar).onsapdown(fakeArrowEvent());
		assert.strictEqual(
			focusedTitle(navAdvancedTablar),
			"below",
			"ArrowDown reaches the item under the rendered footprint",
		);
	},
);

QUnit.test(
	"ArrowDown on a root container drills into the first inner cell",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		const sibling = createItem({ key: "sibling", column: 2, row: 1, title: "sibling" });
		navAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [root, child, sibling],
		});
		child.setStackParentKey(root.getKey());
		sibling.setStackParentKey(root.getKey());
		navAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navAdvancedTablar)._focusItemRef(root);
		navInternals(navAdvancedTablar).onsapdown(fakeArrowEvent());
		assert.strictEqual(
			focusedTitle(navAdvancedTablar),
			"child",
			"Drilled into first inner cell",
		);
	},
);

QUnit.test(
	"Within an inner frame, ArrowRight moves to the next inner cell",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const left = createItem({ key: "left", column: 1, row: 1, title: "left" });
		const right = createItem({ key: "right", column: 2, row: 1, title: "right" });
		navAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [root, left, right],
		});
		left.setStackParentKey(root.getKey());
		right.setStackParentKey(root.getKey());
		navAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navAdvancedTablar)._focusItemRef(left);
		navInternals(navAdvancedTablar).onsapright(fakeArrowEvent());
		assert.strictEqual(focusedTitle(navAdvancedTablar), "right", "Moved within inner frame");
	},
);

QUnit.test(
	"ArrowUp from the top row of an inner frame focuses the parent cell",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
		navAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [root, child],
		});
		child.setStackParentKey(root.getKey());
		navAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navAdvancedTablar)._focusItemRef(child);
		navInternals(navAdvancedTablar).onsapup(fakeArrowEvent());
		assert.strictEqual(focusedTitle(navAdvancedTablar), "root", "Up exited inner to parent");
	},
);

QUnit.test(
	"ArrowRight from the rightmost column of an inner frame exits to parent's neighbour",
	async (assert: Assert) => {
		const root = createItem({
			key: "root",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
			title: "root",
		});
		const inner = createItem({ key: "inner", column: 2, row: 1, title: "inner" });
		const sibling = createItem({ key: "sibling", column: 3, row: 1, title: "sibling" });
		navAdvancedTablar = createAdvancedTablar({
			columns: 4,
			rows: 3,
			items: [root, inner, sibling],
		});
		inner.setStackParentKey(root.getKey());
		navAdvancedTablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		navInternals(navAdvancedTablar)._focusItemRef(inner);
		navInternals(navAdvancedTablar).onsapright(fakeArrowEvent());
		assert.strictEqual(
			focusedTitle(navAdvancedTablar),
			"sibling",
			"Right at inner edge crossed to parent's right-neighbour in root",
		);
	},
);

QUnit.test("First root cell carries tabindex=0 on initial render", async (assert: Assert) => {
	const a = createItem({ key: "a", column: 1, row: 1, title: "A" });
	const b = createItem({ key: "b", column: 2, row: 1, title: "B" });
	navAdvancedTablar = createAdvancedTablar({ columns: 3, rows: 1, items: [a, b] });
	navAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();
	const aDom = a.getDomRef() as HTMLElement;
	const bDom = b.getDomRef() as HTMLElement;
	assert.strictEqual(
		aDom.getAttribute("tabindex"),
		"0",
		"First root cell is the keyboard entry point",
	);
	assert.strictEqual(
		bDom.getAttribute("tabindex"),
		"-1",
		"Second root cell is not the entry point",
	);
});

QUnit.test("Nested cell renders with tabindex=-1 by default", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 1,
		title: "root",
	});
	const inner = createItem({ key: "inner", column: 1, row: 1, title: "inner" });
	navAdvancedTablar = createAdvancedTablar({ columns: 3, rows: 2, items: [root, inner] });
	inner.setStackParentKey(root.getKey());
	navAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();
	const innerDom = inner.getDomRef() as HTMLElement;
	assert.strictEqual(innerDom.getAttribute("tabindex"), "-1", "Nested cell starts non-tab-stop");
});

QUnit.test("Focusing a nested cell flips its tabindex on next render", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 1,
		title: "root",
	});
	const inner = createItem({ key: "inner", column: 1, row: 1, title: "inner" });
	navAdvancedTablar = createAdvancedTablar({ columns: 3, rows: 2, items: [root, inner] });
	inner.setStackParentKey(root.getKey());
	navAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();
	navInternals(navAdvancedTablar)._focusItemRef(inner);
	navAdvancedTablar.invalidate();
	await nextUIUpdate();
	const innerDom = inner.getDomRef() as HTMLElement;
	const rootDom = root.getDomRef() as HTMLElement;
	assert.strictEqual(
		innerDom.getAttribute("tabindex"),
		"0",
		"Focused nested cell is the tab-stop",
	);
	assert.strictEqual(
		rootDom.getAttribute("tabindex"),
		"-1",
		"Container cell yields tab-stop to its focused child",
	);
});

// Regression: a deeply nested container chain (root container holding
// container children that themselves hold containers) must not let the
// inner grids inflate past their parent cell. Without `min-height: 0` on
// the cell and `flex: 1 1 0; min-height: 0` on the inner grid wrapper,
// CSS Grid + flex defaults cascade min-content sizing all the way up the
// stack and the outer cell's inner grid renders 2-3x taller than its
// allotted track. The visual effect is that sibling root cells appear to
// be at different vertical positions because the over-tall container
// pushes its content past the row gap.
QUnit.test("nested container inner grid stays within its cell", async (assert: Assert) => {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 3,
		innerRows: 2,
	});
	const mid = createItem({
		key: "mid",
		column: 1,
		row: 1,
		innerColumns: 2,
		innerRows: 2,
	});
	const leaf1 = createItem({ key: "leaf1", column: 1, row: 1 });
	const leaf2 = createItem({ key: "leaf2", column: 2, row: 1 });
	const sibling = createItem({ key: "sibling", column: 3, row: 1 });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "6rem",
		cellHeight: "5rem",
		items: [root, mid, leaf1, leaf2, sibling],
	});
	mid.setStackParentKey(root.getKey());
	leaf1.setStackParentKey(mid.getKey());
	leaf2.setStackParentKey(mid.getKey());
	sibling.setStackParentKey(root.getKey());
	t.placeAt("qunit-fixture");
	await nextUIUpdate();

	const cells: HTMLElement[] = [root.getDomRef() as HTMLElement, mid.getDomRef() as HTMLElement];
	for (const cell of cells) {
		const inner = cell.querySelector(
			':scope > [data-advancedtablar-grid="inner"]',
		) as HTMLElement | null;
		if (!inner) continue;
		const cellRect = cell.getBoundingClientRect();
		const innerRect = inner.getBoundingClientRect();
		// 0.5px tolerance for sub-pixel rounding by the layout engine.
		assert.ok(
			innerRect.bottom <= cellRect.bottom + 0.5,
			`inner grid bottom (${innerRect.bottom}) within cell bottom (${cellRect.bottom}) for ${cell.id}`,
		);
		assert.ok(
			innerRect.right <= cellRect.right + 0.5,
			`inner grid right (${innerRect.right}) within cell right (${cellRect.right}) for ${cell.id}`,
		);
	}
	t.destroy();
});

// ============================================================
// Module: AdvancedTablar - keyboard pickup on nested focus
// ============================================================
// Space and Shift+Space act on the focused cell, nested or not, and the
// gesture is bounded by that cell's own frame rather than the root grid.

interface NestedPickupInternals {
	_focusItemRef(item: AdvancedTablarItem): void;
	_keyboardDragState:
		| { draggedItem: AdvancedTablarItem; indicatorCol: number; indicatorRow: number }
		| undefined;
	_keyboardResizeState:
		| { item: AdvancedTablarItem; proposedColSpan: number; proposedRowSpan: number }
		| undefined;
	onsapspace(event: SpaceEvent): void;
	onsapspacemodifiers(event: SpaceEvent): void;
	onsapright(event: SpaceEvent): void;
	onsapdown(event: SpaceEvent): void;
}
const nestedPickupInternals = (t: InstanceType<typeof AdvancedTablar>): NestedPickupInternals =>
	t as unknown as NestedPickupInternals;

type SpaceEvent = {
	isMarked?: () => boolean;
	preventDefault: () => void;
	originalEvent?: KeyboardEvent;
	target?: HTMLElement | null;
};

interface FakeSpaceEvent extends SpaceEvent {
	preventDefaultCalls: number;
}

const fakeSpaceEvent = (originalEvent?: KeyboardEvent): FakeSpaceEvent => {
	const e: FakeSpaceEvent = {
		preventDefaultCalls: 0,
		preventDefault() {
			e.preventDefaultCalls += 1;
		},
		originalEvent,
		target: null,
	};
	return e;
};

let nestedPickupAdvancedTablar: InstanceType<typeof AdvancedTablar> | undefined;
QUnit.module("AdvancedTablar - keyboard pickup on nested focus", {
	afterEach: () => {
		if (nestedPickupAdvancedTablar && !nestedPickupAdvancedTablar.isDestroyed())
			nestedPickupAdvancedTablar.destroy();
		nestedPickupAdvancedTablar = undefined;
	},
});

/** A root container holding one nested child, with the child focused. */
async function createNestedPickupFixture(
	settings: { resizeEnabled?: boolean } = {},
): Promise<{ tablar: AdvancedTablar; child: AdvancedTablarItem }> {
	const root = createItem({
		key: "root",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const child = createItem({ key: "child", column: 1, row: 1, title: "child" });
	nestedPickupAdvancedTablar = createAdvancedTablar({
		columns: 4,
		rows: 3,
		dragDropEnabled: true,
		...settings,
		items: [root, child],
	});
	child.setStackParentKey(root.getKey());
	nestedPickupAdvancedTablar.placeAt("qunit-fixture");
	await nextUIUpdate();
	nestedPickupInternals(nestedPickupAdvancedTablar)._focusItemRef(child);
	return { tablar: nestedPickupAdvancedTablar, child };
}

QUnit.test("Space on a nested-focused cell picks that cell up", async (assert: Assert) => {
	const { tablar, child } = await createNestedPickupFixture();

	let dragged: AdvancedTablarItem | undefined;
	tablar.attachDragStart((event) => {
		dragged = event.getParameter("draggedItem") as AdvancedTablarItem;
	});

	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	nestedPickupInternals(tablar).onsapspace(event);

	assert.strictEqual(dragged, child, "dragStart names the nested cell, not its container");
	assert.strictEqual(
		nestedPickupInternals(tablar)._keyboardDragState?.draggedItem,
		child,
		"the drag session holds the nested item",
	);
	assert.ok(event.preventDefaultCalls >= 1, "event.preventDefault was invoked");
});

QUnit.test("a nested keyboard drag is bounded by its own frame", async (assert: Assert) => {
	const { tablar, child } = await createNestedPickupFixture();
	const internals = nestedPickupInternals(tablar);
	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspace(event);

	internals.onsapright(event);
	assert.strictEqual(
		internals._keyboardDragState?.indicatorCol,
		2,
		"ArrowRight steps to the second inner column",
	);

	// The inner frame is 2x2, so a second step would leave it. The root
	// grid is 4 wide; without frame scoping the indicator would keep going.
	internals.onsapright(event);
	assert.strictEqual(
		internals._keyboardDragState?.indicatorCol,
		2,
		"the far edge of the inner frame stops the walk",
	);
});

QUnit.test("committing a nested drag keeps the item in its container", async (assert: Assert) => {
	const { tablar, child } = await createNestedPickupFixture();
	const internals = nestedPickupInternals(tablar);
	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspace(event);
	internals.onsapdown(event);
	internals.onsapspace(event);
	await nextUIUpdate();

	assert.strictEqual(child.getRow(), 2, "the child moved down inside the inner grid");
	assert.strictEqual(child.getColumn(), 1, "and stayed in its column");
	assert.strictEqual(child.getStackParentKey(), "root", "still a child of the container");
	assert.strictEqual(internals._keyboardDragState, undefined, "the drag session ended");
});

// Regression: the keyboard path reported only the frame keys, so a consumer
// reading `targetParent` took a move inside a container for a root move.
QUnit.test("a nested keyboard drop names its frame on both events", async (assert: Assert) => {
	const { tablar, child } = await createNestedPickupFixture();
	const internals = nestedPickupInternals(tablar);
	const seen: Record<string, string | undefined> = {};
	tablar.attachDropRequested((event) => {
		seen.requestedTarget = event.getParameter("targetParent")?.getKey();
	});
	tablar.attachDrop((event) => {
		seen.dropSource = event.getParameter("sourceParent")?.getKey();
		seen.dropTarget = event.getParameter("targetParent")?.getKey();
	});
	const event = fakeSpaceEvent();
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspace(event);
	internals.onsapdown(event);
	internals.onsapspace(event);

	assert.strictEqual(seen.requestedTarget, "root", "dropRequested carries targetParent");
	assert.strictEqual(seen.dropSource, "root", "drop carries sourceParent");
	assert.strictEqual(seen.dropTarget, "root", "drop carries targetParent");
});

QUnit.test("Shift+Space on a nested-focused cell enters resize mode", async (assert: Assert) => {
	const { tablar, child } = await createNestedPickupFixture({ resizeEnabled: true });
	const internals = nestedPickupInternals(tablar);

	const original = new KeyboardEvent("keydown", {
		key: " ",
		shiftKey: true,
		ctrlKey: false,
		altKey: false,
		metaKey: false,
	});
	const event = fakeSpaceEvent(original);
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspacemodifiers(event);

	assert.strictEqual(
		internals._keyboardResizeState?.item,
		child,
		"resize mode opened on the nested cell",
	);
	assert.ok(event.preventDefaultCalls >= 1, "event.preventDefault was invoked");
});

QUnit.test("a nested resize is bounded by innerColumns", async (assert: Assert) => {
	const { tablar, child } = await createNestedPickupFixture({ resizeEnabled: true });
	const internals = nestedPickupInternals(tablar);
	const original = new KeyboardEvent("keydown", { key: " ", shiftKey: true });
	const event = fakeSpaceEvent(original);
	event.target = child.getDomRef() as HTMLElement;
	internals.onsapspacemodifiers(event);

	internals.onsapright(event);
	assert.strictEqual(
		internals._keyboardResizeState?.proposedColSpan,
		2,
		"grows to the inner frame's width",
	);

	// innerColumns is 2. The root grid is 4 wide; a root-scoped validator
	// would happily accept a third column here.
	internals.onsapright(event);
	assert.strictEqual(
		internals._keyboardResizeState?.proposedColSpan,
		2,
		"and refuses to grow past it",
	);
});

// ============================================================
// Module: AdvancedTablar - regression: nested frames own their focus and overlays
// ============================================================
// The drag-over path resolves its frame with `document.elementsFromPoint`,
// which returns nothing at the negative coordinates qunit-fixture normally
// sits at, so the fixture moves on-screen for the duration of the module.
QUnit.module("AdvancedTablar - regression: nested frames own their focus and overlays", {
	beforeEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		fixture.style.position = "absolute";
		fixture.style.top = "0";
		fixture.style.left = "0";
		fixture.style.zIndex = "10000";
	},
	afterEach: () => {
		const fixture = document.getElementById("qunit-fixture") as HTMLElement;
		for (const prop of ["position", "top", "left", "z-index"]) {
			fixture.style.removeProperty(prop);
		}
	},
});

QUnit.test(
	"a container that stops rendering releases the tab stop its child held",
	async (assert: Assert) => {
		// Regression: the guard only cleared the focus reference when the
		// item itself went away. A nested child stays present and stays in
		// the aggregation when its container stops rendering, so the grid
		// handed the roving tabindex to a cell with no DOM and ended up
		// with no tab stop at all.
		const pallet = createItem({
			key: "pallet",
			column: 1,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 2,
		});
		const carton = createItem({ key: "carton", column: 1, row: 1, stackParentKey: "pallet" });
		const loose = createItem({ key: "loose", column: 4, row: 1 });
		const t = createAdvancedTablar({ columns: 4, rows: 3, items: [pallet, carton, loose] });
		t.placeAt("qunit-fixture");
		await nextUIUpdate();

		navInternals(t)._focusItemRef(carton);
		pallet.setPresent(false);
		await nextUIUpdate();

		const tabStops = (t.getDomRef() as HTMLElement).querySelectorAll(
			'.ui5MiscUtilAdvancedTablarCell[tabindex="0"]',
		);
		assert.strictEqual(tabStops.length, 1, "Exactly one cell carries the roving tab stop");
		assert.strictEqual(tabStops[0], loose.getDomRef(), "The remaining root cell took it over");
		t.destroy();
	},
);

/** Hovers `item` over a point, driving the control's real drag-over path. */
type DragOverInternals = { _onDragOver(event: { getParameter(name: string): unknown }): void };
function dragOverAt(
	tablar: AdvancedTablar,
	item: AdvancedTablarItem,
	point: { clientX: number; clientY: number },
) {
	(tablar as unknown as DragOverInternals)._onDragOver({
		getParameter(name: string): unknown {
			if (name === "dragSession") {
				return {
					getComplexData: (key: string) =>
						key === "advancedtablarStartPos"
							? { column: item.getColumn(), row: item.getRow() }
							: key === "advancedtablarDraggedControl"
								? item
								: undefined,
				};
			}
			if (name === "browserEvent") return point;
			return undefined;
		},
	});
}

QUnit.test(
	"a swap inside a container paints its destination badge in that container's frame",
	async (assert: Assert) => {
		// Regression: the badge was always placed on the root grid's tracks.
		// A within-inner-frame swap reports its displaced placement in the
		// container's coordinate space, so the badge landed on whichever
		// unrelated root cell happened to carry the same numbers.
		const pallet = createItem({
			key: "pallet",
			column: 3,
			row: 1,
			columnSpan: 2,
			rowSpan: 2,
			innerColumns: 2,
			innerRows: 1,
		});
		const left = createItem({ key: "left", column: 1, row: 1, stackParentKey: "pallet" });
		const right = createItem({ key: "right", column: 2, row: 1, stackParentKey: "pallet" });
		const t = createAdvancedTablar({
			columns: 4,
			rows: 3,
			cellWidth: "60px",
			cellHeight: "60px",
			gap: "0px",
			dragDropEnabled: true,
			dropSwapEnabled: true,
			showSwapDestination: true,
			items: [pallet, left, right],
		});
		t.placeAt("qunit-fixture");
		await nextUIUpdate();
		const innerGrid = (pallet.getDomRef() as HTMLElement).querySelector(
			':scope > [data-advancedtablar-grid="inner"]',
		) as HTMLElement;

		dragOverAt(t, left, cellCentre(innerGrid, 2, 1, 2, 1));

		const badge = (t.getDomRef() as HTMLElement).querySelector(
			".ui5MiscUtilAdvancedTablarSwapDestination",
		) as HTMLElement | null;
		assert.ok(badge, "A swap-destination badge was painted");
		assert.strictEqual(
			badge!.parentElement,
			innerGrid,
			"The badge is hosted by the frame its placement is expressed in",
		);
		assert.strictEqual(
			badge!.style.gridColumn,
			"1 / span 1",
			"and names the inner cell the displaced child moves to",
		);
		t.destroy();
	},
);

// Regression: the pointer resize painted its preview with the root grid's
// placement, so a nested cell's inner-frame span landed on whichever root
// track carried the same numbers. The keyboard resize already went through
// the frame-aware painter.
QUnit.test("a nested pointer resize previews in the container's frame", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 3,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, stackParentKey: "pallet" });
	const t = createAdvancedTablar({
		columns: 4,
		rows: 3,
		cellWidth: "60px",
		cellHeight: "60px",
		gap: "0px",
		resizeEnabled: true,
		items: [pallet, carton],
	});
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	const grip = (carton.getDomRef() as HTMLElement).querySelector(
		".ui5MiscUtilAdvancedTablarCell__resizeGrip",
	) as HTMLElement;
	const rect = (carton.getDomRef() as HTMLElement).getBoundingClientRect();

	dispatchPointer(grip, "pointerdown", rect.right - 1, rect.bottom - 1);
	dispatchPointer(grip, "pointermove", rect.right + rect.width * 1.2, rect.bottom - 1);

	const indicator = t.getDomRef("dropIndicator") as HTMLElement;
	assert.strictEqual(indicator.style.gridColumn, "", "not placed on the root grid's tracks");
	assert.strictEqual(indicator.style.position, "absolute", "placed over the container instead");
	dispatchPointer(grip, "pointerup", rect.right + rect.width * 1.2, rect.bottom - 1);
	t.destroy();
});

// Regression: after a render with a nested cell focused, the renderer gave
// that cell the tab stop, and on leaving the grid ItemNavigation parked a
// second one on its root ancestor. Nothing cleared the nested one.
QUnit.test("leaving the grid from a nested cell leaves one tab stop", async (assert: Assert) => {
	const pallet = createItem({
		key: "pallet",
		column: 1,
		row: 1,
		columnSpan: 2,
		rowSpan: 2,
		innerColumns: 2,
		innerRows: 2,
	});
	const carton = createItem({ key: "carton", column: 1, row: 1, stackParentKey: "pallet" });
	const loose = createItem({ key: "loose", column: 4, row: 1 });
	const t = createAdvancedTablar({ columns: 4, rows: 3, items: [pallet, carton, loose] });
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	navInternals(t)._focusItemRef(carton);
	t.invalidate();
	await nextUIUpdate();

	(carton.getDomRef() as HTMLElement).blur();
	await new Promise((resolve) => setTimeout(resolve, 50));

	const tabStops = (t.getDomRef() as HTMLElement).querySelectorAll(
		'.ui5MiscUtilAdvancedTablarCell[tabindex="0"]',
	);
	assert.strictEqual(tabStops.length, 1, "Exactly one cell carries the roving tab stop");
	t.destroy();
});
