import Log from "sap/base/Log";

import type FillDirection from "./FillDirection";
import type FillScope from "./FillScope";

/**
 * Input to the engine. `DynamicGridItem.toEngineItem()` produces one of
 * these per element, with `ref` set to the owning element so the renderer
 * can map rects back to UI5 elements after `calculateLayout`.
 *
 * Only `gridX` and `gridY` are required; they identify the cell. Every
 * other field is honestly optional because the engine defaults them at
 * Phase 0:
 *
 * - `spanX` / `spanY` default to `1` (single-cell footprint)
 * - `present` defaults to `true`
 * - `fillDirection` defaults to `"Row"` (only consulted for absent items)
 * - `fillScope` defaults to `"All"`
 *
 * The control's `toEngineItem()` always provides every field explicitly.
 * Direct callers (snapshot tests, fuzz, downstream consumers) can omit any
 * non-position field and rely on the documented defaults.
 */
export interface EngineItem {
	/** 1-based column. Required; out-of-range values cause the engine to drop the item with a warning. */
	gridX: number;
	/** 1-based row. Required; out-of-range values cause the engine to drop the item with a warning. */
	gridY: number;
	/** Column span (>= 1). Defaults to `1`. The engine clamps to the grid remainder. */
	spanX?: number;
	/** Row span (>= 1). Defaults to `1`. The engine clamps to the grid remainder. */
	spanY?: number;
	/** Whether the cell is visible. Defaults to `true`. Absent cells become gaps. */
	present?: boolean;
	/** Redistribution axis for absent cells. Defaults to `"Row"`. */
	fillDirection?: FillDirection;
	/** Redistribution scope for absent cells. Defaults to `"All"`. */
	fillScope?: FillScope;
	/** Opaque passthrough. The engine ignores it; the renderer uses it to round-trip back to the owning UI5 element. */
	ref?: unknown;
}

/** Percentage-based rect. All values in `[0, 100]`. */
export interface EngineLayout {
	left: number;
	top: number;
	width: number;
	height: number;
}

/**
 * Engine output. `item` is reference-equal to the corresponding input
 * item. `layout` is `null` for invalid items, for every absent item
 * (regardless of whether the gap was absorbed), and for present items
 * that could not be placed. `redistributed` is meaningful only for
 * absent items: `true` iff the gap's space was fully absorbed by
 * neighboring cells.
 */
export interface EngineRect {
	item: EngineItem;
	layout: EngineLayout | null;
	redistributed: boolean;
}

/**
 * GridEngine: Adaptive Track Redistribution (ATR) layout algorithm.
 *
 * Pure layout-calculation module. Computes percentage-space rects for a
 * row/column grid where absent cells can redistribute their track space
 * to the remaining present cells on a per-row/per-column basis (unlike
 * CSS Grid's global track sizing).
 *
 * The algorithm runs in three phases:
 *
 *   Phase 0  Validate positions, normalise spans, classify items into
 *            present/absent, and build per-column/per-row indices.
 *   Phase 1  Column tracks: redistribute vertical space within each
 *            column. Produces a customY map (top/height) for cells
 *            that moved off their natural row position.
 *   Phase 2  Row tracks: redistribute horizontal space within each
 *            row, respecting anchors (span-above cells, rigid spanY>1
 *            cells, column-fill covered columns) as segment barriers.
 *
 * The implementation is deterministic: no randomness, no wall-clock
 * reads, no environment-dependent iteration order beyond the stable
 * numeric sorts applied explicitly inside each phase.
 *
 * ================================================================
 * LAYOUT GUIDE
 * ================================================================
 *
 * Item properties:
 *   gridX, gridY     position (1-based, required)
 *   spanX, spanY     size in grid units (default 1)
 *   present          true = visible cell, false = absent (gap)
 *   fillDirection    "Row" | "Column" | "None"
 *   fillScope        "All" | "Neighbors"  (row fill only)
 *
 *
 * --- A. Row fill: horizontal redistribution ---
 *
 * When a cell is absent with fillDirection "Row", its horizontal space
 * is distributed to the other cells in the same row. Each row
 * redistributes independently (this is what CSS Grid cannot do).
 *
 *   Input (4x2):                      Output:
 *   +----+----+----+----+             +----+----+----+----+
 *   | A1 | B1 | C1 | D1 |             | A1 | B1 | C1 | D1 |  <- 25% each
 *   +----+----+----+----+     ->      +------+------+------+
 *   | A2 | B2 | .. | D2 |             |  A2  |  B2  |  D2  |  <- 33% each
 *   +----+----+----+----+             +------+------+------+
 *
 *   C2: { present: false, fillDirection: "Row" }
 *
 *
 * --- B. Column fill: vertical redistribution ---
 *
 * When a cell is absent with fillDirection "Column", its vertical space
 * is distributed to the other cells in the same column.
 *
 *   Input (3x4):              Output:
 *   +----+----+----+          +----+----+--------+
 *   | A1 | B1 | C1 |          | A1 | B1 |   C1   |
 *   +----+----+----+          +----+----+        |  <- C1: 33% height
 *   | A2 | B2 | C2 |          | A2 | B2 |--------+
 *   +----+----+----+   ->     +----+----+   C2   |
 *   | A3 | B3 | .. |          | A3 | B3 |        |  <- C2: 33% height
 *   +----+----+----+          +----+----+--------+
 *   | A4 | B4 | C4 |          | A4 | B4 |   C4   |  <- C4: 33% height
 *   +----+----+----+          +----+----+--------+
 *
 *   C3: { present: false, fillDirection: "Column" }
 *
 *
 * --- C. Uneven columns (different row counts) ---
 *
 * When some columns have fewer items than others, you must provide
 * explicit absent items with fillDirection "Column" for the missing
 * positions. Without them, the engine defaults to row fill.
 *
 *   Scenario: cols A-B have 4 rows, col C has only 2.
 *
 *   +----+----+--------+
 *   | A1 | B1 |   C1   |  <- C1: 50% height
 *   +----+----+        |
 *   | A2 | B2 |--------+
 *   +----+----+   C2   |  <- C2: 50% height
 *   | A3 | B3 |        |
 *   +----+----+--------+
 *   | A4 | B4 |  (none)|
 *   +----+----+--------+
 *
 *   Required items for column C:
 *     { gridX:3, gridY:1, present:true,  label:"C1" }
 *     { gridX:3, gridY:2, present:true,  label:"C2" }
 *     { gridX:3, gridY:3, present:false, fillDirection:"Column" }
 *     { gridX:3, gridY:4, present:false, fillDirection:"Column" }
 *
 *   WITHOUT the explicit absent items: positions default to row fill
 *   and C1/C2 stay at natural 25% height. Usually not desired.
 *
 *
 * --- D. None fill: placeholder (no redistribution) ---
 *
 * fillDirection "None" preserves the absent cell's space as a visible
 * gap; no redistribution.
 *
 *   +----+----+----+              +----+----+----+
 *   | A1 | B1 | C1 |              | A1 | B1 | C1 |
 *   +----+----+----+     ->       +----+----+----+
 *   | A2 | .. | C2 |              | A2 | // | C2 |  <- B2: placeholder
 *   +----+----+----+              +----+----+----+
 *
 *
 * --- E. Barriers: isolating redistribution ---
 *
 * A "None" cell acts as a barrier dividing the row/column into
 * independent segments. Redistribution cannot cross barriers.
 *
 *   +----+----+----+----+----+        +------+----+----+------+
 *   | A1 | .. | // | .. | E1 |  ->    |  A1  | // |    |  E1  |
 *   +----+----+----+----+----+        +------+----+----+------+
 *
 *   B1's space goes only to A1 (left segment).
 *   D1's space goes only to E1 (right segment).
 *
 *
 * --- F. Neighbors scope: adjacent-only redistribution ---
 *
 * fillScope "Neighbors" sends the gap's space only to its immediate
 * left/right neighbors, not all cells in the row.
 *
 *   +----+----+----+----+----+        +----+------+------+----+
 *   | A1 | B1 | .. | D1 | E1 |  ->    | A1 |  B1  |  D1  | E1 |
 *   +----+----+----+----+----+        +----+------+------+----+
 *
 *   C1: { present:false, fillDirection:"Row", fillScope:"Neighbors" }
 *
 *
 * --- G. Spanning cells ---
 *
 *   +----+---------+----+             +----+---------+----+
 *   | A1 |   B1    | D1 |             | A1 |   B1    | D1 |
 *   +----+---------+----+    ->       +----+---------+----+
 *   | A2 | B2 | .. | D2 |             |  A2  |  B2   | D2 |
 *   +----+----+----+----+             +------+-------+----+
 *
 *   B1: { gridX:2, spanX:2 }
 *   C2: { present:false, fillDirection:"Row" }
 *
 *
 * --- H. Spanning rigidity ---
 *
 * A spanning cell is RIGID in the redistribution direction perpendicular
 * to its span:
 *
 *   Phase 1 (vertical) keeps spanX > 1 cells at their natural top/height.
 *   Phase 2 (horizontal) keeps spanY > 1 cells at their natural left/width.
 *
 * The reason: a spanning cell's rect is re-used by the phase that runs
 * perpendicular to its span. Stretching one would leak its geometry into
 * the other phase's pass and overlap cells in the neighboring track.
 * Keeping spanning cells rigid in the perpendicular phase is what makes
 * the two-pass engine commutative where commutativity matters.
 *
 * A row/column containing only a spanning cell and gap items will render
 * the spanning cell at its natural rect and mark the gaps unabsorbed
 * (placeholders if `showPlaceholders=true`, otherwise empty). There is no
 * `fillScope` override for this case: the override only applies to row
 * (Phase 2) gaps and only when the row has at least one non-spanning flex
 * item AND no `spanY > 1` cell carrying down from above. Column-direction
 * (Phase 1) gaps ignore `fillScope` entirely.
 *
 * ================================================================
 *
 * See `packages/demo-app/webapp/view/GridvisDynamicGrid.view.xml` for a
 * live example and the initial `GridEngine.js` sketch
 * for the authoritative behavioural reference that the snapshot tests
 * assert against.
 */

