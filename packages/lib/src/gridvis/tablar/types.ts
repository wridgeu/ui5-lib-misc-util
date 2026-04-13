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
