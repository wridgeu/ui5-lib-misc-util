import type StartCorner from "./StartCorner";
import type FillOrder from "./FillOrder";
export type { StartCorner, FillOrder };

/**
 * Generate the mapping from DOM position to segment index for an NxM grid.
 *
 * DOM positions are in row-major order (left-to-right, top-to-bottom):
 *   position 0 = top-left, position 1 = next in row, etc.
 *
 * @param columns Number of columns
 * @param rows Number of rows
 * @param startCorner Which corner segment 0 occupies
 * @param fillOrder How subsequent segments are placed:
 *   - "Spiral": clockwise perimeter walk, spiraling inward
 *   - "Row": row-by-row from the start corner
 * @returns Array where index = DOM position, value = segment index.
 *          Length = columns * rows.
 */
export function getSegmentDomOrder(
	columns: number,
	rows: number,
	startCorner: StartCorner,
	fillOrder: FillOrder,
): number[] {
	const total = columns * rows;
	// Build the ordered list of grid positions as [col, row] pairs
	// based on fillOrder, starting from startCorner
	const positions: Array<[number, number]> =
		fillOrder === "Spiral"
			? generateSpiralOrder(columns, rows, startCorner)
			: generateRowOrder(columns, rows, startCorner);

	// Map: domOrder[domPosition] = segmentIndex
	// domPosition is row-major: row * columns + col
	const domOrder = Array.from<number>({ length: total }).fill(-1);
	for (let segIndex = 0; segIndex < positions.length && segIndex < total; segIndex++) {
		const [col, row] = positions[segIndex];
		const domPos = row * columns + col;
		domOrder[domPos] = segIndex;
	}

	return domOrder;
}

/**
 * Generate positions in spiral (clockwise perimeter walk) order.
 *
 * Starting from the given corner, walk along the perimeter clockwise,
 * then spiral inward.
 *
 * For "TopLeft": right along top, down along right, left along bottom,
 * up along left, then repeat inward.
 */
function generateSpiralOrder(
	columns: number,
	rows: number,
	startCorner: StartCorner,
): Array<[number, number]> {
	// Generate canonical spiral starting from top-left
	const canonical = canonicalSpiral(columns, rows);

	// Transform coordinates based on startCorner
	return transformPositions(canonical, columns, rows, startCorner);
}

/**
 * Generate a canonical clockwise spiral from top-left corner.
 */
function canonicalSpiral(columns: number, rows: number): Array<[number, number]> {
	const result: Array<[number, number]> = [];
	let top = 0;
	let bottom = rows - 1;
	let left = 0;
	let right = columns - 1;

	while (top <= bottom && left <= right) {
		// Right along the top edge
		for (let col = left; col <= right; col++) {
			result.push([col, top]);
		}
		top++;

		// Down along the right edge
		for (let row = top; row <= bottom; row++) {
			result.push([right, row]);
		}
		right--;

		// Left along the bottom edge
		if (top <= bottom) {
			for (let col = right; col >= left; col--) {
				result.push([col, bottom]);
			}
			bottom--;
		}

		// Up along the left edge
		if (left <= right) {
			for (let row = bottom; row >= top; row--) {
				result.push([left, row]);
			}
			left++;
		}
	}

	return result;
}

/**
 * Transform canonical top-left positions to the target startCorner.
 *
 * The canonical spiral always starts from top-left going right.
 * We mirror/flip coordinates to make it start from the desired corner
 * while maintaining clockwise direction.
 */
function transformPositions(
	positions: Array<[number, number]>,
	columns: number,
	rows: number,
	startCorner: StartCorner,
): Array<[number, number]> {
	switch (startCorner) {
		case "TopLeft":
			return positions;
		case "TopRight":
			// Mirror horizontally: col -> (columns - 1 - col)
			return positions.map(([col, row]) => [columns - 1 - col, row]);
		case "BottomLeft":
			// Mirror vertically: row -> (rows - 1 - row)
			return positions.map(([col, row]) => [col, rows - 1 - row]);
		case "BottomRight":
			// Mirror both axes
			return positions.map(([col, row]) => [columns - 1 - col, rows - 1 - row]);
	}
}

/**
 * Generate positions in row-by-row order from the start corner.
 *
 * - "TopLeft": left-to-right, top-to-bottom (normal reading order)
 * - "TopRight": right-to-left, top-to-bottom
 * - "BottomLeft": left-to-right, bottom-to-top
 * - "BottomRight": right-to-left, bottom-to-top
 */
function generateRowOrder(
	columns: number,
	rows: number,
	startCorner: StartCorner,
): Array<[number, number]> {
	const result: Array<[number, number]> = [];

	const rowStart = startCorner.startsWith("Top") ? 0 : rows - 1;
	const rowEnd = startCorner.startsWith("Top") ? rows : -1;
	const rowStep = startCorner.startsWith("Top") ? 1 : -1;

	const colStart = startCorner.endsWith("Left") ? 0 : columns - 1;
	const colEnd = startCorner.endsWith("Left") ? columns : -1;
	const colStep = startCorner.endsWith("Left") ? 1 : -1;

	for (let row = rowStart; row !== rowEnd; row += rowStep) {
		for (let col = colStart; col !== colEnd; col += colStep) {
			result.push([col, row]);
		}
	}

	return result;
}