const COMPONENT = "ui5.misc.util.gridvis.dynamicgrid.GridEngine";

const THRESHOLD = 0.01;

/**
 * Floating-point tolerance for snapping pixel coordinates onto integer
 * track indices. A top/bottom edge that mathematically lands exactly on
 * a track boundary can drift to e.g. 1.9999999999 or 2.0000000001 after
 * a chain of float divisions, which would then floor/ceil to the wrong
 * track. Adding/subtracting this epsilon before floor/ceil snaps
 * near-boundary values onto the intended track.
 */
const TRACK_SNAP_EPSILON = 1e-9;

interface GapRule {
	direction: FillDirection;
	scope: FillScope;
}

const DEFAULT_GAP_RULE: Readonly<GapRule> = Object.freeze({
	direction: "Row",
	scope: "All",
});

interface RectPos {
	top: number;
	height: number;
}

interface ColumnBinEntry {
	kind: "bin";
	item: EngineItem;
	idx: number;
}

interface SpacerEntry {
	kind: "spacer";
	idx: number;
}

type ColumnEntry = ColumnBinEntry | SpacerEntry;

interface Segment {
	bins: ColumnBinEntry[];
	startIdx: number;
	endIdx: number;
}

interface Placement {
	entry: ColumnBinEntry;
	pos: number;
	size: number;
}

interface SpanAbove {
	bin: EngineItem;
	pos: EngineLayout;
}

interface RowSpacer {
	type: "spacer";
	gridX: number;
	width: number;
}

interface SpacerInfo {
	spacers: RowSpacer[];
	spacerCols: Record<number, boolean>;
}

interface MergedFlex {
	kind: "flex";
	bin: EngineItem;
	gridX: number;
}

interface MergedAnchor {
	kind: "anchor";
	bin: EngineItem;
	gridX: number;
	anchorLeft: number;
	anchorWidth: number;
	isSpanAbove: boolean;
}

interface MergedSpacer {
	kind: "spacer";
	gridX: number;
	spacerLeft: number;
	spacerWidth: number;
}

type MergedRowEntry = MergedFlex | MergedAnchor | MergedSpacer;

type NeighborsMerged = { type: "flex"; bin: EngineItem; gridX: number } | RowSpacer;

interface RowSegment {
	items: MergedFlex[];
	startX: number;
	endX: number;
}

interface Context {
	maxCols: number;
	maxRows: number;
	colW: number;
	rowH: number;

	trace: boolean;

	presentItems: EngineItem[];
	presentByCol: Record<number, EngineItem[]>;
	presentByRow: Record<number, EngineItem[]>;
	spanningItems: EngineItem[];

	occupied: Record<string, boolean>;
	gapRules: Record<string, GapRule>;
	colFilledSet: Record<string, boolean>;
	noneFilledSet: Record<string, boolean>;
	rowFilledSet: Record<string, boolean>;
	// Tracks cells claimed by a prior absent item (any fillDirection).
	// Used by Phase 0 to reject overlapping absent declarations while still
	// allowing absent items to redundantly overlap a present footprint
	// (the latter pattern is used by fixtures that enumerate every cell).
	absentClaimed: Record<string, boolean>;
	// Input indices dropped by Phase 0 (invalid position or clash); their
	// result carries `layout: null, redistributed: false`.
	rejected: Set<number>;

