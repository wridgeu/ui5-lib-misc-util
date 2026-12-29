import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as fc from "fast-check";
import Log from "sap/base/Log";
import GridItem from "../fuzz/grid-item.ts";
import {
	clampGridRect,
	findStrictSwapPosition,
	navigationPlan,
	spansForRotation,
} from "../../src/spatial/GridGeometry.ts";
import { calculateLayout, MAX_GRID_CELLS } from "../../src/spatial/dynamicgrid/GridEngine.ts";
import {
	calculatePosition as cellCalculatePosition,
	checkCollision as cellCheckCollision,
	findNearestFreePosition,
	findNearestFreePositions,
	mapPhysicalToLogical,
	rotateCoordinates,
} from "../../src/spatial/cellgrid/CellGridHelper.ts";
import {
	calculatePosition as basicCalculatePosition,
	checkCollision as basicCheckCollision,
} from "../../src/spatial/basiccellgrid/BasicCellGridHelper.ts";

const ROTATIONS = [0, 90, 180, 270];
const arbRotation = fc.constantFrom(...ROTATIONS);

/** @param {string} id @param {number} col @param {number} row @param {number} colSpan @param {number} rowSpan */
function makeFakeItem(id, col, row, colSpan, rowSpan) {
	return new GridItem({ key: id, column: col, row, columnSpan: colSpan, rowSpan });
}

