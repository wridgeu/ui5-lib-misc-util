import * as BasicCellGridHelper from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridHelper";
import BasicCellGridItem, {
	type $BasicCellGridItemSettings,
} from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";

function createItem(settings?: $BasicCellGridItemSettings) {
	return new BasicCellGridItem(settings);
}

/** Uniform pixel track sizes for evenly-distributed grids. */
function uniformTracks(count: number, sizePx: number): number[] {
	return Array.from({ length: count }, () => sizePx);
}

// ============================================================
// Module: BasicCellGridHelper - calculatePosition
// ============================================================
QUnit.module("BasicCellGridHelper - calculatePosition");

QUnit.test("missing tracks reset both axes and gaps belong to the following track", (assert) => {
	for (const [columns, rows] of [
		[[], [10, 10]],
		[[10, 10], []],
	]) {
		assert.deepEqual(BasicCellGridHelper.calculatePosition(columns, rows, 0, 0, 16, 16), {
			column: 1,
			row: 1,
		});
	}
	const tracks = [10, 20, 30];
	for (const [x, expected] of [
		[9, 1],
		[10, 2],
		[13, 2],
		[14, 2],
		[33, 2],
		[34, 3],
		[38, 3],
		[100, 3],
	]) {
		const actual = BasicCellGridHelper.calculatePosition(tracks, tracks, 4, 4, x, x);
		assert.deepEqual(actual, { column: expected, row: expected }, `at pixel ${x}`);
	}
});

QUnit.test("uniform 100px tracks, center of cell (1,1), no gap", (assert: Assert) => {
	const tracks = uniformTracks(3, 100);
	const result = BasicCellGridHelper.calculatePosition(tracks, tracks, 0, 0, 50, 50);
	assert.strictEqual(result.column, 1, "Column 1");
	assert.strictEqual(result.row, 1, "Row 1");
});

QUnit.test("uniform 100px tracks, center of cell (2,1), no gap", (assert: Assert) => {
	const tracks = uniformTracks(3, 100);
	const result = BasicCellGridHelper.calculatePosition(tracks, tracks, 0, 0, 150, 50);
	assert.strictEqual(result.column, 2, "Column 2");
	assert.strictEqual(result.row, 1, "Row 1");
});

QUnit.test("uniform 100px tracks, center of cell (3,3), no gap", (assert: Assert) => {
	const tracks = uniformTracks(3, 100);
	const result = BasicCellGridHelper.calculatePosition(tracks, tracks, 0, 0, 250, 250);
	assert.strictEqual(result.column, 3, "Column 3");
	assert.strictEqual(result.row, 3, "Row 3");
});

QUnit.test("gap > 0: cursor at cell center still maps to correct cell", (assert: Assert) => {
	// 3 cols of 100px with 8px gap. Col centers: 50, 158, 266.
	const tracks = uniformTracks(3, 100);
	const result = BasicCellGridHelper.calculatePosition(tracks, tracks, 8, 8, 158, 50);
	assert.strictEqual(result.column, 2, "Column 2 with gap");
	assert.strictEqual(result.row, 1, "Row 1 with gap");
});

QUnit.test("gap > 0: cursor in gap snaps to next track", (assert: Assert) => {
	// 2 cols of 100px with 20px gap. Gap is x in [100, 120). Cursor at 110.
	const colTracks = uniformTracks(2, 100);
	const rowTracks = uniformTracks(1, 100);
	const result = BasicCellGridHelper.calculatePosition(colTracks, rowTracks, 20, 0, 110, 50);
	assert.strictEqual(result.column, 2, "Cursor in gap snaps to next track");
});

QUnit.test("boundary: x=0 maps to column 1", (assert: Assert) => {
	const tracks = uniformTracks(3, 100);
	const result = BasicCellGridHelper.calculatePosition(tracks, tracks, 0, 0, 0, 0);
	assert.strictEqual(result.column, 1, "x=0 → column 1");
	assert.strictEqual(result.row, 1, "y=0 → row 1");
});

QUnit.test("cursor past last track clamps to cols", (assert: Assert) => {
	const tracks = uniformTracks(3, 100);
	const result = BasicCellGridHelper.calculatePosition(tracks, tracks, 0, 0, 500, 500);
	assert.strictEqual(result.column, 3, "Clamped to column 3");
	assert.strictEqual(result.row, 3, "Clamped to row 3");
});

