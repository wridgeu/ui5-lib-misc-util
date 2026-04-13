export { default as Rotation } from "./Rotation";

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
