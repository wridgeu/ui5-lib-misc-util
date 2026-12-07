import Localization from "sap/base/i18n/Localization";
import Log from "sap/base/Log";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import Lib from "sap/ui/core/Lib";
// @ts-expect-error -- sap/ui/qunit/QUnitUtils has no type declaration in @openui5/types
import qutils from "sap/ui/qunit/QUnitUtils";
import Input from "sap/m/Input";
import Text from "sap/m/Text";
import DynamicGrid from "ui5/misc/util/spatial/dynamicgrid/DynamicGrid";
import DynamicGridItem from "ui5/misc/util/spatial/dynamicgrid/DynamicGridItem";
import DynamicGridRenderer from "ui5/misc/util/spatial/dynamicgrid/DynamicGridRenderer";
import type RenderManager from "sap/ui/core/RenderManager";

// DynamicGrid listens on UI5's `tap` pseudo-event (the unified mouse + touch
// activation event), so QUnit dispatch via `dom.click()` does not trigger
// it. Tests use UI5's canonical `qutils.triggerTouchEvent("tap", dom)`
// helper, which builds a real jQuery.Event (with the setMarked / isMarked
// tap mark UI5 attaches) and invokes the closest
// control's `ontap` handler.
const triggerTap = qutils.triggerTouchEvent.bind(qutils) as (
	name: string,
	target: HTMLElement,
	params?: Record<string, unknown>,
) => void;

// Cell DOM resolves to a DynamicGridItem element via Element.closestTo, but
// DynamicGridItem has no `ontap` handler. To reach DynamicGrid.ontap we
// dispatch on the grid root (which IS a control) and override the event
// target via params so the activation-dispatch logic still sees the cell.
function tapOnGrid(g: DynamicGrid, target: HTMLElement, params?: Record<string, unknown>): void {
	const root = g.getDomRef() as HTMLElement;
	triggerTap("tap", root, { target, ...params });
}

async function placeInDom(g: DynamicGrid): Promise<HTMLElement> {
	g.placeAt("qunit-fixture");
	await nextUIUpdate();
	const ref = g.getDomRef();
	if (!ref) throw new Error("grid has no DOM ref");
	return ref as HTMLElement;
}

// ============================================================
// Module: DynamicGrid - defaults
// ============================================================
QUnit.module("DynamicGrid - defaults");

QUnit.test("default property values", (assert: Assert) => {
	const grid = new DynamicGrid();
	assert.strictEqual(grid.getMaxCols(), 5, "Default maxCols");
	assert.strictEqual(grid.getMaxRows(), 5, "Default maxRows");
	assert.strictEqual(grid.getGap(), 3, "Default gap");
	assert.strictEqual(grid.getWidth(), "100%", "Default width");
	assert.strictEqual(grid.getHeight(), "100%", "Default height");
	assert.strictEqual(grid.getShowPlaceholders(), true, "Default showPlaceholders");
	assert.strictEqual(grid.getPlaceholderClass(), "", "Default placeholderClass");
	assert.deepEqual(grid.getAriaLabelledBy(), [], "Default ariaLabelledBy is an empty array");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - root DOM
// ============================================================
QUnit.module("DynamicGrid - root DOM");

QUnit.test("renders with role=list and no grid counts", async (assert: Assert) => {
	const grid = new DynamicGrid({ maxCols: 4, maxRows: 3, tooltip: "Playground" });
	const root = await placeInDom(grid);
	assert.strictEqual(root.getAttribute("role"), "list", "role=list on root");
	assert.strictEqual(root.getAttribute("aria-colcount"), null, "no aria-colcount");
	assert.strictEqual(root.getAttribute("aria-rowcount"), null, "no aria-rowcount");
	assert.strictEqual(root.querySelector("[role='gridcell']"), null, "no gridcell descendants");
	// `tooltip` emits the standard HTML `title` attribute (hover text).
	// Accessible naming is the consumer's responsibility via `ariaLabelledBy`,
	// matching the convention used by CellGrid and other UI5 grid-style controls.
	assert.strictEqual(root.getAttribute("title"), "Playground", "title from tooltip");
	assert.ok(root.classList.contains("ui5MiscUtilDynamicGrid"), "root class present");
	grid.destroy();
});

QUnit.test("ariaLabelledBy association emitted when set", async (assert: Assert) => {
	const grid = new DynamicGrid({ ariaLabelledBy: ["x"] });
	const root = await placeInDom(grid);
	assert.strictEqual(root.getAttribute("aria-labelledby"), "x", "aria-labelledby emitted");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - items + cells
// ============================================================
QUnit.module("DynamicGrid - items + cells");

QUnit.test("cell and placeholder have data keys + role=listitem", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 3,
		maxRows: 3,
		items: [new DynamicGridItem({ gridX: 2, gridY: 1, title: "A" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='2-1']");
	assert.ok(cell, "Cell found by data-grid-key");
	assert.strictEqual(cell?.getAttribute("role"), "listitem", "cell role=listitem");
	assert.strictEqual(cell?.getAttribute("aria-colindex"), null, "no aria-colindex on cell");
	assert.strictEqual(cell?.getAttribute("aria-rowindex"), null, "no aria-rowindex on cell");
	const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key='1-2']");
	assert.strictEqual(ph?.getAttribute("role"), "listitem", "placeholder role=listitem");
	assert.strictEqual(ph?.getAttribute("aria-colindex"), null, "no aria-colindex on placeholder");
	assert.strictEqual(ph?.getAttribute("aria-rowindex"), null, "no aria-rowindex on placeholder");
	grid.destroy();
});

QUnit.test("a stateless cell has a visible border without consumer CSS", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 2,
		maxRows: 1,
		items: [new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']") as HTMLElement;
	assert.notStrictEqual(
		getComputedStyle(cell).borderTopColor,
		"rgba(0, 0, 0, 0)",
		"the default border is not transparent, so the cell reads on a white container",
	);
	grid.destroy();
});

QUnit.test("no aria-colspan / aria-rowspan when span > 1", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 3,
		maxRows: 3,
		items: [new DynamicGridItem({ gridX: 1, gridY: 1, spanX: 2, spanY: 2, title: "Big" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell found");
	assert.strictEqual(cell?.getAttribute("aria-colspan"), null, "no aria-colspan");
	assert.strictEqual(cell?.getAttribute("aria-rowspan"), null, "no aria-rowspan");
	assert.strictEqual(cell?.getAttribute("data-grid-span-x"), "2", "span kept for navigation");
	grid.destroy();
});

QUnit.test(
	"status is announced on the label path via hidden a11yState span without aria-label",
	async (assert: Assert) => {
		const item = new DynamicGridItem({
			gridX: 1,
			gridY: 1,
			title: "A",
			subtitle: "a",
			state: "error",
		});
		const grid = new DynamicGrid({
			maxCols: 2,
			maxRows: 2,
			items: [item],
		});
		const root = await placeInDom(grid);
		const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
		assert.strictEqual(
			cell?.getAttribute("aria-label"),
			null,
			"no aria-label on role=listitem",
		);
		assert.strictEqual(
			document.getElementById(`${item.getId()}-a11yState`)?.textContent,
			"Error",
			"hidden a11yState span carries localized state text",
		);
		grid.destroy();
	},
);

QUnit.test("state is announced on the content path via hidden text", async (assert: Assert) => {
	const withState = new DynamicGridItem({ gridX: 1, gridY: 1, state: "error" });
	withState.addContent(new Text({ text: "T" }));
	const without = new DynamicGridItem({ gridX: 2, gridY: 1 });
	without.addContent(new Text({ text: "U" }));
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 1, items: [withState, without] });
	await placeInDom(grid);
	const state = document.getElementById(`${withState.getId()}-a11yState`);
	assert.strictEqual(state?.textContent, "Error", "hidden state text rendered");
	assert.ok(
		state?.classList.contains("ui5MiscUtilDynamicGridCell__a11yText"),
		"hidden state text uses the sr-only class",
	);
	assert.strictEqual(
		document.getElementById(`${without.getId()}-a11yState`),
		null,
		"no hidden state text without state",
	);
	grid.destroy();
});

QUnit.test("cell carries item's id (rm.openStart('div', item))", async (assert: Assert) => {
	const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" });
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 2, items: [item] });
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell rendered");
	assert.strictEqual(cell?.id, item.getId(), "cell id equals item id (UI5-idiomatic binding)");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - placeholders
// ============================================================
QUnit.module("DynamicGrid - placeholders");

QUnit.test("placeholder count = maxCols*maxRows - covered", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 3,
		maxRows: 2,
		items: [new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" })],
	});
	const root = await placeInDom(grid);
	const placeholders = root.querySelectorAll("[data-grid-placeholder-key]");
	// A absorbs the undeclared (2,1) and (3,1) under the default Row rule.
	assert.strictEqual(placeholders.length, 3, "3x2 - 3 covered by A's layout = 3 placeholders");
	assert.notOk(root.querySelector("[data-grid-placeholder-key='2-1']"), "no placeholder under A");
	assert.notOk(root.querySelector("[data-grid-placeholder-key='3-1']"), "no placeholder under A");
	grid.destroy();
});

QUnit.test(
	"absorbed undeclared position gets no placeholder or tab stop",
	async (assert: Assert) => {
		const grid = new DynamicGrid({
			maxCols: 3,
			maxRows: 2,
			items: [
				new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" }),
				new DynamicGridItem({ gridX: 3, gridY: 1, title: "C" }),
			],
		});
		const root = await placeInDom(grid);
		assert.notOk(
			root.querySelector("[data-grid-placeholder-key='2-1']"),
			"no placeholder at 2-1",
		);
		const a = root.querySelector<HTMLElement>("[data-grid-key='1-1']")!;
		a.focus();
		a.dispatchEvent(
			new KeyboardEvent("keydown", {
				key: "ArrowRight",
				keyCode: 39,
				bubbles: true,
				cancelable: true,
			}),
		);
		assert.strictEqual(
			document.activeElement,
			root.querySelector("[data-grid-key='3-1']"),
			"ArrowRight from A lands on C",
		);
		grid.destroy();
	},
);

QUnit.test("no placeholders when showPlaceholders=false", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 3,
		maxRows: 2,
		showPlaceholders: false,
		items: [new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" })],
	});
	const root = await placeInDom(grid);
	const placeholders = root.querySelectorAll("[data-grid-placeholder-key]");
	assert.strictEqual(placeholders.length, 0, "No placeholders when disabled");
	grid.destroy();
});

