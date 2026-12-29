import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
// @ts-expect-error -- sap/ui/qunit/QUnitUtils has no type declaration in @openui5/types
import qutils from "sap/ui/qunit/QUnitUtils";
import InvisibleText from "sap/ui/core/InvisibleText";
import DragInfo from "sap/ui/core/dnd/DragInfo";
import Localization from "sap/base/i18n/Localization";
import Log from "sap/base/Log";
import Input from "sap/m/Input";
import Text from "sap/m/Text";
import CompartmentGrid from "ui5/misc/util/spatial/compartmentgrid/CompartmentGrid";
import CompartmentGridItem from "ui5/misc/util/spatial/compartmentgrid/CompartmentGridItem";
import CompartmentGridRenderer from "ui5/misc/util/spatial/compartmentgrid/CompartmentGridRenderer";
import type RenderManager from "sap/ui/core/RenderManager";

// CompartmentGrid listens on UI5's `tap` pseudo-event (the unified mouse + touch
// activation event), so QUnit dispatch via `dom.click()` does not trigger
// it. Tests use UI5's canonical `qutils.triggerTouchEvent("tap", dom)`
// helper, which builds a real `jQuery.Event` (with the setMarked/isMarked
// tap mark UI5 attaches) and invokes the
// closest control's `ontap` handler.
//
// The item DOM resolves to CompartmentGridItem (a control with no `ontap`),
// so we pass CompartmentGrid's root DOM for closest-control resolution and override
// `event.target` via oParams to point at the item.
const triggerTap = qutils.triggerTouchEvent.bind(qutils) as (
	name: string,
	target: HTMLElement,
	params?: Record<string, unknown>,
) => void;
function tapOnItem(
	t: CompartmentGrid,
	dom: HTMLElement,
	key: string,
	params?: Record<string, unknown>,
): void {
	const segDom = dom.querySelector(`[data-compartmentgrid-key="${key}"]`) as HTMLElement;
	const compartmentGridDom = t.getDomRef() as HTMLElement;
	triggerTap("tap", compartmentGridDom, { target: segDom, ...params });
}

QUnit.module("CompartmentGrid");

QUnit.test("default property values", (assert: Assert) => {
	const t = new CompartmentGrid();
	assert.strictEqual(t.getTitle(), "");
	assert.strictEqual(t.getSubtitle(), "");
	assert.strictEqual(t.getColumns(), 2);
	assert.strictEqual(t.getRows(), 2);
	assert.strictEqual(t.getStartCorner(), "TopLeft");
	assert.strictEqual(t.getSelectedKey(), "");
	assert.strictEqual(t.getHeaderTextAlign(), "Begin");
	t.destroy();
});

QUnit.module("CompartmentGrid - dimension clamp");

QUnit.test("columns > 9 clamps to 9 with warning", (assert: Assert) => {
	const t = new CompartmentGrid();
	t.setColumns(12);
	assert.strictEqual(t.getColumns(), 9, "clamped to 9");
	t.destroy();
});

QUnit.test("rows > 9 clamps to 9 with warning", (assert: Assert) => {
	const t = new CompartmentGrid();
	t.setRows(15);
	assert.strictEqual(t.getRows(), 9, "clamped to 9");
	t.destroy();
});

QUnit.test("columns < 1 clamps to 1", (assert: Assert) => {
	const t = new CompartmentGrid();
	t.setColumns(0);
	assert.strictEqual(t.getColumns(), 1);
	t.destroy();
});

QUnit.test("columns = 9 is accepted verbatim", (assert: Assert) => {
	const t = new CompartmentGrid();
	t.setColumns(9);
	assert.strictEqual(t.getColumns(), 9);
	t.destroy();
});

QUnit.test("null columns / rows restore the default instead of clamping to 1", (assert: Assert) => {
	const t = new CompartmentGrid({ columns: 5, rows: 5 });
	t.resetProperty("columns");
	t.setRows(null as unknown as number);
	assert.strictEqual(t.getColumns(), 2, "resetProperty restores the default columns");
	assert.strictEqual(t.getRows(), 2, "setRows(null) restores the default rows");
	t.destroy();
});

async function placeAndRender(t: CompartmentGrid): Promise<HTMLElement> {
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t.getDomRef() as HTMLElement;
}

QUnit.module("CompartmentGrid - outer shell rendering");

QUnit.test(
	"outer wrapper has ui5MiscUtilCompartmentGrid class and no role",
	async (assert: Assert) => {
		const t = new CompartmentGrid({ title: "Labelled" });
		const dom = await placeAndRender(t);
		assert.ok(
			dom.classList.contains("ui5MiscUtilCompartmentGrid"),
			"outer wrapper has control class",
		);
		assert.strictEqual(dom.getAttribute("role"), null, "outer wrapper has no role");
		const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
		assert.ok(shell, "shell element present");
		assert.strictEqual(
			shell.getAttribute("role"),
			"region",
			"shell carries role=region when labelled",
		);
		t.destroy();
	},
);

QUnit.test("header omitted when title / subtitle both empty", async (assert: Assert) => {
	const t = new CompartmentGrid();
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.querySelector(".ui5MiscUtilCompartmentGrid__header"), null);
	t.destroy();
});

QUnit.test("header renders when title is set", async (assert: Assert) => {
	const t = new CompartmentGrid({ title: "HU-001" });
	const dom = await placeAndRender(t);
	const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header");
	assert.ok(header);
	assert.strictEqual(
		header?.querySelector(".ui5MiscUtilCompartmentGrid__title")?.textContent,
		"HU-001",
	);
	t.destroy();
});

QUnit.test("subtitle renders only when set", async (assert: Assert) => {
	const t = new CompartmentGrid({ title: "X", subtitle: "Mixed batch" });
	const dom = await placeAndRender(t);
	assert.strictEqual(
		dom.querySelector(".ui5MiscUtilCompartmentGrid__subtitle")?.textContent,
		"Mixed batch",
	);
	t.destroy();
});

QUnit.test("shell aria-labelledby resolves to title when set", async (assert: Assert) => {
	const t = new CompartmentGrid({ title: "CompartmentGrid Y" });
	const dom = await placeAndRender(t);
	const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
	const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
	assert.ok(header, "header rendered");
	assert.strictEqual(
		shell.getAttribute("aria-labelledby"),
		header.id,
		"shell aria-labelledby points to header",
	);
	assert.strictEqual(dom.getAttribute("aria-label"), null, "outer wrapper has no aria-label");
	t.destroy();
});

QUnit.test(
	"shell has no role=region and no aria-labelledby when no label source is present",
	async (assert: Assert) => {
		// An unnamed region landmark is an ARIA 1.2 / APG violation; the
		// shell falls back to a plain div when neither `title`, the
		// `header` aggregation, nor `ariaLabelledBy` supplies a name.
		const t = new CompartmentGrid();
		const dom = await placeAndRender(t);
		const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
		assert.notOk(shell.hasAttribute("role"), "no role on shell when unlabelled");
		assert.notOk(
			shell.hasAttribute("aria-labelledby"),
			"no aria-labelledby when no label source",
		);
		assert.notOk(dom.hasAttribute("aria-label"), "outer wrapper has no aria-label");
		t.destroy();
	},
);

QUnit.test(
	"grid has role=list and does not carry aria-colcount/aria-rowcount",
	async (assert: Assert) => {
		// `__grid` carries role=list (matching `sap.f.GridContainer`); the
		// APG grid pattern does not model spanning items in a free-form
		// CSS Grid layout. aria-colcount / aria-rowcount are only valid on
		// role=grid / treegrid.
		const t = new CompartmentGrid({ columns: 3, rows: 4 });
		const dom = await placeAndRender(t);
		const grid = dom.querySelector(".ui5MiscUtilCompartmentGrid__grid") as HTMLElement;
		assert.strictEqual(grid.getAttribute("role"), "list");
		assert.notOk(grid.hasAttribute("aria-colcount"), "no aria-colcount on role=list");
		assert.notOk(grid.hasAttribute("aria-rowcount"), "no aria-rowcount on role=list");
		assert.ok(grid.style.gridTemplateColumns.includes("repeat(3"));
		assert.ok(grid.style.gridTemplateRows.includes("repeat(4"));
		t.destroy();
	},
);

