/** @file Internal CompartmentGrid coordinate helper. @internal */
import type StartCorner from "./StartCorner";

/**
 * Logical grid coordinates in 1-based row/column space.
 *
 * @internal
 */
export interface LogPosCoords {
	row: number;
	col: number;
}

/**
 * Parse a 2-digit LogPos integer into row/column coordinates.
 *
 * LogPos encoding: tens digit is the row, ones digit is the column,
 * both in 1..9. Values outside 11..99 are rejected; the envelope also
 * guarantees that `row` is in 1..9, so only the column-zero case
 * (logPos divisible by 10: 20, 30, ..., 90) needs an explicit check.
 *
 * @internal
 */
export function parseLogPos(logPos: number): LogPosCoords | null {
	if (!Number.isInteger(logPos) || logPos < 11 || logPos > 99) return null;
	const col = logPos % 10;
	if (col === 0) return null;
	return { row: Math.floor(logPos / 10), col };
}

/**
 * Apply a `StartCorner` rendering transform to logical coordinates.
 *
 * `TopLeft` is the identity. Other corners mirror one or both axes so
 * the visual placement matches the requested origin corner.
 *
 * @internal
 */
export function applyStartCorner(
	row: number,
	col: number,
	columns: number,
	rows: number,
	startCorner: StartCorner,
): LogPosCoords {
	let visualRow = row;
	let visualCol = col;
	if (startCorner === "TopRight" || startCorner === "BottomRight") {
		visualCol = columns - col + 1;
	}
	if (startCorner === "BottomLeft" || startCorner === "BottomRight") {
		visualRow = rows - row + 1;
	}
	return { row: visualRow, col: visualCol };
}

/**
 * Clamp a span pair against the grid bounds given an anchor cell.
 *
 * @internal
 */
export function clampSpan(
	col: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	columns: number,
	rows: number,
): { columnSpan: number; rowSpan: number } {
	return {
		columnSpan: Math.max(1, Math.min(columnSpan, columns - col + 1)),
		rowSpan: Math.max(1, Math.min(rowSpan, rows - row + 1)),
	};
}

/**
 * Shift a span's visual anchor back to its top-left after `applyStartCorner`
 * has mirrored the placement onto a right- or bottom-anchored corner.
 *
 * `applyStartCorner` mirrors the anchor cell onto the opposite edge but does
 * not know about span; for a `*Right` corner the visual column points at the
 * span's right edge, for a `Bottom*` corner the visual row points at the
 * span's bottom edge. CSS Grid placement (and arrow-key spatial navigation)
 * needs the top-left corner of the rendered rectangle, so this helper
 * subtracts `(span - 1)` on each mirrored axis.
 *
 * Both the renderer (placement) and `CompartmentGrid#_visualRect` (arrow-key
 * navigation) read these coordinates; keeping the arithmetic in one place
 * prevents the two from drifting out of sync.
 *
 * @internal
 */
export function applySpanAnchorShift(
	visualCol: number,
	visualRow: number,
	columnSpan: number,
	rowSpan: number,
	startCorner: StartCorner,
): { visualCol: number; visualRow: number } {
	let col = visualCol;
	let row = visualRow;
	if (startCorner === "TopRight" || startCorner === "BottomRight") {
		col = col - columnSpan + 1;
	}
	if (startCorner === "BottomLeft" || startCorner === "BottomRight") {
		row = row - rowSpan + 1;
	}
	return { visualCol: col, visualRow: row };
}

/**
 * Rectangle-vs-existing-items overlap check.
 *
 * Coordinates are 1-based logical grid coordinates (pre-`startCorner`).
 *
 * @internal
 */
export function checkCollision(
	col: number,
	row: number,
	columnSpan: number,
	rowSpan: number,
	existingRects: ReadonlyArray<{
		col: number;
		row: number;
		columnSpan: number;
		rowSpan: number;
	}>,
): { fits: boolean; overlapping: number[] } {
	const overlapping: number[] = [];
	for (let i = 0; i < existingRects.length; i++) {
		const r = existingRects[i];
		const noOverlap =
			r.col >= col + columnSpan ||
			col >= r.col + r.columnSpan ||
			r.row >= row + rowSpan ||
			row >= r.row + r.rowSpan;
		if (!noOverlap) overlapping.push(i);
	}
	return { fits: overlapping.length === 0, overlapping };
}
