import * as TablarGridHelper from "ui5/misc/util/gridvis/tablar/TablarGridHelper";

// ============================================================
// Module: TablarGridHelper - calculatePosition
// ============================================================
QUnit.module("TablarGridHelper - calculatePosition");

QUnit.test("maps center of cell correctly at rotation 0", function (assert: Assert) {
	// 4x3 grid, 400px wide, 300px tall -> each cell 100x100
	const result = TablarGridHelper.calculatePosition(0, 400, 300, 150, 50, 3, 4);
	assert.strictEqual(result.column, 2, "Column 2");
	assert.strictEqual(result.row, 1, "Row 1");
});

QUnit.test("maps top-left corner to cell (1,1)", function (assert: Assert) {
	const result = TablarGridHelper.calculatePosition(0, 400, 300, 5, 5, 3, 4);
	assert.strictEqual(result.column, 1, "Column 1");
	assert.strictEqual(result.row, 1, "Row 1");
});

QUnit.test("maps bottom-right corner to last cell", function (assert: Assert) {
	const result = TablarGridHelper.calculatePosition(0, 400, 300, 395, 295, 3, 4);
	assert.strictEqual(result.column, 4, "Column 4");
	assert.strictEqual(result.row, 3, "Row 3");
});

QUnit.test("clamps out-of-bounds coordinates", function (assert: Assert) {
	const result = TablarGridHelper.calculatePosition(0, 400, 300, 500, 400, 3, 4);
	assert.strictEqual(result.column, 4, "Clamped to max column");
	assert.strictEqual(result.row, 3, "Clamped to max row");
});

QUnit.test("rotation 90 swaps axes", function (assert: Assert) {
	// At rotation 90, physical grid is 3 cols x 4 rows (rows become cols)
	// Physical cell (1,1) at rotation 90 maps to logical (1, 3)
	const result = TablarGridHelper.calculatePosition(90, 300, 400, 50, 50, 3, 4);
	assert.strictEqual(result.column, 1, "Column");
	assert.strictEqual(result.row, 3, "Row");
});

QUnit.test("rotation 180 mirrors both axes", function (assert: Assert) {
	const result = TablarGridHelper.calculatePosition(180, 400, 300, 5, 5, 3, 4);
	assert.strictEqual(result.column, 4, "Mirrored column");
	assert.strictEqual(result.row, 3, "Mirrored row");
});

QUnit.test("rotation 270 swaps and mirrors", function (assert: Assert) {
	const result = TablarGridHelper.calculatePosition(270, 300, 400, 50, 50, 3, 4);
	assert.strictEqual(result.column, 4, "Column");
	assert.strictEqual(result.row, 1, "Row");
});

// ============================================================
// Module: TablarGridHelper - checkCollision
// ============================================================
QUnit.module("TablarGridHelper - checkCollision");

QUnit.test("fits when position is empty", function (assert: Assert) {
	const result = TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, []);
	assert.ok(result.fits, "Fits in empty grid");
	assert.strictEqual(result.occupyingItems.length, 0, "No occupying items");
});

QUnit.test("detects collision with existing item", function (assert: Assert) {
	const items = [{ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }];
	const result = TablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
	assert.notOk(result.fits, "Does not fit");
	assert.strictEqual(result.occupyingItems.length, 1, "One occupying item");
	assert.strictEqual(result.occupyingItems[0].key, "a", "Correct item");
});

QUnit.test("no collision with adjacent item", function (assert: Assert) {
	const items = [{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }];
	const result = TablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
	assert.ok(result.fits, "Adjacent cells don't collide");
});

QUnit.test("rejects out-of-bounds placement", function (assert: Assert) {
	const result = TablarGridHelper.checkCollision(4, 1, 2, 1, 4, 3, []);
	assert.notOk(result.fits, "Spanning past grid boundary");
});

QUnit.test("excludes item by key", function (assert: Assert) {
	const items = [{ key: "self", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }];
	const result = TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items, "self");
	assert.ok(result.fits, "Excluded self");
});

QUnit.test("detects multi-span collision", function (assert: Assert) {
	const items = [{ key: "big", column: 2, row: 1, columnSpan: 2, rowSpan: 2 }];
	const result = TablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items);
	assert.notOk(result.fits, "Overlaps with spanning item");
});

// ============================================================
// Module: TablarGridHelper - rotateCoordinates
// ============================================================
QUnit.module("TablarGridHelper - rotateCoordinates");

QUnit.test("rotation 0 returns unchanged", function (assert: Assert) {
	const result = TablarGridHelper.rotateCoordinates(2, 1, 1, 1, 4, 3, 0);
	assert.strictEqual(result.column, 2);
	assert.strictEqual(result.row, 1);
	assert.strictEqual(result.columnSpan, 1);
	assert.strictEqual(result.rowSpan, 1);
});