QUnit.test("negative coordinates are clamped to 1", (assert: Assert) => {
	const tracks = uniformTracks(3, 100);
	const result = BasicCellGridHelper.calculatePosition(tracks, tracks, 0, 0, -10, -10);
	assert.strictEqual(result.column, 1, "Negative x → column 1");
	assert.strictEqual(result.row, 1, "Negative y → row 1");
});

QUnit.test("degenerate grid (no tracks) returns (1,1)", (assert: Assert) => {
	const result = BasicCellGridHelper.calculatePosition([], [], 0, 0, 50, 50);
	assert.strictEqual(result.column, 1, "Degenerate → column 1");
	assert.strictEqual(result.row, 1, "Degenerate → row 1");
});

// ============================================================
// Module: BasicCellGridHelper - checkCollision
// ============================================================
QUnit.module("BasicCellGridHelper - checkCollision");

QUnit.test("fits in bounds with empty grid", (assert: Assert) => {
	const result = BasicCellGridHelper.checkCollision(1, 1, 1, 1, 4, 3, []);
	assert.ok(result.fits, "Fits in empty grid");
	assert.strictEqual(result.occupyingItems.length, 0, "No occupying items");
});

QUnit.test("out of bounds: negative column", (assert: Assert) => {
	const result = BasicCellGridHelper.checkCollision(0, 1, 1, 1, 4, 3, []);
	assert.notOk(result.fits, "Column 0 is out of bounds");
});

QUnit.test("out of bounds: col + span exceeds maxCol", (assert: Assert) => {
	const result = BasicCellGridHelper.checkCollision(4, 1, 2, 1, 4, 3, []);
	assert.notOk(result.fits, "Spanning past max column");
});

QUnit.test("out of bounds: row + span exceeds maxRow", (assert: Assert) => {
	const result = BasicCellGridHelper.checkCollision(1, 3, 1, 2, 4, 3, []);
	assert.notOk(result.fits, "Spanning past max row");
});

QUnit.test("zero or negative span never fits", (assert: Assert) => {
	const occupant = createItem({ column: 2, row: 2 });
	for (const [colSpan, rowSpan] of [
		[0, 1],
		[1, 0],
		[0, 0],
		[-1, 1],
	]) {
		const result = BasicCellGridHelper.checkCollision(2, 2, colSpan, rowSpan, 4, 4, [occupant]);
		assert.notOk(result.fits, `span ${colSpan}x${rowSpan} rejected`);
	}
	occupant.destroy();
});

QUnit.test("single occupant at target, different id; fits: false", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 2, row: 1, columnSpan: 1, rowSpan: 1 })];
	const result = BasicCellGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
	assert.notOk(result.fits, "Does not fit");
	assert.strictEqual(result.occupyingItems.length, 1, "One occupying item");
	assert.strictEqual(result.occupyingItems[0].getKey(), "a", "Correct item");
	items.forEach((i) => i.destroy());
});

QUnit.test("single occupant with same id as excludeId; fits: true", (assert: Assert) => {
	const items = [createItem({ key: "self", column: 1, row: 1, columnSpan: 1, rowSpan: 1 })];
	const result = BasicCellGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items, items[0].getId());
	assert.ok(result.fits, "Excluded self → fits");
	assert.strictEqual(result.occupyingItems.length, 0, "No occupying items");
	items.forEach((i) => i.destroy());
});

QUnit.test("two items both overlap target; both listed", (assert: Assert) => {
	const items = [
		createItem({ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }),
		createItem({ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 }),
	];
	// Target (2, 1, 1×1) overlaps both a (cols 1-2) and b (cols 2-3)
	const result = BasicCellGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
	assert.notOk(result.fits, "Does not fit");
	assert.strictEqual(result.occupyingItems.length, 2, "Both items listed");
	items.forEach((i) => i.destroy());
});

QUnit.test("adjacent item does not collide", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 })];
	const result = BasicCellGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
	assert.ok(result.fits, "Adjacent cells don't collide");
	items.forEach((i) => i.destroy());
});

