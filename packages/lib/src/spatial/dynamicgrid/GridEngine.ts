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
 * @namespace ui5.misc.util.spatial.dynamicgrid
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
 *   │  - Write moved cells directly into `positions`             │
 *   └────────────────────────────┬───────────────────────────────┘
 *                                │
 *                                ▼
 *   ┌────────────────────────────────────────────────────────────┐
 *   │ Coverage Bridge (_buildColumnCoverage)                     │
 *   │  - Mark `FLAG_COL_COVERED` for tracks covered by moved     │
 *   │    Phase 1 cells                                           │
 *   │  - Mark blocked column gaps `FLAG_UNABSORBED_COL`          │
 *   │  - Bucket unmoved `spanY > 1` items into `spanAboveByRow`  │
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

const COMPONENT = "ui5.misc.util.spatial.dynamicgrid.GridEngine";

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
 * Per-cell bitmask stored in `ctx.flags` (`Uint8Array` of length `maxCols * maxRows`),
 * indexed by `(row - 1) * maxCols + (col - 1)`.
 *
 *   bit 0  FLAG_OCCUPIED        Present cell footprint or `"None"` placeholder
 *   bit 1  FLAG_COL_FILL        Explicit absent cell with `fillDirection: "Column"`
 *   bit 2  FLAG_NONE_FILL       Explicit absent cell with `fillDirection: "None"`
 *   bit 3  FLAG_ABSENT_CLAIMED  Any accepted absent cell (prevents absent overlaps)
 *   bit 4  FLAG_COL_COVERED     Row track covered by a Phase 1 repositioned bin
 *   bit 5  FLAG_UNABSORBED_COL  Column-fill gap no bin grew into (blocked by barriers)
 *   bit 6  FLAG_UNABSORBED_ROW  Row-fill gap no positioned cell overlapped
 *   bit 7  FLAG_NEIGHBORS_SCOPE Explicit unoccupied `"Row"` gap with `fillScope: "Neighbors"`
 */
const FLAG_OCCUPIED = 1 << 0;
const FLAG_COL_FILL = 1 << 1;
const FLAG_NONE_FILL = 1 << 2;
const FLAG_ABSENT_CLAIMED = 1 << 3;
const FLAG_COL_COVERED = 1 << 4;
const FLAG_UNABSORBED_COL = 1 << 5;
const FLAG_UNABSORBED_ROW = 1 << 6;
const FLAG_NEIGHBORS_SCOPE = 1 << 7;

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

interface RowAnalysis {
	hasMissing: boolean;
	hasNeighborsScope: boolean;
	spacers: MergedSpacer[];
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
	/** 1-based row -> unmoved multi-row items spanning down into that row. */
	spanAboveByRow: Array<EngineItem[] | undefined> | null;
	/** Columns that contain at least one `"Column"` gap and at least one present bin. */
	colFilledColsList: number[];
	/** Lazy 1-based column flags marking columns with at least one unoccupied `"Column"` gap. */
	colHasColFill: Uint8Array | null;
	hasColMoves: boolean;
	hasSpanY: boolean;
	/** Input indices rejected by Phase 0 (invalid position or clash), lazily allocated. */
	rejected: Set<number> | null;

	/** Flat `(row - 1) * maxCols + (col - 1)` cell bitmask (`FLAG_*`). */
	flags: Uint8Array;
	/** Final layout rects indexed by anchor cell index (also stores Phase 1 vertical moves). */
	positions: Array<EngineLayout | undefined>;

	/** Scratch buffers lazily allocated and reused across `"Neighbors"` rows. */
	nbrFlexCoverage: Array<EngineItem | undefined> | null;
	nbrWidths: Float64Array | null;
	nbrLeftNeighbor: Array<EngineItem | undefined> | null;
	nbrSpacerCols: Uint8Array | null;
}

/** Flat 0-based index for 1-based `(col, row)` inside `1..maxCols × 1..maxRows`. */
function _idx(ctx: Context, col: number, row: number): number {
	return (row - 1) * ctx.maxCols + (col - 1);
}

