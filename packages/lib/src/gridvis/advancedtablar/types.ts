import type AdvancedTablarItem from "./AdvancedTablarItem";

/**
 * Result of a drag-and-drop operation on the AdvancedTablar.
 */
export interface AdvancedTablarDragResult {
	/** Whether the drop was successful */
	success: boolean;
	/** Human-readable reason */
	reason: string;
}

/**
 * A planned displacement: an `AdvancedTablarItem` plus the grid position it will
 * move to. Used as the element type of the `displacedPlacements` payload
 * on the `dropRequested` and `drop` events; consumers can cast the
 * `object[]` parameter to `DisplacementPlacement[]` for type-safe access.
 */
export interface DisplacementPlacement {
	/** The displaced item. */
	item: AdvancedTablarItem;
	/** 1-based destination column. */
	column: number;
	/** 1-based destination row. */
	row: number;
}
