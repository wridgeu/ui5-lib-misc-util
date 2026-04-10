sap.ui.define(
	["ui5/misc/util/gridvis/tablar/TablarGridHelper"],
	(TablarGridHelper: typeof import("ui5/misc/util/gridvis/tablar/TablarGridHelper")) => {
		"use strict";

		const { test, module } = QUnit;

		module("TablarGridHelper - calculatePosition", () => {
			test("maps center of cell correctly at rotation 0", (assert) => {
				// 4x3 grid, 400px wide, 300px tall -> each cell 100x100
				const result = TablarGridHelper.calculatePosition(0, 400, 300, 150, 50, 3, 4);
				assert.strictEqual(result.column, 2, "Column 2");
				assert.strictEqual(result.row, 1, "Row 1");
			});

			test("maps top-left corner to cell (1,1)", (assert) => {
				const result = TablarGridHelper.calculatePosition(0, 400, 300, 5, 5, 3, 4);
				assert.strictEqual(result.column, 1, "Column 1");
				assert.strictEqual(result.row, 1, "Row 1");
			});

			test("maps bottom-right corner to last cell", (assert) => {
				const result = TablarGridHelper.calculatePosition(0, 400, 300, 395, 295, 3, 4);
				assert.strictEqual(result.column, 4, "Column 4");
				assert.strictEqual(result.row, 3, "Row 3");
			});

			test("clamps out-of-bounds coordinates", (assert) => {
				const result = TablarGridHelper.calculatePosition(0, 400, 300, 500, 400, 3, 4);
				assert.strictEqual(result.column, 4, "Clamped to max column");
				assert.strictEqual(result.row, 3, "Clamped to max row");
			});

			test("rotation 90 swaps axes", (assert) => {
				// At rotation 90, physical grid is 3 cols x 4 rows (rows become cols)
				// Physical cell (1,1) at rotation 90 maps to logical (1, 3)
				const result = TablarGridHelper.calculatePosition(90, 300, 400, 50, 50, 3, 4);
				assert.strictEqual(result.column, 1, "Column");
				assert.strictEqual(result.row, 3, "Row");
			});

			test("rotation 180 mirrors both axes", (assert) => {
				const result = TablarGridHelper.calculatePosition(180, 400, 300, 5, 5, 3, 4);
				assert.strictEqual(result.column, 4, "Mirrored column");
				assert.strictEqual(result.row, 3, "Mirrored row");
			});

			test("rotation 270 swaps and mirrors", (assert) => {
				const result = TablarGridHelper.calculatePosition(270, 300, 400, 50, 50, 3, 4);
				assert.strictEqual(result.column, 4, "Column");
				assert.strictEqual(result.row, 1, "Row");
			});
		});

		module("TablarGridHelper - checkCollision", () => {
			test("fits when position is empty", (assert) => {
				const result = TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, []);
				assert.ok(result.fits, "Fits in empty grid");
				assert.strictEqual(result.occupyingItems.length, 0, "No occupying items");
			});

			test("detects collision with existing item", (assert) => {
				const items = [{ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }];
				const result = TablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
				assert.notOk(result.fits, "Does not fit");
				assert.strictEqual(result.occupyingItems.length, 1, "One occupying item");
				assert.strictEqual(result.occupyingItems[0].key, "a", "Correct item");
			});

			test("no collision with adjacent item", (assert) => {
				const items = [{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }];
				const result = TablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items);
				assert.ok(result.fits, "Adjacent cells don't collide");
			});

			test("rejects out-of-bounds placement", (assert) => {
				const result = TablarGridHelper.checkCollision(4, 1, 2, 1, 4, 3, []);
				assert.notOk(result.fits, "Spanning past grid boundary");
			});

			test("excludes item by key", (assert) => {
				const items = [{ key: "self", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }];
				const result = TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items, "self");
				assert.ok(result.fits, "Excluded self");
			});

			test("detects multi-span collision", (assert) => {
				const items = [{ key: "big", column: 2, row: 1, columnSpan: 2, rowSpan: 2 }];
				const result = TablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items);
				assert.notOk(result.fits, "Overlaps with spanning item");
			});
		});

		module("TablarGridHelper - rotateCoordinates", () => {
			test("rotation 0 returns unchanged", (assert) => {
				const result = TablarGridHelper.rotateCoordinates(2, 1, 1, 1, 4, 3, 0);
				assert.strictEqual(result.column, 2);
				assert.strictEqual(result.row, 1);
				assert.strictEqual(result.columnSpan, 1);
				assert.strictEqual(result.rowSpan, 1);
			});

			test("rotation 90 swaps and remaps", (assert) => {
				// Item at (1,1) with span (2,1) on a 4x3 grid
				// At 90 degrees: column = maxRows - row - rowSpan + 2 = 3-1-1+2 = 3
				// row = column = 1, colSpan = rowSpan = 1, rowSpan = colSpan = 2
				const result = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 90);
				assert.strictEqual(result.column, 3, "Rotated column");
				assert.strictEqual(result.row, 1, "Rotated row");
				assert.strictEqual(result.columnSpan, 1, "Spans swapped");
				assert.strictEqual(result.rowSpan, 2, "Spans swapped");
			});

			test("rotation 180 mirrors both", (assert) => {
				const result = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 180);
				assert.strictEqual(result.column, 4, "Mirrored column");
				assert.strictEqual(result.row, 3, "Mirrored row");
			});
		});

		module("TablarGridHelper - calculateDragOffset", () => {
			test("calculates offset correctly", (assert) => {
				const result = TablarGridHelper.calculateDragOffset(2, 1, 3, 2);
				assert.strictEqual(result.offsetColumn, -1, "Column offset");
				assert.strictEqual(result.offsetRow, -1, "Row offset");
			});

			test("zero offset when grabbing at item origin", (assert) => {
				const result = TablarGridHelper.calculateDragOffset(2, 3, 2, 3);
				assert.strictEqual(result.offsetColumn, 0, "No column offset");
				assert.strictEqual(result.offsetRow, 0, "No row offset");
			});
		});

		// =====================================================================
		// Comprehensive additional tests
		// =====================================================================

		module("TablarGridHelper - calculatePosition (all rotations)", () => {
			// 4 columns x 3 rows grid, 400px wide, 300px tall -> each cell 100x100

			test("rotation 0: each cell center maps correctly", (assert) => {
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

			test("rotation 90: physical grid is 3 cols x 4 rows", (assert) => {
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

			test("rotation 180: physical grid is 4 cols x 3 rows (unchanged dimensions)", (assert) => {
				// Physical (1,1) -> logical (maxCols - 1 + 1, maxRows - 1 + 1) = (4, 3)
				let r = TablarGridHelper.calculatePosition(180, 400, 300, 50, 50, 3, 4);
				assert.strictEqual(r.column, 4, "R180: (50,50) -> col 4");
				assert.strictEqual(r.row, 3, "R180: (50,50) -> row 3");

				// Physical (4,3) -> logical (4 - 4 + 1, 3 - 3 + 1) = (1, 1)
				r = TablarGridHelper.calculatePosition(180, 400, 300, 350, 250, 3, 4);
				assert.strictEqual(r.column, 1, "R180: (350,250) -> col 1");
				assert.strictEqual(r.row, 1, "R180: (350,250) -> row 1");
			});

			test("rotation 270: physical grid is 3 cols x 4 rows", (assert) => {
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

			test("click on exact cell boundary at (0,0)", (assert) => {
				const r = TablarGridHelper.calculatePosition(0, 400, 300, 0, 0, 3, 4);
				assert.strictEqual(r.column, 1, "(0,0) -> col 1");
				assert.strictEqual(r.row, 1, "(0,0) -> row 1");
			});

			test("click at max edge (width-1, height-1)", (assert) => {
				const r = TablarGridHelper.calculatePosition(0, 400, 300, 399, 299, 3, 4);
				assert.strictEqual(r.column, 4, "(399,299) -> col 4");
				assert.strictEqual(r.row, 3, "(399,299) -> row 3");
			});

			test("click on exact cell boundary between cells", (assert) => {
				// At x=100 (boundary between col 1 and col 2), floor(100/100)+1 = 2
				const r = TablarGridHelper.calculatePosition(0, 400, 300, 100, 0, 3, 4);
				assert.strictEqual(r.column, 2, "Boundary x=100 -> col 2");
				assert.strictEqual(r.row, 1, "Boundary y=0 -> row 1");
			});

			test("negative coordinates are clamped to 1", (assert) => {
				const r = TablarGridHelper.calculatePosition(0, 400, 300, -50, -50, 3, 4);
				assert.strictEqual(r.column, 1, "Negative x clamped to col 1");
				assert.strictEqual(r.row, 1, "Negative y clamped to row 1");
			});

			test("non-square grid: more columns than rows (6x2)", (assert) => {
				// 6 cols x 2 rows, 600px x 200px -> each cell 100x100
				let r = TablarGridHelper.calculatePosition(0, 600, 200, 550, 50, 2, 6);
				assert.strictEqual(r.column, 6, "Far right column");
				assert.strictEqual(r.row, 1, "First row");

				r = TablarGridHelper.calculatePosition(0, 600, 200, 50, 150, 2, 6);
				assert.strictEqual(r.column, 1, "First column");
				assert.strictEqual(r.row, 2, "Second row");
			});

			test("non-square grid: more rows than columns (2x6)", (assert) => {
				// 2 cols x 6 rows, 200px x 600px -> each cell 100x100
				let r = TablarGridHelper.calculatePosition(0, 200, 600, 50, 550, 6, 2);
				assert.strictEqual(r.column, 1, "First column");
				assert.strictEqual(r.row, 6, "Last row");

				r = TablarGridHelper.calculatePosition(0, 200, 600, 150, 50, 6, 2);
				assert.strictEqual(r.column, 2, "Second column");
				assert.strictEqual(r.row, 1, "First row");
			});
		});

		module("TablarGridHelper - rotateCoordinates (comprehensive)", () => {
			// All tests use a 4 columns x 3 rows grid

			test("rotation 0: single-cell at each corner", (assert) => {
				let r = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 0);
				assert.deepEqual(r, { column: 1, row: 1, columnSpan: 1, rowSpan: 1 }, "TL corner");

				r = TablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 0);
				assert.deepEqual(r, { column: 4, row: 1, columnSpan: 1, rowSpan: 1 }, "TR corner");

				r = TablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 0);
				assert.deepEqual(r, { column: 1, row: 3, columnSpan: 1, rowSpan: 1 }, "BL corner");

				r = TablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 0);
				assert.deepEqual(r, { column: 4, row: 3, columnSpan: 1, rowSpan: 1 }, "BR corner");
			});

			test("rotation 90: single-cell at each corner", (assert) => {
				// (1,1) -> col = 3-1-1+2=3, row=1
				let r = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 90);
				assert.deepEqual(
					r,
					{ column: 3, row: 1, columnSpan: 1, rowSpan: 1 },
					"TL -> rotated",
				);

				// (4,1) -> col = 3-1-1+2=3, row=4
				r = TablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 90);
				assert.deepEqual(
					r,
					{ column: 3, row: 4, columnSpan: 1, rowSpan: 1 },
					"TR -> rotated",
				);

				// (1,3) -> col = 3-3-1+2=1, row=1
				r = TablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 90);
				assert.deepEqual(
					r,
					{ column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
					"BL -> rotated",
				);

				// (4,3) -> col = 3-3-1+2=1, row=4
				r = TablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 90);
				assert.deepEqual(
					r,
					{ column: 1, row: 4, columnSpan: 1, rowSpan: 1 },
					"BR -> rotated",
				);
			});

			test("rotation 180: single-cell at each corner", (assert) => {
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

			test("rotation 270: single-cell at each corner", (assert) => {
				// (1,1) -> col=row=1, row = maxCols - col - colSpan + 2 = 4-1-1+2=4
				let r = TablarGridHelper.rotateCoordinates(1, 1, 1, 1, 4, 3, 270);
				assert.deepEqual(
					r,
					{ column: 1, row: 4, columnSpan: 1, rowSpan: 1 },
					"TL -> rotated",
				);

				// (4,1) -> col=1, row=4-4-1+2=1
				r = TablarGridHelper.rotateCoordinates(4, 1, 1, 1, 4, 3, 270);
				assert.deepEqual(
					r,
					{ column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
					"TR -> rotated",
				);

				// (1,3) -> col=3, row=4
				r = TablarGridHelper.rotateCoordinates(1, 3, 1, 1, 4, 3, 270);
				assert.deepEqual(
					r,
					{ column: 3, row: 4, columnSpan: 1, rowSpan: 1 },
					"BL -> rotated",
				);

				// (4,3) -> col=3, row=1
				r = TablarGridHelper.rotateCoordinates(4, 3, 1, 1, 4, 3, 270);
				assert.deepEqual(
					r,
					{ column: 3, row: 1, columnSpan: 1, rowSpan: 1 },
					"BR -> rotated",
				);
			});

			test("rotation 90: multi-span item 2x1 at (1,1)", (assert) => {
				// colSpan=2, rowSpan=1 -> rotated: colSpan=1, rowSpan=2
				// col = 3-1-1+2=3, row=1
				const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 90);
				assert.strictEqual(r.column, 3, "Rotated column");
				assert.strictEqual(r.row, 1, "Rotated row");
				assert.strictEqual(r.columnSpan, 1, "Span swapped to 1");
				assert.strictEqual(r.rowSpan, 2, "Span swapped to 2");
			});

			test("rotation 90: multi-span item 1x2 at (2,1)", (assert) => {
				// colSpan=1, rowSpan=2 -> rotated: colSpan=2, rowSpan=1
				// col = 3-1-2+2=2, row=2
				const r = TablarGridHelper.rotateCoordinates(2, 1, 1, 2, 4, 3, 90);
				assert.strictEqual(r.column, 2, "Rotated column");
				assert.strictEqual(r.row, 2, "Rotated row");
				assert.strictEqual(r.columnSpan, 2, "Span swapped");
				assert.strictEqual(r.rowSpan, 1, "Span swapped");
			});

			test("rotation 90: multi-span item 2x2 at (1,1)", (assert) => {
				// colSpan=2, rowSpan=2 -> rotated: colSpan=2, rowSpan=2
				// col = 3-1-2+2=2, row=1
				const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 2, 4, 3, 90);
				assert.strictEqual(r.column, 2, "Rotated column");
				assert.strictEqual(r.row, 1, "Rotated row");
				assert.strictEqual(r.columnSpan, 2, "Symmetric span unchanged");
				assert.strictEqual(r.rowSpan, 2, "Symmetric span unchanged");
			});

			test("rotation 90: multi-span item 3x1 at (1,2)", (assert) => {
				// colSpan=3, rowSpan=1 -> rotated: colSpan=1, rowSpan=3
				// col = 3-2-1+2=2, row=1
				const r = TablarGridHelper.rotateCoordinates(1, 2, 3, 1, 4, 3, 90);
				assert.strictEqual(r.column, 2, "Rotated column");
				assert.strictEqual(r.row, 1, "Rotated row");
				assert.strictEqual(r.columnSpan, 1, "Span swapped");
				assert.strictEqual(r.rowSpan, 3, "Span swapped");
			});

			test("rotation 180: multi-span item 2x1 at (1,1)", (assert) => {
				// col = 4-1-2+2=3, row = 3-1-1+2=3
				const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 180);
				assert.strictEqual(r.column, 3, "Mirrored column");
				assert.strictEqual(r.row, 3, "Mirrored row");
				assert.strictEqual(r.columnSpan, 2, "Spans preserved");
				assert.strictEqual(r.rowSpan, 1, "Spans preserved");
			});

			test("rotation 270: multi-span item 2x1 at (1,1)", (assert) => {
				// colSpan=2, rowSpan=1 -> rotated: colSpan=1, rowSpan=2
				// col = row = 1, row = maxCols - col - colSpan + 2 = 4-1-2+2=3
				const r = TablarGridHelper.rotateCoordinates(1, 1, 2, 1, 4, 3, 270);
				assert.strictEqual(r.column, 1, "Rotated column");
				assert.strictEqual(r.row, 3, "Rotated row");
				assert.strictEqual(r.columnSpan, 1, "Span swapped");
				assert.strictEqual(r.rowSpan, 2, "Span swapped");
			});

			test("round-trip: rotate 90 then 270 returns original", (assert) => {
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

			test("round-trip: rotate 180 then 180 returns original", (assert) => {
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

			test("item spanning to boundary edge: (3,1) 2x1 on 4x3", (assert) => {
				// Right edge span
				const r = TablarGridHelper.rotateCoordinates(3, 1, 2, 1, 4, 3, 90);
				// col = 3-1-1+2=3, row=3, colSpan=1, rowSpan=2
				assert.strictEqual(r.column, 3, "Column");
				assert.strictEqual(r.row, 3, "Row");
				assert.strictEqual(r.columnSpan, 1, "ColSpan");
				assert.strictEqual(r.rowSpan, 2, "RowSpan");
			});
		});

		module("TablarGridHelper - checkCollision (comprehensive)", () => {
			test("empty grid: any valid 1x1 position fits", (assert) => {
				for (let col = 1; col <= 4; col++) {
					for (let row = 1; row <= 3; row++) {
						const r = TablarGridHelper.checkCollision(col, row, 1, 1, 4, 3, []);
						assert.ok(r.fits, `(${col},${row}) fits in empty grid`);
					}
				}
			});

			test("single item: overlap detected", (assert) => {
				const items = [{ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }];
				const r = TablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items);
				assert.notOk(r.fits, "Same position collides");
				assert.strictEqual(r.occupyingItems.length, 1, "One occupying item");
			});

			test("single item: adjacent cells do not collide", (assert) => {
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

			test("single item: diagonal does not collide", (assert) => {
				const items = [{ key: "a", column: 2, row: 2, columnSpan: 1, rowSpan: 1 }];
				assert.ok(
					TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items).fits,
					"Top-left diagonal",
				);
				assert.ok(
					TablarGridHelper.checkCollision(3, 1, 1, 1, 4, 3, items).fits,
					"Top-right diagonal",
				);
				assert.ok(
					TablarGridHelper.checkCollision(1, 3, 1, 1, 4, 3, items).fits,
					"Bottom-left diagonal",
				);
				assert.ok(
					TablarGridHelper.checkCollision(3, 3, 1, 1, 4, 3, items).fits,
					"Bottom-right diagonal",
				);
			});

			test("2x2 spanning item blocks 4 positions", (assert) => {
				const items = [{ key: "big", column: 2, row: 1, columnSpan: 2, rowSpan: 2 }];
				// All 4 cells (2,1), (3,1), (2,2), (3,2) should collide
				assert.notOk(
					TablarGridHelper.checkCollision(2, 1, 1, 1, 4, 3, items).fits,
					"(2,1) blocked",
				);
				assert.notOk(
					TablarGridHelper.checkCollision(3, 1, 1, 1, 4, 3, items).fits,
					"(3,1) blocked",
				);
				assert.notOk(
					TablarGridHelper.checkCollision(2, 2, 1, 1, 4, 3, items).fits,
					"(2,2) blocked",
				);
				assert.notOk(
					TablarGridHelper.checkCollision(3, 2, 1, 1, 4, 3, items).fits,
					"(3,2) blocked",
				);
				// Adjacent should fit
				assert.ok(
					TablarGridHelper.checkCollision(1, 1, 1, 1, 4, 3, items).fits,
					"(1,1) free",
				);
				assert.ok(
					TablarGridHelper.checkCollision(4, 1, 1, 1, 4, 3, items).fits,
					"(4,1) free",
				);
				assert.ok(
					TablarGridHelper.checkCollision(1, 2, 1, 1, 4, 3, items).fits,
					"(1,2) free",
				);
			});

			test("complex layout with no gaps: everything collides", (assert) => {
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

			test("boundary violation: column 0", (assert) => {
				const r = TablarGridHelper.checkCollision(0, 1, 1, 1, 4, 3, []);
				assert.notOk(r.fits, "Column 0 out of bounds");
			});

			test("boundary violation: row 0", (assert) => {
				const r = TablarGridHelper.checkCollision(1, 0, 1, 1, 4, 3, []);
				assert.notOk(r.fits, "Row 0 out of bounds");
			});

			test("boundary violation: negative values", (assert) => {
				const r = TablarGridHelper.checkCollision(-1, -1, 1, 1, 4, 3, []);
				assert.notOk(r.fits, "Negative coords out of bounds");
			});

			test("boundary violation: column span exceeds grid", (assert) => {
				const r = TablarGridHelper.checkCollision(3, 1, 3, 1, 4, 3, []);
				assert.notOk(r.fits, "Span exceeds column boundary");
			});

			test("boundary violation: row span exceeds grid", (assert) => {
				const r = TablarGridHelper.checkCollision(1, 2, 1, 3, 4, 3, []);
				assert.notOk(r.fits, "Span exceeds row boundary");
			});

			test("exclude key: self-exclusion works for exact overlap", (assert) => {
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

			test("multiple collisions returned in occupyingItems", (assert) => {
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
		});

		module("TablarGridHelper - calculateDragOffset (comprehensive)", () => {
			test("grab at origin of item (offset 0,0)", (assert) => {
				const r = TablarGridHelper.calculateDragOffset(3, 2, 3, 2);
				assert.strictEqual(r.offsetColumn, 0, "Zero column offset");
				assert.strictEqual(r.offsetRow, 0, "Zero row offset");
			});

			test("grab at offset within multi-span item", (assert) => {
				// Item at (2,1), user grabs cell (3,2) -- offset is (2-3, 1-2) = (-1, -1)
				const r = TablarGridHelper.calculateDragOffset(2, 1, 3, 2);
				assert.strictEqual(r.offsetColumn, -1, "Column offset");
				assert.strictEqual(r.offsetRow, -1, "Row offset");
			});

			test("positive offset when grab is before item origin", (assert) => {
				// Item at col 3, grab at col 1 -- offset = 3-1 = 2
				const r = TablarGridHelper.calculateDragOffset(3, 3, 1, 1);
				assert.strictEqual(r.offsetColumn, 2, "Positive column offset");
				assert.strictEqual(r.offsetRow, 2, "Positive row offset");
			});

			test("large offset for items far from grab point", (assert) => {
				const r = TablarGridHelper.calculateDragOffset(10, 10, 1, 1);
				assert.strictEqual(r.offsetColumn, 9, "Large column offset");
				assert.strictEqual(r.offsetRow, 9, "Large row offset");
			});

			test("mixed positive/negative offsets", (assert) => {
				// Item at (5,2), grab at (3,4)
				const r = TablarGridHelper.calculateDragOffset(5, 2, 3, 4);
				assert.strictEqual(r.offsetColumn, 2, "Positive column offset");
				assert.strictEqual(r.offsetRow, -2, "Negative row offset");
			});
		});

		// =====================================================================
		// findItemAtPhysicalCell
		// =====================================================================

		module("TablarGridHelper - findItemAtPhysicalCell (rotation 0)", () => {
			const items = [
				{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 },
				{ key: "b", column: 2, row: 1, columnSpan: 2, rowSpan: 1 },
				{ key: "c", column: 1, row: 2, columnSpan: 1, rowSpan: 2 },
			];

			test("returns correct item at single cell", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(1, 1, items, 4, 4, 0);
				assert.ok(result, "Item found");
				assert.strictEqual(result?.key, "a", "Correct item key");
			});

			test("returns undefined for empty cell", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(4, 4, items, 4, 4, 0);
				assert.strictEqual(result, undefined, "No item at empty cell");
			});

			test("returns spanning item at its origin", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(2, 1, items, 4, 4, 0);
				assert.strictEqual(result?.key, "b", "Finds 'b' at its origin");
			});

			test("returns spanning item at every cell within its column span", (assert) => {
				const r1 = TablarGridHelper.findItemAtPhysicalCell(2, 1, items, 4, 4, 0);
				const r2 = TablarGridHelper.findItemAtPhysicalCell(3, 1, items, 4, 4, 0);
				assert.strictEqual(r1?.key, "b", "Finds 'b' at (2,1)");
				assert.strictEqual(r2?.key, "b", "Finds 'b' at (3,1)");
			});

			test("returns spanning item at every cell within its row span", (assert) => {
				const r1 = TablarGridHelper.findItemAtPhysicalCell(1, 2, items, 4, 4, 0);
				const r2 = TablarGridHelper.findItemAtPhysicalCell(1, 3, items, 4, 4, 0);
				assert.strictEqual(r1?.key, "c", "Finds 'c' at (1,2)");
				assert.strictEqual(r2?.key, "c", "Finds 'c' at (1,3)");
			});
		});

		module("TablarGridHelper - findItemAtPhysicalCell with rotation 90", () => {
			// Item at logical (1,1), columnSpan 2, rowSpan 1, on a 4x4 grid.
			// rotateCoordinates at 90: column = maxRows - row - rowSpan + 2 = 4-1-1+2 = 4,
			// row = column = 1, columnSpan = 1, rowSpan = 2.
			// Physical footprint: cells (4,1) and (4,2).
			const items = [{ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }];

			test("finds item at its rotated origin", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(4, 1, items, 4, 4, 90);
				assert.strictEqual(result?.key, "a", "Item found at rotated origin");
			});

			test("finds item at other cells within rotated span", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(4, 2, items, 4, 4, 90);
				assert.strictEqual(result?.key, "a", "Item found in rotated footprint");
			});

			test("returns undefined outside the rotated footprint", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(1, 1, items, 4, 4, 90);
				assert.strictEqual(result, undefined, "Original logical position is empty");
			});
		});

		module("TablarGridHelper - findItemAtPhysicalCell with rotation 180 and 270", () => {
			const items = [{ key: "a", column: 1, row: 1, columnSpan: 2, rowSpan: 1 }];

			test("rotation 180: finds item at mirrored footprint", (assert) => {
				// rotateCoordinates at 180: column = 4-1-2+2 = 3, row = 4-1-1+2 = 4
				// Physical footprint: (3,4) and (4,4)
				const r1 = TablarGridHelper.findItemAtPhysicalCell(3, 4, items, 4, 4, 180);
				const r2 = TablarGridHelper.findItemAtPhysicalCell(4, 4, items, 4, 4, 180);
				assert.strictEqual(r1?.key, "a", "Found at (3,4)");
				assert.strictEqual(r2?.key, "a", "Found at (4,4)");
			});

			test("rotation 180: returns undefined outside footprint", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(1, 1, items, 4, 4, 180);
				assert.strictEqual(result, undefined, "Empty at original corner");
			});

			test("rotation 270: finds item at rotated footprint", (assert) => {
				// rotateCoordinates at 270: column = row = 1, row = 4-1-2+2 = 3
				// columnSpan = rowSpan = 1, rowSpan = columnSpan = 2
				// Physical footprint: (1,3) and (1,4)
				const r1 = TablarGridHelper.findItemAtPhysicalCell(1, 3, items, 4, 4, 270);
				const r2 = TablarGridHelper.findItemAtPhysicalCell(1, 4, items, 4, 4, 270);
				assert.strictEqual(r1?.key, "a", "Found at (1,3)");
				assert.strictEqual(r2?.key, "a", "Found at (1,4)");
			});

			test("rotation 270: returns undefined outside footprint", (assert) => {
				const result = TablarGridHelper.findItemAtPhysicalCell(2, 2, items, 4, 4, 270);
				assert.strictEqual(result, undefined, "Empty outside rotated span");
			});
		});

		// =====================================================================
		// mapPhysicalToLogical
		// =====================================================================

		module("TablarGridHelper - mapPhysicalToLogical roundtrip", () => {
			// Roundtrip: map a physical (col,row) to logical, then rotateCoordinates
			// the logical back (with span 1,1) should return the original physical
			// position.
			const maxColumns = 4;
			const maxRows = 4;

			const roundtrip = (physicalCol: number, physicalRow: number, rotation: number) => {
				const logical = TablarGridHelper.mapPhysicalToLogical(
					physicalCol,
					physicalRow,
					maxColumns,
					maxRows,
					rotation,
				);
				const rotated = TablarGridHelper.rotateCoordinates(
					logical.column,
					logical.row,
					1,
					1,
					maxColumns,
					maxRows,
					rotation,
				);
				return rotated;
			};

			test("rotation 0 roundtrip for all cells", (assert) => {
				for (let c = 1; c <= maxColumns; c++) {
					for (let r = 1; r <= maxRows; r++) {
						const back = roundtrip(c, r, 0);
						assert.strictEqual(back.column, c, `col ${c},${r} @ 0`);
						assert.strictEqual(back.row, r, `row ${c},${r} @ 0`);
					}
				}
			});

			test("rotation 90 roundtrip for all cells", (assert) => {
				for (let c = 1; c <= maxColumns; c++) {
					for (let r = 1; r <= maxRows; r++) {
						const back = roundtrip(c, r, 90);
						assert.strictEqual(back.column, c, `col ${c},${r} @ 90`);
						assert.strictEqual(back.row, r, `row ${c},${r} @ 90`);
					}
				}
			});

			test("rotation 180 roundtrip for all cells", (assert) => {
				for (let c = 1; c <= maxColumns; c++) {
					for (let r = 1; r <= maxRows; r++) {
						const back = roundtrip(c, r, 180);
						assert.strictEqual(back.column, c, `col ${c},${r} @ 180`);
						assert.strictEqual(back.row, r, `row ${c},${r} @ 180`);
					}
				}
			});

			test("rotation 270 roundtrip for all cells", (assert) => {
				for (let c = 1; c <= maxColumns; c++) {
					for (let r = 1; r <= maxRows; r++) {
						const back = roundtrip(c, r, 270);
						assert.strictEqual(back.column, c, `col ${c},${r} @ 270`);
						assert.strictEqual(back.row, r, `row ${c},${r} @ 270`);
					}
				}
			});
		});

		module("TablarGridHelper - mapPhysicalToLogical edge cases", () => {
			test("corners of the grid at rotation 0", (assert) => {
				const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 0);
				assert.deepEqual(tl, { column: 1, row: 1 }, "Top-left");
				const br = TablarGridHelper.mapPhysicalToLogical(4, 3, 4, 3, 0);
				assert.deepEqual(br, { column: 4, row: 3 }, "Bottom-right");
			});

			test("corners of the grid at rotation 180", (assert) => {
				const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 180);
				assert.deepEqual(tl, { column: 4, row: 3 }, "Top-left mirrored");
				const br = TablarGridHelper.mapPhysicalToLogical(4, 3, 4, 3, 180);
				assert.deepEqual(br, { column: 1, row: 1 }, "Bottom-right mirrored");
			});

			test("corners of the grid at rotation 90", (assert) => {
				// At 90, physical (1,1) -> logical column = physicalRow = 1,
				// row = maxRows - physicalCol + 1 = 3.
				const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 90);
				assert.deepEqual(tl, { column: 1, row: 3 }, "Top-left at 90");
			});

			test("corners of the grid at rotation 270", (assert) => {
				// At 270, physical (1,1) -> logical column = maxColumns - physicalRow + 1 = 4,
				// row = physicalCol = 1.
				const tl = TablarGridHelper.mapPhysicalToLogical(1, 1, 4, 3, 270);
				assert.deepEqual(tl, { column: 4, row: 1 }, "Top-left at 270");
			});

			test("1x1 grid: all rotations map (1,1) to (1,1)", (assert) => {
				for (const rotation of [0, 90, 180, 270]) {
					const result = TablarGridHelper.mapPhysicalToLogical(1, 1, 1, 1, rotation);
					assert.deepEqual(
						result,
						{ column: 1, row: 1 },
						`1x1 grid at rotation ${rotation}`,
					);
				}
			});
		});
	},
);
