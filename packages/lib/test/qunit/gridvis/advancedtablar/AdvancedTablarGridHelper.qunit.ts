import * as AdvancedTablarGridHelper from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarGridHelper";
import AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";

// UI5 metadata-driven properties are declared via `$AdvancedTablarItemSettings`
// but the generated TS class constructor signature does not accept them
// directly. We capture the intended shape in a test-internal interface
// and forward to the AdvancedTablarItem constructor via an `unknown` cast at
// this single boundary so the rest of the tests stay strictly typed.
interface MockAdvancedTablarItemSettings {
	key?: string;
	column?: number;
	row?: number;
	columnSpan?: number;
	rowSpan?: number;
	locked?: boolean;
}

type AdvancedTablarItemCtorArg = ConstructorParameters<typeof AdvancedTablarItem>[0];

function createItem(settings?: MockAdvancedTablarItemSettings) {
	return new AdvancedTablarItem(settings as unknown as AdvancedTablarItemCtorArg);
}

/** Uniform track sizes for tests that exercise evenly-distributed grids. */
function uniformTracks(count: number, size: number): number[] {
	return Array.from({ length: count }, () => size);
}

// ============================================================
// Module: AdvancedTablarGridHelper - calculatePosition
// ============================================================
QUnit.module("AdvancedTablarGridHelper - calculatePosition");

// Helpers to keep test calls readable. Most calculatePosition tests use a
// uniformly-spaced grid with no gap; these helpers build the track arrays.
const cols4x100 = uniformTracks(4, 100);
const rows3x100 = uniformTracks(3, 100);
const cols3x100 = uniformTracks(3, 100);
const rows4x100 = uniformTracks(4, 100);

QUnit.test("maps center of cell correctly at rotation 0", (assert: Assert) => {
	// 4x3 grid, each cell 100x100
	const result = AdvancedTablarGridHelper.calculatePosition(
		0,
		cols4x100,
		rows3x100,
		0,
		0,
		150,
		50,
		3,
		4,
	);
	assert.strictEqual(result.column, 2, "Column 2");
	assert.strictEqual(result.row, 1, "Row 1");
});

QUnit.test("maps top-left corner to cell (1,1)", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.calculatePosition(
		0,
		cols4x100,
		rows3x100,
		0,
		0,
		5,
		5,
		3,
		4,
	);
	assert.strictEqual(result.column, 1, "Column 1");
	assert.strictEqual(result.row, 1, "Row 1");
});

QUnit.test("maps bottom-right corner to last cell", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.calculatePosition(
		0,
		cols4x100,
		rows3x100,
		0,
		0,
		395,
		295,
		3,
		4,
	);
	assert.strictEqual(result.column, 4, "Column 4");
	assert.strictEqual(result.row, 3, "Row 3");
});

QUnit.test("clamps out-of-bounds coordinates", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.calculatePosition(
		0,
		cols4x100,
		rows3x100,
		0,
		0,
		500,
		400,
		3,
		4,
	);
	assert.strictEqual(result.column, 4, "Clamped to max column");
	assert.strictEqual(result.row, 3, "Clamped to max row");
});

QUnit.test("rotation 90 swaps axes", (assert: Assert) => {
	// At rotation 90, physical grid is 3 cols x 4 rows
	const result = AdvancedTablarGridHelper.calculatePosition(
		90,
		cols3x100,
		rows4x100,
		0,
		0,
		50,
		50,
		3,
		4,
	);
	assert.strictEqual(result.column, 1, "Column");
	assert.strictEqual(result.row, 3, "Row");
});

QUnit.test("rotation 180 mirrors both axes", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.calculatePosition(
		180,
		cols4x100,
		rows3x100,
		0,
		0,
		5,
		5,
		3,
		4,
	);
	assert.strictEqual(result.column, 4, "Mirrored column");
	assert.strictEqual(result.row, 3, "Mirrored row");
});

QUnit.test("rotation 270 swaps and mirrors", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.calculatePosition(
		270,
		cols3x100,
		rows4x100,
		0,
		0,
		50,
		50,
		3,
		4,
	);
	assert.strictEqual(result.column, 4, "Column");
	assert.strictEqual(result.row, 1, "Row");
});

QUnit.test(
	"non-uniform tracks: cursor in fixed-size col 4 with surrounding empty space",
	(assert: Assert) => {
		// Repro of the bug where the demo's "Content" preset uses cellWidth: "8rem"
		// inside a wider container. 4 cols of 128px + 3 gaps of 4px = 524px
		// of grid content, but the container itself is 1474px wide. Old uniform
		// math would put a cursor at x=420 in col 2; the actual occupied col 4
		// runs from x=396 to x=524 (after 3 cells + 3 gaps). The track-aware
		// version maps x=420 correctly to col 4.
		const tracks = uniformTracks(4, 128);
		const result = AdvancedTablarGridHelper.calculatePosition(
			0,
			tracks,
			[128, 128],
			4, // col gap
			4, // row gap
			420,
			50,
			2,
			4,
		);
		assert.strictEqual(result.column, 4, "Cursor at x=420 in track 4");
		assert.strictEqual(result.row, 1, "Row 1");
	},
);

QUnit.test("non-uniform tracks: gap between cells is honored", (assert: Assert) => {
	// 2 cols of 100px with a 20px gap. Col 1: x in [0, 100). Gap: x in [100, 120).
	// Col 2: x in [120, 220). Cursor at x=110 falls in the gap and snaps forward
	// to the next track: findTrackIndex advances the running cursor past col 1's
	// end (100) and the gap, then returns col 2 whose end (220) exceeds 110.
	const result = AdvancedTablarGridHelper.calculatePosition(
		0,
		[100, 100],
		[100],
		20,
		0,
		110,
		50,
		1,
		2,
	);
	assert.strictEqual(result.column, 2, "Cursor in gap snaps to next track");
});

QUnit.test("non-uniform tracks: variable track widths", (assert: Assert) => {
	// 3 cols: 50, 100, 200 px, no gap. Col 1: [0,50). Col 2: [50,150). Col 3: [150,350).
	const tracks = [50, 100, 200];
	let r = AdvancedTablarGridHelper.calculatePosition(0, tracks, [100], 0, 0, 30, 50, 1, 3);
	assert.strictEqual(r.column, 1, "x=30 → col 1");
	r = AdvancedTablarGridHelper.calculatePosition(0, tracks, [100], 0, 0, 100, 50, 1, 3);
	assert.strictEqual(r.column, 2, "x=100 → col 2");
	r = AdvancedTablarGridHelper.calculatePosition(0, tracks, [100], 0, 0, 200, 50, 1, 3);
	assert.strictEqual(r.column, 3, "x=200 → col 3");
});

// ============================================================
// Module: AdvancedTablarGridHelper - checkCollision
// ============================================================
QUnit.module("AdvancedTablarGridHelper - checkCollision");

QUnit.test("fits when position is empty", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, []);
	assert.ok(result.fits, "Fits in empty grid");
	assert.strictEqual(result.occupyingItems.length, 0, "No occupying items");
});

QUnit.test("detects collision with existing item", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 })];
	const result = AdvancedTablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
	assert.notOk(result.fits, "Does not fit");
	assert.strictEqual(result.occupyingItems.length, 1, "One occupying item");
	assert.strictEqual(result.occupyingItems[0].getKey(), "a", "Correct item");
	items.forEach((i) => i.destroy());
});

QUnit.test("no collision with adjacent item", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 })];
	const result = AdvancedTablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
	assert.ok(result.fits, "Adjacent cells don't collide");
	items.forEach((i) => i.destroy());
});

QUnit.test("rejects out-of-bounds placement", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.checkCollision(4, 1, 2, 1, 4, 3, []);
	assert.notOk(result.fits, "Spanning past grid boundary");
});

QUnit.test("excludes item by id", (assert: Assert) => {
	const items = [createItem({ key: "self", column: 1, row: 1, columnSpan: 1, rowSpan: 1 })];
	const result = AdvancedTablarGridHelper.checkCollision(
		1,
		1,
		1,
		1,
		4,
		3,
		items,
		items[0].getId(),
	);
	assert.ok(result.fits, "Excluded self");
	items.forEach((i) => i.destroy());
});

QUnit.test("detects multi-span collision", (assert: Assert) => {
	const items = [createItem({ key: "big", column: 2, row: 1, columnSpan: 2, rowSpan: 2 })];
	const result = AdvancedTablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items);
	assert.notOk(result.fits, "Overlaps with spanning item");
	items.forEach((i) => i.destroy());
});

QUnit.test("zero columnSpan is rejected (does not match empty rectangle)", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 1, row: 1 })];
	const result = AdvancedTablarGridHelper.checkCollision(2, 1, 0, 1, 4, 3, items);
	assert.notOk(result.fits, "Zero columnSpan returns fits: false");
	assert.deepEqual(result.occupyingItems, [], "No occupants reported for zero-span query");
	items.forEach((i) => i.destroy());
});

QUnit.test("zero rowSpan is rejected", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.checkCollision(2, 1, 1, 0, 4, 3, []);
	assert.notOk(result.fits, "Zero rowSpan returns fits: false");
});

QUnit.test("negative spans are rejected", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.checkCollision(2, 1, -1, 1, 4, 3, []);
	assert.notOk(result.fits, "Negative columnSpan returns fits: false");
});

// ============================================================
// Module: AdvancedTablarGridHelper - rotateCoordinates
// ============================================================
QUnit.module("AdvancedTablarGridHelper - rotateCoordinates");

QUnit.test("rotation 0 returns unchanged", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.rotateCoordinates(2, 1, 1, 1, 4, 3, 0);
	assert.strictEqual(result.column, 2);
	assert.strictEqual(result.row, 1);
	assert.strictEqual(result.columnSpan, 1);
	assert.strictEqual(result.rowSpan, 1);
});

QUnit.test("rotation 90 swaps and remaps", (assert: Assert) => {
	// Item at (1,1) with span (2,1) on a 4x3 grid
	// At 90 degrees: column = maxRows - row - rowSpan + 2 = 3-1-1+2 = 3
	// row = column = 1, colSpan = rowSpan = 1, rowSpan = colSpan = 2
	const result = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 90);
	assert.strictEqual(result.column, 3, "Rotated column");
	assert.strictEqual(result.row, 1, "Rotated row");
	assert.strictEqual(result.columnSpan, 1, "Spans swapped");
	assert.strictEqual(result.rowSpan, 2, "Spans swapped");
});

QUnit.test("rotation 180 mirrors both", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 180);
	assert.strictEqual(result.column, 4, "Mirrored column");
	assert.strictEqual(result.row, 3, "Mirrored row");
});

// ============================================================
// Module: AdvancedTablarGridHelper - calculateDragOffset
// ============================================================
QUnit.module("AdvancedTablarGridHelper - calculateDragOffset");

QUnit.test("calculates offset correctly", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.calculateDragOffset(2, 1, 3, 2);
	assert.strictEqual(result.offsetColumn, -1, "Column offset");
	assert.strictEqual(result.offsetRow, -1, "Row offset");
});

QUnit.test("zero offset when grabbing at item origin", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.calculateDragOffset(2, 3, 2, 3);
	assert.strictEqual(result.offsetColumn, 0, "No column offset");
	assert.strictEqual(result.offsetRow, 0, "No row offset");
});

// =====================================================================
// Comprehensive additional tests
// =====================================================================

// ============================================================
// Module: AdvancedTablarGridHelper - calculatePosition (all rotations)
// ============================================================
QUnit.module("AdvancedTablarGridHelper - calculatePosition (all rotations)");

// 4 columns x 3 rows grid, 400px wide, 300px tall -> each cell 100x100

QUnit.test("rotation 0: each cell center maps correctly", (assert: Assert) => {
	let r = AdvancedTablarGridHelper.calculatePosition(0, cols4x100, rows3x100, 0, 0, 50, 50, 3, 4);
	assert.strictEqual(r.column, 1, "R0: (50,50) -> col 1");
	assert.strictEqual(r.row, 1, "R0: (50,50) -> row 1");

	r = AdvancedTablarGridHelper.calculatePosition(0, cols4x100, rows3x100, 0, 0, 250, 150, 3, 4);
	assert.strictEqual(r.column, 3, "R0: (250,150) -> col 3");
	assert.strictEqual(r.row, 2, "R0: (250,150) -> row 2");

	r = AdvancedTablarGridHelper.calculatePosition(0, cols4x100, rows3x100, 0, 0, 350, 250, 3, 4);
	assert.strictEqual(r.column, 4, "R0: (350,250) -> col 4");
	assert.strictEqual(r.row, 3, "R0: (350,250) -> row 3");
});

QUnit.test("rotation 90: physical grid is 3 cols x 4 rows", (assert: Assert) => {
	let r = AdvancedTablarGridHelper.calculatePosition(
		90,
		cols3x100,
		rows4x100,
		0,
		0,
		50,
		50,
		3,
		4,
	);
	assert.strictEqual(r.column, 1, "R90: (50,50) -> col 1");
	assert.strictEqual(r.row, 3, "R90: (50,50) -> row 3");

	r = AdvancedTablarGridHelper.calculatePosition(90, cols3x100, rows4x100, 0, 0, 250, 350, 3, 4);
	assert.strictEqual(r.column, 4, "R90: (250,350) -> col 4");
	assert.strictEqual(r.row, 1, "R90: (250,350) -> row 1");
});

