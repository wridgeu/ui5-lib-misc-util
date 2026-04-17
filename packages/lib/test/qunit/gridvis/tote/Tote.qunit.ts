// @ts-expect-error -- sap/ui/qunit/utils/nextUIUpdate has no type declaration in @openui5/types
import nextUIUpdate from "sap/ui/qunit/utils/nextUIUpdate";
import Tote, { type $ToteSettings } from "ui5/misc/util/gridvis/tote/Tote";
import ToteSegment, { type $ToteSegmentSettings } from "ui5/misc/util/gridvis/tote/ToteSegment";

function createSegment(settings?: $ToteSegmentSettings) {
	return new ToteSegment(settings);
}

function createTote(settings?: $ToteSettings): Tote {
	return new Tote(settings);
}

QUnit.module("Tote");

QUnit.test("module loads", (assert: Assert) => {
	assert.ok(Tote);
});

QUnit.test("default property values", (assert: Assert) => {
	const t = new Tote();
	assert.strictEqual(t.getHuident(), "");
	assert.strictEqual(t.getTitle(), "");
	assert.strictEqual(t.getSubtitle(), "");
	assert.strictEqual(t.getColumns(), 2);
	assert.strictEqual(t.getRows(), 2);
	assert.strictEqual(t.getStartCorner(), "TopLeft");
	assert.strictEqual(t.getSelectedKey(), "");
	t.destroy();
});

QUnit.test("segments aggregation default is empty", (assert: Assert) => {
	const t = new Tote();
	assert.deepEqual(t.getSegments(), []);
	t.destroy();
});

QUnit.test("segments aggregation accepts ToteSegment", (assert: Assert) => {
	const t = new Tote();
	t.addAggregation("segments", createSegment({ key: "A", logPos: 11 }));
	assert.strictEqual(t.getSegments().length, 1);
	t.destroy();
});

QUnit.module("Tote - dimension clamp");

QUnit.test("columns > 9 clamps to 9 with warning", (assert: Assert) => {
	const t = new Tote();
	t.setColumns(12);
	assert.strictEqual(t.getColumns(), 9, "clamped to 9");
	t.destroy();
});

QUnit.test("rows > 9 clamps to 9 with warning", (assert: Assert) => {
	const t = new Tote();
	t.setRows(15);
	assert.strictEqual(t.getRows(), 9, "clamped to 9");
	t.destroy();
});

QUnit.test("columns < 1 clamps to 1", (assert: Assert) => {
	const t = new Tote();
	t.setColumns(0);
	assert.strictEqual(t.getColumns(), 1);
	t.destroy();
});

QUnit.test("columns = 9 is accepted verbatim", (assert: Assert) => {
	const t = new Tote();
	t.setColumns(9);
	assert.strictEqual(t.getColumns(), 9);
	t.destroy();
});

QUnit.module("Tote - lifecycle");

QUnit.test("ItemNavigation delegate is attached after init", (assert: Assert) => {
	const t = new Tote();
	assert.ok(t.getItemNavigation(), "delegate present");
	t.destroy();
});

QUnit.test("delegate cleaned up on exit", (assert: Assert) => {
	const t = new Tote();
	t.destroy();
	assert.strictEqual(t.getItemNavigation(), undefined);
});

async function placeAndRender(t: Tote): Promise<HTMLElement> {
	t.placeAt("qunit-fixture");
	await nextUIUpdate();
	return t.getDomRef() as HTMLElement;
}

QUnit.module("Tote - outer shell rendering");

QUnit.test("renders shell with role=region", async (assert: Assert) => {
	const t = new Tote();
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.getAttribute("role"), "region");
	assert.ok(dom.classList.contains("ui5MiscUtilTote"));
	t.destroy();
});

QUnit.test("header omitted when huident / title / subtitle all empty", async (assert: Assert) => {
	const t = new Tote();
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.querySelector(".ui5MiscUtilTote__header"), null);
	t.destroy();
});

QUnit.test("header renders when only huident is set", async (assert: Assert) => {
	const t = createTote({ huident: "HU-001" });
	const dom = await placeAndRender(t);
	const header = dom.querySelector(".ui5MiscUtilTote__header");
	assert.ok(header);
	assert.strictEqual(header?.querySelector(".ui5MiscUtilTote__title")?.textContent, "HU-001");
	t.destroy();
});

QUnit.test("title overrides huident in header", async (assert: Assert) => {
	const t = createTote({ huident: "HU-001", title: "My Tote" });
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.querySelector(".ui5MiscUtilTote__title")?.textContent, "My Tote");
	t.destroy();
});

QUnit.test("subtitle renders only when set", async (assert: Assert) => {
	const t = createTote({ huident: "X", subtitle: "Mixed batch" });
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.querySelector(".ui5MiscUtilTote__subtitle")?.textContent, "Mixed batch");
	t.destroy();
});

QUnit.test("aria-label resolves to title when set", async (assert: Assert) => {
	const t = createTote({ huident: "X", title: "Tote Y" });
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.getAttribute("aria-label"), "Tote Y");
	t.destroy();
});

QUnit.test("aria-label falls back to huident", async (assert: Assert) => {
	const t = createTote({ huident: "HU-Z" });
	const dom = await placeAndRender(t);
	assert.strictEqual(dom.getAttribute("aria-label"), "HU-Z");
	t.destroy();
});

QUnit.test("aria-label absent when neither title nor huident is set", async (assert: Assert) => {
	const t = new Tote();
	const dom = await placeAndRender(t);
	assert.notOk(dom.hasAttribute("aria-label"));
	t.destroy();
});