QUnit.module("CompartmentGrid - item placement");

QUnit.test("single item renders with correct grid-column/grid-row", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		items: [new CompartmentGridItem({ key: "A", logPos: 12, title: "A" })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.ok(cell);
	assert.strictEqual(cell.style.gridColumn, "2 / span 1");
	assert.strictEqual(cell.style.gridRow, "1 / span 1");
	t.destroy();
});

QUnit.test("span > 1 renders correct grid-column-span", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11, columnSpan: 2 }),
			new CompartmentGridItem({ key: "B", logPos: 21 }),
			new CompartmentGridItem({ key: "C", logPos: 22 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.strictEqual(a.style.gridColumn, "1 / span 2");
	t.destroy();
});

QUnit.test("full cover leaves no empty cells", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		items: [new CompartmentGridItem({ key: "A", logPos: 11, columnSpan: 2, rowSpan: 2 })],
	});
	const dom = await placeAndRender(t);
	const empties = dom.querySelectorAll(".ui5MiscUtilCompartmentGridItem--empty");
	assert.strictEqual(empties.length, 0);
	t.destroy();
});

QUnit.test("default title/subtitle render when content is empty", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [new CompartmentGridItem({ key: "A", logPos: 11, title: "Hi", subtitle: "Sub" })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.strictEqual(
		cell.querySelector(".ui5MiscUtilCompartmentGridItem__title")?.textContent,
		"Hi",
	);
	assert.strictEqual(
		cell.querySelector(".ui5MiscUtilCompartmentGridItem__subtitle")?.textContent,
		"Sub",
	);
	t.destroy();
});

QUnit.test("invalid logPos skips placement", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [
			new CompartmentGridItem({ key: "bad", logPos: 0 }),
			new CompartmentGridItem({ key: "ok", logPos: 11 }),
		],
	});
	const dom = await placeAndRender(t);
	assert.notOk(dom.querySelector('[data-compartmentgrid-key="bad"]'), "bad item not rendered");
	assert.ok(dom.querySelector('[data-compartmentgrid-key="ok"]'), "good item rendered");
	t.destroy();
});

QUnit.test("overflowing span is clamped", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		items: [new CompartmentGridItem({ key: "A", logPos: 12, columnSpan: 3 })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.strictEqual(cell.style.gridColumn, "2 / span 1", "clamped from 3 to 1");
	t.destroy();
});

QUnit.test("startCorner TopRight mirrors placement", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		startCorner: "TopRight",
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.strictEqual(cell.style.gridColumn, "2 / span 1", "logPos 11 maps to visual col 2");
	assert.strictEqual(cell.style.gridRow, "1 / span 1");
	t.destroy();
});

QUnit.test("aria attributes on item cell", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 3,
		rows: 2,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 12, columnSpan: 2 }),
			new CompartmentGridItem({ key: "B", logPos: 21 }),
		],
	});
	const dom = await placeAndRender(t);
	const cellA = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	// role=listitem with posinset/setsize. aria-col*/aria-row* attributes
	// are invalid outside role=grid; the CSS-grid layout still places the
	// cell via inline grid-column / grid-row style, which is separate
	// from the ARIA role.
	assert.strictEqual(cellA.getAttribute("role"), "listitem");
	assert.strictEqual(cellA.getAttribute("aria-posinset"), "1");
	assert.strictEqual(cellA.getAttribute("aria-setsize"), "2");
	assert.notOk(cellA.hasAttribute("aria-colindex"), "no aria-colindex on listitem");
	assert.notOk(cellA.hasAttribute("aria-rowindex"), "no aria-rowindex on listitem");
	assert.notOk(cellA.hasAttribute("aria-colspan"), "no aria-colspan on listitem");
	assert.notOk(cellA.hasAttribute("aria-rowspan"), "no aria-rowspan on listitem");
	const cellB = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	assert.strictEqual(cellB.getAttribute("aria-posinset"), "2");
	t.destroy();
});

QUnit.test("empty placeholder cells are aria-hidden", async (assert: Assert) => {
	// Empty placeholders exist only for visual layout. They must not
	// appear in the AT tree, so they carry no role and aria-hidden="true".
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	const dom = await placeAndRender(t);
	const empties = dom.querySelectorAll(".ui5MiscUtilCompartmentGridItem--empty");
	assert.strictEqual(empties.length, 3, "three uncovered cells in a 2x2 grid with one item");
	empties.forEach((empty) => {
		assert.strictEqual(empty.getAttribute("aria-hidden"), "true", "placeholder is aria-hidden");
		assert.notOk(empty.hasAttribute("role"), "placeholder carries no role");
	});
	t.destroy();
});

QUnit.test(
	"span > 1 with startCorner TopRight mirrors and shifts anchor",
	async (assert: Assert) => {
		// Logical col 1, span 2 in a 2-column grid: logical cells 1-2 are covered.
		// Under TopRight, visualCol from applyStartCorner is 2 (mirror of logical 1).
		// The anchor shift subtracts (columnSpan - 1) = 1, making visualCol = 1.
		// Result: grid-column "1 / span 2", covering the same two visual cells.
		const t = new CompartmentGrid({
			columns: 2,
			rows: 2,
			startCorner: "TopRight",
			items: [new CompartmentGridItem({ key: "A", logPos: 11, columnSpan: 2 })],
		});
		const dom = await placeAndRender(t);
		const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
		assert.strictEqual(cell.style.gridColumn, "1 / span 2");
		assert.strictEqual(cell.style.gridRow, "1 / span 1");
		t.destroy();
	},
);

QUnit.test("BottomRight full-cover span is idempotent under mirror", async (assert: Assert) => {
	// Logical rect covers the whole grid. Under BottomRight, anchor is mirrored
	// to (visualCol, visualRow) = (2, 2), then shifted back by (span - 1) = 1
	// in each axis, landing at (1, 1). Full cover is a fixed point of the
	// mirror transform.
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		startCorner: "BottomRight",
		items: [new CompartmentGridItem({ key: "A", logPos: 11, columnSpan: 2, rowSpan: 2 })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.strictEqual(cell.style.gridColumn, "1 / span 2");
	assert.strictEqual(cell.style.gridRow, "1 / span 2");
	t.destroy();
});

QUnit.test(
	"overlapping items both render; later item is later in DOM order",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			columns: 2,
			rows: 2,
			items: [
				new CompartmentGridItem({ key: "first", logPos: 11, columnSpan: 2 }),
				// Overlaps "first" at logical cell (1, 2):
				new CompartmentGridItem({ key: "second", logPos: 12 }),
			],
		});
		const dom = await placeAndRender(t);
		const first = dom.querySelector('[data-compartmentgrid-key="first"]');
		const second = dom.querySelector('[data-compartmentgrid-key="second"]');
		assert.ok(first, "first item rendered despite collision");
		assert.ok(second, "second item rendered despite collision");
		// DOM order: "first" appears before "second" in the renderer's iteration
		// order, and CSS Grid stacks later siblings on top per paint order.
		const cells = Array.from(dom.querySelectorAll("[data-compartmentgrid-key]"));
		assert.strictEqual(
			cells[0].getAttribute("data-compartmentgrid-key"),
			"first",
			"first is earlier in DOM",
		);
		assert.strictEqual(
			cells[1].getAttribute("data-compartmentgrid-key"),
			"second",
			"second is later in DOM (wins on overlap)",
		);
		t.destroy();
	},
);

QUnit.module("CompartmentGrid - selection and events");

