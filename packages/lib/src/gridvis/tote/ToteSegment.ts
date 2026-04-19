import Element from "sap/ui/core/Element";
import type Control from "sap/ui/core/Control";

/**
 * A compartment element inside a `Tote`. Represents one sub-HU occupying
 * a logical position inside the parent handling unit.
 *
 * Placement is driven by `logPos` (2-digit row/column encoding in 11..99)
 * plus optional `columnSpan` and `rowSpan`. Default span is 1x1.
 *
 * Rendered exclusively by the parent `Tote`'s renderer; this element
 * does not render its own DOM.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
export default class ToteSegment extends Element {
	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			/** Unique identifier of the sub-HU (typically its Huident). */
			key: { type: "string", group: "Data", defaultValue: "" },
			/** Two-digit decimal 11..99. Tens digit = row, ones digit = column. */
			logPos: { type: "int", group: "Data", defaultValue: 0 },
			/** Number of columns this segment covers. Default 1. */
			columnSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Number of rows this segment covers. Default 1. */
			rowSpan: { type: "int", group: "Data", defaultValue: 1 },
			/** Optional display title; rendered when `content` is empty. */
			title: { type: "string", group: "Data", defaultValue: "" },
			/** Optional display subtitle. */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/** CSS-class suffix for segment-level visual state. */
			state: { type: "string", group: "Appearance", defaultValue: "" },
		},
		aggregations: {
			content: { type: "sap.ui.core.Control", multiple: true },
		},
		defaultAggregation: "content",
	};

	getKey(): string {
		return this.getProperty("key");
	}
	getLogPos(): number {
		return this.getProperty("logPos");
	}
	getColumnSpan(): number {
		return this.getProperty("columnSpan");
	}
	getRowSpan(): number {
		return this.getProperty("rowSpan");
	}
	getTitle(): string {
		return this.getProperty("title");
	}
	getSubtitle(): string {
		return this.getProperty("subtitle");
	}
	getState(): string {
		return this.getProperty("state");
	}
	getContent(): Control[] {
		return (this.getAggregation("content") as Control[]) ?? [];
	}
}
