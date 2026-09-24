import type RenderManager from "sap/ui/core/RenderManager";
import type Control from "sap/ui/core/Control";
import LabelEnablement from "sap/ui/core/LabelEnablement";
import Renderer from "sap/ui/core/Renderer";
import { TextDirection } from "sap/ui/core/library";
import Log from "sap/base/Log";
import { resizeGrowthSigns, rotateCoordinates } from "./AdvancedTablarGridHelper";
import type AdvancedTablar from "./AdvancedTablar";
import type AdvancedTablarItem from "./AdvancedTablarItem";

const LOG_COMPONENT = "ui5.misc.util.gridvis.advancedtablar.AdvancedTablar";

/**
 * The cell corner a resize grip belongs on, as a class-name suffix.
 *
 * The inline half is flow-relative (`start` / `end`) rather than physical, so
 * the stylesheet resolves it against the page direction and the grip follows
 * the grid's own mirroring under RTL. {@link resizeGrowthSigns} is therefore
 * asked for the unmirrored signs: folding RTL in here as well would flip the
 * grip twice.
 */
function gripCorner(rotation: number): string {
	const signs = resizeGrowthSigns(rotation, false);
	return `${signs.x > 0 ? "end" : "start"}${signs.y > 0 ? "Bottom" : "Top"}`;
}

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
 * `minmax()` or `fit-content()` themselves. The effect:
 *  - When the container is large enough, tracks size to the declared value
 *    (e.g. `8rem` → tracks are exactly `8rem`).
 *  - When the container is too small to fit the sum of tracks + gaps,
 *    tracks shrink proportionally instead of overflowing.
 * `minmax(0, 1fr)` is equivalent to `1fr`; `minmax(0, auto)` is equivalent to
 * `auto`, so the wrap is a no-op for flexible / content-driven tracks.
 * `fit-content()` is not a valid `minmax()` argument, and wrapping it would
 * make the browser drop the whole grid-template declaration.
 */
function safeTrack(value: string): string {
	return /minmax|fit-content/.test(value) ? value : `minmax(0, ${value})`;
}

/**
 * Debug grid overlay, in a separate stacking layer. Uses the same `safeTrack`
 * wrap as the main grid so the overlay mirrors the real track layout
 * (shrinking with the container instead of overflowing past it).
 */
function renderDebugGrid(
	rm: RenderManager,
	controlId: string,
	tracks: { cols: number; rows: number; cellWidth: string; cellHeight: string; gap: string },
): void {
	rm.openStart("div", `${controlId}-debugGrid`)
		.class("ui5MiscUtilAdvancedTablarDebugGrid")
		.style("grid-template-columns", `repeat(${tracks.cols}, ${safeTrack(tracks.cellWidth)})`)
		.style("grid-template-rows", `repeat(${tracks.rows}, ${safeTrack(tracks.cellHeight)})`)
		.style("gap", tracks.gap)
		.openEnd();
	for (let r = 1; r <= tracks.rows; r++) {
		for (let c = 1; c <= tracks.cols; c++) {
			rm.openStart("div", `${controlId}-debugCell-${c}-${r}`)
				.class("ui5MiscUtilAdvancedTablarDebugGrid__cell")
				.style("grid-column", String(c))
				.style("grid-row", String(r))
				.openEnd();
			rm.close("div");
		}
	}
	rm.close("div");
}

/**
 * Clamps an item's visual anchor and footprint to the grid bounds so a
 * misconfigured item never paints past the explicit tracks (which would let
 * CSS Grid auto-create implicit tracks and let the cell visually overflow).
 * The anchor needs clamping in its own right: an item whose `column` / `row`
 * already sits past the frame's track count lands in an implicit track with
 * its span untouched. Clamping keeps the canvas tidy; the warning makes the
 * misconfiguration discoverable. It runs on logical values before rotating:
 * under control rotation an overflow past the logical end maps to a physical
 * start <= 0, which a physical-space check would miss. Item data is left
 * unchanged; only the rendered rectangle is reduced.
 */