QUnit.test("rotation 90 swaps and remaps", function (assert: Assert) {
	// Item at (1,1) with span (2,1) on a 4x3 grid
	// At 90 degrees: column = maxRows - row - rowSpan + 2 = 3-1-1+2 = 3
	// row = column = 1, colSpan = rowSpan = 1, rowSpan = colSpan = 2
	const result = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 90);
	assert.strictEqual(result.column, 3, "Rotated column");
	assert.strictEqual(result.row, 1, "Rotated row");
	assert.strictEqual(result.columnSpan, 1, "Spans swapped");
	assert.strictEqual(result.rowSpan, 2, "Spans swapped");
});

QUnit.test("rotation 180 mirrors both", function (assert: Assert) {
	const result = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 180);
	assert.strictEqual(result.column, 4, "Mirrored column");
	assert.strictEqual(result.row, 3, "Mirrored row");
});

// ============================================================
// Module: TablarGridHelper - calculateDragOffset
// ============================================================
QUnit.module("TablarGridHelper - calculateDragOffset");

QUnit.test("calculates offset correctly", function (assert: Assert) {
	const result = TablarGridHelper.calculateDragOffset(2, 1, 3, 2);
	assert.strictEqual(result.offsetColumn, -1, "Column offset");
	assert.strictEqual(result.offsetRow, -1, "Row offset");
});

QUnit.test("zero offset when grabbing at item origin", function (assert: Assert) {
	const result = TablarGridHelper.calculateDragOffset(2, 3, 2, 3);
	assert.strictEqual(result.offsetColumn, 0, "No column offset");
	assert.strictEqual(result.offsetRow, 0, "No row offset");
});

// =====================================================================
// Comprehensive additional tests
// =====================================================================

// ============================================================
// Module: TablarGridHelper - calculatePosition (all rotations)
// ============================================================
QUnit.module("TablarGridHelper - calculatePosition (all rotations)");

// 4 columns x 3 rows grid, 400px wide, 300px tall -> each cell 100x100

QUnit.test("rotation 0: each cell center maps correctly", function (assert: Assert) {
	// Cell (1,1) center at (50, 50)
	let r = TablarGridHelper.calculatePosition(0, 400, 300, 50, 50, 3, 4);
	assert.strictEqual(r.column, 1, "R0: (50,50) -> col 1");
	assert.strictEqual(r.row, 1, "R0: (50,50) -> row 1");

	// Cell (3,2) center at (250, 150)
	r = TablarGridHelper.calculatePosition(0, 400, 300, 250, 150, 3, 4);
	assert.strictEqual(r.column, 3, "R0: (250,150) -> col 3");
	assert.strictEqual(r.row, 2, "R0: (250,150) -> row 2");

	// Cell (4,3) center at (350, 250)
	r = TablarGridHelper.calculatePosition(0, 400, 300, 350, 250, 3, 4);
	assert.strictEqual(r.column, 4, "R0: (350,250) -> col 4");
	assert.strictEqual(r.row, 3, "R0: (350,250) -> row 3");
});

QUnit.test("rotation 90: physical grid is 3 cols x 4 rows", function (assert: Assert) {
	// Container: 300px wide, 400px tall (3 physical cols, 4 physical rows)
	// Physical (1,1) -> logical (1, maxRows - 1 + 1) = (1, 3)
	let r = TablarGridHelper.calculatePosition(90, 300, 400, 50, 50, 3, 4);
	assert.strictEqual(r.column, 1, "R90: (50,50) -> col 1");
	assert.strictEqual(r.row, 3, "R90: (50,50) -> row 3");

	// Physical (3,4) -> logical (4, maxRows - 3 + 1) = (4, 1)
	r = TablarGridHelper.calculatePosition(90, 300, 400, 250, 350, 3, 4);
	assert.strictEqual(r.column, 4, "R90: (250,350) -> col 4");
	assert.strictEqual(r.row, 1, "R90: (250,350) -> row 1");
});

QUnit.test(
	"rotation 180: physical grid is 4 cols x 3 rows (unchanged dimensions)",
	function (assert: Assert) {
		// Physical (1,1) -> logical (maxCols - 1 + 1, maxRows - 1 + 1) = (4, 3)
		let r = TablarGridHelper.calculatePosition(180, 400, 300, 50, 50, 3, 4);
		assert.strictEqual(r.column, 4, "R180: (50,50) -> col 4");
		assert.strictEqual(r.row, 3, "R180: (50,50) -> row 3");

		// Physical (4,3) -> logical (4 - 4 + 1, 3 - 3 + 1) = (1, 1)
		r = TablarGridHelper.calculatePosition(180, 400, 300, 350, 250, 3, 4);
		assert.strictEqual(r.column, 1, "R180: (350,250) -> col 1");
		assert.strictEqual(r.row, 1, "R180: (350,250) -> row 1");
	},
);