QUnit.test(
	"rotation 180: physical grid is 4 cols x 3 rows (unchanged dimensions)",
	(assert: Assert) => {
		let r = AdvancedTablarGridHelper.calculatePosition(
			180,
			cols4x100,
			rows3x100,
			0,
			0,
			50,
			50,
			3,
			4,
		);
		assert.strictEqual(r.column, 4, "R180: (50,50) -> col 4");
		assert.strictEqual(r.row, 3, "R180: (50,50) -> row 3");

		r = AdvancedTablarGridHelper.calculatePosition(
			180,
			cols4x100,
			rows3x100,
			0,
			0,
			350,
			250,
			3,
			4,
		);
		assert.strictEqual(r.column, 1, "R180: (350,250) -> col 1");
		assert.strictEqual(r.row, 1, "R180: (350,250) -> row 1");
	},
);

QUnit.test("rotation 270: physical grid is 3 cols x 4 rows", (assert: Assert) => {
	let r = AdvancedTablarGridHelper.calculatePosition(
		270,
		cols3x100,
		rows4x100,
		0,
		0,
		50,
		50,
		3,
		4,
	);
	assert.strictEqual(r.column, 4, "R270: (50,50) -> col 4");
	assert.strictEqual(r.row, 1, "R270: (50,50) -> row 1");

	r = AdvancedTablarGridHelper.calculatePosition(270, cols3x100, rows4x100, 0, 0, 250, 350, 3, 4);
	assert.strictEqual(r.column, 1, "R270: (250,350) -> col 1");
	assert.strictEqual(r.row, 3, "R270: (250,350) -> row 3");
});

QUnit.test("click on exact cell boundary at (0,0)", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.calculatePosition(0, cols4x100, rows3x100, 0, 0, 0, 0, 3, 4);
	assert.strictEqual(r.column, 1, "(0,0) -> col 1");
	assert.strictEqual(r.row, 1, "(0,0) -> row 1");
});

QUnit.test("click at max edge (width-1, height-1)", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.calculatePosition(
		0,
		cols4x100,
		rows3x100,
		0,
		0,
		399,
		299,
		3,
		4,
	);
	assert.strictEqual(r.column, 4, "(399,299) -> col 4");
	assert.strictEqual(r.row, 3, "(399,299) -> row 3");
});

QUnit.test("click on exact cell boundary between cells", (assert: Assert) => {
	// At x=100 (start of col 2), col 2 is selected.
	const r = AdvancedTablarGridHelper.calculatePosition(
		0,
		cols4x100,
		rows3x100,
		0,
		0,
		100,
		0,
		3,
		4,
	);
	assert.strictEqual(r.column, 2, "Boundary x=100 -> col 2");
	assert.strictEqual(r.row, 1, "Boundary y=0 -> row 1");
});

QUnit.test("negative coordinates are clamped to 1", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.calculatePosition(
		0,
		cols4x100,
		rows3x100,
		0,
		0,
		-50,
		-50,
		3,
		4,
	);
	assert.strictEqual(r.column, 1, "Negative x clamped to col 1");
	assert.strictEqual(r.row, 1, "Negative y clamped to row 1");
});

QUnit.test("non-square grid: more columns than rows (6x2)", (assert: Assert) => {
	const cols6 = uniformTracks(6, 100);
	const rows2 = uniformTracks(2, 100);
	let r = AdvancedTablarGridHelper.calculatePosition(0, cols6, rows2, 0, 0, 550, 50, 2, 6);
	assert.strictEqual(r.column, 6, "Far right column");
	assert.strictEqual(r.row, 1, "First row");

	r = AdvancedTablarGridHelper.calculatePosition(0, cols6, rows2, 0, 0, 50, 150, 2, 6);
	assert.strictEqual(r.column, 1, "First column");
	assert.strictEqual(r.row, 2, "Second row");
});

QUnit.test("non-square grid: more rows than columns (2x6)", (assert: Assert) => {
	const cols2 = uniformTracks(2, 100);
	const rows6 = uniformTracks(6, 100);
	let r = AdvancedTablarGridHelper.calculatePosition(0, cols2, rows6, 0, 0, 50, 550, 6, 2);
	assert.strictEqual(r.column, 1, "First column");
	assert.strictEqual(r.row, 6, "Last row");

	r = AdvancedTablarGridHelper.calculatePosition(0, cols2, rows6, 0, 0, 150, 50, 6, 2);
	assert.strictEqual(r.column, 2, "Second column");
	assert.strictEqual(r.row, 1, "First row");
});

// ============================================================
// Module: AdvancedTablarGridHelper - rotateCoordinates (comprehensive)
// ============================================================
QUnit.module("AdvancedTablarGridHelper - rotateCoordinates (comprehensive)");

// All tests use a 4 columns x 3 rows grid

QUnit.test("rotation 0: single-cell at each corner", (assert: Assert) => {
	let r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "TL corner");

	r = AdvancedTablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 4, row: 1, columnSpan: 1, rowSpan: 1 }, "TR corner");

	r = AdvancedTablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 1, row: 3, columnSpan: 1, rowSpan: 1 }, "BL corner");

	r = AdvancedTablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 0);
	assert.deepEqual(r, { column: 4, row: 3, columnSpan: 1, rowSpan: 1 }, "BR corner");
});

QUnit.test("rotation 90: single-cell at each corner", (assert: Assert) => {
	// (1,1) -> col = 3-1-1+2=3, row=1
	let r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 3, row: 1, columnSpan: 1, rowSpan: 1 }, "TL -> rotated");

	// (4,1) -> col = 3-1-1+2=3, row=4
	r = AdvancedTablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 3, row: 4, columnSpan: 1, rowSpan: 1 }, "TR -> rotated");

	// (1,3) -> col = 3-3-1+2=1, row=1
	r = AdvancedTablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "BL -> rotated");

	// (4,3) -> col = 3-3-1+2=1, row=4
	r = AdvancedTablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 90);
	assert.deepEqual(r, { column: 1, row: 4, columnSpan: 1, rowSpan: 1 }, "BR -> rotated");
});

QUnit.test("rotation 180: single-cell at each corner", (assert: Assert) => {
	// (1,1) -> col = 4-1-1+2=4, row = 3-1-1+2=3
	let r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 4, row: 3, columnSpan: 1, rowSpan: 1 }, "TL -> BR");

	// (4,1) -> col=4-4-1+2=1, row=3
	r = AdvancedTablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 1, row: 3, columnSpan: 1, rowSpan: 1 }, "TR -> BL");

	// (1,3) -> col=4, row=1
	r = AdvancedTablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 4, row: 1, columnSpan: 1, rowSpan: 1 }, "BL -> TR");

	// (4,3) -> col=1, row=1
	r = AdvancedTablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 180);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "BR -> TL");
});

QUnit.test("rotation 270: single-cell at each corner", (assert: Assert) => {
	// (1,1) -> col=row=1, row = maxCols - col - colSpan + 2 = 4-1-1+2=4
	let r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 1, row: 4, columnSpan: 1, rowSpan: 1 }, "TL -> rotated");

	// (4,1) -> col=1, row=4-4-1+2=1
	r = AdvancedTablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "TR -> rotated");

	// (1,3) -> col=3, row=4
	r = AdvancedTablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 3, row: 4, columnSpan: 1, rowSpan: 1 }, "BL -> rotated");

	// (4,3) -> col=3, row=1
	r = AdvancedTablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 270);
	assert.deepEqual(r, { column: 3, row: 1, columnSpan: 1, rowSpan: 1 }, "BR -> rotated");
});

QUnit.test("rotation 90: multi-span item 2x1 at (1,1)", (assert: Assert) => {
	// colSpan=2, rowSpan=1 -> rotated: colSpan=1, rowSpan=2
	// col = 3-1-1+2=3, row=1
	const r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 90);
	assert.strictEqual(r.column, 3, "Rotated column");
	assert.strictEqual(r.row, 1, "Rotated row");
	assert.strictEqual(r.columnSpan, 1, "Span swapped to 1");
	assert.strictEqual(r.rowSpan, 2, "Span swapped to 2");
});

QUnit.test("rotation 90: multi-span item 1x2 at (2,1)", (assert: Assert) => {
	// colSpan=1, rowSpan=2 -> rotated: colSpan=2, rowSpan=1
	// col = 3-1-2+2=2, row=2
	const r = AdvancedTablarGridHelper.rotateCoordinates(2, 1, 1, 2, 4, 3, 90);
	assert.strictEqual(r.column, 2, "Rotated column");
	assert.strictEqual(r.row, 2, "Rotated row");
	assert.strictEqual(r.columnSpan, 2, "Span swapped");
	assert.strictEqual(r.rowSpan, 1, "Span swapped");
});

QUnit.test("rotation 90: multi-span item 2x2 at (1,1)", (assert: Assert) => {
	// colSpan=2, rowSpan=2 -> rotated: colSpan=2, rowSpan=2
	// col = 3-1-2+2=2, row=1
	const r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 2, 2, 4, 3, 90);
	assert.strictEqual(r.column, 2, "Rotated column");
	assert.strictEqual(r.row, 1, "Rotated row");
	assert.strictEqual(r.columnSpan, 2, "Symmetric span unchanged");
	assert.strictEqual(r.rowSpan, 2, "Symmetric span unchanged");
});

QUnit.test("rotation 90: multi-span item 3x1 at (1,2)", (assert: Assert) => {
	// colSpan=3, rowSpan=1 -> rotated: colSpan=1, rowSpan=3
	// col = 3-2-1+2=2, row=1
	const r = AdvancedTablarGridHelper.rotateCoordinates(1, 2, 3, 1, 4, 3, 90);
	assert.strictEqual(r.column, 2, "Rotated column");
	assert.strictEqual(r.row, 1, "Rotated row");
	assert.strictEqual(r.columnSpan, 1, "Span swapped");
	assert.strictEqual(r.rowSpan, 3, "Span swapped");
});

QUnit.test("rotation 180: multi-span item 2x1 at (1,1)", (assert: Assert) => {
	// col = 4-1-2+2=3, row = 3-1-1+2=3
	const r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 180);
	assert.strictEqual(r.column, 3, "Mirrored column");
	assert.strictEqual(r.row, 3, "Mirrored row");
	assert.strictEqual(r.columnSpan, 2, "Spans preserved");
	assert.strictEqual(r.rowSpan, 1, "Spans preserved");
});

QUnit.test("rotation 270: multi-span item 2x1 at (1,1)", (assert: Assert) => {
	// colSpan=2, rowSpan=1 -> rotated: colSpan=1, rowSpan=2
	// col = row = 1, row = maxCols - col - colSpan + 2 = 4-1-2+2=3
	const r = AdvancedTablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 270);
	assert.strictEqual(r.column, 1, "Rotated column");
	assert.strictEqual(r.row, 3, "Rotated row");
	assert.strictEqual(r.columnSpan, 1, "Span swapped");
	assert.strictEqual(r.rowSpan, 2, "Span swapped");
});

QUnit.test("round-trip: rotate 90 then 270 returns original", (assert: Assert) => {
	const original = { column: 2, row: 1, columnSpan: 2, rowSpan: 1 };
	const maxCols = 4;
	const maxRows = 3;

	// Rotate 90
	const rotated = AdvancedTablarGridHelper.rotateCoordinates(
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
	const restored = AdvancedTablarGridHelper.rotateCoordinates(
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

QUnit.test("round-trip: rotate 180 then 180 returns original", (assert: Assert) => {
	const original = { column: 3, row: 2, columnSpan: 1, rowSpan: 2 };
	const maxCols = 4;
	const maxRows = 3;

	const rotated = AdvancedTablarGridHelper.rotateCoordinates(
		original.column,
		original.row,
		original.columnSpan,
		original.rowSpan,
		maxCols,
		maxRows,
		180,
	);
	const restored = AdvancedTablarGridHelper.rotateCoordinates(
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

QUnit.test("item spanning to boundary edge: (3,1) 2x1 on 4x3", (assert: Assert) => {
	// Right edge span
	const r = AdvancedTablarGridHelper.rotateCoordinates(3, 1, 2, 1, 4, 3, 90);
	// col = 3-1-1+2=3, row=3, colSpan=1, rowSpan=2
	assert.strictEqual(r.column, 3, "Column");
	assert.strictEqual(r.row, 3, "Row");
	assert.strictEqual(r.columnSpan, 1, "ColSpan");
	assert.strictEqual(r.rowSpan, 2, "RowSpan");
});

// ============================================================
// Module: AdvancedTablarGridHelper - checkCollision (comprehensive)
// ============================================================
QUnit.module("AdvancedTablarGridHelper - checkCollision (comprehensive)");

QUnit.test("empty grid: any valid 1x1 position fits", (assert: Assert) => {
	for (let col = 1; col <= 4; col++) {
		for (let row = 1; row <= 3; row++) {
			const r = AdvancedTablarGridHelper.checkCollision(col, row, 1, 1, 4, 3, []);
			assert.ok(r.fits, `(${col},${row}) fits in empty grid`);
		}
	}
});

QUnit.test("single item: overlap detected", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 })];
	const r = AdvancedTablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items);
	assert.notOk(r.fits, "Same position collides");
	assert.strictEqual(r.occupyingItems.length, 1, "One occupying item");
	items.forEach((i) => i.destroy());
});

QUnit.test("single item: adjacent cells do not collide", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 })];
	// Left
	assert.ok(AdvancedTablarGridHelper.checkCollision(1, 2, 1, 1, 4, 3, items).fits, "Left");
	// Right
	assert.ok(AdvancedTablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items).fits, "Right");
	// Above
	assert.ok(AdvancedTablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items).fits, "Above");
	// Below
	assert.ok(AdvancedTablarGridHelper.checkCollision(2, 3, 1, 1, 4, 3, items).fits, "Below");
	items.forEach((i) => i.destroy());
});

