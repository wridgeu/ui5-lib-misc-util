import Element from "sap/ui/core/Element";
import type Control from "sap/ui/core/Control";

/**
 * A segment element for the BinVis control.
 * Represents one cell of the NxM grid layout.
 *
 * @namespace ui5.misc.util.gridvis.binvis
 * @since 0.1.0
 */
export default class BinVisSegment extends Element {
	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			/** Unique key identifying this segment */
			key: { type: "string", group: "Data", defaultValue: "" },
			/** Display title rendered in the segment */
			title: { type: "string", group: "Data", defaultValue: "" },
			/** Display subtitle rendered below the title */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/** State string used for CSS class suffixing (e.g. "full", "empty", "warning") */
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