QUnit.test("rotation 270: physical grid is 3 cols x 4 rows", function (assert: Assert) {
	// Physical (1,1) -> logical (maxCols - 1 + 1, 1) = (4, 1)
	let r = TablarGridHelper.calculatePosition(270, 300, 400, 50, 50, 3, 4);
	assert.strictEqual(r.column, 4, "R270: (50,50) -> col 4");
	assert.strictEqual(r.row, 1, "R270: (50,50) -> row 1");

	// Physical (3,4) -> logical (maxCols - 3 + 1, 4) = (2, 4) -- but maxRow is 3
	// Actually: col = maxCols - physRow + 1 = 4 - 4 + 1 = 1, row = physCol = 3
	r = TablarGridHelper.calculatePosition(270, 300, 400, 250, 350, 3, 4);
	assert.strictEqual(r.column, 1, "R270: (250,350) -> col 1");
	assert.strictEqual(r.row, 3, "R270: (250,350) -> row 3");
});

QUnit.test("click on exact cell boundary at (0,0)", function (assert: Assert) {
	const r = TablarGridHelper.calculatePosition(0, 400, 300, 0, 0, 3, 4);
	assert.strictEqual(r.column, 1, "(0,0) -> col 1");
	assert.strictEqual(r.row, 1, "(0,0) -> row 1");
});

QUnit.test("click at max edge (width-1, height-1)", function (assert: Assert) {
	const r = TablarGridHelper.calculatePosition(0, 400, 300, 399, 299, 3, 4);
	assert.strictEqual(r.column, 4, "(399,299) -> col 4");
	assert.strictEqual(r.row, 3, "(399,299) -> row 3");
});

QUnit.test("click on exact cell boundary between cells", function (assert: Assert) {
	// At x=100 (boundary between col 1 and col 2), floor(100/100)+1 = 2
	const r = TablarGridHelper.calculatePosition(0, 400, 300, 100, 0, 3, 4);
	assert.strictEqual(r.column, 2, "Boundary x=100 -> col 2");
	assert.strictEqual(r.row, 1, "Boundary y=0 -> row 1");
});

QUnit.test("negative coordinates are clamped to 1", function (assert: Assert) {
	const r = TablarGridHelper.calculatePosition(0, 400, 300, -50, -50, 3, 4);
	assert.strictEqual(r.column, 1, "Negative x clamped to col 1");
	assert.strictEqual(r.row, 1, "Negative y clamped to row 1");
});

QUnit.test("non-square grid: more columns than rows (6x2)", function (assert: Assert) {
	// 6 cols x 2 rows, 600px x 200px -> each cell 100x100
	let r = TablarGridHelper.calculatePosition(0, 600, 200, 550, 50, 2, 6);
	assert.strictEqual(r.column, 6, "Far right column");
	assert.strictEqual(r.row, 1, "First row");

	r = TablarGridHelper.calculatePosition(0, 600, 200, 50, 150, 2, 6);
	assert.strictEqual(r.column, 1, "First column");
	assert.strictEqual(r.row, 2, "Second row");
});

QUnit.test("non-square grid: more rows than columns (2x6)", function (assert: Assert) {
	// 2 cols x 6 rows, 200px x 600px -> each cell 100x100
	let r = TablarGridHelper.calculatePosition(0, 200, 600, 50, 550, 6, 2);
	assert.strictEqual(r.column, 1, "First column");
	assert.strictEqual(r.row, 6, "Last row");

	r = TablarGridHelper.calculatePosition(0, 200, 600, 150, 50, 6, 2);
	assert.strictEqual(r.column, 2, "Second column");
	assert.strictEqual(r.row, 1, "First row");
});

// ============================================================
// Module: TablarGridHelper - rotateCoordinates (comprehensive)
// ============================================================
QUnit.module("TablarGridHelper - rotateCoordinates (comprehensive)");

// All tests use a 4 columns x 3 rows grid

QUnit.test("rotation 0: single-cell at each corner", function (assert: Assert) {
	let r = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "TL corner");

	r = TablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 4, row: 1, columnSpan: 1, rowSpan: 1 }, "TR corner");

	r = TablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 1, row: 3, columnSpan: 1, rowSpan: 1 }, "BL corner");

	r = TablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 4, row: 3, columnSpan: 1, rowSpan: 1 }, "BR corner");
});

QUnit.test("rotation 90: single-cell at each corner", function (assert: Assert) {
	// (1,1) -> col = 3-1-1+2=3, row=1
	let r = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 3, row: 1, columnSpan: 1, rowSpan: 1 }, "TL -> rotated");

	// (4,1) -> col = 3-1-1+2=3, row=4
	r = TablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 3, row: 4, columnSpan: 1, rowSpan: 1 }, "TR -> rotated");

	// (1,3) -> col = 3-3-1+2=1, row=1
	r = TablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "BL -> rotated");

	// (4,3) -> col = 3-3-1+2=1, row=4
	r = TablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 1, row: 4, columnSpan: 1, rowSpan: 1 }, "BR -> rotated");
});

