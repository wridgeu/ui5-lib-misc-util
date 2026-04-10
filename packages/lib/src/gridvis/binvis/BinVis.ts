import Control from "sap/ui/core/Control";
import ItemNavigation from "sap/ui/core/delegate/ItemNavigation";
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
 * @example <caption>XML view usage</caption>
 * <pre>
 * &lt;binvis:BinVis columns="2" rows="2" startCorner="topLeft" fillOrder="spiral"&gt;
 *   &lt;binvis:BinVisSegment key="S1" title="Segment 1" state="full" /&gt;
 *   &lt;binvis:BinVisSegment key="S2" title="Segment 2" state="empty" /&gt;
 * &lt;/binvis:BinVis&gt;
 * </pre>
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
					segment: { type: "ui5.misc.util.gridvis.binvis.BinVisSegment" },
					key: { type: "string" },
				},
			},
		},
	};

	static readonly renderer = BinVisRenderer;

	private _itemNavigation!: ItemNavigation | undefined;

	/**
	 * Creates and wires the native UI5 keyboard navigation delegate that
	 * handles arrow keys, Home/End, Page Up/Down, and roving tabindex in a
	 * grid layout. Real DOM refs are assigned in {@link onAfterRendering}
	 * once the control's DOM exists; the constructor signature requires
	 * non-null placeholders, which we widen locally instead of asserting
	 * through `unknown`.
	 */
	init(): void {
		// @ts-expect-error — root DOM and item refs are populated in
		// onAfterRendering; ItemNavigation tolerates null here.
		this._itemNavigation = new ItemNavigation(null, []);
		this._itemNavigation.setCycling(false);
		this._itemNavigation.setTableMode(true, false);
		this._itemNavigation.setHomeEndColumnMode(false, true);
		this.addEventDelegate(this._itemNavigation);
	}

	exit(): void {
		if (this._itemNavigation) {
			this.removeEventDelegate(this._itemNavigation);
			this._itemNavigation.destroy();
			this._itemNavigation = undefined;
		}
	}

	/** Returns the ItemNavigation delegate instance (exposed for testing). */
	getItemNavigation(): ItemNavigation | undefined {
		return this._itemNavigation;
	}

	onAfterRendering(): void {
		if (!this._itemNavigation) return;
		const domRef = this.getDomRef() as HTMLElement | null;
		if (!domRef) return;

		// Pass ALL cell DOM refs in DOM order. Empty cells (rendered without a
		// tabindex attribute) are not :sapFocusable and are transparently
		// skipped by ItemNavigation's table mode during arrow-key traversal.
		const itemDomRefs = Array.from(domRef.children) as HTMLElement[];

		this._itemNavigation.setRootDomRef(domRef);
		this._itemNavigation.setItemDomRefs(itemDomRefs);
		this._itemNavigation.setColumns(this.getColumns(), false);
		this._itemNavigation.setPageSize(this.getColumns());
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

	private _activateFocusedSegment(event: UI5PseudoEvent): void {
		const target = event.target as HTMLElement | null;
		if (!target) return;
		const segmentEl = target.closest?.("[data-binvis-key]") as HTMLElement | null;
		if (!segmentEl) return;
		const key = segmentEl.getAttribute("data-binvis-key") ?? "";
		const segment = this.getSegments().find((s) => s.getKey() === key);
		if (segment) {
			this.fireEvent("segmentPress", { segment, key });
		}
	}
}
