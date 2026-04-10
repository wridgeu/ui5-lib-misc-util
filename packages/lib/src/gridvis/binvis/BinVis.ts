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
		associations: {
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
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

	private _focusedSegmentIndex!: number;

	init(): void {
		this._focusedSegmentIndex = 0;
	}

	getFocusedSegmentIndex(): number {
		return this._focusedSegmentIndex;
	}

	onAfterRendering(): void {
		const segments = this.getSegments();
		if (segments.length > 0) {
			this._focusedSegmentIndex = Math.min(this._focusedSegmentIndex, segments.length - 1);
		}
	}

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

	private _focusSegment(index: number): void {
		const segments = this.getSegments();
		if (index < 0 || index >= segments.length) return;

		const prevDom = segments[this._focusedSegmentIndex]?.getDomRef();
		const nextDom = segments[index]?.getDomRef();

		if (prevDom) prevDom.setAttribute("tabindex", "-1");
		if (nextDom) {
			nextDom.setAttribute("tabindex", "0");
			(nextDom as HTMLElement).focus();
		}
		this._focusedSegmentIndex = index;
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

	onsapenter(event: UI5PseudoEvent): void {
		this._activateFocusedSegment(event);
	}

	onsapspace(event: UI5PseudoEvent): void {
		event.preventDefault();
		this._activateFocusedSegment(event);
	}

	private _activateFocusedSegment(_event: UI5PseudoEvent): void {
		const segments = this.getSegments();
		const segment = segments[this._focusedSegmentIndex];
		if (segment) {
			this.fireEvent("segmentPress", { segment, key: segment.getKey() });
		}
	}

	onsapright(): void {
		this._navigateSegment(1);
	}

	onsapleft(): void {
		this._navigateSegment(-1);
	}

	onsapdown(): void {
		this._navigateSegment(this.getColumns());
	}

	onsapup(): void {
		this._navigateSegment(-this.getColumns());
	}

	onsaphome(): void {
		if (this.getSegments().length > 0) this._focusSegment(0);
	}

	onsapend(): void {
		const segments = this.getSegments();
		if (segments.length > 0) this._focusSegment(segments.length - 1);
	}

	private _navigateSegment(delta: number): void {
		const segments = this.getSegments();
		const newIndex = this._focusedSegmentIndex + delta;
		if (newIndex >= 0 && newIndex < segments.length) {
			this._focusSegment(newIndex);
		}
	}
}
