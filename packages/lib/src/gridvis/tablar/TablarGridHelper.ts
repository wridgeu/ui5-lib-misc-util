import type TablarItem from "./TablarItem";
import type Rotation from "./Rotation";

/**
 * Map pixel coordinates to a grid cell position, accounting for rotation.
 *
 * Divides the container rectangle into a grid of (columns x rows) cells and
 * determines which cell the given (x, y) pixel offset falls into.
 * For 90/270 degree rotations, rows and columns are swapped.
 *
 * @param rotation - Rotation in degrees (0, 90, 180, 270)
 * @param containerWidth - Container width in pixels
 * @param containerHeight - Container height in pixels
 * @param x - Horizontal pixel offset from container left
 * @param y - Vertical pixel offset from container top
 * @param rows - Number of logical rows
 * @param columns - Number of logical columns
 * @returns The 1-based logical column and row
 */
export function calculatePosition(
	rotation: Rotation,
	containerWidth: number,
	containerHeight: number,
	x: number,
	y: number,
	rows: number,
	columns: number,
): { column: number; row: number } {
	// For 90/270, the physical grid has swapped axes
	const isRotated = rotation === 90 || rotation === 270;
	const physicalCols = isRotated ? rows : columns;
	const physicalRows = isRotated ? columns : rows;

	// A 0-track dimension would divide-by-zero below and propagate NaN/Infinity
	// into pointer and drop logic. Fall back to the (1, 1) cell so callers get
	// a stable, in-range result for a degenerate grid.
	if (physicalCols === 0 || physicalRows === 0) {
		return { column: 1, row: 1 };
	}

	const cellWidth = containerWidth / physicalCols;
	const cellHeight = containerHeight / physicalRows;

	let physicalCol = Math.floor(x / cellWidth) + 1;
	let physicalRow = Math.floor(y / cellHeight) + 1;

	// Clamp to grid bounds
	physicalCol = Math.max(1, Math.min(physicalCol, physicalCols));
	physicalRow = Math.max(1, Math.min(physicalRow, physicalRows));

	// Map physical position back to logical position based on rotation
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
 * Search for the nearest position (by Manhattan distance from a source) where
 * an item of the given span fits without colliding with any existing item,
 * any additional synthetic blocker, or exceeding the grid bounds.
 *
 * @param columnSpan - Width of the item to place
 * @param rowSpan - Height of the item to place
 * @param sourceCol - 1-based column to measure distance from (item's current or origin column)
 * @param sourceRow - 1-based row to measure distance from
 * @param maxColumns - Total columns in the grid
 * @param maxRows - Total rows in the grid
 * @param existingItems - Currently placed items to check against
 * @param excludeIds - Ids to ignore (e.g. the moving item itself, or an item being swapped aside)
 * @param extraBlockers - Additional rects that must not be overlapped (e.g. a dragged item projected onto its new target)
 * @returns The nearest free position, or null if none exists
 */
export function findNearestFreePosition(
	columnSpan: number,
	rowSpan: number,
	sourceCol: number,
	sourceRow: number,
	maxColumns: number,
	maxRows: number,
	existingItems: TablarItem[],
	excludeIds: string[],
	extraBlockers: GridRect[] = [],
): { column: number; row: number } | null {
	const maxCol = maxColumns - columnSpan + 1;
	const maxRow = maxRows - rowSpan + 1;
	if (maxCol < 1 || maxRow < 1) return null;

	const candidates: Array<{ column: number; row: number; dist: number }> = [];
	for (let r = 1; r <= maxRow; r++) {
		for (let c = 1; c <= maxCol; c++) {
			candidates.push({
				column: c,
				row: r,
				dist: Math.abs(c - sourceCol) + Math.abs(r - sourceRow),
			});
		}
	}
	candidates.sort((a, b) => a.dist - b.dist);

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