	customY: Record<string, RectPos>;
	colFilledCols: Record<number, boolean>;
	colFilledColsList: number[];

	colCoverage: Record<string, boolean>;
	unabsorbedColGaps: Record<string, boolean>;

	positions: Record<string, EngineLayout>;
	unabsorbedRowGaps: Record<string, boolean>;
}

function _key(col: number, row: number): string {
	return col + "-" + row;
}

function _clamp(val: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, val));
}

function _naturalRect(item: EngineItem, colW: number, rowH: number): EngineLayout {
	return {
		left: (item.gridX - 1) * colW,
		top: (item.gridY - 1) * rowH,
		width: (item.spanX || 1) * colW,
		height: (item.spanY || 1) * rowH,
	};
}

function _sortByGridX(a: { gridX: number }, b: { gridX: number }): number {
	return a.gridX - b.gridX;
}

// ----------------------------------------------------------
//  Segment-based proportional distribution (fr-unit algo)
// ----------------------------------------------------------

function _splitBySpacers(entries: ColumnEntry[], maxIdx: number): Segment[] {
	const segments: Segment[] = [];
	let cur: Segment = { bins: [], startIdx: 1, endIdx: maxIdx + 1 };

	for (let i = 0; i < entries.length; i++) {
		const e = entries[i];
		if (e.kind === "spacer") {
			cur.endIdx = e.idx;
			if (cur.bins.length > 0) segments.push(cur);
			cur = { bins: [], startIdx: e.idx + 1, endIdx: maxIdx + 1 };
		} else {
			cur.bins.push(e);
		}
	}
	if (cur.bins.length > 0) segments.push(cur);
	return segments;
}

function _distributeProportional(
	segments: Segment[],
	unitSize: number,
	getSpan: (entry: ColumnBinEntry) => number,
): Placement[] {
	const placements: Placement[] = [];

	for (let i = 0; i < segments.length; i++) {
		const seg = segments[i];
		const segStart = (seg.startIdx - 1) * unitSize;
		const segSize = (seg.endIdx - seg.startIdx) * unitSize;

		let totalSpan = 0;
		for (let j = 0; j < seg.bins.length; j++) totalSpan += getSpan(seg.bins[j]);

		let curPos = segStart;
		for (let j = 0; j < seg.bins.length; j++) {
			const span = getSpan(seg.bins[j]);
			const size = totalSpan > 0 ? (span / totalSpan) * segSize : 0;
			placements.push({ entry: seg.bins[j], pos: curPos, size: size });
			curPos += size;
		}
	}
	return placements;
}

// ----------------------------------------------------------
//  Context: shared state across all phases
// ----------------------------------------------------------

function _createContext(maxCols: number, maxRows: number): Context {
	return {
		maxCols: maxCols,
		maxRows: maxRows,
		colW: 100 / maxCols,
		rowH: 100 / maxRows,

		trace: Log.isLoggable(Log.Level.TRACE, COMPONENT),

		presentItems: [],
		presentByCol: {},
		presentByRow: {},
		spanningItems: [],

		occupied: {},
		gapRules: {},
		colFilledSet: {},
		noneFilledSet: {},
		rowFilledSet: {},
		absentClaimed: {},
		rejected: new Set(),

		customY: {},
		colFilledCols: {},
		colFilledColsList: [],

		colCoverage: {},
		unabsorbedColGaps: {},

		positions: {},
		unabsorbedRowGaps: {},
	};
}

// ----------------------------------------------------------
//  Phase 0: Classify and index items
// ----------------------------------------------------------

function _indexItems(ctx: Context, items: readonly EngineItem[]): void {
	for (let i = 0; i < items.length; i++) {
		if (!_indexItem(ctx, items[i])) {
			ctx.rejected.add(i);
		}
	}

	for (const k in ctx.presentByCol) {
		ctx.presentByCol[k].sort((a, b) => a.gridY - b.gridY);
	}
	for (const k in ctx.presentByRow) {
		ctx.presentByRow[k].sort(_sortByGridX);
	}

	_fillDefaultGapRules(ctx);

	if (ctx.trace) {
		const nCol = Object.keys(ctx.colFilledSet).length;
		const nNone = Object.keys(ctx.noneFilledSet).length;
		const nRow = Object.keys(ctx.rowFilledSet).length;
		Log.trace(
			`Phase 0: ${items.length} items -> ${ctx.presentItems.length} present, ${nCol} col-fill, ${nRow} row-fill, ${nNone} none`,
			`${ctx.maxCols}x${ctx.maxRows} grid`,
			COMPONENT,
		);
	}
}

/**
 * Validates one item's position and span, clamps the span to the grid, and
 * indexes it as present or absent.
 *
 * @returns False when the item is rejected and must not be placed
 */
function _indexItem(ctx: Context, item: EngineItem): boolean {
	const maxCols = ctx.maxCols,
		maxRows = ctx.maxRows;
	const gx = item.gridX,
		gy = item.gridY;
	if (
		!Number.isInteger(gx) ||
		!Number.isInteger(gy) ||
		gx < 1 ||
		gx > maxCols ||
		gy < 1 ||
		gy > maxRows
	) {
		Log.warning(
			"Phase 0: rejecting item with invalid position (" + gx + "," + gy + ")",
			_itemLabel(item),
			COMPONENT,
		);
		return false;
	}

	const rawSX = item.spanX || 1;
	const rawSY = item.spanY || 1;
	const sx = _clamp(rawSX, 1, maxCols - gx + 1);
	const sy = _clamp(rawSY, 1, maxRows - gy + 1);
	if (sx !== rawSX || sy !== rawSY) {
		Log.warning(
			"Phase 0: clamping span at (" +
				gx +
				"," +
				gy +
				") from " +
				rawSX +
				"x" +
				rawSY +
				" to " +
				sx +
				"x" +
				sy +
				" (grid " +
				maxCols +
				"x" +
				maxRows +
				")",
			_itemLabel(item),
			COMPONENT,
		);
	}
	item.spanX = sx;
	item.spanY = sy;
	const rEnd = gy + sy;
	const cEnd = gx + sx;

	// Phase 0 input validation:
	//  - Present items must not overlap any previously-claimed cell.
	//  - Absent items must not overlap any *prior absent item*, but may
	//    redundantly overlap a present footprint (some consumers
	//    enumerate every grid cell as an explicit `present | absent`
	//    declaration; an absent declaration that lands inside a
	//    present span is a no-op for placement and a meaningful hint
	//    for downstream redistribution).
	if (item.present !== false) {
		const clash = _findClaimedCell(ctx, gx, gy, cEnd, rEnd);
		if (clash) {
			Log.warning(
				"Phase 0: skipping present item at (" +
					gx +
					"," +
					gy +
					") -- cell (" +
					clash.col +
					"," +
					clash.row +
					") already claimed by a prior item",
				_itemLabel(item),
				COMPONENT,
			);
			return false;
		}
		_indexPresent(ctx, item, gx, gy, cEnd, rEnd);
		return true;
	}

	const absentClash = _findAbsentClaimedCell(ctx, gx, gy, cEnd, rEnd);
	if (absentClash) {
		Log.warning(
			"Phase 0: skipping absent item at (" +
				gx +
				"," +
				gy +
				") -- cell (" +
				absentClash.col +
				"," +
				absentClash.row +
				") already declared by a prior absent item",
			_itemLabel(item),
			COMPONENT,
		);
		return false;
	}
	_classifyAbsent(ctx, item, gx, gy, cEnd, rEnd);
	return true;
}

