/**
 * Result of a drag-and-drop operation on the BasicCellGrid.
 *
 * Type-only module: referenced from the control metadata so the interface
 * generator types the event parameter. Never loaded at runtime. For
 * TypeScript, `import type` is fine.
 *
 * @namespace ui5.misc.util.gridvis.basiccellgrid
 * @since 0.1.0
 */
interface BasicCellGridDragResult {
	/** Whether the drop was successful */
	success: boolean;
	/** Human-readable reason */
	reason: string;
}

export default BasicCellGridDragResult;