QUnit.test("placeholder id matches <control-id>--ph-X-Y pattern", async (assert: Assert) => {
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 2 });
	const root = await placeInDom(grid);
	const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key='1-1']");
	assert.ok(ph, "Placeholder at (1,1) found");
	assert.strictEqual(ph?.id, `${grid.getId()}--ph-1-1`, "placeholder id follows pattern");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - events
// ============================================================
QUnit.module("DynamicGrid - events");

QUnit.test("itemPress fires on cell tap", async (assert: Assert) => {
	const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" });
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 2, items: [item] });

	let calls = 0;
	let receivedItem: DynamicGridItem | undefined;
	grid.attachItemPress((oEvent) => {
		calls++;
		receivedItem = oEvent.getParameter("item");
	});

	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell rendered");
	tapOnGrid(grid, cell!);

	assert.strictEqual(calls, 1, "itemPress fired once");
	assert.strictEqual(receivedItem, item, "event carries the correct item");
	grid.destroy();
});

QUnit.test("itemPress fires on Enter keydown", async (assert: Assert) => {
	const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" });
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 2, items: [item] });

	let calls = 0;
	grid.attachItemPress(() => {
		calls++;
	});

	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell rendered");

	// UI5 maps browser keydown(Enter) -> onsapenter via its event routing in
	// jQuery.sap.events. Dispatch a real KeyboardEvent so the full routing
	// path is exercised.
	cell?.focus();
	const evt = new KeyboardEvent("keydown", {
		key: "Enter",
		code: "Enter",
		keyCode: 13,
		which: 13,
		bubbles: true,
		cancelable: true,
	});
	cell?.dispatchEvent(evt);

	assert.strictEqual(calls, 1, "itemPress fired once on Enter");
	grid.destroy();
});

QUnit.test("itemPress fires on tap on non-interactive cell content", async (assert: Assert) => {
	const text = new Text({ text: "T" });
	const item = new DynamicGridItem({ gridX: 1, gridY: 1 });
	item.addContent(text);
	const input = new Input();
	const other = new DynamicGridItem({ gridX: 2, gridY: 1 });
	other.addContent(input);
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 1, items: [item, other] });
	const pressed: DynamicGridItem[] = [];
	grid.attachItemPress((oEvent) => {
		pressed.push(oEvent.getParameter("item")!);
	});
	await placeInDom(grid);

	tapOnGrid(grid, text.getDomRef() as HTMLElement);
	assert.deepEqual(pressed, [item], "tap on sap.m.Text fires itemPress for its cell");

	tapOnGrid(grid, input.getFocusDomRef() as HTMLElement);
	assert.deepEqual(pressed, [item], "tap on a nested focusable control does not fire itemPress");
	grid.destroy();
});

