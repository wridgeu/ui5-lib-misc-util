import Control from "sap/ui/core/Control";
import BinVisRenderer from "./BinVisRenderer";
import BinVisSegment from "./BinVisSegment";
import type { FillOrder, StartCorner, UI5PseudoEvent } from "./types";

/**
 * A container control visualizing segments in a configurable NxM CSS Grid layout.
 * Segment ordering is determined by the startCorner and fillOrder properties.
 *
 * Prominently used in EWM scenarios for visualizing storage bin compartments
 * with consumer-defined state styling.
 *
 * @namespace ui5.misc.util.gridvis.binvis
 * @since 0.1.0
 *
 * @example
 * // XML view usage
 * // <binvis:BinVis columns="2" rows="2" startCorner="topLeft" fillOrder="spiral">
 * //   <binvis:BinVisSegment key="S1" title="Segment 1" state="full" />
 * //   <binvis:BinVisSegment key="S2" title="Segment 2" state="empty" />
 * // </binvis:BinVis>
 */
export default class BinVis extends Control {
	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			/** Which corner the first segment occupies ("topLeft", "topRight", "bottomLeft", "bottomRight") */
			startCorner: { type: "string", defaultValue: "topLeft" },
			/** Number of columns in the grid */
			columns: { type: "int", defaultValue: 2 },
			/** Number of rows in the grid */
			rows: { type: "int", defaultValue: 2 },
			/** Fill order for segment placement ("spiral" or "row") */
			fillOrder: { type: "string", defaultValue: "spiral" },
		},
		aggregations: {
			segments: {
				type: "ui5.misc.util.gridvis.binvis.BinVisSegment",
				multiple: true,
			},
		},
		defaultAggregation: "segments",
		events: {
			segmentPress: {
				parameters: {
					segment: { type: "object" },
					key: { type: "string" },
				},
			},
		},
	};

	static readonly renderer = BinVisRenderer;

	getStartCorner(): StartCorner {
		return this.getProperty("startCorner") as StartCorner;
	}
	getColumns(): number {
		return this.getProperty("columns");
	}
	getRows(): number {
		return this.getProperty("rows");
	}
	getFillOrder(): FillOrder {
		return this.getProperty("fillOrder") as FillOrder;
	}
	getSegments(): BinVisSegment[] {
		return (this.getAggregation("segments") as BinVisSegment[]) ?? [];
	}

	ontap(event: UI5PseudoEvent): void {
		// Find the clicked segment by traversing up from the event target
		const target = event.target as HTMLElement;
		const segmentEl = target.closest?.("[data-binvis-key]") as HTMLElement | null;
		if (!segmentEl) return;

		const key = segmentEl.getAttribute("data-binvis-key") ?? "";
		const segment = this.getSegments().find((s) => s.getKey() === key);
		if (segment) {
			this.fireEvent("segmentPress", { segment, key });
		}
	}
}