QUnit.test("rotation 180: single-cell at each corner", function (assert: Assert) {
	// (1,1) -> col = 4-1-1+2=4, row = 3-1-1+2=3
	let r = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 4, row: 3, columnSpan: 1, rowSpan: 1 }, "TL -> BR");

	// (4,1) -> col=4-4-1+2=1, row=3
	r = TablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 1, row: 3, columnSpan: 1, rowSpan: 1 }, "TR -> BL");

	// (1,3) -> col=4, row=1
	r = TablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 4, row: 1, columnSpan: 1, rowSpan: 1 }, "BL -> TR");

	// (4,3) -> col=1, row=1
	r = TablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "BR -> TL");
});

QUnit.test("rotation 270: single-cell at each corner", function (assert: Assert) {
	// (1,1) -> col=row=1, row = maxCols - col - colSpan + 2 = 4-1-1+2=4
	let r = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 1, row: 4, columnSpan: 1, rowSpan: 1 }, "TL -> rotated");

	// (4,1) -> col=1, row=4-4-1+2=1
	r = TablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "TR -> rotated");

	// (1,3) -> col=3, row=4
	r = TablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 3, row: 4, columnSpan: 1, rowSpan: 1 }, "BL -> rotated");

	// (4,3) -> col=3, row=1
	r = TablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 3, row: 1, columnSpan: 1, rowSpan: 1 }, "BR -> rotated");
});

QUnit.test("rotation 90: multi-span item 2x1 at (1,1)", function (assert: Assert) {
	// colSpan=2, rowSpan=1 -> rotated: colSpan=1, rowSpan=2
	// col = 3-1-1+2=3, row=1
	const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 90);
	assert.strictEqual(r.column, 3, "Rotated column");
	assert.strictEqual(r.row, 1, "Rotated row");
	assert.strictEqual(r.columnSpan, 1, "Span swapped to 1");
	assert.strictEqual(r.rowSpan, 2, "Span swapped to 2");
});

QUnit.test("rotation 90: multi-span item 1x2 at (2,1)", function (assert: Assert) {
	// colSpan=1, rowSpan=2 -> rotated: colSpan=2, rowSpan=1
	// col = 3-1-2+2=2, row=2
	const r = TablarGridHelper.rotateCoordinates(2, 1, 1, 2, 4, 3, 90);
	assert.strictEqual(r.column, 2, "Rotated column");
	assert.strictEqual(r.row, 2, "Rotated row");
	assert.strictEqual(r.columnSpan, 2, "Span swapped");
	assert.strictEqual(r.rowSpan, 1, "Span swapped");
});

QUnit.test("rotation 90: multi-span item 2x2 at (1,1)", function (assert: Assert) {
	// colSpan=2, rowSpan=2 -> rotated: colSpan=2, rowSpan=2
	// col = 3-1-2+2=2, row=1
	const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 2, 4, 3, 90);
	assert.strictEqual(r.column, 2, "Rotated column");
	assert.strictEqual(r.row, 1, "Rotated row");
	assert.strictEqual(r.columnSpan, 2, "Symmetric span unchanged");
	assert.strictEqual(r.rowSpan, 2, "Symmetric span unchanged");
});

QUnit.test("rotation 90: multi-span item 3x1 at (1,2)", function (assert: Assert) {
	// colSpan=3, rowSpan=1 -> rotated: colSpan=1, rowSpan=3
	// col = 3-2-1+2=2, row=1
	const r = TablarGridHelper.rotateCoordinates(1, 2, 3, 1, 4, 3, 90);
	assert.strictEqual(r.column, 2, "Rotated column");
	assert.strictEqual(r.row, 1, "Rotated row");
	assert.strictEqual(r.columnSpan, 1, "Span swapped");
	assert.strictEqual(r.rowSpan, 3, "Span swapped");
});

QUnit.test("rotation 180: multi-span item 2x1 at (1,1)", function (assert: Assert) {
	// col = 4-1-2+2=3, row = 3-1-1+2=3
	const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 180);
	assert.strictEqual(r.column, 3, "Mirrored column");
	assert.strictEqual(r.row, 3, "Mirrored row");
	assert.strictEqual(r.columnSpan, 2, "Spans preserved");
	assert.strictEqual(r.rowSpan, 1, "Spans preserved");
});

QUnit.test("rotation 270: multi-span item 2x1 at (1,1)", function (assert: Assert) {
	// colSpan=2, rowSpan=1 -> rotated: colSpan=1, rowSpan=2
	// col = row = 1, row = maxCols - col - colSpan + 2 = 4-1-2+2=3
	const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 270);
	assert.strictEqual(r.column, 1, "Rotated column");
	assert.strictEqual(r.row, 3, "Rotated row");
	assert.strictEqual(r.columnSpan, 1, "Span swapped");
	assert.strictEqual(r.rowSpan, 2, "Span swapped");
});

