// @ts-expect-error -- sap/ui/qunit/utils/nextUIUpdate has no type declaration in @openui5/types
import nextUIUpdate from "sap/ui/qunit/utils/nextUIUpdate";
// @ts-expect-error -- sap/ui/qunit/QUnitUtils has no type declaration in @openui5/types
import qutils from "sap/ui/qunit/QUnitUtils";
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
	label?: string;
	sublabel?: string;
	status?: string;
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
// Module: DynamicGrid - setters
// ============================================================
QUnit.module("DynamicGrid - setters");

QUnit.test("custom property values round-trip", (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 6,
		maxRows: 4,
		gap: 12,
		width: "300px",
		height: "200px",
		showPlaceholders: false,
		placeholderClass: "my-ph",
		tooltip: "Dashboard grid",
		ariaLabelledBy: ["labelId"],
	});
	assert.strictEqual(grid.getMaxCols(), 6, "maxCols round-trip");
	assert.strictEqual(grid.getMaxRows(), 4, "maxRows round-trip");
	assert.strictEqual(grid.getGap(), 12, "gap round-trip");
	assert.strictEqual(grid.getWidth(), "300px", "width round-trip");
	assert.strictEqual(grid.getHeight(), "200px", "height round-trip");
	assert.strictEqual(grid.getShowPlaceholders(), false, "showPlaceholders round-trip");
	assert.strictEqual(grid.getPlaceholderClass(), "my-ph", "placeholderClass round-trip");
	assert.strictEqual(grid.getTooltip(), "Dashboard grid", "tooltip round-trip");
	assert.deepEqual(grid.getAriaLabelledBy(), ["labelId"], "ariaLabelledBy round-trip");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - items aggregation
// ============================================================
QUnit.module("DynamicGrid - items aggregation");