for (const [name, key, keyCode] of [
	["Enter", "Enter", 13],
	["Space", " ", 32],
] as const) {
	QUnit.test(
		`itemPress fires on Shift+${name} with shiftKey in browserEvent`,
		async (assert: Assert) => {
			const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" });
			const grid = new DynamicGrid({ maxCols: 2, maxRows: 2, items: [item] });
			const shiftKeys: boolean[] = [];
			grid.attachItemPress((oEvent) => {
				shiftKeys.push((oEvent.getParameter("browserEvent") as KeyboardEvent).shiftKey);
			});
			const root = await placeInDom(grid);
			const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']")!;
			cell.focus();
			const evt = new KeyboardEvent("keydown", {
				key,
				keyCode,
				which: keyCode,
				shiftKey: true,
				bubbles: true,
				cancelable: true,
			});
			cell.dispatchEvent(evt);
			assert.deepEqual(shiftKeys, [true], "itemPress fired once with shiftKey");
			if (key === " ") assert.ok(evt.defaultPrevented, "page scroll suppressed");
			grid.destroy();
		},
	);
}

QUnit.test("placeholderPress fires with correct gridX/gridY", async (assert: Assert) => {
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 2 });

	let calls = 0;
	let gx = -1;
	let gy = -1;
	grid.attachPlaceholderPress((oEvent) => {
		calls++;
		gx = oEvent.getParameter("gridX")!;
		gy = oEvent.getParameter("gridY")!;
	});

	const root = await placeInDom(grid);
	const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key='2-1']");
	assert.ok(ph, "Placeholder at (2,1) found");
	triggerTap("tap", ph!);

	assert.strictEqual(calls, 1, "placeholderPress fired once");
	assert.strictEqual(gx, 2, "gridX parameter");
	assert.strictEqual(gy, 1, "gridY parameter");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - focus restore
// ============================================================
QUnit.module("DynamicGrid - focus restore");

QUnit.test("focus restored across invalidation", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 3,
		maxRows: 3,
		items: [
			new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" }),
			new DynamicGridItem({ gridX: 2, gridY: 2, title: "B" }),
		],
	});
	const root = await placeInDom(grid);

	const cell = root.querySelector<HTMLElement>("[data-grid-key='2-2']");
	assert.ok(cell, "Cell (2,2) rendered");
	cell?.focus();
	assert.strictEqual(document.activeElement, cell, "Cell (2,2) has focus before invalidate");

	grid.invalidate();
	await nextUIUpdate();

	const rootAfter = grid.getDomRef() as HTMLElement;
	const cellAfter = rootAfter.querySelector<HTMLElement>("[data-grid-key='2-2']");
	assert.ok(cellAfter, "Cell (2,2) re-rendered after invalidate");
	assert.strictEqual(
		document.activeElement,
		cellAfter,
		"Focus restored to freshly rendered cell (2,2)",
	);
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - roving tabindex
// ============================================================
QUnit.module("DynamicGrid - roving tabindex");

const twoCellGrid = () =>
	new DynamicGrid({
		maxCols: 2,
		maxRows: 1,
		items: [
			new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" }),
			new DynamicGridItem({ gridX: 2, gridY: 1, title: "B" }),
		],
	});

QUnit.test("focusing a cell by any route makes it the only tab stop", async (assert: Assert) => {
	const grid = twoCellGrid();
	const root = await placeInDom(grid);
	const b = root.querySelector('[data-grid-key="2-1"]') as HTMLElement;

	b.focus();

	assert.deepEqual(
		Array.from(root.querySelectorAll("[tabindex='0']")),
		[b],
		"B holds the only tab stop",
	);
	grid.destroy();
});

QUnit.test(
	"focus inside a nested DynamicGrid leaves the outer tab stop alone",
	async (assert: Assert) => {
		const inner = new DynamicGrid({
			maxCols: 2,
			maxRows: 1,
			items: [new DynamicGridItem({ gridX: 1, gridY: 1, title: "I1" })],
		});
		const host = new DynamicGridItem({ gridX: 1, gridY: 1 });
		host.addContent(inner);
		const outer = new DynamicGrid({
			maxCols: 2,
			maxRows: 1,
			items: [host, new DynamicGridItem({ gridX: 2, gridY: 1, title: "B" })],
		});
		const root = await placeInDom(outer);
		const own = (el: Element) => el.closest(".ui5MiscUtilDynamicGrid") === root;
		const ownStops = () => Array.from(root.querySelectorAll("[tabindex='0']")).filter(own);
		const before = ownStops();

		(inner.getDomRef()!.querySelector("[data-grid-key]") as HTMLElement).focus();

		assert.strictEqual(before.length, 1, "outer starts with one tab stop");
		assert.deepEqual(ownStops(), before, "focusing the inner cell does not move or drop it");
		outer.destroy();
	},
);

// Outer 2x1: a host cell at (1,1) holding an inner 3x1 grid, and B at (2,1).
// The inner grid has a cell keyed "2-1" too, so a key-based lookup that is
// not scoped to the grid's own cells picks the wrong one.
async function makeNestedGrids(showPlaceholders = false) {
	const inner = new DynamicGrid({
		maxCols: 3,
		maxRows: 1,
		showPlaceholders,
		items: showPlaceholders
			? []
			: [
					new DynamicGridItem({ gridX: 1, gridY: 1, title: "I1" }),
					new DynamicGridItem({ gridX: 2, gridY: 1, title: "I2" }),
					new DynamicGridItem({ gridX: 3, gridY: 1, title: "I3" }),
				],
	});
	const host = new DynamicGridItem({ gridX: 1, gridY: 1 });
	host.addContent(inner);
	const outer = new DynamicGrid({
		maxCols: 2,
		maxRows: 1,
		items: [host, new DynamicGridItem({ gridX: 2, gridY: 1, title: "B" })],
	});
	const root = await placeInDom(outer);
	const innerRoot = inner.getDomRef() as HTMLElement;
	const stopsOf = (r: HTMLElement) =>
		Array.from(r.querySelectorAll("[tabindex='0']")).filter(
			(el) => el.closest(".ui5MiscUtilDynamicGrid") === r,
		);
	return { outer, inner, root, innerRoot, stopsOf };
}

QUnit.test("re-rendering an outer grid keeps each grid's own tab stop", async (assert: Assert) => {
	const { outer, root, stopsOf } = await makeNestedGrids();
	const b = outer.getItems()[1].getDomRef() as HTMLElement;
	assert.ok(root.contains(b), "precondition: B rendered");
	b.focus();
	b.blur();

	outer.invalidate();
	await nextUIUpdate();

	const rootAfter = outer.getDomRef() as HTMLElement;
	const innerAfter = rootAfter.querySelector<HTMLElement>(".ui5MiscUtilDynamicGrid")!;
	assert.deepEqual(
		stopsOf(rootAfter).map((el) => el.getAttribute("data-grid-key")),
		["2-1"],
		"outer tab stop stays on B, not on the inner cell with the same key",
	);
	assert.strictEqual(stopsOf(innerAfter).length, 1, "inner grid keeps exactly one tab stop");
	outer.destroy();
});

