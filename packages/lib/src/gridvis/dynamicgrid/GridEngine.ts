import Log from "sap/base/Log";

import type FillDirection from "./FillDirection";
import type FillScope from "./FillScope";

/**
 * Input to the engine. `DynamicGridItem.toEngineItem()` produces one of
 * these per element, with `ref` set to the owning element so the renderer
 * can map rects back to UI5 elements after `calculateLayout`.
 *
 * Only `gridX` and `gridY` are required; they identify the cell. Every
 * other field is optional because the engine defaults them at Phase 0:
 *
 * - `spanX` / `spanY` default to `1` (single-cell footprint)
 * - `present` defaults to `true`
 * - `fillDirection` defaults to `"Row"` (only consulted for absent items)
 * - `fillScope` defaults to `"All"`
 *
 * The control's `toEngineItem()` always provides every field explicitly.
 * Direct callers (snapshot tests, fuzz, downstream consumers) can omit any
 * non-position field and rely on the documented defaults.
 *
 * @namespace ui5.misc.util.gridvis.dynamicgrid
 * @since 0.1.0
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
	/**
	 * Redistribution scope for absent cells. Defaults to `"All"`. Row-wide: one `"Neighbors"` row gap
	 * switches its whole row to neighbors distribution, unless a cell spanning more than one row sits in or
	 * reaches into the row, in which case the row uses `"All"`.
	 */
	fillScope?: FillScope;
	/** Opaque passthrough. The engine ignores it; the renderer uses it to round-trip back to the owning UI5 element. */
	ref?: unknown;
	/** Diagnostic label, used only in log output. */
	label?: string;
}

/**
 * Percentage-based rect. All values in `[0, 100]`.
 *
 * @since 0.1.0
 */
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
 *
 * @since 0.1.0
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
 * The implementation is deterministic: no randomness, no wall-clock
 * reads, no environment-dependent iteration order beyond the explicit
 * numeric sorts applied inside each phase.
 *
 * ================================================================
 * PIPELINE OVERVIEW
 * ================================================================
 *
 *   EngineItem[]
 *        │
 *        ▼
 *   ┌────────────────────────────────────────────────────────────┐
 *   │ Phase 0: Index & Validate (_indexItems)                    │
 *   │  - Reject out-of-range / overlapping items                 │
 *   │  - Normalize & clamp spanX / spanY                         │
 *   │  - Populate flat `flags` bitmask + per-col / per-row lists │
 *   └────────────────────────────┬───────────────────────────────┘
 *                                │
 *                                ▼
 *   ┌────────────────────────────────────────────────────────────┐
 *   │ Phase 1: Vertical Column ATR (_resolveColumnFill)          │
 *   │  - For columns with `"Column"` gaps:                       │
 *   │    split runs around spacers & rigid `spanX > 1` anchors,  │
 *   │    distribute height proportionally to `spanY`             │
 *   │  - Write moved cells to `customY`                          │
 *   └────────────────────────────┬───────────────────────────────┘
 *                                │
 *                                ▼
 *   ┌────────────────────────────────────────────────────────────┐
 *   │ Coverage Bridge (_buildColumnCoverage)                     │
 *   │  - Mark `FLAG_COL_COVERED` for tracks covered by `customY` │
 *   │  - Mark blocked column gaps `FLAG_UNABSORBED_COL`          │
 *   │  - Commit `customY` into `positions`; collect `spanY > 1`  │
 *   └────────────────────────────┬───────────────────────────────┘
 *                                │
 *                                ▼
 *   ┌────────────────────────────────────────────────────────────┐
 *   │ Phase 2: Horizontal Row ATR (_resolveRowFill)              │
 *   │  - Per row, collect unmoved flex bins + `spanAbove`        │
 *   │  - Single scan computes spacers, missing cols, & scope     │
 *   │  - Either place naturally, Neighbors-spread, or All-spread │
 *   │  - Sweep intervals to mark `FLAG_UNABSORBED_ROW`           │
 *   └────────────────────────────┬───────────────────────────────┘
 *                                │
 *                                ▼
 *   EngineRect[] (1:1 in input order; `redistributed` checks
 *                 that no cell in an absent footprint is flagged
 *                 unabsorbed)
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
 * left/right neighbors, not all cells in the row. The scope is row-wide:
 * one "Neighbors" row gap switches every gap in that row, explicit "All"
 * gaps included, to neighbors distribution (see the spanY fallback below).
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
 * Phase 1 (vertical) always runs before Phase 2 (horizontal) and locks
 * vertically moved cells out of Phase 2; keeping spanning cells rigid in
 * the perpendicular phase prevents cross-track overlaps between passes.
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
 * live example.
 */

const COMPONENT = "ui5.misc.util.gridvis.dynamicgrid.GridEngine";

/**
 * Hard upper bound on `maxCols * maxRows` to prevent unbounded memory
 * allocation / browser DoS when dimensions originate from untrusted data.
 * Grids exceeding this cap return unplaced rects with a warning.
 *
 * @since 0.1.0
 */
export const MAX_GRID_CELLS = 10_000;

/**
 * Floating-point tolerance for snapping percentage coordinates onto integer
 * track indices and comparing computed track edges against natural ones.
 * A top/bottom or left/right edge that mathematically lands exactly on a
 * track boundary can drift by `~1e-13` after a chain of float divisions;
 * `1e-9` stays well above float64 rounding noise while remaining negligible
 * even at `MAX_GRID_CELLS` (where the smallest track is `0.01%`).
 */
