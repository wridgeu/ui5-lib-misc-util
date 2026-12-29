/** @file Internal CellGrid geometry and placement helper. @internal */
import { findTrackIndex, isValidPlacementRect, overlapsRect, type GridRect } from "../GridGeometry";
import type CellGridItem from "./CellGridItem";
import type Rotation from "./Rotation";
import type PlacementMode from "./PlacementMode";
import type DisplacementPlacement from "./DisplacementPlacement";

/**
 * Where one displaced item lands inside a frame. Frame-relative geometry
 * only: the control stamps `itemKey`, `parent`, and `parentKey` onto the
 * result before it reaches a consumer.
 */
export type PlacementGeometry = Omit<DisplacementPlacement, "itemKey" | "parent" | "parentKey">;

/**
 * Map pixel coordinates to a grid cell position, accounting for rotation
 * and the actual computed track sizes of the rendered CSS Grid.
 *
 * Cells in a CellGrid can have arbitrary widths (`"1fr"`, `"5rem"`, `"auto"`,
 * mixed) and the grid container can be wider than the sum of the cell tracks,
 * so dividing `containerWidth / columns` would put the cursor in the wrong
 * cell whenever the grid does not exactly fill its container. Instead, walk
 * the actual track sizes (read from `getComputedStyle().gridTemplateColumns`
 * / `gridTemplateRows` by the caller) and find which track contains the
 * cursor, accounting for the gap between tracks.
 *
 * @param rotation - Rotation in degrees (0, 90, 180, 270)
 * @param columnTracks - Computed pixel widths of each physical column, in order
 * @param rowTracks - Computed pixel heights of each physical row, in order
 * @param columnGap - Gap between columns in pixels
 * @param rowGap - Gap between rows in pixels
 * @param x - Horizontal pixel offset from the grid container's inline-start
 *            edge (the right edge under RTL)
 * @param y - Vertical pixel offset from grid container top edge
 * @param rows - Number of logical rows
 * @param columns - Number of logical columns
 * @returns The 1-based logical column and row
 */
export function calculatePosition(
	rotation: Rotation,
	columnTracks: number[],
	rowTracks: number[],
	columnGap: number,
	rowGap: number,
	x: number,
	y: number,
	rows: number,
	columns: number,
): { column: number; row: number } {
	// An empty track list would make findTrackIndex return an out-of-range 0.
	// Fall back to the (1, 1) cell so callers get a stable, in-range result.
	if (columnTracks.length === 0 || rowTracks.length === 0) {
		return { column: 1, row: 1 };
	}

	const physicalCol = findTrackIndex(columnTracks, columnGap, x);
	const physicalRow = findTrackIndex(rowTracks, rowGap, y);

	return mapPhysicalToLogical(physicalCol, physicalRow, columns, rows, rotation);
}

/**
 * Map physical (rendered) grid position to logical grid position based on rotation.
 */
export function mapPhysicalToLogical(
	physicalCol: number,
	physicalRow: number,
	maxColumns: number,
	maxRows: number,
	rotation: Rotation,
	columnSpan = 1,
	rowSpan = 1,
): { column: number; row: number } {
	switch (rotation) {
		case 90:
			return { column: physicalRow, row: maxRows - physicalCol - rowSpan + 2 };
		case 180:
			return {
				column: maxColumns - physicalCol - columnSpan + 2,
				row: maxRows - physicalRow - rowSpan + 2,
			};
		case 270:
			return { column: maxColumns - physicalRow - columnSpan + 2, row: physicalCol };
		default: // 0
			return { column: physicalCol, row: physicalRow };
	}
}

/**
 * Apply rotation transform to logical grid coordinates for rendering.
 * Converts logical (column, row) to physical (rendered) position.
 *
 * @param column - 1-based logical column
 * @param row - 1-based logical row
 * @param columnSpan - Number of columns the item spans
 * @param rowSpan - Number of rows the item spans
 * @param maxColumns - Total logical columns in the grid
 * @param maxRows - Total logical rows in the grid
 * @param rotation - Rotation in degrees (0, 90, 180, 270)
 * @returns The physical column, row, columnSpan, and rowSpan after rotation
 */