function _itemLabel(item: EngineItem): string {
	return (item as { label?: string }).label || "";
}

/** Every cell left unclaimed after indexing gets the default gap rule. */
function _fillDefaultGapRules(ctx: Context): void {
	for (let r = 1; r <= ctx.maxRows; r++) {
		for (let c = 1; c <= ctx.maxCols; c++) {
			const k = _key(c, r);
			if (!ctx.occupied[k] && !ctx.gapRules[k]) {
				ctx.gapRules[k] = DEFAULT_GAP_RULE;
			}
		}
	}
}

function _findClaimedCell(
	ctx: Context,
	gx: number,
	gy: number,
	cEnd: number,
	rEnd: number,
): { col: number; row: number } | null {
	for (let r = gy; r < rEnd; r++) {
		for (let c = gx; c < cEnd; c++) {
			const k = _key(c, r);
			if (ctx.occupied[k] || ctx.gapRules[k]) {
				return { col: c, row: r };
			}
		}
	}
	return null;
}

function _findAbsentClaimedCell(
	ctx: Context,
	gx: number,
	gy: number,
	cEnd: number,
	rEnd: number,
): { col: number; row: number } | null {
	for (let r = gy; r < rEnd; r++) {
		for (let c = gx; c < cEnd; c++) {
			if (ctx.absentClaimed[_key(c, r)]) {
				return { col: c, row: r };
			}
		}
	}
	return null;
}

function _classifyAbsent(
	ctx: Context,
	item: EngineItem,
	gx: number,
	gy: number,
	cEnd: number,
	rEnd: number,
): void {
	if (item.fillDirection === "None") {
		for (let r = gy; r < rEnd; r++)
			for (let c = gx; c < cEnd; c++) {
				const k = _key(c, r);
				ctx.occupied[k] = true;
				ctx.noneFilledSet[k] = true;
				ctx.absentClaimed[k] = true;
			}
		return;
	}

	const dir: FillDirection = item.fillDirection || "Row";
	const scope: FillScope = item.fillScope || "All";
	const rule: GapRule = { direction: dir, scope: scope };

	for (let r = gy; r < rEnd; r++)
		for (let c = gx; c < cEnd; c++) {
			const k = _key(c, r);
			ctx.gapRules[k] = rule;
			ctx.absentClaimed[k] = true;
			if (dir === "Column") ctx.colFilledSet[k] = true;
			if (dir === "Row") ctx.rowFilledSet[k] = true;
		}
}

function _indexPresent(
	ctx: Context,
	item: EngineItem,
	gx: number,
	gy: number,
	cEnd: number,
	rEnd: number,
): void {
	ctx.presentItems.push(item);

	if (!ctx.presentByCol[gx]) ctx.presentByCol[gx] = [];
	ctx.presentByCol[gx].push(item);

	if (!ctx.presentByRow[gy]) ctx.presentByRow[gy] = [];
	ctx.presentByRow[gy].push(item);

	for (let r = gy; r < rEnd; r++) for (let c = gx; c < cEnd; c++) ctx.occupied[_key(c, r)] = true;
}

// ----------------------------------------------------------
//  Phase 1: Column fill (vertical redistribution)
// ----------------------------------------------------------

function _resolveColumnFill(ctx: Context): void {
	const maxRows = ctx.maxRows,
		rowH = ctx.rowH;

	for (let col = 1; col <= ctx.maxCols; col++) {
		const gapRowSet = _buildGapRowSet(ctx, col);
		if (!gapRowSet) continue;

		const colBins = ctx.presentByCol[col];
		if (!colBins || colBins.length === 0) {
			_markUnabsorbedColGaps(ctx, col, gapRowSet);
			continue;
		}

		ctx.colFilledCols[col] = true;
		ctx.colFilledColsList.push(col);

		const entries = _buildColumnEntries(ctx, col, colBins, gapRowSet);

		const segments = _splitBySpacers(entries, maxRows);
		const placements = _placeColumnSegments(segments, rowH);
		const movedCount = _applyColumnPlacements(ctx, placements, rowH);

		if (ctx.trace) {
			Log.trace(
				`ATR col ${col}: ${colBins.length} bins, ${segments.length} segment(s), ${movedCount} repositioned`,
				`${entries.filter((e) => e.kind === "spacer").length} spacer(s)`,
				COMPONENT,
			);
		}
	}
}

/** A column with no bins absorbs nothing: its gap cells stay unabsorbed. */
function _markUnabsorbedColGaps(
	ctx: Context,
	col: number,
	gapRowSet: Record<number, boolean>,
): void {
	for (const rStr in gapRowSet) {
		const r = parseInt(rStr, 10);
		const k = _key(col, r);
		if (!ctx.occupied[k]) {
			ctx.unabsorbedColGaps[k] = true;
		}
	}
}

/**
 * Distributes each segment's bins over the segment's height. A bin spanning
 * more than one column is an anchor: it keeps its natural position and splits
 * the segment around itself, so the proportional pass only sees single-column
 * runs.
 */
function _placeColumnSegments(segments: readonly Segment[], rowH: number): Placement[] {
	const placements: Placement[] = [];
	for (let si = 0; si < segments.length; si++) {
		const seg = segments[si];
		const subSegments: Segment[] = [];
		const anchorPlacements: Placement[] = [];
		let curBins: ColumnBinEntry[] = [];
		let curStartIdx = seg.startIdx;
		for (let bi = 0; bi < seg.bins.length; bi++) {
			const bin = seg.bins[bi];
			if ((bin.item.spanX || 1) > 1) {
				if (curBins.length > 0) {
					subSegments.push({
						bins: curBins,
						startIdx: curStartIdx,
						endIdx: bin.item.gridY,
					});
				}
				anchorPlacements.push({
					entry: bin,
					pos: (bin.item.gridY - 1) * rowH,
					size: (bin.item.spanY || 1) * rowH,
				});
				curBins = [];
				curStartIdx = bin.item.gridY + (bin.item.spanY || 1);
			} else {
				curBins.push(bin);
			}
		}
		if (curBins.length > 0) {
			subSegments.push({
				bins: curBins,
				startIdx: curStartIdx,
				endIdx: seg.endIdx,
			});
		}
		const subPlacements = _distributeProportional(subSegments, rowH, (e) => e.item.spanY || 1);
		for (let p = 0; p < subPlacements.length; p++) placements.push(subPlacements[p]);
		for (let p = 0; p < anchorPlacements.length; p++) placements.push(anchorPlacements[p]);
	}
	return placements;
}