function clampItemRect(
	item: AdvancedTablarItem,
	columns: number,
	rows: number,
	rotation: number,
	frame: "root" | "inner",
): { column: number; row: number; columnSpan: number; rowSpan: number } {
	const spans = item.getEffectiveSpans();
	// Clamped at both ends: the low end is the grammar break
	// `warnOnOutOfRangePosition` reports, not merely a small number.
	const clampedColumn = Math.max(1, Math.min(item.getColumn(), columns));
	const clampedRow = Math.max(1, Math.min(item.getRow(), rows));
	let clampedColumnSpan = spans.columnSpan;
	let clampedRowSpan = spans.rowSpan;
	if (clampedColumn + clampedColumnSpan - 1 > columns) {
		clampedColumnSpan = Math.max(1, columns - clampedColumn + 1);
	}
	if (clampedRow + clampedRowSpan - 1 > rows) {
		clampedRowSpan = Math.max(1, rows - clampedRow + 1);
	}
	if (
		clampedColumn !== item.getColumn() ||
		clampedRow !== item.getRow() ||
		clampedColumnSpan !== spans.columnSpan ||
		clampedRowSpan !== spans.rowSpan
	) {
		const itemRotationNote = item.getRotation() ? `, item rotation ${item.getRotation()}°` : "";
		const controlRotationNote = rotation ? `, control rotation ${rotation}°` : "";
		Log.warning(
			`AdvancedTablar: rendered position clamped for item '${item.getKey()}'. ` +
				`The item is anchored at (column ${item.getColumn()}, row ${item.getRow()}) with spans ${item.getColumnSpan()}x${item.getRowSpan()}${itemRotationNote}${controlRotationNote}, which does not fit inside the ${columns}x${rows} ${frame} frame. ` +
				`To keep the layout within the explicit tracks, the cell is rendered at (column ${clampedColumn}, row ${clampedRow}) with the largest fitting span ${clampedColumnSpan}x${clampedRowSpan}. ` +
				`The item's column/row/columnSpan/rowSpan values are preserved unchanged, so this is not a data write. ` +
				`To resolve: shrink the item's columnSpan/rowSpan, grow the host's columns/rows or innerColumns/innerRows, move the item to a position where its full span fits, or rotate it so the visual footprint fits.`,
			undefined,
			LOG_COMPONENT,
		);
	}
	return {
		column: clampedColumn,
		row: clampedRow,
		columnSpan: clampedColumnSpan,
		rowSpan: clampedRowSpan,
	};
}

/**
 * Control-level values that cannot change inside a single render pass,
 * read once in `renderGrid` instead of per item. Shared by every frame.
 */
interface CellRenderContext {
	gap: string;
	isSharp: boolean;
	resizeEnabled: boolean;
	/**
	 * The single cell carrying the roving tabindex: the focused item in any
	 * frame, or the first root item while nothing has been focused yet, so
	 * a freshly mounted grid stays reachable by Tab.
	 */
	tabStop: AdvancedTablarItem | null;
}

/**
 * Layout values for one coordinate frame. The root frame is the control's
 * own grid and applies `rotation`; an inner frame is a container item's
 * grid, sized by its `innerColumns` / `innerRows`, and never rotates.
 */
interface FrameRenderContext {
	frame: "root" | "inner";
	items: AdvancedTablarItem[];
	columns: number;
	rows: number;
	rotation: number;
}

/**
 * Warns when a rendered item sits at or below the first grid line of its
 * frame. `grid-column: 0` is not valid CSS grammar and a negative line
 * counts from the far edge, so either silently renders somewhere the data
 * did not ask for.
 *
 * A bound `null` position never reaches here: `validateProperty` already
 * turned it into the property default. Keeping an unplaced item off the
 * grid is what `present` is for, and a non-present item does not reach
 * this renderer at all.
 */
function warnOnOutOfRangePosition(item: AdvancedTablarItem): void {
	if (item.getColumn() > 0 && item.getRow() > 0) return;
	Log.warning(
		`AdvancedTablar: item '${item.getKey()}' has an out-of-range position (column=${item.getColumn()}, row=${item.getRow()}). Positions are 1-based CSS grid lines; use the 'present' property for an item that is not placed.`,
		undefined,
		LOG_COMPONENT,
	);
}

/**
 * One cell.
 *
 * role=listitem with posinset/setsize. aria-label is not reliably read on
 * listitem across AT (see NVDA #10324), so state is announced via a
 * visually-hidden span inside the cell body and title is the visible cell
 * content. This keeps the accessible name content-based, which is
 * consistently honoured by AT.
 */
