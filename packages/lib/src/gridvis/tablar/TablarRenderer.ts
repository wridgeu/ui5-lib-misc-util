import type RenderManager from "sap/ui/core/RenderManager";
import type Control from "sap/ui/core/Control";
import Renderer from "sap/ui/core/Renderer";
import { TextDirection } from "sap/ui/core/library";
import Log from "sap/base/Log";
import type Tablar from "./Tablar";

const LOG_COMPONENT = "ui5.misc.util.gridvis.tablar.Tablar";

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
 *
 * Emits a layout wrapper, an optional header block above the shell, the
 * bordered shell (carries the design variant, and `role=region` when a
 * labelling source is present), and the list container (`role=list`)
 * holding cells and the indicator overlay.
 *
 * DOM structure:
 *   .ui5MiscUtilTablar              layout wrapper, flex column
 *     .ui5MiscUtilTablar__header    (optional) title + subtitle above shell
 *     .ui5MiscUtilTablar__shell     bordered, design variant (role=region when labelled)
 *       .ui5MiscUtilTablar__grid    CSS grid, role=list
 *         debug-grid overlay (optional)
 *         item cells (role=listitem)
 *         indicator overlay (aria-hidden)
 *
 * ARIA choice: `role=list` / `role=listitem` matches `sap.f.GridContainer`
 * and the APG list pattern. Grid pattern requires `grid > row > gridcell`
 * which does not model spanning items in a free-form CSS Grid layout;
 * list semantics are honest about "collection of independently interactive
 * tiles" and do not constrain interactive descendants.
 *
 * @namespace ui5.misc.util.gridvis.tablar
 * @since 0.1.0
 */
