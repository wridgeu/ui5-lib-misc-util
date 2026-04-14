import type TablarItem from "./TablarItem";
import type Rotation from "./Rotation";

/**
 * Map pixel coordinates to a grid cell position, accounting for rotation
 * and the actual computed track sizes of the rendered CSS Grid.
 *
 * Cells in a Tablar can have arbitrary widths (`"1fr"`, `"5rem"`, `"auto"`,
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
 * @param x - Horizontal pixel offset from grid container left edge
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
	// Degenerate grid (zero-track dimension) would divide-by-zero below and
	// propagate NaN/Infinity into pointer and drop logic. Fall back to the
	// (1, 1) cell so callers get a stable, in-range result.
	if (columnTracks.length === 0 || rowTracks.length === 0) {
		return { column: 1, row: 1 };
	}

	const physicalCol = findTrackIndex(columnTracks, columnGap, x);
	const physicalRow = findTrackIndex(rowTracks, rowGap, y);

	return mapPhysicalToLogical(physicalCol, physicalRow, columns, rows, rotation);
}

/**
 * Find which 1-based track contains a given pixel position along one axis.
 * Walks the track sizes plus inter-track gaps. Track intervals are half-open
 * (`[start, end)`); a position that lands in the inter-track gap is assigned
 * to the next track. Clamps to the first or last track when the position is
 * outside the range, matching the previous
 * `Math.max(1, Math.min(..., physicalCols))` behavior.
 */