/**
 * Writes the placements that moved far enough from their natural geometry to
 * need an explicit override.
 *
 * @returns How many cells were repositioned
 */
function _applyColumnPlacements(
	ctx: Context,
	placements: readonly Placement[],
	rowH: number,
): number {
	let movedCount = 0;
	for (let i = 0; i < placements.length; i++) {
		const p = placements[i];
		const item = p.entry.item;
		const natTop = (item.gridY - 1) * rowH;
		const natHeight = (item.spanY || 1) * rowH;
		if (Math.abs(p.pos - natTop) > THRESHOLD || Math.abs(p.size - natHeight) > THRESHOLD) {
			ctx.customY[_key(item.gridX, item.gridY)] = { top: p.pos, height: p.size };
			movedCount++;
		}
	}
	return movedCount;
}

function _buildGapRowSet(ctx: Context, col: number): Record<number, boolean> | null {
	let gapRowSet: Record<number, boolean> | null = null;
	for (let r = 1; r <= ctx.maxRows; r++) {
		if (ctx.colFilledSet[_key(col, r)]) {
			if (!gapRowSet) gapRowSet = {};
			gapRowSet[r] = true;
		}
	}
	return gapRowSet;
}

function _buildColumnEntries(
	ctx: Context,
	col: number,
	colBins: EngineItem[],
	gapRowSet: Record<number, boolean>,
): ColumnEntry[] {
	const binByRow: Record<number, EngineItem> = {};
	for (let i = 0; i < colBins.length; i++) binByRow[colBins[i].gridY] = colBins[i];

	const entries: ColumnEntry[] = [];
	for (let r = 1; r <= ctx.maxRows; r++) {
		const bin = binByRow[r];
		if (bin) {
			entries.push({ kind: "bin", item: bin, idx: r });
			r += (bin.spanY || 1) - 1;
		} else if (_isColumnBarrier(ctx, col, r)) {
			entries.push({ kind: "spacer", idx: r });
		} else if (gapRowSet[r] && ctx.occupied[_key(col, r)]) {
			entries.push({ kind: "spacer", idx: r });
		} else if (!gapRowSet[r]) {
			entries.push({ kind: "spacer", idx: r });
		}
	}
	return entries;
}

function _isColumnBarrier(ctx: Context, col: number, row: number): boolean {
	const k = _key(col, row);
	return !!(ctx.noneFilledSet[k] || ctx.rowFilledSet[k]);
}

// ----------------------------------------------------------
//  Coverage: which rows does each column-filled cell cover?
// ----------------------------------------------------------

function _buildColumnCoverage(ctx: Context): void {
	for (let i = 0; i < ctx.colFilledColsList.length; i++) {
		const col = ctx.colFilledColsList[i];
		const bins = ctx.presentByCol[col];
		if (bins) _coverColumnBins(ctx, col, bins);
		_markBlockedColGaps(ctx, col);
	}

	_writeColumnPositions(ctx);
	_collectSpanningItems(ctx);
}

/** Marks every row track a repositioned bin now covers. */
function _coverColumnBins(ctx: Context, col: number, bins: readonly EngineItem[]): void {
	const rowH = ctx.rowH;
	for (let bi = 0; bi < bins.length; bi++) {
		const yInfo = ctx.customY[_key(bins[bi].gridX, bins[bi].gridY)];
		if (!yInfo) continue;
		const rStart = Math.max(1, Math.floor(yInfo.top / rowH + TRACK_SNAP_EPSILON) + 1);
		const rEnd = Math.min(
			ctx.maxRows,
			Math.ceil((yInfo.top + yInfo.height) / rowH - TRACK_SNAP_EPSILON),
		);
		for (let r = rStart; r <= rEnd; r++) ctx.colCoverage[_key(col, r)] = true;
	}
}

/** A column-fill gap no bin grew into stays unabsorbed (a barrier blocked it). */
function _markBlockedColGaps(ctx: Context, col: number): void {
	for (let r = 1; r <= ctx.maxRows; r++) {
		const k = _key(col, r);
		if (ctx.colFilledSet[k] && !ctx.colCoverage[k] && !ctx.occupied[k]) {
			ctx.unabsorbedColGaps[k] = true;
			if (ctx.trace) {
				Log.trace(
					`ATR col ${col} row ${r}: gap unabsorbed (blocked by barriers)`,
					"",
					COMPONENT,
				);
			}
		}
	}
}

/** Turns each vertical override into a full rect, keeping natural x geometry. */
function _writeColumnPositions(ctx: Context): void {
	for (let i = 0; i < ctx.presentItems.length; i++) {
		const item = ctx.presentItems[i];
		const yk = _key(item.gridX, item.gridY);
		const yv = ctx.customY[yk];
		if (!yv) continue;
		ctx.positions[yk] = {
			left: (item.gridX - 1) * ctx.colW,
			width: (item.spanX || 1) * ctx.colW,
			top: yv.top,
			height: yv.height,
		};
	}
}

/** Multi-row items that phase 1 left at their natural position span into later rows. */
function _collectSpanningItems(ctx: Context): void {
	for (let i = 0; i < ctx.presentItems.length; i++) {
		const pi = ctx.presentItems[i];
		if ((pi.spanY || 1) > 1 && !ctx.customY[_key(pi.gridX, pi.gridY)]) {
			ctx.spanningItems.push(pi);
		}
	}
}

// ----------------------------------------------------------
//  Phase 2: Row fill (horizontal redistribution)
// ----------------------------------------------------------

function _resolveRowFill(ctx: Context): void {
	for (let row = 1; row <= ctx.maxRows; row++) {
		const rowBins = ctx.presentByRow[row];

		if (!rowBins) {
			_markEmptyRowUnabsorbed(ctx, row);
			continue;
		}

		const flex = _buildFlexList(ctx, rowBins);
		if (flex.length === 0) {
			_markUnabsorbedRowGaps(ctx, row, rowBins);
			continue;
		}

		const spanAbove = _findSpanAbove(ctx, row);

		const counts = _countRowOccupancy(ctx, row, flex, spanAbove);

		if (!counts.hasMissing && spanAbove.length === 0) {
			_placeRowNaturally(ctx, row, flex);
		} else {
			_redistributeRow(ctx, row, flex, spanAbove);
		}
	}
}

