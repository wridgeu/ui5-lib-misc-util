import type RenderManager from "sap/ui/core/RenderManager";
import { rotateCoordinates } from "./AdvancedTablarGridHelper";
import type AdvancedTablar from "./AdvancedTablar";

/**
 * A grid track is flexible (needs parent-supplied width to flex into) when it
 * contains an `fr` unit or a `%` value, directly or inside a `minmax()`.
 * Fixed-unit tracks (`rem`, `px`, `em`, `ch`, `vw`, etc., and `auto`) give
 * the grid an intrinsic size and pair well with `width: fit-content`.
 */
function isFlexibleTrack(value: string): boolean {
	return /fr\b|%/.test(value);
}

/**
 * Wrap a track-size value in `minmax(0, …)` unless the consumer already used
 * `minmax()` themselves. The effect:
 *  - When the container is large enough, tracks size to the declared value
 *    (e.g. `8rem` → tracks are exactly `8rem`).
 *  - When the container is too small to fit the sum of tracks + gaps,
 *    tracks shrink proportionally instead of overflowing.
 * `minmax(0, 1fr)` is equivalent to `1fr`; `minmax(0, auto)` is equivalent to
 * `auto`, so the wrap is a no-op for flexible / content-driven tracks.
 */
function safeTrack(value: string): string {
	return value.includes("minmax") ? value : `minmax(0, ${value})`;
}

/**
 * Renderer for the AdvancedTablar control.
 * Renders a CSS Grid container with positioned cells for each AdvancedTablarItem.
 *
 * @namespace ui5.misc.util.gridvis.advancedtablar
 * @since 0.1.0
 */
