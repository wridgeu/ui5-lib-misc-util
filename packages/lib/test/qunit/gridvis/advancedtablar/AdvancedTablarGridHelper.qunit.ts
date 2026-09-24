import * as AdvancedTablarGridHelper from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarGridHelper";
import AdvancedTablarItem, {
	type $AdvancedTablarItemSettings,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";

function createItem(settings?: $AdvancedTablarItemSettings) {
	return new AdvancedTablarItem(settings);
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
// Module: AdvancedTablarGridHelper - rotateCoordinates
// ============================================================
QUnit.module("AdvancedTablarGridHelper - rotateCoordinates");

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
// Module: AdvancedTablarGridHelper - checkCollision
// ============================================================
QUnit.module("AdvancedTablarGridHelper - checkCollision");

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
	const keys = r.occupyingItems.map((i) => i.getKey()).toSorted();
	assert.deepEqual(keys, ["a", "b"], "Correct items");
	items.forEach((i) => i.destroy());
});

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

QUnit.test("spanning item partially out of bounds; doesn't fit", (assert: Assert) => {
	// Both dimensions exceeding
	const result = AdvancedTablarGridHelper.checkCollision(4, 3, 2, 2, 4, 3, []);
	assert.notOk(result.fits, "Both spans exceeding boundaries doesn't fit");
});

QUnit.test("zero or negative positions; doesn't fit", (assert: Assert) => {
	const result1 = AdvancedTablarGridHelper.checkCollision(-1, 1, 1, 1, 4, 3, []);
	assert.notOk(result1.fits, "Negative column doesn't fit");

	const result2 = AdvancedTablarGridHelper.checkCollision(1, -1, 1, 1, 4, 3, []);
	assert.notOk(result2.fits, "Negative row doesn't fit");
});