/** Nothing to absorb: every bin keeps the rect its grid coordinates imply. */
function _placeRowNaturally(ctx: Context, row: number, flex: EngineItem[]): void {
	for (let i = 0; i < flex.length; i++) {
		const b = flex[i];
		ctx.positions[_key(b.gridX, b.gridY)] = _naturalRect(b, ctx.colW, ctx.rowH);
	}
	_markUnabsorbedRowGaps(ctx, row, flex);
	if (ctx.trace) {
		Log.trace(
			`ATR row ${row}: ${flex.length} flex, no gaps -> natural positions`,
			"",
			COMPONENT,
		);
	}
}

/**
 * Grows the row's bins into its gaps. The neighbors strategy only applies to
 * a plain single-row run; anything spanning into or out of the row falls back
 * to the all-scope distribution.
 */
function _redistributeRow(
	ctx: Context,
	row: number,
	flex: EngineItem[],
	spanAbove: SpanAbove[],
): void {
	const spacerInfo = _buildRowSpacers(ctx, row);

	let hasSpanYFlex = false;
	for (let i = 0; i < flex.length; i++) {
		if ((flex[i].spanY || 1) > 1) {
			hasSpanYFlex = true;
			break;
		}
	}
	const useNeighbors = _hasNeighborsScope(ctx, row) && spanAbove.length === 0 && !hasSpanYFlex;

	if (ctx.trace) {
		Log.trace(
			`ATR row ${row}: ${flex.length} flex, ${spanAbove.length} span-above, ${spacerInfo.spacers.length} spacer(s) -> ${useNeighbors ? "neighbors" : "all-scope"} strategy`,
			"",
			COMPONENT,
		);
	}

	if (useNeighbors) {
		_distributeRowNeighbors(ctx, row, flex, spacerInfo);
	} else {
		_distributeRowAllScope(ctx, flex, spanAbove, spacerInfo);
	}

	let allPositioned: EngineItem[] = flex;
	if (spanAbove.length > 0) {
		allPositioned = flex.slice();
		for (let i = 0; i < spanAbove.length; i++) allPositioned.push(spanAbove[i].bin);
	}
	_markUnabsorbedRowGaps(ctx, row, allPositioned);
}

function _markEmptyRowUnabsorbed(ctx: Context, row: number): void {
	for (let c = 1; c <= ctx.maxCols; c++) {
		const k = _key(c, row);
		if (ctx.gapRules[k] && ctx.gapRules[k].direction === "Row") {
			ctx.unabsorbedRowGaps[k] = true;
		}
	}
}

function _buildFlexList(ctx: Context, rowBins: EngineItem[]): EngineItem[] {
	const flex: EngineItem[] = [];
	for (let i = 0; i < rowBins.length; i++) {
		if (!ctx.customY[_key(rowBins[i].gridX, rowBins[i].gridY)]) {
			flex.push(rowBins[i]);
		}
	}
	return flex;
}

function _findSpanAbove(ctx: Context, row: number): SpanAbove[] {
	const spanAbove: SpanAbove[] = [];
	const spanningItems = ctx.spanningItems;
	for (let i = 0; i < spanningItems.length; i++) {
		const sb = spanningItems[i];
		const k = _key(sb.gridX, sb.gridY);
		if (sb.gridY < row && sb.gridY + (sb.spanY || 1) > row && ctx.positions[k]) {
			spanAbove.push({ bin: sb, pos: ctx.positions[k] });
		}
	}
	return spanAbove;
}

function _countRowOccupancy(
	ctx: Context,
	row: number,
	flex: EngineItem[],
	spanAbove: SpanAbove[],
): { hasMissing: boolean } {
	let numCoveredCols = 0;
	for (let i = 0; i < ctx.colFilledColsList.length; i++) {
		if (ctx.colCoverage[_key(ctx.colFilledColsList[i], row)]) numCoveredCols++;
	}

	let occFlex = 0;
	for (let i = 0; i < flex.length; i++) occFlex += flex[i].spanX || 1;

	let occSpan = 0;
	for (let i = 0; i < spanAbove.length; i++) occSpan += spanAbove[i].bin.spanX || 1;

	let occNone = 0;
	for (let c = 1; c <= ctx.maxCols; c++) {
		const k = _key(c, row);
		if (!ctx.colCoverage[k] && (ctx.noneFilledSet[k] || ctx.unabsorbedColGaps[k])) occNone++;
	}

	const flexCols = ctx.maxCols - numCoveredCols;
	return { hasMissing: occFlex + occSpan + occNone < flexCols };
}

function _buildRowSpacers(ctx: Context, row: number): SpacerInfo {
	const spacers: RowSpacer[] = [];
	const spacerCols: Record<number, boolean> = {};
	const colW = ctx.colW;

	for (let i = 0; i < ctx.colFilledColsList.length; i++) {
		const col = ctx.colFilledColsList[i];
		if (ctx.colCoverage[_key(col, row)] && !spacerCols[col]) {
			spacers.push({ type: "spacer", gridX: col, width: colW });
			spacerCols[col] = true;
		}
	}

	for (let c = 1; c <= ctx.maxCols; c++) {
		const k = _key(c, row);
		if (!ctx.colCoverage[k] && (ctx.noneFilledSet[k] || ctx.unabsorbedColGaps[k])) {
			if (!spacerCols[c]) {
				spacers.push({ type: "spacer", gridX: c, width: colW });
				spacerCols[c] = true;
			}
		}
	}

	return { spacers: spacers, spacerCols: spacerCols };
}

function _hasNeighborsScope(ctx: Context, row: number): boolean {
	for (let c = 1; c <= ctx.maxCols; c++) {
		if (ctx.colCoverage[_key(c, row)]) continue;
		const rule = ctx.gapRules[_key(c, row)];
		if (rule && rule.direction === "Row" && rule.scope === "Neighbors") return true;
	}
	return false;
}

// Row fill: neighbors strategy

function _distributeRowNeighbors(
	ctx: Context,
	row: number,
	flex: EngineItem[],
	spacerInfo: SpacerInfo,
): void {
	const { flexCoverage, widths } = _buildFlexCoverage(flex, ctx.colW);
	_growNeighborWidths(ctx, row, spacerInfo.spacerCols, flexCoverage, widths);
	_layoutMergedRow(ctx, flex, spacerInfo, widths);
}

/**
 * Indexes the row's flex bins by the columns they cover and seeds each one's
 * width with its natural span.
 */
