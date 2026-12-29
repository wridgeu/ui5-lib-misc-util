/** @file Geometry common to BasicCellGrid and CellGrid. @internal */

interface CellPosition {
	column: number;
	row: number;
}

interface CellSpans {
	columnSpan: number;
	rowSpan: number;
}

export type GridRect = CellPosition & CellSpans;

/** CSS line 0 auto-places a cell and negative lines count from the far edge. Clamp only the rendered rectangle. */
export function clampGridRect(rect: GridRect, columns: number, rows: number): GridRect {
	const column = Math.max(1, Math.min(rect.column, columns));
	const row = Math.max(1, Math.min(rect.row, rows));
	return {
		column,
		row,
		columnSpan: Math.max(1, Math.min(rect.columnSpan, columns - column + 1)),
		rowSpan: Math.max(1, Math.min(rect.rowSpan, rows - row + 1)),
	};
}

/** Walk from the leading edge of a cell, scanning its full cross-axis band at each step. */
export function navigationPlan(
	anchor: GridRect,
	dims: { cols: number; rows: number },
	deltaCol: number,
	deltaRow: number,
): { primary: number; limit: number; step: number; scanStart: number; scanEnd: number } {
	if (deltaRow !== 0) {
		return {
			primary: deltaRow > 0 ? anchor.row + anchor.rowSpan : anchor.row - 1,
			limit: deltaRow > 0 ? dims.rows : 1,
			step: deltaRow,
			scanStart: anchor.column,
			scanEnd: anchor.column + anchor.columnSpan - 1,
		};
	}
	return {
		primary: deltaCol > 0 ? anchor.column + anchor.columnSpan : anchor.column - 1,
		limit: deltaCol > 0 ? dims.cols : 1,
		step: deltaCol,
		scanStart: anchor.row,
		scanEnd: anchor.row + anchor.rowSpan - 1,
	};
}

interface SpannedItem {
	getColumnSpan(): number;
	getRowSpan(): number;
}

interface PositionedItem extends SpannedItem {
	getId(): string;
	getColumn(): number;
	getRow(): number;
	/** CellGrid supports rotation. BasicCellGrid supplies unrotated spans only. */
	getEffectiveSpans?(): CellSpans;
}

/** Applies either the committed rotation or a tentative keyboard rotation. */
export function spansForRotation(item: SpannedItem, rotation: number): CellSpans {
	return rotation === 90 || rotation === 270
		? { columnSpan: item.getRowSpan(), rowSpan: item.getColumnSpan() }
		: { columnSpan: item.getColumnSpan(), rowSpan: item.getRowSpan() };
}

/**
 * Find which 1-based track contains a given pixel position along one axis.
 * Walks the track sizes plus inter-track gaps. Track intervals are half-open
 * (`[start, end)`); a position that lands in the inter-track gap is assigned
 * to the next track. Clamps to the first or last track when the position is
 * outside the range.
 */
export function findTrackIndex(tracks: number[], gap: number, pos: number): number {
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

/** A placement covers whole cells inside the explicit, one-based grid. */
export function isValidPlacementRect(
	column: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	maxColumns: number,
	maxRows: number,
): boolean {
	return (
		Number.isSafeInteger(column) &&
		Number.isSafeInteger(row) &&
		Number.isSafeInteger(columnSpan) &&
		Number.isSafeInteger(rowSpan) &&
		Number.isSafeInteger(maxColumns) &&
		Number.isSafeInteger(maxRows) &&
		columnSpan >= 1 &&
		rowSpan >= 1 &&
		column >= 1 &&
		row >= 1 &&
		column <= maxColumns - columnSpan + 1 &&
		row <= maxRows - rowSpan + 1
	);
}

export function overlapsRect(
	c: number,
	r: number,
	cs: number,
	rs: number,
	rect: GridRect,
): boolean {
	const noOverlap =
		rect.column >= c + cs ||
		c >= rect.column + rect.columnSpan ||
		rect.row >= r + rs ||
		r >= rect.row + rect.rowSpan;
	return !noOverlap;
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
export function checkCollision<T extends PositionedItem>(
	column: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	maxColumns: number,
	maxRows: number,
	existingItems: readonly T[],
	excludeId?: string,
): { fits: boolean; occupyingItems: T[] } {
	// Boundary check. Spans and coordinates must be finite and at least 1 --
	// NaN bypasses `<` / `>` comparisons and a zero or negative span lets
	// boundary arithmetic underflow, reporting `fits: true` for invalid rects.
	if (!isValidPlacementRect(column, row, columnSpan, rowSpan, maxColumns, maxRows)) {
		return { fits: false, occupyingItems: [] };
	}

	const rect = { column, row, columnSpan, rowSpan };
	const occupyingItems = existingItems.filter((item) => {
		if (excludeId && item.getId() === excludeId) return false;
		const spans = item.getEffectiveSpans?.() ?? spansForRotation(item, 0);
		return overlapsRect(item.getColumn(), item.getRow(), spans.columnSpan, spans.rowSpan, rect);
	});
	return { fits: occupyingItems.length === 0, occupyingItems };
}

/**
 * A strict single swap must cover the dragged item's source cell. Prefer that
 * exact anchor, then the nearest fitting one, breaking ties in row-major order.
 */
export function findStrictSwapPosition(options: {
	source: CellPosition;
	target: GridRect;
	displaced: CellSpans;
	columns: number;
	rows: number;
	others: readonly PositionedItem[];
}): CellPosition | null {
	const { source, target, displaced, columns, rows, others } = options;
	const { columnSpan, rowSpan } = displaced;
	const minCol = Math.max(1, source.column - columnSpan + 1);
	const maxCol = Math.min(source.column, columns - columnSpan + 1);
	const minRow = Math.max(1, source.row - rowSpan + 1);
	const maxRow = Math.min(source.row, rows - rowSpan + 1);
	let best: CellPosition | null = null;
	let bestDistance = Infinity;
	for (let row = minRow; row <= maxRow; row++) {
		for (let column = minCol; column <= maxCol; column++) {
			const distance = source.column - column + (source.row - row);
			if (distance >= bestDistance || overlapsRect(column, row, columnSpan, rowSpan, target))
				continue;
			if (checkCollision(column, row, columnSpan, rowSpan, columns, rows, others).fits) {
				best = { column, row };
				bestDistance = distance;
			}
		}
	}
	return best;
}