const TRACK_SNAP_EPSILON = 1e-9;

/**
 * Per-cell bitmask stored in `ctx.flags` (`Uint8Array` of length `maxCols * maxRows`).
 * Replaces seven separate string-keyed `Record<string, boolean>` hash maps with
 * flat integer indexing `(row - 1) * maxCols + (col - 1)`.
 *
 *   bit 0  FLAG_OCCUPIED        Present cell footprint or `"None"` placeholder
 *   bit 1  FLAG_COL_FILL        Explicit absent cell with `fillDirection: "Column"`
 *   bit 2  FLAG_NONE_FILL       Explicit absent cell with `fillDirection: "None"`
 *   bit 3  FLAG_ABSENT_CLAIMED  Any accepted absent cell (prevents absent overlaps)
 *   bit 4  FLAG_COL_COVERED     Row track covered by a Phase 1 repositioned bin
 *   bit 5  FLAG_UNABSORBED_COL  Column-fill gap no bin grew into (blocked by barriers)
 *   bit 6  FLAG_UNABSORBED_ROW  Row-fill gap no positioned cell overlapped
 */
const FLAG_OCCUPIED = 1 << 0;
const FLAG_COL_FILL = 1 << 1;
const FLAG_NONE_FILL = 1 << 2;
const FLAG_ABSENT_CLAIMED = 1 << 3;
const FLAG_COL_COVERED = 1 << 4;
const FLAG_UNABSORBED_COL = 1 << 5;
const FLAG_UNABSORBED_ROW = 1 << 6;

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
type NeighborsEntry = MergedFlex | MergedSpacer;

interface RowAnalysis {
	hasMissing: boolean;
	hasNeighborsScope: boolean;
	spacers: MergedSpacer[];
	spacerCols: Uint8Array;
}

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
	/** 1-based column -> present items anchored in that column. */
	presentByCol: Array<EngineItem[] | undefined>;
	/** 1-based row -> present items anchored in that row. */
	presentByRow: Array<EngineItem[] | undefined>;
	/** Multi-row items left at their natural Y by Phase 1; they anchor later rows. */
	spanningItems: EngineItem[];
	/** Columns that contain at least one `"Column"` gap and at least one present bin. */
	colFilledColsList: number[];
	/** Input indices rejected by Phase 0 (invalid position or clash). */
	rejected: Set<number>;

	/** Flat `(row - 1) * maxCols + (col - 1)` cell bitmask (`FLAG_*`). */
	flags: Uint8Array;
	/** Explicit absent-cell gap rules indexed by flat cell index. */
	gapRules: Array<GapRule | undefined>;
	/** Vertical overrides produced by Phase 1, indexed by anchor cell index. */
	customY: Array<RectPos | undefined>;
	/** Final layout rects indexed by anchor cell index. */
	positions: Array<EngineLayout | undefined>;
}

/** Flat 0-based index for 1-based `(col, row)` inside `1..maxCols × 1..maxRows`. */
function _idx(ctx: Context, col: number, row: number): number {
	return (row - 1) * ctx.maxCols + (col - 1);
}

/**
 * Returns the effective gap rule for a flat cell index:
 * explicit absent rule if declared, otherwise `DEFAULT_GAP_RULE` for any
 * unoccupied cell, or `undefined` for occupied present/`"None"` cells.
 */