export function rotateCoordinates(
	column: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	maxColumns: number,
	maxRows: number,
	rotation: Rotation,
): { column: number; row: number; columnSpan: number; rowSpan: number } {
	switch (rotation) {
		case 90:
			return {
				column: maxRows - row - rowSpan + 2,
				row: column,
				columnSpan: rowSpan,
				rowSpan: columnSpan,
			};
		case 180:
			return {
				column: maxColumns - column - columnSpan + 2,
				row: maxRows - row - rowSpan + 2,
				columnSpan,
				rowSpan,
			};
		case 270:
			return {
				column: row,
				row: maxColumns - column - columnSpan + 2,
				columnSpan: rowSpan,
				rowSpan: columnSpan,
			};
		default: // 0
			return { column, row, columnSpan, rowSpan };
	}
}

/**
 * Which way a resize grows on screen, as a sign per axis.
 *
 * A resize only ever extends an item's far edge: `column` / `row` stay put
 * while the spans grow. {@link rotateCoordinates} maps that far edge onto a
 * different physical corner per rotation - at 90 and 180 a wider span lowers
 * the physical column, at 180 and 270 a taller one lowers the physical row -
 * so the corner that stays put is not always the top-left. RTL mirrors the
 * horizontal axis once more between the grid and the screen.
 *
 * The grip is rendered on the corner the two moving edges meet, and both the
 * pointer and keyboard paths fold these signs in before touching a span, so
 * the edge always travels the way the gesture points.
 *
 * @param rotation - Control rotation in degrees (0, 90, 180, 270)
 * @param rtl - Whether the page runs right-to-left
 * @returns `1` when growth runs right / down, `-1` when it runs left / up
 */
export function resizeGrowthSigns(rotation: Rotation, rtl: boolean): { x: number; y: number } {
	const physicalX = rotation === 90 || rotation === 180 ? -1 : 1;
	const physicalY = rotation === 180 || rotation === 270 ? -1 : 1;
	return { x: rtl ? -physicalX : physicalX, y: physicalY };
}

export { calculateDragOffset, checkCollision, type GridRect } from "../GridGeometry";

/**
 * Options for `findNearestFreePosition`.
 *
 * @internal
 */
export interface FindNearestFreePositionOptions {
	/** Width of the item to place (columns). */
	columnSpan: number;
	/** Height of the item to place (rows). */
	rowSpan: number;
	/** 1-based column to measure distance from (item's current or origin column). */
	sourceCol: number;
	/** 1-based row to measure distance from. */
	sourceRow: number;
	/** Total columns in the grid. */
	maxColumns: number;
	/** Total rows in the grid. */
	maxRows: number;
	/** Currently placed items to check against. */
	existingItems: Pick<CellGridItem, "getId" | "getColumn" | "getRow" | "getEffectiveSpans">[];
	/** Ids to ignore (e.g. the moving item itself, or an item being swapped aside). */
	excludeIds: string[];
	/** Additional rects that must not be overlapped (e.g. a dragged item projected onto its new target). */
	extraBlockers?: GridRect[];
	/** Drag delta (target - source) used to bias sort toward axis-preserving displacement. */
	axisHint?: { deltaCol: number; deltaRow: number };
}

/**
 * Search for the nearest position where an item of the given span fits without
 * colliding with any existing item, any additional synthetic blocker, or
 * exceeding the grid bounds.
 *
 * Sort order is axis-biased when `axisHint` is given: candidates along the
 * dominant drag axis, toward the vacated source, are preferred. Falls back to
 * pure Manhattan when no hint is given, when the drag is exactly diagonal
 * (|dx| === |dy|), or when no axial candidate fits.
 *
 * Returns `null` when no candidate position fits. Common triggers:
 *  - the grid is fully occupied (every cell already covered by an item or
 *    `extraBlockers` rect, with `excludeIds` not freeing a fitting slot);
 *  - the requested span exceeds the remaining bounds (e.g. `columnSpan`
 *    larger than `maxColumns`);
 *  - either span is non-positive (zero or negative).
 * Callers planning placement (e.g. swap, rotation) must handle the `null`
 * return as a "Blocked" outcome.
 *
 * @internal Exported so the CellGrid control and its QUnit tests can share
 *   the implementation. Not part of the public API of the `spatial/cellgrid`
 *   module; signature and behavior may change without a semver major bump.
 *
 * @param options - All inputs as a single options object.
 * @returns The nearest free position, or null if none exists.
 */
