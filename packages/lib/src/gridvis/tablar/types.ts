/**
 * Rotation values for the Tablar grid (degrees).
 */
export enum Rotation {
	/** No rotation (0 degrees) */
	None = 0,
	/** Quarter turn clockwise (90 degrees) */
	Quarter = 90,
	/** Half turn (180 degrees) */
	Half = 180,
	/** Three-quarter turn clockwise (270 degrees) */
	ThreeQuarter = 270,
}

/**
 * Result of a drag-and-drop operation on the Tablar.
 */
export interface TablarDragResult {
	/** Whether the drop was successful */
	success: boolean;
	/** Human-readable reason */
	reason: string;
}

/**
 * Simplified item representation for grid calculations (no UI5 dependency).
 */
export interface GridItem {
	key: string;
	column: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
}