QUnit.test("round-trip: rotate 90 then 270 returns original", function (assert: Assert) {
	const original = { column: 2, row: 1, columnSpan: 2, rowSpan: 1 };
	const maxCols = 4;
	const maxRows = 3;

	// Rotate 90
	const rotated = TablarGridHelper.rotateCoordinates(
		original.column,
		original.row,
		original.columnSpan,
		original.rowSpan,
		maxCols,
		maxRows,
		90,
	);

	// The 90-rotation output is in a physical grid of maxRows x maxCols
	// Rotating 270 on that physical grid should return the original
	const restored = TablarGridHelper.rotateCoordinates(
		rotated.column,
		rotated.row,
		rotated.columnSpan,
		rotated.rowSpan,
		maxRows,
		maxCols,
		270,
	);
	assert.strictEqual(restored.column, original.column, "Column restored");
	assert.strictEqual(restored.row, original.row, "Row restored");
	assert.strictEqual(restored.columnSpan, original.columnSpan, "ColSpan restored");
	assert.strictEqual(restored.rowSpan, original.rowSpan, "RowSpan restored");
});

QUnit.test("round-trip: rotate 180 then 180 returns original", function (assert: Assert) {
	const original = { column: 3, row: 2, columnSpan: 1, rowSpan: 2 };
	const maxCols = 4;
	const maxRows = 3;

	const rotated = TablarGridHelper.rotateCoordinates(
		original.column,
		original.row,
		original.columnSpan,
		original.rowSpan,
		maxCols,
		maxRows,
		180,
	);
	const restored = TablarGridHelper.rotateCoordinates(
		rotated.column,
		rotated.row,
		rotated.columnSpan,
		rotated.rowSpan,
		maxCols,
		maxRows,
		180,
	);
	assert.strictEqual(restored.column, original.column, "Column restored");
	assert.strictEqual(restored.row, original.row, "Row restored");
	assert.strictEqual(restored.columnSpan, original.columnSpan, "ColSpan restored");
	assert.strictEqual(restored.rowSpan, original.rowSpan, "RowSpan restored");
});

QUnit.test("item spanning to boundary edge: (3,1) 2x1 on 4x3", function (assert: Assert) {
	// Right edge span
	const r = TablarGridHelper.rotateCoordinates(3, 1, 2, 1, 4, 3, 90);
	// col = 3-1-1+2=3, row=3, colSpan=1, rowSpan=2
	assert.strictEqual(r.column, 3, "Column");
	assert.strictEqual(r.row, 3, "Row");
	assert.strictEqual(r.columnSpan, 1, "ColSpan");
	assert.strictEqual(r.rowSpan, 2, "RowSpan");
});

// ============================================================
// Module: TablarGridHelper - checkCollision (comprehensive)
// ============================================================
QUnit.module("TablarGridHelper - checkCollision (comprehensive)");

QUnit.test("empty grid: any valid 1x1 position fits", function (assert: Assert) {
	for (let col = 1; col <= 4; col++) {
		for (let row = 1; row <= 3; row++) {
			const r = TablarGridHelper.checkCollision(col, row, 1, 1, 4, 3, []);
			assert.ok(r.fits, `(${col},${row}) fits in empty grid`);
		}
	}
});

QUnit.test("single item: overlap detected", function (assert: Assert) {
	const items = [{ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }];
	const r = TablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items);
	assert.notOk(r.fits, "Same position collides");
	assert.strictEqual(r.occupyingItems.length, 1, "One occupying item");
});

QUnit.test("single item: adjacent cells do not collide", function (assert: Assert) {
	const items = [{ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }];
	// Left
	assert.ok(TablarGridHelper.checkCollision(1, 2, 1, 1, 4, 3, items).fits, "Left");
	// Right
	assert.ok(TablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items).fits, "Right");
	// Above
	assert.ok(TablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items).fits, "Above");
	// Below
	assert.ok(TablarGridHelper.checkCollision(2, 3, 1, 1, 4, 3, items).fits, "Below");
});

QUnit.test("single item: diagonal does not collide", function (assert: Assert) {
	const items = [{ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }];
	assert.ok(TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items).fits, "Top-left diagonal");
	assert.ok(TablarGridHelper.checkCollision(3, 1, 1, 1, 4, 3, items).fits, "Top-right diagonal");
	assert.ok(
		TablarGridHelper.checkCollision(1, 3, 1, 1, 4, 3, items).fits,
		"Bottom-left diagonal",
	);
	assert.ok(
		TablarGridHelper.checkCollision(3, 3, 1, 1, 4, 3, items).fits,
		"Bottom-right diagonal",
	);
});