QUnit.test("focus() on the grid lands on the tab-stop cell", async (assert: Assert) => {
	const grid = twoCellGrid();
	const root = await placeInDom(grid);
	const b = root.querySelector('[data-grid-key="2-1"]') as HTMLElement;
	b.focus();
	b.blur();

	grid.focus();

	assert.strictEqual(document.activeElement, b, "focus() goes to the tab stop");
	assert.strictEqual(root.getAttribute("tabindex"), "-1", "the root is never a Tab stop");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - coord-driven spatial navigation
// ============================================================
// 3×2 layout with a spanX:2 cell:
//
//     +-----------+-----------+-----------+
//     |       A (spanX=2)      |     B    |   row 1
//     +-----------+-----------+-----------+
//     |     C     |     D     |     E     |   row 2
//     +-----------+-----------+-----------+
//
// Asserts:
// - Right/Left/Up/Down respect span occupancy (skip cells already
//   covered by a span; cross spans on Left/Up).
// - Home/End walk to the visual row endpoints within the focused
//   cell's row range, where "row range" is defined by row-overlap
//   with the focused cell's vertical extent.
// - Arrow handlers are bound to the LITERAL directional pseudo-events
//   (`sapright`, `sapleft`, `sapup`, `sapdown`) rather than the logical
//   `sapnext`/`sapprevious`, so the mapping is RTL-stable.
QUnit.module("DynamicGrid - coord-driven spatial navigation");

function dispatchArrow(target: HTMLElement, key: string, keyCode: number): void {
	target.dispatchEvent(
		new KeyboardEvent("keydown", {
			key,
			code: key,
			keyCode,
			which: keyCode,
			bubbles: true,
			cancelable: true,
		}),
	);
}

interface SpanGrid {
	grid: DynamicGrid;
	root: HTMLElement;
	cellAt: (key: string) => HTMLElement;
}

async function makeSpanGrid(): Promise<SpanGrid> {
	const grid = new DynamicGrid({
		maxCols: 3,
		maxRows: 2,
		showPlaceholders: false,
		items: [
			new DynamicGridItem({ gridX: 1, gridY: 1, spanX: 2, title: "A" }),
			new DynamicGridItem({ gridX: 3, gridY: 1, title: "B" }),
			new DynamicGridItem({ gridX: 1, gridY: 2, title: "C" }),
			new DynamicGridItem({ gridX: 2, gridY: 2, title: "D" }),
			new DynamicGridItem({ gridX: 3, gridY: 2, title: "E" }),
		],
	});
	const root = await placeInDom(grid);
	const cellAt = (key: string): HTMLElement => {
		const el = root.querySelector<HTMLElement>(`[data-grid-key='${key}']`);
		if (!el) throw new Error(`cell ${key} not found`);
		return el;
	};
	return { grid, root, cellAt };
}

QUnit.test(
	"Right from spanned (1,1)x2 jumps to (3,1), skipping covered (2,1)",
	async (assert: Assert) => {
		const { grid, cellAt } = await makeSpanGrid();
		const A = cellAt("1-1");
		const B = cellAt("3-1");
		A.focus();
		assert.strictEqual(document.activeElement, A, "Precondition: A is focused");

		dispatchArrow(A, "ArrowRight", 39);

		assert.strictEqual(document.activeElement, B, "Right from A jumps over the span to B");
		grid.destroy();
	},
);

QUnit.test("Left from (3,1) lands on the spanned (1,1)x2", async (assert: Assert) => {
	const { grid, cellAt } = await makeSpanGrid();
	const A = cellAt("1-1");
	const B = cellAt("3-1");
	B.focus();

	dispatchArrow(B, "ArrowLeft", 37);

	assert.strictEqual(
		document.activeElement,
		A,
		"Left from B lands on the spanned cell A (its right edge abuts B's left edge)",
	);
	grid.destroy();
});

QUnit.test(
	"Down from spanned A picks the leftmost col-overlapping cell (C)",
	async (assert: Assert) => {
		const { grid, cellAt } = await makeSpanGrid();
		const A = cellAt("1-1");
		const C = cellAt("1-2");
		A.focus();

		dispatchArrow(A, "ArrowDown", 40);

		assert.strictEqual(
			document.activeElement,
			C,
			"Down from A targets C (lowest x among col-overlapping row-2 cells)",
		);
		grid.destroy();
	},
);

QUnit.test("Up from C lands on the spanned A (col-overlap on spanX=2)", async (assert: Assert) => {
	const { grid, cellAt } = await makeSpanGrid();
	const A = cellAt("1-1");
	const C = cellAt("1-2");
	C.focus();

	dispatchArrow(C, "ArrowUp", 38);

	assert.strictEqual(document.activeElement, A, "Up from C lands on the spanned cell A");
	grid.destroy();
});

QUnit.test(
	"Up from D also lands on the spanned A (col-overlap on spanX=2)",
	async (assert: Assert) => {
		const { grid, cellAt } = await makeSpanGrid();
		const A = cellAt("1-1");
		const D = cellAt("2-2");
		D.focus();

		dispatchArrow(D, "ArrowUp", 38);

		assert.strictEqual(
			document.activeElement,
			A,
			"Up from D (col 2) lands on A because A's spanX=2 overlaps col 2",
		);
		grid.destroy();
	},
);

QUnit.test("Right at row end (B) is a no-op (focus stays)", async (assert: Assert) => {
	const { grid, cellAt } = await makeSpanGrid();
	const B = cellAt("3-1");
	B.focus();

	dispatchArrow(B, "ArrowRight", 39);

	assert.strictEqual(document.activeElement, B, "No candidate to the right; focus stays on B");
	grid.destroy();
});

QUnit.test("Left at row start (spanned A) is a no-op; focus stays on A", async (assert: Assert) => {
	const { grid, cellAt } = await makeSpanGrid();
	const A = cellAt("1-1");
	A.focus();

	dispatchArrow(A, "ArrowLeft", 37);

	assert.strictEqual(document.activeElement, A, "No candidate to the left; focus stays on A");
	grid.destroy();
});

QUnit.test(
	"Home from D walks to the leftmost cell within the row range (C)",
	async (assert: Assert) => {
		const { grid, cellAt } = await makeSpanGrid();
		const C = cellAt("1-2");
		const D = cellAt("2-2");
		D.focus();

		dispatchArrow(D, "Home", 36);

		assert.strictEqual(document.activeElement, C, "Home targets the leftmost row-2 cell");
		grid.destroy();
	},
);

QUnit.test(
	"End from C walks to the rightmost cell within the row range (E)",
	async (assert: Assert) => {
		const { grid, cellAt } = await makeSpanGrid();
		const C = cellAt("1-2");
		const E = cellAt("3-2");
		C.focus();

		dispatchArrow(C, "End", 35);

		assert.strictEqual(document.activeElement, E, "End targets the rightmost row-2 cell");
		grid.destroy();
	},
);

QUnit.test(
	"Home from spanned A stays on A (already leftmost in its row range)",
	async (assert: Assert) => {
		const { grid, cellAt } = await makeSpanGrid();
		const A = cellAt("1-1");
		A.focus();

		dispatchArrow(A, "Home", 36);

		assert.strictEqual(
			document.activeElement,
			A,
			"Home from the leftmost row-1 cell stays put",
		);
		grid.destroy();
	},
);

QUnit.test("End from spanned A jumps to B (rightmost row-1 cell)", async (assert: Assert) => {
	const { grid, cellAt } = await makeSpanGrid();
	const A = cellAt("1-1");
	const B = cellAt("3-1");
	A.focus();

	dispatchArrow(A, "End", 35);

	assert.strictEqual(document.activeElement, B, "End from A targets B (row-1 right end)");
	grid.destroy();
});

QUnit.test(
	"focused cell receives tabindex=0 while siblings carry tabindex=-1",
	async (assert: Assert) => {
		// Locks in the roving-tabindex contract enforced by `_focusCell`.
		const { grid, cellAt } = await makeSpanGrid();
		const A = cellAt("1-1");
		const B = cellAt("3-1");
		A.focus();

		dispatchArrow(A, "ArrowRight", 39);

		assert.strictEqual(B.getAttribute("tabindex"), "0", "Target cell has tabindex=0");
		assert.strictEqual(
			A.getAttribute("tabindex"),
			"-1",
			"Previously focused cell has tabindex=-1",
		);
		grid.destroy();
	},
);

QUnit.test("keys pressed inside a nested input are left to the input", async (assert: Assert) => {
	const input = new Input();
	const item = new DynamicGridItem({ gridX: 1, gridY: 1 });
	item.addContent(input);
	const grid = new DynamicGrid({
		maxCols: 2,
		maxRows: 1,
		items: [item, new DynamicGridItem({ gridX: 2, gridY: 1, title: "B" })],
	});
	await placeInDom(grid);
	const inner = input.getFocusDomRef() as HTMLElement;
	for (const [key, keyCode] of [
		[" ", 32],
		["ArrowRight", 39],
		["Home", 36],
		["End", 35],
	] as const) {
		inner.focus();
		const evt = new KeyboardEvent("keydown", {
			key,
			keyCode,
			which: keyCode,
			bubbles: true,
			cancelable: true,
		});
		inner.dispatchEvent(evt);
		assert.notOk(evt.defaultPrevented, `${key}: default not prevented`);
		assert.strictEqual(document.activeElement, inner, `${key}: focus stays in the input`);
	}
	grid.destroy();
});

QUnit.test(
	"mouse/programmatic focus and re-render keep a single tab stop",
	async (assert: Assert) => {
		const { grid, root, cellAt } = await makeSpanGrid();
		const E = cellAt("3-2");
		E.focus();
		let stops = root.querySelectorAll("[tabindex='0']");
		assert.deepEqual(Array.from(stops), [E], "only the focused cell is a tab stop");

		grid.invalidate();
		await nextUIUpdate();
		const rootAfter = grid.getDomRef() as HTMLElement;
		stops = rootAfter.querySelectorAll("[tabindex='0']");
		assert.deepEqual(
			Array.from(stops),
			[rootAfter.querySelector("[data-grid-key='3-2']")],
			"after re-render the focused cell is still the only tab stop",
		);
		grid.destroy();
	},
);

QUnit.test(
	"arrow keypress walks focusable cells exactly once (no duplicate collect)",
	async (assert: Assert) => {
		const { grid, cellAt } = await makeSpanGrid();
		const A = cellAt("1-1");
		A.focus();

		const internals = grid as unknown as {
			_collectFocusableCells: (root: HTMLElement) => HTMLElement[];
		};
		const spy = sinon.spy(internals, "_collectFocusableCells");

		dispatchArrow(A, "ArrowRight", 39);

		assert.strictEqual(
			spy.callCount,
			1,
			"_collectFocusableCells called once per arrow keypress",
		);
		spy.restore();
		grid.destroy();
	},
);

QUnit.test("an arrow key inside a nested grid moves focus only once", async (assert: Assert) => {
	const { outer, innerRoot } = await makeNestedGrids();
	const cell = (key: string) => innerRoot.querySelector<HTMLElement>(`[data-grid-key='${key}']`)!;
	cell("1-1").focus();

	dispatchArrow(cell("1-1"), "ArrowRight", 39);

	assert.strictEqual(document.activeElement, cell("2-1"), "only the inner grid navigated");
	outer.destroy();
});

QUnit.test("an outer grid ignores a tap on a nested grid's placeholder", async (assert: Assert) => {
	const { outer, innerRoot } = await makeNestedGrids(true);
	let calls = 0;
	outer.attachPlaceholderPress(() => calls++);
	const ph = innerRoot.querySelector<HTMLElement>("[data-grid-placeholder-key='2-1']");
	assert.ok(ph, "precondition: inner placeholder rendered");

	tapOnGrid(outer, ph!);

	assert.strictEqual(calls, 0, "placeholderPress is the inner grid's alone");
	outer.destroy();
});

// ============================================================
// Module: DynamicGrid - state class suffix contract
// ============================================================
QUnit.module("DynamicGrid - state class suffix contract");

QUnit.test('default state ("") emits no --{state} class', async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 2,
		maxRows: 2,
		items: [new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell rendered");
	const classList = Array.from(cell!.classList);
	const offending = classList.filter((c) => c.startsWith("ui5MiscUtilDynamicGridCell--"));
	assert.deepEqual(offending, [], "No state-suffix class emitted for default state");
	grid.destroy();
});

QUnit.test("non-empty state emits ui5MiscUtilDynamicGridCell--{state}", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 2,
		maxRows: 2,
		items: [new DynamicGridItem({ gridX: 1, gridY: 1, title: "A", state: "warning" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell?.classList.contains("ui5MiscUtilDynamicGridCell--warning"), "warning suffix");
	grid.destroy();
});

QUnit.test("built-in state rules use the ValueState family tokens", async (assert: Assert) => {
	const states = ["error", "warning", "success", "information"];
	const tokens = ["Error", "Warning", "Success", "Information"];
	const grid = new DynamicGrid({
		maxCols: 4,
		maxRows: 1,
		items: states.map(
			(state, i) => new DynamicGridItem({ gridX: i + 1, gridY: 1, title: "A", state }),
		),
	});
	const root = await placeInDom(grid);
	states.forEach((state, i) => {
		const cell = root.querySelector<HTMLElement>(`[data-grid-key='${i + 1}-1']`)!;
		const probe = document.createElement("div");
		probe.style.cssText = `background: var(--sap${tokens[i]}Background); border: 1px solid var(--sap${tokens[i]}BorderColor); color: var(--sapTextColor)`;
		root.appendChild(probe);
		const want = getComputedStyle(probe);
		const got = getComputedStyle(cell);
		assert.notStrictEqual(
			want.backgroundColor,
			"rgba(0, 0, 0, 0)",
			`${state}: theme token resolved`,
		);
		assert.strictEqual(got.backgroundColor, want.backgroundColor, `${state}: background`);
		assert.strictEqual(got.borderTopColor, want.borderTopColor, `${state}: border color`);
		assert.strictEqual(got.color, want.color, `${state}: text color`);
		probe.remove();
	});
	grid.destroy();
});

QUnit.test("custom state string emits as suffix verbatim", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 2,
		maxRows: 2,
		items: [new DynamicGridItem({ gridX: 1, gridY: 1, title: "A", state: "consumer-state" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(
		cell?.classList.contains("ui5MiscUtilDynamicGridCell--consumer-state"),
		"Consumer state emits verbatim suffix",
	);
	grid.destroy();
});

QUnit.module("DynamicGrid - class token contract");

QUnit.test(
	"customClass and placeholderClass reach rm.class() one token at a time",
	async (assert: Assert) => {
		const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A", customClass: "a b" });
		const grid = new DynamicGrid({
			maxCols: 2,
			maxRows: 1,
			placeholderClass: "c  d",
			items: [item],
		});
		const classArgs: string[] = [];
		const rm = new Proxy({} as Record<string, unknown>, {
			get: (_t, prop) =>
				prop === "class" ? (c: string) => (classArgs.push(c), rm) : () => rm,
		}) as unknown as RenderManager;
		const layout = { left: 0, top: 0, width: 50, height: 100 };
		DynamicGridRenderer.renderItem(rm, grid, { layout } as never, item);
		DynamicGridRenderer.renderPlaceholder(rm, grid, 2, 1);
		assert.deepEqual(
			classArgs.filter((c) => /\s/.test(c)),
			[],
			"no class() argument contains whitespace",
		);
		for (const c of ["a", "b", "c", "d"])
			assert.ok(classArgs.includes(c), `class ${c} emitted`);
		grid.destroy();

		const live = new DynamicGrid({
			maxCols: 2,
			maxRows: 2,
			placeholderClass: "c d",
			items: [new DynamicGridItem({ gridX: 1, gridY: 1, customClass: "a b" })],
		});
		const root = await placeInDom(live);
		const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
		const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key]");
		assert.ok(
			cell?.classList.contains("a") && cell.classList.contains("b"),
			"cell has a and b",
		);
		assert.ok(
			ph?.classList.contains("c") && ph.classList.contains("d"),
			"placeholder has c and d",
		);
		live.destroy();
	},
);

// ============================================================
// Module: DynamicGrid - activation via UI5 tap pseudo-event
// ============================================================
QUnit.module("DynamicGrid - activation");

QUnit.test(
	"itemPress is suppressed when nested control marks the tap event",
	async (assert: Assert) => {
		// Models a nested interactive (sap.m.CheckBox, Switch, ...) inside a cell
		// having handled the tap in its own ontap and called setMarked(); the
		// outer DynamicGrid.ontap must observe the marker and not fire itemPress.
		const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" });
		const grid = new DynamicGrid({ maxCols: 2, maxRows: 2, items: [item] });
		let calls = 0;
		grid.attachItemPress(() => {
			calls++;
		});
		const root = await placeInDom(grid);
		const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
		tapOnGrid(grid, cell!, { isMarked: () => true });
		assert.strictEqual(calls, 0, "itemPress suppressed when tap is marked");
		grid.destroy();
	},
);

QUnit.test("placeholderPress is suppressed when tap event is marked", async (assert: Assert) => {
	const grid = new DynamicGrid({ maxCols: 2, maxRows: 2 });
	let calls = 0;
	grid.attachPlaceholderPress(() => {
		calls++;
	});
	const root = await placeInDom(grid);
	const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key='2-1']");
	triggerTap("tap", ph!, { isMarked: () => true });
	assert.strictEqual(calls, 0, "placeholderPress suppressed when tap is marked");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - FillDirection × FillScope renderer
// ============================================================
QUnit.module("DynamicGrid - fill direction and scope");

QUnit.test(
	"absent item with fillDirection=None reserves the cell as a placeholder",
	async (assert: Assert) => {
		// fillDirection="None" means "this cell stays empty and does not
		// redistribute". The renderer's getOccupiedMap excludes such cells
		// (they are absent and not redistributed), so the placeholder layer
		// renders a placeholder there.
		const grid = new DynamicGrid({
			maxCols: 2,
			maxRows: 2,
			items: [
				new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" }),
				new DynamicGridItem({ gridX: 2, gridY: 1, present: false, fillDirection: "None" }),
				new DynamicGridItem({ gridX: 1, gridY: 2, title: "C" }),
				new DynamicGridItem({ gridX: 2, gridY: 2, title: "D" }),
			],
		});
		const root = await placeInDom(grid);
		const placeholders = root.querySelectorAll("[data-grid-placeholder-key]");
		assert.strictEqual(placeholders.length, 1, "One placeholder for the None gap");
		const ph = root.querySelector("[data-grid-placeholder-key='2-1']");
		assert.ok(ph, "Placeholder is at the absent-None position");
		const cells = root.querySelectorAll("[data-grid-key]");
		assert.strictEqual(cells.length, 3, "Three present items render");
		grid.destroy();
	},
);

QUnit.test("absent item with fillDirection=Row redistributes neighbors", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 3,
		maxRows: 1,
		items: [
			new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" }),
			new DynamicGridItem({ gridX: 2, gridY: 1, present: false, fillDirection: "Row" }),
			new DynamicGridItem({ gridX: 3, gridY: 1, title: "C" }),
		],
	});
	await placeInDom(grid);
	const layout = grid.getCalculatedLayout();
	const a = layout.find((r) => r.item.gridX === 1 && r.item.present !== false);
	const c = layout.find((r) => r.item.gridX === 3 && r.item.present !== false);
	const absent = layout.find((r) => r.item.present === false);
	assert.ok(a?.layout && c?.layout, "Both present items have layout");
	assert.ok(absent?.redistributed, "Absent gap was redistributed");
	const sumWidth = a!.layout!.width + c!.layout!.width;
	assert.ok(
		Math.abs(sumWidth - 100) < 0.01,
		`Two present items absorb the gap (sum width ≈ 100, got ${sumWidth})`,
	);
	grid.destroy();
});

QUnit.test(
	"fillScope=Neighbors only redistributes to immediate adjacent items",
	async (assert: Assert) => {
		// Gap at col 3 splits between its neighbours B and D; A keeps its
		// natural width (All scope would give each item ≈33.33).
		const grid = new DynamicGrid({
			maxCols: 4,
			maxRows: 1,
			items: [
				new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" }),
				new DynamicGridItem({ gridX: 2, gridY: 1, title: "B" }),
				new DynamicGridItem({
					gridX: 3,
					gridY: 1,
					present: false,
					fillDirection: "Row",
					fillScope: "Neighbors",
				}),
				new DynamicGridItem({ gridX: 4, gridY: 1, title: "D" }),
			],
		});
		await placeInDom(grid);
		const layout = grid.getCalculatedLayout();
		const absent = layout.find((r) => r.item.present === false);
		assert.ok(absent?.redistributed, "Neighbor scope redistributes");
		const width = (gridX: number) =>
			layout.find((r) => r.item.gridX === gridX && r.item.present !== false)?.layout?.width ??
			NaN;
		assert.ok(Math.abs(width(1) - 25) < 0.01, `A keeps natural width (got ${width(1)})`);
		assert.ok(Math.abs(width(2) - 37.5) < 0.01, `B absorbs half the gap (got ${width(2)})`);
		assert.ok(Math.abs(width(4) - 37.5) < 0.01, `D absorbs half the gap (got ${width(4)})`);
		grid.destroy();
	},
);

QUnit.test("regression: renderPlaceholders respects MAX_GRID_CELLS cap", async (assert: Assert) => {
	const grid = new DynamicGrid({
		maxCols: 200,
		maxRows: 100,
		showPlaceholders: true,
	});
	const root = await placeInDom(grid);
	assert.strictEqual(
		root.querySelectorAll("[data-grid-placeholder-key]").length,
		0,
		"no placeholder DOM nodes emitted above MAX_GRID_CELLS",
	);
	grid.destroy();
});

QUnit.test(
	"regression: label-path items emit hidden a11yState span and omit aria-label (NVDA #10324)",
	async (assert: Assert) => {
		const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A", state: "error" });
		const grid = new DynamicGrid({ maxCols: 1, maxRows: 1, items: [item] });
		await placeInDom(grid);
		assert.strictEqual(
			item.getDomRef()?.getAttribute("aria-label"),
			null,
			"no aria-label on default listitem",
		);
		assert.strictEqual(
			document.getElementById(`${item.getId()}-a11yState`)?.textContent,
			"Error",
			"state is exposed via visually-hidden span",
		);
		grid.destroy();
	},
);

QUnit.test(
	"regression: placeholders emit sr-only text span without duplicate aria-label and logical inset-inline-start",
	async (assert: Assert) => {
		const grid = new DynamicGrid({ maxCols: 2, maxRows: 1, showPlaceholders: true });
		const root = await placeInDom(grid);
		const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key='2-1']");
		assert.ok(ph?.style.insetInlineStart, "uses logical inset-inline-start for RTL support");
		assert.strictEqual(
			ph?.getAttribute("aria-label"),
			null,
			"placeholder omits aria-label to avoid double-announcement",
		);
		assert.ok(
			ph?.querySelector(".ui5MiscUtilDynamicGridCell__a11yText")?.textContent,
			"placeholder includes visually-hidden text span",
		);
		grid.destroy();
	},
);

QUnit.test(
	"regression: renderPlaceholder tolerates missing library resource bundle",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Lib, "getResourceBundleFor").returns(undefined);
		const grid = new DynamicGrid({ maxCols: 2, maxRows: 1, showPlaceholders: true });
		const root = await placeInDom(grid);
		const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key='1-1']");
		assert.ok(ph, "placeholder still renders when bundle is unavailable");
		assert.strictEqual(
			ph?.querySelector(".ui5MiscUtilDynamicGridCell__a11yText")?.textContent,
			"",
			"hidden text span falls back to empty string",
		);
		grid.destroy();
	},
);

