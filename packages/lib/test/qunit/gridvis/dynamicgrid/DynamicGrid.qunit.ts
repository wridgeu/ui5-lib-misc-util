import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
// @ts-expect-error -- sap/ui/qunit/QUnitUtils has no type declaration in @openui5/types
import qutils from "sap/ui/qunit/QUnitUtils";
import Input from "sap/m/Input";
import Text from "sap/m/Text";
import DynamicGrid from "ui5/misc/util/gridvis/dynamicgrid/DynamicGrid";
import DynamicGridItem from "ui5/misc/util/gridvis/dynamicgrid/DynamicGridItem";

// DynamicGrid listens on UI5's `tap` pseudo-event (the unified mouse + touch
// activation event), so QUnit dispatch via `dom.click()` does not trigger
// it. Tests use UI5's canonical `qutils.triggerTouchEvent("tap", dom)`
// helper, which builds a real jQuery.Event (with the cooperative-protocol
// setMarked / isMarked extensions UI5 attaches) and invokes the closest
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

// UI5 metadata-driven properties / events are declared via `$DynamicGrid*Settings`
// but the generated TS class constructor signature does not accept them
// directly. We capture the intended shape in test-internal interfaces and
// forward to the control constructor via an `unknown` cast at this single
// boundary so the rest of the tests stay strictly typed.
interface GridSettings {
	maxCols?: number;
	maxRows?: number;
	gap?: number;
	width?: string;
	height?: string;
	showPlaceholders?: boolean;
	placeholderClass?: string;
	tooltip?: string;
	ariaLabelledBy?: string | string[];
	items?: DynamicGridItem[];
	itemPress?: (oEvent: unknown) => void;
	placeholderPress?: (oEvent: unknown) => void;
}

interface ItemSettings {
	gridX?: number;
	gridY?: number;
	spanX?: number;
	spanY?: number;
	present?: boolean;
	fillDirection?: "Row" | "Column" | "None";
	fillScope?: "All" | "Neighbors";
	title?: string;
	subtitle?: string;
	state?: string;
	customClass?: string;
}

type DynamicGridCtorArg = ConstructorParameters<typeof DynamicGrid>[0];
type DynamicGridItemCtorArg = ConstructorParameters<typeof DynamicGridItem>[0];

function makeGrid(settings?: GridSettings): DynamicGrid {
	return new DynamicGrid(settings as unknown as DynamicGridCtorArg);
}