function renderItemCell(
	rm: RenderManager,
	ctx: CellRenderContext,
	frameCtx: FrameRenderContext,
	itemIndex: number,
): void {
	const { items, columns, rows, rotation } = frameCtx;
	const item = items[itemIndex];
	warnOnOutOfRangePosition(item);
	const isContainer = item.isContainer();
	const clamped = clampItemRect(item, columns, rows, rotation, frameCtx.frame);
	const rotated = rotateCoordinates(
		clamped.column,
		clamped.row,
		clamped.columnSpan,
		clamped.rowSpan,
		columns,
		rows,
		rotation,
	);

	rm.openStart("div", item)
		.attr("data-advancedtablar-key", item.getKey())
		.attr("data-advancedtablar-col", String(item.getColumn()))
		.attr("data-advancedtablar-row", String(item.getRow()))
		.attr("tabindex", item === ctx.tabStop ? "0" : "-1")
		.accessibilityState(item, {
			role: "listitem",
			posinset: itemIndex + 1,
			setsize: items.length,
		});
	// WCAG 2.1.4 exception "active only on focus" applies: the
	// `R` rotation only fires when a cell has focus, so the
	// single-letter shortcut is conformant. Rotation is root-frame
	// only, so a nested cell must not advertise it.
	if (frameCtx.frame === "root") rm.attr("aria-keyshortcuts", "r");
	rm.class("ui5MiscUtilAdvancedTablarCell");
	if (item.getState()) rm.class(`ui5MiscUtilAdvancedTablarCell--${item.getState()}`);
	if (ctx.isSharp) rm.class("ui5MiscUtilAdvancedTablarCell--sharp");
	if (item.getLocked()) rm.class("ui5MiscUtilAdvancedTablarCell--locked");
	if (isContainer) {
		rm.class("ui5MiscUtilAdvancedTablarCell--container");
		rm.attr("data-stack-child-count", String(item.getStackChildCount()));
	}
	rm.style("grid-column", `${rotated.column} / span ${rotated.columnSpan}`)
		.style("grid-row", `${rotated.row} / span ${rotated.rowSpan}`)
		.openEnd();

	if (isContainer) {
		renderContainerBody(rm, ctx, item);
	} else {
		renderItemBody(rm, item);
	}

	// Visually-hidden state text. Appended last so AT reads
	// "title, subtitle, state" (or "<custom content>, state").
	const state = item.getState();
	if (state) {
		rm.openStart("span", `${item.getId()}-a11yState`)
			.class("ui5MiscUtilAdvancedTablarCell__a11yText")
			.openEnd();
		rm.text(state);
		rm.close("span");
	}

	// Root frame only, matching the keyboard path: `onsapspacemodifiers`
	// refuses resize from a nested cell, and the pointer path validates the
	// proposal against the root grid's dimensions and occupants.
	if (
		frameCtx.frame === "root" &&
		ctx.resizeEnabled &&
		item.getResizable() &&
		!item.getLocked()
	) {
		// data-attribute is what the AdvancedTablar pointer handler looks
		// for to disambiguate grip pointer-down from cell pointer-down.
		// The corner modifier keeps the grip on the edges a resize actually
		// moves; the inline half is flow-relative, so RTL flips it in CSS.
		rm.openStart("span", `${item.getId()}-resizeGrip`)
			.class("ui5MiscUtilAdvancedTablarCell__resizeGrip")
			.class(`ui5MiscUtilAdvancedTablarCell__resizeGrip--${gripCorner(rotation)}`)
			.attr("aria-hidden", "true")
			.attr("data-advancedtablar-resize-grip", "")
			.openEnd();
		rm.close("span");
	}

	rm.close("div");
}

/**
 * A container item's body: an optional header strip carrying title /
 * subtitle, then the inner CSS Grid holding its stacked children. The
 * `content` aggregation is ignored on containers and warns when populated.
 */
function renderContainerBody(
	rm: RenderManager,
	ctx: CellRenderContext,
	item: AdvancedTablarItem,
): void {
	if (item.getContent().length > 0) {
		Log.warning(
			`AdvancedTablar: item '${item.getKey()}' is a container (innerColumns=${item.getInnerColumns()}, innerRows=${item.getInnerRows()}) but has 'content' aggregation set. The content is ignored on containers; use innerColumns=1, innerRows=1 for atomic items with custom content.`,
			undefined,
			LOG_COMPONENT,
		);
	}

	if (item.getTitle() || item.getSubtitle()) {
		rm.openStart("div", `${item.getId()}-containerHeader`)
			.class("ui5MiscUtilAdvancedTablarCell__containerHeader")
			.openEnd();
		renderTitleSubtitle(rm, item);
		rm.close("div");
	}

	renderInnerFrame(rm, ctx, item);
}

