/** @file Internal BasicCellGrid geometry helper. @internal */
import type BasicCellGridItem from "./BasicCellGridItem";

import { findTrackIndex } from "../GridGeometry";
export { calculateDragOffset, checkCollision } from "../GridGeometry";

/**
 * Map pixel coordinates to a 1-based grid cell position.
 *
 * The caller is expected to pass already-parsed pixel track sizes (read from
 * `getComputedStyle().gridTemplateColumns` / `gridTemplateRows`, split on
 * spaces, and `Number.parseFloat`d). The browser resolves flexible tracks
 * (`1fr`, `%`) to `px` strings, so a single parse pass at read time
 * eliminates per-frame regex parsing on the drag hot path.
 *
 * @param colTracks - Pixel widths of each column, e.g. `[100, 200]`
 * @param rowTracks - Pixel heights of each row
 * @param colGap - Gap between columns in pixels
 * @param rowGap - Gap between rows in pixels
 * @param x - Horizontal pixel offset from grid container left edge
 * @param y - Vertical pixel offset from grid container top edge
 * @returns The 1-based `{ column, row }`
 */
export function calculatePosition(
	colTracks: number[],
	rowTracks: number[],
	colGap: number,
	rowGap: number,
	x: number,
	y: number,
): { column: number; row: number } {
	if (colTracks.length === 0 || rowTracks.length === 0) {
		return { column: 1, row: 1 };
	}

	const column = findTrackIndex(colTracks, colGap, x);
	const row = findTrackIndex(rowTracks, rowGap, y);

	return { column, row };
}

/**
 * Find the item whose span covers the given physical cell.
 * With no rotation, physical and logical cells are identical.
 *
 * @param col - 1-based physical column
 * @param row - 1-based physical row
 * @param items - Items to search
 * @returns The item occupying `(col, row)`, or `undefined` if none
 */
export function findItemAtPhysicalCell(
	col: number,
	row: number,
	items: BasicCellGridItem[],
): BasicCellGridItem | undefined {
	for (const item of items) {
		const itemCol = item.getColumn();
		const itemRow = item.getRow();
		const itemColSpan = item.getColumnSpan();
		const itemRowSpan = item.getRowSpan();

		if (
			col >= itemCol &&
			col < itemCol + itemColSpan &&
			row >= itemRow &&
			row < itemRow + itemRowSpan
		) {
			return item;
		}
	}
	return undefined;
}