QUnit.test("single item: diagonal does not collide", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 })];
	assert.ok(
		AdvancedTablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items).fits,
		"Top-left diagonal",
	);
	assert.ok(
		AdvancedTablarGridHelper.checkCollision(3, 1, 1, 1, 4, 3, items).fits,
		"Top-right diagonal",
	);
	assert.ok(
		AdvancedTablarGridHelper.checkCollision(1, 3, 1, 1, 4, 3, items).fits,
		"Bottom-left diagonal",
	);
	assert.ok(
		AdvancedTablarGridHelper.checkCollision(3, 3, 1, 1, 4, 3, items).fits,
		"Bottom-right diagonal",
	);
	items.forEach((i) => i.destroy());
});

QUnit.test("2x2 spanning item blocks 4 positions", (assert: Assert) => {
	const items = [createItem({ key: "big", column: 2, row: 1, columnSpan: 2, rowSpan: 2 })];
	// All 4 cells (2,1), (3,1), (2,2), (3,2) should collide
	assert.notOk(
		AdvancedTablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items).fits,
		"(2,1) blocked",
	);
	assert.notOk(
		AdvancedTablarGridHelper.checkCollision(3, 1, 1, 1, 4, 3, items).fits,
		"(3,1) blocked",
	);
	assert.notOk(
		AdvancedTablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items).fits,
		"(2,2) blocked",
	);
	assert.notOk(
		AdvancedTablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items).fits,
		"(3,2) blocked",
	);
	// Adjacent should fit
	assert.ok(AdvancedTablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items).fits, "(1,1) free");
	assert.ok(AdvancedTablarGridHelper.checkCollision(4, 1, 1, 1, 4, 3, items).fits, "(4,1) free");
	assert.ok(AdvancedTablarGridHelper.checkCollision(1, 2, 1, 1, 4, 3, items).fits, "(1,2) free");
	items.forEach((i) => i.destroy());
});

QUnit.test("complex layout with no gaps: everything collides", (assert: Assert) => {
	// Fill a 2x2 grid completely
	const items = [
		createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
		createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
		createItem({ key: "c", column: 1, row: 2, columnSpan: 1, rowSpan: 1 }),
		createItem({ key: "d", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }),
	];
	for (let col = 1; col <= 2; col++) {
		for (let row = 1; row <= 2; row++) {
			const r = AdvancedTablarGridHelper.checkCollision(col, row, 1, 1, 2, 2, items);
			assert.notOk(r.fits, `(${col},${row}) is occupied in full grid`);
		}
	}
	items.forEach((i) => i.destroy());
});

QUnit.test("boundary violation: column 0", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.checkCollision(0, 1, 1, 1, 4, 3, []);
	assert.notOk(r.fits, "Column 0 out of bounds");
});

QUnit.test("boundary violation: row 0", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.checkCollision(1, 0, 1, 1, 4, 3, []);
	assert.notOk(r.fits, "Row 0 out of bounds");
});

QUnit.test("boundary violation: negative values", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.checkCollision(-1, -1, 1, 1, 4, 3, []);
	assert.notOk(r.fits, "Negative coords out of bounds");
});

QUnit.test("boundary violation: column span exceeds grid", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.checkCollision(3, 1, 3, 1, 4, 3, []);
	assert.notOk(r.fits, "Span exceeds column boundary");
});

QUnit.test("boundary violation: row span exceeds grid", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.checkCollision(1, 2, 1, 3, 4, 3, []);
	assert.notOk(r.fits, "Span exceeds row boundary");
});

QUnit.test("exclude id: self-exclusion works for exact overlap", (assert: Assert) => {
	const items = [
		createItem({ key: "self", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }),
		createItem({ key: "other", column: 3, row: 2, columnSpan: 1, rowSpan: 1 }),
	];
	// Without exclusion, overlaps self
	const r1 = AdvancedTablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items);
	assert.notOk(r1.fits, "Collides with self when not excluded");

	// With exclusion, self is ignored
	const r2 = AdvancedTablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items, items[0].getId());
	assert.ok(r2.fits, "Fits when self is excluded");

	// Trying to move to 'other' position with self excluded still fails
	const r3 = AdvancedTablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items, items[0].getId());
	assert.notOk(r3.fits, "Still collides with other items");
	items.forEach((i) => i.destroy());
});

QUnit.test("multiple collisions returned in occupyingItems", (assert: Assert) => {
	const items = [
		createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
		createItem({ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 }),
	];
	// A 2x1 item at (1,1) overlaps both
	const r = AdvancedTablarGridHelper.checkCollision(1, 1, 2, 1, 4, 3, items);
	assert.notOk(r.fits, "Collides");
	assert.strictEqual(r.occupyingItems.length, 2, "Both items returned");
	const keys = r.occupyingItems.map((i) => i.getKey()).sort();
	assert.deepEqual(keys, ["a", "b"], "Correct items");
	items.forEach((i) => i.destroy());
});