QUnit.test("grid has role=grid with correct colcount and rowcount", async (assert: Assert) => {
	const t = createTote({ columns: 3, rows: 4 });
	const dom = await placeAndRender(t);
	const grid = dom.querySelector(".ui5MiscUtilTote__grid") as HTMLElement;
	assert.strictEqual(grid.getAttribute("role"), "grid");
	assert.strictEqual(grid.getAttribute("aria-colcount"), "3");
	assert.strictEqual(grid.getAttribute("aria-rowcount"), "4");
	assert.ok(grid.style.gridTemplateColumns.includes("repeat(3"));
	assert.ok(grid.style.gridTemplateRows.includes("repeat(4"));
	t.destroy();
});

QUnit.module("Tote - segment placement");

QUnit.test("single segment renders with correct grid-column/grid-row", async (assert: Assert) => {
	const t = createTote({
		columns: 2,
		rows: 2,
		segments: [createSegment({ key: "A", logPos: 12, title: "A" })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
	assert.ok(cell);
	assert.strictEqual(cell.style.gridColumn, "2 / span 1");
	assert.strictEqual(cell.style.gridRow, "1 / span 1");
	t.destroy();
});

QUnit.test("span > 1 renders correct grid-column-span", async (assert: Assert) => {
	const t = createTote({
		columns: 2,
		rows: 2,
		segments: [
			createSegment({ key: "A", logPos: 11, columnSpan: 2 }),
			createSegment({ key: "B", logPos: 21 }),
			createSegment({ key: "C", logPos: 22 }),
		],
	});
	const dom = await placeAndRender(t);
	const a = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
	assert.strictEqual(a.style.gridColumn, "1 / span 2");
	t.destroy();
});

QUnit.test("empty cells render as placeholders", async (assert: Assert) => {
	const t = createTote({
		columns: 2,
		rows: 2,
		segments: [createSegment({ key: "A", logPos: 11 })],
	});
	const dom = await placeAndRender(t);
	const empties = dom.querySelectorAll(".ui5MiscUtilToteSegment--empty");
	assert.strictEqual(empties.length, 3, "3 empty cells for a 2x2 with 1 segment");
	t.destroy();
});

QUnit.test("full cover leaves no empty cells", async (assert: Assert) => {
	const t = createTote({
		columns: 2,
		rows: 2,
		segments: [createSegment({ key: "A", logPos: 11, columnSpan: 2, rowSpan: 2 })],
	});
	const dom = await placeAndRender(t);
	const empties = dom.querySelectorAll(".ui5MiscUtilToteSegment--empty");
	assert.strictEqual(empties.length, 0);
	t.destroy();
});

QUnit.test("default title/subtitle render when content is empty", async (assert: Assert) => {
	const t = createTote({
		segments: [createSegment({ key: "A", logPos: 11, title: "Hi", subtitle: "Sub" })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
	assert.strictEqual(cell.querySelector(".ui5MiscUtilToteSegment__title")?.textContent, "Hi");
	assert.strictEqual(cell.querySelector(".ui5MiscUtilToteSegment__subtitle")?.textContent, "Sub");
	t.destroy();
});

QUnit.test("state class is applied", async (assert: Assert) => {
	const t = createTote({
		segments: [createSegment({ key: "A", logPos: 11, state: "warning" })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
	assert.ok(cell.classList.contains("ui5MiscUtilToteSegment--warning"));
	t.destroy();
});

QUnit.test("invalid logPos skips placement", async (assert: Assert) => {
	const t = createTote({
		segments: [
			createSegment({ key: "bad", logPos: 0 }),
			createSegment({ key: "ok", logPos: 11 }),
		],
	});
	const dom = await placeAndRender(t);
	assert.notOk(dom.querySelector('[data-tote-key="bad"]'), "bad segment not rendered");
	assert.ok(dom.querySelector('[data-tote-key="ok"]'), "good segment rendered");
	t.destroy();
});

QUnit.test("overflowing span is clamped", async (assert: Assert) => {
	const t = createTote({
		columns: 2,
		rows: 2,
		segments: [createSegment({ key: "A", logPos: 12, columnSpan: 3 })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
	assert.strictEqual(cell.style.gridColumn, "2 / span 1", "clamped from 3 to 1");
	t.destroy();
});

QUnit.test("startCorner TopRight mirrors placement", async (assert: Assert) => {
	const t = createTote({
		columns: 2,
		rows: 2,
		startCorner: "TopRight",
		segments: [createSegment({ key: "A", logPos: 11 })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
	assert.strictEqual(cell.style.gridColumn, "2 / span 1", "logPos 11 maps to visual col 2");
	assert.strictEqual(cell.style.gridRow, "1 / span 1");
	t.destroy();
});

QUnit.test("aria attributes on segment cell", async (assert: Assert) => {
	const t = createTote({
		columns: 3,
		rows: 2,
		segments: [createSegment({ key: "A", logPos: 12, columnSpan: 2 })],
	});
	const dom = await placeAndRender(t);
	const cell = dom.querySelector('[data-tote-key="A"]') as HTMLElement;
	assert.strictEqual(cell.getAttribute("role"), "gridcell");
	assert.strictEqual(cell.getAttribute("aria-colindex"), "2");
	assert.strictEqual(cell.getAttribute("aria-rowindex"), "1");
	assert.strictEqual(cell.getAttribute("aria-colspan"), "2");
	assert.notOk(cell.hasAttribute("aria-rowspan"), "rowspan omitted when 1");
	t.destroy();
});