/**
 * The inner CSS-Grid frame of a container item: a `role=list` grid of the
 * parent's `innerColumns` x `innerRows` cells inside the container's
 * content box, one nested cell per stacked child. Inner frames use `1fr`
 * tracks rather than the control's `cellWidth` / `cellHeight` so they fill
 * the space the parent cell already occupies.
 */
function renderInnerFrame(
	rm: RenderManager,
	ctx: CellRenderContext,
	parent: AdvancedTablarItem,
): void {
	const innerCols = parent.getInnerColumns();
	const innerRows = parent.getInnerRows();
	const children = parent.getStackChildren();

	rm.openStart("div", `${parent.getId()}-inner`)
		.class("ui5MiscUtilAdvancedTablarCell__inner")
		.attr("data-advancedtablar-grid", "inner")
		.attr("data-advancedtablar-parent-id", parent.getId())
		.accessibilityState({ role: "list" })
		.style("display", "grid")
		.style("grid-template-columns", `repeat(${innerCols}, minmax(0, 1fr))`)
		.style("grid-template-rows", `repeat(${innerRows}, minmax(0, 1fr))`)
		.style("gap", ctx.gap)
		.openEnd();

	const frameCtx: FrameRenderContext = {
		frame: "inner",
		items: children,
		columns: innerCols,
		rows: innerRows,
		rotation: 0,
	};
	for (let i = 0; i < children.length; i++) {
		renderItemCell(rm, ctx, frameCtx, i);
	}

	rm.close("div");
}

/** Custom content when the item has any, otherwise the default title/subtitle. */
function renderItemBody(rm: RenderManager, item: AdvancedTablarItem): void {
	const content = item.getContent();
	if (content.length > 0) {
		for (const child of content) {
			rm.renderControl(child);
		}
		return;
	}
	renderTitleSubtitle(rm, item);
}

/** The item's `title` / `subtitle` spans, each emitted only when set. */
function renderTitleSubtitle(rm: RenderManager, item: AdvancedTablarItem): void {
	const title = item.getTitle();
	const subtitle = item.getSubtitle();
	if (title) {
		rm.openStart("span", `${item.getId()}-title`)
			.class("ui5MiscUtilAdvancedTablarCell__title")
			.openEnd();
		rm.text(title);
		rm.close("span");
	}
	if (subtitle) {
		rm.openStart("span", `${item.getId()}-subtitle`)
			.class("ui5MiscUtilAdvancedTablarCell__subtitle")
			.openEnd();
		rm.text(subtitle);
		rm.close("span");
	}
}