const AdvancedTablarRenderer = {
	apiVersion: 4,

	/**
	 * Renders the `AdvancedTablar` container, optional debug-grid overlay,
	 * every `AdvancedTablarItem` as a positioned grid cell, and delegates the
	 * drop-indicator overlay to `renderIndicatorOverlay` as the last child.
	 *
	 * Physical column / row counts swap when `rotation` is 90 or 270 so the
	 * accessibility state and track repeats match the visually laid-out grid.
	 *
	 * @param rm - the active render manager
	 * @param control - the `AdvancedTablar` instance being rendered
	 */
	render(rm: RenderManager, control: AdvancedTablar): void {
		const items = control.getItems();
		const columns = control.getColumns();
		const rows = control.getRows();
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const width = control.getWidth();
		const height = control.getHeight();
		const gap = control.getGap();
		const rotation = control.getRotation();
		const design = control.getDesign();
		const isSharp = control.getCornerShape() === "Sharp";

		// For 90/270 rotation, swap physical rows and columns
		const isRotated = rotation === 90 || rotation === 270;
		const physicalCols = isRotated ? rows : columns;
		const physicalRows = isRotated ? columns : rows;

		// Container
		rm.openStart("div", control);
		rm.class("ui5MiscUtilAdvancedTablar");
		rm.class(`ui5MiscUtilAdvancedTablar--design-${design.toLowerCase()}`);
		if (isSharp) rm.class("ui5MiscUtilAdvancedTablar--sharp");
		// Smart sizing default: when cell tracks are fixed-unit (`rem`, `px`,
		// etc.) the grid has an intrinsic size, so mark the container so CSS
		// can apply `fit-content`. When tracks are flexible (`1fr`, `50%`)
		// they need a parent-supplied width to flex against, so keep block
		// stretching. The `width` / `height` properties and the
		// `--ui5MiscUtilAdvancedTablar-width` / `-height` CSS custom properties
		// always win over these defaults.
		if (!isFlexibleTrack(cellWidth)) rm.class("ui5MiscUtilAdvancedTablar--fitWidth");
		if (!isFlexibleTrack(cellHeight)) rm.class("ui5MiscUtilAdvancedTablar--fitHeight");
		rm.accessibilityState(control, {
			role: "grid",
			colcount: physicalCols,
			rowcount: physicalRows,
		});
		rm.style("display", "grid");
		rm.style("grid-template-columns", `repeat(${physicalCols}, ${safeTrack(cellWidth)})`);
		rm.style("grid-template-rows", `repeat(${physicalRows}, ${safeTrack(cellHeight)})`);
		rm.style("gap", gap);
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
		rm.openEnd();

		// Render debug grid overlay in a separate stacking layer. Uses
		// the same `safeTrack` wrap as the main grid so the overlay mirrors
		// the real track layout (shrinking with the container instead of
		// overflowing past it).
		if (control.getShowGrid()) {
			rm.openStart("div");
			rm.class("ui5MiscUtilAdvancedTablarDebugGrid");
			rm.style("grid-template-columns", `repeat(${physicalCols}, ${safeTrack(cellWidth)})`);
			rm.style("grid-template-rows", `repeat(${physicalRows}, ${safeTrack(cellHeight)})`);
			rm.style("gap", gap);
			rm.openEnd();
			for (let r = 1; r <= physicalRows; r++) {
				for (let c = 1; c <= physicalCols; c++) {
					rm.openStart("div");
					rm.class("ui5MiscUtilAdvancedTablarGridCell");
					rm.style("grid-column", String(c));
					rm.style("grid-row", String(r));
					rm.openEnd();
					rm.close("div");
				}
			}
			rm.close("div");
		}

		// Render each item as a grid cell. Uses an index-based loop so the
		// roving-tabindex check is O(1) per item rather than `items.indexOf`
		// making the loop O(n²) overall.
		const { _getFocusedItemIndex } = control._getRendererApi();
		const focusedItemIndex = _getFocusedItemIndex();
		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			const item = items[itemIndex];
			const spans = item.getEffectiveSpans();
			const rotated = rotateCoordinates(
				item.getColumn(),
				item.getRow(),
				spans.columnSpan,
				spans.rowSpan,
				columns,
				rows,
				rotation,
			);

			rm.openStart("div", item);
			rm.attr("data-advancedtablar-key", item.getKey());
			rm.attr("data-advancedtablar-col", String(item.getColumn()));
			rm.attr("data-advancedtablar-row", String(item.getRow()));
			rm.attr("tabindex", itemIndex === focusedItemIndex ? "0" : "-1");
			const labelParts = [item.getTitle(), item.getState()].filter(Boolean);
			rm.accessibilityState(item, {
				role: "gridcell",
				colindex: rotated.column,
				rowindex: rotated.row,
				colspan: rotated.columnSpan > 1 ? rotated.columnSpan : undefined,
				rowspan: rotated.rowSpan > 1 ? rotated.rowSpan : undefined,
				label: labelParts.length > 0 ? labelParts.join(", ") : undefined,
			});
			if (control.getDragDropEnabled()) {
				rm.attr("aria-keyshortcuts", "r");
			}
			rm.class("ui5MiscUtilAdvancedTablarCell");
			if (item.getState()) {
				rm.class(`ui5MiscUtilAdvancedTablarCell--${item.getState()}`);
			}
			if (isSharp) rm.class("ui5MiscUtilAdvancedTablarCell--sharp");
			if (item.getLocked()) {
				rm.class("ui5MiscUtilAdvancedTablarCell--locked");
			}
			rm.style("grid-column", `${rotated.column} / span ${rotated.columnSpan}`);
			rm.style("grid-row", `${rotated.row} / span ${rotated.rowSpan}`);
			rm.openEnd();

			// Render content: custom content or default title/subtitle
			const content = item.getContent();
			if (content.length > 0) {
				for (const child of content) {
					rm.renderControl(child);
				}
			} else {
				const title = item.getTitle();
				const subtitle = item.getSubtitle();
				if (title) {
					rm.openStart("span");
					rm.class("ui5MiscUtilAdvancedTablarCell__title");
					rm.openEnd();
					rm.text(title);
					rm.close("span");
				}
				if (subtitle) {
					rm.openStart("span");
					rm.class("ui5MiscUtilAdvancedTablarCell__subtitle");
					rm.openEnd();
					rm.text(subtitle);
					rm.close("span");
				}
			}

			rm.close("div");
		}

		this.renderIndicatorOverlay(rm, control);

		rm.close("div");
	},

	/**
	 * Renders the drop-indicator overlay as the grid's last child. The element
	 * is described empty; `AdvancedTablar` injects the active drop-indicator
	 * and swap-destination children at drag time and clears them on drag end.
	 * Grid-template and padding are synced from the root's computed styles on
	 * first drag so the overlay tracks align 1:1 with the real grid.
	 *
	 * Exposed as a separate renderer method so subclasses can extend the
	 * overlay (e.g. add screen-reader affordances, structural wrappers) by
	 * overriding only this piece rather than the full `render` method.
	 *
	 * @param rm - the active render manager
	 * @param control - the `AdvancedTablar` instance being rendered
	 */
	renderIndicatorOverlay(rm: RenderManager, _control: AdvancedTablar): void {
		rm.openStart("div");
		rm.class("ui5MiscUtilAdvancedTablarIndicatorGrid");
		rm.openEnd();
		rm.close("div");
	},
};

export default AdvancedTablarRenderer;