function _getGapRule(ctx: Context, idx: number): GapRule | undefined {
	const explicit = ctx.gapRules[idx];
	if (explicit !== undefined) return explicit;
	return (ctx.flags[idx] & FLAG_OCCUPIED) !== 0 ? undefined : DEFAULT_GAP_RULE;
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

function _countFlag(flags: Uint8Array, mask: number): number {
	let count = 0;
	for (let i = 0; i < flags.length; i++) {
		if ((flags[i] & mask) !== 0) count++;
	}
	return count;
}

// ----------------------------------------------------------
//  Segment-based proportional distribution (fr-unit algo)
// ----------------------------------------------------------

/**
 * Splits a sorted 1D column stream into contiguous flex segments separated by
 * spacers (barriers or rigid `spanX > 1` anchors):
 *
 *   entries:  [bin A (r=1), spacer (r=3), bin B (r=4)]   maxIdx = 5
 *   segments:
 *     seg 0: bins=[A], startIdx=1, endIdx=3  -> absorbs rows 1..2
 *     seg 1: bins=[B], startIdx=4, endIdx=6  -> absorbs rows 4..5
 */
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

/**
 * Distributes each segment's total track size (`(endIdx - startIdx) * unitSize`)
 * across its bins in proportion to `getSpan(entry)` — identical to CSS `fr` units
 * within an isolated run.
 */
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
	const cellCount = maxCols * maxRows;
	return {
		maxCols: maxCols,
		maxRows: maxRows,
		colW: 100 / maxCols,
		rowH: 100 / maxRows,
		trace: Log.isLoggable(Log.Level.TRACE, COMPONENT),

		presentItems: [],
		presentByCol: Array.from<EngineItem[] | undefined>({ length: maxCols + 1 }),
		presentByRow: Array.from<EngineItem[] | undefined>({ length: maxRows + 1 }),
		spanningItems: [],
		colFilledColsList: [],
		rejected: new Set(),

		flags: new Uint8Array(cellCount),
		gapRules: Array.from<GapRule | undefined>({ length: cellCount }),
		customY: Array.from<RectPos | undefined>({ length: cellCount }),
		positions: Array.from<EngineLayout | undefined>({ length: cellCount }),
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

	if (ctx.trace) {
		const nCol = _countFlag(ctx.flags, FLAG_COL_FILL);
		const nNone = _countFlag(ctx.flags, FLAG_NONE_FILL);
		Log.trace(
			`Phase 0: ${items.length} items -> ${ctx.presentItems.length} present, ${nCol} col-fill, ${nNone} none`,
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
/** Normalizes a span to a safe integer clamped to `[1, maxSpan]`. */
function _normalizeSpan(raw: number | undefined, maxSpan: number): number {
	if (typeof raw !== "number" || Number.isNaN(raw) || raw === 0) return 1;
	if (!Number.isFinite(raw)) return raw > 0 ? maxSpan : 1;
	return _clamp(Math.floor(raw), 1, maxSpan);
}

/** Validates an absent item's `fillDirection` against the closed allowlist. */
function _normalizeFillDirection(raw: unknown, item: EngineItem): FillDirection {
	if (raw === undefined || raw === "Row") return "Row";
	if (raw === "Column" || raw === "None") return raw;
	Log.warning(
		`Phase 0: invalid fillDirection "${String(raw)}" at (${item.gridX},${item.gridY}); defaulting to "Row"`,
		_itemLabel(item),
		COMPONENT,
	);
	return "Row";
}

/** Validates an absent item's `fillScope` against the closed allowlist. */
function _normalizeFillScope(raw: unknown, item: EngineItem): FillScope {
	if (raw === undefined || raw === "All") return "All";
	if (raw === "Neighbors") return raw;
	Log.warning(
		`Phase 0: invalid fillScope "${String(raw)}" at (${item.gridX},${item.gridY}); defaulting to "All"`,
		_itemLabel(item),
		COMPONENT,
	);
	return "All";
}

function _indexItem(ctx: Context, item: EngineItem): boolean {
	const maxCols = ctx.maxCols;
	const maxRows = ctx.maxRows;
	const gx = item.gridX;
	const gy = item.gridY;
	if (
		!Number.isInteger(gx) ||
		!Number.isInteger(gy) ||
		gx < 1 ||
		gx > maxCols ||
		gy < 1 ||
		gy > maxRows
	) {
		Log.warning(
			`Phase 0: rejecting item with invalid position (${gx},${gy})`,
			_itemLabel(item),
			COMPONENT,
		);
		return false;
	}

	const rawSX = item.spanX || 1;
	const rawSY = item.spanY || 1;
	const sx = _normalizeSpan(item.spanX, maxCols - gx + 1);
	const sy = _normalizeSpan(item.spanY, maxRows - gy + 1);
	if (sx !== rawSX || sy !== rawSY) {
		Log.warning(
			`Phase 0: clamping span at (${gx},${gy}) from ${rawSX}x${rawSY} to ${sx}x${sy} (grid ${maxCols}x${maxRows})`,
			_itemLabel(item),
			COMPONENT,
		);
	}
	item.spanX = sx;
	item.spanY = sy;
	const rEnd = gy + sy;
	const cEnd = gx + sx;

	// A present item may not overlap any claimed cell. An absent item may not
	// overlap a prior absent one, but may sit inside a present footprint.
	if (item.present !== false) {
		const clash = _findFlaggedCell(ctx, gx, gy, cEnd, rEnd, FLAG_OCCUPIED | FLAG_ABSENT_CLAIMED);
		if (clash) {
			Log.warning(
				`Phase 0: skipping present item at (${gx},${gy}) -- cell (${clash.col},${clash.row}) already claimed by a prior item`,
				_itemLabel(item),
				COMPONENT,
			);
			return false;
		}
		_indexPresent(ctx, item, gx, gy, cEnd, rEnd);
		return true;
	}

	const absentClash = _findFlaggedCell(ctx, gx, gy, cEnd, rEnd, FLAG_ABSENT_CLAIMED);
	if (absentClash) {
		Log.warning(
			`Phase 0: skipping absent item at (${gx},${gy}) -- cell (${absentClash.col},${absentClash.row}) already declared by a prior absent item`,
			_itemLabel(item),
			COMPONENT,
		);
		return false;
	}
	_classifyAbsent(ctx, item, gx, gy, cEnd, rEnd);
	return true;
}

function _itemLabel(item: EngineItem): string {
	return item.label || "";
}

function _findFlaggedCell(
	ctx: Context,
	gx: number,
	gy: number,
	cEnd: number,
	rEnd: number,
	mask: number,
): { col: number; row: number } | null {
	const flags = ctx.flags;
	for (let r = gy; r < rEnd; r++) {
		const rowBase = (r - 1) * ctx.maxCols - 1;
		for (let c = gx; c < cEnd; c++) {
			if ((flags[rowBase + c] & mask) !== 0) {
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
	const flags = ctx.flags;
	const dir = _normalizeFillDirection(item.fillDirection, item);
	if (dir === "None") {
		const noneBits = FLAG_OCCUPIED | FLAG_NONE_FILL | FLAG_ABSENT_CLAIMED;
		for (let r = gy; r < rEnd; r++) {
			const rowBase = (r - 1) * ctx.maxCols - 1;
			for (let c = gx; c < cEnd; c++) {
				const idx = rowBase + c;
				// A redundant absent declaration inside an already-occupied present
				// footprint must not stamp `FLAG_NONE_FILL`, which would inject a
				// phantom barrier spacer on top of the present cell in Phase 2.
				flags[idx] |= (flags[idx] & FLAG_OCCUPIED) !== 0 ? FLAG_ABSENT_CLAIMED : noneBits;
			}
		}
		return;
	}

	const scope = _normalizeFillScope(item.fillScope, item);
	const rule: GapRule = { direction: dir, scope: scope };
	const extraBits = FLAG_ABSENT_CLAIMED | (dir === "Column" ? FLAG_COL_FILL : 0);

	for (let r = gy; r < rEnd; r++) {
		const rowBase = (r - 1) * ctx.maxCols - 1;
		for (let c = gx; c < cEnd; c++) {
			const idx = rowBase + c;
			if ((flags[idx] & FLAG_OCCUPIED) !== 0) {
				flags[idx] |= FLAG_ABSENT_CLAIMED;
				continue;
			}
			ctx.gapRules[idx] = rule;
			flags[idx] |= extraBits;
		}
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

	let colList = ctx.presentByCol[gx];
	if (!colList) {
		colList = [];
		ctx.presentByCol[gx] = colList;
	}
	colList.push(item);

	let rowList = ctx.presentByRow[gy];
	if (!rowList) {
		rowList = [];
		ctx.presentByRow[gy] = rowList;
	}
	rowList.push(item);

	const flags = ctx.flags;
	for (let r = gy; r < rEnd; r++) {
		const rowBase = (r - 1) * ctx.maxCols - 1;
		for (let c = gx; c < cEnd; c++) {
			flags[rowBase + c] |= FLAG_OCCUPIED;
		}
	}
}

// ----------------------------------------------------------
//  Phase 1: Column fill (vertical redistribution)
// ----------------------------------------------------------

/**
 * Redistributes vertical space within every column that declares at least one
 * `"Column"` gap.
 *
 *   Example (1 column, 4 rows, row 2 is a `"Column"` gap, row 3 is a `spanX=2` anchor):
 *
 *     row 1: [A (spanX=1)]  ──▶ bin (absorbs row 1..2 -> 50% height)
 *     row 2: [.. Column ..] ──▶ gap (absorbed by segment 0)
 *     row 3: [B (spanX=2)]  ──▶ rigid spacer (keeps natural 25% height)
 *     row 4: [C (spanX=1)]  ──▶ bin (keeps natural 25% height)
 */
function _resolveColumnFill(ctx: Context): void {
	const maxRows = ctx.maxRows;
	const rowH = ctx.rowH;

	for (let col = 1; col <= ctx.maxCols; col++) {
		const gapRows = _collectColGapRows(ctx, col);
		if (gapRows === null) continue;

		const colBins = ctx.presentByCol[col];
		if (!colBins) {
			_markUnabsorbedColGaps(ctx, col, gapRows);
			continue;
		}

		ctx.colFilledColsList.push(col);

		const entries = _buildColumnEntries(ctx, col, colBins);
		const segments = _splitBySpacers(entries, maxRows);
		const placements = _distributeProportional(segments, rowH, (e) => e.item.spanY || 1);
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

/** Returns the 1-based row indices with `FLAG_COL_FILL` in `col`, or `null` if none. */
function _collectColGapRows(ctx: Context, col: number): number[] | null {
	let gapRows: number[] | null = null;
	const flags = ctx.flags;
	for (let r = 1; r <= ctx.maxRows; r++) {
		if ((flags[_idx(ctx, col, r)] & FLAG_COL_FILL) !== 0) {
			if (!gapRows) gapRows = [];
			gapRows.push(r);
		}
	}
	return gapRows;
}

/** A column with no bins absorbs nothing: its unoccupied gap cells stay unabsorbed. */
function _markUnabsorbedColGaps(ctx: Context, col: number, gapRows: readonly number[]): void {
	const flags = ctx.flags;
	for (let i = 0; i < gapRows.length; i++) {
		const idx = _idx(ctx, col, gapRows[i]);
		if ((flags[idx] & FLAG_OCCUPIED) === 0) {
			flags[idx] |= FLAG_UNABSORBED_COL;
		}
	}
}

/**
 * Builds the 1D vertical entry stream for `col`:
 * - Single-column bins (`spanX === 1`) become `"bin"` entries that can stretch.
 * - Multi-column bins (`spanX > 1`) are rigid anchors: every row of their `spanY`
 *   footprint is emitted as a `"spacer"` so `_splitBySpacers` isolates the runs
 *   above and below in a single pass.
 * - Non-column-gap cells and occupied cells (e.g. a neighbor's `spanX` reaching
 *   into `col`, or a `"None"` barrier) also become `"spacer"` entries.
 */
function _buildColumnEntries(ctx: Context, col: number, colBins: EngineItem[]): ColumnEntry[] {
	const binByRow = Array.from<EngineItem | undefined>({ length: ctx.maxRows + 1 });
	for (let i = 0; i < colBins.length; i++) binByRow[colBins[i].gridY] = colBins[i];

	const flags = ctx.flags;
	const entries: ColumnEntry[] = [];
	for (let r = 1; r <= ctx.maxRows; r++) {
		const bin = binByRow[r];
		if (bin) {
			const sy = bin.spanY || 1;
			if ((bin.spanX || 1) > 1) {
				for (let dr = 0; dr < sy; dr++) entries.push({ kind: "spacer", idx: r + dr });
			} else {
				entries.push({ kind: "bin", item: bin, idx: r });
			}
			r += sy - 1;
		} else {
			const cellFlags = flags[_idx(ctx, col, r)];
			if ((cellFlags & FLAG_COL_FILL) === 0 || (cellFlags & FLAG_OCCUPIED) !== 0) {
				entries.push({ kind: "spacer", idx: r });
			}
		}
	}
	return entries;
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
		if (
			Math.abs(p.pos - natTop) > TRACK_SNAP_EPSILON ||
			Math.abs(p.size - natHeight) > TRACK_SNAP_EPSILON
		) {
			ctx.customY[_idx(ctx, item.gridX, item.gridY)] = { top: p.pos, height: p.size };
			movedCount++;
		}
	}
	return movedCount;
}

// ----------------------------------------------------------
//  Coverage: which rows does each column-filled cell cover?
// ----------------------------------------------------------

function _buildColumnCoverage(ctx: Context): void {
	for (let i = 0; i < ctx.colFilledColsList.length; i++) {
		const col = ctx.colFilledColsList[i];
		_coverColumnBins(ctx, col, ctx.presentByCol[col]!);
		_markBlockedColGaps(ctx, col);
	}

	_writeColumnPositions(ctx);
	_collectSpanningItems(ctx);
}

/** Marks `FLAG_COL_COVERED` on every row track a repositioned bin now spans. */
function _coverColumnBins(ctx: Context, col: number, bins: readonly EngineItem[]): void {
	const rowH = ctx.rowH;
	const flags = ctx.flags;
	for (let bi = 0; bi < bins.length; bi++) {
		const yInfo = ctx.customY[_idx(ctx, bins[bi].gridX, bins[bi].gridY)];
		if (!yInfo) continue;
		const rStart = Math.max(1, Math.floor(yInfo.top / rowH + TRACK_SNAP_EPSILON) + 1);
		const rEnd = Math.min(
			ctx.maxRows,
			Math.ceil((yInfo.top + yInfo.height) / rowH - TRACK_SNAP_EPSILON),
		);
		for (let r = rStart; r <= rEnd; r++) {
			flags[_idx(ctx, col, r)] |= FLAG_COL_COVERED;
		}
	}
}

/** A column-fill gap no bin grew into stays unabsorbed (a barrier blocked it). */
function _markBlockedColGaps(ctx: Context, col: number): void {
	const flags = ctx.flags;
	for (let r = 1; r <= ctx.maxRows; r++) {
		const idx = _idx(ctx, col, r);
		const f = flags[idx];
		if ((f & FLAG_COL_FILL) !== 0 && (f & (FLAG_COL_COVERED | FLAG_OCCUPIED)) === 0) {
			flags[idx] |= FLAG_UNABSORBED_COL;
			if (ctx.trace) {
				Log.trace(`ATR col ${col} row ${r}: gap unabsorbed (blocked by barriers)`, "", COMPONENT);
			}
		}
	}
}

/** Turns each vertical override into a full rect, keeping natural x geometry. */
function _writeColumnPositions(ctx: Context): void {
	for (let i = 0; i < ctx.presentItems.length; i++) {
		const item = ctx.presentItems[i];
		const idx = _idx(ctx, item.gridX, item.gridY);
		const yv = ctx.customY[idx];
		if (!yv) continue;
		ctx.positions[idx] = {
			left: (item.gridX - 1) * ctx.colW,
			width: (item.spanX || 1) * ctx.colW,
			top: yv.top,
			height: yv.height,
		};
	}
}

/** Multi-row items that Phase 1 left at their natural position span into later rows. */
function _collectSpanningItems(ctx: Context): void {
	for (let i = 0; i < ctx.presentItems.length; i++) {
		const pi = ctx.presentItems[i];
		if ((pi.spanY || 1) > 1 && !ctx.customY[_idx(ctx, pi.gridX, pi.gridY)]) {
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
		const analysis = _analyzeRow(ctx, row, flex);

		if (!analysis.hasMissing && spanAbove.length === 0) {
			_placeRowNaturally(ctx, row, flex);
		} else {
			_redistributeRow(ctx, row, flex, spanAbove, analysis);
		}
	}
}

/** Nothing to absorb: every bin keeps the rect its grid coordinates imply. */
function _placeRowNaturally(ctx: Context, row: number, flex: EngineItem[]): void {
	for (let i = 0; i < flex.length; i++) {
		const b = flex[i];
		ctx.positions[_idx(ctx, b.gridX, b.gridY)] = _naturalRect(b, ctx.colW, ctx.rowH);
	}
	_markUnabsorbedRowGaps(ctx, row, flex);
	if (ctx.trace) {
		Log.trace(`ATR row ${row}: ${flex.length} flex, no gaps -> natural positions`, "", COMPONENT);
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
	analysis: RowAnalysis,
): void {
	let hasSpanYFlex = false;
	for (let i = 0; i < flex.length; i++) {
		if ((flex[i].spanY || 1) > 1) {
			hasSpanYFlex = true;
			break;
		}
	}
	const useNeighbors = analysis.hasNeighborsScope && spanAbove.length === 0 && !hasSpanYFlex;

	if (ctx.trace) {
		Log.trace(
			`ATR row ${row}: ${flex.length} flex, ${spanAbove.length} span-above, ${analysis.spacers.length} spacer(s) -> ${useNeighbors ? "neighbors" : "all-scope"} strategy`,
			"",
			COMPONENT,
		);
	}

	if (useNeighbors) {
		_distributeRowNeighbors(ctx, row, flex, analysis);
	} else {
		_distributeRowAllScope(ctx, flex, spanAbove, analysis);
	}

	let allPositioned: EngineItem[] = flex;
	if (spanAbove.length > 0) {
		allPositioned = flex.slice();
		for (let i = 0; i < spanAbove.length; i++) allPositioned.push(spanAbove[i].bin);
	}
	_markUnabsorbedRowGaps(ctx, row, allPositioned);
}

function _markEmptyRowUnabsorbed(ctx: Context, row: number): void {
	const flags = ctx.flags;
	for (let c = 1; c <= ctx.maxCols; c++) {
		const idx = _idx(ctx, c, row);
		const rule = _getGapRule(ctx, idx);
		if (rule && rule.direction === "Row") {
			flags[idx] |= FLAG_UNABSORBED_ROW;
		}
	}
}

function _buildFlexList(ctx: Context, rowBins: EngineItem[]): EngineItem[] {
	const flex: EngineItem[] = [];
	for (let i = 0; i < rowBins.length; i++) {
		const b = rowBins[i];
		if (!ctx.customY[_idx(ctx, b.gridX, b.gridY)]) {
			flex.push(b);
		}
	}
	return flex;
}

function _findSpanAbove(ctx: Context, row: number): SpanAbove[] {
	const spanAbove: SpanAbove[] = [];
	const spanningItems = ctx.spanningItems;
	for (let i = 0; i < spanningItems.length; i++) {
		const sb = spanningItems[i];
		const pos = ctx.positions[_idx(ctx, sb.gridX, sb.gridY)];
		if (sb.gridY < row && sb.gridY + (sb.spanY || 1) > row && pos) {
			spanAbove.push({ bin: sb, pos: pos });
		}
	}
	return spanAbove;
}

/**
 * Single `1..maxCols` pass over `row` that gathers everything Phase 2 needs:
 * - `spacers` / `spacerCols`: columns blocked by Phase 1 coverage, `"None"`
 *   placeholders, or unabsorbed column gaps.
 * - `hasMissing`: whether the flex bins + spacers leave any row-fillable gap.
 * - `hasNeighborsScope`: whether any uncovered row-direction gap requests `"Neighbors"`.
 */
function _analyzeRow(ctx: Context, row: number, flex: readonly EngineItem[]): RowAnalysis {
	const maxCols = ctx.maxCols;
	const colW = ctx.colW;
	const flags = ctx.flags;
	const spacers: MergedSpacer[] = [];
	const spacerCols = new Uint8Array(maxCols + 1);

	let numCoveredCols = 0;
	let occNone = 0;
	let hasNeighborsScope = false;

	const rowBase = (row - 1) * maxCols - 1;
	for (let c = 1; c <= maxCols; c++) {
		const idx = rowBase + c;
		const f = flags[idx];
		if ((f & FLAG_COL_COVERED) !== 0) {
			numCoveredCols++;
			spacerCols[c] = 1;
			spacers.push({ kind: "spacer", gridX: c, spacerLeft: (c - 1) * colW, spacerWidth: colW });
			continue;
		}
		if ((f & (FLAG_NONE_FILL | FLAG_UNABSORBED_COL)) !== 0) {
			occNone++;
			spacerCols[c] = 1;
			spacers.push({ kind: "spacer", gridX: c, spacerLeft: (c - 1) * colW, spacerWidth: colW });
		}
		if (!hasNeighborsScope) {
			const rule = _getGapRule(ctx, idx);
			if (rule && rule.direction === "Row" && rule.scope === "Neighbors") {
				hasNeighborsScope = true;
			}
		}
	}

	let occFlex = 0;
	for (let i = 0; i < flex.length; i++) occFlex += flex[i].spanX || 1;

	return {
		hasMissing: occFlex + occNone < maxCols - numCoveredCols,
		hasNeighborsScope,
		spacers,
		spacerCols,
	};
}

// ----------------------------------------------------------
//  Phase 2a: Neighbors strategy (adjacent-only redistribution)
// ----------------------------------------------------------
//
//   Row:   [A]  [B]  [..gap..]  [D]  [E]
//   leftN:  A    B      B        D    E   (forward pass; resets at spacers)
//   rightN: A    B      D        D    E   (backward pass; resets at spacers)
//   gap c=3 has leftN=B and rightN=D -> +colW/2 each.
//   A and E stay at their natural width.

function _distributeRowNeighbors(
	ctx: Context,
	row: number,
	flex: EngineItem[],
	analysis: RowAnalysis,
): void {
	const { flexCoverage, widths } = _buildFlexCoverage(flex, ctx.maxCols, ctx.colW);
	_growNeighborWidths(ctx, row, analysis.spacerCols, flexCoverage, widths);
	_layoutMergedRow(ctx, flex, analysis.spacers, widths);
}

/**
 * Indexes the row's flex bins by the columns they cover and seeds each one's
 * width with its natural span.
 */
function _buildFlexCoverage(
	flex: readonly EngineItem[],
	maxCols: number,
	colW: number,
): { flexCoverage: Array<EngineItem | undefined>; widths: Float64Array } {
	const flexCoverage = Array.from<EngineItem | undefined>({ length: maxCols + 1 });
	const widths = new Float64Array(maxCols + 1);
	for (let i = 0; i < flex.length; i++) {
		const fb = flex[i];
		const sx = fb.spanX || 1;
		widths[fb.gridX] = sx * colW;
		for (let fc = fb.gridX; fc < fb.gridX + sx; fc++) {
			flexCoverage[fc] = fb;
		}
	}
	return { flexCoverage, widths };
}

/**
 * Hands every row-direction gap column to its nearest flex bin on each side in
 * linear `O(maxCols)` time (one forward pass + one backward pass), splitting
 * the width when the gap has a neighbor on both sides.
 */
function _growNeighborWidths(
	ctx: Context,
	row: number,
	spacerCols: Uint8Array,
	flexCoverage: readonly (EngineItem | undefined)[],
	widths: Float64Array,
): void {
	const maxCols = ctx.maxCols;
	const colW = ctx.colW;

	const leftNeighbor = Array.from<EngineItem | undefined>({ length: maxCols + 1 });
	let curLeft: EngineItem | undefined;
	for (let c = 1; c <= maxCols; c++) {
		if (spacerCols[c]) {
			curLeft = undefined;
		} else if (flexCoverage[c]) {
			curLeft = flexCoverage[c];
		} else {
			leftNeighbor[c] = curLeft;
		}
	}

	let curRight: EngineItem | undefined;
	const rowBase = (row - 1) * maxCols - 1;
	for (let c = maxCols; c >= 1; c--) {
		if (spacerCols[c]) {
			curRight = undefined;
			continue;
		}
		if (flexCoverage[c]) {
			curRight = flexCoverage[c];
			continue;
		}
		const rule = _getGapRule(ctx, rowBase + c);
		if (!rule || rule.direction !== "Row") continue;

		const leftN = leftNeighbor[c];
		if (leftN && curRight) {
			widths[leftN.gridX] += colW / 2;
			widths[curRight.gridX] += colW / 2;
		} else if (leftN) {
			widths[leftN.gridX] += colW;
		} else if (curRight) {
			widths[curRight.gridX] += colW;
		}
	}
}

/** Lays the grown bins and the spacers out left to right, in grid order. */
function _layoutMergedRow(
	ctx: Context,
	flex: readonly EngineItem[],
	spacers: readonly MergedSpacer[],
	widths: Float64Array,
): void {
	const rowH = ctx.rowH;
	const merged: NeighborsEntry[] = [];
	for (let i = 0; i < flex.length; i++) {
		merged.push({ kind: "flex", bin: flex[i], gridX: flex[i].gridX });
	}
	for (let i = 0; i < spacers.length; i++) {
		merged.push(spacers[i]);
	}
	merged.sort(_sortByGridX);

	let cx = 0;
	for (let i = 0; i < merged.length; i++) {
		const m = merged[i];
		if (m.kind === "spacer") {
			cx = m.spacerLeft + m.spacerWidth;
		} else {
			const bin = m.bin;
			const w = widths[bin.gridX];
			ctx.positions[_idx(ctx, bin.gridX, bin.gridY)] = {
				left: cx,
				width: w,
				top: (bin.gridY - 1) * rowH,
				height: (bin.spanY || 1) * rowH,
			};
			cx += w;
		}
	}
}

// ----------------------------------------------------------
//  Phase 2b: All-scope strategy (segment-based proportional)
// ----------------------------------------------------------
//
//   Row (5 cols): [A]  [..gap..]  [Anchor (spanY=2)]  [..gap..]  [E]
//   Barriers split the row into independent segments:
//     seg 0: [A] over [0%, 40%)   -> A gets 40% width
//     anchor: fixed at [40%, 60%) -> keeps natural 20% width
//     seg 1: [E] over [60%, 100%) -> E gets 40% width

function _distributeRowAllScope(
	ctx: Context,
	flex: EngineItem[],
	spanAbove: SpanAbove[],
	analysis: RowAnalysis,
): void {
	const merged = _buildAllScopeEntries(ctx, flex, spanAbove, analysis.spacers);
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
	spacers: readonly MergedSpacer[],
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
	for (let i = 0; i < spacers.length; i++) {
		merged.push(spacers[i]);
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
		ctx.positions[_idx(ctx, it.bin.gridX, it.bin.gridY)] = {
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
		ctx.positions[_idx(ctx, m.bin.gridX, m.bin.gridY)] = {
			left: m.anchorLeft,
			width: m.anchorWidth,
			top: (m.bin.gridY - 1) * ctx.rowH,
			height: (m.bin.spanY || 1) * ctx.rowH,
		};
	}
}

// ----------------------------------------------------------
//  Unabsorbed row-fill gap detection
// ----------------------------------------------------------

/**
 * Sweeps sorted `[left, right]` intervals of the row's positioned cells against
 * columns `1..maxCols` in `O(maxCols + positionedItems)` time, flagging any
 * uncovered `"Row"` gap with `FLAG_UNABSORBED_ROW`.
 */
function _markUnabsorbedRowGaps(ctx: Context, row: number, positionedItems: EngineItem[]): void {
	const intervals: Array<{ left: number; right: number }> = [];
	for (let i = 0; i < positionedItems.length; i++) {
		const pos = ctx.positions[_idx(ctx, positionedItems[i].gridX, positionedItems[i].gridY)];
		if (pos) intervals.push({ left: pos.left, right: pos.left + pos.width });
	}
	intervals.sort((a, b) => a.left - b.left);

	const flags = ctx.flags;
	const rowBase = (row - 1) * ctx.maxCols - 1;
	let ivIdx = 0;

	for (let c = 1; c <= ctx.maxCols; c++) {
		const idx = rowBase + c;
		const rule = _getGapRule(ctx, idx);
		if (!rule || rule.direction !== "Row") continue;
		if ((flags[idx] & FLAG_COL_COVERED) !== 0) continue;

		const gapL = (c - 1) * ctx.colW;
		const gapR = c * ctx.colW;
		// Advance past intervals that end at or before this column's left edge.
		while (ivIdx < intervals.length && intervals[ivIdx].right <= gapL + TRACK_SNAP_EPSILON) {
			ivIdx++;
		}
		const covered = ivIdx < intervals.length && intervals[ivIdx].left < gapR - TRACK_SNAP_EPSILON;
		if (!covered) {
			flags[idx] |= FLAG_UNABSORBED_ROW;
			if (ctx.trace) {
				Log.trace(`ATR row ${row} col ${c}: row-gap unabsorbed (no covering cell)`, "", COMPONENT);
			}
		}
	}
}

// ----------------------------------------------------------
//  Result assembly
// ----------------------------------------------------------

function _isRedistributed(ctx: Context, item: EngineItem): boolean {
	if (item.present !== false || item.fillDirection === "None") return false;
	const sx = item.spanX || 1;
	const sy = item.spanY || 1;
	const flags = ctx.flags;
	const unabsorbedMask = FLAG_UNABSORBED_COL | FLAG_UNABSORBED_ROW;
	for (let dr = 0; dr < sy; dr++) {
		const rowBase = (item.gridY + dr - 1) * ctx.maxCols - 1;
		for (let dc = 0; dc < sx; dc++) {
			if ((flags[rowBase + item.gridX + dc] & unabsorbedMask) !== 0) return false;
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
		const layout: EngineLayout | null =
			item.present !== false ? (ctx.positions[_idx(ctx, item.gridX, item.gridY)] ?? null) : null;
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
 * **Mutation contract:** Phase 0 writes the normalised span (default 1,
 * clamped to the grid remainder) back onto `item.spanX` / `item.spanY` of
 * every input item with a valid position, including items later rejected for
 * overlap. The parameter is therefore typed as a mutable `EngineItem[]`
 * rather than `readonly`. The control supplies fresh `toEngineItem()`
 * copies so this is invisible to UI5 consumers; direct callers (snapshot
 * regen, fuzz, downstream library users) should pass clone-able items if
 * mutation would be problematic.
 *
 * @namespace ui5.misc.util.gridvis.dynamicgrid
 * @since 0.1.0
 */
export function calculateLayout(
	items: EngineItem[] | null | undefined,
	maxCols: number,
	maxRows: number,
): EngineRect[] {
	if (
		!items ||
		!Number.isInteger(maxCols) ||
		maxCols < 1 ||
		!Number.isInteger(maxRows) ||
		maxRows < 1
	) {
		return items ? items.map((it) => ({ item: it, layout: null, redistributed: false })) : [];
	}

	const cellCount = maxCols * maxRows;
	if (!Number.isSafeInteger(cellCount) || cellCount > MAX_GRID_CELLS) {
		Log.warning(
			`GridEngine: grid ${maxCols}x${maxRows} (${cellCount} cells) exceeds MAX_GRID_CELLS (${MAX_GRID_CELLS}); skipping layout`,
			"",
			COMPONENT,
		);
		return items.map((it) => ({ item: it, layout: null, redistributed: false }));
	}

	const ctx = _createContext(maxCols, maxRows);

	_indexItems(ctx, items);
	_resolveColumnFill(ctx);
	_buildColumnCoverage(ctx);
	_resolveRowFill(ctx);

	if (ctx.trace) {
		let nPos = 0;
		for (let i = 0; i < ctx.positions.length; i++) {
			if (ctx.positions[i] !== undefined) nPos++;
		}
		const nUnabsCol = _countFlag(ctx.flags, FLAG_UNABSORBED_COL);
		const nUnabsRow = _countFlag(ctx.flags, FLAG_UNABSORBED_ROW);
		Log.trace(
			`ATR complete: ${nPos} positioned, ${nUnabsCol} unabsorbed col-gaps, ${nUnabsRow} unabsorbed row-gaps`,
			"",
			COMPONENT,
		);
	}

	return _buildResult(ctx, items);
}