QUnit.test("itemPress fires on tap", async (assert: Assert) => {
	const done = assert.async();
	const t = new CompartmentGrid({
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	t.attachItemPress((event) => {
		assert.strictEqual(event.getParameter("key"), "A");
		assert.strictEqual(event.getParameter("previousSelectedKey"), "");
		assert.strictEqual(event.getParameter("nextSelectedKey"), "A");
		assert.strictEqual(event.getParameter("selected"), true);
		assert.strictEqual(event.getParameter("selectionChanged"), true);
		done();
	});
	const dom = await placeAndRender(t);
	tapOnItem(t, dom, "A");
	t.destroy();
});

QUnit.test("default action updates selectedKey", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	const dom = await placeAndRender(t);
	tapOnItem(t, dom, "A");
	assert.strictEqual(t.getSelectedKey(), "A");
	t.destroy();
});

QUnit.test("preventDefault on itemPress keeps selectedKey unchanged", async (assert: Assert) => {
	const t = new CompartmentGrid({
		selectedKey: "X",
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	t.attachItemPress((event) => {
		event.preventDefault();
	});
	const dom = await placeAndRender(t);
	tapOnItem(t, dom, "A");
	assert.strictEqual(t.getSelectedKey(), "X");
	t.destroy();
});

QUnit.test(
	"tapping the already-selected item toggles the selection off",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			selectedKey: "A",
			items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
		});
		let captured: {
			selectionChanged?: boolean;
			previousSelectedKey?: string;
			nextSelectedKey?: string;
			selected?: boolean;
			key?: string;
		} = {};
		t.attachItemPress((event) => {
			captured = {
				selectionChanged: event.getParameter("selectionChanged"),
				previousSelectedKey: event.getParameter("previousSelectedKey"),
				nextSelectedKey: event.getParameter("nextSelectedKey"),
				selected: event.getParameter("selected"),
				key: event.getParameter("key"),
			};
		});
		const dom = await placeAndRender(t);
		tapOnItem(t, dom, "A");
		assert.strictEqual(captured.selectionChanged, true, "toggle counts as a change");
		assert.strictEqual(captured.previousSelectedKey, "A");
		assert.strictEqual(captured.nextSelectedKey, "", "nextSelectedKey is empty on toggle-off");
		assert.strictEqual(captured.selected, false, "selected is false on toggle-off");
		assert.strictEqual(captured.key, "A", "key reflects the pressed item");
		assert.strictEqual(t.getSelectedKey(), "", "selectedKey cleared by toggle-off");
		t.destroy();
	},
);

QUnit.test(
	"selectionEnabled=false keeps selectedKey unchanged, fires itemPress, and sets modifier class",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			selectionEnabled: false,
			selectedKey: "A",
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11 }),
				new CompartmentGridItem({ key: "B", logPos: 12 }),
			],
		});
		let captured: {
			key?: string;
			previousSelectedKey?: string;
			nextSelectedKey?: string;
			selected?: boolean;
			selectionChanged?: boolean;
		} = {};
		t.attachItemPress((event) => {
			captured = {
				key: event.getParameter("key"),
				previousSelectedKey: event.getParameter("previousSelectedKey"),
				nextSelectedKey: event.getParameter("nextSelectedKey"),
				selected: event.getParameter("selected"),
				selectionChanged: event.getParameter("selectionChanged"),
			};
		});
		const dom = await placeAndRender(t);
		assert.ok(
			dom.classList.contains("ui5MiscUtilCompartmentGrid--nonSelectable"),
			"nonSelectable modifier class is emitted when selectionEnabled=false",
		);
		tapOnItem(t, dom, "B");
		assert.strictEqual(captured.key, "B", "itemPress still fires with pressed item key");
		assert.strictEqual(captured.previousSelectedKey, "A");
		assert.strictEqual(captured.nextSelectedKey, "", "nextSelectedKey is empty");
		assert.strictEqual(captured.selected, false, "selected is false");
		assert.strictEqual(captured.selectionChanged, false, "selectionChanged is false");
		assert.strictEqual(t.getSelectedKey(), "A", "selectedKey was not mutated");
		t.destroy();
	},
);

QUnit.test(
	"itemPress is suppressed when a nested control marks the tap event",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
		});
		const dom = await placeAndRender(t);

		let pressed = false;
		t.attachItemPress(() => {
			pressed = true;
		});

		// Supplying `isMarked: () => true` models a nested interactive
		// (sap.m.CheckBox, Switch, Slider, ...) having handled the event and
		// called setMarked() in its own ontap.
		tapOnItem(t, dom, "A", { isMarked: () => true });
		assert.notOk(pressed, "itemPress did not fire when tap event was marked");
		assert.strictEqual(t.getSelectedKey(), "", "selectedKey unchanged when suppressed");
		t.destroy();
	},
);

QUnit.test("selected item has --selected class and aria-current=true", async (assert: Assert) => {
	const t = new CompartmentGrid({
		selectedKey: "A",
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	assert.ok(a.classList.contains("ui5MiscUtilCompartmentGridItem--selected"));
	assert.strictEqual(a.getAttribute("aria-current"), "true");
	assert.notOk(b.classList.contains("ui5MiscUtilCompartmentGridItem--selected"));
	t.destroy();
});

QUnit.test(
	"a selected state-coloured item carries a marker beyond its colour",
	async (assert: Assert) => {
		// Regression: on a success/warning item the state colours replace the
		// selected background and border, leaving a 2px ring that looks like focus.
		const t = new CompartmentGrid({
			selectedKey: "A",
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11, state: "success" }),
				new CompartmentGridItem({ key: "B", logPos: 12, state: "success" }),
			],
		});
		const dom = await placeAndRender(t);
		const marker = (key: string) =>
			window.getComputedStyle(
				dom.querySelector(`[data-compartmentgrid-key="${key}"]`) as HTMLElement,
				"::after",
			).content;
		assert.notStrictEqual(marker("A"), "none", "Selected item shows the marker");
		assert.strictEqual(marker("B"), "none", "Unselected item has none");
		t.destroy();
	},
);

QUnit.test(
	"item without a key is not selected while selectedKey is empty",
	async (assert: Assert) => {
		const seg = new CompartmentGridItem({ logPos: 11 });
		const t = new CompartmentGrid({ items: [seg] });
		await placeAndRender(t);
		const cell = seg.getDomRef() as HTMLElement;
		assert.notOk(
			cell.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"no --selected class",
		);
		assert.notOk(cell.hasAttribute("aria-current"), "no aria-current");
		t.destroy();
	},
);

QUnit.test("selectedKey pointing to unknown item is silent", async (assert: Assert) => {
	const t = new CompartmentGrid({
		selectedKey: "does-not-exist",
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.notOk(a.classList.contains("ui5MiscUtilCompartmentGridItem--selected"));
	assert.strictEqual(t.getSelectedKey(), "does-not-exist", "stored value retained");
	t.destroy();
});

QUnit.test(
	"setSelectedKey toggles --selected class without re-rendering",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11 }),
				new CompartmentGridItem({ key: "B", logPos: 12 }),
			],
		});
		const dom = await placeAndRender(t);
		const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
		const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
		let renders = 0;
		t.addEventDelegate({
			onAfterRendering: () => {
				renders++;
			},
		});

		t.setSelectedKey("A");
		await nextUIUpdate();
		assert.ok(
			a.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"A is selected",
		);
		assert.notOk(
			b.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"B is not selected",
		);
		assert.strictEqual(renders, 0, "setSelectedKey did not re-render");

		t.setSelectedKey("B");
		await nextUIUpdate();
		assert.notOk(
			a.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"A unselected",
		);
		assert.ok(
			b.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"B is now selected",
		);
		assert.strictEqual(renders, 0, "setSelectedKey did not re-render");

		t.destroy();
	},
);

QUnit.module("CompartmentGrid - keyboard Tab / Home / End");

