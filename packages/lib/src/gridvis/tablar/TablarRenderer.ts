import type RenderManager from "sap/ui/core/RenderManager";
import type Tablar from "./Tablar";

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
 */
function safeTrack(value: string): string {
	return value.includes("minmax") ? value : `minmax(0, ${value})`;
}

/**
 * Renderer for the Tablar control.
 * Renders a CSS Grid container with positioned cells for each TablarItem.
 *
 * @namespace ui5.misc.util.gridvis.tablar
 * @since 0.1.0
 */
const TablarRenderer = {
	apiVersion: 4,

	/**
	 * Renders the `Tablar` container, optional debug-grid overlay, every
	 * `TablarItem` as a positioned grid cell, and delegates the drop-indicator
	 * overlay to `renderIndicatorOverlay` as the last child.
	 *
	 * @param rm - the active render manager
	 * @param control - the `Tablar` instance being rendered
	 */
	render(rm: RenderManager, control: Tablar): void {
		const items = control.getItems();
		const columns = control.getColumns();
		const rows = control.getRows();
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const width = control.getWidth();
		const height = control.getHeight();
		const gap = control.getGap();
		const design = control.getDesign();
		const isSharp = control.getCornerShape() === "Sharp";

		// Container
		rm.openStart("div", control);
		rm.class("ui5MiscUtilTablar");
		rm.class(`ui5MiscUtilTablar--design-${design.toLowerCase()}`);
		if (isSharp) rm.class("ui5MiscUtilTablar--sharp");
		// Smart sizing default: when cell tracks are fixed-unit (`rem`, `px`,
		// etc.) the grid has an intrinsic size, so mark the container so CSS
		// can apply `fit-content`. When tracks are flexible (`1fr`, `50%`)
		// they need a parent-supplied width to flex against, so keep block
		// stretching. The `width` / `height` properties and the
		// `--ui5MiscUtilTablar-width` / `-height` CSS custom properties
		// always win over these defaults.
		if (!isFlexibleTrack(cellWidth)) rm.class("ui5MiscUtilTablar--fitWidth");
		if (!isFlexibleTrack(cellHeight)) rm.class("ui5MiscUtilTablar--fitHeight");
		rm.accessibilityState(control, {
			role: "grid",
			colcount: columns,
			rowcount: rows,
		});
		rm.style("display", "grid");
		rm.style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`);
		rm.style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`);
		rm.style("gap", gap);
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
		rm.openEnd();

		// Render debug grid overlay when showGrid is enabled
		if (control.getShowGrid()) {
			rm.openStart("div");
			rm.class("ui5MiscUtilTablarDebugGrid");
			rm.style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`);
			rm.style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`);
			rm.style("gap", gap);
			rm.openEnd();
			for (let r = 1; r <= rows; r++) {
				for (let c = 1; c <= columns; c++) {
					rm.openStart("div");
					rm.class("ui5MiscUtilTablarGridCell");
					rm.style("grid-column", String(c));
					rm.style("grid-row", String(r));
					rm.openEnd();
					rm.close("div");
				}
			}
			rm.close("div");
		}

		// Render each item as a grid cell
		const { _getFocusedItemIndex } = control._getRendererApi();
		const focusedIdx = _getFocusedItemIndex();
		items.forEach((item, idx) => {
			rm.openStart("div", item);
			rm.attr("data-tablar-key", item.getKey());
			rm.attr("data-tablar-col", String(item.getColumn()));
			rm.attr("data-tablar-row", String(item.getRow()));
			rm.attr("tabindex", idx === focusedIdx ? "0" : "-1");
			const labelParts = [item.getTitle(), item.getState()].filter(Boolean);
			rm.accessibilityState(item, {
				role: "gridcell",
				colindex: item.getColumn(),
				rowindex: item.getRow(),
				colspan: item.getColumnSpan() > 1 ? item.getColumnSpan() : undefined,
				rowspan: item.getRowSpan() > 1 ? item.getRowSpan() : undefined,
				label: labelParts.length > 0 ? labelParts.join(", ") : undefined,
			});
			rm.class("ui5MiscUtilTablarCell");
			if (item.getState()) {
				rm.class(`ui5MiscUtilTablarCell--${item.getState()}`);
			}
			if (isSharp) rm.class("ui5MiscUtilTablarCell--sharp");
			if (item.getLocked()) {
				rm.class("ui5MiscUtilTablarCell--locked");
			}
			rm.style("grid-column", `${item.getColumn()} / span ${item.getColumnSpan()}`);
			rm.style("grid-row", `${item.getRow()} / span ${item.getRowSpan()}`);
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
					rm.class("ui5MiscUtilTablarCell__title");
					rm.openEnd();
					rm.text(title);
					rm.close("span");
				}
				if (subtitle) {
					rm.openStart("span");
					rm.class("ui5MiscUtilTablarCell__subtitle");
					rm.openEnd();
					rm.text(subtitle);
					rm.close("span");
				}
			}

			rm.close("div");
		});

		this.renderIndicatorOverlay(rm, control);

		rm.close("div");
	},

	/**
	 * Renders the drop-indicator overlay as the grid's last child. The element
	 * is described empty; `Tablar` injects the active drop-indicator child at
	 * drag time and removes it on drag end. Inline `grid-template-columns`,
	 * `grid-template-rows`, and `gap` styles mirror the root grid so the
	 * overlay's cells line up with the real cells before the first drag, at
	 * which point `_updateDropIndicator` re-syncs them from the root's
	 * computed values (resolving `fr` / `%` tracks to pixel widths).
	 *
	 * Exposed as a separate renderer method so subclasses can extend the
	 * overlay (e.g. add screen-reader affordances, structural wrappers) by
	 * overriding only this piece rather than the full `render` method.
	 *
	 * @param rm - the active render manager
	 * @param control - the `Tablar` instance being rendered
	 */
	renderIndicatorOverlay(rm: RenderManager, control: Tablar): void {
		const columns = control.getColumns();
		const rows = control.getRows();
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const gap = control.getGap();
		rm.openStart("div");
		rm.class("ui5MiscUtilTablarIndicatorGrid");
		rm.style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`);
		rm.style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`);
		rm.style("gap", gap);
		rm.openEnd();
		rm.close("div");
	},
};

export default TablarRenderer;
