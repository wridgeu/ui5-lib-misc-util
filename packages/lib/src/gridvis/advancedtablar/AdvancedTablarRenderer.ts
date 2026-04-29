import type RenderManager from "sap/ui/core/RenderManager";
import type Control from "sap/ui/core/Control";
import Renderer from "sap/ui/core/Renderer";
import { TextDirection } from "sap/ui/core/library";
import Log from "sap/base/Log";
import { rotateCoordinates } from "./AdvancedTablarGridHelper";
import type AdvancedTablar from "./AdvancedTablar";

const LOG_COMPONENT = "ui5.misc.util.gridvis.advancedtablar.AdvancedTablar";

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
 *
 * Emits a layout wrapper, an optional header block above the shell, the
 * bordered shell (carries the design variant, and `role=region` when a
 * labelling source is present), and the list container (`role=list`)
 * holding cells, debug overlay, and indicator overlay.
 *
 * DOM structure:
 *   .ui5MiscUtilAdvancedTablar              layout wrapper, flex column
 *     .ui5MiscUtilAdvancedTablar__header    (optional) title + subtitle above shell
 *     .ui5MiscUtilAdvancedTablar__shell     bordered, design variant (role=region when labelled)
 *       .ui5MiscUtilAdvancedTablar__grid    CSS grid, role=list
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
 * @namespace ui5.misc.util.gridvis.advancedtablar
 * @since 0.1.0
 */