QUnit.test("a nested grid owns Home and End inside its own items", async (assert) => {
	const a = new CompartmentGridItem({ key: "A", logPos: 11 });
	const b = new CompartmentGridItem({ key: "B", logPos: 12 });
	const inner = new CompartmentGrid({ items: [a, b] });
	const outer = new CompartmentGrid({
		items: [new CompartmentGridItem({ key: "outer", logPos: 11, content: [inner] })],
	});
	try {
		await placeAndRender(outer);
		const first = a.getDomRef() as HTMLElement;
		const last = b.getDomRef() as HTMLElement;
		first.focus();
		keydown(first, "End");
		assert.strictEqual(document.activeElement, last);
		keydown(last, "Home");
		assert.strictEqual(document.activeElement, first);
	} finally {
		outer.destroy();
	}
});

/** Returns `false` when a handler called `preventDefault`. */
function keydown(el: HTMLElement, code: string): boolean {
	return el.dispatchEvent(
		new KeyboardEvent("keydown", { key: code, code, bubbles: true, cancelable: true }),
	);
}

QUnit.test("first item has tabindex=0, others tabindex=-1", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	assert.strictEqual(a.getAttribute("tabindex"), "0");
	assert.strictEqual(b.getAttribute("tabindex"), "-1");
	t.destroy();
});

QUnit.test("visual reading order respects startCorner TopRight", async (assert: Assert) => {
	const t = new CompartmentGrid({
		startCorner: "TopRight",
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }), // visually top-right
			new CompartmentGridItem({ key: "B", logPos: 12 }), // visually top-left
		],
	});
	const dom = await placeAndRender(t);
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	assert.strictEqual(b.getAttribute("tabindex"), "0", "visual top-left gets focus");
	t.destroy();
});

QUnit.test(
	"reading order uses the rendered top-left of spanning items under BottomLeft",
	async (assert: Assert) => {
		// Rendered: A covers rows 1-2 of column 1, C sits at row 1 and B at row 2
		// of column 2. Reading order is therefore A, C, B.
		const t = new CompartmentGrid({
			columns: 2,
			rows: 2,
			startCorner: "BottomLeft",
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11, rowSpan: 2 }),
				new CompartmentGridItem({ key: "B", logPos: 12 }),
				new CompartmentGridItem({ key: "C", logPos: 22 }),
			],
		});
		const dom = await placeAndRender(t);
		const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
		const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
		const c = dom.querySelector('[data-compartmentgrid-key="C"]') as HTMLElement;
		assert.strictEqual(a.getAttribute("tabindex"), "0", "A is the initial tab stop");
		assert.strictEqual(c.getAttribute("tabindex"), "-1", "C is not a tab stop");
		b.focus();
		keydown(b, "Home");
		assert.strictEqual(document.activeElement, a, "Home focuses A");
		t.destroy();
	},
);

QUnit.test("focusing an item leaves exactly one tab stop", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 3,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
			new CompartmentGridItem({ key: "C", logPos: 13 }),
		],
	});
	const dom = await placeAndRender(t);
	const c = dom.querySelector('[data-compartmentgrid-key="C"]') as HTMLElement;
	// A press on a tabindex="-1" cell focuses it natively; synthetic mousedown has no default action.
	c.focus();
	const tabStops = dom.querySelectorAll('[data-compartmentgrid-key][tabindex="0"]');
	assert.strictEqual(tabStops.length, 1, "one item tab stop");
	assert.strictEqual(tabStops[0], c, "the focused item holds it");
	t.destroy();
});

QUnit.test("the focused item keeps the tab stop across a re-render", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 3,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
			new CompartmentGridItem({ key: "C", logPos: 13 }),
		],
	});
	const dom = await placeAndRender(t);
	const c = dom.querySelector('[data-compartmentgrid-key="C"]') as HTMLElement;
	// A press on a tabindex="-1" cell focuses it natively; synthetic mousedown has no default action.
	c.focus();
	c.blur();
	t.invalidate();
	await nextUIUpdate();
	const tabStops = dom.querySelectorAll('[data-compartmentgrid-key][tabindex="0"]');
	assert.strictEqual(tabStops.length, 1, "one item tab stop");
	assert.strictEqual(tabStops[0], c, "the focused item still holds it");
	t.destroy();
});

QUnit.test("focus() on the grid lands on the tab-stop item", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 2,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
		],
	});
	const dom = await placeAndRender(t);
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	b.focus();
	b.blur();

	t.focus();

	assert.strictEqual(document.activeElement, b, "focus() goes to the tab stop");
	t.destroy();
});

QUnit.test(
	"removing the focused item hands the tab stop to the first item",
	async (assert: Assert) => {
		const b = new CompartmentGridItem({ key: "B", logPos: 12 });
		const t = new CompartmentGrid({
			columns: 2,
			items: [new CompartmentGridItem({ key: "A", logPos: 11 }), b],
		});
		const dom = await placeAndRender(t);
		(b.getDomRef() as HTMLElement).focus();

		t.removeItem(b);
		b.destroy();
		await nextUIUpdate();

		const tabStops = dom.querySelectorAll('[data-compartmentgrid-key][tabindex="0"]');
		assert.strictEqual(tabStops.length, 1, "one item tab stop");
		assert.strictEqual(tabStops[0].getAttribute("data-compartmentgrid-key"), "A", "A holds it");
		t.destroy();
	},
);

QUnit.test("CompartmentGrid without items is not a tab stop", async (assert: Assert) => {
	const t = new CompartmentGrid({ columns: 2, rows: 2 });
	const dom = await placeAndRender(t);
	assert.strictEqual(
		dom.getAttribute("tabindex"),
		"-1",
		"the root is focusable but not a Tab stop",
	);
	t.destroy();
});

QUnit.test("Home focuses first in reading order", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
		],
	});
	const dom = await placeAndRender(t);
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	b.focus();
	keydown(b, "Home");
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.strictEqual(document.activeElement, a);
	t.destroy();
});

QUnit.test("End focuses last in reading order", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	a.focus();
	keydown(a, "End");
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	assert.strictEqual(document.activeElement, b);
	t.destroy();
});

QUnit.module("CompartmentGrid - keyboard arrows");

QUnit.test("ArrowRight moves focus to next item in same row", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	a.focus();
	keydown(a, "ArrowRight");
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	assert.strictEqual(document.activeElement, b);
	t.destroy();
});

QUnit.test(
	"ArrowDown from spanning top row lands on column-aligned bottom item",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			columns: 2,
			rows: 2,
			items: [
				new CompartmentGridItem({ key: "top", logPos: 11, columnSpan: 2 }),
				new CompartmentGridItem({ key: "bl", logPos: 21 }),
				new CompartmentGridItem({ key: "br", logPos: 22 }),
			],
		});
		const dom = await placeAndRender(t);
		const top = dom.querySelector('[data-compartmentgrid-key="top"]') as HTMLElement;
		top.focus();
		keydown(top, "ArrowDown");
		// Tie-broken by smaller col first.
		const bl = dom.querySelector('[data-compartmentgrid-key="bl"]') as HTMLElement;
		assert.strictEqual(document.activeElement, bl);
		t.destroy();
	},
);

QUnit.test("item with logPos beyond grid envelope is not focusable", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 2,
		rows: 2,
		items: [
			new CompartmentGridItem({ key: "in", logPos: 11 }),
			new CompartmentGridItem({ key: "out", logPos: 33 }), // off-grid for a 2x2
		],
	});
	const dom = await placeAndRender(t);
	const inSeg = dom.querySelector('[data-compartmentgrid-key="in"]') as HTMLElement;
	// Off-grid item is dropped by the renderer; only "in" should have tabindex=0.
	assert.strictEqual(inSeg.getAttribute("tabindex"), "0");
	assert.strictEqual(dom.querySelector('[data-compartmentgrid-key="out"]'), null);
	t.destroy();
});