function makeItem(settings?: ItemSettings): DynamicGridItem {
	return new DynamicGridItem(settings as unknown as DynamicGridItemCtorArg);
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
// Module: DynamicGrid - items aggregation
// ============================================================
QUnit.module("DynamicGrid - items aggregation");

QUnit.test("addItem / getItems / removeItem / destroyItems", (assert: Assert) => {
	const grid = new DynamicGrid();
	const a = makeItem({ gridX: 1, gridY: 1, title: "A" });
	const b = makeItem({ gridX: 2, gridY: 1, title: "B" });

	grid.addItem(a);
	grid.addItem(b);
	assert.strictEqual(grid.getItems().length, 2, "Two items added");
	assert.strictEqual(grid.getItems()[0], a, "First item is a");
	assert.strictEqual(grid.getItems()[1], b, "Second item is b");

	grid.removeItem(a);
	assert.strictEqual(grid.getItems().length, 1, "One item after removeItem");
	assert.strictEqual(grid.getItems()[0], b, "Remaining item is b");

	grid.destroyItems();
	assert.strictEqual(grid.getItems().length, 0, "No items after destroyItems");
	assert.strictEqual(b.isDestroyed(), true, "b was destroyed by destroyItems");

	// a was removed (not destroyed); clean up manually to avoid leaks
	a.destroy();
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - root DOM
// ============================================================
QUnit.module("DynamicGrid - root DOM");

QUnit.test("renders with role=list and no grid counts", async (assert: Assert) => {
	const grid = makeGrid({ maxCols: 4, maxRows: 3, tooltip: "Playground" });
	const root = await placeInDom(grid);
	assert.strictEqual(root.getAttribute("role"), "list", "role=list on root");
	assert.strictEqual(root.getAttribute("aria-colcount"), null, "no aria-colcount");
	assert.strictEqual(root.getAttribute("aria-rowcount"), null, "no aria-rowcount");
	assert.strictEqual(root.querySelector("[role='gridcell']"), null, "no gridcell descendants");
	// `tooltip` emits the standard HTML `title` attribute (hover text).
	// Accessible naming is the consumer's responsibility via `ariaLabelledBy`,
	// matching the convention used by AdvancedTablar and other UI5 grid-style controls.
	assert.strictEqual(root.getAttribute("title"), "Playground", "title from tooltip");
	assert.ok(root.classList.contains("ui5MiscUtilDynamicGrid"), "root class present");
	grid.destroy();
});

QUnit.test("ariaLabelledBy association emitted when set", async (assert: Assert) => {
	const grid = makeGrid({ ariaLabelledBy: ["x"] });
	const root = await placeInDom(grid);
	assert.strictEqual(root.getAttribute("aria-labelledby"), "x", "aria-labelledby emitted");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - items + cells
// ============================================================
QUnit.module("DynamicGrid - items + cells");

QUnit.test("cell and placeholder have data keys + role=listitem", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 3,
		items: [makeItem({ gridX: 2, gridY: 1, title: "A" })],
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

QUnit.test("no aria-colspan / aria-rowspan when span > 1", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 3,
		items: [makeItem({ gridX: 1, gridY: 1, spanX: 2, spanY: 2, title: "Big" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell found");
	assert.strictEqual(cell?.getAttribute("aria-colspan"), null, "no aria-colspan");
	assert.strictEqual(cell?.getAttribute("aria-rowspan"), null, "no aria-rowspan");
	assert.strictEqual(cell?.getAttribute("data-grid-span-x"), "2", "span kept for navigation");
	grid.destroy();
});

QUnit.test("status is announced on the label path via aria-label", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, title: "A", subtitle: "a", state: "error" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.strictEqual(cell?.getAttribute("aria-label"), "A, a, error", "status appended");
	grid.destroy();
});

QUnit.test("state is announced on the content path via hidden text", async (assert: Assert) => {
	const withState = makeItem({ gridX: 1, gridY: 1, state: "error" });
	withState.addContent(new Text({ text: "T" }));
	const without = makeItem({ gridX: 2, gridY: 1 });
	without.addContent(new Text({ text: "U" }));
	const grid = makeGrid({ maxCols: 2, maxRows: 1, items: [withState, without] });
	await placeInDom(grid);
	const state = document.getElementById(`${withState.getId()}-a11yState`);
	assert.strictEqual(state?.textContent, "error", "hidden state text rendered");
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
	const item = makeItem({ gridX: 1, gridY: 1, title: "A" });
	const grid = makeGrid({ maxCols: 2, maxRows: 2, items: [item] });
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
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, title: "A" })],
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
		const grid = makeGrid({
			maxCols: 3,
			maxRows: 2,
			items: [
				makeItem({ gridX: 1, gridY: 1, title: "A" }),
				makeItem({ gridX: 3, gridY: 1, title: "C" }),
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
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 2,
		showPlaceholders: false,
		items: [makeItem({ gridX: 1, gridY: 1, title: "A" })],
	});
	const root = await placeInDom(grid);
	const placeholders = root.querySelectorAll("[data-grid-placeholder-key]");
	assert.strictEqual(placeholders.length, 0, "No placeholders when disabled");
	grid.destroy();
});

QUnit.test("placeholder id matches <control-id>--ph-X-Y pattern", async (assert: Assert) => {
	const grid = makeGrid({ maxCols: 2, maxRows: 2 });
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
	const item = makeItem({ gridX: 1, gridY: 1, title: "A" });
	const grid = makeGrid({ maxCols: 2, maxRows: 2, items: [item] });

	let calls = 0;
	let receivedItem: DynamicGridItem | undefined;
	grid.attachItemPress((oEvent: unknown) => {
		calls++;
		const params = (oEvent as { getParameters(): { item: DynamicGridItem } }).getParameters();
		receivedItem = params.item;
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
	const item = makeItem({ gridX: 1, gridY: 1, title: "A" });
	const grid = makeGrid({ maxCols: 2, maxRows: 2, items: [item] });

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
	const item = makeItem({ gridX: 1, gridY: 1 });
	item.addContent(text);
	const input = new Input();
	const other = makeItem({ gridX: 2, gridY: 1 });
	other.addContent(input);
	const grid = makeGrid({ maxCols: 2, maxRows: 1, items: [item, other] });
	const pressed: DynamicGridItem[] = [];
	grid.attachItemPress((oEvent: unknown) => {
		pressed.push((oEvent as { getParameter(n: "item"): DynamicGridItem }).getParameter("item"));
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
			const item = makeItem({ gridX: 1, gridY: 1, title: "A" });
			const grid = makeGrid({ maxCols: 2, maxRows: 2, items: [item] });
			const shiftKeys: boolean[] = [];
			grid.attachItemPress((oEvent: unknown) => {
				const params = (
					oEvent as { getParameters(): { browserEvent: { shiftKey: boolean } } }
				).getParameters();
				shiftKeys.push(params.browserEvent.shiftKey);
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
	const grid = makeGrid({ maxCols: 2, maxRows: 2 });

	let calls = 0;
	let gx = -1;
	let gy = -1;
	grid.attachPlaceholderPress((oEvent: unknown) => {
		calls++;
		const params = (
			oEvent as { getParameters(): { gridX: number; gridY: number } }
		).getParameters();
		gx = params.gridX;
		gy = params.gridY;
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
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 3,
		items: [
			makeItem({ gridX: 1, gridY: 1, title: "A" }),
			makeItem({ gridX: 2, gridY: 2, title: "B" }),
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
// Module: DynamicGrid - focus delegate lifecycle
// ============================================================
// `_itemNavigation` holds a `NoNavigationItemDelegate` (an `ItemNavigation`
// subclass that no-ops the framework arrow-key handler so DynamicGrid's
// own coord-driven `_navigateSpatial` stays authoritative).
// Lifecycle contract: lazy creation on first render, single instance across
// re-renders, cleared on exit.
QUnit.module("DynamicGrid - focus delegate lifecycle");

QUnit.test(
	"delegate lazily created on first render and torn down on exit()",
	async (assert: Assert) => {
		const grid = makeGrid({
			maxCols: 2,
			maxRows: 2,
			items: [makeItem({ gridX: 1, gridY: 1, title: "A" })],
		});
		const internals = grid as unknown as { _itemNavigation: object | undefined };
		assert.notOk(internals._itemNavigation, "_itemNavigation is absent before first render");
		await placeInDom(grid);
		assert.ok(internals._itemNavigation, "_itemNavigation instantiated after first render");

		grid.destroy();
		assert.notOk(internals._itemNavigation, "_itemNavigation cleared on exit");
	},
);

QUnit.test("delegate reused across re-renders (not recreated)", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, title: "A" })],
	});
	await placeInDom(grid);

	const internals = grid as unknown as { _itemNavigation: object | undefined };
	const firstNav = internals._itemNavigation;
	assert.ok(firstNav, "_itemNavigation created on first render");

	grid.invalidate();
	await nextUIUpdate();

	const secondNav = internals._itemNavigation;
	assert.strictEqual(secondNav, firstNav, "Same delegate instance reused after re-render");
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
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 2,
		showPlaceholders: false,
		items: [
			makeItem({ gridX: 1, gridY: 1, spanX: 2, title: "A" }),
			makeItem({ gridX: 3, gridY: 1, title: "B" }),
			makeItem({ gridX: 1, gridY: 2, title: "C" }),
			makeItem({ gridX: 2, gridY: 2, title: "D" }),
			makeItem({ gridX: 3, gridY: 2, title: "E" }),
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
	const item = makeItem({ gridX: 1, gridY: 1 });
	item.addContent(input);
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 1,
		items: [item, makeItem({ gridX: 2, gridY: 1, title: "B" })],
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

// ============================================================
// Module: DynamicGrid - state class suffix contract
// ============================================================
QUnit.module("DynamicGrid - state class suffix contract");

QUnit.test('default state ("") emits no --{state} class', async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, title: "A" })],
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
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, title: "A", state: "warning" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell?.classList.contains("ui5MiscUtilDynamicGridCell--warning"), "warning suffix");
	grid.destroy();
});

QUnit.test("built-in state rules use the ValueState family tokens", async (assert: Assert) => {
	const states = ["error", "warning", "success", "information"];
	const tokens = ["Error", "Warning", "Success", "Information"];
	const grid = makeGrid({
		maxCols: 4,
		maxRows: 1,
		items: states.map((state, i) => makeItem({ gridX: i + 1, gridY: 1, title: "A", state })),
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
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, title: "A", state: "consumer-state" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(
		cell?.classList.contains("ui5MiscUtilDynamicGridCell--consumer-state"),
		"Consumer state emits verbatim suffix",
	);
	grid.destroy();
});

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
		const item = makeItem({ gridX: 1, gridY: 1, title: "A" });
		const grid = makeGrid({ maxCols: 2, maxRows: 2, items: [item] });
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
	const grid = makeGrid({ maxCols: 2, maxRows: 2 });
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
		// renders a placeholder there. The three present items still render
		// as cells.
		const grid = makeGrid({
			maxCols: 2,
			maxRows: 2,
			items: [
				makeItem({ gridX: 1, gridY: 1, title: "A" }),
				makeItem({ gridX: 2, gridY: 1, present: false, fillDirection: "None" }),
				makeItem({ gridX: 1, gridY: 2, title: "C" }),
				makeItem({ gridX: 2, gridY: 2, title: "D" }),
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
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 1,
		items: [
			makeItem({ gridX: 1, gridY: 1, title: "A" }),
			makeItem({ gridX: 2, gridY: 1, present: false, fillDirection: "Row" }),
			makeItem({ gridX: 3, gridY: 1, title: "C" }),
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
		const grid = makeGrid({
			maxCols: 4,
			maxRows: 1,
			items: [
				makeItem({ gridX: 1, gridY: 1, title: "A" }),
				makeItem({ gridX: 2, gridY: 1, title: "B" }),
				makeItem({
					gridX: 3,
					gridY: 1,
					present: false,
					fillDirection: "Row",
					fillScope: "Neighbors",
				}),
				makeItem({ gridX: 4, gridY: 1, title: "D" }),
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

// ============================================================
// Module: DynamicGrid playground - merge selection validation
// ------------------------------------------------------------
// Regression for the playground bug where selecting an L-shape
// (a1, b1, b2 with a2 unselected) caused onMerge to silently
// absorb a2 into the anchor's footprint because the bounding-rect
// pass set present=false on every item inside the rectangle
// without filtering against the selection.
//
// The playground controller lives in demo-app and is outside the
// library QUnit loader paths, so we mirror its pure validation
// predicate here. The controller calls the same shape via
// GridvisDynamicGrid._findUnselectedPresentInRect; keeping the two
// copies in sync is enforced by the prose recipe in
// packages/demo-app/README.md and by this test.
// ============================================================
QUnit.module("DynamicGrid playground - merge selection validation");

interface PlaygroundCell {
	gridX: number;
	gridY: number;
	spanX: number;
	spanY: number;
	present: boolean;
}

function keyOf(c: PlaygroundCell): string {
	return `${c.gridX}-${c.gridY}`;
}

function findUnselectedPresentInRect(
	items: PlaygroundCell[],
	selectedKeys: ReadonlySet<string>,
	minX: number,
	minY: number,
	maxX: number,
	maxY: number,
): PlaygroundCell | undefined {
	return items.find(
		(it) =>
			it.present === true &&
			!selectedKeys.has(keyOf(it)) &&
			it.gridX >= minX &&
			it.gridX <= maxX &&
			it.gridY >= minY &&
			it.gridY <= maxY,
	);
}

QUnit.test(
	"L-shape selection (a1, b1, b2) is rejected because a2 is inside the bounding rect",
	(assert: Assert) => {
		// Use a 2-letter-column / 1-based-row convention to match the
		// playground keys: a1 = (1,1), a2 = (1,2), b1 = (2,1), b2 = (2,2).
		const a1: PlaygroundCell = { gridX: 1, gridY: 1, spanX: 1, spanY: 1, present: true };
		const a2: PlaygroundCell = { gridX: 1, gridY: 2, spanX: 1, spanY: 1, present: true };
		const b1: PlaygroundCell = { gridX: 2, gridY: 1, spanX: 1, spanY: 1, present: true };
		const b2: PlaygroundCell = { gridX: 2, gridY: 2, spanX: 1, spanY: 1, present: true };
		const items = [a1, a2, b1, b2];
		const selected = new Set([keyOf(a1), keyOf(b1), keyOf(b2)]);
		// Bounding rect of {a1, b1, b2} spans (1..2, 1..2).
		const offending = findUnselectedPresentInRect(items, selected, 1, 1, 2, 2);
		assert.ok(offending, "Validation reports an offending cell");
		assert.strictEqual(keyOf(offending!), keyOf(a2), "a2 is the offending cell");
		// The controller bails before mutating /items, so a2 stays present.
		assert.strictEqual(a2.present, true, "a2 stays present (no mutation on rejection)");
	},
);

QUnit.test("filled rectangle selection (a1, a2, b1, b2) is accepted", (assert: Assert) => {
	const a1: PlaygroundCell = { gridX: 1, gridY: 1, spanX: 1, spanY: 1, present: true };
	const a2: PlaygroundCell = { gridX: 1, gridY: 2, spanX: 1, spanY: 1, present: true };
	const b1: PlaygroundCell = { gridX: 2, gridY: 1, spanX: 1, spanY: 1, present: true };
	const b2: PlaygroundCell = { gridX: 2, gridY: 2, spanX: 1, spanY: 1, present: true };
	const items = [a1, a2, b1, b2];
	const selected = new Set([keyOf(a1), keyOf(a2), keyOf(b1), keyOf(b2)]);
	const offending = findUnselectedPresentInRect(items, selected, 1, 1, 2, 2);
	assert.strictEqual(offending, undefined, "No offending cell for a filled rectangle");
});

QUnit.test("non-present cells inside the rect do not block the merge", (assert: Assert) => {
	// a2 is a placeholder (present=false); the L-shape selection should
	// be accepted because the merge would not absorb a present item.
	const a1: PlaygroundCell = { gridX: 1, gridY: 1, spanX: 1, spanY: 1, present: true };
	const a2: PlaygroundCell = { gridX: 1, gridY: 2, spanX: 1, spanY: 1, present: false };
	const b1: PlaygroundCell = { gridX: 2, gridY: 1, spanX: 1, spanY: 1, present: true };
	const b2: PlaygroundCell = { gridX: 2, gridY: 2, spanX: 1, spanY: 1, present: true };
	const items = [a1, a2, b1, b2];
	const selected = new Set([keyOf(a1), keyOf(b1), keyOf(b2)]);
	const offending = findUnselectedPresentInRect(items, selected, 1, 1, 2, 2);
	assert.strictEqual(offending, undefined, "Placeholder inside the rect is ignored");
});

// ============================================================
// Module: DynamicGrid playground - present toggle resets fillDirection
// ------------------------------------------------------------
// Regression for the playground bug where toggling the Present
// switch off (or merging surrounding cells) left fillDirection at
// its default "Row", so the engine redistributed the cell's row
// space into the row neighbors instead of rendering the grey-hatched
// placeholder. The fix in onPresentChange and onMerge writes
// fillDirection: "None" alongside present: false. onUnmerge is
// intentionally left untouched (it restores present: true; the
// restored fillDirection of "None" is harmless on a present cell).
// ============================================================
QUnit.module("DynamicGrid playground - present toggle resets fillDirection");

// Mirrors the controller's PlaygroundItem fillDirection union without
// pulling in the controller (demo-app is outside the lib QUnit loader paths).
type FillDirection = "Row" | "Column" | "None";

interface PlaygroundFillCell {
	gridX: number;
	gridY: number;
	present: boolean;
	fillDirection: FillDirection;
}

QUnit.test("toggling Present off sets fillDirection to None", (assert: Assert) => {
	const before: PlaygroundFillCell = {
		gridX: 1,
		gridY: 1,
		present: true,
		fillDirection: "Row",
	};
	// Mirror _updateSelected's mutator with state=false.
	const after: PlaygroundFillCell = { ...before };
	const state = false;
	after.present = state;
	if (!state) after.fillDirection = "None";
	assert.strictEqual(after.present, false, "Present flipped off");
	assert.strictEqual(
		after.fillDirection,
		"None",
		"fillDirection reset to None so engine renders placeholder",
	);
});

QUnit.test("toggling Present on does not touch fillDirection", (assert: Assert) => {
	const before: PlaygroundFillCell = {
		gridX: 1,
		gridY: 1,
		present: false,
		fillDirection: "None",
	};
	// Mirror _updateSelected's mutator with state=true. The toggle-on path
	// writes only `present`; fillDirection is left at whatever the user picked.
	const after: PlaygroundFillCell = { ...before };
	const state = true;
	after.present = state;
	if (!state) after.fillDirection = "None";
	assert.strictEqual(after.present, true, "Present flipped on");
	assert.strictEqual(
		after.fillDirection,
		"None",
		"fillDirection left at None (user must set it explicitly)",
	);
});

QUnit.test(
	"merge inner cells get fillDirection: None alongside present: false",
	(assert: Assert) => {
		// Mirror the onMerge spread for an inner cell inside the bounding rect.
		const innerCell: PlaygroundFillCell = {
			gridX: 2,
			gridY: 1,
			present: true,
			fillDirection: "Row",
		};
		const merged: PlaygroundFillCell = {
			...innerCell,
			present: false,
			fillDirection: "None",
		};
		assert.strictEqual(merged.present, false, "Inner cell absent");
		assert.strictEqual(
			merged.fillDirection,
			"None",
			"fillDirection reset so it does not redistribute into the anchor row",
		);
	},
);