describe("Shared cell grid geometry", () => {
	it("clamps only the rendered rectangle to the explicit tracks", () => {
		const cell = Object.freeze({ column: 0, row: 5, columnSpan: 7, rowSpan: 0 });
		assert.deepEqual(clampGridRect(cell, 4, 3), {
			column: 1,
			row: 3,
			columnSpan: 4,
			rowSpan: 1,
		});
		const inside = { column: 2, row: 2, columnSpan: 1, rowSpan: 2 };
		assert.deepEqual(clampGridRect(inside, 5, 6), inside);
		assert.deepEqual(
			clampGridRect({ ...inside, column: 9, row: -1, columnSpan: -1, rowSpan: 10 }, 4, 6),
			{ column: 4, row: 1, columnSpan: 1, rowSpan: 6 },
		);
	});

	it("starts beyond the focused edge and scans every cell along it", () => {
		const anchor = { column: 3, row: 4, columnSpan: 2, rowSpan: 3 };
		const bounds = { cols: 8, rows: 9 };
		for (const step of [-1, 1]) {
			assert.deepEqual(navigationPlan(anchor, bounds, step, 0), {
				primary: step > 0 ? 5 : 2,
				limit: step > 0 ? 8 : 1,
				step,
				scanStart: 4,
				scanEnd: 6,
			});
			assert.deepEqual(navigationPlan(anchor, bounds, 0, step), {
				primary: step > 0 ? 7 : 3,
				limit: step > 0 ? 9 : 1,
				step,
				scanStart: 3,
				scanEnd: 4,
			});
		}
	});

	it("rejects invalid coordinates, spans and grid dimensions even without blockers", () => {
		for (const bad of [
			NaN,
			Infinity,
			-Infinity,
			0,
			-1,
			1.5,
			3.5,
			Number.MAX_SAFE_INTEGER + 1,
		]) {
			for (let i = 0; i < 6; i++) {
				const rect = /** @type {[number, number, number, number, number, number]} */ ([
					1, 1, 2, 2, 3, 3,
				]);
				rect[i] = bad;
				assert.deepEqual(cellCheckCollision(...rect, []), {
					fits: false,
					occupyingItems: [],
				});
			}
		}
	});

	it("uses unrotated spans for a positioned item with no rotation API", () => {
		const item = {
			getId: () => "plain",
			getColumn: () => 1,
			getRow: () => 2,
			getColumnSpan: () => 3,
			getRowSpan: () => 2,
		};
		assert.deepEqual(cellCheckCollision(3, 3, 1, 1, 4, 4, [item]).occupyingItems, [item]);
		assert.equal(cellCheckCollision(4, 3, 1, 1, 4, 4, [item]).fits, true);
	});

	it("exchanges axes only on quarter turns", () => {
		const item = new GridItem({ columnSpan: 2, rowSpan: 3 });
		for (const rotation of [0, 180])
			assert.deepEqual(spansForRotation(item, rotation), { columnSpan: 2, rowSpan: 3 });
		for (const rotation of [90, 270])
			assert.deepEqual(spansForRotation(item, rotation), { columnSpan: 3, rowSpan: 2 });
		const rotated = new GridItem({ columnSpan: 2, rowSpan: 3, rotation: 90 });
		assert.equal(cellCheckCollision(3, 2, 1, 1, 4, 4, [rotated]).fits, false);
		assert.equal(cellCheckCollision(2, 3, 1, 1, 4, 4, [rotated]).fits, true);
	});

	it("equidistant strict swaps choose the earlier row", () => {
		const position = findStrictSwapPosition({
			source: { column: 2, row: 2 },
			target: { column: 3, row: 3, columnSpan: 1, rowSpan: 1 },
			displaced: { columnSpan: 2, rowSpan: 2 },
			columns: 4,
			rows: 4,
			others: [],
		});
		assert.deepEqual(position, { column: 2, row: 1 });
	});

	it("a strict swap takes the nearest legal anchor covering the source, with row-major ties", () => {
		const columns = 4;
		const rows = 3;
		const cells = Array.from({ length: columns * rows }, (_, i) => ({
			column: 1 + (i % columns),
			row: 1 + Math.floor(i / columns),
		}));
		const cell = fc.constantFrom(...cells);
		const spans = fc.record({
			columnSpan: fc.integer({ min: 1, max: columns }),
			rowSpan: fc.integer({ min: 1, max: rows }),
		});
		fc.assert(
			fc.property(
				cell,
				cell,
				spans,
				spans,
				fc.subarray(cells),
				(source, drop, dragged, displaced, blockers) => {
					const target = { ...drop, ...dragged };
					const others = blockers.map((pos) => new GridItem(pos));
					// Enumerate covered cells independently of the production rectangle arithmetic.
					const blocked = new Set([
						...blockers,
						...cells.filter(
							({ column, row }) =>
								column >= drop.column &&
								column < drop.column + dragged.columnSpan &&
								row >= drop.row &&
								row < drop.row + dragged.rowSpan,
						),
					]);
					const candidates = cells.filter((anchor) => {
						const covered = cells.filter(
							({ column, row }) =>
								column >= anchor.column &&
								column < anchor.column + displaced.columnSpan &&
								row >= anchor.row &&
								row < anchor.row + displaced.rowSpan,
						);
						return (
							covered.length === displaced.columnSpan * displaced.rowSpan &&
							covered.includes(source) &&
							!covered.some((pos) => blocked.has(pos))
						);
					});
					/** @param {{column:number,row:number}} pos */
					const distance = (pos) =>
						Math.abs(pos.column - source.column) + Math.abs(pos.row - source.row);
					const expected =
						candidates.toSorted((a, b) => distance(a) - distance(b))[0] ?? null;
					assert.deepEqual(
						findStrictSwapPosition({
							source,
							target,
							displaced,
							columns,
							rows,
							others,
						}),
						expected,
					);
				},
			),
			{ seed: 127, numRuns: 500 },
		);
	});
});