QUnit.test("NaN, Infinity, and non-positive coordinates/spans are rejected", (assert: Assert) => {
	assert.notOk(
		BasicCellGridHelper.checkCollision(1, 1, Number.NaN, 1, 4, 3, []).fits,
		"NaN colSpan",
	);
	assert.notOk(
		BasicCellGridHelper.checkCollision(1, 1, 1, Number.NaN, 4, 3, []).fits,
		"NaN rowSpan",
	);
	assert.notOk(BasicCellGridHelper.checkCollision(Number.NaN, 1, 1, 1, 4, 3, []).fits, "NaN col");
	assert.notOk(BasicCellGridHelper.checkCollision(1, Number.NaN, 1, 1, 4, 3, []).fits, "NaN row");
	assert.notOk(
		BasicCellGridHelper.checkCollision(
			1,
			1,
			Number.POSITIVE_INFINITY,
			1,
			Number.POSITIVE_INFINITY,
			3,
			[],
		).fits,
		"Infinity colSpan/maxCol",
	);
	assert.notOk(BasicCellGridHelper.checkCollision(1, 1, 0, 1, 4, 3, []).fits, "zero colSpan");
	assert.notOk(
		BasicCellGridHelper.checkCollision(1, 1, 1, -2, 4, 3, []).fits,
		"negative rowSpan",
	);
});

// ============================================================
// Module: BasicCellGridHelper - calculateDragOffset
// ============================================================
QUnit.module("BasicCellGridHelper - calculateDragOffset");

QUnit.test("1×1 grab: offsets are (0, 0)", (assert: Assert) => {
	const result = BasicCellGridHelper.calculateDragOffset(2, 3, 2, 3);
	assert.strictEqual(result.offsetColumn, 0, "No column offset");
	assert.strictEqual(result.offsetRow, 0, "No row offset");
});

QUnit.test("multi-span grab at (draggedCol=1, grabCol=2): offset is -1", (assert: Assert) => {
	const result = BasicCellGridHelper.calculateDragOffset(1, 1, 2, 1);
	assert.strictEqual(result.offsetColumn, -1, "Column offset -1");
	assert.strictEqual(result.offsetRow, 0, "Row offset 0");
});

QUnit.test("grab offset at dragged origin minus grab point", (assert: Assert) => {
	const result = BasicCellGridHelper.calculateDragOffset(2, 1, 3, 2);
	assert.strictEqual(result.offsetColumn, -1, "Column offset");
	assert.strictEqual(result.offsetRow, -1, "Row offset");
});

// ============================================================
// Module: BasicCellGridHelper - findItemAtPhysicalCell
// ============================================================
QUnit.module("BasicCellGridHelper - findItemAtPhysicalCell");

QUnit.test("hit on single item → returns item", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 2, row: 1, columnSpan: 1, rowSpan: 1 })];
	const result = BasicCellGridHelper.findItemAtPhysicalCell(2, 1, items);
	assert.ok(result, "Found item");
	assert.strictEqual(result?.getKey(), "a", "Correct item");
	items.forEach((i) => i.destroy());
});

QUnit.test("miss → returns undefined", (assert: Assert) => {
	const items = [createItem({ key: "a", column: 2, row: 1, columnSpan: 1, rowSpan: 1 })];
	const result = BasicCellGridHelper.findItemAtPhysicalCell(3, 1, items);
	assert.strictEqual(result, undefined, "No item at (3, 1)");
	items.forEach((i) => i.destroy());
});

QUnit.test("a span excludes the cells immediately beyond all four sides", (assert) => {
	const item = createItem({ column: 2, row: 2, columnSpan: 2, rowSpan: 2 });
	try {
		for (const [column, row] of [
			[1, 2],
			[2, 1],
			[4, 2],
			[2, 4],
		]) {
			assert.strictEqual(
				BasicCellGridHelper.findItemAtPhysicalCell(column, row, [item]),
				undefined,
			);
		}
	} finally {
		item.destroy();
	}
});

QUnit.test("multi-span item: any cell within span returns the item", (assert: Assert) => {
	const items = [createItem({ key: "big", column: 1, row: 1, columnSpan: 3, rowSpan: 2 })];
	// All cells in (1..3) × (1..2) should resolve to the item
	assert.strictEqual(
		BasicCellGridHelper.findItemAtPhysicalCell(1, 1, items)?.getKey(),
		"big",
		"(1,1) hits",
	);
	assert.strictEqual(
		BasicCellGridHelper.findItemAtPhysicalCell(3, 2, items)?.getKey(),
		"big",
		"(3,2) hits",
	);
	assert.strictEqual(
		BasicCellGridHelper.findItemAtPhysicalCell(4, 1, items),
		undefined,
		"(4,1) misses",
	);
	items.forEach((i) => i.destroy());
});