function findTrackIndex(tracks: number[], gap: number, pos: number): number {
	if (pos <= 0) return 1;
	let cursor = 0;
	for (let i = 0; i < tracks.length; i++) {
		const trackEnd = cursor + tracks[i];
		if (pos < trackEnd) return i + 1;
		cursor = trackEnd + gap;
	}
	return tracks.length;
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
): { column: number; row: number } {
	switch (rotation) {
		case 90:
			return { column: physicalRow, row: maxRows - physicalCol + 1 };
		case 180:
			return {
				column: maxColumns - physicalCol + 1,
				row: maxRows - physicalRow + 1,
			};
		case 270:
			return { column: maxColumns - physicalRow + 1, row: physicalCol };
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
 * Check if a cell of given dimensions fits at a position without overlapping existing items.
 * Also checks grid boundary constraints.
 *
 * @param column - 1-based target column
 * @param row - 1-based target row
 * @param columnSpan - Number of columns the item spans
 * @param rowSpan - Number of rows the item spans
 * @param maxColumns - Total columns in the grid
 * @param maxRows - Total rows in the grid
 * @param existingItems - Currently placed items to check against
 * @param excludeId - Optional id to exclude from collision checks (the item being moved)
 * @returns Whether it fits, and which existing items occupy the target area
 */
export function checkCollision(
	column: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	maxColumns: number,
	maxRows: number,
	existingItems: TablarItem[],
	excludeId?: string,
): { fits: boolean; occupyingItems: TablarItem[] } {
	// Boundary check
	if (
		column < 1 ||
		row < 1 ||
		column + columnSpan - 1 > maxColumns ||
		row + rowSpan - 1 > maxRows
	) {
		return { fits: false, occupyingItems: [] };
	}

	// Find overlapping items
	const occupyingItems: TablarItem[] = [];
	for (const item of existingItems) {
		if (excludeId && item.getId() === excludeId) continue;

		const spans = item.getEffectiveSpans();
		// Check if rectangles overlap
		const noOverlap =
			item.getColumn() >= column + columnSpan ||
			column >= item.getColumn() + spans.columnSpan ||
			item.getRow() >= row + rowSpan ||
			row >= item.getRow() + spans.rowSpan;

		if (!noOverlap) {
			occupyingItems.push(item);
		}
	}

	return { fits: occupyingItems.length === 0, occupyingItems };
}

/**
 * A rectangular region on the grid. Used as an additional synthetic blocker
 * in `findNearestFreePosition` (e.g. swap's "dragged item at its new target"
 * position, which isn't represented in the actual item list yet).
 */
export interface GridRect {
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
}

/**
 * Options for `findNearestFreePosition`.
 *
 * @internal — library-internal API; consumers should not call this directly.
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
	existingItems: TablarItem[];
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
 * @internal — library-internal helper. Exported so the Tablar control and its
 *   QUnit tests can share the implementation. Not part of the public API of
 *   the `gridvis/tablar` module; signature and behavior may change without
 *   a semver major bump.
 *
 * @param options - All inputs as a single options object.
 * @returns The nearest free position, or null if none exists.
 */
export function findNearestFreePosition(
	options: FindNearestFreePositionOptions,
): { column: number; row: number } | null {
	const {
		columnSpan,
		rowSpan,
		sourceCol,
		sourceRow,
		maxColumns,
		maxRows,
		existingItems,
		excludeIds,
		extraBlockers = [],
		axisHint,
	} = options;
	if (columnSpan < 1 || rowSpan < 1) return null;
	const maxCol = maxColumns - columnSpan + 1;
	const maxRow = maxRows - rowSpan + 1;
	if (maxCol < 1 || maxRow < 1) return null;

	// Two-tier scoring under an axis hint:
	//   tier 0 — along the dominant drag axis, toward the vacated source
	//   tier 1 — anything else, sorted purely by Manhattan distance
	//
	// No "same-axis, same-direction" middle tier: a far same-axis slot in the
	// drag direction (past where the dragged item went) should not beat a close
	// off-axis slot. Users want the displaced item to fill the vacancy when
	// possible; if it can't, the nearest free cell wins regardless of axis.
	//
	// Exactly-diagonal drags (|dx| === |dy|) have no dominant axis, so the hint
	// is suppressed and the algorithm falls back to pure Manhattan. This avoids
	// an arbitrary tie-break and makes the rule principled: "claim an axis only
	// when the drag clearly has one."
	const hasHint = !!axisHint && (axisHint.deltaCol !== 0 || axisHint.deltaRow !== 0);
	const absDy = hasHint ? Math.abs(axisHint!.deltaRow) : 0;
	const absDx = hasHint ? Math.abs(axisHint!.deltaCol) : 0;
	const axisDominant = hasHint && absDy !== absDx;
	const verticalDrag = axisDominant && absDy > absDx;

	const candidates: Array<{ column: number; row: number; tier: number; dist: number }> = [];
	for (let r = 1; r <= maxRow; r++) {
		for (let c = 1; c <= maxCol; c++) {
			const dc = c - sourceCol;
			const dr = r - sourceRow;
			const dist = Math.abs(dc) + Math.abs(dr);
			let tier = axisDominant ? 1 : 0;
			if (axisDominant) {
				if (verticalDrag) {
					const sameCol = dc === 0;
					const towardSource =
						dr === 0 ||
						(axisHint!.deltaRow !== 0 &&
							Math.sign(dr) !== Math.sign(axisHint!.deltaRow));
					if (sameCol && towardSource) tier = 0;
				} else {
					const sameRow = dr === 0;
					const towardSource =
						dc === 0 ||
						(axisHint!.deltaCol !== 0 &&
							Math.sign(dc) !== Math.sign(axisHint!.deltaCol));
					if (sameRow && towardSource) tier = 0;
				}
			}
			candidates.push({ column: c, row: r, tier, dist });
		}
	}
	candidates.sort((a, b) => a.tier - b.tier || a.dist - b.dist);

	const excludeSet = new Set(excludeIds);
	for (const pos of candidates) {
		let fits = true;
		for (const item of existingItems) {
			if (excludeSet.has(item.getId())) continue;
			const spans = item.getEffectiveSpans();
			const noOverlap =
				item.getColumn() >= pos.column + columnSpan ||
				pos.column >= item.getColumn() + spans.columnSpan ||
				item.getRow() >= pos.row + rowSpan ||
				pos.row >= item.getRow() + spans.rowSpan;
			if (!noOverlap) {
				fits = false;
				break;
			}
		}
		if (fits) {
			for (const rect of extraBlockers) {
				const noOverlap =
					rect.column >= pos.column + columnSpan ||
					pos.column >= rect.column + rect.columnSpan ||
					rect.row >= pos.row + rowSpan ||
					pos.row >= rect.row + rect.rowSpan;
				if (!noOverlap) {
					fits = false;
					break;
				}
			}
		}
		if (fits) return { column: pos.column, row: pos.row };
	}
	return null;
}

/**
 * Find the item occupying a physical grid cell, accounting for spans and rotation.
 */
export function findItemAtPhysicalCell(
	physicalCol: number,
	physicalRow: number,
	items: TablarItem[],
	maxColumns: number,
	maxRows: number,
	rotation: Rotation,
): TablarItem | undefined {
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
 * Calculate the drag offset -- where within a multi-span cell the user grabbed.
 * Used to position the dropped cell relative to where it was picked up.
 *
 * @param draggedColumn - 1-based column of the dragged item's origin
 * @param draggedRow - 1-based row of the dragged item's origin
 * @param grabColumn - 1-based column where the user clicked to start dragging
 * @param grabRow - 1-based row where the user clicked to start dragging
 * @returns The column and row offset to apply when dropping
 */
export function calculateDragOffset(
	draggedColumn: number,
	draggedRow: number,
	grabColumn: number,
	grabRow: number,
): { offsetColumn: number; offsetRow: number } {
	return {
		offsetColumn: draggedColumn - grabColumn,
		offsetRow: draggedRow - grabRow,
	};
}