const AdvancedTablarRenderer = {
	apiVersion: 4,

	render(rm: RenderManager, control: AdvancedTablar): void {
		AdvancedTablarRenderer.renderOuter(rm, control);
	},

	/**
	 * Outer wrapper: flex column that holds [header, shell]. The control's
	 * `width` / `height` properties (and smart-sizing `--fitWidth` / `--fitHeight`
	 * modifier classes) apply here so external layout still sees a single
	 * sized box. The shell inside carries the border, background, and
	 * padding; the grid inside the shell carries the actual CSS Grid.
	 */
	renderOuter(rm: RenderManager, control: AdvancedTablar): void {
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const width = control.getWidth();
		const height = control.getHeight();
		const isSharp = control.getCornerShape() === "Sharp";

		rm.openStart("div", control);
		rm.class("ui5MiscUtilAdvancedTablar");
		if (isSharp) rm.class("ui5MiscUtilAdvancedTablar--sharp");
		// Smart sizing default: when cell tracks are fixed-unit (`rem`, `px`,
		// etc.) the grid has an intrinsic size, so mark the root so CSS can
		// apply `fit-content`. When tracks are flexible (`1fr`, `50%`) they
		// need a parent-supplied width to flex against, so keep block
		// stretching. The `width` / `height` properties and the
		// `--ui5MiscUtilAdvancedTablar-width` / `-height` CSS custom properties
		// always win over these defaults.
		if (!isFlexibleTrack(cellWidth)) rm.class("ui5MiscUtilAdvancedTablar--fitWidth");
		if (!isFlexibleTrack(cellHeight)) rm.class("ui5MiscUtilAdvancedTablar--fitHeight");
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
		rm.openEnd();

		AdvancedTablarRenderer.renderHeader(rm, control);
		AdvancedTablarRenderer.renderShell(rm, control);

		rm.close("div");
	},

	/**
	 * Header: routes between three paths:
	 * 1. `header` aggregation is non-empty -- renders consumer controls.
	 * 2. `title` is set -- renders property-based title/subtitle.
	 * 3. Both empty -- no header element emitted at all.
	 */
	renderHeader(rm: RenderManager, control: AdvancedTablar): void {
		const customHeader = control.getHeader();
		if (customHeader.length > 0) {
			AdvancedTablarRenderer._renderHeaderAggregation(rm, control, customHeader);
			return;
		}
		const title = control.getTitle();
		if (title === "") {
			return;
		}
		AdvancedTablarRenderer._renderHeaderProperties(rm, control, title);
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
	renderShell(rm: RenderManager, control: AdvancedTablar): void {
		const design = control.getDesign();
		const isSharp = control.getCornerShape() === "Sharp";
		const headerId = AdvancedTablarRenderer._headerIdIfPresent(control);
		const hasExternalLabel = control.getAriaLabelledBy().length > 0;

		rm.openStart("div");
		rm.class("ui5MiscUtilAdvancedTablar__shell");
		rm.class(`ui5MiscUtilAdvancedTablar__shell--design-${design.toLowerCase()}`);
		if (isSharp) rm.class("ui5MiscUtilAdvancedTablar__shell--sharp");
		const shellA11y: Record<string, unknown> = {};
		if (headerId || hasExternalLabel) {
			shellA11y.role = "region";
			if (headerId) shellA11y.labelledby = { value: headerId, append: true };
		}
		rm.accessibilityState(control, shellA11y);
		rm.openEnd();

		AdvancedTablarRenderer.renderGrid(rm, control);

		rm.close("div");
	},

	/**
	 * Grid: the CSS-Grid container with the item cells, optional debug
	 * overlay, and the indicator overlay. Physical column / row counts swap
	 * when `rotation` is 90 or 270 so the CSS-grid track repeats match the
	 * visually laid-out grid. Carries `role=list`; cells carry
	 * `role=listitem` with `posinset` / `setsize` for screen-reader
	 * navigation.
	 */
	renderGrid(rm: RenderManager, control: AdvancedTablar): void {
		const items = control.getItems();
		const columns = control.getColumns();
		const rows = control.getRows();
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const gap = control.getGap();
		const rotation = control.getRotation();
		const isSharp = control.getCornerShape() === "Sharp";

		// For 90/270 rotation, swap physical rows and columns
		const isRotated = rotation === 90 || rotation === 270;
		const physicalCols = isRotated ? rows : columns;
		const physicalRows = isRotated ? columns : rows;

		rm.openStart("div");
		rm.class("ui5MiscUtilAdvancedTablar__grid");
		rm.accessibilityState({ role: "list" });
		rm.style("display", "grid");
		rm.style("grid-template-columns", `repeat(${physicalCols}, ${safeTrack(cellWidth)})`);
		rm.style("grid-template-rows", `repeat(${physicalRows}, ${safeTrack(cellHeight)})`);
		rm.style("gap", gap);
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
					rm.class("ui5MiscUtilAdvancedTablarDebugGrid__cell");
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
			// Clamp the visual footprint to the grid bounds so a misconfigured
			// item never paints past the explicit tracks (which would let CSS
			// Grid auto-create implicit tracks and let the cell visually
			// overflow). Clamping keeps the canvas tidy; the warning makes
			// the misconfiguration discoverable.
			let clampedColumnSpan = rotated.columnSpan;
			let clampedRowSpan = rotated.rowSpan;
			if (rotated.column + clampedColumnSpan - 1 > physicalCols) {
				clampedColumnSpan = Math.max(1, physicalCols - rotated.column + 1);
			}
			if (rotated.row + clampedRowSpan - 1 > physicalRows) {
				clampedRowSpan = Math.max(1, physicalRows - rotated.row + 1);
			}
			if (clampedColumnSpan !== rotated.columnSpan || clampedRowSpan !== rotated.rowSpan) {
				const itemRotationNote = item.getRotation()
					? `, item rotation ${item.getRotation()}°`
					: "";
				const controlRotationNote = rotation ? `, control rotation ${rotation}°` : "";
				Log.warning(
					`AdvancedTablar: rendered span clamped for item '${item.getKey()}'. ` +
						`The item is anchored at (column ${item.getColumn()}, row ${item.getRow()}) with spans ${item.getColumnSpan()}x${item.getRowSpan()}${itemRotationNote}${controlRotationNote}, which does not fit inside the ${columns}x${rows} grid. ` +
						`To keep the layout within the explicit tracks, the cell is rendered at the largest fitting span ${clampedColumnSpan}x${clampedRowSpan}. ` +
						`The item's columnSpan/rowSpan values are preserved unchanged, so this is not a data write. ` +
						`To resolve: shrink the item's columnSpan/rowSpan, grow the host's columns/rows, move the item to a position where its full span fits, or rotate it so the visual footprint fits.`,
					undefined,
					LOG_COMPONENT,
				);
			}

			rm.openStart("div", item);
			rm.attr("data-advancedtablar-key", item.getKey());
			rm.attr("data-advancedtablar-col", String(item.getColumn()));
			rm.attr("data-advancedtablar-row", String(item.getRow()));
			rm.attr("tabindex", itemIndex === focusedItemIndex ? "0" : "-1");
			// role=listitem with posinset/setsize. aria-label is not reliably
			// read on listitem across AT (see NVDA #10324), so state is
			// announced via a visually-hidden span inside the cell body and
			// title is the visible cell content. This keeps the accessible
			// name content-based, which is consistently honoured by AT.
			rm.accessibilityState(item, {
				role: "listitem",
				posinset: itemIndex + 1,
				setsize: items.length,
			});
			if (control.getDragDropEnabled()) {
				// WCAG 2.1.4 exception "active only on focus" applies: the
				// `R` rotation only fires when a cell has focus, so the
				// single-letter shortcut is conformant.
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
			rm.style("grid-column", `${rotated.column} / span ${clampedColumnSpan}`);
			rm.style("grid-row", `${rotated.row} / span ${clampedRowSpan}`);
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

			// Visually-hidden state text. Appended last so AT reads
			// "title, subtitle, state" (or "<custom content>, state").
			const state = item.getState();
			if (state) {
				rm.openStart("span");
				rm.class("ui5MiscUtilAdvancedTablarCell__a11yText");
				rm.openEnd();
				rm.text(state);
				rm.close("span");
			}

			const showResizeGrip =
				control.getResizeEnabled() && item.getResizable() && !item.getLocked();
			if (showResizeGrip) {
				rm.openStart("span");
				rm.class("ui5MiscUtilAdvancedTablarCell__resizeGrip");
				rm.attr("aria-hidden", "true");
				// data-attribute is what the AdvancedTablar pointer handler looks for
				// to disambiguate grip pointer-down from cell pointer-down.
				rm.attr("data-advancedtablar-resize-grip", "");
				rm.openEnd();
				rm.close("span");
			}

			rm.close("div");
		}

		AdvancedTablarRenderer.renderIndicatorOverlay(rm, control);

		rm.close("div"); // .ui5MiscUtilAdvancedTablar__grid
	},

	/**
	 * Renders the drop-indicator overlay as the grid's last child. The element
	 * is described empty; `AdvancedTablar` injects the active drop-indicator
	 * and swap-destination children at drag time and clears them on drag end.
	 * Grid-template and padding are synced from the grid's computed styles on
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
		// aria-hidden so AT does not traverse the indicator overlay when
		// walking the list. Drop-state transitions are announced via
		// `InvisibleMessage` (polite live region), so the on-screen
		// indicator text doubles up on the reading cursor otherwise.
		rm.attr("aria-hidden", "true");
		rm.openEnd();
		rm.close("div");
	},

	// --- private helpers ---

	/**
	 * Renders the header div using property-based content (title/subtitle).
	 * Applies the headerTextAlign value as an inline CSS custom property so the
	 * text-align rule in the LESS sheet picks it up.
	 */
	_renderHeaderProperties(rm: RenderManager, control: AdvancedTablar, title: string): void {
		const headerId = AdvancedTablarRenderer._headerId(control);
		const cssAlign = Renderer.getTextAlign(control.getHeaderTextAlign(), TextDirection.Inherit);
		rm.openStart("div");
		rm.attr("id", headerId);
		rm.class("ui5MiscUtilAdvancedTablar__header");
		rm.style("--ui5MiscUtilAdvancedTablar-headerAlign", cssAlign);
		rm.openEnd();
		rm.openStart("span");
		rm.class("ui5MiscUtilAdvancedTablar__title");
		rm.openEnd();
		rm.text(title);
		rm.close("span");
		const subtitle = control.getSubtitle();
		if (subtitle !== "") {
			rm.openStart("span");
			rm.class("ui5MiscUtilAdvancedTablar__subtitle");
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
	_renderHeaderAggregation(
		rm: RenderManager,
		control: AdvancedTablar,
		customHeader: Control[],
	): void {
		const headerId = AdvancedTablarRenderer._headerId(control);
		rm.openStart("div");
		rm.attr("id", headerId);
		rm.class("ui5MiscUtilAdvancedTablar__header");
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
	_headerId(control: AdvancedTablar): string {
		return `${control.getId()}-header`;
	},

	/**
	 * Returns the header id when a header will be rendered (either path), or
	 * null when no header is emitted. Used by renderShell to conditionally set
	 * aria-labelledby without ever pointing at a missing element.
	 */
	_headerIdIfPresent(control: AdvancedTablar): string | null {
		if (control.getHeader().length > 0) return AdvancedTablarRenderer._headerId(control);
		if (control.getTitle() !== "") return AdvancedTablarRenderer._headerId(control);
		return null;
	},
};

export default AdvancedTablarRenderer;