QUnit.test(
	"regression: aria-posinset and aria-setsize are emitted on placeholders and items",
	async (assert: Assert) => {
		const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" });
		const empty = new DynamicGridItem({
			gridX: 2,
			gridY: 1,
			present: false,
			fillDirection: "None",
		});
		const grid = new DynamicGrid({
			maxCols: 2,
			maxRows: 1,
			showPlaceholders: true,
			items: [item, empty],
		});
		const root = await placeInDom(grid);
		const ph = root.querySelector<HTMLElement>("[data-grid-placeholder-key='2-1']");
		const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
		assert.strictEqual(ph?.getAttribute("role"), "listitem", "placeholder has role=listitem");
		assert.strictEqual(ph?.getAttribute("aria-posinset"), "1", "placeholder posinset=1");
		assert.strictEqual(ph?.getAttribute("aria-setsize"), "2", "placeholder setsize=2");
		assert.strictEqual(cell?.getAttribute("role"), "listitem", "item has role=listitem");
		assert.strictEqual(cell?.getAttribute("aria-posinset"), "2", "item posinset=2");
		assert.strictEqual(cell?.getAttribute("aria-setsize"), "2", "item setsize=2");
		grid.destroy();
	},
);

QUnit.test(
	"regression: spatial keyboard navigation reaches ATR-expanded cells (rightward and leftward)",
	async (assert: Assert) => {
		// Row 1: item A at (1,1) expands right across absent (2,1).
		// Row 2: items B (1,2) and C (2,2). ArrowUp from C must reach A.
		const gridRight = new DynamicGrid({
			maxCols: 2,
			maxRows: 2,
			items: [
				new DynamicGridItem({ gridX: 1, gridY: 1, title: "A" }),
				new DynamicGridItem({ gridX: 2, gridY: 1, present: false, fillDirection: "Row" }),
				new DynamicGridItem({ gridX: 1, gridY: 2, title: "B" }),
				new DynamicGridItem({ gridX: 2, gridY: 2, title: "C" }),
			],
		});
		const rootRight = await placeInDom(gridRight);
		const cellA = rootRight.querySelector<HTMLElement>("[data-grid-key='1-1']")!;
		const cellC = rootRight.querySelector<HTMLElement>("[data-grid-key='2-2']")!;
		cellC.focus();
		gridRight.onsapup({ target: cellC, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.strictEqual(
			document.activeElement,
			cellA,
			"ArrowUp from (2,2) reaches ATR-expanded item at (1,1)",
		);
		gridRight.destroy();

		// Row 1: absent (1,1) absorbed leftward by item D at (2,1).
		// Row 2: items E (1,2) and F (2,2). ArrowUp from E must reach D.
		const gridLeft = new DynamicGrid({
			maxCols: 2,
			maxRows: 2,
			items: [
				new DynamicGridItem({ gridX: 1, gridY: 1, present: false, fillDirection: "Row" }),
				new DynamicGridItem({ gridX: 2, gridY: 1, title: "D" }),
				new DynamicGridItem({ gridX: 1, gridY: 2, title: "E" }),
				new DynamicGridItem({ gridX: 2, gridY: 2, title: "F" }),
			],
		});
		const rootLeft = await placeInDom(gridLeft);
		const cellD = rootLeft.querySelector<HTMLElement>("[data-grid-key='2-1']")!;
		const cellE = rootLeft.querySelector<HTMLElement>("[data-grid-key='1-2']")!;
		cellE.focus();
		gridLeft.onsapup({ target: cellE, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.strictEqual(
			document.activeElement,
			cellD,
			"ArrowUp from (1,2) reaches leftward ATR-expanded item at (2,1)",
		);
		gridLeft.destroy();

		// Fractional ATR rounding (3 equal items across 5 columns: 1.6667 each).
		const gridFrac = new DynamicGrid({
			maxCols: 5,
			maxRows: 1,
			items: [
				new DynamicGridItem({ gridX: 1, gridY: 1, title: "F1" }),
				new DynamicGridItem({ gridX: 2, gridY: 1, present: false, fillDirection: "Row" }),
				new DynamicGridItem({ gridX: 3, gridY: 1, title: "F2" }),
				new DynamicGridItem({ gridX: 4, gridY: 1, present: false, fillDirection: "Row" }),
				new DynamicGridItem({ gridX: 5, gridY: 1, title: "F3" }),
			],
		});
		const rootFrac = await placeInDom(gridFrac);
		const f1 = rootFrac.querySelector<HTMLElement>("[data-grid-key='1-1']")!;
		const f2 = rootFrac.querySelector<HTMLElement>("[data-grid-key='3-1']")!;
		const f3 = rootFrac.querySelector<HTMLElement>("[data-grid-key='5-1']")!;
		f1.focus();
		gridFrac.onsapright({ target: f1, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.strictEqual(
			document.activeElement,
			f2,
			"ArrowRight crosses fractional 1.6667 boundary F1 -> F2",
		);
		gridFrac.onsapright({ target: f2, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.strictEqual(
			document.activeElement,
			f3,
			"ArrowRight crosses fractional 1.6667 boundary F2 -> F3",
		);
		gridFrac.destroy();
	},
);

QUnit.test(
	"regression: RTL horizontal keyboard navigation follows visual direction",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Localization, "getRTL").returns(true);
		const grid = new DynamicGrid({
			maxCols: 2,
			maxRows: 1,
			items: [
				new DynamicGridItem({ gridX: 1, gridY: 1, title: "Col1" }),
				new DynamicGridItem({ gridX: 2, gridY: 1, title: "Col2" }),
			],
		});
		const root = await placeInDom(grid);
		const col1 = root.querySelector<HTMLElement>("[data-grid-key='1-1']")!;
		const col2 = root.querySelector<HTMLElement>("[data-grid-key='2-1']")!;

		// Under RTL, col1 is visually on the right and col2 is visually on the left.
		col1.focus();
		grid.onsapleft({ target: col1, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.strictEqual(
			document.activeElement,
			col2,
			"ArrowLeft in RTL moves from col 1 to col 2",
		);

		grid.onsapright({ target: col2, preventDefault: () => {} } as unknown as jQuery.Event);
		assert.strictEqual(
			document.activeElement,
			col1,
			"ArrowRight in RTL moves from col 2 to col 1",
		);
		grid.destroy();
	},
);

QUnit.test(
	"regression: DynamicGridItem tooltip renders as title attribute",
	async (assert: Assert) => {
		const item = new DynamicGridItem({ gridX: 1, gridY: 1, title: "A", tooltip: "Cell A tip" });
		const grid = new DynamicGrid({ maxCols: 1, maxRows: 1, items: [item] });
		await placeInDom(grid);
		assert.strictEqual(
			item.getDomRef()?.getAttribute("title"),
			"Cell A tip",
			"item emits title",
		);
		grid.destroy();
	},
);

QUnit.module("DynamicGrid - selectedKey");

QUnit.test(
	"selectedKey highlights matching item in place without re-rendering (explicit key and coordinate fallback)",
	async (assert: Assert) => {
		const a = new DynamicGridItem({ key: "HU-1", gridX: 1, gridY: 1, title: "A" });
		const b = new DynamicGridItem({ gridX: 2, gridY: 1, title: "B" });
		const grid = new DynamicGrid({
			maxCols: 2,
			maxRows: 1,
			selectedKey: "HU-1",
			items: [a, b],
		});
		await placeInDom(grid);

		const aDom = a.getDomRef() as HTMLElement;
		const bDom = b.getDomRef() as HTMLElement;
		assert.ok(
			aDom.classList.contains("ui5MiscUtilDynamicGridCell--selected"),
			"initial selectedKey matches explicit item key",
		);
		assert.strictEqual(aDom.getAttribute("aria-current"), "true", "initial aria-current set");

		let invalidated = false;
		const origInvalidate = grid.invalidate.bind(grid);
		grid.invalidate = () => {
			invalidated = true;
			origInvalidate();
		};

		grid.setSelectedKey("2-1");
		assert.notOk(invalidated, "setSelectedKey suppresses invalidation");
		assert.notOk(
			aDom.classList.contains("ui5MiscUtilDynamicGridCell--selected"),
			"previous item loses --selected class",
		);
		assert.strictEqual(
			aDom.getAttribute("aria-current"),
			null,
			"previous aria-current removed",
		);
		assert.ok(
			bDom.classList.contains("ui5MiscUtilDynamicGridCell--selected"),
			"fallback coordinate key 2-1 selects item B",
		);
		assert.strictEqual(bDom.getAttribute("aria-current"), "true", "new aria-current set");

		grid.setSelectedKey("");
		assert.notOk(
			bDom.classList.contains("ui5MiscUtilDynamicGridCell--selected"),
			"empty selectedKey clears selection",
		);
		grid.destroy();
	},
);

QUnit.module("DynamicGrid - P0 correctness regressions");

QUnit.test(
	"negative gap clamps to 0 with warning, _findFocusedCell escapes key, and onsapenter ignores nested content",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const nestedInput = new Input();
		const item = new DynamicGridItem({
			gridX: 1,
			gridY: 1,
			title: "Cell",
			content: [nestedInput],
		});
		const grid = new DynamicGrid({
			maxCols: 2,
			maxRows: 1,
			gap: -5,
			items: [item],
		});
		assert.strictEqual(grid.getGap(), 0, "negative gap clamped to 0");
		assert.ok(warn.calledOnce, "warning logged for negative gap");

		let pressed = false;
		grid.attachItemPress(() => {
			pressed = true;
		});
		await placeInDom(grid);

		// onsapenter from nested Input must be ignored
		const inputEl = nestedInput.getFocusDomRef() as HTMLElement;
		grid.onsapenter({ target: inputEl } as unknown as jQuery.Event);
		assert.notOk(pressed, "onsapenter ignores Enter from nested focusable content");

		// _findFocusedCell must not throw when _focusedCellKey contains CSS selector metacharacters
		const internals = grid as unknown as {
			_focusedCellKey: string;
			_findFocusedCell(): HTMLElement | null;
		};
		internals._focusedCellKey = 'bad"key[1]';
		assert.strictEqual(
			internals._findFocusedCell(),
			null,
			"_findFocusedCell safely escapes metacharacters",
		);
		grid.destroy();
	},
);