QUnit.test("ArrowRight at end of row does not move focus", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
		],
	});
	const dom = await placeAndRender(t);
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	b.focus();
	keydown(b, "ArrowRight");
	assert.strictEqual(document.activeElement, b);
	t.destroy();
});

QUnit.test("LTR: ArrowLeft on B moves focus to visually-left item A", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 3,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
			new CompartmentGridItem({ key: "C", logPos: 13 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	b.focus();
	keydown(b, "ArrowLeft");
	assert.strictEqual(document.activeElement, a, "LTR ArrowLeft on B targets A (col 1)");
	t.destroy();
});

QUnit.test("LTR: ArrowRight on B moves focus to visually-right item C", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 3,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
			new CompartmentGridItem({ key: "C", logPos: 13 }),
		],
	});
	const dom = await placeAndRender(t);
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	const c = dom.querySelector('[data-compartmentgrid-key="C"]') as HTMLElement;
	b.focus();
	keydown(b, "ArrowRight");
	assert.strictEqual(document.activeElement, c, "LTR ArrowRight on B targets C (col 3)");
	t.destroy();
});

QUnit.module("CompartmentGrid - keyboard in nested content");

QUnit.test(
	"Space / Enter in an item's nested input do not activate the item",
	async (assert: Assert) => {
		const input = new Input();
		const t = new CompartmentGrid({
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11, content: [input] }),
				new CompartmentGridItem({ key: "B", logPos: 12 }),
			],
		});
		await placeAndRender(t);
		let pressed = 0;
		t.attachItemPress(() => {
			pressed++;
		});
		const field = input.getFocusDomRef() as HTMLElement;
		field.focus();
		for (const key of [" ", "Enter"]) {
			assert.ok(keydown(field, key), `${JSON.stringify(key)} is not prevented`);
			assert.strictEqual(pressed, 0, `${JSON.stringify(key)} fires no itemPress`);
			assert.strictEqual(t.getSelectedKey(), "", `${JSON.stringify(key)} keeps selectedKey`);
		}
		t.destroy();
	},
);

QUnit.test(
	"navigation keys in nested inputs are not prevented and keep focus",
	async (assert: Assert) => {
		const headerInput = new Input();
		const itemInput = new Input();
		const t = new CompartmentGrid({
			header: [headerInput],
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11, content: [itemInput] }),
				new CompartmentGridItem({ key: "B", logPos: 12 }),
			],
		});
		await placeAndRender(t);
		const keys = [" ", "Home", "End", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
		for (const input of [headerInput, itemInput]) {
			const field = input.getFocusDomRef() as HTMLElement;
			for (const key of keys) {
				field.focus();
				assert.ok(keydown(field, key), `${input.getId()}: ${key} is not prevented`);
				assert.strictEqual(
					document.activeElement,
					field,
					`${input.getId()}: ${key} keeps focus`,
				);
			}
		}
		t.destroy();
	},
);

// Spatial navigation under RTL.
//
// CompartmentGrid is keyed off the literal `onsapleft`/`onsapright`/`onsapup`/`onsapdown`
// pseudo-events (not the logical `onsapnext`/`onsapprevious`) and applies an
// `Localization.getRTL()` flip on the horizontal axis. The rendered grid uses
// `dir="rtl"` semantics (CSS `grid-column: 1` is visually rightmost in RTL),
// so a physical ArrowLeft must move toward the higher-column-index item
// (`_navigateSpatial("right")`), and ArrowRight toward the lower-column-index
// item (`_navigateSpatial("left")`). Vertical arrows are not flipped.
QUnit.module("CompartmentGrid - keyboard arrows under RTL", {
	beforeEach(this: sinon.SinonSandbox) {
		// Stub getRTL instead of calling Localization.setRTL, which triggers an
		// asynchronous library-RTL.css / library.css stylesheet swap that can race
		// with subsequent getComputedStyle assertions.
		this.stub(Localization, "getRTL").returns(true);
	},
});

QUnit.test("RTL: ArrowLeft on B moves focus to visually-left item C", async (assert: Assert) => {
	// Logical layout (logPos 11/12/13): A=col1, B=col2, C=col3.
	// RTL visual order: [C][B][A] (col 1 is rightmost).
	// ArrowLeft on B is "visually left" => C.
	const t = new CompartmentGrid({
		columns: 3,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
			new CompartmentGridItem({ key: "C", logPos: 13 }),
		],
	});
	const dom = await placeAndRender(t);
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	const c = dom.querySelector('[data-compartmentgrid-key="C"]') as HTMLElement;
	b.focus();
	keydown(b, "ArrowLeft");
	assert.strictEqual(document.activeElement, c, "RTL ArrowLeft on B targets C (col 3)");
	t.destroy();
});

QUnit.test("RTL: ArrowRight on B moves focus to visually-right item A", async (assert: Assert) => {
	const t = new CompartmentGrid({
		columns: 3,
		items: [
			new CompartmentGridItem({ key: "A", logPos: 11 }),
			new CompartmentGridItem({ key: "B", logPos: 12 }),
			new CompartmentGridItem({ key: "C", logPos: 13 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;
	b.focus();
	keydown(b, "ArrowRight");
	assert.strictEqual(document.activeElement, a, "RTL ArrowRight on B targets A (col 1)");
	t.destroy();
});

QUnit.test(
	"regression: empty cells receive --sharp class when cornerShape is Sharp",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			columns: 2,
			rows: 1,
			cornerShape: "Sharp",
			items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
		});
		const dom = await placeAndRender(t);
		const empty = dom.querySelector(".ui5MiscUtilCompartmentGridItem--empty");
		assert.ok(
			empty?.classList.contains("ui5MiscUtilCompartmentGridItem--sharp"),
			"empty cell is sharp",
		);
		t.destroy();
	},
);

QUnit.test(
	"RTL: ArrowDown is not flipped (vertical axis is direction-agnostic)",
	async (assert: Assert) => {
		// 2x2 grid; ArrowDown from top-left targets the same column's bottom cell
		// regardless of page direction.
		const t = new CompartmentGrid({
			columns: 2,
			rows: 2,
			items: [
				new CompartmentGridItem({ key: "tl", logPos: 11 }),
				new CompartmentGridItem({ key: "tr", logPos: 12 }),
				new CompartmentGridItem({ key: "bl", logPos: 21 }),
				new CompartmentGridItem({ key: "br", logPos: 22 }),
			],
		});
		const dom = await placeAndRender(t);
		const tl = dom.querySelector('[data-compartmentgrid-key="tl"]') as HTMLElement;
		const bl = dom.querySelector('[data-compartmentgrid-key="bl"]') as HTMLElement;
		tl.focus();
		keydown(tl, "ArrowDown");
		assert.strictEqual(document.activeElement, bl, "ArrowDown stays on the same column");
		t.destroy();
	},
);

QUnit.test(
	"RTL: ArrowUp is not flipped (vertical axis is direction-agnostic)",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			columns: 2,
			rows: 2,
			items: [
				new CompartmentGridItem({ key: "tl", logPos: 11 }),
				new CompartmentGridItem({ key: "tr", logPos: 12 }),
				new CompartmentGridItem({ key: "bl", logPos: 21 }),
				new CompartmentGridItem({ key: "br", logPos: 22 }),
			],
		});
		const dom = await placeAndRender(t);
		const tl = dom.querySelector('[data-compartmentgrid-key="tl"]') as HTMLElement;
		const bl = dom.querySelector('[data-compartmentgrid-key="bl"]') as HTMLElement;
		bl.focus();
		keydown(bl, "ArrowUp");
		assert.strictEqual(document.activeElement, tl, "ArrowUp stays on the same column");
		t.destroy();
	},
);

QUnit.module("CompartmentGrid - corner shape");