QUnit.test("2x2 spanning item blocks 4 positions", function (assert: Assert) {
	const items = [{ key: "big", column: 2, row: 1, columnSpan: 2, rowSpan: 2 }];
	// All 4 cells (2,1), (3,1), (2,2), (3,2) should collide
	assert.notOk(TablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items).fits, "(2,1) blocked");
	assert.notOk(TablarGridHelper.checkCollision(3, 1, 1, 1, 4, 3, items).fits, "(3,1) blocked");
	assert.notOk(TablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items).fits, "(2,2) blocked");
	assert.notOk(TablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items).fits, "(3,2) blocked");
	// Adjacent should fit
	assert.ok(TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items).fits, "(1,1) free");
	assert.ok(TablarGridHelper.checkCollision(4, 1, 1, 1, 4, 3, items).fits, "(4,1) free");
	assert.ok(TablarGridHelper.checkCollision(1, 2, 1, 1, 4, 3, items).fits, "(1,2) free");
});

QUnit.test("complex layout with no gaps: everything collides", function (assert: Assert) {
	// Fill a 2x2 grid completely
	const items = [
		{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
		{ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
		{ key: "c", column: 1, row: 2, columnSpan: 1, rowSpan: 1 },
		{ key: "d", column: 2, row: 2, columnSpan: 1, rowSpan: 1 },
	];
	for (let col = 1; col <= 2; col++) {
		for (let row = 1; row <= 2; row++) {
			const r = TablarGridHelper.checkCollision(col, row, 1, 1, 2, 2, items);
			assert.notOk(r.fits, `(${col},${row}) is occupied in full grid`);
		}
	}
});

QUnit.test("boundary violation: column 0", function (assert: Assert) {
	const r = TablarGridHelper.checkCollision(0, 1, 1, 1, 4, 3, []);
	assert.notOk(r.fits, "Column 0 out of bounds");
});

QUnit.test("boundary violation: row 0", function (assert: Assert) {
	const r = TablarGridHelper.checkCollision(1, 0, 1, 1, 4, 3, []);
	assert.notOk(r.fits, "Row 0 out of bounds");
});

QUnit.test("boundary violation: negative values", function (assert: Assert) {
	const r = TablarGridHelper.checkCollision(-1, -1, 1, 1, 4, 3, []);
	assert.notOk(r.fits, "Negative coords out of bounds");
});

QUnit.test("boundary violation: column span exceeds grid", function (assert: Assert) {
	const r = TablarGridHelper.checkCollision(3, 1, 3, 1, 4, 3, []);
	assert.notOk(r.fits, "Span exceeds column boundary");
});

QUnit.test("boundary violation: row span exceeds grid", function (assert: Assert) {
	const r = TablarGridHelper.checkCollision(1, 2, 1, 3, 4, 3, []);
	assert.notOk(r.fits, "Span exceeds row boundary");
});

QUnit.test("exclude key: self-exclusion works for exact overlap", function (assert: Assert) {
	const items = [
		{ key: "self", column: 2, row: 2, columnSpan: 1, rowSpan: 1 },
		{ key: "other", column: 3, row: 2, columnSpan: 1, rowSpan: 1 },
	];
	// Without exclusion, overlaps self
	const r1 = TablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items);
	assert.notOk(r1.fits, "Collides with self when not excluded");

	// With exclusion, self is ignored
	const r2 = TablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items, "self");
	assert.ok(r2.fits, "Fits when self is excluded");

	// Trying to move to 'other' position with self excluded still fails
	const r3 = TablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items, "self");
	assert.notOk(r3.fits, "Still collides with other items");
});