function _clamp(val: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, val));
}

function _naturalRect(item: EngineItem, colW: number, rowH: number): EngineLayout {
	return {
		left: (item.gridX - 1) * colW,
		top: (item.gridY - 1) * rowH,
		width: item.spanX! * colW,
		height: item.spanY! * rowH,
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

/** Allocates a sparse array of `length` slots in O(1) without a fill loop. */
function _allocArray<T>(length: number): Array<T | undefined> {
	const arr: Array<T | undefined> = [];
	arr.length = length;
	return arr;
}

// ----------------------------------------------------------
//  Context: shared state across all phases
// ----------------------------------------------------------

function _createContext(maxCols: number, maxRows: number): Context {
	const cellCount = maxCols * maxRows;
	return {
		maxCols,
		maxRows,
		colW: 100 / maxCols,
		rowH: 100 / maxRows,
		trace: Log.isLoggable(Log.Level.TRACE, COMPONENT),

		presentItems: [],
		presentByCol: _allocArray<EngineItem[]>(maxCols + 1),
		presentByRow: _allocArray<EngineItem[]>(maxRows + 1),
		spanAboveByRow: null,
		colFilledColsList: [],
		colHasColFill: null,
		hasColMoves: false,
		hasSpanY: false,
		rejected: null,

		flags: new Uint8Array(cellCount),
		positions: _allocArray<EngineLayout>(cellCount),

		nbrFlexCoverage: null,
		nbrWidths: null,
		nbrLeftNeighbor: null,
		nbrSpacerCols: null,
	};
}

// ----------------------------------------------------------
//  Phase 0: Classify and index items
// ----------------------------------------------------------

function _indexItems(ctx: Context, items: readonly EngineItem[]): void {
	for (let i = 0; i < items.length; i++) {
		if (!_indexItem(ctx, items[i])) {
			if (!ctx.rejected) ctx.rejected = new Set();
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

/**
 * Validates one item's position and span, clamps the span to the grid, and
 * indexes it as present or absent.
 *
 * @returns False when the item is rejected and must not be placed
 */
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

	const rawSX = item.spanX ?? 1;
	const rawSY = item.spanY ?? 1;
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
		const clash = _findFlaggedCell(
			ctx,
			gx,
			gy,
			cEnd,
			rEnd,
			FLAG_OCCUPIED | FLAG_ABSENT_CLAIMED,
		);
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
	const isCol = dir === "Column";
	const extraBits =
		FLAG_ABSENT_CLAIMED |
		(isCol ? FLAG_COL_FILL : scope === "Neighbors" ? FLAG_NEIGHBORS_SCOPE : 0);

	for (let r = gy; r < rEnd; r++) {
		const rowBase = (r - 1) * ctx.maxCols - 1;
		for (let c = gx; c < cEnd; c++) {
			const idx = rowBase + c;
			if ((flags[idx] & FLAG_OCCUPIED) !== 0) {
				flags[idx] |= FLAG_ABSENT_CLAIMED;
				continue;
			}
			flags[idx] |= extraBits;
			if (isCol) {
				if (!ctx.colHasColFill) ctx.colHasColFill = new Uint8Array(ctx.maxCols + 1);
				ctx.colHasColFill[c] = 1;
			}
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
	if (rEnd - gy > 1) ctx.hasSpanY = true;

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
	const colHasColFill = ctx.colHasColFill;
	if (!colHasColFill) return;

	const binByRow = _allocArray<EngineItem>(ctx.maxRows + 1);
	const segBins: EngineItem[] = [];

	for (let col = 1; col <= ctx.maxCols; col++) {
		if (colHasColFill[col] === 0) continue;

		const colBins = ctx.presentByCol[col];
		if (!colBins) {
			_markEmptyColUnabsorbed(ctx, col);
			continue;
		}

		ctx.colFilledColsList.push(col);
		_redistributeColumn(ctx, col, colBins, binByRow, segBins);
	}
}

/** A column with no bins absorbs nothing: its unoccupied column-fill gaps stay unabsorbed. */
function _markEmptyColUnabsorbed(ctx: Context, col: number): void {
	const flags = ctx.flags;
	const maxCols = ctx.maxCols;
	for (let r = 1; r <= ctx.maxRows; r++) {
		const idx = (r - 1) * maxCols + (col - 1);
		const f = flags[idx];
		if ((f & FLAG_COL_FILL) !== 0 && (f & FLAG_OCCUPIED) === 0) {
			flags[idx] = f | FLAG_UNABSORBED_COL;
		}
	}
}

/**
 * Distributes a contiguous column segment (`[startIdx, endIdx)`) across `segBins`
 * proportionally to `spanY` and writes moved bins directly into `ctx.positions`.
 */
function _flushColumnSegment(
	ctx: Context,
	segBins: readonly EngineItem[],
	startIdx: number,
	endIdx: number,
	totalSpan: number,
): number {
	const rowH = ctx.rowH;
	const colW = ctx.colW;
	const segStart = (startIdx - 1) * rowH;
	const segSize = (endIdx - startIdx) * rowH;
	let curPos = segStart;
	let movedCount = 0;

	for (let j = 0; j < segBins.length; j++) {
		const item = segBins[j];
		const sy = item.spanY!;
		const size = totalSpan > 0 ? (sy / totalSpan) * segSize : 0;
		const natTop = (item.gridY - 1) * rowH;
		const natHeight = sy * rowH;
		if (
			Math.abs(curPos - natTop) > TRACK_SNAP_EPSILON ||
			Math.abs(size - natHeight) > TRACK_SNAP_EPSILON
		) {
			ctx.positions[_idx(ctx, item.gridX, item.gridY)] = {
				left: (item.gridX - 1) * colW,
				width: item.spanX! * colW,
				top: curPos,
				height: size,
			};
			ctx.hasColMoves = true;
			movedCount++;
		}
		curPos += size;
	}
	return movedCount;
}

/**
 * Single-pass vertical redistribution for `col`:
 * - Single-column bins (`spanX === 1`) accumulate into the active flex segment.
 * - Multi-column bins (`spanX > 1`) are rigid anchors that flush and delimit segments.
 * - Non-column-gap cells and occupied cells (neighbor `spanX` or `"None"` barriers)
 *   also act as spacers.
 */
function _redistributeColumn(
	ctx: Context,
	col: number,
	colBins: readonly EngineItem[],
	binByRow: Array<EngineItem | undefined>,
	segBins: EngineItem[],
): void {
	for (let i = 0; i < colBins.length; i++) binByRow[colBins[i].gridY] = colBins[i];

	const flags = ctx.flags;
	const maxCols = ctx.maxCols;
	const maxRows = ctx.maxRows;
	let segStart = 1;
	let segTotalSpan = 0;
	let movedCount = 0;
	let segmentCount = 0;
	let spacerCount = 0;
	segBins.length = 0;

	for (let r = 1; r <= maxRows; r++) {
		const bin = binByRow[r];
		if (bin) {
			const sy = bin.spanY!;
			if (bin.spanX! > 1) {
				if (segBins.length > 0) {
					movedCount += _flushColumnSegment(ctx, segBins, segStart, r, segTotalSpan);
					segmentCount++;
					segBins.length = 0;
					segTotalSpan = 0;
				}
				spacerCount += sy;
				segStart = r + sy;
			} else {
				segBins.push(bin);
				segTotalSpan += sy;
			}
			r += sy - 1;
		} else {
			const cellFlags = flags[(r - 1) * maxCols + (col - 1)];
			if ((cellFlags & FLAG_COL_FILL) === 0 || (cellFlags & FLAG_OCCUPIED) !== 0) {
				if (segBins.length > 0) {
					movedCount += _flushColumnSegment(ctx, segBins, segStart, r, segTotalSpan);
					segmentCount++;
					segBins.length = 0;
					segTotalSpan = 0;
				}
				spacerCount++;
				segStart = r + 1;
			}
		}
	}

	if (segBins.length > 0) {
		movedCount += _flushColumnSegment(ctx, segBins, segStart, maxRows + 1, segTotalSpan);
		segmentCount++;
		segBins.length = 0;
	}

	for (let i = 0; i < colBins.length; i++) binByRow[colBins[i].gridY] = undefined;

	if (ctx.trace) {
		Log.trace(
			`ATR col ${col}: ${colBins.length} bins, ${segmentCount} segment(s), ${movedCount} repositioned`,
			`${spacerCount} spacer(s)`,
			COMPONENT,
		);
	}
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

	if (ctx.hasSpanY) {
		_collectSpanningItems(ctx);
	}
}

/** Marks `FLAG_COL_COVERED` on every row track a repositioned bin now spans. */
function _coverColumnBins(ctx: Context, col: number, bins: readonly EngineItem[]): void {
	const rowH = ctx.rowH;
	const flags = ctx.flags;
	for (let bi = 0; bi < bins.length; bi++) {
		const pos = ctx.positions[_idx(ctx, bins[bi].gridX, bins[bi].gridY)];
		if (!pos) continue;
		const rStart = Math.max(1, Math.floor(pos.top / rowH + TRACK_SNAP_EPSILON) + 1);
		const rEnd = Math.min(
			ctx.maxRows,
			Math.ceil((pos.top + pos.height) / rowH - TRACK_SNAP_EPSILON),
		);
		for (let r = rStart; r <= rEnd; r++) {
			flags[_idx(ctx, col, r)] |= FLAG_COL_COVERED;
		}
	}
}

/** A column-fill gap no bin grew into stays unabsorbed (a barrier blocked it). */
function _markBlockedColGaps(ctx: Context, col: number): void {
	const flags = ctx.flags;
	const maxCols = ctx.maxCols;
	for (let r = 1; r <= ctx.maxRows; r++) {
		const idx = (r - 1) * maxCols + (col - 1);
		const f = flags[idx];
		if ((f & FLAG_COL_FILL) !== 0 && (f & (FLAG_COL_COVERED | FLAG_OCCUPIED)) === 0) {
			flags[idx] = f | FLAG_UNABSORBED_COL;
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

/**
 * Indexes multi-row items left at their natural position by Phase 1 into the
 * subsequent rows they reach into (`spanAboveByRow[r]`).
 */
function _collectSpanningItems(ctx: Context): void {
	const presentItems = ctx.presentItems;
	let byRow: Array<EngineItem[] | undefined> | null = null;
	for (let i = 0; i < presentItems.length; i++) {
		const pi = presentItems[i];
		const sy = pi.spanY!;
		if (sy <= 1 || ctx.positions[_idx(ctx, pi.gridX, pi.gridY)] !== undefined) continue;
		if (!byRow) byRow = _allocArray<EngineItem[]>(ctx.maxRows + 1);
		const rEnd = pi.gridY + sy;
		for (let r = pi.gridY + 1; r < rEnd; r++) {
			let list = byRow[r];
			if (!list) {
				list = [];
				byRow[r] = list;
			}
			list.push(pi);
		}
	}
	ctx.spanAboveByRow = byRow;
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

		if (!analysis.hasMissing && !spanAbove) {
			_placeRowNaturally(ctx, row, flex);
		} else {
			_redistributeRow(ctx, row, flex, spanAbove, analysis);
		}
	}
}

/** Places every flex bin at its natural grid rect when the row has no fillable gaps. */
function _placeRowNaturally(ctx: Context, row: number, flex: EngineItem[]): void {
	const colW = ctx.colW;
	const rowH = ctx.rowH;
	for (let i = 0; i < flex.length; i++) {
		const b = flex[i];
		ctx.positions[_idx(ctx, b.gridX, b.gridY)] = _naturalRect(b, colW, rowH);
	}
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
	spanAbove: SpanAbove[] | null,
	analysis: RowAnalysis,
): void {
	let hasSpanYFlex = false;
	for (let i = 0; i < flex.length; i++) {
		if (flex[i].spanY! > 1) {
			hasSpanYFlex = true;
			break;
		}
	}
	const useNeighbors = analysis.hasNeighborsScope && !spanAbove && !hasSpanYFlex;

	if (ctx.trace) {
		Log.trace(
			`ATR row ${row}: ${flex.length} flex, ${spanAbove ? spanAbove.length : 0} span-above, ${analysis.spacers.length} spacer(s) -> ${useNeighbors ? "neighbors" : "all-scope"} strategy`,
			"",
			COMPONENT,
		);
	}

	if (useNeighbors) {
		_distributeRowNeighbors(ctx, row, flex, analysis.spacers);
	} else {
		_distributeRowAllScope(ctx, flex, spanAbove, analysis.spacers);
	}

	let allPositioned: EngineItem[] = flex;
	if (spanAbove) {
		allPositioned = flex.slice();
		for (let i = 0; i < spanAbove.length; i++) allPositioned.push(spanAbove[i].bin);
	}
	_markUnabsorbedRowGaps(ctx, row, allPositioned);
}

function _markEmptyRowUnabsorbed(ctx: Context, row: number): void {
	const flags = ctx.flags;
	const rowBase = (row - 1) * ctx.maxCols - 1;
	const nonRowGapMask = FLAG_OCCUPIED | FLAG_COL_FILL;
	for (let c = 1; c <= ctx.maxCols; c++) {
		const idx = rowBase + c;
		if ((flags[idx] & nonRowGapMask) === 0) {
			flags[idx] |= FLAG_UNABSORBED_ROW;
		}
	}
}

function _buildFlexList(ctx: Context, rowBins: EngineItem[]): EngineItem[] {
	if (!ctx.hasColMoves) return rowBins;
	const flex: EngineItem[] = [];
	for (let i = 0; i < rowBins.length; i++) {
		const b = rowBins[i];
		if (!ctx.positions[_idx(ctx, b.gridX, b.gridY)]) {
			flex.push(b);
		}
	}
	return flex;
}

function _findSpanAbove(ctx: Context, row: number): SpanAbove[] | null {
	const candidates = ctx.spanAboveByRow?.[row];
	if (!candidates) return null;
	let spanAbove: SpanAbove[] | null = null;
	for (let i = 0; i < candidates.length; i++) {
		const sb = candidates[i];
		const pos = ctx.positions[_idx(ctx, sb.gridX, sb.gridY)];
		if (pos) {
			if (!spanAbove) spanAbove = [];
			spanAbove.push({ bin: sb, pos: pos });
		}
	}
	return spanAbove;
}

/**
 * Single `1..maxCols` pass over `row` that gathers everything Phase 2 needs:
 * - `spacers`: columns blocked by Phase 1 coverage, `"None"` placeholders, or
 *   unabsorbed column gaps.
 * - `hasMissing`: whether the flex bins + spacers leave any row-fillable gap.
 * - `hasNeighborsScope`: whether any uncovered row-direction gap requests `"Neighbors"`.
 */
function _analyzeRow(ctx: Context, row: number, flex: readonly EngineItem[]): RowAnalysis {
	const maxCols = ctx.maxCols;
	const colW = ctx.colW;
	const flags = ctx.flags;
	const spacers: MergedSpacer[] = [];

	let numCoveredCols = 0;
	let occNone = 0;
	let hasNeighborsScope = false;

	const rowBase = (row - 1) * maxCols - 1;
	for (let c = 1; c <= maxCols; c++) {
		const f = flags[rowBase + c];
		if ((f & FLAG_COL_COVERED) !== 0) {
			numCoveredCols++;
			spacers.push({
				kind: "spacer",
				gridX: c,
				spacerLeft: (c - 1) * colW,
				spacerWidth: colW,
			});
			continue;
		}
		if ((f & (FLAG_NONE_FILL | FLAG_UNABSORBED_COL)) !== 0) {
			occNone++;
			spacers.push({
				kind: "spacer",
				gridX: c,
				spacerLeft: (c - 1) * colW,
				spacerWidth: colW,
			});
		} else if ((f & FLAG_NEIGHBORS_SCOPE) !== 0) {
			hasNeighborsScope = true;
		}
	}

	let occFlex = 0;
	for (let i = 0; i < flex.length; i++) occFlex += flex[i].spanX!;

	return {
		hasMissing: occFlex + occNone < maxCols - numCoveredCols,
		hasNeighborsScope,
		spacers,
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

function _ensureNeighborsScratch(ctx: Context): {
	flexCoverage: Array<EngineItem | undefined>;
	widths: Float64Array;
	leftNeighbor: Array<EngineItem | undefined>;
	spacerCols: Uint8Array;
} {
	const len = ctx.maxCols + 1;
	if (!ctx.nbrFlexCoverage) {
		ctx.nbrFlexCoverage = _allocArray<EngineItem>(len);
		ctx.nbrWidths = new Float64Array(len);
		ctx.nbrLeftNeighbor = _allocArray<EngineItem>(len);
		ctx.nbrSpacerCols = new Uint8Array(len);
	}
	return {
		flexCoverage: ctx.nbrFlexCoverage,
		widths: ctx.nbrWidths!,
		leftNeighbor: ctx.nbrLeftNeighbor!,
		spacerCols: ctx.nbrSpacerCols!,
	};
}

function _distributeRowNeighbors(
	ctx: Context,
	row: number,
	flex: readonly EngineItem[],
	spacers: readonly MergedSpacer[],
): void {
	const { flexCoverage, widths, leftNeighbor, spacerCols } = _ensureNeighborsScratch(ctx);
	const colW = ctx.colW;

	for (let i = 0; i < spacers.length; i++) spacerCols[spacers[i].gridX] = 1;
	for (let i = 0; i < flex.length; i++) {
		const fb = flex[i];
		const sx = fb.spanX!;
		widths[fb.gridX] = sx * colW;
		for (let fc = fb.gridX; fc < fb.gridX + sx; fc++) {
			flexCoverage[fc] = fb;
		}
	}

	_growNeighborWidths(ctx, row, spacerCols, flexCoverage, leftNeighbor, widths);
	_layoutNeighborsRow(ctx, spacerCols, flexCoverage, widths);

	for (let i = 0; i < spacers.length; i++) spacerCols[spacers[i].gridX] = 0;
	for (let i = 0; i < flex.length; i++) {
		const fb = flex[i];
		const end = fb.gridX + fb.spanX!;
		for (let fc = fb.gridX; fc < end; fc++) flexCoverage[fc] = undefined;
	}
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
	leftNeighbor: Array<EngineItem | undefined>,
	widths: Float64Array,
): void {
	const maxCols = ctx.maxCols;
	const colW = ctx.colW;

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
	const flags = ctx.flags;
	const nonRowGapMask = FLAG_OCCUPIED | FLAG_COL_FILL;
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
		if ((flags[rowBase + c] & nonRowGapMask) !== 0) continue;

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

/** Lays the grown bins and spacers out left to right in column order. */
function _layoutNeighborsRow(
	ctx: Context,
	spacerCols: Uint8Array,
	flexCoverage: readonly (EngineItem | undefined)[],
	widths: Float64Array,
): void {
	const maxCols = ctx.maxCols;
	const colW = ctx.colW;
	const rowH = ctx.rowH;
	let cx = 0;

	for (let c = 1; c <= maxCols; c++) {
		if (spacerCols[c]) {
			cx = (c - 1) * colW + colW;
			continue;
		}
		const bin = flexCoverage[c];
		if (bin && bin.gridX === c) {
			const w = widths[c];
			ctx.positions[_idx(ctx, c, bin.gridY)] = {
				left: cx,
				width: w,
				top: (bin.gridY - 1) * rowH,
				height: bin.spanY! * rowH,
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
	flex: readonly EngineItem[],
	spanAbove: readonly SpanAbove[] | null,
	spacers: readonly MergedSpacer[],
): void {
	const merged = _buildAllScopeEntries(ctx, flex, spanAbove, spacers);
	_applyAllScopeMerged(ctx, merged);
}

/**
 * Merges the row's own bins, the items spanning down into it, and the spacers
 * into one grid-ordered list. A multi-row bin becomes an anchor: it keeps its
 * natural geometry and acts as a barrier for the proportional spread.
 */
function _buildAllScopeEntries(
	ctx: Context,
	flex: readonly EngineItem[],
	spanAbove: readonly SpanAbove[] | null,
	spacers: readonly MergedSpacer[],
): MergedRowEntry[] {
	const colW = ctx.colW;
	const merged: MergedRowEntry[] = [];
	for (let i = 0; i < flex.length; i++) {
		const b = flex[i];
		if (b.spanY! > 1) {
			merged.push({
				kind: "anchor",
				bin: b,
				gridX: b.gridX,
				anchorLeft: (b.gridX - 1) * colW,
				anchorWidth: b.spanX! * colW,
				isSpanAbove: false,
			});
		} else {
			merged.push({ kind: "flex", bin: b, gridX: b.gridX });
		}
	}
	if (spanAbove) {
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
	}
	for (let i = 0; i < spacers.length; i++) {
		merged.push(spacers[i]);
	}
	merged.sort(_sortByGridX);
	return merged;
}

/**
 * Sweeps the sorted row entries in a single pass, spreading each contiguous flex
 * slice between spacers/anchors and writing this row's own anchors immediately.
 */
function _applyAllScopeMerged(ctx: Context, merged: readonly MergedRowEntry[]): void {
	const fullWidth = ctx.maxCols * ctx.colW;
	let segStart = 0;
	let segStartX = 0;

	for (let i = 0; i < merged.length; i++) {
		const m = merged[i];
		if (m.kind === "flex") continue;

		if (i > segStart) {
			const endX = m.kind === "spacer" ? m.spacerLeft : m.anchorLeft;
			_spreadRowSlice(ctx, merged, segStart, i, segStartX, endX);
		}
		if (m.kind === "spacer") {
			segStartX = m.spacerLeft + m.spacerWidth;
		} else {
			segStartX = m.anchorLeft + m.anchorWidth;
			if (!m.isSpanAbove) {
				ctx.positions[_idx(ctx, m.bin.gridX, m.bin.gridY)] = {
					left: m.anchorLeft,
					width: m.anchorWidth,
					top: (m.bin.gridY - 1) * ctx.rowH,
					height: m.bin.spanY! * ctx.rowH,
				};
			}
		}
		segStart = i + 1;
	}

	if (merged.length > segStart) {
		_spreadRowSlice(ctx, merged, segStart, merged.length, segStartX, fullWidth);
	}
}

/** Spreads flex entries `merged[start..end)` over `[startX, endX)` proportionally to `spanX`. */
function _spreadRowSlice(
	ctx: Context,
	merged: readonly MergedRowEntry[],
	start: number,
	end: number,
	startX: number,
	endX: number,
): void {
	const segAvail = Math.max(0, endX - startX);
	if (segAvail <= TRACK_SNAP_EPSILON) return;

	let segFlexSpans = 0;
	for (let j = start; j < end; j++) {
		segFlexSpans += (merged[j] as MergedFlex).bin.spanX!;
	}

	const rowH = ctx.rowH;
	let cx = startX;
	for (let j = start; j < end; j++) {
		const bin = (merged[j] as MergedFlex).bin;
		const w = segFlexSpans > 0 ? (bin.spanX! / segFlexSpans) * segAvail : 0;
		ctx.positions[_idx(ctx, bin.gridX, bin.gridY)] = {
			left: cx,
			width: w,
			top: (bin.gridY - 1) * rowH,
			height: bin.spanY! * rowH,
		};
		cx += w;
	}
}

// ----------------------------------------------------------
//  Unabsorbed row-fill gap detection
// ----------------------------------------------------------

/**
 * Sweeps `[left, right]` intervals of the row's positioned cells against
 * columns `1..maxCols`, flagging any uncovered `"Row"` gap with `FLAG_UNABSORBED_ROW`.
 */
function _markUnabsorbedRowGaps(ctx: Context, row: number, positionedItems: EngineItem[]): void {
	const intervals: Array<{ left: number; right: number }> = [];
	let isSorted = true;
	let prevLeft = -Infinity;
	for (let i = 0; i < positionedItems.length; i++) {
		const pos = ctx.positions[_idx(ctx, positionedItems[i].gridX, positionedItems[i].gridY)];
		if (pos) {
			if (pos.left < prevLeft) isSorted = false;
			prevLeft = pos.left;
			intervals.push({ left: pos.left, right: pos.left + pos.width });
		}
	}
	if (!isSorted) {
		intervals.sort((a, b) => a.left - b.left);
	}

	const flags = ctx.flags;
	const rowBase = (row - 1) * ctx.maxCols - 1;
	const skipMask = FLAG_OCCUPIED | FLAG_COL_FILL | FLAG_COL_COVERED;
	let ivIdx = 0;

	for (let c = 1; c <= ctx.maxCols; c++) {
		const idx = rowBase + c;
		if ((flags[idx] & skipMask) !== 0) continue;

		const gapL = (c - 1) * ctx.colW;
		const gapR = c * ctx.colW;
		// Advance past intervals that end at or before this column's left edge.
		while (ivIdx < intervals.length && intervals[ivIdx].right <= gapL + TRACK_SNAP_EPSILON) {
			ivIdx++;
		}
		const covered =
			ivIdx < intervals.length && intervals[ivIdx].left < gapR - TRACK_SNAP_EPSILON;
		if (!covered) {
			flags[idx] |= FLAG_UNABSORBED_ROW;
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
	if (item.fillDirection === "None") return false;
	const flags = ctx.flags;
	const unabsorbedMask = FLAG_UNABSORBED_COL | FLAG_UNABSORBED_ROW;
	const sx = item.spanX!;
	const sy = item.spanY!;
	if (sx === 1 && sy === 1) {
		return (flags[_idx(ctx, item.gridX, item.gridY)] & unabsorbedMask) === 0;
	}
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
	result.length = items.length;
	const rejected = ctx.rejected;
	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (rejected !== null && rejected.has(i)) {
			result[i] = { item, layout: null, redistributed: false };
			continue;
		}
		if (item.present !== false) {
			result[i] = {
				item,
				layout: ctx.positions[_idx(ctx, item.gridX, item.gridY)] ?? null,
				redistributed: false,
			};
		} else {
			result[i] = {
				item,
				layout: null,
				redistributed: _isRedistributed(ctx, item),
			};
		}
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
 * @namespace ui5.misc.util.spatial.dynamicgrid
 * @since 0.1.0
 */
export function calculateLayout(
	items: EngineItem[] | null | undefined,
	maxCols: number,
	maxRows: number,
): EngineRect[] {
	if (!items) return [];
	if (!Number.isInteger(maxCols) || maxCols < 1 || !Number.isInteger(maxRows) || maxRows < 1) {
		Log.warning(
			`GridEngine: invalid grid dimensions ${maxCols}x${maxRows} (maxCols and maxRows must be positive integers); skipping layout`,
			"",
			COMPONENT,
		);
		return items.map((it) => ({ item: it, layout: null, redistributed: false }));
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