QUnit.test("default cornerShape is Rounded - no --sharp class on shell", async (assert: Assert) => {
	const t = new CompartmentGrid({
		items: [new CompartmentGridItem({ key: "A", logPos: 11 })],
	});
	const dom = await placeAndRender(t);
	assert.notOk(
		dom.classList.contains("ui5MiscUtilCompartmentGrid--sharp"),
		"outer wrapper has no --sharp class by default",
	);
	const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
	assert.notOk(
		shell.classList.contains("ui5MiscUtilCompartmentGrid__shell--sharp"),
		"shell has no __shell--sharp class by default",
	);
	const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.notOk(
		a.classList.contains("ui5MiscUtilCompartmentGridItem--sharp"),
		"item has no --sharp class by default",
	);
	t.destroy();
});

QUnit.test(
	"cornerShape=Sharp adds --sharp class to shell and every item",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			cornerShape: "Sharp",
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11 }),
				new CompartmentGridItem({ key: "B", logPos: 12 }),
			],
		});
		const dom = await placeAndRender(t);
		assert.ok(
			dom.classList.contains("ui5MiscUtilCompartmentGrid--sharp"),
			"outer wrapper carries --sharp",
		);
		const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
		assert.ok(
			shell.classList.contains("ui5MiscUtilCompartmentGrid__shell--sharp"),
			"shell carries __shell--sharp",
		);
		const segs = dom.querySelectorAll("[data-compartmentgrid-key]");
		assert.strictEqual(segs.length, 2);
		segs.forEach((s) =>
			assert.ok(
				s.classList.contains("ui5MiscUtilCompartmentGridItem--sharp"),
				`item ${s.getAttribute("data-compartmentgrid-key")} has --sharp`,
			),
		);
		t.destroy();
	},
);

QUnit.module("CompartmentGrid - headerTextAlign property");

QUnit.test(
	"headerTextAlign Begin sets --ui5MiscUtilCompartmentGrid-headerAlign to logical start",
	async (assert: Assert) => {
		const t = new CompartmentGrid({ title: "HU-001" });
		const dom = await placeAndRender(t);
		const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
		assert.ok(header, "header rendered");
		const value = header.style
			.getPropertyValue("--ui5MiscUtilCompartmentGrid-headerAlign")
			.trim();
		assert.strictEqual(value, "start", "Begin resolves to logical start");
		t.destroy();
	},
);

QUnit.test(
	"headerTextAlign Center sets --ui5MiscUtilCompartmentGrid-headerAlign: center inline",
	async (assert: Assert) => {
		const t = new CompartmentGrid({ title: "HU-001" });
		t.setProperty("headerTextAlign", "Center");
		const dom = await placeAndRender(t);
		const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
		assert.ok(header, "header rendered");
		assert.ok(
			header.style.getPropertyValue("--ui5MiscUtilCompartmentGrid-headerAlign").trim() ===
				"center",
			"CSS custom property is center for Center",
		);
		t.destroy();
	},
);

QUnit.test(
	"headerTextAlign End sets --ui5MiscUtilCompartmentGrid-headerAlign to logical end",
	async (assert: Assert) => {
		const t = new CompartmentGrid({ title: "HU-001" });
		t.setProperty("headerTextAlign", "End");
		const dom = await placeAndRender(t);
		const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
		assert.ok(header, "header rendered");
		const value = header.style
			.getPropertyValue("--ui5MiscUtilCompartmentGrid-headerAlign")
			.trim();
		assert.strictEqual(value, "end", "End resolves to logical end");
		t.destroy();
	},
);

QUnit.module("CompartmentGrid - header aggregation");

QUnit.test(
	"header aggregation overrides property-based header rendering",
	async (assert: Assert) => {
		const child = new Text({ text: "Custom header content" });
		const t = new CompartmentGrid({ title: "HU-001" });
		t.setProperty("headerTextAlign", "Center");
		t.addAggregation("header", child);
		const dom = await placeAndRender(t);
		const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
		assert.ok(header, "header element present");
		assert.strictEqual(
			header.querySelector(".ui5MiscUtilCompartmentGrid__title"),
			null,
			"default title span is absent when aggregation is used",
		);
		assert.ok(child.getDomRef(), "consumer child is rendered inside the header");
		assert.strictEqual(
			header.style.getPropertyValue("--ui5MiscUtilCompartmentGrid-headerAlign"),
			"",
			"headerTextAlign inline style is NOT applied when aggregation is used",
		);
		t.destroy();
	},
);

QUnit.test(
	"an inherited --ui5MiscUtilCompartmentGrid-headerAlign does not align the header aggregation",
	async (assert: Assert) => {
		// Regression: the header div's text-align read the var, so an ancestor
		// override centred consumer controls the docs say align themselves.
		const t = new CompartmentGrid({ title: "HU-001" });
		t.addAggregation("header", new Text({ text: "Custom" }));
		const dom = await placeAndRender(t);
		dom.style.setProperty("--ui5MiscUtilCompartmentGrid-headerAlign", "center");
		const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
		assert.notStrictEqual(
			window.getComputedStyle(header).textAlign,
			"center",
			"Custom header ignores the inherited alignment variable",
		);
		t.destroy();
	},
);

QUnit.test(
	"headerTextAlign Center centres the property-driven title and subtitle",
	async (assert: Assert) => {
		const t = new CompartmentGrid({ title: "HU-001", subtitle: "Sub" });
		t.setProperty("headerTextAlign", "Center");
		const dom = await placeAndRender(t);
		for (const cls of ["__title", "__subtitle"]) {
			const el = dom.querySelector(`.ui5MiscUtilCompartmentGrid${cls}`) as HTMLElement;
			assert.strictEqual(window.getComputedStyle(el).textAlign, "center", `${cls} centred`);
		}
		t.destroy();
	},
);

QUnit.test(
	"aria-labelledby still points to header id when aggregation is used",
	async (assert: Assert) => {
		const child = new Text({ text: "Custom" });
		const t = new CompartmentGrid({ title: "HU-001" });
		t.addAggregation("header", child);
		const dom = await placeAndRender(t);
		const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
		const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
		assert.ok(header, "header rendered");
		assert.strictEqual(
			shell.getAttribute("aria-labelledby"),
			header.id,
			"shell aria-labelledby points to header id with aggregation path",
		);
		t.destroy();
	},
);

QUnit.test(
	"header renders when only subtitle is set and omits when title, subtitle, and header are empty",
	async (assert: Assert) => {
		const withSub = new CompartmentGrid({ subtitle: "only subtitle" });
		const domSub = await placeAndRender(withSub);
		const header = domSub.querySelector(
			".ui5MiscUtilCompartmentGrid__header",
		) as HTMLElement | null;
		assert.ok(header, "header renders when subtitle is set");
		assert.strictEqual(
			header?.querySelector(".ui5MiscUtilCompartmentGrid__title"),
			null,
			"title span omitted when title is empty",
		);
		assert.strictEqual(
			header?.querySelector(".ui5MiscUtilCompartmentGrid__subtitle")?.textContent,
			"only subtitle",
			"subtitle text rendered",
		);
		const shellSub = domSub.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
		assert.strictEqual(
			shellSub.getAttribute("aria-labelledby"),
			header?.id,
			"shell aria-labelledby points to subtitle-only header",
		);
		withSub.destroy();

		const empty = new CompartmentGrid();
		const domEmpty = await placeAndRender(empty);
		assert.strictEqual(
			domEmpty.querySelector(".ui5MiscUtilCompartmentGrid__header"),
			null,
			"no header when aggregation, title, and subtitle are all empty",
		);
		const shellEmpty = domEmpty.querySelector(
			".ui5MiscUtilCompartmentGrid__shell",
		) as HTMLElement;
		assert.notOk(
			shellEmpty.hasAttribute("aria-labelledby"),
			"shell has no aria-labelledby without a header",
		);
		empty.destroy();
	},
);

QUnit.module("CompartmentGrid - width / height properties");

