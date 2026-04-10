/**
 * Minimal typed interface for UI5 pseudo events (ontap, onsapenter, etc.)
 * dispatched by the UI5 framework to control event handlers.
 */
export interface UI5PseudoEvent {
	readonly target: EventTarget | null;
	readonly originalEvent?: MouseEvent | TouchEvent | PointerEvent | KeyboardEvent;
	readonly clientX?: number;
	readonly clientY?: number;
	preventDefault(): void;
}

/** The corner where segment 0 is placed. */
export type StartCorner = "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

/** How segments are placed after the first: "spiral" (clockwise perimeter walk) or "row" (row-by-row). */
export type FillOrder = "spiral" | "row";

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
 *   - "spiral": clockwise perimeter walk, spiraling inward
 *   - "row": row-by-row from the start corner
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
		fillOrder === "spiral"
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
 * For "topLeft": right along top, down along right, left along bottom,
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
		case "topLeft":
			return positions;
		case "topRight":
			// Mirror horizontally: col -> (columns - 1 - col)
			return positions.map(([col, row]) => [columns - 1 - col, row]);
		case "bottomLeft":
			// Mirror vertically: row -> (rows - 1 - row)
			return positions.map(([col, row]) => [col, rows - 1 - row]);
		case "bottomRight":
			// Mirror both axes
			return positions.map(([col, row]) => [columns - 1 - col, rows - 1 - row]);
	}
}

/**
 * Generate positions in row-by-row order from the start corner.
 *
 * - "topLeft": left-to-right, top-to-bottom (normal reading order)
 * - "topRight": right-to-left, top-to-bottom
 * - "bottomLeft": left-to-right, bottom-to-top
 * - "bottomRight": right-to-left, bottom-to-top
 */
function generateRowOrder(
	columns: number,
	rows: number,
	startCorner: StartCorner,
): Array<[number, number]> {
	const result: Array<[number, number]> = [];

	const rowStart = startCorner.startsWith("top") ? 0 : rows - 1;
	const rowEnd = startCorner.startsWith("top") ? rows : -1;
	const rowStep = startCorner.startsWith("top") ? 1 : -1;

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