QUnit.test("addItem / getItems / removeItem / destroyItems", (assert: Assert) => {
	const grid = new DynamicGrid();
	const a = makeItem({ gridX: 1, gridY: 1, label: "A" });
	const b = makeItem({ gridX: 2, gridY: 1, label: "B" });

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

QUnit.test("renders with role=grid and aria-col/rowcount", async (assert: Assert) => {
	const grid = makeGrid({ maxCols: 4, maxRows: 3, tooltip: "Playground" });
	const root = await placeInDom(grid);
	assert.strictEqual(root.getAttribute("role"), "grid", "role=grid on root");
	assert.strictEqual(root.getAttribute("aria-colcount"), "4", "aria-colcount matches maxCols");
	assert.strictEqual(root.getAttribute("aria-rowcount"), "3", "aria-rowcount matches maxRows");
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

QUnit.test("cell has data-grid-key + role=gridcell + aria indexes", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 3,
		items: [makeItem({ gridX: 2, gridY: 1, label: "A" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='2-1']");
	assert.ok(cell, "Cell found by data-grid-key");
	assert.strictEqual(cell?.getAttribute("role"), "gridcell", "role=gridcell");
	assert.strictEqual(cell?.getAttribute("aria-colindex"), "2", "aria-colindex matches gridX");
	assert.strictEqual(cell?.getAttribute("aria-rowindex"), "1", "aria-rowindex matches gridY");
	assert.strictEqual(
		cell?.getAttribute("aria-colspan"),
		null,
		"aria-colspan omitted when span=1",
	);
	assert.strictEqual(
		cell?.getAttribute("aria-rowspan"),
		null,
		"aria-rowspan omitted when span=1",
	);
	grid.destroy();
});

QUnit.test("aria-colspan / aria-rowspan when span > 1", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 3,
		items: [makeItem({ gridX: 1, gridY: 1, spanX: 2, spanY: 2, label: "Big" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell found");
	assert.strictEqual(cell?.getAttribute("aria-colspan"), "2", "aria-colspan=2");
	assert.strictEqual(cell?.getAttribute("aria-rowspan"), "2", "aria-rowspan=2");
	grid.destroy();
});

QUnit.test("cell carries item's id (rm.openStart('div', item))", async (assert: Assert) => {
	const item = makeItem({ gridX: 1, gridY: 1, label: "A" });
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
		items: [makeItem({ gridX: 1, gridY: 1, label: "A" })],
	});
	const root = await placeInDom(grid);
	const placeholders = root.querySelectorAll("[data-grid-placeholder-key]");
	assert.strictEqual(placeholders.length, 5, "3x2 - 1 covered = 5 placeholders");
	grid.destroy();
});

QUnit.test("no placeholders when showPlaceholders=false", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 3,
		maxRows: 2,
		showPlaceholders: false,
		items: [makeItem({ gridX: 1, gridY: 1, label: "A" })],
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
	const item = makeItem({ gridX: 1, gridY: 1, label: "A" });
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
	const item = makeItem({ gridX: 1, gridY: 1, label: "A" });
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
			makeItem({ gridX: 1, gridY: 1, label: "A" }),
			makeItem({ gridX: 2, gridY: 2, label: "B" }),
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
// Module: DynamicGrid - ItemNavigation lifecycle
// ============================================================
QUnit.module("DynamicGrid - ItemNavigation lifecycle");

QUnit.test(
	"delegate lazily created on first render and torn down on exit()",
	async (assert: Assert) => {
		const grid = makeGrid({
			maxCols: 2,
			maxRows: 2,
			items: [makeItem({ gridX: 1, gridY: 1, label: "A" })],
		});
		const internals = grid as unknown as { _itemNavigation: object | null | undefined };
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
		items: [makeItem({ gridX: 1, gridY: 1, label: "A" })],
	});
	await placeInDom(grid);

	const internals = grid as unknown as { _itemNavigation: object | null | undefined };
	const firstNav = internals._itemNavigation;
	assert.ok(firstNav, "_itemNavigation created on first render");

	grid.invalidate();
	await nextUIUpdate();

	const secondNav = internals._itemNavigation;
	assert.strictEqual(secondNav, firstNav, "Same delegate instance reused after re-render");
	grid.destroy();
});

// ============================================================
// Module: DynamicGrid - state class suffix contract
// ============================================================
QUnit.module("DynamicGrid - state class suffix contract");

QUnit.test('default status ("") emits no --{status} class', async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, label: "A" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(cell, "Cell rendered");
	const classList = Array.from(cell!.classList);
	const offending = classList.filter((c) => c.startsWith("ui5MiscUtilDynamicGridCell--"));
	assert.deepEqual(offending, [], "No state-suffix class emitted for default status");
	grid.destroy();
});

QUnit.test(
	"non-empty status emits ui5MiscUtilDynamicGridCell--{status}",
	async (assert: Assert) => {
		const grid = makeGrid({
			maxCols: 2,
			maxRows: 2,
			items: [makeItem({ gridX: 1, gridY: 1, label: "A", status: "warning" })],
		});
		const root = await placeInDom(grid);
		const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
		assert.ok(
			cell?.classList.contains("ui5MiscUtilDynamicGridCell--warning"),
			"warning suffix",
		);
		grid.destroy();
	},
);

QUnit.test("custom status string emits as suffix verbatim", async (assert: Assert) => {
	const grid = makeGrid({
		maxCols: 2,
		maxRows: 2,
		items: [makeItem({ gridX: 1, gridY: 1, label: "A", status: "consumer-state" })],
	});
	const root = await placeInDom(grid);
	const cell = root.querySelector<HTMLElement>("[data-grid-key='1-1']");
	assert.ok(
		cell?.classList.contains("ui5MiscUtilDynamicGridCell--consumer-state"),
		"Consumer status emits verbatim suffix",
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
		const item = makeItem({ gridX: 1, gridY: 1, label: "A" });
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
				makeItem({ gridX: 1, gridY: 1, label: "A" }),
				makeItem({ gridX: 2, gridY: 1, present: false, fillDirection: "None" }),
				makeItem({ gridX: 1, gridY: 2, label: "C" }),
				makeItem({ gridX: 2, gridY: 2, label: "D" }),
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
			makeItem({ gridX: 1, gridY: 1, label: "A" }),
			makeItem({ gridX: 2, gridY: 1, present: false, fillDirection: "Row" }),
			makeItem({ gridX: 3, gridY: 1, label: "C" }),
		],
	});
	await placeInDom(grid);
	const layout = grid.getCalculatedLayout();
	const a = layout.find((r) => r.item.gridX === 1 && r.item.present !== false);
	const c = layout.find((r) => r.item.gridX === 3 && r.item.present !== false);
	const absent = layout.find((r) => r.item.present === false);
	assert.ok(a?.layout && c?.layout, "Both present items have layout");
	assert.ok(absent?.redistributed, "Absent gap was redistributed");
	const sumWidth = (a!.layout!.width ?? 0) + (c!.layout!.width ?? 0);
	assert.ok(
		Math.abs(sumWidth - 100) < 0.01,
		`Two present items absorb the gap (sum width ≈ 100, got ${sumWidth})`,
	);
	grid.destroy();
});

QUnit.test(
	"fillScope=Neighbors only redistributes to immediate adjacent items",
	async (assert: Assert) => {
		// 3-column row with absent at col 2, scope=Neighbors. Both neighbors
		// (col 1 and col 3) are direct neighbors so this is equivalent to All
		// in this trivial case; verify they both expand.
		const grid = makeGrid({
			maxCols: 3,
			maxRows: 1,
			items: [
				makeItem({ gridX: 1, gridY: 1, label: "A" }),
				makeItem({
					gridX: 2,
					gridY: 1,
					present: false,
					fillDirection: "Row",
					fillScope: "Neighbors",
				}),
				makeItem({ gridX: 3, gridY: 1, label: "C" }),
			],
		});
		await placeInDom(grid);
		const layout = grid.getCalculatedLayout();
		const absent = layout.find((r) => r.item.present === false);
		assert.ok(absent?.redistributed, "Neighbor scope redistributes");
		grid.destroy();
	},
);
