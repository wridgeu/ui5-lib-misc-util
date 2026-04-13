import Control from "sap/ui/core/Control";
import ItemNavigation from "sap/ui/core/delegate/ItemNavigation";
import BinVisRenderer from "./BinVisRenderer";
import BinVisSegment from "./BinVisSegment";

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
 * &lt;binvis:BinVis columns="2" rows="2" startCorner="TopLeft" fillOrder="Spiral"&gt;
 *   &lt;binvis:BinVisSegment key="S1" title="Segment 1" state="full" /&gt;
 *   &lt;binvis:BinVisSegment key="S2" title="Segment 2" state="empty" /&gt;
 * &lt;/binvis:BinVis&gt;
 * </pre>
 */
export default class BinVis extends Control {
	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			/** Which corner the first segment occupies */
			startCorner: {
				type: "ui5.misc.util.gridvis.binvis.StartCorner",
				group: "Appearance",
				defaultValue: "TopLeft",
			},
			/** Number of columns in the grid */
			columns: { type: "int", group: "Data", defaultValue: 2 },
			/** Number of rows in the grid */
			rows: { type: "int", group: "Data", defaultValue: 2 },
			/** Fill order for segment placement */
			fillOrder: {
				type: "ui5.misc.util.gridvis.binvis.FillOrder",
				group: "Appearance",
				defaultValue: "Spiral",
			},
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
					/** The pressed BinVisSegment */
					segment: { type: "ui5.misc.util.gridvis.binvis.BinVisSegment" },
					/** Key of the pressed segment */
					key: { type: "string" },
				},
			},
		},
	};

	static readonly renderer = BinVisRenderer;

	private _itemNavigation!: ItemNavigation | undefined;

	/**
	 * Creates the `ItemNavigation` delegate that handles arrow keys,
	 * Home/End, Page Up/Down, and roving tabindex. Real DOM refs are
	 * assigned in {@link onAfterRendering}.
	 */
	init(): void {
		// @ts-expect-error — DOM refs are set in onAfterRendering.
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

	getColumns(): number {
		return this.getProperty("columns");
	}
	getRows(): number {
		return this.getProperty("rows");
	}
	getSegments(): BinVisSegment[] {
		return (this.getAggregation("segments") as BinVisSegment[]) ?? [];
	}

	ontap(event: jQuery.Event): void {
		// Find the clicked segment by traversing up from the event target
		const target = event.target as HTMLElement;
		const segmentEl = target.closest?.("[data-binvis-key]") as HTMLElement | null;
		if (!segmentEl) return;

		const key = segmentEl.getAttribute("data-binvis-key") ?? "";
		const segment = this.getSegments().find((s) => s.getKey() === key);
		if (segment) {
			this.fireSegmentPress({ segment, key });
		}
	}

	onsapenter(event: jQuery.Event): void {
		this._activateFocusedSegment(event);
	}

	onsapspace(event: jQuery.Event): void {
		event.preventDefault();
		this._activateFocusedSegment(event);
	}

	private _activateFocusedSegment(event: jQuery.Event): void {
		const target = event.target as HTMLElement | null;
		if (!target) return;
		const segmentEl = target.closest?.("[data-binvis-key]") as HTMLElement | null;
		if (!segmentEl) return;
		const key = segmentEl.getAttribute("data-binvis-key") ?? "";
		const segment = this.getSegments().find((s) => s.getKey() === key);
		if (segment) {
			this.fireSegmentPress({ segment, key });
		}
	}
}
