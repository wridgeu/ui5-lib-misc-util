import type RenderManager from "sap/ui/core/RenderManager";
import type Control from "sap/ui/core/Control";
import LabelEnablement from "sap/ui/core/LabelEnablement";
import Log from "sap/base/Log";
import { getStateText, normalizeBuiltInState } from "../StateText";
import { getA11yHints, type A11yHint } from "../A11yHints";
import { toCssTextAlign } from "../TextAlign";
import { resizeGrowthSigns, rotateCoordinates } from "./CellGridHelper";
import type CellGrid from "./CellGrid";
import type CellGridItem from "./CellGridItem";

const LOG_COMPONENT = "ui5.misc.util.spatial.cellgrid.CellGrid";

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
 * Track geometry passed to `renderDebugGrid`. Exported so declaration emit
 * can name it in `CellGridRenderer`'s public method signature.
 *
 * @internal Renderer-internal; signature may change without a semver major bump.
 */
export interface DebugGridTracks {
	cols: number;
	rows: number;
	cellWidth: string;
	cellHeight: string;
	gap: string;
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
	item: CellGridItem,
	columns: number,
	rows: number,
	rotation: number,
	frame: "root" | "inner",
): { column: number; row: number; columnSpan: number; rowSpan: number } {
	const spans = item.getEffectiveSpans();
	const clampedColumn = Math.max(1, Math.min(item.getColumn(), columns));
	const clampedRow = Math.max(1, Math.min(item.getRow(), rows));
	let clampedColumnSpan = Math.max(1, spans.columnSpan);
	let clampedRowSpan = Math.max(1, spans.rowSpan);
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
		const outOfRangeNote =
			item.getColumn() <= 0 || item.getRow() <= 0
				? " (out-of-range position; positions are 1-based CSS grid lines; use the 'visible' property for an item that is not placed)"
				: "";
		Log.warning(
			`CellGrid: rendered position clamped for item '${item.getKey()}'${outOfRangeNote}. ` +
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
 * Exported so declaration emit can name it in `CellGridRenderer`'s methods.
 *
 * @internal Renderer-internal; signature may change without a semver major bump.
 */
export interface CellRenderContext {
	gap: string;
	isSharp: boolean;
	resizeEnabled: boolean;
	rotateEnabled: boolean;
	/**
	 * The single cell carrying the roving tabindex: the focused item in any
	 * frame, or the first root item while nothing has been focused yet, so
	 * a freshly mounted grid stays reachable by Tab.
	 */
	tabStop: CellGridItem | null;
	/** Currently selected item key (`CellGrid.selectedKey`), or `""` when none. */
	selectedKey: string;
}

/**
 * Layout values for one coordinate frame. The root frame is the control's
 * own grid and applies `rotation`; an inner frame is a container item's
 * grid, sized by its `innerColumns` / `innerRows`, and never rotates.
 * Exported so declaration emit can name it in `CellGridRenderer`'s methods.
 *
 * @internal Renderer-internal; signature may change without a semver major bump.
 */
export interface FrameRenderContext {
	frame: "root" | "inner";
	items: CellGridItem[];
	columns: number;
	rows: number;
	rotation: number;
}

/** Writes cell CSS modifier classes and selection/container attributes. */
function writeCellModifiers(
	rm: RenderManager,
	ctx: CellRenderContext,
	item: CellGridItem,
	isContainer: boolean,
): void {
	rm.class("ui5MiscUtilCellGridCell");
	if (ctx.selectedKey !== "" && item.getKey() === ctx.selectedKey) {
		rm.class("ui5MiscUtilCellGridCell--selected");
		rm.attr("aria-current", "true");
	}
	const state = item.getState();
	const stateSuffix = state ? normalizeBuiltInState(state) : "";
	if (stateSuffix) rm.class(`ui5MiscUtilCellGridCell--${stateSuffix}`);
	if (ctx.isSharp) rm.class("ui5MiscUtilCellGridCell--sharp");
	if (!item.getMovable()) rm.class("ui5MiscUtilCellGridCell--immovable");
	if (!item.getDisplaceable()) rm.class("ui5MiscUtilCellGridCell--nonDisplaceable");
	if (isContainer) {
		rm.class("ui5MiscUtilCellGridCell--container");
		rm.attr("data-cellgrid-child-count", String(item.getChildItemCount()));
	}
}

/** The cell's accessibility state; an opted-out cell points at its hint spans. */
function cellA11yState(
	itemIndex: number,
	setsize: number,
	hints: A11yHint[],
): Record<string, unknown> {
	const state: Record<string, unknown> = { role: "listitem", posinset: itemIndex + 1, setsize };
	if (hints.length) state.describedby = { value: hints.map((h) => h.id).join(" "), append: true };
	return state;
}

/**
 * Renderer for the CellGrid control.
 *
 * Emits a layout wrapper, an optional header block above the shell, the
 * bordered shell (carries the accent variant, and `role=region` when a
 * labelling source is present), and the list container (`role=list`)
 * holding cells, debug overlay, and indicator overlay.
 *
 * Extension points (all invoked via `this.*`, individually overridable when
 * a control subclass declares a partial `static renderer = { apiVersion: 4, ... }`;
 * UI5 derives it from `CellGridRenderer` via `Renderer.extend`):
 * `renderOuter`, `renderHeader`, `renderShell`, `renderGrid`,
 * `renderDebugGrid`, `renderItemCell`, `renderContainerBody`,
 * `renderInnerFrame`, `renderItemContent`, `renderTitleSubtitle`,
 * `renderA11yTexts`, `renderResizeGrip`, `renderIndicatorOverlay`.
 *
 * DOM structure (every element carries a control-relative id):
 *   #{id}                                .ui5MiscUtilCellGrid              layout wrapper, flex column
 *     #{id}-header (optional)            .ui5MiscUtilCellGrid__header      title + subtitle above shell
 *     #{id}-shell                        .ui5MiscUtilCellGrid__shell       bordered, accent variant (role=region when labelled)
 *       #{id}-grid                       .ui5MiscUtilCellGrid__grid        CSS grid, role=list
 *         #{id}-debugGrid (optional)     .ui5MiscUtilCellGridDebugGrid     debug overlay
 *         #{itemId}                      .ui5MiscUtilCellGridCell          item cells (role=listitem)
 *         #{id}-indicatorOverlay         .ui5MiscUtilCellGridIndicatorGrid drop-indicator overlay
 *           #{id}-dropIndicator          .ui5MiscUtilCellGridDropIndicator initially `--hidden`
 *
 * ARIA choice: `role=list` / `role=listitem` matches `sap.f.GridContainer`
 * and the APG list pattern. Grid pattern requires `grid > row > gridcell`
 * which does not model spanning items in a free-form CSS Grid layout;
 * list semantics are honest about "collection of independently interactive
 * tiles" and do not constrain interactive descendants.
 *
 * @namespace ui5.misc.util.spatial.cellgrid
 * @since 0.1.0
 */
const CellGridRenderer = {
	apiVersion: 4,

	render(rm: RenderManager, control: CellGrid): void {
		this.renderOuter(rm, control);
	},

	/**
	 * Outer wrapper: flex column that holds [header, shell]. The control's
	 * `width` / `height` properties (and smart-sizing `--fitWidth` / `--fitHeight`
	 * modifier classes) apply here so external layout still sees a single
	 * sized box. The shell inside carries the border, background, and
	 * padding; the grid inside the shell carries the actual CSS Grid.
	 */
	renderOuter(rm: RenderManager, control: CellGrid): void {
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
		// `--ui5MiscUtilCellGrid-width` / `-height` CSS custom properties
		// always win over these defaults.
		// Focusable by click and focus(), never a Tab stop: the cells carry the roving tabindex.
		rm.openStart("div", control).class("ui5MiscUtilCellGrid").attr("tabindex", "-1");
		const tooltip = control.getTooltip_AsString();
		if (tooltip) rm.attr("title", tooltip);
		if (isSharp) rm.class("ui5MiscUtilCellGrid--sharp");
		if (!isFlexibleTrack(cellWidth)) rm.class("ui5MiscUtilCellGrid--fitWidth");
		if (!isFlexibleTrack(cellHeight)) rm.class("ui5MiscUtilCellGrid--fitHeight");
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
	 * 2. `title` or `subtitle` is set -- renders property-based title/subtitle.
	 * 3. Both empty -- no header element emitted at all.
	 */
	renderHeader(rm: RenderManager, control: CellGrid): void {
		const customHeader = control.getHeader();
		if (customHeader.length > 0) {
			this._renderHeaderAggregation(rm, control, customHeader);
			return;
		}
		const title = control.getTitle();
		const subtitle = control.getSubtitle();
		if (title === "" && subtitle === "") {
			return;
		}
		this._renderHeaderProperties(rm, control, title, subtitle);
	},

	/**
	 * Shell: bordered container body. Carries the accent variant class and
	 * becomes `role=region` when at least one accessible-name source is
	 * present: the internal header id (from `title`, `subtitle`, or the
	 * `header` aggregation), the `ariaLabelledBy` association, or a Label whose
	 * `labelFor` targets the control. Without a label source the shell
	 * renders as a plain div, because an unnamed region landmark is an
	 * ARIA 1.2 / APG violation. The association and Label ids are merged in
	 * automatically via `rm.accessibilityState(control, …)`. Delegates list
	 * layout to `renderGrid`.
	 */
	renderShell(rm: RenderManager, control: CellGrid): void {
		const accent = control.getAccent();
		const isSharp = control.getCornerShape() === "Sharp";
		const headerId = this._headerIdIfPresent(control);
		const hasExternalLabel =
			control.getAriaLabelledBy().length > 0 ||
			LabelEnablement.getReferencingLabels(control).length > 0;

		rm.openStart("div", `${control.getId()}-shell`)
			.class("ui5MiscUtilCellGrid__shell")
			.class(`ui5MiscUtilCellGrid__shell--accent-${accent.toLowerCase()}`);
		if (isSharp) rm.class("ui5MiscUtilCellGrid__shell--sharp");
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
	renderGrid(rm: RenderManager, control: CellGrid): void {
		const rootItems = control._getRendererApi()._getVisibleItems();
		const columns = Math.max(1, control.getColumns());
		const rows = Math.max(1, control.getRows());
		const cellWidth = control.getCellWidth();
		const cellHeight = control.getCellHeight();
		const gap = control.getGap();
		const rotation = control.getRotation();
		const controlId = control.getId();

		const isRotated = rotation === 90 || rotation === 270;
		const physicalCols = isRotated ? rows : columns;
		const physicalRows = isRotated ? columns : rows;
		// Swap non-flexible track dimensions on 90/270 rotation so fixed rectangular
		// slots (e.g. 6rem x 4rem) preserve their physical aspect ratio. Skip swapping
		// when either track is flexible (e.g. default 1fr x 5rem) so 1fr is never moved
		// onto grid-template-rows inside an auto-height container.
		const swapFixedTracks =
			isRotated && !isFlexibleTrack(cellWidth) && !isFlexibleTrack(cellHeight);
		const physicalCellWidth = swapFixedTracks ? cellHeight : cellWidth;
		const physicalCellHeight = swapFixedTracks ? cellWidth : cellHeight;

		rm.openStart("div", `${controlId}-grid`)
			.class("ui5MiscUtilCellGrid__grid")
			.attr("data-cellgrid-grid", "root")
			.accessibilityState({ role: "list" })
			.style("display", "grid")
			.style("grid-template-columns", `repeat(${physicalCols}, ${safeTrack(physicalCellWidth)})`)
			.style("grid-template-rows", `repeat(${physicalRows}, ${safeTrack(physicalCellHeight)})`)
			.style("gap", gap)
			.openEnd();

		if (control.getShowDebugGrid()) {
			this.renderDebugGrid(rm, controlId, {
				cols: physicalCols,
				rows: physicalRows,
				cellWidth: physicalCellWidth,
				cellHeight: physicalCellHeight,
				gap,
			});
		}

		// Only root-frame items render here; a nested child renders inside
		// its parent's inner frame, reached through `renderContainerBody`.
		const cellContext: CellRenderContext = {
			gap,
			isSharp: control.getCornerShape() === "Sharp",
			resizeEnabled: control.getResizeEnabled(),
			rotateEnabled: control.getRotateEnabled(),
			tabStop: control._getRendererApi()._getFocusedItem() ?? rootItems[0] ?? null,
			selectedKey: control.getSelectedKey(),
		};
		const rootFrame: FrameRenderContext = {
			frame: "root",
			items: rootItems,
			columns,
			rows,
			rotation,
		};
		for (let itemIndex = 0; itemIndex < rootItems.length; itemIndex++) {
			this.renderItemCell(rm, cellContext, rootFrame, itemIndex);
		}

		this.renderIndicatorOverlay(rm, control);

		rm.close("div"); // .ui5MiscUtilCellGrid__grid
	},

	/**
	 * Debug grid overlay, in a separate stacking layer. Uses the same `safeTrack`
	 * wrap as the main grid so the overlay mirrors the real track layout
	 * (shrinking with the container instead of overflowing past it).
	 */
	renderDebugGrid(rm: RenderManager, controlId: string, tracks: DebugGridTracks): void {
		rm.openStart("div", `${controlId}-debugGrid`)
			.class("ui5MiscUtilCellGridDebugGrid")
			.attr("aria-hidden", "true")
			.style("grid-template-columns", `repeat(${tracks.cols}, ${safeTrack(tracks.cellWidth)})`)
			.style("grid-template-rows", `repeat(${tracks.rows}, ${safeTrack(tracks.cellHeight)})`)
			.style("gap", tracks.gap)
			.openEnd();
		for (let r = 1; r <= tracks.rows; r++) {
			for (let c = 1; c <= tracks.cols; c++) {
				rm.openStart("div", `${controlId}-debugCell-${c}-${r}`)
					.class("ui5MiscUtilCellGridDebugGrid__cell")
					.style("grid-column", String(c))
					.style("grid-row", String(r))
					.openEnd();
				rm.close("div");
			}
		}
		rm.close("div");
	},

	/**
	 * One cell.
	 *
	 * role=listitem with posinset/setsize. aria-label is not reliably read on
	 * listitem across AT (see NVDA #10324), so state is a visually-hidden span
	 * read as cell content; the accessible name comes from the tooltip.
	 */
	renderItemCell(
		rm: RenderManager,
		ctx: CellRenderContext,
		frameCtx: FrameRenderContext,
		itemIndex: number,
	): void {
		const { items, columns, rows, rotation } = frameCtx;
		const item = items[itemIndex];
		const isContainer = item.isContainer();
		const hints = getA11yHints(item, "CELLGRID");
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
			.attr("data-cellgrid-key", item.getKey())
			.attr("data-cellgrid-col", String(item.getColumn()))
			.attr("data-cellgrid-row", String(item.getRow()))
			.attr("tabindex", item === ctx.tabStop ? "0" : "-1")
			.accessibilityState(item, cellA11yState(itemIndex, items.length, hints));
		// WCAG 2.1.4 exception "active only on focus" applies: the
		// `R` rotation only fires when a cell has focus, so the
		// single-letter shortcut is conformant. Only advertised when rotation
		// is enabled on the grid and permitted on this item.
		if (ctx.rotateEnabled && item.getRotatable()) {
			rm.attr("aria-keyshortcuts", "r");
		}
		// Hover text for a label cut off by the ellipsis, or a nested cell too
		// small to show one. A listitem takes no name from its content, so this
		// also becomes the cell's accessible name.
		const tooltip = item.getTooltip_AsString();
		if (tooltip) rm.attr("title", tooltip);
		writeCellModifiers(rm, ctx, item, isContainer);
		rm.style("grid-column", `${rotated.column} / span ${rotated.columnSpan}`)
			.style("grid-row", `${rotated.row} / span ${rotated.rowSpan}`)
			.openEnd();

		if (isContainer) {
			this.renderContainerBody(rm, ctx, item);
		} else {
			this.renderItemContent(rm, item);
		}

		this.renderA11yTexts(rm, item, hints);

		if (ctx.resizeEnabled && item.getResizable()) {
			this.renderResizeGrip(rm, item, rotation);
		}

		rm.close("div");
	},

	/**
	 * A container item's body: an optional header strip carrying title /
	 * subtitle, then the inner CSS Grid holding its nested children. The
	 * `content` aggregation is ignored on containers and warns when populated.
	 */
	renderContainerBody(rm: RenderManager, ctx: CellRenderContext, item: CellGridItem): void {
		if (item.getContent().length > 0) {
			Log.warning(
				`CellGrid: item '${item.getKey()}' is a container (innerColumns=${item.getInnerColumns()}, innerRows=${item.getInnerRows()}) but has 'content' aggregation set. The content is ignored on containers; use innerColumns=1, innerRows=1 for atomic items with custom content.`,
				undefined,
				LOG_COMPONENT,
			);
		}

		if (item.getTitle() || item.getSubtitle()) {
			rm.openStart("div", `${item.getId()}-containerHeader`)
				.class("ui5MiscUtilCellGridCell__containerHeader")
				.openEnd();
			this.renderTitleSubtitle(rm, item);
			rm.close("div");
		}

		this.renderInnerFrame(rm, ctx, item);
	},

	/**
	 * The inner CSS-Grid frame of a container item: a `role=list` grid of the
	 * parent's `innerColumns` x `innerRows` cells inside the container's
	 * content box, one nested cell per nested child. Inner frames use `1fr`
	 * tracks rather than the control's `cellWidth` / `cellHeight` so they fill
	 * the space the parent cell already occupies.
	 */
	renderInnerFrame(rm: RenderManager, ctx: CellRenderContext, parent: CellGridItem): void {
		const innerCols = Math.max(1, parent.getInnerColumns());
		const innerRows = Math.max(1, parent.getInnerRows());
		const children = parent.getChildItems();

		rm.openStart("div", `${parent.getId()}-inner`)
			.class("ui5MiscUtilCellGridCell__inner")
			.attr("data-cellgrid-grid", "inner")
			.attr("data-cellgrid-parent-id", parent.getId())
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
			this.renderItemCell(rm, ctx, frameCtx, i);
		}

		rm.close("div");
	},

	/** Custom content when the item has any, otherwise the default title/subtitle. */
	renderItemContent(rm: RenderManager, item: CellGridItem): void {
		const content = item.getContent();
		if (content.length > 0) {
			for (const child of content) {
				rm.renderControl(child);
			}
			return;
		}
		this.renderTitleSubtitle(rm, item);
	},

	/** The item's `title` / `subtitle` spans, each emitted only when set. */
	renderTitleSubtitle(rm: RenderManager, item: CellGridItem): void {
		const title = item.getTitle();
		const subtitle = item.getSubtitle();
		if (title) {
			rm.openStart("span", `${item.getId()}-title`)
				.class("ui5MiscUtilCellGridCell__title")
				.openEnd();
			rm.text(title);
			rm.close("span");
		}
		if (subtitle) {
			rm.openStart("span", `${item.getId()}-subtitle`)
				.class("ui5MiscUtilCellGridCell__subtitle")
				.openEnd();
			rm.text(subtitle);
			rm.close("span");
		}
	},

	/**
	 * Visually-hidden texts, appended last so AT reads "title, subtitle, state"
	 * (or "<custom content>, state"). The opt-out hints are aria-hidden: they are
	 * delivered through the cell's aria-describedby, not as content.
	 */
	renderA11yTexts(rm: RenderManager, item: CellGridItem, hints: A11yHint[]): void {
		const state = item.getState().trim();
		const stateText = state ? getStateText(state) : "";
		if (stateText) {
			rm.openStart("span", `${item.getId()}-a11yState`)
				.class("ui5MiscUtilCellGridCell__a11yText")
				.openEnd();
			rm.text(stateText);
			rm.close("span");
		}
		for (const hint of hints) {
			rm.openStart("span", hint.id)
				.class("ui5MiscUtilCellGridCell__a11yText")
				.attr("aria-hidden", "true")
				.openEnd();
			rm.text(hint.text);
			rm.close("span");
		}
	},

	/**
	 * Corner resize grip for a resizable cell. The `data-cellgrid-resize-grip`
	 * attribute lets `CellGrid` disambiguate grip pointer-down from cell drag.
	 */
	renderResizeGrip(rm: RenderManager, item: CellGridItem, rotation: number): void {
		rm.openStart("span", `${item.getId()}-resizeGrip`)
			.class("ui5MiscUtilCellGridCell__resizeGrip")
			.class(`ui5MiscUtilCellGridCell__resizeGrip--${gripCorner(rotation)}`)
			.attr("aria-hidden", "true")
			.attr("draggable", "false")
			.attr("data-cellgrid-resize-grip", "")
			.openEnd();
		rm.close("span");
	},

	/**
	 * Renders the drop-indicator overlay as the grid's last child, with the
	 * primary drop-indicator emitted up front in `--hidden` state.
	 * `CellGridDropIndicator` toggles visibility, position, and text via
	 * `showIn` / `update` / `remove` without ever creating or removing the
	 * indicator DOM, so the element is always renderer-owned and survives
	 * apiVersion 4 in-place patching by construction. Swap-destination overlays
	 * remain dynamically created per displaced item; they are cleared explicitly
	 * in `remove` and on re-render. Grid-template and padding are synced from
	 * the grid's computed styles once per gesture session (re-synced after
	 * re-render, resize, or theme change) so the overlay tracks align 1:1 with
	 * the real grid.
	 *
	 * Exposed as a separate renderer method so subclasses can extend the
	 * overlay (e.g. add screen-reader affordances, structural wrappers) by
	 * overriding only this piece rather than the full `render` method.
	 *
	 * @param rm - the active render manager
	 * @param control - the `CellGrid` instance being rendered
	 */
	renderIndicatorOverlay(rm: RenderManager, control: CellGrid): void {
		const controlId = control.getId();
		// aria-hidden so AT does not traverse the overlay when walking the list.
		// Drop-state transitions are announced via `InvisibleMessage` (polite
		// live region); a duplicate on-screen indicator text would double up
		// on the reading cursor otherwise.
		rm.openStart("div", `${controlId}-indicatorOverlay`)
			.class("ui5MiscUtilCellGridIndicatorGrid")
			.attr("aria-hidden", "true")
			.openEnd();
		rm.openStart("div", `${controlId}-dropIndicator`)
			.class("ui5MiscUtilCellGridDropIndicator")
			.class("ui5MiscUtilCellGridDropIndicator--hidden")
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
	_renderHeaderProperties(
		rm: RenderManager,
		control: CellGrid,
		title: string,
		subtitle: string,
	): void {
		const headerId = `${control.getId()}-header`;
		const cssAlign = toCssTextAlign(control.getHeaderTextAlign());
		rm.openStart("div", headerId)
			.class("ui5MiscUtilCellGrid__header")
			.style("--ui5MiscUtilCellGrid-headerAlign", cssAlign)
			.openEnd();
		if (title !== "") {
			rm.openStart("span", `${headerId}-title`).class("ui5MiscUtilCellGrid__title").openEnd();
			rm.text(title);
			rm.close("span");
		}
		if (subtitle !== "") {
			rm.openStart("span", `${headerId}-subtitle`).class("ui5MiscUtilCellGrid__subtitle").openEnd();
			rm.text(subtitle);
			rm.close("span");
		}
		rm.close("div");
	},

	/**
	 * Renders the header div using consumer-supplied aggregation controls.
	 * No alignment style is applied; consumer controls manage their own alignment.
	 */
	_renderHeaderAggregation(rm: RenderManager, control: CellGrid, customHeader: Control[]): void {
		rm.openStart("div", `${control.getId()}-header`).class("ui5MiscUtilCellGrid__header").openEnd();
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
	_headerIdIfPresent(control: CellGrid): string | null {
		if (
			control.getHeader().length === 0 &&
			control.getTitle() === "" &&
			control.getSubtitle() === ""
		) {
			return null;
		}
		return `${control.getId()}-header`;
	},
};

export default CellGridRenderer;