function _buildFlexCoverage(
	flex: readonly EngineItem[],
	colW: number,
): { flexCoverage: Record<number, EngineItem>; widths: Record<number, number> } {
	const flexCoverage: Record<number, EngineItem> = {};
	const widths: Record<number, number> = {};
	for (let i = 0; i < flex.length; i++) {
		const fb = flex[i];
		widths[fb.gridX] = (fb.spanX || 1) * colW;
		for (let fc = fb.gridX; fc < fb.gridX + (fb.spanX || 1); fc++) {
			flexCoverage[fc] = fb;
		}
	}
	return { flexCoverage, widths };
}

/**
 * Hands every row-direction gap column to its nearest flex bin on each side,
 * splitting the width when the gap has a neighbor on both.
 */
function _growNeighborWidths(
	ctx: Context,
	row: number,
	spacerCols: Record<number, boolean>,
	flexCoverage: Record<number, EngineItem>,
	widths: Record<number, number>,
): void {
	const colW = ctx.colW;
	for (let c = 1; c <= ctx.maxCols; c++) {
		if (spacerCols[c] || ctx.colCoverage[_key(c, row)]) continue;
		if (flexCoverage[c]) continue;
		const rule = ctx.gapRules[_key(c, row)];
		if (!rule || rule.direction !== "Row") continue;

		const leftN = _scanRowNeighbor(flexCoverage, spacerCols, c - 1, -1, 1);
		const rightN = _scanRowNeighbor(flexCoverage, spacerCols, c + 1, 1, ctx.maxCols);

		if (leftN && rightN) {
			widths[leftN.gridX] += colW / 2;
			widths[rightN.gridX] += colW / 2;
		} else if (leftN) {
			widths[leftN.gridX] += colW;
		} else if (rightN) {
			widths[rightN.gridX] += colW;
		}
	}
}

/**
 * Walks outwards from a gap column until it finds a flex bin, stopping at the
 * first spacer because a gap never grows across one.
 */
function _scanRowNeighbor(
	flexCoverage: Record<number, EngineItem>,
	spacerCols: Record<number, boolean>,
	from: number,
	step: -1 | 1,
	limit: number,
): EngineItem | null {
	for (let i = from; step < 0 ? i >= limit : i <= limit; i += step) {
		if (spacerCols[i]) return null;
		if (flexCoverage[i]) return flexCoverage[i];
	}
	return null;
}

/** Lays the grown bins and the spacers out left to right, in grid order. */
function _layoutMergedRow(
	ctx: Context,
	flex: readonly EngineItem[],
	spacerInfo: SpacerInfo,
	widths: Record<number, number>,
): void {
	const colW = ctx.colW,
		rowH = ctx.rowH;
	const merged: NeighborsMerged[] = [];
	for (let i = 0; i < flex.length; i++) {
		merged.push({ type: "flex", bin: flex[i], gridX: flex[i].gridX });
	}
	for (let i = 0; i < spacerInfo.spacers.length; i++) {
		const s = spacerInfo.spacers[i];
		merged.push({ type: "spacer", gridX: s.gridX, width: s.width });
	}
	merged.sort(_sortByGridX);

	let cx = 0;
	for (let i = 0; i < merged.length; i++) {
		const m = merged[i];
		if (m.type === "spacer") {
			cx = (m.gridX - 1) * colW + m.width;
		} else {
			const bin = m.bin;
			ctx.positions[_key(bin.gridX, bin.gridY)] = {
				left: cx,
				width: widths[bin.gridX],
				top: (bin.gridY - 1) * rowH,
				height: (bin.spanY || 1) * rowH,
			};
			cx += widths[bin.gridX];
		}
	}
}

// Row fill: all-scope strategy (segment-based)

function _distributeRowAllScope(
	ctx: Context,
	flex: EngineItem[],
	spanAbove: SpanAbove[],
	spacerInfo: SpacerInfo,
): void {
	const merged = _buildAllScopeEntries(ctx, flex, spanAbove, spacerInfo);
	const segments = _splitRowByBarriers(ctx, merged);

	for (let i = 0; i < segments.length; i++) {
		_spreadRowSegment(ctx, segments[i]);
	}

	_placeRowAnchors(ctx, merged);
}

/**
 * Merges the row's own bins, the items spanning down into it, and the spacers
 * into one grid-ordered list. A multi-row bin becomes an anchor: it keeps its
 * natural geometry and acts as a barrier for the proportional spread.
 */
function _buildAllScopeEntries(
	ctx: Context,
	flex: readonly EngineItem[],
	spanAbove: readonly SpanAbove[],
	spacerInfo: SpacerInfo,
): MergedRowEntry[] {
	const colW = ctx.colW;
	const merged: MergedRowEntry[] = [];
	for (let i = 0; i < flex.length; i++) {
		const b = flex[i];
		if ((b.spanY || 1) > 1) {
			merged.push({
				kind: "anchor",
				bin: b,
				gridX: b.gridX,
				anchorLeft: (b.gridX - 1) * colW,
				anchorWidth: (b.spanX || 1) * colW,
				isSpanAbove: false,
			});
		} else {
			merged.push({ kind: "flex", bin: b, gridX: b.gridX });
		}
	}
	for (let i = 0; i < spanAbove.length; i++) {
		const sa = spanAbove[i];
		merged.push({
			kind: "anchor",
			bin: sa.bin,
			gridX: sa.bin.gridX,
			anchorLeft: sa.pos.left,
			anchorWidth: sa.pos.width,
			isSpanAbove: true,
		});
	}
	for (let i = 0; i < spacerInfo.spacers.length; i++) {
		const s = spacerInfo.spacers[i];
		merged.push({
			kind: "spacer",
			gridX: s.gridX,
			spacerLeft: (s.gridX - 1) * colW,
			spacerWidth: s.width,
		});
	}
	merged.sort(_sortByGridX);
	return merged;
}

/** Cuts the row into the flex runs between spacers and anchors. */
function _splitRowByBarriers(ctx: Context, merged: readonly MergedRowEntry[]): RowSegment[] {
	const fullWidth = ctx.maxCols * ctx.colW;
	const segments: RowSegment[] = [];
	let cur: RowSegment = { items: [], startX: 0, endX: fullWidth };
	for (let i = 0; i < merged.length; i++) {
		const m = merged[i];
		if (m.kind === "spacer") {
			cur.endX = m.spacerLeft;
			if (cur.items.length > 0) segments.push(cur);
			cur = { items: [], startX: m.spacerLeft + m.spacerWidth, endX: fullWidth };
		} else if (m.kind === "anchor") {
			cur.endX = m.anchorLeft;
			if (cur.items.length > 0) segments.push(cur);
			cur = { items: [], startX: m.anchorLeft + m.anchorWidth, endX: fullWidth };
		} else {
			cur.items.push(m);
		}
	}
	if (cur.items.length > 0) segments.push(cur);
	return segments;
}