// ============================================================
// Module: AdvancedTablarGridHelper - calculateDragOffset
// ============================================================
QUnit.module("AdvancedTablarGridHelper - calculateDragOffset");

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
		// Source (2,2) blocked, on-axis opposite (2,1) also blocked. Drag down.
		// No tier 1 for "same-col same-direction"; Manhattan nearest wins.
		const blocker = createItem({ column: 2, row: 1 });
		nearestFitCleanup.push(blocker);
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
		// and uses pure Manhattan.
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
		assert.deepEqual(
			result,
			{ column: 2, row: 1 },
			"No axis bias: first dist-1 candidate in row-major order",
		);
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
	const blockers: AdvancedTablarItem[] = [];
	for (const r of [1, 2, 3, 5, 6, 7, 8]) {
		const b = createItem({ column: 4, row: r, columnSpan: 1, rowSpan: 1 });
		blockers.push(b);
		nearestFitCleanup.push(b);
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

QUnit.test("boundary: source on top edge, drag up; displaced moves down", (assert: Assert) => {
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
			Array.from(cells).toSorted(),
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
	const positions = result!.map((p) => `${p.column},${p.row}`).toSorted();
	assert.deepEqual(positions, ["1,1", "2,1"], "Both fall into vacated source");
});

QUnit.test("NearestFit: atomic failure when one item has no valid slot", (assert: Assert) => {
	// 3x1 grid, fully occupied except the source. Dragged 1x1 at (1,1) drops onto
	// (2,1). Displaced items: a (1x1 at 2,1), b (1x1 at 3,1). After dragged leaves
	// (1,1), only one cell is free; but two items need homes. Should return null.
	const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
	const a = createItem({ key: "a", column: 2, row: 1, columnSpan: 1, rowSpan: 1 });
	const b = createItem({ key: "b", column: 3, row: 1, columnSpan: 1, rowSpan: 1 });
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

QUnit.test(
	"NearestFit: state cap prevents runaway on pathological input",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// 15x1 grid: dragged 1x1 at (1,1) drops as an 8x1 rect over cols 1..8,
		// displacing 7 items at cols 2..8. A blocker at col 15 leaves only cols
		// 9..14 free: 6 cells for 7 items, so greedy fails and backtracking
		// branches 3 ways per level without a solution (~450 searches uncapped).
		const draggedItem = createItem({ key: "d", column: 1, row: 1, columnSpan: 1, rowSpan: 1 });
		const blocker = createItem({ key: "x", column: 15, row: 1, columnSpan: 1, rowSpan: 1 });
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
		// The blocker's spans are read once per candidate search, which makes
		// the number of visited search states observable.
		const searches = this.spy(blocker, "getEffectiveSpans");
		const result = AdvancedTablarGridHelper.findMultiItemDisplacement({
			draggedNewRect: { column: 1, row: 1, columnSpan: 8, rowSpan: 1 },
			draggedSourceRect: { column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
			occupyingItems: occupying,
			maxColumns: 15,
			maxRows: 1,
			allItems: [draggedItem, blocker, ...occupying],
			draggedItemId: draggedItem.getId(),
			placementMode: "NearestFit",
		});
		assert.strictEqual(result, null, "No valid assignment (6 free cells for 7 items)");
		assert.ok(
			searches.callCount < 100,
			`State cap bounds the search (actual: ${searches.callCount} searches)`,
		);
	},
);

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

// ============================================================
// Module: AdvancedTablarGridHelper - resizeGrowthSigns
// ============================================================
QUnit.module("AdvancedTablarGridHelper - resizeGrowthSigns");

QUnit.test("rotation 0 grows toward the inline end and downward", (assert: Assert) => {
	assert.deepEqual(AdvancedTablarGridHelper.resizeGrowthSigns(0, false), { x: 1, y: 1 }, "LTR");
	assert.deepEqual(
		AdvancedTablarGridHelper.resizeGrowthSigns(0, true),
		{ x: -1, y: 1 },
		"RTL mirrors the horizontal axis",
	);
});

QUnit.test("rotation 90 pins the right edge and grows leftward", (assert: Assert) => {
	// `rotateCoordinates` maps the logical origin onto the physical
	// top-right: growing rowSpan lowers the physical column while widening
	// the span, so the right edge is what stays put.
	assert.deepEqual(AdvancedTablarGridHelper.resizeGrowthSigns(90, false), { x: -1, y: 1 }, "LTR");
	assert.deepEqual(AdvancedTablarGridHelper.resizeGrowthSigns(90, true), { x: 1, y: 1 }, "RTL");
});

QUnit.test("rotation 180 pins the bottom-right corner", (assert: Assert) => {
	assert.deepEqual(
		AdvancedTablarGridHelper.resizeGrowthSigns(180, false),
		{ x: -1, y: -1 },
		"LTR",
	);
	assert.deepEqual(AdvancedTablarGridHelper.resizeGrowthSigns(180, true), { x: 1, y: -1 }, "RTL");
});

QUnit.test("rotation 270 pins the bottom-left corner", (assert: Assert) => {
	assert.deepEqual(
		AdvancedTablarGridHelper.resizeGrowthSigns(270, false),
		{ x: 1, y: -1 },
		"LTR",
	);
	assert.deepEqual(
		AdvancedTablarGridHelper.resizeGrowthSigns(270, true),
		{ x: -1, y: -1 },
		"RTL",
	);
});

QUnit.test(
	"the signed direction matches where rotateCoordinates puts the span",
	(assert: Assert) => {
		// Ties the sign table back to the transform it describes: grow the span
		// that drives the horizontal axis by one and check which physical edge
		// moved. Guards against the table and the transform drifting apart.
		const rotations = [0, 90, 180, 270] as const;
		for (const rotation of rotations) {
			const axesSwapped = rotation === 90 || rotation === 270;
			const before = AdvancedTablarGridHelper.rotateCoordinates(2, 2, 1, 1, 6, 6, rotation);
			const after = AdvancedTablarGridHelper.rotateCoordinates(
				2,
				2,
				axesSwapped ? 1 : 2,
				axesSwapped ? 2 : 1,
				6,
				6,
				rotation,
			);
			const grewRightward =
				after.column + after.columnSpan > before.column + before.columnSpan;
			assert.strictEqual(
				grewRightward,
				AdvancedTablarGridHelper.resizeGrowthSigns(rotation, false).x > 0,
				`rotation ${rotation}: horizontal growth direction matches the sign table`,
			);
		}
	},
);
