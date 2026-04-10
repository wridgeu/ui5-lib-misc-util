import type RenderManager from "sap/ui/core/RenderManager";
import type BinVis from "./BinVis";
import type { StartCorner, FillOrder } from "./types";
import { getSegmentDomOrder } from "./types";

/**
 * Renderer for the BinVis control.
 * Renders a configurable NxM CSS Grid container with segments ordered
 * by startCorner and fillOrder.
 *
 * @namespace ui5.misc.util.gridvis.binvis
 * @since 0.1.0
 */
const BinVisRenderer = {
	apiVersion: 4 as const,

	render(rm: RenderManager, control: BinVis): void {
		const segments = control.getSegments();
		const columns = control.getColumns();
		const rows = control.getRows();
		const startCorner = control.getStartCorner() as StartCorner;
		const fillOrder = control.getFillOrder() as FillOrder;
		const total = columns * rows;
		const domOrder = getSegmentDomOrder(columns, rows, startCorner, fillOrder);

		// Container with CSS Grid
		rm.openStart("div", control);
		rm.class("ui5MiscUtilBinVis");
		rm.accessibilityState(control, {
			role: "grid",
			colcount: columns,
			rowcount: rows,
		});
		rm.style("display", "grid");
		rm.style("grid-template-columns", `repeat(${columns}, 1fr)`);
		rm.style("grid-template-rows", `repeat(${rows}, 1fr)`);
		rm.openEnd();

		// Render cells in DOM order (row-major)
		for (let domPos = 0; domPos < total; domPos++) {
			const segmentIndex = domOrder[domPos];
			const segment =
				segmentIndex >= 0 && segmentIndex < segments.length
					? segments[segmentIndex]
					: undefined;

			const gridRow = Math.floor(domPos / columns) + 1;
			const gridCol = (domPos % columns) + 1;

			if (segment) {
				rm.openStart("div", segment);
				rm.attr("data-binvis-key", segment.getKey());
				// tabindex=-1 makes the cell :sapFocusable. ItemNavigation
				// then promotes one cell to tabindex=0 (roving focus).
				rm.attr("tabindex", "-1");
				const labelParts = [segment.getTitle(), segment.getState()].filter(Boolean);
				rm.accessibilityState(segment, {
					role: "gridcell",
					colindex: gridCol,
					rowindex: gridRow,
					label: labelParts.length > 0 ? labelParts.join(", ") : undefined,
				});
				rm.class("ui5MiscUtilBinVisSegment");
				if (segment.getState()) {
					rm.class(`ui5MiscUtilBinVisSegment--${segment.getState()}`);
				}
			} else {
				rm.openStart("div");
				rm.accessibilityState({
					role: "gridcell",
					colindex: gridCol,
					rowindex: gridRow,
				});
				rm.class("ui5MiscUtilBinVisSegment");
				rm.class("ui5MiscUtilBinVisSegment--empty");
			}

			rm.openEnd();

			if (segment) {
				const content = segment.getContent();
				if (content.length > 0) {
					for (const child of content) {
						rm.renderControl(child);
					}
				} else {
					if (segment.getTitle()) {
						rm.openStart("span");
						rm.class("ui5MiscUtilBinVisSegment__title");
						rm.openEnd();
						rm.text(segment.getTitle());
						rm.close("span");
					}
					if (segment.getSubtitle()) {
						rm.openStart("span");
						rm.class("ui5MiscUtilBinVisSegment__subtitle");
						rm.openEnd();
						rm.text(segment.getSubtitle());
						rm.close("span");
					}
				}
			}

			rm.close("div");
		}

		rm.close("div");
	},
};

export default BinVisRenderer;