/** Spreads one segment's bins over its width, proportional to their spans. */
function _spreadRowSegment(ctx: Context, seg: RowSegment): void {
	const segAvail = Math.max(0, seg.endX - seg.startX);
	if (segAvail <= TRACK_SNAP_EPSILON) return;

	let segFlexSpans = 0;
	for (let j = 0; j < seg.items.length; j++) {
		segFlexSpans += seg.items[j].bin.spanX || 1;
	}

	let cx = seg.startX;
	for (let j = 0; j < seg.items.length; j++) {
		const it = seg.items[j];
		const w = segFlexSpans > 0 ? ((it.bin.spanX || 1) / segFlexSpans) * segAvail : 0;
		ctx.positions[_key(it.bin.gridX, it.bin.gridY)] = {
			left: cx,
			width: w,
			top: (it.bin.gridY - 1) * ctx.rowH,
			height: (it.bin.spanY || 1) * ctx.rowH,
		};
		cx += w;
	}
}

/**
 * Writes the anchors that belong to this row. Span-above anchors already have
 * their position from the row that owns them.
 */
function _placeRowAnchors(ctx: Context, merged: readonly MergedRowEntry[]): void {
	for (let i = 0; i < merged.length; i++) {
		const m = merged[i];
		if (m.kind !== "anchor" || m.isSpanAbove) continue;
		ctx.positions[_key(m.bin.gridX, m.bin.gridY)] = {
			left: m.anchorLeft,
			width: m.anchorWidth,
			top: (m.bin.gridY - 1) * ctx.rowH,
			height: (m.bin.spanY || 1) * ctx.rowH,
		};
	}
}

// Unabsorbed row-fill gap detection

function _markUnabsorbedRowGaps(ctx: Context, row: number, positionedItems: EngineItem[]): void {
	const intervals: { left: number; right: number }[] = [];
	for (let i = 0; i < positionedItems.length; i++) {
		const pos = ctx.positions[_key(positionedItems[i].gridX, positionedItems[i].gridY)];
		if (pos) intervals.push({ left: pos.left, right: pos.left + pos.width });
	}

	for (let c = 1; c <= ctx.maxCols; c++) {
		const k = _key(c, row);
		const rule = ctx.gapRules[k];
		if (!rule || rule.direction !== "Row") continue;
		if (ctx.colCoverage[k] || ctx.noneFilledSet[k] || ctx.unabsorbedColGaps[k]) continue;

		const gapL = (c - 1) * ctx.colW;
		const gapR = c * ctx.colW;
		let covered = false;

		for (let j = 0; j < intervals.length; j++) {
			if (intervals[j].left < gapR - THRESHOLD && intervals[j].right > gapL + THRESHOLD) {
				covered = true;
				break;
			}
		}
		if (!covered) {
			ctx.unabsorbedRowGaps[k] = true;
			if (ctx.trace) {
				Log.trace(
					`ATR row ${row} col ${c}: row-gap unabsorbed (no covering cell)`,
					"",
					COMPONENT,
				);
			}
		}
	}
}

// ----------------------------------------------------------
//  Result assembly
// ----------------------------------------------------------

function _isRedistributed(ctx: Context, item: EngineItem): boolean {
	if (item.present !== false || item.fillDirection === "None") return false;
	const sx = item.spanX || 1,
		sy = item.spanY || 1;
	for (let dr = 0; dr < sy; dr++) {
		for (let dc = 0; dc < sx; dc++) {
			const ck = _key(item.gridX + dc, item.gridY + dr);
			if (ctx.unabsorbedColGaps[ck] || ctx.unabsorbedRowGaps[ck]) return false;
		}
	}
	return true;
}

function _buildResult(ctx: Context, items: readonly EngineItem[]): EngineRect[] {
	const result: EngineRect[] = [];
	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (ctx.rejected.has(i)) {
			result.push({ item: item, layout: null, redistributed: false });
			continue;
		}
		const k = _key(item.gridX, item.gridY);
		const layout: EngineLayout | null =
			item.present !== false ? ctx.positions[k] || null : null;
		result.push({
			item: item,
			layout: layout,
			redistributed: _isRedistributed(ctx, item),
		});
	}
	return result;
}

// ----------------------------------------------------------
//  Public API
// ----------------------------------------------------------

/**
 * Compute the visual layout of a dynamic grid.
 *
 * Runs three phases: Phase 0 classifies and indexes items (validating
 * positions and clamping out-of-bounds spans with a warning), Phase 1
 * redistributes vertical space per column, Phase 2 redistributes
 * horizontal space per row. All output is deterministic for a given
 * input: no randomness, no wall-clock input.
 *
 * Returns one `EngineRect` per input item, in the same order. The
 * `item` field is reference-equal to the input item. `layout` is `null`
 * for invalid items, for absent items (gaps) resolved implicitly, and
 * for present items that could not be placed. `redistributed` is
 * meaningful only for absent items: `true` iff the gap's space was
 * fully absorbed by neighboring cells.
 *
 * Percentages are in `[0, 100]` relative to the grid container.
 *
 * **Mutation contract:** Phase 0 may mutate `item.spanX` / `item.spanY`
 * on the input items when an out-of-bounds span is clamped to the grid
 * remainder. The parameter is therefore typed as a mutable `EngineItem[]`
 * rather than `readonly`. The control supplies fresh `toEngineItem()`
 * copies so this is invisible to UI5 consumers; direct callers (snapshot
 * regen, fuzz, downstream library users) should pass clone-able items if
 * mutation would be problematic.
 */
export function calculateLayout(
	items: EngineItem[] | null | undefined,
	maxCols: number,
	maxRows: number,
): EngineRect[] {
	if (!items || !maxCols || !maxRows) {
		return items ? items.map((it) => ({ item: it, layout: null, redistributed: false })) : [];
	}

	const ctx = _createContext(maxCols, maxRows);

	_indexItems(ctx, items);
	_resolveColumnFill(ctx);
	_buildColumnCoverage(ctx);
	_resolveRowFill(ctx);

	if (ctx.trace) {
		const nPos = Object.keys(ctx.positions).length;
		const nUnabsCol = Object.keys(ctx.unabsorbedColGaps).length;
		const nUnabsRow = Object.keys(ctx.unabsorbedRowGaps).length;
		Log.trace(
			`ATR complete: ${nPos} positioned, ${nUnabsCol} unabsorbed col-gaps, ${nUnabsRow} unabsorbed row-gaps`,
			"",
			COMPONENT,
		);
	}

	return _buildResult(ctx, items);
}