export function findNearestFreePosition(
	options: FindNearestFreePositionOptions,
): { column: number; row: number } | null {
	const [first] = findNearestFreePositions(options, 1);
	return first ?? null;
}

/**
 * Enumerate up to `limit` nearest free positions, ordered by the same tiered
 * scoring as {@link findNearestFreePosition}. Used by
 * {@link findMultiItemDisplacement}'s backtracking fallback to try alternate
 * candidates when a greedy first choice cascades into a dead end. Invalid
 * grid dimensions, source coordinates, blocker geometry or limits yield no positions.
 * Sources and blockers may extend past the grid, but must use whole cells.
 *
 * @internal Same stability caveats as {@link findNearestFreePosition}.
 */
export function findNearestFreePositions(
	options: FindNearestFreePositionOptions,
	limit: number,
): { column: number; row: number }[] {
	const { columnSpan, rowSpan, maxColumns, maxRows } = options;
	if (!Number.isSafeInteger(limit) || limit < 1) return [];
	// If the footprint cannot fit at the origin it cannot fit anywhere.
	if (!isValidPlacementRect(1, 1, columnSpan, rowSpan, maxColumns, maxRows)) return [];
	const maxCol = maxColumns - columnSpan + 1;
	const maxRow = maxRows - rowSpan + 1;

	const { sourceCol, sourceRow, axisHint } = options;
	if (!Number.isSafeInteger(sourceCol) || !Number.isSafeInteger(sourceRow)) return [];
	// The portion of the distance outside the grid is shared by every anchor.
	const originCol = Math.max(1, Math.min(sourceCol, maxCol));
	const originRow = Math.max(1, Math.min(sourceRow, maxRow));
	const { deltaCol = 0, deltaRow = 0 } = axisHint ?? {};
	const horizontal = Math.abs(deltaCol);
	const vertical = Math.abs(deltaRow);

	const pending: RankedRegion[] = [];
	const results: { column: number; row: number }[] = [];

	// The closest point in a free rectangle is the source projected onto it.
	// If any point there lies on the preferred ray, this point does too.
	const offer = (region: AnchorRegion): void => {
		const { left, top, right, bottom } = region;
		if (left >= right || top >= bottom) return;
		const column = Math.max(left, Math.min(right - 1, sourceCol));
		const row = Math.max(top, Math.min(bottom - 1, sourceRow));
		const dc = column - sourceCol;
		const dr = row - sourceRow;
		const preferred =
			(horizontal > vertical && dr === 0 && Math.sign(dc) !== Math.sign(deltaCol)) ||
			(vertical > horizontal && dc === 0 && Math.sign(dr) !== Math.sign(deltaRow));
		const candidate = {
			...region,
			column,
			row,
			preferred,
			dx: Math.abs(column - originCol),
			dy: Math.abs(row - originRow),
		};

		// Each region contributes at least one distinct result. Lower-ranked
		// regions cannot enter the first limit, even after splitting the winner.
		const rank = pending.findIndex((other) => compareRegions(candidate, other) < 0);
		if (rank === -1) {
			if (pending.length < limit) pending.push(candidate);
			return;
		}
		pending.splice(rank, 0, candidate);
		if (pending.length > limit) pending.pop();
	};

	for (const region of freeAnchorRegions(options, maxCol, maxRow)) offer(region);
	while (pending.length > 0) {
		const { column, row, left, top, right, bottom } = pending.shift()!;
		results.push({ column, row });
		if (results.length === limit) break;
		// Partition around the selected anchor. Its row is split at the column.
		offer({ left, top, right, bottom: row });
		offer({ left, top: row + 1, right, bottom });
		offer({ left, top: row, right: column, bottom: row + 1 });
		offer({ left: column + 1, top: row, right, bottom: row + 1 });
	}
	return results;
}