// ============================================================
// Module: Swap feasibility (checkCollision-based pattern)
//
// Swap feasibility: remove both items, place dragged at target,
// check if occupied item fits at source. This mirrors the
// _isSwapFeasible logic in AdvancedTablar.ts.
// ============================================================
{
	// Items created inside isSwapFeasible are collected for cleanup.
	let swapCleanup: AdvancedTablarItem[] = [];

	QUnit.module("Swap feasibility", {
		afterEach: () => {
			swapCleanup.forEach((i) => i.destroy());
			swapCleanup = [];
		},
	});

	function isSwapFeasible(
		draggedItem: {
			key: string;
			column: number;
			row: number;
			columnSpan: number;
			rowSpan: number;
		},
		target: { column: number; row: number },
		occupied: { key: string; column: number; row: number; columnSpan: number; rowSpan: number },
		allItems: Array<{
			key: string;
			column: number;
			row: number;
			columnSpan: number;
			rowSpan: number;
		}>,
		gridCols: number,
		gridRows: number,
	): boolean {
		// Dragged item must fit at the target position.
		if (
			target.column < 1 ||
			target.row < 1 ||
			target.column + draggedItem.columnSpan - 1 > gridCols ||
			target.row + draggedItem.rowSpan - 1 > gridRows
		) {
			return false;
		}
		// Build AdvancedTablarItem instances for the filtered list: exclude dragged and occupied,
		// then add a copy of dragged placed at the target.
		const filtered: AdvancedTablarItem[] = [];
		for (const gi of allItems) {
			if (gi.key === draggedItem.key || gi.key === occupied.key) continue;
			const item = createItem({
				key: gi.key,
				column: gi.column,
				row: gi.row,
				columnSpan: gi.columnSpan,
				rowSpan: gi.rowSpan,
			});
			filtered.push(item);
			swapCleanup.push(item);
		}
		const draggedAtTarget = createItem({
			key: draggedItem.key,
			column: target.column,
			row: target.row,
			columnSpan: draggedItem.columnSpan,
			rowSpan: draggedItem.rowSpan,
		});
		filtered.push(draggedAtTarget);
		swapCleanup.push(draggedAtTarget);

		// Mirrors _findSwapPosition: try all positions sorted by distance from source
		const sourceCol = draggedItem.column;
		const sourceRow = draggedItem.row;
		const maxCol = gridCols - occupied.columnSpan + 1;
		const maxRow = gridRows - occupied.rowSpan + 1;
		const candidates: Array<{ c: number; r: number; d: number }> = [];
		for (let r = 1; r <= maxRow; r++) {
			for (let c = 1; c <= maxCol; c++) {
				candidates.push({ c, r, d: Math.abs(c - sourceCol) + Math.abs(r - sourceRow) });
			}
		}
		candidates.sort((a, b) => a.d - b.d);
		for (const pos of candidates) {
			if (
				AdvancedTablarGridHelper.checkCollision(
					pos.c,
					pos.r,
					occupied.columnSpan,
					occupied.rowSpan,
					gridCols,
					gridRows,
					filtered,
				).fits
			) {
				return true;
			}
		}
		return false;
	}

	QUnit.test("two 1x1 items swap freely", (assert: Assert) => {
		const items = [
			{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 2, row: 1 }, items[1], items, 4, 3),
			"1x1 swap with 1x1 is feasible",
		);
	});

	QUnit.test("1x1 onto 1x2 in same column; nearest-fit finds alternative", (assert: Assert) => {
		// Item 3 at (4,1) 1x1, Item 7 at (4,2) 1x2 spanning rows 2-3.
		// Item 7 can't return to source (4,1) because it would overlap Item 3
		// at (4,2). Nearest-fit places Item 7 at (3,1) instead (distance 1).
		const items = [
			{ key: "item3", column: 4, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "item7", column: 4, row: 2, columnSpan: 1, rowSpan: 2 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 4, row: 2 }, items[1], items, 4, 3),
			"1x1 swapping with 1x2 feasible via nearest-fit at (3,1)",
		);
	});

	QUnit.test("1x2 onto 1x1 in same column is also blocked", (assert: Assert) => {
		const items = [
			{ key: "tall", column: 2, row: 1, columnSpan: 1, rowSpan: 2 },
			{ key: "small", column: 2, row: 3, columnSpan: 1, rowSpan: 1 },
		];
		// Dragging tall (1x2) to row 3: tall at (2,3) spans rows 3-4 (out of bounds on 3-row grid)
		assert.notOk(
			isSwapFeasible(items[0], { column: 2, row: 3 }, items[1], items, 4, 3),
			"1x2 cannot swap to bottom row (would exceed grid)",
		);
	});

	QUnit.test("2x1 and 1x1 swap in same row", (assert: Assert) => {
		const items = [
			{ key: "wide", column: 1, row: 1, columnSpan: 2, rowSpan: 1 },
			{ key: "small", column: 3, row: 1, columnSpan: 1, rowSpan: 1 },
		];
		// wide (2x1) goes to col 3 - but spans cols 3-4. small goes to col 1 - fits (1x1).
		// wide at col 3 needs col 3+4. Grid has 4 cols. Fits.
		// small at col 1: check with wide at (3,1,2x1) present. Col 1 is free. Fits.
		assert.ok(
			isSwapFeasible(items[0], { column: 3, row: 1 }, items[1], items, 4, 3),
			"2x1 and 1x1 can swap when there is room",
		);
	});

	QUnit.test("2x1 swap to last column blocked (exceeds grid)", (assert: Assert) => {
		const items = [
			{ key: "wide", column: 1, row: 1, columnSpan: 2, rowSpan: 1 },
			{ key: "small", column: 4, row: 1, columnSpan: 1, rowSpan: 1 },
		];
		assert.notOk(
			isSwapFeasible(items[0], { column: 4, row: 1 }, items[1], items, 4, 3),
			"2x1 cannot swap to col 4 (would exceed grid)",
		);
	});

	QUnit.test("swap feasible when items are in different rows", (assert: Assert) => {
		const items = [
			{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "b", column: 1, row: 3, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 1, row: 3 }, items[1], items, 4, 3),
			"Same column, different rows, both 1x1 - feasible",
		);
	});

	QUnit.test("2x2 and 1x1 swap blocked by span overlap", (assert: Assert) => {
		const items = [
			{ key: "big", column: 1, row: 1, columnSpan: 2, rowSpan: 2 },
			{ key: "small", column: 2, row: 2, columnSpan: 1, rowSpan: 1 },
		];
		// big (2x2) goes to (2,2) - spans (2,2)-(3,3). small goes to (1,1) - 1x1, fits if big not there.
		// But big at (2,2) covers (2,2) and small needs to go to (1,1). Check: with big at (2,2,2x2),
		// does small fit at (1,1,1x1)? Yes, (1,1) is not covered by big at (2,2).
		assert.ok(
			isSwapFeasible(items[0], { column: 2, row: 2 }, items[1], items, 4, 3),
			"2x2 and 1x1 swap feasible when no overlap",
		);
	});

	QUnit.test("reverse swap works via clamped position", (assert: Assert) => {
		// After a prior swap: Item7 (1x2) at (4,1), Item3 (1x1) at (4,3).
		// Dragging Item3 back to (4,1): Item7 can't go to (4,3) with rowSpan 2
		// (needs rows 3-4, grid has 3). Clamping places Item7 at (4,2) instead
		// (rows 2-3). Item3 at (4,1) doesn't overlap Item7 at (4,2). Feasible.
		const afterSwap = [
			{ key: "item7", column: 4, row: 1, columnSpan: 1, rowSpan: 2 },
			{ key: "item3", column: 4, row: 3, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(afterSwap[1], { column: 4, row: 1 }, afterSwap[0], afterSwap, 4, 3),
			"1x1 at row 3 CAN swap with 1x2 at row 1 (1x2 clamped to row 2)",
		);
	});

	QUnit.test("1x1 swaps with 2x1 using nearest free space (Tetris fit)", (assert: Assert) => {
		// Item 5 (1x1) at (2,2) drags to (2,1) part of Item 1 (2x1 at 1,1).
		// Source (2,2) can't fit Item 1 (2x1). But (1,2) is free.
		// Nearest fit: (1,2); distance 1 from source (2,2). Feasible.
		const items = [
			{ key: "item1", column: 1, row: 1, columnSpan: 2, rowSpan: 1 },
			{ key: "item5", column: 2, row: 2, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[1], { column: 2, row: 1 }, items[0], items, 4, 3),
			"1x1 can swap with 2x1 when adjacent space fits the 2x1",
		);
	});

	QUnit.test(
		"swap with third item blocking source; nearest-fit finds alternative",
		(assert: Assert) => {
			const items = [
				{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "b", column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "blocker", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			];
			// After removing a and b: blocker at (1,1). a placed at (2,1).
			// b can't fit at source (1,1) due to blocker, but nearest-fit
			// places b at (3,1) (distance 2 from source).
			assert.ok(
				isSwapFeasible(items[0], { column: 2, row: 1 }, items[1], items, 4, 3),
				"Swap feasible via nearest-fit when blocker occupies source",
			);
		},
	);

	// --- Swap feasibility - grid sizes ---

	QUnit.test("tiny grid (2x2): two 1x1 items swap", (assert: Assert) => {
		const items = [
			{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "b", column: 2, row: 2, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 2, row: 2 }, items[1], items, 2, 2),
			"Two 1x1 items can swap in a 2x2 grid",
		);
	});

	QUnit.test("tiny grid (2x2): 1x1 and 2x1; no room to swap", (assert: Assert) => {
		// 2x2 grid with a blocker that prevents the wide item from finding a valid position.
		// small at (1,1), wide (2x1) at (1,2), blocker at (2,1).
		// Drag small to (1,2). small placed at (1,2). wide (2x1) displaced.
		// Remaining after removing small and wide: blocker at (2,1). Plus small at (1,2).
		// wide (2x1) candidates: (1,1) needs cols 1-2 row 1; col 2 blocked by blocker. No fit.
		// (1,2) needs cols 1-2 row 2; col 1 blocked by small placed there. No fit.
		// No valid position for wide. Blocked.
		const items = [
			{ key: "small", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "wide", column: 1, row: 2, columnSpan: 2, rowSpan: 1 },
			{ key: "blocker", column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
		];
		assert.notOk(
			isSwapFeasible(items[0], { column: 1, row: 2 }, items[1], items, 2, 2),
			"1x1 and 2x1 swap blocked when blocker leaves no room for wide item in 2x2 grid",
		);
	});

	QUnit.test("large grid (10x10): items far apart can swap", (assert: Assert) => {
		const items = [
			{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "b", column: 10, row: 10, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 10, row: 10 }, items[1], items, 10, 10),
			"Items at opposite corners of 10x10 grid can swap",
		);
	});

	QUnit.test("single-row grid (6x1): horizontal swap of 1x1 and 2x1", (assert: Assert) => {
		const items = [
			{ key: "small", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "wide", column: 3, row: 1, columnSpan: 2, rowSpan: 1 },
		];
		// Drag small to (3,1). small at (3,1). wide (2x1) needs 2 cols in row 1.
		// Free cells: 1, 2, 5, 6. Nearest to source col 1: (1,1) distance 0. wide at (1,1) spans cols 1-2. Fits.
		assert.ok(
			isSwapFeasible(items[0], { column: 3, row: 1 }, items[1], items, 6, 1),
			"1x1 and 2x1 swap horizontally in single-row grid",
		);
	});

	QUnit.test("single-column grid (1x4): vertical swap of 1x1 and 1x2", (assert: Assert) => {
		const items = [
			{ key: "small", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "tall", column: 1, row: 3, columnSpan: 1, rowSpan: 2 },
		];
		// Drag small to (1,3). small at (1,3). tall (1x2) needs rowSpan 2.
		// Free rows: 1, 2. Nearest to source row 1: (1,1) distance 0. tall at (1,1) spans rows 1-2. Fits.
		assert.ok(
			isSwapFeasible(items[0], { column: 1, row: 3 }, items[1], items, 1, 4),
			"1x1 and 1x2 swap vertically in single-column grid",
		);
	});

	// --- Swap feasibility - span combinations ---

	QUnit.test("2x2 and 2x2 swap (same size)", (assert: Assert) => {
		const items = [
			{ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 2 },
			{ key: "b", column: 3, row: 1, columnSpan: 2, rowSpan: 2 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 3, row: 1 }, items[1], items, 4, 3),
			"Two 2x2 items can swap positions",
		);
	});

	QUnit.test("3x1 and 1x1 swap in a 4x3 grid", (assert: Assert) => {
		const items = [
			{ key: "wide", column: 1, row: 1, columnSpan: 3, rowSpan: 1 },
			{ key: "small", column: 4, row: 1, columnSpan: 1, rowSpan: 1 },
		];
		// Drag wide (3x1) to (4,1); but wide spans cols 4-6, exceeds grid (4 cols). Out of bounds.
		// Try: drag small to (1,1). small at (1,1). wide (3x1) needs 3 cols.
		// Free: cols 2,3,4 row 1. Nearest to source col 4: (2,1) distance 2. wide at (2,1) spans cols 2-4. Fits.
		assert.ok(
			isSwapFeasible(items[1], { column: 1, row: 1 }, items[0], items, 4, 3),
			"1x1 swaps onto 3x1 position; 3x1 finds adjacent space",
		);
	});

	QUnit.test("1x3 and 1x1 swap in a 4x4 grid", (assert: Assert) => {
		const items = [
			{ key: "tall", column: 1, row: 1, columnSpan: 1, rowSpan: 3 },
			{ key: "small", column: 1, row: 4, columnSpan: 1, rowSpan: 1 },
		];
		// Drag small to (1,1). small at (1,1). tall (1x3) needs rowSpan 3.
		// Free: (1,2), (1,3), (1,4). tall at (1,2) spans rows 2-4. Fits.
		assert.ok(
			isSwapFeasible(items[1], { column: 1, row: 1 }, items[0], items, 4, 4),
			"1x1 swaps onto 1x3 position; 1x3 shifts down",
		);
	});

	QUnit.test("2x2 and 1x1 swap where 2x2 must find a non-source position", (assert: Assert) => {
		const items = [
			{ key: "small", column: 3, row: 3, columnSpan: 1, rowSpan: 1 },
			{ key: "big", column: 1, row: 1, columnSpan: 2, rowSpan: 2 },
			{ key: "blocker", column: 3, row: 1, columnSpan: 1, rowSpan: 2 },
		];
		// Drag small to (1,1). small at (1,1). big (2x2) displaced.
		// Filter removes small and big, keeps blocker at (3,1). Add small at (1,1).
		// big (2x2) candidates sorted by distance from source (3,3):
		// maxCol = 4-2+1=3, maxRow = 4-2+1=3 (assume 4x4 grid)
		// Source is (3,3). Nearest: (3,3) d=0; check: big at (3,3) spans (3-4,3-4). blocker at (3,1) no overlap. small at (1,1) no overlap. Fits!
		assert.ok(
			isSwapFeasible(items[0], { column: 1, row: 1 }, items[1], items, 4, 4),
			"2x2 finds non-source position when source is occupied",
		);
	});

	// --- Swap feasibility - crowded grids ---

	QUnit.test(
		"4x3 grid almost full; only one free cell, swap requires exact placement",
		(assert: Assert) => {
			// Fill a 4x3 grid (12 cells) with 10 cells occupied, leaving cells (4,2) and (4,3) free.
			// Actually we need items plus the two swap participants.
			// Grid: 4 cols x 3 rows. Place items to leave minimal free space.
			const items = [
				{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, // swap participant
				{ key: "b", column: 4, row: 3, columnSpan: 1, rowSpan: 1 }, // swap participant
				{ key: "f1", column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "f2", column: 3, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "f3", column: 4, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "f4", column: 1, row: 2, columnSpan: 1, rowSpan: 1 },
				{ key: "f5", column: 2, row: 2, columnSpan: 1, rowSpan: 1 },
				{ key: "f6", column: 3, row: 2, columnSpan: 1, rowSpan: 1 },
				{ key: "f7", column: 1, row: 3, columnSpan: 1, rowSpan: 1 },
				{ key: "f8", column: 2, row: 3, columnSpan: 1, rowSpan: 1 },
				// (3,3) and (4,2) are free; a at (1,1), b at (4,3)
			];
			// Drag a to (4,3). a placed at (4,3). b displaced.
			// After filter: remove a and b. Remaining: f1-f8. Add a at (4,3).
			// Free cells: (1,1) and (4,2) and (3,3). b (1x1) nearest to source (1,1): (1,1) d=0. Fits!
			assert.ok(
				isSwapFeasible(items[0], { column: 4, row: 3 }, items[1], items, 4, 3),
				"Swap works in near-full grid when exactly one position is available near source",
			);
		},
	);

	QUnit.test("displaced 3x1 item fits in vacated row via nearest-fit", (assert: Assert) => {
		// 3x2 grid. wide (3x1) at row 1, small at (1,2).
		// Drag small to (1,1). After removing both and placing small at (1,1):
		// row 2 is entirely free (small vacated it). wide (3x1) fits at (1,2).
		const items = [
			{ key: "small", column: 1, row: 2, columnSpan: 1, rowSpan: 1 },
			{ key: "wide", column: 1, row: 1, columnSpan: 3, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 1, row: 1 }, items[1], items, 3, 2),
			"Swap feasible; wide (3x1) fits at (1,2) after small vacates row 2",
		);
	});

	QUnit.test(
		"two items with a third item between them; swap routes around the blocker",
		(assert: Assert) => {
			// 5x2 grid. a at (1,1), b at (5,1), blocker at (3,1) 1x1.
			// Drag a to (5,1). b (1x1) displaced. Source is (1,1).
			// After removing a and b: blocker at (3,1). Add a at (5,1).
			// b (1x1) nearest to (1,1): (1,1) d=0. Free? Yes. Fits.
			const items = [
				{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "b", column: 5, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "blocker", column: 3, row: 1, columnSpan: 1, rowSpan: 1 },
			];
			assert.ok(
				isSwapFeasible(items[0], { column: 5, row: 1 }, items[1], items, 5, 2),
				"1x1 items swap even with a blocker between them",
			);

			// Now with a wide displaced item that must route around the blocker.
			// a (1x1) at (1,1), wide (2x1) at (4,1), blocker at (2,1) and (3,1).
			// Drag a to (4,1). wide (2x1) needs 2 cols.
			// Source (1,1): wide at (1,1) needs cols 1-2. Col 2 blocked by blocker2. No.
			// Next: (5,1) d=4: wide at (5,1) needs cols 5-6; exceeds 5-col grid. No. Wait, 5 cols: col 5+1=6 > 5. No.
			// (4,1) d=3: a is placed there. No.
			// (1,2) d=2: wide at (1,2) needs cols 1-2 row 2. Free? blocker1 at (2,1) only blocks row 1. Yes, fits!
			const items2 = [
				{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "wide", column: 4, row: 1, columnSpan: 2, rowSpan: 1 },
				{ key: "blocker1", column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "blocker2", column: 3, row: 1, columnSpan: 1, rowSpan: 1 },
			];
			assert.ok(
				isSwapFeasible(items2[0], { column: 4, row: 1 }, items2[1], items2, 5, 2),
				"2x1 displaced item routes around blockers to row 2",
			);
		},
	);

	// --- Swap feasibility - edge positions ---

	QUnit.test("items at grid corners swapping", (assert: Assert) => {
		// 5x5 grid, items at all four corners, swap opposite corners
		const items = [
			{ key: "tl", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "br", column: 5, row: 5, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[0], { column: 5, row: 5 }, items[1], items, 5, 5),
			"Top-left and bottom-right corners swap",
		);

		const items2 = [
			{ key: "tr", column: 5, row: 1, columnSpan: 1, rowSpan: 1 },
			{ key: "bl", column: 1, row: 5, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items2[0], { column: 1, row: 5 }, items2[1], items2, 5, 5),
			"Top-right and bottom-left corners swap",
		);
	});

	QUnit.test(
		"item with max span filling first row swaps with item in last row",
		(assert: Assert) => {
			// 4x3 grid. wide (4x1) fills row 1. small (1x1) at (1,3).
			// Drag small to (1,1). small at (1,1). wide (4x1) needs 4 cols.
			// Only row that can hold 4 cols: any row with cols 1-4 free.
			// Row 1: small at (1,1) occupies col 1. Not all free.
			// Row 2: all free. wide at (1,2) spans cols 1-4 row 2. Fits.
			const items = [
				{ key: "wide", column: 1, row: 1, columnSpan: 4, rowSpan: 1 },
				{ key: "small", column: 1, row: 3, columnSpan: 1, rowSpan: 1 },
			];
			assert.ok(
				isSwapFeasible(items[1], { column: 1, row: 1 }, items[0], items, 4, 3),
				"Full-row item displaced to another row when small item takes its position",
			);
		},
	);

	QUnit.test("item spanning entire column swaps with 1x1", (assert: Assert) => {
		// 3x3 grid. tall (1x3) at (1,1) spans rows 1-3. small (1x1) at (3,3).
		// Drag small to (1,1). small at (1,1). tall (1x3) needs rowSpan 3.
		// Only col that fits: col must have rows 1-3 free. Col 1 has small at (1,1). No.
		// Col 2: all free. tall at (2,1) spans rows 1-3. Fits.
		const items = [
			{ key: "tall", column: 1, row: 1, columnSpan: 1, rowSpan: 3 },
			{ key: "small", column: 3, row: 3, columnSpan: 1, rowSpan: 1 },
		];
		assert.ok(
			isSwapFeasible(items[1], { column: 1, row: 1 }, items[0], items, 3, 3),
			"Full-column item displaced to adjacent column",
		);
	});
}