/**
 * Renderer for the AdvancedTablar control.
 *
 * Emits a layout wrapper, an optional header block above the shell, the
 * bordered shell (carries the design variant, and `role=region` when a
 * labelling source is present), and the list container (`role=list`)
 * holding cells, debug overlay, and indicator overlay.
 *
 * DOM structure (every element carries a control-relative id):
 *   #{id}                                .ui5MiscUtilAdvancedTablar              layout wrapper, flex column
 *     #{id}-header (optional)            .ui5MiscUtilAdvancedTablar__header      title + subtitle above shell
 *     #{id}-shell                        .ui5MiscUtilAdvancedTablar__shell       bordered, design variant (role=region when labelled)
 *       #{id}-grid                       .ui5MiscUtilAdvancedTablar__grid        CSS grid, role=list
 *         #{id}-debugGrid (optional)     .ui5MiscUtilAdvancedTablarDebugGrid     debug overlay
 *         #{itemId}                      .ui5MiscUtilAdvancedTablarCell          item cells (role=listitem)
 *         #{id}-indicatorOverlay         .ui5MiscUtilAdvancedTablarIndicatorGrid drop-indicator overlay
 *           #{id}-dropIndicator          .ui5MiscUtilAdvancedTablarDropIndicator initially `--hidden`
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
		this.renderOuter(rm, control);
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

		// Smart sizing default: when cell tracks are fixed-unit (`rem`, `px`,
		// etc.) the grid has an intrinsic size, so mark the root so CSS can
		// apply `fit-content`. When tracks are flexible (`1fr`, `50%`) they
		// need a parent-supplied width to flex against, so keep block
		// stretching. The `width` / `height` properties and the
		// `--ui5MiscUtilAdvancedTablar-width` / `-height` CSS custom properties
		// always win over these defaults.
		rm.openStart("div", control).class("ui5MiscUtilAdvancedTablar");
		if (isSharp) rm.class("ui5MiscUtilAdvancedTablar--sharp");
		if (!isFlexibleTrack(cellWidth)) rm.class("ui5MiscUtilAdvancedTablar--fitWidth");
		if (!isFlexibleTrack(cellHeight)) rm.class("ui5MiscUtilAdvancedTablar--fitHeight");
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
		rm.openEnd();

		this.renderHeader(rm, control);
		this.renderShell(rm, control);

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
			this._renderHeaderAggregation(rm, control, customHeader);
			return;
		}
		const title = control.getTitle();
		if (title === "") {
			return;
		}
		this._renderHeaderProperties(rm, control, title);
	},

	/**
	 * Shell: bordered container body. Carries the design variant class and
	 * becomes `role=region` when at least one accessible-name source is
	 * present: the internal header id (from `title` or the `header`
	 * aggregation), the `ariaLabelledBy` association, or a Label whose
	 * `labelFor` targets the control. Without a label source the shell
	 * renders as a plain div, because an unnamed region landmark is an
	 * ARIA 1.2 / APG violation. The association and Label ids are merged in
	 * automatically via `rm.accessibilityState(control, …)`. Delegates list
	 * layout to `renderGrid`.
	 */
	renderShell(rm: RenderManager, control: AdvancedTablar): void {
		const design = control.getDesign();
		const isSharp = control.getCornerShape() === "Sharp";
		const headerId = this._headerIdIfPresent(control);
		const hasExternalLabel =
			control.getAriaLabelledBy().length > 0 ||
			LabelEnablement.getReferencingLabels(control).length > 0;

		rm.openStart("div", `${control.getId()}-shell`)
			.class("ui5MiscUtilAdvancedTablar__shell")
			.class(`ui5MiscUtilAdvancedTablar__shell--design-${design.toLowerCase()}`);
		if (isSharp) rm.class("ui5MiscUtilAdvancedTablar__shell--sharp");
		const shellA11y: Record<string, unknown> = {};
		if (headerId || hasExternalLabel) {
			shellA11y.role = "region";
			if (headerId) shellA11y.labelledby = { value: headerId, append: true };
		}
		rm.accessibilityState(control, shellA11y);
		rm.openEnd();

		this.renderGrid(rm, control);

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
		const rootItems = control._getRendererApi()._getVisibleItems();
		const columns = control.getColumns();
		const rows = control.getRows();
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const gap = control.getGap();
		const rotation = control.getRotation();
		const controlId = control.getId();

		// For 90/270 rotation, swap physical rows and columns
		const isRotated = rotation === 90 || rotation === 270;
		const physicalCols = isRotated ? rows : columns;
		const physicalRows = isRotated ? columns : rows;

		rm.openStart("div", `${controlId}-grid`)
			.class("ui5MiscUtilAdvancedTablar__grid")
			.attr("data-advancedtablar-grid", "root")
			.accessibilityState({ role: "list" })
			.style("display", "grid")
			.style("grid-template-columns", `repeat(${physicalCols}, ${safeTrack(cellWidth)})`)
			.style("grid-template-rows", `repeat(${physicalRows}, ${safeTrack(cellHeight)})`)
			.style("gap", gap)
			.openEnd();

		if (control.getShowGrid()) {
			renderDebugGrid(rm, controlId, {
				cols: physicalCols,
				rows: physicalRows,
				cellWidth,
				cellHeight,
				gap,
			});
		}

		// Only root-frame items render here; a stacked child renders inside
		// its parent's inner frame, reached through `renderContainerBody`.
		const cellContext: CellRenderContext = {
			gap: control.getGap(),
			isSharp: control.getCornerShape() === "Sharp",
			resizeEnabled: control.getResizeEnabled(),
			tabStop: control._getRendererApi()._getFocusedItem() ?? rootItems[0] ?? null,
		};
		const rootFrame: FrameRenderContext = {
			frame: "root",
			items: rootItems,
			columns,
			rows,
			rotation,
		};
		for (let itemIndex = 0; itemIndex < rootItems.length; itemIndex++) {
			renderItemCell(rm, cellContext, rootFrame, itemIndex);
		}

		this.renderIndicatorOverlay(rm, control);

		rm.close("div"); // .ui5MiscUtilAdvancedTablar__grid
	},

	/**
	 * Renders the drop-indicator overlay as the grid's last child, with the
	 * primary drop-indicator emitted up front in `--hidden` state.
	 * `AdvancedTablar` toggles visibility, position, and text via
	 * `_updateDropIndicator` / `_removeDropIndicator` without ever creating or
	 * removing the indicator DOM, so the element is always renderer-owned and
	 * survives apiVersion 4 in-place patching by construction. Swap-destination
	 * overlays remain dynamically created per displaced item; they are cleared
	 * explicitly in `_removeDropIndicator` and on re-render. Grid-template and
	 * padding are synced from the grid's computed styles on every indicator
	 * update (`_resolveDropIndicatorEl`) so the overlay tracks align 1:1 with
	 * the real grid.
	 *
	 * Exposed as a separate renderer method so subclasses can extend the
	 * overlay (e.g. add screen-reader affordances, structural wrappers) by
	 * overriding only this piece rather than the full `render` method.
	 *
	 * @param rm - the active render manager
	 * @param control - the `AdvancedTablar` instance being rendered
	 */
	renderIndicatorOverlay(rm: RenderManager, control: AdvancedTablar): void {
		const controlId = control.getId();
		// aria-hidden so AT does not traverse the overlay when walking the list.
		// Drop-state transitions are announced via `InvisibleMessage` (polite
		// live region); a duplicate on-screen indicator text would double up
		// on the reading cursor otherwise.
		rm.openStart("div", `${controlId}-indicatorOverlay`)
			.class("ui5MiscUtilAdvancedTablarIndicatorGrid")
			.attr("aria-hidden", "true")
			.openEnd();
		rm.openStart("div", `${controlId}-dropIndicator`)
			.class("ui5MiscUtilAdvancedTablarDropIndicator")
			.class("ui5MiscUtilAdvancedTablarDropIndicator--hidden")
			.openEnd();
		rm.close("div");
		rm.close("div");
	},

	// --- private helpers ---

	/**
	 * Renders the header div using property-based content (title/subtitle).
	 * Applies the headerTextAlign value as an inline CSS custom property so the
	 * text-align rule in the LESS sheet picks it up.
	 */
	_renderHeaderProperties(rm: RenderManager, control: AdvancedTablar, title: string): void {
		const headerId = `${control.getId()}-header`;
		const cssAlign = Renderer.getTextAlign(control.getHeaderTextAlign(), TextDirection.Inherit);
		rm.openStart("div", headerId)
			.class("ui5MiscUtilAdvancedTablar__header")
			.style("--ui5MiscUtilAdvancedTablar-headerAlign", cssAlign)
			.openEnd();
		rm.openStart("span", `${headerId}-title`)
			.class("ui5MiscUtilAdvancedTablar__title")
			.openEnd();
		rm.text(title);
		rm.close("span");
		const subtitle = control.getSubtitle();
		if (subtitle !== "") {
			rm.openStart("span", `${headerId}-subtitle`)
				.class("ui5MiscUtilAdvancedTablar__subtitle")
				.openEnd();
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
		rm.openStart("div", `${control.getId()}-header`)
			.class("ui5MiscUtilAdvancedTablar__header")
			.openEnd();
		for (const child of customHeader) {
			rm.renderControl(child);
		}
		rm.close("div");
	},

	/**
	 * Returns the header id (`<controlId>-header`) when a header will be
	 * rendered (either path), or `null` when no header is emitted. Used by
	 * `renderShell` to set `aria-labelledby` only when a referenceable
	 * element will exist.
	 */
	_headerIdIfPresent(control: AdvancedTablar): string | null {
		if (control.getHeader().length === 0 && control.getTitle() === "") return null;
		return `${control.getId()}-header`;
	},
};

export default AdvancedTablarRenderer;
