import Lib from "sap/ui/core/Lib";

/**
 * Screen-reader hint descriptor emitted for locked/pinned grid items.
 *
 * @namespace ui5.misc.util.spatial
 * @since 0.1.0
 */
export interface A11yHint {
	/** DOM ID for the descriptive text, suitable for the item's `aria-describedby`. */
	id: string;
	/** Localized explanation of the restriction. */
	text: string;
}

interface HintItem {
	getId(): string;
	getMovable(): boolean;
	getDisplaceable(): boolean;
}

/**
 * Screen-reader hints for the opt-outs: locked (cannot be moved) and pinned
 * (cannot be displaced). `keyPrefix` selects the control's message keys
 * (`{prefix}_A11Y_IMMOVABLE`, `{prefix}_A11Y_NONDISPLACEABLE`).
 *
 * @param item - The cell whose movement restrictions should be announced.
 * @param keyPrefix - Use `CELLGRID` or `BASICCELLGRID` for the corresponding control.
 * @returns One hint per restriction. Render each hint's text under its ID and
 * reference those IDs from the cell. Unrestricted items return an empty array.
 *
 * @namespace ui5.misc.util.spatial
 * @since 0.1.0
 */
export function getA11yHints(item: HintItem, keyPrefix: string): A11yHint[] {
	const bundle = Lib.getResourceBundleFor("ui5.misc.util");
	const hints: A11yHint[] = [];
	const locked = !item.getMovable() && bundle?.getText(`${keyPrefix}_A11Y_IMMOVABLE`);
	if (locked) hints.push({ id: `${item.getId()}-a11yImmovable`, text: locked });
	const pinned = !item.getDisplaceable() && bundle?.getText(`${keyPrefix}_A11Y_NONDISPLACEABLE`);
	if (pinned) hints.push({ id: `${item.getId()}-a11yNonDisplaceable`, text: pinned });
	return hints;
}