/** Half-open bounds of legal top-left positions, independent of the item size. */
interface AnchorRegion {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

interface RankedRegion extends AnchorRegion {
	column: number;
	row: number;
	preferred: boolean;
	dx: number;
	dy: number;
}

function compareRegions(a: RankedRegion, b: RankedRegion): number {
	// Subtract each axis before adding to avoid rounding two large distances to a tie.
	return (
		Number(b.preferred) - Number(a.preferred) ||
		a.dx - b.dx + (a.dy - b.dy) ||
		a.row - b.row ||
		a.column - b.column
	);
}

/**
 * Expand occupied rectangles by the requested footprint to get blocked anchors.
 * The union of blocked columns changes only where a blocker starts or ends.
 * Sweep those row boundaries so even a large, sparse grid needs storage only
 * for its blockers, never a bitmap or a sorted list of every cell.
 */
function* freeAnchorRegions(
	options: FindNearestFreePositionOptions,
	maxCol: number,
	maxRow: number,
): Generator<AnchorRegion> {
	const { columnSpan, rowSpan, excludeIds, existingItems, extraBlockers = [] } = options;
	const excluded = new Set(excludeIds);
	const blockers = existingItems
		.filter((item) => !excluded.has(item.getId()))
		.map((item) => ({
			...item.getEffectiveSpans(),
			column: item.getColumn(),
			row: item.getRow(),
		}))
		.concat(extraBlockers);
	type Interval = Pick<AnchorRegion, "left" | "right">;
	if (
		blockers.some(
			(rect) =>
				!Number.isSafeInteger(rect.column) ||
				!Number.isSafeInteger(rect.row) ||
				!Number.isSafeInteger(rect.columnSpan) ||
				!Number.isSafeInteger(rect.rowSpan) ||
				rect.columnSpan < 1 ||
				rect.rowSpan < 1,
		)
	)
		return;

	const events: { row: number; interval: Interval; entering: boolean }[] = [];
	for (const rect of blockers) {
		const left = Math.max(1, rect.column - (columnSpan - 1));
		const top = Math.max(1, rect.row - (rowSpan - 1));
		const right = Math.min(maxCol + 1, rect.column + rect.columnSpan);
		const bottom = Math.min(maxRow + 1, rect.row + rect.rowSpan);
		if (left >= right || top >= bottom) continue;
		const interval = { left, right };
		events.push(
			{ row: top, interval, entering: true },
			{ row: bottom, interval, entering: false },
		);
	}
	events.sort((a, b) => a.row - b.row);
	const active = new Set<Interval>();
	let cursor = 0;
	for (let top = 1; top <= maxRow;) {
		while (events[cursor]?.row === top) {
			const { entering, interval } = events[cursor++];
			if (entering) active.add(interval);
			else active.delete(interval);
		}
		const bottom = events[cursor]?.row ?? maxRow + 1;
		let left = 1;
		const byColumn = [...active];
		byColumn.sort((a, b) => a.left - b.left);
		for (const blocked of byColumn) {
			if (left < blocked.left) yield { left, top, right: blocked.left, bottom };
			left = Math.max(left, blocked.right);
		}
		if (left <= maxCol) yield { left, top, right: maxCol + 1, bottom };
		top = bottom;
	}
}

/**
 * Find the item occupying a physical grid cell, accounting for spans and rotation.
 */
export function findItemAtPhysicalCell(
	physicalCol: number,
	physicalRow: number,
	items: CellGridItem[],
	maxColumns: number,
	maxRows: number,
	rotation: Rotation,
): CellGridItem | undefined {
	for (const item of items) {
		const spans = item.getEffectiveSpans();
		const rotated = rotateCoordinates(
			item.getColumn(),
			item.getRow(),
			spans.columnSpan,
			spans.rowSpan,
			maxColumns,
			maxRows,
			rotation,
		);
		if (
			physicalCol >= rotated.column &&
			physicalCol < rotated.column + rotated.columnSpan &&
			physicalRow >= rotated.row &&
			physicalRow < rotated.row + rotated.rowSpan
		) {
			return item;
		}
	}
	return undefined;
}

/**
 * Options for {@link findMultiItemDisplacement}.
 *
 * @internal
 */
export interface FindMultiItemDisplacementOptions {
	/** The rectangle the dragged item will occupy after the drop. */
	draggedNewRect: GridRect;
	/** The rectangle vacated by the dragged item (its current position). */
	draggedSourceRect: GridRect;
	/** Items occupying `draggedNewRect` that must be displaced. */
	occupyingItems: CellGridItem[];
	/** Grid column count. */
	maxColumns: number;
	/** Grid row count. */
	maxRows: number;
	/** All items on the grid (including the dragged item and the occupyingItems).
	 * The helper filters out occupyingItems and the dragged item internally. */
	allItems: CellGridItem[];
	/** Id of the dragged item (used to exclude it from collision checks). */
	draggedItemId: string;
	/** Placement mode that governs whether nearest-fit search is allowed. */
	placementMode: PlacementMode;
}

/**
 * Candidate cap per displaced item in the backtracking fallback. Realistic
 * cascade cases (swap that greedy misses) resolve at the 2nd or 3rd nearest
 * slot in constructed examples; K=3 covers them without inflating the
 * combinatorial space unnecessarily (K^N grows fast with N).
 */
const MULTI_DISPLACEMENT_CANDIDATE_K = 3;

/**
 * Hard cap on recursion states the backtracking fallback may visit before
 * giving up and returning `null`. Protects against pathological grids where
 * K^N would otherwise explode: K=3, N=10 is 59049 branches; the cap keeps
 * the worst case bounded and the primary algorithm deterministic. Exhaustive
 * search is guaranteed for N ≤ 3 (K=3 → at most 3+9+27 = 39 states); N = 4
 * (up to 120 states) can be truncated.
 */
const MULTI_DISPLACEMENT_STATE_CAP = 50;

/**
 * Compute new positions for every item displaced by a swap-drop, or return
 * `null` if no valid assignment exists.
 *
 * In `Strict` mode, the algorithm only tries to tile the displaced items
 * exactly inside `draggedSourceRect`. No nearest-fit search is performed.
 *
 * In `NearestFit` mode, an ordered-greedy primary pass runs first: items are
 * sorted largest-span-first (tiebreak by Manhattan distance to the source
 * rect) and each is placed at its single best candidate. If that fails, a
 * bounded backtracking fallback tries up to {@link MULTI_DISPLACEMENT_CANDIDATE_K}
 * candidates per item, capped at {@link MULTI_DISPLACEMENT_STATE_CAP} total
 * state visits.
 *
 * @internal Exported so the CellGrid control and its QUnit tests can share
 *   the implementation.
 *
 * @param options - All inputs as a single options object.
 * @returns An array of placements in `occupyingItems` order, or `null`.
 */
export function findMultiItemDisplacement(
	options: FindMultiItemDisplacementOptions,
): PlacementGeometry[] | null {
	const {
		draggedNewRect,
		draggedSourceRect,
		occupyingItems,
		maxColumns,
		maxRows,
		allItems,
		draggedItemId,
		placementMode,
	} = options;

	if (occupyingItems.length === 0) return [];
	if (occupyingItems.some((it) => !it.getDisplaceable())) return null;

	const excludeIds = new Set<string>([draggedItemId]);
	for (const it of occupyingItems) excludeIds.add(it.getId());
	const otherItems = allItems.filter((it) => !excludeIds.has(it.getId()));

	// Order displaced items: largest span first, then by Manhattan distance
	// from the item's top-left cell to the nearest cell of the source rect.
	// Placing the hardest-to-fit items first while the grid is most empty
	// maximises the chance the greedy pass succeeds.
	const ordered = occupyingItems
		.map((item, originalIndex) => {
			const spans = item.getEffectiveSpans();
			const area = spans.columnSpan * spans.rowSpan;
			const distToSource = manhattanToRect(
				item.getColumn(),
				item.getRow(),
				draggedSourceRect,
			);
			return { item, spans, area, distToSource, originalIndex };
		})
		// The map above just allocated this array and nothing else aliases it,
		// so there is no shared state for the rule to protect here, while
		// toSorted would copy it again on every displacement search, which
		// runs per drag-move frame.
		// oxlint-disable-next-line unicorn/no-array-sort
		.sort(
			(a, b) =>
				b.area - a.area ||
				a.distToSource - b.distToSource ||
				a.originalIndex - b.originalIndex,
		);

	if (placementMode === "Strict") {
		const result = tileIntoSourceRect(ordered, draggedSourceRect, draggedNewRect);
		return result && restoreOriginalOrder(result, occupyingItems);
	}

	// NearestFit: greedy primary pass.
	const greedy = tryGreedy(
		ordered,
		draggedNewRect,
		draggedSourceRect,
		maxColumns,
		maxRows,
		otherItems,
	);
	if (greedy) return restoreOriginalOrder(greedy, occupyingItems);

	// NearestFit: bounded backtracking fallback.
	const visited = { count: 0 };
	const backtracked = tryBacktrack(
		ordered,
		0,
		[],
		draggedNewRect,
		draggedSourceRect,
		maxColumns,
		maxRows,
		otherItems,
		visited,
	);
	return backtracked && restoreOriginalOrder(backtracked, occupyingItems);
}

interface OrderedItem {
	item: CellGridItem;
	spans: { columnSpan: number; rowSpan: number };
	area: number;
	distToSource: number;
	originalIndex: number;
}

function manhattanToRect(col: number, row: number, rect: GridRect): number {
	const dx = Math.max(0, rect.column - col, col - (rect.column + rect.columnSpan - 1));
	const dy = Math.max(0, rect.row - row, row - (rect.row + rect.rowSpan - 1));
	return dx + dy;
}

/**
 * Try to place each ordered item within `source`, using the top-left-most
 * free cell that does not overlap an already-placed item or the dragged
 * item's new footprint. Returns null if any item cannot fit.
 *
 * `draggedNewRect` is excluded so in-place rotation (where the source and
 * new footprints overlap) does not place displaced items into cells the
 * dragged item now occupies. For pure moves (source and new disjoint),
 * the exclusion is a no-op.
 */
function tileIntoSourceRect(
	ordered: OrderedItem[],
	source: GridRect,
	draggedNewRect: GridRect,
): PlacementGeometry[] | null {
	const placed: PlacementGeometry[] = [];
	for (const o of ordered) {
		const { item, spans } = o;
		let chosen: { column: number; row: number } | null = null;
		outer: for (let r = source.row; r <= source.row + source.rowSpan - spans.rowSpan; r++) {
			for (
				let c = source.column;
				c <= source.column + source.columnSpan - spans.columnSpan;
				c++
			) {
				if (overlapsPlaced(c, r, spans.columnSpan, spans.rowSpan, placed)) continue;
				if (overlapsRect(c, r, spans.columnSpan, spans.rowSpan, draggedNewRect)) continue;
				chosen = { column: c, row: r };
				break outer;
			}
		}
		if (!chosen) return null;
		placed.push({ item, column: chosen.column, row: chosen.row });
	}
	return placed;
}

function overlapsPlaced(
	c: number,
	r: number,
	cs: number,
	rs: number,
	placed: PlacementGeometry[],
): boolean {
	for (const p of placed) {
		const pSpans = p.item.getEffectiveSpans();
		const noOverlap =
			p.column >= c + cs ||
			c >= p.column + pSpans.columnSpan ||
			p.row >= r + rs ||
			r >= p.row + pSpans.rowSpan;
		if (!noOverlap) return true;
	}
	return false;
}

function tryGreedy(
	ordered: OrderedItem[],
	draggedNewRect: GridRect,
	draggedSourceRect: GridRect,
	maxColumns: number,
	maxRows: number,
	otherItems: CellGridItem[],
): PlacementGeometry[] | null {
	const placed: PlacementGeometry[] = [];
	for (const o of ordered) {
		const candidates = candidatesForItem(
			o,
			placed,
			draggedNewRect,
			draggedSourceRect,
			maxColumns,
			maxRows,
			otherItems,
			1,
		);
		if (candidates.length === 0) return null;
		placed.push({ item: o.item, column: candidates[0].column, row: candidates[0].row });
	}
	return placed;
}

function tryBacktrack(
	ordered: OrderedItem[],
	index: number,
	placed: PlacementGeometry[],
	draggedNewRect: GridRect,
	draggedSourceRect: GridRect,
	maxColumns: number,
	maxRows: number,
	otherItems: CellGridItem[],
	visited: { count: number },
): PlacementGeometry[] | null {
	if (index >= ordered.length) return placed.slice();
	if (visited.count >= MULTI_DISPLACEMENT_STATE_CAP) return null;
	const o = ordered[index];
	const candidates = candidatesForItem(
		o,
		placed,
		draggedNewRect,
		draggedSourceRect,
		maxColumns,
		maxRows,
		otherItems,
		MULTI_DISPLACEMENT_CANDIDATE_K,
	);
	for (const cand of candidates) {
		visited.count++;
		if (visited.count > MULTI_DISPLACEMENT_STATE_CAP) return null;
		placed.push({ item: o.item, column: cand.column, row: cand.row });
		const result = tryBacktrack(
			ordered,
			index + 1,
			placed,
			draggedNewRect,
			draggedSourceRect,
			maxColumns,
			maxRows,
			otherItems,
			visited,
		);
		if (result) return result;
		placed.pop();
	}
	return null;
}

function candidatesForItem(
	o: OrderedItem,
	placed: PlacementGeometry[],
	draggedNewRect: GridRect,
	draggedSourceRect: GridRect,
	maxColumns: number,
	maxRows: number,
	otherItems: CellGridItem[],
	limit: number,
): { column: number; row: number }[] {
	const placedBlockers: GridRect[] = placed.map((p) => {
		const s = p.item.getEffectiveSpans();
		return { column: p.column, row: p.row, columnSpan: s.columnSpan, rowSpan: s.rowSpan };
	});
	// Source column/row used for axis hint and distance bias: the item's current
	// top-left, so displacement prefers staying near where the item already is.
	return findNearestFreePositions(
		{
			columnSpan: o.spans.columnSpan,
			rowSpan: o.spans.rowSpan,
			sourceCol: o.item.getColumn(),
			sourceRow: o.item.getRow(),
			maxColumns,
			maxRows,
			existingItems: otherItems,
			excludeIds: [],
			extraBlockers: [draggedNewRect, ...placedBlockers],
			// Axis hint follows the "drag direction" convention used by
			// findNearestFreePosition: delta = new - source. The search's
			// tier-0 scoring then biases candidates toward the vacated
			// source (opposite the drag), which is exactly what we want.
			axisHint: {
				deltaCol: draggedNewRect.column - draggedSourceRect.column,
				deltaRow: draggedNewRect.row - draggedSourceRect.row,
			},
		},
		limit,
	);
}

function restoreOriginalOrder(
	placements: PlacementGeometry[],
	originalItems: CellGridItem[],
): PlacementGeometry[] {
	const byId = new Map<string, PlacementGeometry>();
	for (const p of placements) byId.set(p.item.getId(), p);
	const result: PlacementGeometry[] = [];
	for (const it of originalItems) {
		const p = byId.get(it.getId());
		if (p) result.push(p);
	}
	return result;
}