// --- checkCollision comprehensive ---

QUnit.test("item that exactly fills the grid; fits in empty grid", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.checkCollision(1, 1, 4, 3, 4, 3, []);
	assert.ok(result.fits, "Item spanning entire 4x3 grid fits when empty");
});

QUnit.test("two items that together fill the grid; second collides", (assert: Assert) => {
	// 4x2 grid. First item: 4x1 at row 1. Second item: 4x1 at row 2.
	const items = [createItem({ key: "top", column: 1, row: 1, columnSpan: 4, rowSpan: 1 })];
	const result1 = AdvancedTablarGridHelper.checkCollision(1, 2, 4, 1, 4, 2, items);
	assert.ok(result1.fits, "Second row-spanning item fits below first");

	// Now both present, try to place a third overlapping item
	const bottom = createItem({ key: "bottom", column: 1, row: 2, columnSpan: 4, rowSpan: 1 });
	const items2 = [items[0], bottom];
	const result2 = AdvancedTablarGridHelper.checkCollision(1, 1, 1, 1, 4, 2, items2);
	assert.notOk(result2.fits, "No room left in completely filled grid");
	assert.strictEqual(result2.occupyingItems.length, 1, "Reports the occupying item");
	assert.strictEqual(result2.occupyingItems[0].getKey(), "top", "Correct occupying item key");
	items.forEach((i) => i.destroy());
	bottom.destroy();
});

QUnit.test("self-exclusion: item doesn't collide with itself", (assert: Assert) => {
	const items = [
		createItem({ key: "self", column: 2, row: 2, columnSpan: 2, rowSpan: 2 }),
		createItem({ key: "other", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
	];
	// Without exclusion: collision
	const withoutExclude = AdvancedTablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items);
	assert.notOk(withoutExclude.fits, "Collides without self-exclusion");

	// With self-exclusion: no collision with self, but check position is valid
	const withExclude = AdvancedTablarGridHelper.checkCollision(
		2,
		2,
		1,
		1,
		4,
		3,
		items,
		items[0].getId(),
	);
	assert.ok(withExclude.fits, "No collision when self is excluded");
	items.forEach((i) => i.destroy());
});

QUnit.test("spanning item partially out of bounds; doesn't fit", (assert: Assert) => {
	// 4x3 grid. Item at (3,1) with colSpan 3 would need cols 3,4,5; col 5 exceeds grid.
	const result1 = AdvancedTablarGridHelper.checkCollision(3, 1, 3, 1, 4, 3, []);
	assert.notOk(result1.fits, "colSpan exceeding right boundary doesn't fit");

	// Item at (1,2) with rowSpan 3 would need rows 2,3,4; row 4 exceeds 3-row grid.
	const result2 = AdvancedTablarGridHelper.checkCollision(1, 2, 1, 3, 4, 3, []);
	assert.notOk(result2.fits, "rowSpan exceeding bottom boundary doesn't fit");

	// Both dimensions exceeding
	const result3 = AdvancedTablarGridHelper.checkCollision(4, 3, 2, 2, 4, 3, []);
	assert.notOk(result3.fits, "Both spans exceeding boundaries doesn't fit");
});

QUnit.test("zero or negative positions; doesn't fit", (assert: Assert) => {
	const result1 = AdvancedTablarGridHelper.checkCollision(0, 1, 1, 1, 4, 3, []);
	assert.notOk(result1.fits, "Column 0 doesn't fit (1-based grid)");

	const result2 = AdvancedTablarGridHelper.checkCollision(1, 0, 1, 1, 4, 3, []);
	assert.notOk(result2.fits, "Row 0 doesn't fit (1-based grid)");

	const result3 = AdvancedTablarGridHelper.checkCollision(-1, 1, 1, 1, 4, 3, []);
	assert.notOk(result3.fits, "Negative column doesn't fit");

	const result4 = AdvancedTablarGridHelper.checkCollision(1, -1, 1, 1, 4, 3, []);
	assert.notOk(result4.fits, "Negative row doesn't fit");
});

// ============================================================
// Module: AdvancedTablarGridHelper - calculateDragOffset (comprehensive)
// ============================================================
QUnit.module("AdvancedTablarGridHelper - calculateDragOffset (comprehensive)");

QUnit.test("grab at origin of item (offset 0,0)", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.calculateDragOffset(3, 2, 3, 2);
	assert.strictEqual(r.offsetColumn, 0, "Zero column offset");
	assert.strictEqual(r.offsetRow, 0, "Zero row offset");
});

QUnit.test("grab at offset within multi-span item", (assert: Assert) => {
	// Item at (2,1), user grabs cell (3,2) -- offset is (2-3, 1-2) = (-1, -1)
	const r = AdvancedTablarGridHelper.calculateDragOffset(2, 1, 3, 2);
	assert.strictEqual(r.offsetColumn, -1, "Column offset");
	assert.strictEqual(r.offsetRow, -1, "Row offset");
});

QUnit.test("positive offset when grab is before item origin", (assert: Assert) => {
	// Item at col 3, grab at col 1 -- offset = 3-1 = 2
	const r = AdvancedTablarGridHelper.calculateDragOffset(3, 3, 1, 1);
	assert.strictEqual(r.offsetColumn, 2, "Positive column offset");
	assert.strictEqual(r.offsetRow, 2, "Positive row offset");
});

QUnit.test("large offset for items far from grab point", (assert: Assert) => {
	const r = AdvancedTablarGridHelper.calculateDragOffset(10, 10, 1, 1);
	assert.strictEqual(r.offsetColumn, 9, "Large column offset");
	assert.strictEqual(r.offsetRow, 9, "Large row offset");
});

QUnit.test("mixed positive/negative offsets", (assert: Assert) => {
	// Item at (5,2), grab at (3,4)
	const r = AdvancedTablarGridHelper.calculateDragOffset(5, 2, 3, 4);
	assert.strictEqual(r.offsetColumn, 2, "Positive column offset");
	assert.strictEqual(r.offsetRow, -2, "Negative row offset");
});

// =====================================================================
// findItemAtPhysicalCell
// =====================================================================

// ============================================================
// Module: AdvancedTablarGridHelper - findItemAtPhysicalCell (rotation 0)
// ============================================================
{
	let findItemsR0: AdvancedTablarItem[];

	QUnit.module("AdvancedTablarGridHelper - findItemAtPhysicalCell (rotation 0)", {
		before: () => {
			findItemsR0 = [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }),
				createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
				createItem({ key: "c", column: 1, row: 2, columnSpan: 1, rowSpan: 2 }),
			];
		},
		after: () => {
			findItemsR0.forEach((i) => i.destroy());
		},
	});

	QUnit.test("returns correct item at single cell", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(1, 1, findItemsR0, 4, 4, 0);
		assert.ok(result, "Item found");
		assert.strictEqual(result?.getKey(), "a", "Correct item key");
	});

	QUnit.test("returns undefined for empty cell", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(4, 4, findItemsR0, 4, 4, 0);
		assert.strictEqual(result, undefined, "No item at empty cell");
	});

	QUnit.test("returns spanning item at its origin", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(2, 1, findItemsR0, 4, 4, 0);
		assert.strictEqual(result?.getKey(), "b", "Finds 'b' at its origin");
	});

	QUnit.test("returns spanning item at every cell within its column span", (assert: Assert) => {
		const r1 = AdvancedTablarGridHelper.findItemAtPhysicalCell(2, 1, findItemsR0, 4, 4, 0);
		const r2 = AdvancedTablarGridHelper.findItemAtPhysicalCell(3, 1, findItemsR0, 4, 4, 0);
		assert.strictEqual(r1?.getKey(), "b", "Finds 'b' at (2,1)");
		assert.strictEqual(r2?.getKey(), "b", "Finds 'b' at (3,1)");
	});

	QUnit.test("returns spanning item at every cell within its row span", (assert: Assert) => {
		const r1 = AdvancedTablarGridHelper.findItemAtPhysicalCell(1, 2, findItemsR0, 4, 4, 0);
		const r2 = AdvancedTablarGridHelper.findItemAtPhysicalCell(1, 3, findItemsR0, 4, 4, 0);
		assert.strictEqual(r1?.getKey(), "c", "Finds 'c' at (1,2)");
		assert.strictEqual(r2?.getKey(), "c", "Finds 'c' at (1,3)");
	});
}

// ============================================================
// Module: AdvancedTablarGridHelper - findItemAtPhysicalCell with rotation 90
// ============================================================
{
	let findItemsR90: AdvancedTablarItem[];

	// Item at logical (1,1), columnSpan 2, rowSpan 1, on a 4x4 grid.
	// rotateCoordinates at 90: column = maxRows - row - rowSpan + 2 = 4-1-1+2 = 4,
	// row = column = 1, columnSpan = 1, rowSpan = 2.
	// Physical footprint: cells (4,1) and (4,2).
	QUnit.module("AdvancedTablarGridHelper - findItemAtPhysicalCell with rotation 90", {
		before: () => {
			findItemsR90 = [createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 })];
		},
		after: () => {
			findItemsR90.forEach((i) => i.destroy());
		},
	});

	QUnit.test("finds item at its rotated origin", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(
			4,
			1,
			findItemsR90,
			4,
			4,
			90,
		);
		assert.strictEqual(result?.getKey(), "a", "Item found at rotated origin");
	});

	QUnit.test("finds item at other cells within rotated span", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(
			4,
			2,
			findItemsR90,
			4,
			4,
			90,
		);
		assert.strictEqual(result?.getKey(), "a", "Item found in rotated footprint");
	});

	QUnit.test("returns undefined outside the rotated footprint", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(
			1,
			1,
			findItemsR90,
			4,
			4,
			90,
		);
		assert.strictEqual(result, undefined, "Original logical position is empty");
	});
}

// ============================================================
// Module: AdvancedTablarGridHelper - findItemAtPhysicalCell with rotation 180 and 270
// ============================================================
{
	let findItemsR180: AdvancedTablarItem[];

	QUnit.module("AdvancedTablarGridHelper - findItemAtPhysicalCell with rotation 180 and 270", {
		before: () => {
			findItemsR180 = [
				createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
			];
		},
		after: () => {
			findItemsR180.forEach((i) => i.destroy());
		},
	});

	QUnit.test("rotation 180: finds item at mirrored footprint", (assert: Assert) => {
		// rotateCoordinates at 180: column = 4-1-2+2 = 3, row = 4-1-1+2 = 4
		// Physical footprint: (3,4) and (4,4)
		const r1 = AdvancedTablarGridHelper.findItemAtPhysicalCell(3, 4, findItemsR180, 4, 4, 180);
		const r2 = AdvancedTablarGridHelper.findItemAtPhysicalCell(4, 4, findItemsR180, 4, 4, 180);
		assert.strictEqual(r1?.getKey(), "a", "Found at (3,4)");
		assert.strictEqual(r2?.getKey(), "a", "Found at (4,4)");
	});

	QUnit.test("rotation 180: returns undefined outside footprint", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(
			1,
			1,
			findItemsR180,
			4,
			4,
			180,
		);
		assert.strictEqual(result, undefined, "Empty at original corner");
	});

	QUnit.test("rotation 270: finds item at rotated footprint", (assert: Assert) => {
		// rotateCoordinates at 270: column = row = 1, row = 4-1-2+2 = 3
		// columnSpan = rowSpan = 1, rowSpan = columnSpan = 2
		// Physical footprint: (1,3) and (1,4)
		const r1 = AdvancedTablarGridHelper.findItemAtPhysicalCell(1, 3, findItemsR180, 4, 4, 270);
		const r2 = AdvancedTablarGridHelper.findItemAtPhysicalCell(1, 4, findItemsR180, 4, 4, 270);
		assert.strictEqual(r1?.getKey(), "a", "Found at (1,3)");
		assert.strictEqual(r2?.getKey(), "a", "Found at (1,4)");
	});

	QUnit.test("rotation 270: returns undefined outside footprint", (assert: Assert) => {
		const result = AdvancedTablarGridHelper.findItemAtPhysicalCell(
			2,
			2,
			findItemsR180,
			4,
			4,
			270,
		);
		assert.strictEqual(result, undefined, "Empty outside rotated span");
	});
}