QUnit.test("multiple collisions returned in occupyingItems", function (assert: Assert) {
	const items = [
		{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
		{ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
	];
	// A 2x1 item at (1,1) overlaps both
	const r = TablarGridHelper.checkCollision(1, 1, 2, 1, 4, 3, items);
	assert.notOk(r.fits, "Collides");
	assert.strictEqual(r.occupyingItems.length, 2, "Both items returned");
	const keys = r.occupyingItems.map((i) => i.key).sort();
	assert.deepEqual(keys, ["a", "b"], "Correct items");
});

// ============================================================
// Module: TablarGridHelper - calculateDragOffset (comprehensive)
// ============================================================
QUnit.module("TablarGridHelper - calculateDragOffset (comprehensive)");

QUnit.test("grab at origin of item (offset 0,0)", function (assert: Assert) {
	const r = TablarGridHelper.calculateDragOffset(3, 2, 3, 2);
	assert.strictEqual(r.offsetColumn, 0, "Zero column offset");
	assert.strictEqual(r.offsetRow, 0, "Zero row offset");
});

QUnit.test("grab at offset within multi-span item", function (assert: Assert) {
	// Item at (2,1), user grabs cell (3,2) -- offset is (2-3, 1-2) = (-1, -1)
	const r = TablarGridHelper.calculateDragOffset(2, 1, 3, 2);
	assert.strictEqual(r.offsetColumn, -1, "Column offset");
	assert.strictEqual(r.offsetRow, -1, "Row offset");
});

QUnit.test("positive offset when grab is before item origin", function (assert: Assert) {
	// Item at col 3, grab at col 1 -- offset = 3-1 = 2
	const r = TablarGridHelper.calculateDragOffset(3, 3, 1, 1);
	assert.strictEqual(r.offsetColumn, 2, "Positive column offset");
	assert.strictEqual(r.offsetRow, 2, "Positive row offset");
});

QUnit.test("large offset for items far from grab point", function (assert: Assert) {
	const r = TablarGridHelper.calculateDragOffset(10, 10, 1, 1);
	assert.strictEqual(r.offsetColumn, 9, "Large column offset");
	assert.strictEqual(r.offsetRow, 9, "Large row offset");
});

QUnit.test("mixed positive/negative offsets", function (assert: Assert) {
	// Item at (5,2), grab at (3,4)
	const r = TablarGridHelper.calculateDragOffset(5, 2, 3, 4);
	assert.strictEqual(r.offsetColumn, 2, "Positive column offset");
	assert.strictEqual(r.offsetRow, -2, "Negative row offset");
});

// =====================================================================
// findItemAtPhysicalCell
// =====================================================================

// ============================================================
// Module: TablarGridHelper - findItemAtPhysicalCell (rotation 0)
// ============================================================
QUnit.module("TablarGridHelper - findItemAtPhysicalCell (rotation 0)");

const findItemsR0 = [
	{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
	{ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 },
	{ key: "c", column: 1, row: 2, columnSpan: 1, rowSpan: 2 },
];

QUnit.test("returns correct item at single cell", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(1, 1, findItemsR0, 4, 4, 0);
	assert.ok(result, "Item found");
	assert.strictEqual(result?.key, "a", "Correct item key");
});

QUnit.test("returns undefined for empty cell", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(4, 4, findItemsR0, 4, 4, 0);
	assert.strictEqual(result, undefined, "No item at empty cell");
});

QUnit.test("returns spanning item at its origin", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(2, 1, findItemsR0, 4, 4, 0);
	assert.strictEqual(result?.key, "b", "Finds 'b' at its origin");
});

QUnit.test("returns spanning item at every cell within its column span", function (assert: Assert) {
	const r1 = TablarGridHelper.findItemAtPhysicalCell(2, 1, findItemsR0, 4, 4, 0);
	const r2 = TablarGridHelper.findItemAtPhysicalCell(3, 1, findItemsR0, 4, 4, 0);
	assert.strictEqual(r1?.key, "b", "Finds 'b' at (2,1)");
	assert.strictEqual(r2?.key, "b", "Finds 'b' at (3,1)");
});

QUnit.test("returns spanning item at every cell within its row span", function (assert: Assert) {
	const r1 = TablarGridHelper.findItemAtPhysicalCell(1, 2, findItemsR0, 4, 4, 0);
	const r2 = TablarGridHelper.findItemAtPhysicalCell(1, 3, findItemsR0, 4, 4, 0);
	assert.strictEqual(r1?.key, "c", "Finds 'c' at (1,2)");
	assert.strictEqual(r2?.key, "c", "Finds 'c' at (1,3)");
});

// ============================================================
// Module: TablarGridHelper - findItemAtPhysicalCell with rotation 90
// ============================================================
QUnit.module("TablarGridHelper - findItemAtPhysicalCell with rotation 90");

// Item at logical (1,1), columnSpan 2, rowSpan 1, on a 4x4 grid.
// rotateCoordinates at 90: column = maxRows - row - rowSpan + 2 = 4-1-1+2 = 4,
// row = column = 1, columnSpan = 1, rowSpan = 2.
// Physical footprint: cells (4,1) and (4,2).
const findItemsR90 = [{ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }];

QUnit.test("finds item at its rotated origin", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(4, 1, findItemsR90, 4, 4, 90);
	assert.strictEqual(result?.key, "a", "Item found at rotated origin");
});

QUnit.test("finds item at other cells within rotated span", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(4, 2, findItemsR90, 4, 4, 90);
	assert.strictEqual(result?.key, "a", "Item found in rotated footprint");
});

QUnit.test("returns undefined outside the rotated footprint", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(1, 1, findItemsR90, 4, 4, 90);
	assert.strictEqual(result, undefined, "Original logical position is empty");
});

// ============================================================
// Module: TablarGridHelper - findItemAtPhysicalCell with rotation 180 and 270
// ============================================================
QUnit.module("TablarGridHelper - findItemAtPhysicalCell with rotation 180 and 270");

const findItemsR180 = [{ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }];

QUnit.test("rotation 180: finds item at mirrored footprint", function (assert: Assert) {
	// rotateCoordinates at 180: column = 4-1-2+2 = 3, row = 4-1-1+2 = 4
	// Physical footprint: (3,4) and (4,4)
	const r1 = TablarGridHelper.findItemAtPhysicalCell(3, 4, findItemsR180, 4, 4, 180);
	const r2 = TablarGridHelper.findItemAtPhysicalCell(4, 4, findItemsR180, 4, 4, 180);
	assert.strictEqual(r1?.key, "a", "Found at (3,4)");
	assert.strictEqual(r2?.key, "a", "Found at (4,4)");
});