QUnit.test("width and height default to empty (no inline style)", async (assert: Assert) => {
	const t = new CompartmentGrid();
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.style.width, "", "no inline width when property is empty");
	assert.strictEqual(dom.style.height, "", "no inline height when property is empty");
	t.destroy();
});

QUnit.test(
	"width and height forward as inline styles on the outer wrapper",
	async (assert: Assert) => {
		const t = new CompartmentGrid({ width: "22rem", height: "16rem" });
		const dom = await placeAndRender(t);
		assert.strictEqual(dom.style.width, "22rem", "width applied inline");
		assert.strictEqual(dom.style.height, "16rem", "height applied inline");
		t.destroy();
	},
);

QUnit.module("CompartmentGrid - ariaLabelledBy association");

QUnit.test(
	"ariaLabelledBy passthrough appends the associated ids to aria-labelledby",
	async (assert: Assert) => {
		const externalLabel = new InvisibleText({ text: "External pick context" }).toStatic();
		const t = new CompartmentGrid({ title: "HU-1" });
		t.addAssociation("ariaLabelledBy", externalLabel);
		const dom = await placeAndRender(t);
		const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
		const header = dom.querySelector(".ui5MiscUtilCompartmentGrid__header") as HTMLElement;
		const labelledBy = shell.getAttribute("aria-labelledby") ?? "";
		const ids = labelledBy.split(/\s+/);
		assert.ok(ids.includes(header.id), "internal header id is part of aria-labelledby");
		assert.ok(
			ids.includes(externalLabel.getId()),
			"external label id is part of aria-labelledby",
		);
		t.destroy();
		externalLabel.destroy();
	},
);

QUnit.test(
	"ariaLabelledBy alone (no internal header) is still forwarded to the shell",
	async (assert: Assert) => {
		const externalLabel = new InvisibleText({ text: "Only external label" }).toStatic();
		const t = new CompartmentGrid();
		t.addAssociation("ariaLabelledBy", externalLabel);
		const dom = await placeAndRender(t);
		const shell = dom.querySelector(".ui5MiscUtilCompartmentGrid__shell") as HTMLElement;
		assert.strictEqual(
			shell.getAttribute("aria-labelledby"),
			externalLabel.getId(),
			"aria-labelledby carries only the external label id",
		);
		t.destroy();
		externalLabel.destroy();
	},
);

QUnit.module("CompartmentGrid - setSelectedKey ARIA");

QUnit.test(
	"setSelectedKey toggles aria-current alongside the --selected class",
	async (assert: Assert) => {
		const t = new CompartmentGrid({
			items: [
				new CompartmentGridItem({ key: "A", logPos: 11 }),
				new CompartmentGridItem({ key: "B", logPos: 12 }),
			],
		});
		const dom = await placeAndRender(t);
		const a = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
		const b = dom.querySelector('[data-compartmentgrid-key="B"]') as HTMLElement;

		t.setSelectedKey("A");
		await nextUIUpdate();
		assert.strictEqual(a.getAttribute("aria-current"), "true", "A is aria-current");
		assert.notOk(b.hasAttribute("aria-current"), "B has no aria-current");

		t.setSelectedKey("B");
		await nextUIUpdate();
		assert.notOk(a.hasAttribute("aria-current"), "A no longer aria-current");
		assert.strictEqual(b.getAttribute("aria-current"), "true", "B is now aria-current");

		t.setSelectedKey("");
		await nextUIUpdate();
		assert.notOk(b.hasAttribute("aria-current"), "B cleared when selection is empty");

		t.destroy();
	},
);

// ============================================================
// Module: CompartmentGrid - state class suffix contract
// ============================================================
QUnit.module("CompartmentGrid - state class suffix contract");

QUnit.test('default state ("") emits no --{state} class', async (assert: Assert) => {
	const seg = new CompartmentGridItem({ key: "A", logPos: 11 });
	const t = new CompartmentGrid({ items: [seg] });
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	const offending = Array.from(cell.classList).filter(
		(c) =>
			c.startsWith("ui5MiscUtilCompartmentGridItem--") &&
			!["selected", "sharp"].includes(c.replace("ui5MiscUtilCompartmentGridItem--", "")),
	);
	assert.deepEqual(offending, [], "No state-suffix class for default state");
	t.destroy();
});

QUnit.test("ValueState state value emits the state suffix", async (assert: Assert) => {
	const seg = new CompartmentGridItem({ key: "A", logPos: 11, state: "warning" });
	const t = new CompartmentGrid({ items: [seg] });
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.ok(cell.classList.contains("ui5MiscUtilCompartmentGridItem--warning"));
	t.destroy();
});

QUnit.test("custom state string emits as suffix verbatim", async (assert: Assert) => {
	const seg = new CompartmentGridItem({ key: "A", logPos: 11, state: "consumer-state" });
	const t = new CompartmentGrid({ items: [seg] });
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="A"]') as HTMLElement;
	assert.ok(cell.classList.contains("ui5MiscUtilCompartmentGridItem--consumer-state"));
	t.destroy();
});

// ============================================================
// Module: CompartmentGrid - empty aggregation
// ============================================================
QUnit.module("CompartmentGrid - empty aggregation");

QUnit.test("renders without items and without throwing", async (assert: Assert) => {
	const t = new CompartmentGrid({ columns: 2, rows: 2 });
	const dom = await placeAndRender(t);
	assert.ok(dom, "CompartmentGrid with empty items aggregation renders");
	const segCells = dom.querySelectorAll("[data-compartmentgrid-key]");
	assert.strictEqual(segCells.length, 0, "No item cells when empty");
	t.destroy();
});

QUnit.test("single item: posinset=1, setsize=1", async (assert: Assert) => {
	const seg = new CompartmentGridItem({ key: "solo", logPos: 11 });
	const t = new CompartmentGrid({ columns: 2, rows: 2, items: [seg] });
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-compartmentgrid-key="solo"]') as HTMLElement;
	assert.strictEqual(cell.getAttribute("aria-posinset"), "1");
	assert.strictEqual(cell.getAttribute("aria-setsize"), "1");
	t.destroy();
});

QUnit.test(
	"renderer extension: subclass overriding renderItemContent is invoked via this",
	async (assert: Assert) => {
		const calls: string[] = [];
		const CustomRenderer = Object.assign(
			Object.create(CompartmentGridRenderer) as typeof CompartmentGridRenderer,
			{
				renderItemContent(rm: RenderManager, item: CompartmentGridItem) {
					calls.push(`renderItemContent:${item.getKey()}`);
					CompartmentGridRenderer.renderItemContent.call(this, rm, item);
				},
			},
		);
		const CustomCompartmentGrid = CompartmentGrid.extend("test.CustomCompartmentGrid", {
			renderer: CustomRenderer,
		}) as unknown as typeof CompartmentGrid;
		const t = new CustomCompartmentGrid({
			columns: 2,
			rows: 1,
			items: [new CompartmentGridItem({ key: "A", logPos: 11, title: "Bin A" })],
		});
		await placeAndRender(t);
		assert.deepEqual(calls, ["renderItemContent:A"]);
		t.destroy();
	},
);

QUnit.test(
	"items with empty key still fire itemPress on tap and support arrow-key navigation",
	async (assert: Assert) => {
		const first = new CompartmentGridItem({ logPos: 11, title: "First" });
		const second = new CompartmentGridItem({ logPos: 12, title: "Second" });
		const pressed: CompartmentGridItem[] = [];
		const t = new CompartmentGrid({
			columns: 2,
			rows: 1,
			items: [first, second],
			itemPress: (e) => {
				pressed.push(e.getParameter("item")!);
			},
		});
		await placeAndRender(t);

		const firstEl = first.getDomRef() as HTMLElement;
		const secondEl = second.getDomRef() as HTMLElement;
		t.ontap({ target: secondEl } as unknown as jQuery.Event);
		assert.deepEqual(pressed, [second], "tap on empty-key item resolves exact item instance");

		firstEl.focus();
		keydown(firstEl, "ArrowRight");
		assert.strictEqual(
			document.activeElement,
			secondEl,
			"ArrowRight moves from first empty-key item to second",
		);
		t.destroy();
	},
);