describe("GridEngine property-based verification", () => {
	it("reports the rejected item and the conflicting cell, even inside a present span", (t) => {
		const warnings = t.mock.method(Log, "warning");
		const items = [
			{ gridX: 1, gridY: 1, spanX: 2 },
			{ gridX: 2, gridY: 1, present: false },
			{ gridX: 2, gridY: 1, present: false, label: "second gap" },
			{ gridX: 2, gridY: 1, label: "overlap" },
			{ gridX: 0, gridY: 3 },
		];
		const rects = calculateLayout(items, 2, 1);
		assert.ok(rects[0].layout);
		assert.equal(rects[1].redistributed, true);
		for (const { layout, redistributed } of rects.slice(2)) {
			assert.equal(layout, null);
			assert.equal(redistributed, false);
		}
		calculateLayout([], MAX_GRID_CELLS + 1, 1);
		const calls = warnings.mock.calls.map(({ arguments: args }) => args);
		assert.deepEqual(
			calls.map(([, label]) => label),
			["second gap", "overlap", "", ""],
		);
		assert.ok(calls[0][0].includes("cell (2,1)"));
		assert.ok(calls[1][0].includes("cell (2,1)"));
		assert.ok(calls[2][0].includes("(0,3)"));
		assert.ok(calls[3][0].includes(String(MAX_GRID_CELLS)));
		for (const [, , component] of calls)
			assert.equal(component, "ui5.misc.util.spatial.dynamicgrid.GridEngine");
	});

	it("trace counters agree with column redistribution across a wide anchor and a fixed gap", (t) => {
		t.mock.method(Log, "isLoggable", () => true);
		const trace = t.mock.method(Log, "trace");
		const gap = /** @type {const} */ ({ present: false, fillDirection: "Column" });
		const rects = calculateLayout(
			[
				{ gridX: 1, gridY: 1 },
				{ ...gap, gridX: 1, gridY: 2 },
				{ gridX: 1, gridY: 3, spanX: 2 },
				{ ...gap, gridX: 1, gridY: 4 },
				{ gridX: 1, gridY: 5 },
				{ gridX: 1, gridY: 6, present: false, fillDirection: "None" },
				{ gridX: 1, gridY: 7 },
				{ ...gap, gridX: 1, gridY: 8 },
				{ ...gap, gridX: 2, gridY: 1, spanY: 2 },
			],
			2,
			8,
		);
		assert.deepEqual(
			rects.flatMap(({ layout }) => (layout ? [[layout.top, layout.height]] : [])),
			[
				[0, 25],
				[25, 12.5],
				[37.5, 25],
				[75, 25],
			],
		);
		assert.deepEqual(
			rects.filter((r) => r.redistributed).map((r) => r.item.gridY),
			[2, 4, 8],
		);
		const messages = trace.mock.calls.map(({ arguments: args }) => args);
		assert.ok(
			messages.some(
				([msg, grid]) =>
					msg.includes("4 present, 5 col-fill, 1 none") && grid === "2x8 grid",
			),
		);
		assert.ok(
			messages.some(
				([msg, details]) =>
					msg.includes("3 segment(s), 3 repositioned") && details === "2 spacer(s)",
			),
		);
		// In the second column only the wide anchor is occupied. Two gaps are vertical, five horizontal.
		assert.ok(
			messages.some(([msg]) =>
				msg.includes("4 positioned, 2 unabsorbed col-gaps, 5 unabsorbed row-gaps"),
			),
		);
	});

	it("normalizes each span to the grid space remaining after its anchor", () => {
		const cases = /** @type {const} */ ([
			[undefined, 1, 1],
			[NaN, 1, 1],
			[0, 1, 1],
			[-Infinity, 1, 1],
			[2.9, 2, 2],
			[Infinity, 4, 3],
		]);
		for (const [raw, width, height] of cases) {
			const item = { gridX: 2, gridY: 2, spanX: raw, spanY: raw };
			const [rect] = calculateLayout([item], 5, 4);
			assert.deepEqual([item.spanX, item.spanY], [width, height]);
			assert.equal(rect.layout?.height, height * 25);
		}
	});

	it("does not coerce numeric strings supplied by JavaScript callers", () => {
		const item = { gridX: 2, gridY: 2, spanX: "3", spanY: "2" };
		// @ts-expect-error JavaScript callers can supply string spans at runtime.
		const [rect] = calculateLayout([item], 5, 4);
		assert.deepEqual([rect.item.spanX, rect.item.spanY], [1, 1]);
	});

	it("keeps disjoint layouts bounded and independent of item order", () => {
		const arbGridCase = fc
			.record({
				cols: fc.integer({ min: 1, max: 5 }),
				rows: fc.integer({ min: 1, max: 5 }),
				fillDirection: fc.constantFrom("Row", "Column", "None"),
				fillScope: fc.constantFrom("All", "Neighbors"),
				absentMask: fc.array(fc.boolean(), { minLength: 25, maxLength: 25 }),
			})
			.map(({ cols, rows, fillDirection, fillScope, absentMask }) => {
				const items = [];
				let idx = 0;
				for (let y = 1; y <= rows; y++) {
					for (let x = 1; x <= cols; x++) {
						items.push({
							gridX: x,
							gridY: y,
							spanX: 1,
							spanY: 1,
							present: !absentMask[idx++],
							fillDirection,
							fillScope,
						});
					}
				}
				return { cols, rows, items };
			});

		fc.assert(
			fc.property(arbGridCase, ({ cols, rows, items }) => {
				const reversed = items.toReversed().map((item) => ({ ...item }));
				const rects = calculateLayout(items, cols, rows);
				assert.equal(rects.length, items.length);
				assert.deepEqual(calculateLayout(reversed, cols, rows).toReversed(), rects);

				const placed = rects.map((r) => r.layout).filter((layout) => layout !== null);
				let totalArea = 0;
				for (const r of placed) {
					assert.ok(Number.isFinite(r.left) && Number.isFinite(r.top));
					assert.ok(Number.isFinite(r.width) && Number.isFinite(r.height));
					assert.ok(r.left >= -1e-6 && r.top >= -1e-6);
					assert.ok(r.width > 0 && r.height > 0);
					assert.ok(r.left + r.width <= 100 + 1e-4);
					assert.ok(r.top + r.height <= 100 + 1e-4);
					totalArea += r.width * r.height;
				}
				// Pairwise non-overlap
				for (let i = 0; i < placed.length; i++) {
					for (let j = i + 1; j < placed.length; j++) {
						const a = placed[i];
						const b = placed[j];
						const ox =
							Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
						const oy =
							Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
						assert.ok(
							ox <= 1e-4 || oy <= 1e-4,
							`Overlapping rects: ${JSON.stringify([a, b])}`,
						);
					}
				}
				// Area never exceeds 100 x 100
				assert.ok(totalArea <= 10000 + 1e-2);
			}),
			{ numRuns: 200 },
		);
	});

	it("conserves 100% area on full grids across all sizes", () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 1, max: 6 }),
				fc.integer({ min: 1, max: 6 }),
				(cols, rows) => {
					const items = [];
					for (let y = 1; y <= rows; y++) {
						for (let x = 1; x <= cols; x++) {
							items.push({ gridX: x, gridY: y, spanX: 1, spanY: 1, present: true });
						}
					}
					const rects = calculateLayout(items, cols, rows);
					const totalArea = rects.reduce(
						(sum, r) => sum + (r.layout ? r.layout.width * r.layout.height : 0),
						0,
					);
					assert.ok(Math.abs(totalArea - 10000) < 1e-2);
				},
			),
		);
	});
});