// =====================================================================
// mapPhysicalToLogical
// =====================================================================

// ============================================================
// Module: AdvancedTablarGridHelper - mapPhysicalToLogical roundtrip
// ============================================================
QUnit.module("AdvancedTablarGridHelper - mapPhysicalToLogical roundtrip");

// Roundtrip: map a physical (col,row) to logical, then rotateCoordinates
// the logical back (with span 1,1) should return the original physical
// position.
const roundtripMaxColumns = 4;
const roundtripMaxRows = 4;

const roundtrip = (physicalCol: number, physicalRow: number, rotation: number) => {
	const logical = AdvancedTablarGridHelper.mapPhysicalToLogical(
		physicalCol,
		physicalRow,
		roundtripMaxColumns,
		roundtripMaxRows,
		rotation,
	);
	const rotated = AdvancedTablarGridHelper.rotateCoordinates(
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

QUnit.test("rotation 0 roundtrip for all cells", (assert: Assert) => {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 0);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 0`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 0`);
		}
	}
});

QUnit.test("rotation 90 roundtrip for all cells", (assert: Assert) => {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 90);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 90`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 90`);
		}
	}
});

QUnit.test("rotation 180 roundtrip for all cells", (assert: Assert) => {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 180);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 180`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 180`);
		}
	}
});

QUnit.test("rotation 270 roundtrip for all cells", (assert: Assert) => {
	for (let c = 1; c <= roundtripMaxColumns; c++) {
		for (let r = 1; r <= roundtripMaxRows; r++) {
			const back = roundtrip(c, r, 270);
			assert.strictEqual(back.column, c, `col ${c},${r} @ 270`);
			assert.strictEqual(back.row, r, `row ${c},${r} @ 270`);
		}
	}
});

// ============================================================
// Module: AdvancedTablarGridHelper - mapPhysicalToLogical edge cases
// ============================================================
QUnit.module("AdvancedTablarGridHelper - mapPhysicalToLogical edge cases");

QUnit.test("corners of the grid at rotation 0", (assert: Assert) => {
	const tl = AdvancedTablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 0);
	assert.deepEqual(tl, { column: 1, row: 1 }, "Top-left");
	const br = AdvancedTablarGridHelper.mapPhysicalToLogical(4, 3, 4, 3, 0);
	assert.deepEqual(br, { column: 4, row: 3 }, "Bottom-right");
});

QUnit.test("corners of the grid at rotation 180", (assert: Assert) => {
	const tl = AdvancedTablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 180);
	assert.deepEqual(tl, { column: 4, row: 3 }, "Top-left mirrored");
	const br = AdvancedTablarGridHelper.mapPhysicalToLogical(4, 3, 4, 3, 180);
	assert.deepEqual(br, { column: 1, row: 1 }, "Bottom-right mirrored");
});

QUnit.test("corners of the grid at rotation 90", (assert: Assert) => {
	// At 90, physical (1,1) -> logical column = physicalRow = 1,
	// row = maxRows - physicalCol + 1 = 3.
	const tl = AdvancedTablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 90);
	assert.deepEqual(tl, { column: 1, row: 3 }, "Top-left at 90");
});

QUnit.test("corners of the grid at rotation 270", (assert: Assert) => {
	// At 270, physical (1,1) -> logical column = maxColumns - physicalRow + 1 = 4,
	// row = physicalCol = 1.
	const tl = AdvancedTablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 270);
	assert.deepEqual(tl, { column: 4, row: 1 }, "Top-left at 270");
});

QUnit.test("1x1 grid: all rotations map (1,1) to (1,1)", (assert: Assert) => {
	for (const rotation of [0, 90, 180, 270]) {
		const result = AdvancedTablarGridHelper.mapPhysicalToLogical(1, 1, 1, 1, rotation);
		assert.deepEqual(result, { column: 1, row: 1 }, `1x1 grid at rotation ${rotation}`);
	}
});

// ============================================================
// Module: AdvancedTablarGridHelper - duplicate-key identity
// ============================================================
QUnit.module("AdvancedTablarGridHelper - duplicate-key identity");

QUnit.test("items with duplicate keys are distinguished by id", (assert: Assert) => {
	const item1 = createItem({ key: "same", column: 1, row: 1 });
	const item2 = createItem({ key: "same", column: 2, row: 1 });
	const result = AdvancedTablarGridHelper.checkCollision(
		1,
		1,
		1,
		1,
		4,
		3,
		[item1, item2],
		item1.getId(),
	);
	assert.ok(result.fits, "Excludes only item1 by id, not both by key");
	assert.strictEqual(
		result.occupyingItems.length,
		0,
		"No occupying items when self excluded by id",
	);
	item1.destroy();
	item2.destroy();
});

// ============================================================
// Module: AdvancedTablarGridHelper - findNearestFreePosition
// ============================================================
let nearestFitCleanup: AdvancedTablarItem[] = [];

QUnit.module("AdvancedTablarGridHelper - findNearestFreePosition", {
	afterEach: () => {
		nearestFitCleanup.forEach((i) => i.destroy());
		nearestFitCleanup = [];
	},
});

QUnit.test("returns source position when it is free", (assert: Assert) => {
	const moving = createItem({ column: 2, row: 2, columnSpan: 1, rowSpan: 1 });
	nearestFitCleanup.push(moving);
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 4,
		maxRows: 3,
		existingItems: [moving],
		excludeIds: [moving.getId()],
	});
	assert.deepEqual(result, { column: 2, row: 2 }, "Source is free -> returned as-is");
});

QUnit.test("returns nearest-by-Manhattan when source is blocked", (assert: Assert) => {
	const moving = createItem({ column: 2, row: 2 });
	const blocker = createItem({ column: 2, row: 2, columnSpan: 1, rowSpan: 1 });
	nearestFitCleanup.push(moving, blocker);
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 4,
		maxRows: 3,
		existingItems: [blocker],
		excludeIds: [moving.getId()],
	});
	assert.ok(result, "Found a position");
	const dist = Math.abs(result!.column - 2) + Math.abs(result!.row - 2);
	assert.strictEqual(dist, 1, "Distance 1 from source");
});

QUnit.test("respects multiple excludeIds", (assert: Assert) => {
	const a = createItem({ column: 1, row: 1 });
	const b = createItem({ column: 2, row: 1 });
	nearestFitCleanup.push(a, b);
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 4,
		maxRows: 3,
		existingItems: [a, b],
		excludeIds: [a.getId(), b.getId()],
	});
	assert.deepEqual(result, { column: 1, row: 1 }, "All excludes respected");
});

QUnit.test("respects extraBlockers (dragged at target)", (assert: Assert) => {
	const moving = createItem({ column: 1, row: 1 });
	nearestFitCleanup.push(moving);
	const extra = { column: 1, row: 1, columnSpan: 1, rowSpan: 1 };
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 4,
		maxRows: 3,
		existingItems: [moving],
		excludeIds: [moving.getId()],
		extraBlockers: [extra],
	});
	assert.ok(result, "Found a position");
	assert.notDeepEqual(result, { column: 1, row: 1 }, "Extra blocker rejected source");
	const dist = Math.abs(result!.column - 1) + Math.abs(result!.row - 1);
	assert.strictEqual(dist, 1, "Shifted by distance 1");
});

QUnit.test("returns null when no free position exists", (assert: Assert) => {
	const moving = createItem({ column: 1, row: 1 });
	const fill1 = createItem({ column: 2, row: 1 });
	const fill2 = createItem({ column: 1, row: 2 });
	const fill3 = createItem({ column: 2, row: 2 });
	nearestFitCleanup.push(moving, fill1, fill2, fill3);
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 2,
		maxRows: 2,
		existingItems: [moving, fill1, fill2, fill3],
		excludeIds: [moving.getId()],
		extraBlockers: [{ column: 1, row: 1, columnSpan: 1, rowSpan: 1 }],
	});
	assert.strictEqual(result, null, "No free position -> null");
});

QUnit.test("boundary: full-grid span has exactly one position", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 3,
		rowSpan: 2,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 2,
		existingItems: [],
		excludeIds: [],
	});
	assert.deepEqual(result, { column: 1, row: 1 }, "Only (1,1) valid for full-grid span");
});

QUnit.test("returns null when item span exceeds grid", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 5,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 2,
		existingItems: [],
		excludeIds: [],
	});
	assert.strictEqual(result, null, "Span > grid -> null");
});

QUnit.test(
	"axis bias: vertical drag prefers same-column opposite-direction candidate",
	(assert: Assert) => {
		// 3x3 grid. Source (2,2) blocked via extraBlocker. Drag down (deltaRow=+1).
		// Axis-biased should prefer a same-column-above slot (tier 0).
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 1,
			rowSpan: 1,
			sourceCol: 2,
			sourceRow: 2,
			maxColumns: 3,
			maxRows: 3,
			existingItems: [],
			excludeIds: [],
			extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
			axisHint: { deltaCol: 0, deltaRow: 1 },
		});
		assert.deepEqual(result, { column: 2, row: 1 }, "Same column, opposite direction wins");
	},
);

QUnit.test("axis bias: horizontal drag prefers same-row opposite-direction", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 1, deltaRow: 0 },
	});
	assert.deepEqual(result, { column: 1, row: 2 }, "Same row, opposite direction wins");
});

QUnit.test(
	"axis bias: falls back to nearest off-axis when same-axis opposite blocked",
	(assert: Assert) => {
		const cleanup: AdvancedTablarItem[] = [];
		try {
			// Source (2,2) blocked, on-axis opposite (2,1) also blocked. Drag down.
			// No tier 1 for "same-col same-direction"; Manhattan nearest wins.
			const blocker = createItem({ column: 2, row: 1 });
			cleanup.push(blocker);
			const result = AdvancedTablarGridHelper.findNearestFreePosition({
				columnSpan: 1,
				rowSpan: 1,
				sourceCol: 2,
				sourceRow: 2,
				maxColumns: 3,
				maxRows: 3,
				existingItems: [blocker],
				excludeIds: [],
				extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
				axisHint: { deltaCol: 0, deltaRow: 1 },
			});
			assert.ok(result, "Found a fallback");
			const dist = Math.abs(result!.column - 2) + Math.abs(result!.row - 2);
			assert.strictEqual(dist, 1, "Nearest by Manhattan (dist 1)");
			assert.notDeepEqual(
				result,
				{ column: 2, row: 3 },
				"Same-column same-direction does not win by tier",
			);
		} finally {
			cleanup.forEach((i) => i.destroy());
		}
	},
);

QUnit.test("axis bias: zero hint behaves like no hint", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: 0 },
	});
	assert.ok(result, "Found a slot");
	const dist = Math.abs(result!.column - 2) + Math.abs(result!.row - 2);
	assert.strictEqual(dist, 1, "Zero-delta hint degenerates to Manhattan nearest");
});

QUnit.test(
	"axis bias: exactly-diagonal drag has no dominant axis (Manhattan fallback)",
	(assert: Assert) => {
		// When |dx| === |dy|, neither axis is dominant. Algorithm drops the bias
		// and uses pure Manhattan. Pick one of four dist-1 candidates.
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 1,
			rowSpan: 1,
			sourceCol: 2,
			sourceRow: 2,
			maxColumns: 3,
			maxRows: 3,
			existingItems: [],
			excludeIds: [],
			extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
			axisHint: { deltaCol: 1, deltaRow: 1 },
		});
		assert.ok(result, "Found a slot");
		const dist = Math.abs(result!.column - 2) + Math.abs(result!.row - 2);
		assert.strictEqual(dist, 1, "Nearest by Manhattan");
	},
);

QUnit.test("axis bias: dominantly horizontal diagonal uses horizontal bias", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 3, deltaRow: 1 },
	});
	assert.deepEqual(result, { column: 1, row: 2 }, "Dominant horizontal drag picks row bias");
});

QUnit.test("axis bias: dominantly vertical diagonal uses vertical bias", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 1, deltaRow: 3 },
	});
	assert.deepEqual(result, { column: 2, row: 1 }, "Dominant vertical drag picks column bias");
});

QUnit.test("axis bias: drag up prefers same column going down (opposite)", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: -1 },
	});
	assert.deepEqual(result, { column: 2, row: 3 }, "Drag up -> displaced moves down");
});

QUnit.test("axis bias: drag left prefers same row going right (opposite)", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: -1, deltaRow: 0 },
	});
	assert.deepEqual(result, { column: 3, row: 2 }, "Drag left -> displaced moves right");
});

QUnit.test("axis bias: drag down-right diagonal, both dominant axes checked", (assert: Assert) => {
	// Strongly down-right (deltaCol=1, deltaRow=2). Vertical wins since |dr| > |dc|.
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 1, deltaRow: 2 },
	});
	assert.deepEqual(result, { column: 2, row: 1 }, "Vertical-dominant diagonal picks col bias");
});