QUnit.test("rotation 180: returns undefined outside footprint", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(1, 1, findItemsR180, 4, 4, 180);
	assert.strictEqual(result, undefined, "Empty at original corner");
});

QUnit.test("rotation 270: finds item at rotated footprint", function (assert: Assert) {
	// rotateCoordinates at 270: column = row = 1, row = 4-1-2+2 = 3
	// columnSpan = rowSpan = 1, rowSpan = columnSpan = 2
	// Physical footprint: (1,3) and (1,4)
	const r1 = TablarGridHelper.findItemAtPhysicalCell(1, 3, findItemsR180, 4, 4, 270);
	const r2 = TablarGridHelper.findItemAtPhysicalCell(1, 4, findItemsR180, 4, 4, 270);
	assert.strictEqual(r1?.key, "a", "Found at (1,3)");
	assert.strictEqual(r2?.key, "a", "Found at (1,4)");
});

QUnit.test("rotation 270: returns undefined outside footprint", function (assert: Assert) {
	const result = TablarGridHelper.findItemAtPhysicalCell(2, 2, findItemsR180, 4, 4, 270);
	assert.strictEqual(result, undefined, "Empty outside rotated span");
});

// =====================================================================
// mapPhysicalToLogical
// =====================================================================

// ============================================================
// Module: TablarGridHelper - mapPhysicalToLogical roundtrip
// ============================================================
QUnit.module("TablarGridHelper - mapPhysicalToLogical roundtrip");

// Roundtrip: map a physical (col,row) to logical, then rotateCoordinates
// the logical back (with span 1,1) should return the original physical
// position.
const roundtripMaxColumns = 4;
const roundtripMaxRows = 4;

const roundtrip = (physicalCol: number, physicalRow: number, rotation: number) => {
	const logical = TablarGridHelper.mapPhysicalToLogical(
		physicalCol,
		physicalRow,
		roundtripMaxColumns,
		roundtripMaxRows,
		rotation,
	);
	const rotated = TablarGridHelper.rotateCoordinates(
		logical.column,
		logical.row,
		1,
		1,
		roundtripMaxColumns,
		roundtripMaxRows,
		rotation,
	);
	return rotated;
};

QUnit.test("rotation 0 roundtrip for all cells", function (assert: Assert) {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 0);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 0`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 0`);
		}
	}
});

QUnit.test("rotation 90 roundtrip for all cells", function (assert: Assert) {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 90);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 90`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 90`);
		}
	}
});

QUnit.test("rotation 180 roundtrip for all cells", function (assert: Assert) {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 180);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 180`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 180`);
		}
	}
});

QUnit.test("rotation 270 roundtrip for all cells", function (assert: Assert) {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 270);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 270`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 270`);
		}
	}
});

// ============================================================
// Module: TablarGridHelper - mapPhysicalToLogical edge cases
// ============================================================
QUnit.module("TablarGridHelper - mapPhysicalToLogical edge cases");

QUnit.test("corners of the grid at rotation 0", function (assert: Assert) {
	const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 0);
	assert.deepEqual(tl, { column: 1, row: 1 }, "Top-left");
	const br = TablarGridHelper.mapPhysicalToLogical(4, 3, 4, 3, 0);
	assert.deepEqual(br, { column: 4, row: 3 }, "Bottom-right");
});

QUnit.test("corners of the grid at rotation 180", function (assert: Assert) {
	const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 180);
	assert.deepEqual(tl, { column: 4, row: 3 }, "Top-left mirrored");
	const br = TablarGridHelper.mapPhysicalToLogical(4, 3, 4, 3, 180);
	assert.deepEqual(br, { column: 1, row: 1 }, "Bottom-right mirrored");
});

QUnit.test("corners of the grid at rotation 90", function (assert: Assert) {
	// At 90, physical (1,1) -> logical column = physicalRow = 1,
	// row = maxRows - physicalCol + 1 = 3.
	const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 90);
	assert.deepEqual(tl, { column: 1, row: 3 }, "Top-left at 90");
});

QUnit.test("corners of the grid at rotation 270", function (assert: Assert) {
	// At 270, physical (1,1) -> logical column = maxColumns - physicalRow + 1 = 4,
	// row = physicalCol = 1.
	const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 270);
	assert.deepEqual(tl, { column: 4, row: 1 }, "Top-left at 270");
});

QUnit.test("1x1 grid: all rotations map (1,1) to (1,1)", function (assert: Assert) {
	for (const rotation of [0, 90, 180, 270]) {
		const result = TablarGridHelper.mapPhysicalToLogical(1, 1, 1, 1, rotation);
		assert.deepEqual(result, { column: 1, row: 1 }, `1x1 grid at rotation ${rotation}`);
	}
});