describe("CellGridHelper & BasicCellGridHelper property-based verification", () => {
	it("rotateCoordinates and mapPhysicalToLogical are exact inverses for all 4 rotations and positions", () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 2, max: 12 }),
				fc.integer({ min: 2, max: 12 }),
				arbRotation,
				fc.integer({ min: 1, max: 3 }),
				fc.integer({ min: 1, max: 3 }),
				fc.integer({ min: 1, max: 12 }),
				fc.integer({ min: 1, max: 12 }),
				(maxCols, maxRows, rotation, rawSpanX, rawSpanY, rawCol, rawRow) => {
					const colSpan = Math.min(rawSpanX, maxCols);
					const rowSpan = Math.min(rawSpanY, maxRows);
					const col = ((rawCol - 1) % (maxCols - colSpan + 1)) + 1;
					const row = ((rawRow - 1) % (maxRows - rowSpan + 1)) + 1;

					const phys = rotateCoordinates(
						col,
						row,
						colSpan,
						rowSpan,
						maxCols,
						maxRows,
						rotation,
					);
					const back = mapPhysicalToLogical(
						phys.column,
						phys.row,
						maxCols,
						maxRows,
						rotation,
						colSpan,
						rowSpan,
					);
					assert.deepEqual(back, { column: col, row });
				},
			),
		);
	});

	it("orders all legal anchors by drag preference, distance and row-major ties", () => {
		const coord = fc.integer({ min: -2, max: 10 });
		const span = fc.integer({ min: 1, max: 4 });
		const bound = fc.integer({ min: 1, max: 8 });
		const rect = fc.record({ column: coord, row: coord, columnSpan: span, rowSpan: span });
		const cases = fc.record({
			maxColumns: bound,
			maxRows: bound,
			columnSpan: span,
			rowSpan: span,
			sourceCol: coord,
			sourceRow: coord,
			extraBlockers: fc.array(rect, { maxLength: 10 }),
			axisHint: fc.record({
				deltaCol: fc.integer({ min: -3, max: 3 }),
				deltaRow: fc.integer({ min: -3, max: 3 }),
			}),
		});
		fc.assert(
			fc.property(cases, fc.integer({ min: 1, max: 32 }), (options, limit) => {
				const {
					maxColumns,
					maxRows,
					columnSpan,
					rowSpan,
					sourceCol,
					sourceRow,
					extraBlockers,
					axisHint,
				} = options;
				const { deltaCol, deltaRow } = axisHint;
				const positions = [];
				for (let row = 1; row + rowSpan - 1 <= maxRows; row++) {
					for (let column = 1; column + columnSpan - 1 <= maxColumns; column++) {
						const occupied = extraBlockers.some(
							(b) =>
								column < b.column + b.columnSpan &&
								b.column < column + columnSpan &&
								row < b.row + b.rowSpan &&
								b.row < row + rowSpan,
						);
						if (occupied) continue;
						const x = column - sourceCol;
						const y = row - sourceRow;
						const preferred =
							(Math.abs(deltaCol) > Math.abs(deltaRow) &&
								y === 0 &&
								x * deltaCol <= 0) ||
							(Math.abs(deltaRow) > Math.abs(deltaCol) &&
								x === 0 &&
								y * deltaRow <= 0);
						positions.push({
							column,
							row,
							preferred,
							distance: Math.abs(x) + Math.abs(y),
						});
					}
				}
				// A stable sort preserves the enumeration order for equal distances.
				const expected = positions
					.toSorted(
						(a, b) =>
							Number(b.preferred) - Number(a.preferred) || a.distance - b.distance,
					)
					.slice(0, limit)
					.map(({ column, row }) => ({ column, row }));
				const actual = findNearestFreePositions(
					{ ...options, existingItems: [], excludeIds: [] },
					limit,
				);
				assert.deepEqual(actual, expected);
			}),
			{ numRuns: 300 },
		);
	});

	it("findNearestFreePosition returns a Manhattan-optimal, in-bounds, collision-free slot (or null when full)", () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 3, max: 7 }),
				fc.integer({ min: 3, max: 7 }),
				fc.integer({ min: 1, max: 2 }),
				fc.integer({ min: 1, max: 2 }),
				fc.array(
					fc.record({
						col: fc.integer({ min: 1, max: 7 }),
						row: fc.integer({ min: 1, max: 7 }),
					}),
					{ maxLength: 14 },
				),
				fc.integer({ min: 1, max: 7 }),
				fc.integer({ min: 1, max: 7 }),
				(maxCols, maxRows, colSpan, rowSpan, rawItems, prefCol, prefRow) => {
					const items = [];
					for (let i = 0; i < rawItems.length; i++) {
						const c = ((rawItems[i].col - 1) % maxCols) + 1;
						const r = ((rawItems[i].row - 1) % maxRows) + 1;
						if (cellCheckCollision(c, r, 1, 1, maxCols, maxRows, items).fits) {
							items.push(makeFakeItem(`I-${i}`, c, r, 1, 1));
						}
					}
					const targetCol = ((prefCol - 1) % (maxCols - colSpan + 1)) + 1;
					const targetRow = ((prefRow - 1) % (maxRows - rowSpan + 1)) + 1;
					const free = findNearestFreePosition({
						columnSpan: colSpan,
						rowSpan,
						sourceCol: targetCol,
						sourceRow: targetRow,
						maxColumns: maxCols,
						maxRows,
						existingItems: items,
						excludeIds: [],
					});

					// Exhaustive oracle over all valid positions
					let bestDist = Infinity;
					for (let c = 1; c <= maxCols - colSpan + 1; c++) {
						for (let r = 1; r <= maxRows - rowSpan + 1; r++) {
							if (
								cellCheckCollision(c, r, colSpan, rowSpan, maxCols, maxRows, items)
									.fits
							) {
								const d = Math.abs(c - targetCol) + Math.abs(r - targetRow);
								if (d < bestDist) bestDist = d;
							}
						}
					}

					if (bestDist === Infinity) {
						assert.equal(free, null);
					} else {
						assert.ok(free);
						assert.equal(
							cellCheckCollision(
								free.column,
								free.row,
								colSpan,
								rowSpan,
								maxCols,
								maxRows,
								items,
							).fits,
							true,
						);
						assert.equal(
							Math.abs(free.column - targetCol) + Math.abs(free.row - targetRow),
							bestDist,
						);
					}
				},
			),
			{ numRuns: 150 },
		);
	});

	it("calculatePosition always clamps to valid 1-based track bounds for arbitrary coordinates", () => {
		const arbTracks = fc.array(fc.integer({ min: 10, max: 200 }), {
			minLength: 1,
			maxLength: 8,
		});
		fc.assert(
			fc.property(
				arbTracks,
				arbTracks,
				fc.integer({ min: 0, max: 24 }),
				fc.integer({ min: 0, max: 24 }),
				fc.double({ min: -1e5, max: 1e5, noNaN: true }),
				fc.double({ min: -1e5, max: 1e5, noNaN: true }),
				arbRotation,
				(colTracks, rowTracks, colGap, rowGap, x, y, rotation) => {
					const basic = basicCalculatePosition(
						colTracks,
						rowTracks,
						colGap,
						rowGap,
						x,
						y,
					);
					assert.ok(basic.column >= 1 && basic.column <= colTracks.length);
					assert.ok(basic.row >= 1 && basic.row <= rowTracks.length);

					const cols =
						rotation === 90 || rotation === 270 ? rowTracks.length : colTracks.length;
					const rows =
						rotation === 90 || rotation === 270 ? colTracks.length : rowTracks.length;
					const cell = cellCalculatePosition(
						rotation,
						colTracks,
						rowTracks,
						colGap,
						rowGap,
						x,
						y,
						rows,
						cols,
					);
					assert.ok(cell.column >= 1 && cell.column <= cols);
					assert.ok(cell.row >= 1 && cell.row <= rows);
				},
			),
		);
	});

	it("BasicCellGridHelper.checkCollision is symmetric for arbitrary multi-cell footprints", () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 3, max: 8 }),
				fc.integer({ min: 3, max: 8 }),
				fc.integer({ min: 1, max: 3 }),
				fc.integer({ min: 1, max: 3 }),
				fc.integer({ min: 1, max: 3 }),
				fc.integer({ min: 1, max: 3 }),
				fc.integer({ min: 1, max: 8 }),
				fc.integer({ min: 1, max: 8 }),
				fc.integer({ min: 1, max: 8 }),
				fc.integer({ min: 1, max: 8 }),
				(maxCols, maxRows, s1c, s1r, s2c, s2r, rawC1, rawR1, rawC2, rawR2) => {
					const cs1 = Math.min(s1c, maxCols);
					const rs1 = Math.min(s1r, maxRows);
					const cs2 = Math.min(s2c, maxCols);
					const rs2 = Math.min(s2r, maxRows);
					const c1 = ((rawC1 - 1) % (maxCols - cs1 + 1)) + 1;
					const r1 = ((rawR1 - 1) % (maxRows - rs1 + 1)) + 1;
					const c2 = ((rawC2 - 1) % (maxCols - cs2 + 1)) + 1;
					const r2 = ((rawR2 - 1) % (maxRows - rs2 + 1)) + 1;
					const itemA = makeFakeItem("A", c1, r1, cs1, rs1);
					const itemB = makeFakeItem("B", c2, r2, cs2, rs2);
					const ab = basicCheckCollision(c2, r2, cs2, rs2, maxCols, maxRows, [itemA]);
					const ba = basicCheckCollision(c1, r1, cs1, rs1, maxCols, maxRows, [itemB]);
					assert.equal(ab.fits, ba.fits);
				},
			),
		);
	});
});