QUnit.test(
	"axis bias: drag up-left diagonal (both negative), horizontal-dominant",
	(assert: Assert) => {
		// deltaCol=-3, deltaRow=-1. Horizontal wins. Opposite of -3 is +col -> (3,2).
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 1,
			rowSpan: 1,
			sourceCol: 2,
			sourceRow: 2,
			maxColumns: 3,
			maxRows: 3,
			existingItems: [],
			excludeIds: [],
			extraBlockers: [{ column: 2, row: 2, columnSpan: 1, rowSpan: 1 }],
			axisHint: { deltaCol: -3, deltaRow: -1 },
		});
		assert.deepEqual(
			result,
			{ column: 3, row: 2 },
			"Drag up-left -> displaced goes right (row bias)",
		);
	},
);

// ---------------------------------------------------------------------------
// Degenerate and edge-case grids
// ---------------------------------------------------------------------------

QUnit.test("degenerate: 0x0 grid returns null", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 0,
		maxRows: 0,
		existingItems: [],
		excludeIds: [],
	});
	assert.strictEqual(result, null, "Empty grid yields no candidates");
});

QUnit.test("degenerate: grid smaller than item span returns null", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 3,
		rowSpan: 3,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 2,
		maxRows: 2,
		existingItems: [],
		excludeIds: [],
	});
	assert.strictEqual(result, null, "Item exceeds grid in both dimensions");
});

QUnit.test("edge: 1x1 grid with 1x1 item", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 1,
		maxRows: 1,
		existingItems: [],
		excludeIds: [],
	});
	assert.deepEqual(result, { column: 1, row: 1 }, "Single-cell grid");
});

QUnit.test("edge: 1-row grid with horizontal drag", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 3,
		sourceRow: 1,
		maxColumns: 5,
		maxRows: 1,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 3, row: 1, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 1, deltaRow: 0 },
	});
	assert.deepEqual(result, { column: 2, row: 1 }, "Horizontal bias in single-row grid");
});

QUnit.test("edge: 1-column grid with vertical drag", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 3,
		maxColumns: 1,
		maxRows: 5,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 1, row: 3, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: 1 },
	});
	assert.deepEqual(result, { column: 1, row: 2 }, "Vertical bias in single-column grid");
});

QUnit.test("edge: wide item in narrow tall grid shifts along column", (assert: Assert) => {
	// 2 cols x 4 rows, 2x1 item. Source (1,2) blocked, drag down.
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 2,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 2,
		maxColumns: 2,
		maxRows: 4,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 1, row: 2, columnSpan: 2, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: 1 },
	});
	assert.deepEqual(result, { column: 1, row: 1 }, "Shifts up within sole track");
});

QUnit.test("edge: large grid with large item fits at source", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 5,
		rowSpan: 5,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 10,
		maxRows: 10,
		existingItems: [],
		excludeIds: [],
	});
	assert.deepEqual(result, { column: 1, row: 1 }, "5x5 in 10x10 at origin");
});

QUnit.test("edge: large grid, column heavily blocked - off-axis fallback", (assert: Assert) => {
	const cleanup: AdvancedTablarItem[] = [];
	try {
		const blockers: AdvancedTablarItem[] = [];
		for (const r of [1, 2, 3, 5, 6, 7, 8]) {
			const b = createItem({ column: 4, row: r, columnSpan: 1, rowSpan: 1 });
			blockers.push(b);
			cleanup.push(b);
		}
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 1,
			rowSpan: 1,
			sourceCol: 4,
			sourceRow: 4,
			maxColumns: 8,
			maxRows: 8,
			existingItems: blockers,
			excludeIds: [],
			extraBlockers: [{ column: 4, row: 4, columnSpan: 1, rowSpan: 1 }],
			axisHint: { deltaCol: 0, deltaRow: 1 },
		});
		assert.ok(result, "Found off-axis fallback");
		const dist = Math.abs(result!.column - 4) + Math.abs(result!.row - 4);
		assert.strictEqual(dist, 1, "Nearest off-axis candidate");
	} finally {
		cleanup.forEach((i) => i.destroy());
	}
});

QUnit.test("edge: full-width item in narrow grid finds only valid row", (assert: Assert) => {
	// 4 cols x 2 rows, 4x1 item. Source (1,1) blocked; only (1,2) remains.
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 4,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 4,
		maxRows: 2,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 1, row: 1, columnSpan: 4, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: 1 },
	});
	assert.deepEqual(result, { column: 1, row: 2 }, "Only valid slot");
});

QUnit.test("edge: source outside grid bounds clamps to nearest corner", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 99,
		sourceRow: 99,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
	});
	assert.deepEqual(result, { column: 3, row: 3 }, "Algorithm clamps via distance metric");
});

QUnit.test("edge: negative span treated as out-of-bounds (null)", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: -1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
	});
	assert.strictEqual(result, null, "Negative span produces no valid positions");
});

QUnit.test("edge: zero span returns null", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 0,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
	});
	assert.strictEqual(result, null, "Zero column span rejected");
	const result2 = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 0,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
	});
	assert.strictEqual(result2, null, "Zero row span rejected");
});

// ---------------------------------------------------------------------------
// Boundary checks; source at grid corners and edges
// ---------------------------------------------------------------------------

QUnit.test("boundary: source at top-left corner, drag down", (assert: Assert) => {
	// Source (1,1) blocked. Tier 0 requires dr <= 0; only source qualifies (blocked).
	// Fall back to Manhattan nearest, dist 1.
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 1, row: 1, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: 1 },
	});
	assert.ok(result, "Found a fallback");
	const tlDist = Math.abs(result!.column - 1) + Math.abs(result!.row - 1);
	assert.strictEqual(tlDist, 1, "Nearest by Manhattan (dist-1 slot)");
});

QUnit.test(
	"boundary: source at bottom-right, drag up-left - Manhattan fallback",
	(assert: Assert) => {
		// Exactly-diagonal drag, so axis bias is suppressed; pure Manhattan.
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 1,
			rowSpan: 1,
			sourceCol: 3,
			sourceRow: 3,
			maxColumns: 3,
			maxRows: 3,
			existingItems: [],
			excludeIds: [],
			extraBlockers: [{ column: 3, row: 3, columnSpan: 1, rowSpan: 1 }],
			axisHint: { deltaCol: -1, deltaRow: -1 },
		});
		assert.ok(result, "Found a fallback");
		const dist = Math.abs(result!.column - 3) + Math.abs(result!.row - 3);
		assert.strictEqual(dist, 1, "Nearest by Manhattan");
	},
);

QUnit.test("boundary: source on top edge, drag up (forces off-axis fallback)", (assert: Assert) => {
	// Drag up (deltaRow=-1), candidate (2,2) has dr=+1 opposite direction. Tier 0.
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 1,
		rowSpan: 1,
		sourceCol: 2,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 2, row: 1, columnSpan: 1, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: -1 },
	});
	assert.deepEqual(result, { column: 2, row: 2 }, "Top edge drag up, displaced moves down");
});

QUnit.test("boundary: item span fills full width, forced to axial shift", (assert: Assert) => {
	// 3x3 grid, 3x1 item. Only col 1 valid. Source (1,2) blocked, drag down.
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 3,
		rowSpan: 1,
		sourceCol: 1,
		sourceRow: 2,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
		extraBlockers: [{ column: 1, row: 2, columnSpan: 3, rowSpan: 1 }],
		axisHint: { deltaCol: 0, deltaRow: 1 },
	});
	assert.deepEqual(
		result,
		{ column: 1, row: 1 },
		"Full-width item shifts up in lone column track",
	);
});

QUnit.test("boundary: 2x2 item in 3x3 grid, source at corner", (assert: Assert) => {
	const result = AdvancedTablarGridHelper.findNearestFreePosition({
		columnSpan: 2,
		rowSpan: 2,
		sourceCol: 1,
		sourceRow: 1,
		maxColumns: 3,
		maxRows: 3,
		existingItems: [],
		excludeIds: [],
	});
	assert.deepEqual(result, { column: 1, row: 1 }, "Returns source when free");
});

QUnit.test(
	"boundary: 2x2 item, source blocked, drag right - Manhattan fallback",
	(assert: Assert) => {
		// 4x4 grid, 2x2 item. Source (1,1) blocked via 2x2 extra rect.
		// Tier 0 (same-row, toward source) impossible at col 1 (leftmost).
		// Fall back to Manhattan nearest.
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 2,
			rowSpan: 2,
			sourceCol: 1,
			sourceRow: 1,
			maxColumns: 4,
			maxRows: 4,
			existingItems: [],
			excludeIds: [],
			extraBlockers: [{ column: 1, row: 1, columnSpan: 2, rowSpan: 2 }],
			axisHint: { deltaCol: 1, deltaRow: 0 },
		});
		assert.ok(result, "Found a fallback");
		const dist = Math.abs(result!.column - 1) + Math.abs(result!.row - 1);
		assert.strictEqual(dist, 2, "Nearest valid 2x2 position by Manhattan");
	},
);

QUnit.test(
	"boundary: source row equals candidate row (dr=0) under vertical drag",
	(assert: Assert) => {
		// Verifies the `dr === 0 || ...` short-circuit in the towardSource check.
		// Math.sign(0) returns 0; the OR ensures dr=0 candidates are tier 0
		// without falling through to a sign comparison that would yield 0 !== sign.
		// Source (3,3) free, drag down. Source itself qualifies as tier 0
		// (same col, dr === 0). Algorithm returns source at distance 0.
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 1,
			rowSpan: 1,
			sourceCol: 3,
			sourceRow: 3,
			maxColumns: 5,
			maxRows: 5,
			existingItems: [],
			excludeIds: [],
			axisHint: { deltaCol: 0, deltaRow: 1 },
		});
		assert.deepEqual(result, { column: 3, row: 3 }, "Source row (dr=0) is tier 0 winner");
	},
);

QUnit.test(
	"boundary: very large item span (1x20) on 25x25 grid scales correctly",
	(assert: Assert) => {
		// Direct helper test of the pure search behavior at scale.
		// 1x20 item rotated to 20x1, source (16,1). Nearest valid 20x1 slot:
		// col 1..6, row 1..25. (6,1) is dist 10 from source. The helper itself
		// has no cap; the cap is enforced at the AdvancedTablar level. Helper should
		// just return the nearest slot regardless of distance.
		const result = AdvancedTablarGridHelper.findNearestFreePosition({
			columnSpan: 20,
			rowSpan: 1,
			sourceCol: 16,
			sourceRow: 1,
			maxColumns: 25,
			maxRows: 25,
			existingItems: [],
			excludeIds: [],
		});
		assert.deepEqual(result, { column: 6, row: 1 }, "Nearest 20x1 slot");
		const dist = Math.abs(result!.column - 16) + Math.abs(result!.row - 1);
		assert.strictEqual(dist, 10, "Distance 10 from source");
	},
);

// ============================================================
// Module: AdvancedTablarGridHelper - findMultiItemDisplacement
// ============================================================
QUnit.module("AdvancedTablarGridHelper - findMultiItemDisplacement");

QUnit.test("Strict: two 1x1s tile exactly into 2x1 source area", (assert: Assert) => {
	// Dragged 2x1 from (1,1) drops onto (3,1). Two 1x1s currently at (3,1) and (4,1)
	// must be displaced. In Strict mode they can only go to the dragged source area,
	// which is a 2x1 at (1,1); exactly the right shape.
	const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
	const a = createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 1 });
	const b = createItem({ key: "b", column: 4, row: 1, columnSpan: 1, rowSpan: 1 });
	const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
		draggedNewRect: { column: 3, row: 1, columnSpan: 2, rowSpan: 1 },
		draggedSourceRect: { column: 1, row: 1, columnSpan: 2, rowSpan: 1 },
		occupyingItems: [a, b],
		maxColumns: 4,
		maxRows: 2,
		allItems: [draggedItem, a, b],
		draggedItemId: draggedItem.getId(),
		placementMode: "Strict",
	});
	assert.ok(result, "Should find a placement");
	assert.strictEqual(result!.length, 2, "Two placements");
	// Placements are returned in occupyingItems order (a, b).
	assert.strictEqual(result![0].item.getId(), a.getId(), "First placement for a");
	assert.strictEqual(result![1].item.getId(), b.getId(), "Second placement for b");
	// Both end up in the 2x1 source area (cols 1..2, row 1).
	const cells = new Set(result!.map((p) => `${p.column},${p.row}`));
	assert.strictEqual(cells.size, 2, "Placements do not overlap");
	for (const p of result!) {
		assert.ok(p.column >= 1 && p.column <= 2, `${p.item.getId()} col inside source`);
		assert.strictEqual(p.row, 1, `${p.item.getId()} row inside source`);
	}
});

