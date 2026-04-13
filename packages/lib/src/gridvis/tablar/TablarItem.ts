import Element from "sap/ui/core/Element";
import type { GridItem } from "./types";

/**
 * A grid cell element for the Tablar control.
 * Does not render its own DOM -- the parent Tablar's renderer handles all rendering.
 *
 * @namespace ui5.misc.util.gridvis.tablar
 * @since 0.1.0
 */
export default class TablarItem extends Element {
	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			/** Unique key identifying this item */
			key: { type: "string", defaultValue: "" },
			/** 1-based column position in the grid */
			column: { type: "int", defaultValue: 1 },
			/** 1-based row position in the grid */
			row: { type: "int", defaultValue: 1 },
			/** Number of columns this item spans */
			columnSpan: { type: "int", defaultValue: 1 },
			/** Number of rows this item spans */
			rowSpan: { type: "int", defaultValue: 1 },
			/** Display title rendered in the cell */
			title: { type: "string", defaultValue: "" },
			/** Display subtitle rendered below the title */
			subtitle: { type: "string", defaultValue: "" },
			/** State string used for CSS class suffixing (e.g. "occupied", "empty") */
			state: { type: "string", defaultValue: "" },
			/** Item rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270). Swaps columnSpan/rowSpan at 90/270. */
			rotation: { type: "ui5.misc.util.gridvis.tablar.Rotation", defaultValue: 0 },
		},
		aggregations: {
			content: { type: "sap.ui.core.Control", multiple: true },
		},
		defaultAggregation: "content",
	};

	/**
	 * Returns the effective column/row spans accounting for item rotation.
	 * At 90/270 degrees, columnSpan and rowSpan are swapped.
	 */
	getEffectiveSpans(): { columnSpan: number; rowSpan: number } {
		const r = this.getRotation();
		if (r === 90 || r === 270) {
			return { columnSpan: this.getRowSpan(), rowSpan: this.getColumnSpan() };
		}
		return { columnSpan: this.getColumnSpan(), rowSpan: this.getRowSpan() };
	}

	/**
	 * Converts to a plain GridItem for use with TablarGridHelper functions.
	 *
	 * @returns A plain object with key, column, row, columnSpan, and rowSpan
	 */
	toGridItem(): GridItem {
		const spans = this.getEffectiveSpans();
		return {
			key: this.getKey(),
			column: this.getColumn(),
			row: this.getRow(),
			columnSpan: spans.columnSpan,
			rowSpan: spans.rowSpan,
		};
	}
}