QUnit.test(
	"PascalCase UI5 ValueState normalizes to lowercase built-in state modifier class",
	async (assert: Assert) => {
		const seg = new CompartmentGridItem({ key: "err", logPos: 11, state: "Error" });
		const t = new CompartmentGrid({ columns: 1, rows: 1, items: [seg] });
		await placeAndRender(t);
		const el = seg.getDomRef() as HTMLElement;
		assert.ok(
			el.classList.contains("ui5MiscUtilCompartmentGridItem--error"),
			'state="Error" emits built-in --error CSS class',
		);
		t.destroy();
	},
);

QUnit.test(
	"setSelectedKey updates all placed duplicate-key items and skips unplaced earlier duplicates",
	async (assert: Assert) => {
		// Unplaced earlier duplicate (invalid logPos=0) + two placed duplicates.
		const unplaced = new CompartmentGridItem({ key: "DUP", logPos: 0 });
		const firstPlaced = new CompartmentGridItem({ key: "DUP", logPos: 11 });
		const secondPlaced = new CompartmentGridItem({ key: "DUP", logPos: 12 });
		const other = new CompartmentGridItem({ key: "OTHER", logPos: 21 });
		const t = new CompartmentGrid({
			columns: 2,
			rows: 2,
			items: [unplaced, firstPlaced, secondPlaced, other],
		});
		await placeAndRender(t);

		const el1 = firstPlaced.getDomRef() as HTMLElement;
		const el2 = secondPlaced.getDomRef() as HTMLElement;
		const elOther = other.getDomRef() as HTMLElement;

		t.setSelectedKey("DUP");
		assert.ok(
			el1.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"first placed duplicate gets --selected",
		);
		assert.strictEqual(
			el1.getAttribute("aria-current"),
			"true",
			"first placed gets aria-current",
		);
		assert.ok(
			el2.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"second placed duplicate gets --selected",
		);
		assert.strictEqual(
			el2.getAttribute("aria-current"),
			"true",
			"second placed gets aria-current",
		);

		t.setSelectedKey("OTHER");
		assert.notOk(
			el1.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"first duplicate deselected",
		);
		assert.strictEqual(
			el1.getAttribute("aria-current"),
			null,
			"first duplicate aria-current removed",
		);
		assert.notOk(
			el2.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"second duplicate deselected",
		);
		assert.strictEqual(
			el2.getAttribute("aria-current"),
			null,
			"second duplicate aria-current removed",
		);
		assert.ok(
			elOther.classList.contains("ui5MiscUtilCompartmentGridItem--selected"),
			"new selection applied",
		);
		t.destroy();
	},
);

QUnit.test("tooltip renders as title attribute on root and item cells", async (assert: Assert) => {
	const item = new CompartmentGridItem({ key: "A", logPos: 11, tooltip: "Slot A tip" });
	const t = new CompartmentGrid({
		columns: 1,
		rows: 1,
		tooltip: "Grid tip",
		items: [item],
	});
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.getAttribute("title"), "Grid tip", "root emits title from tooltip");
	assert.strictEqual(
		item.getDomRef()?.getAttribute("title"),
		"Slot A tip",
		"item emits title from tooltip",
	);
	t.destroy();
});

QUnit.test(
	"activating a keyless item does not deselect another selected item",
	async (assert: Assert) => {
		const a = new CompartmentGridItem({ key: "A", logPos: 11 });
		const keyless = new CompartmentGridItem({ key: "", logPos: 12 });
		const t = new CompartmentGrid({
			columns: 2,
			rows: 1,
			selectedKey: "A",
			items: [a, keyless],
		});
		let pressEvent: { key?: string; selectionChanged?: boolean } | undefined;
		t.attachItemPress((e) => {
			pressEvent = {
				key: e.getParameter("key"),
				selectionChanged: e.getParameter("selectionChanged"),
			};
		});
		await placeAndRender(t);
		const keylessDom = keyless.getDomRef() as HTMLElement;
		t.ontap({ target: keylessDom } as unknown as jQuery.Event);
		assert.strictEqual(
			t.getSelectedKey(),
			"A",
			"selectedKey preserved when clicking keyless item",
		);
		assert.strictEqual(pressEvent?.key, "", "itemPress still fires with empty key");
		assert.strictEqual(pressEvent?.selectionChanged, false, "selectionChanged is false");
		t.destroy();
	},
);

QUnit.test(
	"out-of-bounds logPos returns null from _visualRect and does not hijack arrow navigation",
	async (assert: Assert) => {
		const a = new CompartmentGridItem({ key: "A", logPos: 11 });
		const b = new CompartmentGridItem({ key: "B", logPos: 12 });
		const oob = new CompartmentGridItem({ key: "OOB", logPos: 13 });
		const t = new CompartmentGrid({
			columns: 2,
			rows: 1,
			items: [a, b, oob],
		});
		await placeAndRender(t);
		const internals = t as unknown as {
			_visualRect(item: CompartmentGridItem): unknown;
			_focusedItem: CompartmentGridItem | null;
		};
		assert.strictEqual(
			internals._visualRect(oob),
			null,
			"out-of-bounds item has null visualRect",
		);
		const aDom = a.getDomRef() as HTMLElement;
		aDom.focus();
		t.onsapright({
			target: aDom,
			preventDefault: () => {},
		} as unknown as jQuery.Event);
		assert.strictEqual(document.activeElement, b.getDomRef(), "ArrowRight reaches B cleanly");
		t.destroy();
		assert.strictEqual(internals._focusedItem, null, "exit() clears _focusedItem");
	},
);

QUnit.test(
	"span below 1 logs underflow warning instead of overflow message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const item = new CompartmentGridItem({ key: "A", logPos: 11, columnSpan: 0 });
		const t = new CompartmentGrid({ columns: 2, rows: 2, items: [item] });
		await placeAndRender(t);
		assert.ok(
			warn.calledWithMatch(sinon.match("is below 1")),
			"warning distinguishes span < 1 underflow from grid overflow",
		);
		t.destroy();
	},
);

QUnit.test(
	"items aggregation supports opt-in consumer DragInfo without affecting default grids",
	async (assert: Assert) => {
		const itemsAggr = CompartmentGrid.getMetadata().getAggregation("items") as
			| { dnd?: { draggable?: boolean; droppable?: boolean } }
			| undefined;
		assert.strictEqual(
			itemsAggr?.dnd?.draggable,
			true,
			"items aggregation exposes draggable DnD metadata",
		);
		assert.strictEqual(
			itemsAggr?.dnd?.droppable,
			false,
			"items aggregation is not droppable by default",
		);

		const plain = new CompartmentGrid({
			columns: 2,
			rows: 1,
			items: [new CompartmentGridItem({ key: "A", logPos: 11, title: "A" })],
		});
		await placeAndRender(plain);
		assert.notStrictEqual(
			plain
				.getDomRef()
				?.querySelector('[data-compartmentgrid-key="A"]')
				?.getAttribute("draggable"),
			"true",
			"items are not draggable when no DragInfo is attached",
		);
		plain.destroy();

		const draggable = new CompartmentGrid({
			columns: 2,
			rows: 1,
			dragDropConfig: [new DragInfo({ sourceAggregation: "items", groupName: "transfer" })],
			items: [new CompartmentGridItem({ key: "A", logPos: 11, title: "A" })],
		});
		await placeAndRender(draggable);
		assert.strictEqual(
			draggable
				.getDomRef()
				?.querySelector('[data-compartmentgrid-key="A"]')
				?.getAttribute("draggable"),
			"true",
			"items render draggable=true when consumer attaches DragInfo",
		);
		draggable.destroy();
	},
);