QUnit.test(
	"Strict: in-place rotation excludes the dragged item's new footprint from tile candidates",
	(assert: Assert) => {
		// In-place rotation: 3x1 dragged at (1,1) rotates to 1x3 at (1,1).
		// Source rect (1,1)-(3,1) and new rect (1,1)-(1,3) overlap at cell
		// (1,1). Two 1x1 occupants must be displaced; only (2,1) and (3,1)
		// are valid because the dragged item now occupies (1,1). Without
		// the new-rect exclusion, tile would greedily pick (1,1) first and
		// place a displaced item directly under the dragged footprint.
		const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 3, rowSpan: 1 });
		const a = createItem({ key: "a", column: 1, row: 2, columnSpan: 1, rowSpan: 1 });
		const b = createItem({ key: "b", column: 1, row: 3, columnSpan: 1, rowSpan: 1 });
		const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
			// New = post-rotation 1x3 footprint anchored at (1,1).
			draggedNewRect: { column: 1, row: 1, columnSpan: 1, rowSpan: 3 },
			// Source = pre-rotation 3x1 footprint anchored at (1,1).
			draggedSourceRect: { column: 1, row: 1, columnSpan: 3, rowSpan: 1 },
			occupyingItems: [a, b],
			maxColumns: 4,
			maxRows: 3,
			allItems: [draggedItem, a, b],
			draggedItemId: draggedItem.getId(),
			placementMode: "Strict",
		});
		assert.ok(result, "Should find a placement");
		assert.strictEqual(result!.length, 2, "Two placements");
		const cells = new Set(result!.map((p) => `${p.column},${p.row}`));
		assert.deepEqual(
			Array.from(cells).sort(),
			["2,1", "3,1"],
			"Both occupants tile into the source cells (2,1) and (3,1); never into (1,1)",
		);
	},
);

QUnit.test(
	"Strict: returns null when displaced items cannot tile into source",
	(assert: Assert) => {
		// Dragged 4x1 at (1,1) drops onto row 2 and hits two 2x2 items. Source area
		// is only 1 row tall → 2x2 items cannot fit. Strict blocks.
		const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 4, rowSpan: 1 });
		const a = createItem({ key: "a", column: 1, row: 2, columnSpan: 2, rowSpan: 2 });
		const b = createItem({ key: "b", column: 3, row: 2, columnSpan: 2, rowSpan: 2 });
		const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
			draggedNewRect: { column: 1, row: 2, columnSpan: 4, rowSpan: 1 },
			draggedSourceRect: { column: 1, row: 1, columnSpan: 4, rowSpan: 1 },
			occupyingItems: [a, b],
			maxColumns: 4,
			maxRows: 3,
			allItems: [draggedItem, a, b],
			draggedItemId: draggedItem.getId(),
			placementMode: "Strict",
		});
		assert.strictEqual(result, null, "Strict blocks when items don't tile into source");
	},
);

QUnit.test("NearestFit: greedy places two items in free cells", (assert: Assert) => {
	// 4-col, 2-row grid. Dragged 2x1 at (1,1) drops onto (3,1); occupies (3,1)+(4,1).
	// Displaced a (1x1 at 3,1) and b (1x1 at 4,1). Source area (1x2 at 1,1) is free
	// after dragged leaves; both displaced items can land there.
	const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 2, rowSpan: 1 });
	const a = createItem({ key: "a", column: 3, row: 1, columnSpan: 1, rowSpan: 1 });
	const b = createItem({ key: "b", column: 4, row: 1, columnSpan: 1, rowSpan: 1 });
	const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
		draggedNewRect: { column: 3, row: 1, columnSpan: 2, rowSpan: 1 },
		draggedSourceRect: { column: 1, row: 1, columnSpan: 2, rowSpan: 1 },
		occupyingItems: [a, b],
		maxColumns: 4,
		maxRows: 2,
		allItems: [draggedItem, a, b],
		draggedItemId: draggedItem.getId(),
		placementMode: "NearestFit",
	});
	assert.ok(result, "Placement found");
	assert.strictEqual(result!.length, 2, "Two placements");
	const positions = result!.map((p) => `${p.column},${p.row}`).sort();
	assert.deepEqual(positions, ["1,1", "2,1"], "Both fall into vacated source");
});

QUnit.test("NearestFit: atomic failure when one item has no valid slot", (assert: Assert) => {
	// 3x1 grid, fully occupied except the source. Dragged 1x1 at (1,1) drops onto
	// (2,1). Displaced items: a (1x1 at 2,1), b (1x1 at 3,1). After dragged leaves
	// (1,1), only one cell is free; but two items need homes. Should return null.
	const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
	const a = createItem({ key: "a", column: 2, row: 1, columnSpan: 1, rowSpan: 1 });
	const b = createItem({ key: "b", column: 3, row: 1, columnSpan: 1, rowSpan: 1 });
	// Second pseudo-dragged for "hits 2 cells" illusion not needed: define the
	// new rect as 1x2 so occupyingItems [a, b] are both inside it. But grid is
	// 3x1, so a 1x2 rect would be out of bounds. Use 3x1 grid with draggedNewRect
	// spanning cols 2-3 as 2x1 and dragged itself as 1x1 for simplicity.
	const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
		draggedNewRect: { column: 2, row: 1, columnSpan: 2, rowSpan: 1 },
		draggedSourceRect: { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
		occupyingItems: [a, b],
		maxColumns: 3,
		maxRows: 1,
		allItems: [draggedItem, a, b],
		draggedItemId: draggedItem.getId(),
		placementMode: "NearestFit",
	});
	assert.strictEqual(result, null, "No valid assignment → null");
});

QUnit.test("NearestFit: state cap prevents runaway on pathological input", (assert: Assert) => {
	// 1-row grid filled end to end: dragged 1x1 at (1,1), 7 other items at cols 2..8.
	// Moving dragged onto the whole row (8x1 rect) forces the algorithm to search
	// for placements for 7 items in a grid with no empty cells;3^7 = 2187 naive
	// branches. The 50-state cap must keep this fast and deterministic.
	const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
	const occupying: AdvancedTablarItem[] = [];
	for (let i = 0; i < 7; i++) {
		occupying.push(
			createItem({
				key: `o${i}`,
				column: 2 + i,
				row: 1,
				columnSpan: 1,
				rowSpan: 1,
			}),
		);
	}
	const start = Date.now();
	const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
		draggedNewRect: { column: 1, row: 1, columnSpan: 8, rowSpan: 1 },
		draggedSourceRect: { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
		occupyingItems: occupying,
		maxColumns: 8,
		maxRows: 1,
		allItems: [draggedItem, ...occupying],
		draggedItemId: draggedItem.getId(),
		placementMode: "NearestFit",
	});
	const duration = Date.now() - start;
	assert.strictEqual(result, null, "No valid assignment (grid too full)");
	// Generous budget: the state cap keeps real runtime well under 50ms, but CI
	// runners vary. Any regression that disables the cap would blow past seconds.
	assert.ok(duration < 2000, `Completed within 2000ms (actual: ${duration}ms)`);
});

QUnit.test("occupyingItems empty → returns empty array", (assert: Assert) => {
	const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
	const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
		draggedNewRect: { column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
		draggedSourceRect: { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
		occupyingItems: [],
		maxColumns: 3,
		maxRows: 3,
		allItems: [draggedItem],
		draggedItemId: draggedItem.getId(),
		placementMode: "NearestFit",
	});
	assert.deepEqual(result, [], "Empty placement for empty input");
});

QUnit.test(
	"regression: N=1 swap where dragged is 2x1 adjacent to displaced 1x1 does NOT land displaced inside dragged new rect",
	(assert: Assert) => {
		// User repro: item3 1x1 at (1,1), item6 2x1 at (2,1). Drag item6 left one
		// cell: new rect is (1,1)..(2,1), overlapping item6's own source at col 2.
		// Item 3 must NOT be placed inside the new rect (cols 1-2 row 1); the
		// extraBlockers check must catch that.
		const item3 = createItem({ key: "item3", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
		const item6 = createItem({ key: "item6", column: 2, row: 1, columnSpan: 2, rowSpan: 1 });
		const item1 = createItem({ key: "item1", column: 1, row: 3, columnSpan: 2, rowSpan: 1 });
		const item2 = createItem({ key: "item2", column: 3, row: 2, columnSpan: 1, rowSpan: 2 });
		const item4 = createItem({ key: "item4", column: 1, row: 2, columnSpan: 1, rowSpan: 1 });
		const item5 = createItem({ key: "item5", column: 2, row: 2, columnSpan: 1, rowSpan: 1 });
		const item7 = createItem({ key: "item7", column: 4, row: 2, columnSpan: 1, rowSpan: 2 });

		const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
			draggedNewRect: { column: 1, row: 1, columnSpan: 2, rowSpan: 1 },
			draggedSourceRect: { column: 2, row: 1, columnSpan: 2, rowSpan: 1 },
			occupyingItems: [item3],
			maxColumns: 4,
			maxRows: 3,
			allItems: [item1, item2, item3, item4, item5, item6, item7],
			draggedItemId: item6.getId(),
			placementMode: "NearestFit",
		});

		assert.ok(result, "Placement found");
		assert.strictEqual(result!.length, 1, "One placement for item3");
		const p = result![0];
		assert.strictEqual(p.item.getKey(), "item3", "Placement is for item3");
		const insideDraggedRect = p.column >= 1 && p.column <= 2 && p.row === 1;
		assert.notOk(
			insideDraggedRect,
			`item3 must not land inside dragged new rect (got col=${p.column}, row=${p.row})`,
		);
	},
);

// ============================================================
// Module: AdvancedTablarGridHelper.findMultiItemDisplacement - locked
// ============================================================

QUnit.module("AdvancedTablarGridHelper.findMultiItemDisplacement - locked");

QUnit.test("returns null when any occupying item is locked", (assert: Assert) => {
	const locked = createItem({ key: "L", column: 2, row: 1, locked: true });
	const draggedItem = createItem({ key: "D", column: 1, row: 1 });

	const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
		draggedNewRect: { column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
		draggedSourceRect: { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
		occupyingItems: [locked],
		maxColumns: 4,
		maxRows: 3,
		allItems: [draggedItem, locked],
		draggedItemId: draggedItem.getId(),
		placementMode: "NearestFit",
	});

	assert.strictEqual(result, null, "locked occupying item blocks the displacement");

	locked.destroy();
	draggedItem.destroy();
});

QUnit.test("locked item outside occupying set is still a blocker", (assert: Assert) => {
	// Dragged targets (2, 1). The occupant is a regular 1x1 at (2, 1); it needs
	// to relocate. A locked item sits at (3, 1) and must NOT become a landing
	// spot for the occupant. The source cell (1, 1) is free after the dragged
	// leaves, and that's the only viable destination for the occupant on this
	// 3-col x 1-row grid.
	const occupant = createItem({ key: "O", column: 2, row: 1 });
	const locked = createItem({ key: "L", column: 3, row: 1, locked: true });
	const draggedItem = createItem({ key: "D", column: 1, row: 1 });

	const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
		draggedNewRect: { column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
		draggedSourceRect: { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
		occupyingItems: [occupant],
		maxColumns: 3,
		maxRows: 1,
		allItems: [draggedItem, occupant, locked],
		draggedItemId: draggedItem.getId(),
		placementMode: "NearestFit",
	});

	assert.ok(result, "displacement resolves because the source cell is free");
	assert.strictEqual(result![0].item.getId(), occupant.getId(), "occupant is the relocated item");
	assert.strictEqual(
		result![0].column,
		1,
		"occupant lands at source col (not on the locked item)",
	);
	assert.strictEqual(result![0].row, 1, "occupant lands at source row");

	occupant.destroy();
	locked.destroy();
	draggedItem.destroy();
});

QUnit.test(
	"returns null when the only viable relay cell is blocked by a locked item",
	(assert: Assert) => {
		// 2-col x 1-row grid.
		//   locked  at (1, 1) - blocks the only alternative landing cell.
		//   occupant at (2, 1) - must vacate because the dragged targets (2, 1).
		//   dragged  (source outside grid bounds: col 3) targets (2, 1).
		//
		// otherItems = [locked]. The occupant needs a cell:
		//   (1, 1): blocked by locked in otherItems.
		//   (2, 1): blocked by draggedNewRect.
		// No cell is available -> result must be null.
		//
		// Verifies that the locked item in allItems acts as a natural blocker.
		// If the locked item were NOT in allItems / otherItems, (1,1) would be
		// available and the occupant could land there - result would be non-null.
		const draggedItem = createItem({ key: "D", column: 3, row: 1 });
		const locked = createItem({ key: "L", column: 1, row: 1, locked: true });
		const occupant = createItem({ key: "O", column: 2, row: 1 });

		const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
			draggedNewRect: { column: 2, row: 1, columnSpan: 1, rowSpan: 1 },
			draggedSourceRect: { column: 3, row: 1, columnSpan: 1, rowSpan: 1 },
			occupyingItems: [occupant],
			maxColumns: 2,
			maxRows: 1,
			allItems: [draggedItem, locked, occupant],
			draggedItemId: draggedItem.getId(),
			placementMode: "NearestFit",
		});

		assert.strictEqual(
			result,
			null,
			"no landing cell for occupant because locked blocks the only free alternative",
		);

		draggedItem.destroy();
		locked.destroy();
		occupant.destroy();
	},
);