const TablarRenderer = {
	apiVersion: 4,

	render(rm: RenderManager, control: Tablar): void {
		TablarRenderer.renderOuter(rm, control);
	},

	/**
	 * Outer wrapper: flex column that holds [header, shell]. The control's
	 * `width` / `height` properties (and smart-sizing `--fitWidth` / `--fitHeight`
	 * modifier classes) apply here so external layout still sees a single
	 * sized box. The shell inside carries the border, background, and
	 * padding; the grid inside the shell carries the actual CSS Grid.
	 */
	renderOuter(rm: RenderManager, control: Tablar): void {
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const width = control.getWidth();
		const height = control.getHeight();
		const isSharp = control.getCornerShape() === "Sharp";

		rm.openStart("div", control);
		rm.class("ui5MiscUtilTablar");
		if (isSharp) rm.class("ui5MiscUtilTablar--sharp");
		// Smart sizing default: when cell tracks are fixed-unit the grid has
		// an intrinsic size so mark the root for `fit-content`. When tracks
		// are flexible they need a parent-supplied width to flex against, so
		// keep block stretching. `width` / `height` properties and the
		// `--ui5MiscUtilTablar-width` / `-height` CSS custom properties
		// always win over these defaults.
		if (!isFlexibleTrack(cellWidth)) rm.class("ui5MiscUtilTablar--fitWidth");
		if (!isFlexibleTrack(cellHeight)) rm.class("ui5MiscUtilTablar--fitHeight");
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
		rm.openEnd();

		TablarRenderer.renderHeader(rm, control);
		TablarRenderer.renderShell(rm, control);

		rm.close("div");
	},

	/**
	 * Header: routes between three paths:
	 * 1. `header` aggregation is non-empty -- renders consumer controls.
	 * 2. `title` is set -- renders property-based title/subtitle.
	 * 3. Both empty -- no header element emitted at all.
	 */
	renderHeader(rm: RenderManager, control: Tablar): void {
		const customHeader = control.getHeader();
		if (customHeader.length > 0) {
			TablarRenderer._renderHeaderAggregation(rm, control, customHeader);
			return;
		}
		const title = control.getTitle();
		if (title === "") {
			return;
		}
		TablarRenderer._renderHeaderProperties(rm, control, title);
	},

	/**
	 * Shell: bordered container body. Carries the design variant class and
	 * becomes `role=region` when at least one accessible-name source is
	 * present: the internal header id (from `title` or the `header`
	 * aggregation) or the `ariaLabelledBy` association. Without a label
	 * source the shell renders as a plain div, because an unnamed region
	 * landmark is an ARIA 1.2 / APG violation. The association ids are
	 * merged in automatically via `rm.accessibilityState(control, …)` when
	 * the role is set. Delegates list layout to `renderGrid`.
	 */
	renderShell(rm: RenderManager, control: Tablar): void {
		const design = control.getDesign();
		const isSharp = control.getCornerShape() === "Sharp";
		const headerId = TablarRenderer._headerIdIfPresent(control);
		const hasExternalLabel = control.getAriaLabelledBy().length > 0;

		rm.openStart("div");
		rm.class("ui5MiscUtilTablar__shell");
		rm.class(`ui5MiscUtilTablar__shell--design-${design.toLowerCase()}`);
		if (isSharp) rm.class("ui5MiscUtilTablar__shell--sharp");
		const shellA11y: Record<string, unknown> = {};
		if (headerId || hasExternalLabel) {
			shellA11y.role = "region";
			if (headerId) shellA11y.labelledby = { value: headerId, append: true };
		}
		rm.accessibilityState(control, shellA11y);
		rm.openEnd();

		TablarRenderer.renderGrid(rm, control);

		rm.close("div");
	},

	/**
	 * Grid: the CSS-Grid container with the item cells, optional debug
	 * overlay, and the indicator overlay. Carries `role=list`; cells carry
	 * `role=listitem` with `posinset` / `setsize` for screen-reader
	 * navigation.
	 */
	renderGrid(rm: RenderManager, control: Tablar): void {
		const items = control.getItems();
		const columns = control.getColumns();
		const rows = control.getRows();
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const gap = control.getGap();
		const isSharp = control.getCornerShape() === "Sharp";

		rm.openStart("div");
		rm.class("ui5MiscUtilTablar__grid");
		rm.accessibilityState({ role: "list" });
		rm.style("display", "grid");
		rm.style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`);
		rm.style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`);
		rm.style("gap", gap);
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
					rm.class("ui5MiscUtilTablarDebugGrid__cell");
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
			// role=listitem with posinset/setsize. aria-label is not reliably
			// read on listitem across AT (see NVDA #10324), so state is
			// announced via a visually-hidden span inside the cell body and
			// title is the visible cell content. This keeps the accessible
			// name content-based, which is consistently honoured by AT.
			rm.accessibilityState(item, {
				role: "listitem",
				posinset: idx + 1,
				setsize: items.length,
			});
			rm.class("ui5MiscUtilTablarCell");
			if (item.getState()) {
				rm.class(`ui5MiscUtilTablarCell--${item.getState()}`);
			}
			if (isSharp) rm.class("ui5MiscUtilTablarCell--sharp");
			if (item.getLocked()) {
				rm.class("ui5MiscUtilTablarCell--locked");
			}
			// Clamp the visual span to the grid bounds so a misconfigured item
			// never paints past the explicit tracks (which would let CSS Grid
			// auto-create implicit tracks and let the cell visually overflow).
			// Item data is left unchanged; only the rendered span is reduced.
			let clampedColumnSpan = item.getColumnSpan();
			let clampedRowSpan = item.getRowSpan();
			if (item.getColumn() + clampedColumnSpan - 1 > columns) {
				clampedColumnSpan = Math.max(1, columns - item.getColumn() + 1);
			}
			if (item.getRow() + clampedRowSpan - 1 > rows) {
				clampedRowSpan = Math.max(1, rows - item.getRow() + 1);
			}
			if (
				clampedColumnSpan !== item.getColumnSpan() ||
				clampedRowSpan !== item.getRowSpan()
			) {
				Log.warning(
					`Tablar: rendered span clamped for item '${item.getKey()}'. ` +
						`The item is anchored at (column ${item.getColumn()}, row ${item.getRow()}) with spans ${item.getColumnSpan()}x${item.getRowSpan()}, which does not fit inside the ${columns}x${rows} grid. ` +
						`To keep the layout within the explicit tracks, the cell is rendered at the largest fitting span ${clampedColumnSpan}x${clampedRowSpan}. ` +
						`The item's columnSpan/rowSpan values are preserved unchanged, so this is not a data write. ` +
						`To resolve: shrink the item's columnSpan/rowSpan, grow the host's columns/rows, or move the item to a position where its full span fits.`,
					undefined,
					LOG_COMPONENT,
				);
			}
			rm.style("grid-column", `${item.getColumn()} / span ${clampedColumnSpan}`);
			rm.style("grid-row", `${item.getRow()} / span ${clampedRowSpan}`);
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

			// Visually-hidden state text. Appended last so AT reads
			// "title, subtitle, state" (or "<custom content>, state").
			const state = item.getState();
			if (state) {
				rm.openStart("span");
				rm.class("ui5MiscUtilTablarCell__a11yText");
				rm.openEnd();
				rm.text(state);
				rm.close("span");
			}

			rm.close("div");
		});

		TablarRenderer.renderIndicatorOverlay(rm, control);

		rm.close("div"); // .ui5MiscUtilTablar__grid
	},

	/**
	 * Renders the drop-indicator overlay as the grid's last child. The element
	 * is described empty; `Tablar` injects the active drop-indicator child at
	 * drag time and removes it on drag end. Inline `grid-template-columns`,
	 * `grid-template-rows`, and `gap` styles mirror the inner grid so the
	 * overlay's cells line up with the real cells before the first drag, at
	 * which point `_updateDropIndicator` re-syncs them from the grid's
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
		// aria-hidden so AT does not traverse the indicator overlay when
		// walking the list. Drop-state transitions are announced via
		// `InvisibleMessage` (polite live region), so the on-screen
		// indicator text doubles up on the reading cursor otherwise.
		rm.attr("aria-hidden", "true");
		rm.style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`);
		rm.style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`);
		rm.style("gap", gap);
		rm.openEnd();
		rm.close("div");
	},

	// --- private helpers ---

	/**
	 * Renders the header div using property-based content (title/subtitle).
	 * Applies the headerTextAlign value as an inline CSS custom property so the
	 * text-align rule in the LESS sheet picks it up.
	 */
	_renderHeaderProperties(rm: RenderManager, control: Tablar, title: string): void {
		const headerId = TablarRenderer._headerId(control);
		const cssAlign = Renderer.getTextAlign(control.getHeaderTextAlign(), TextDirection.Inherit);
		rm.openStart("div");
		rm.attr("id", headerId);
		rm.class("ui5MiscUtilTablar__header");
		rm.style("--ui5MiscUtilTablar-headerAlign", cssAlign);
		rm.openEnd();
		rm.openStart("span");
		rm.class("ui5MiscUtilTablar__title");
		rm.openEnd();
		rm.text(title);
		rm.close("span");
		const subtitle = control.getSubtitle();
		if (subtitle !== "") {
			rm.openStart("span");
			rm.class("ui5MiscUtilTablar__subtitle");
			rm.openEnd();
			rm.text(subtitle);
			rm.close("span");
		}
		rm.close("div");
	},

	/**
	 * Renders the header div using consumer-supplied aggregation controls.
	 * No alignment style is applied; consumer controls manage their own alignment.
	 */
	_renderHeaderAggregation(rm: RenderManager, control: Tablar, customHeader: Control[]): void {
		const headerId = TablarRenderer._headerId(control);
		rm.openStart("div");
		rm.attr("id", headerId);
		rm.class("ui5MiscUtilTablar__header");
		rm.openEnd();
		for (const child of customHeader) {
			rm.renderControl(child);
		}
		rm.close("div");
	},

	/**
	 * Returns the stable header element id for a given control instance.
	 * The id-format contract: `<controlId>-header`.
	 */
	_headerId(control: Tablar): string {
		return `${control.getId()}-header`;
	},

	/**
	 * Returns the header id when a header will be rendered (either path), or
	 * null when no header is emitted. Used by renderShell to conditionally set
	 * aria-labelledby without ever pointing at a missing element.
	 */
	_headerIdIfPresent(control: Tablar): string | null {
		if (control.getHeader().length > 0) return TablarRenderer._headerId(control);
		if (control.getTitle() !== "") return TablarRenderer._headerId(control);
		return null;
	},
};

export default TablarRenderer;
