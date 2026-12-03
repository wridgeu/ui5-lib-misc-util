import type CellGridItem from "./CellGridItem";

/**
 * A planned displacement: a `CellGridItem` plus the grid position it will
 * move to. Element type of the `displacedPlacements` payload on the
 * `dropRequested` and `drop` events.
 *
 * Type-only module: referenced from the control metadata so the interface
 * generator types the event parameter. Never loaded at runtime. For
 * TypeScript, `import type` is fine.
 *
 * @namespace ui5.misc.util.gridvis.cellgrid
 * @since 0.1.0
 */
interface DisplacementPlacement {
	/** The displaced item. */
	item: CellGridItem;
	/** Domain key of the displaced item (`item.getKey()`). Survives model refreshes. */
	itemKey: string;
	/** 1-based destination column. */
	column: number;
	/** 1-based destination row. */
	row: number;
	/**
	 * The frame `column` / `row` are stated in: the container item that
	 * hosts the destination, or `null` for the root grid. Same frame the
	 * item was already in for a within-frame swap; the frame the dragged
	 * item vacated when a cross-frame drop resolved as an exchange.
	 */
	parent: CellGridItem | null;
	/**
	 * Domain key of the destination frame: `parent.getKey()` for an inner
	 * frame, or the owning `CellGrid`'s `key` for the root frame. Survives
	 * model refreshes.
	 */
	parentKey: string;
}

export default DisplacementPlacement;
