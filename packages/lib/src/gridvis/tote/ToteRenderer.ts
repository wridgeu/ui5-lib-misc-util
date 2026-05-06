import type RenderManager from "sap/ui/core/RenderManager";
import type Control from "sap/ui/core/Control";
import Renderer from "sap/ui/core/Renderer";
import { TextDirection } from "sap/ui/core/library";
import Log from "sap/base/Log";
import { applyStartCorner, checkCollision, clampSpan, parseLogPos } from "./ToteGridHelper";
import type Tote from "./Tote";
import type ToteSegment from "./ToteSegment";

export interface PlacedRect {
	col: number;
	row: number;
	columnSpan: number;
	rowSpan: number;
	segment: ToteSegment;
	visualCol: number;
	visualRow: number;
}

const LOG_COMPONENT = "ui5.misc.util.gridvis.tote.Tote";

/**
 * Renderer for the `Tote` control.
 *
 * Emits a layout wrapper, an optional header block above the shell, the
 * bordered shell (carries `role=region` when a labelling source is
 * present), the list container (`role=list`), and the grid body
 * (segment cells as `role=listitem` plus `aria-hidden` empty placeholders).
 *
 * DOM structure (every element carries a control-relative id):
 *   #{id}                                .ui5MiscUtilTote                layout wrapper, no border/background
 *     #{id}-header (optional)            .ui5MiscUtilTote__header        title + subtitle above shell
 *     #{id}-shell                        .ui5MiscUtilTote__shell         bordered container (role=region when labelled)
 *       #{id}-grid                       .ui5MiscUtilTote__grid          CSS grid, role=list
 *         #{segmentId}                   .ui5MiscUtilToteSegment         segment cells (role=listitem)
 *         #{id}-emptyCell-{c}-{r}        .ui5MiscUtilToteSegment--empty  empty placeholder cells
 *
 * ARIA choice: `role=list` / `role=listitem` matches `sap.f.GridContainer`
 * and the APG list pattern. Grid pattern requires `grid > row > gridcell`
 * which does not model spanning segments in a free-form CSS Grid layout.
 * Empty placeholder cells are marked `aria-hidden` so they do not clutter
 * the AT reading order; only populated segments count toward
 * `posinset` / `setsize`.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.1.0
 */
const ToteRenderer = {
	apiVersion: 4,

	render(rm: RenderManager, control: Tote): void {
		ToteRenderer.renderOuter(rm, control);
	},

	/**
	 * Outer wrapper: layout flex container that holds [header, shell].
	 * Applies the --sharp modifier class when cornerShape is Sharp, and
	 * forwards the `width` / `height` properties as inline styles so
	 * consumers can size the Tote without wrapping it in a sized box.
	 */
	renderOuter(rm: RenderManager, control: Tote): void {
		rm.openStart("div", control).class("ui5MiscUtilTote");
		if (control.getCornerShape() === "Sharp") rm.class("ui5MiscUtilTote--sharp");
		const width = control.getWidth();
		if (width) rm.style("width", width);
		const height = control.getHeight();
		if (height) rm.style("height", height);
		rm.openEnd();

		ToteRenderer.renderHeader(rm, control);
		ToteRenderer.renderShell(rm, control);

		rm.close("div");
	},

	/**
	 * Header: routes between three paths:
	 * 1. `header` aggregation is non-empty -- renders consumer controls.
	 * 2. `title` is set -- renders property-based title/subtitle.
	 * 3. Both empty -- no header element emitted at all.
	 */
	renderHeader(rm: RenderManager, control: Tote): void {
		const customHeader = control.getHeader();
		if (customHeader.length > 0) {
			ToteRenderer._renderHeaderAggregation(rm, control, customHeader);
			return;
		}
		const title = control.getTitle();
		if (title === "") {
			return;
		}
		ToteRenderer._renderHeaderProperties(rm, control, title);
	},

	/**
	 * Shell: bordered container body. Becomes `role=region` when at least
	 * one accessible-name source is present: the internal header id (from
	 * `title` or the `header` aggregation) or the `ariaLabelledBy`
	 * association. Without a label source the shell renders as a plain
	 * div, because an unnamed region landmark is an ARIA 1.2 / APG
	 * violation. The association ids are merged in automatically via
	 * `rm.accessibilityState(control, …)` when the role is set; the
	 * internal header id is appended via `{ value, append: true }` so
	 * both sources survive into the final `aria-labelledby` attribute.
	 * Delegates list layout to renderGrid.
	 */
	renderShell(rm: RenderManager, control: Tote): void {
		const headerId = ToteRenderer._headerIdIfPresent(control);
		const hasExternalLabel = control.getAriaLabelledBy().length > 0;
		rm.openStart("div", `${control.getId()}-shell`).class("ui5MiscUtilTote__shell");
		if (control.getCornerShape() === "Sharp") rm.class("ui5MiscUtilTote__shell--sharp");
		const shellA11y: Record<string, unknown> = {};
		if (headerId || hasExternalLabel) {
			shellA11y.role = "region";
			if (headerId) shellA11y.labelledby = { value: headerId, append: true };
		}
		rm.accessibilityState(control, shellA11y).openEnd();

		ToteRenderer.renderGrid(rm, control);

		rm.close("div");
	},

	/**
	 * Grid: CSS-Grid container (`role=list`) holding all segment cells
	 * (`role=listitem`) plus empty placeholders (aria-hidden). Handles
	 * logPos parsing, span clamping, collision detection, startCorner
	 * mirroring, and occupancy tracking.
	 */
	renderGrid(rm: RenderManager, control: Tote): void {
		const columns = control.getColumns();
		const rows = control.getRows();
		const startCorner = control.getStartCorner();
		const selectedKey = control.getSelectedKey();
		const isSharp = control.getCornerShape() === "Sharp";
		const controlId = control.getId();

		rm.openStart("div", `${controlId}-grid`)
			.class("ui5MiscUtilTote__grid")
			.accessibilityState({ role: "list" })
			.style("display", "grid")
			.style("grid-template-columns", `repeat(${columns}, 1fr)`)
			.style("grid-template-rows", `repeat(${rows}, 1fr)`)
			.openEnd();

		const placed: PlacedRect[] = [];
		const priorRects: Array<{
			col: number;
			row: number;
			columnSpan: number;
			rowSpan: number;
		}> = [];

		for (const segment of control.getSegments()) {
			const coords = parseLogPos(segment.getLogPos());
			if (!coords) {
				Log.warning(
					`Tote: segment '${segment.getKey()}' has invalid logPos=${segment.getLogPos()}; expected 11..99 with row/col in 1..9. Skipping placement.`,
					undefined,
					LOG_COMPONENT,
				);
				continue;
			}
			const { row, col } = coords;
			if (row > rows || col > columns) {
				Log.warning(
					`Tote: segment '${segment.getKey()}' logPos=${segment.getLogPos()} falls outside the grid (${columns}x${rows}). Skipping placement.`,
					undefined,
					LOG_COMPONENT,
				);
				continue;
			}
			const rawColumnSpan = segment.getColumnSpan();
			const rawRowSpan = segment.getRowSpan();
			const clamped = clampSpan(col, row, rawColumnSpan, rawRowSpan, columns, rows);
			if (clamped.columnSpan !== rawColumnSpan || clamped.rowSpan !== rawRowSpan) {
				Log.warning(
					`Tote: segment '${segment.getKey()}' span (${rawColumnSpan}x${rawRowSpan}) overflows grid bounds from logPos=${segment.getLogPos()}. Clamping to ${clamped.columnSpan}x${clamped.rowSpan}.`,
					undefined,
					LOG_COMPONENT,
				);
			}

			const collision = checkCollision(
				col,
				row,
				clamped.columnSpan,
				clamped.rowSpan,
				priorRects,
			);
			if (!collision.fits) {
				Log.warning(
					`Tote: segment '${segment.getKey()}' at logPos=${segment.getLogPos()} overlaps ${collision.overlapping.length} prior segment(s). Later segment wins (renders on top per DOM order).`,
					undefined,
					LOG_COMPONENT,
				);
			}

			const visual = applyStartCorner(row, col, columns, rows, startCorner);
			// Mirrored corners flip the span anchor; shift back by (span - 1).
			let visualCol = visual.col;
			let visualRow = visual.row;
			if (startCorner === "TopRight" || startCorner === "BottomRight") {
				visualCol = visualCol - clamped.columnSpan + 1;
			}
			if (startCorner === "BottomLeft" || startCorner === "BottomRight") {
				visualRow = visualRow - clamped.rowSpan + 1;
			}

			priorRects.push({
				col,
				row,
				columnSpan: clamped.columnSpan,
				rowSpan: clamped.rowSpan,
			});
			placed.push({
				col,
				row,
				columnSpan: clamped.columnSpan,
				rowSpan: clamped.rowSpan,
				segment,
				visualCol,
				visualRow,
			});
		}

		// Occupancy map for empty-placeholder detection (1-based, size cols*rows).
		const occupancy: boolean[][] = Array.from({ length: rows + 1 }, () =>
			Array.from({ length: columns + 1 }, () => false),
		);
		for (const p of placed) {
			for (let r = p.row; r < p.row + p.rowSpan; r++) {
				for (let c = p.col; c < p.col + p.columnSpan; c++) {
					occupancy[r][c] = true;
				}
			}
		}

		// Render placed segments first, then empty placeholders so DOM order
		// matches placement order and placeholders fill only uncovered cells.
		const totalSegments = placed.length;
		placed.forEach((p, index) => {
			ToteRenderer.renderSegmentCell(
				rm,
				p,
				selectedKey === p.segment.getKey(),
				isSharp,
				index + 1,
				totalSegments,
			);
		});

		for (let r = 1; r <= rows; r++) {
			for (let c = 1; c <= columns; c++) {
				if (occupancy[r][c]) continue;
				const visual = applyStartCorner(r, c, columns, rows, startCorner);
				ToteRenderer.renderEmptyCell(rm, controlId, c, r, visual.col, visual.row);
			}
		}

		rm.close("div"); // .ui5MiscUtilTote__grid
	},

	/**
	 * One placed segment cell: applies visual grid position, span, state
	 * classes, selection state, ARIA listitem attributes, and content
	 * (aggregation override or default title/subtitle spans).
	 *
	 * `aria-selected` is kept on the selected segment even though the role
	 * is `listitem` (ARIA 1.2 does not list `aria-selected` as required on
	 * `listitem` but all major screen readers honour it). The semantic is
	 * right: exactly one segment is selected at a time, user-initiated.
	 * Alternative roles (`option` / `listbox`, `gridcell` / `grid`) would
	 * impose structural constraints incompatible with spanning segments
	 * and consumer-supplied interactive content.
	 */
	renderSegmentCell(
		rm: RenderManager,
		p: PlacedRect,
		isSelected: boolean,
		isSharp: boolean,
		posinset: number,
		setsize: number,
	): void {
		const segment = p.segment;
		const state = segment.getState();
		const title = segment.getTitle();
		const subtitle = segment.getSubtitle();
		const content = segment.getContent();

		const accState: Record<string, unknown> = {
			role: "listitem",
			posinset,
			setsize,
		};
		if (isSelected) accState.selected = true;

		rm.openStart("div", segment)
			.attr("data-tote-key", segment.getKey())
			.attr("tabindex", "-1")
			.accessibilityState(segment, accState)
			.class("ui5MiscUtilToteSegment");
		if (state) rm.class(`ui5MiscUtilToteSegment--${state}`);
		if (isSelected) rm.class("ui5MiscUtilToteSegment--selected");
		if (isSharp) rm.class("ui5MiscUtilToteSegment--sharp");
		rm.style("grid-column", `${p.visualCol} / span ${p.columnSpan}`)
			.style("grid-row", `${p.visualRow} / span ${p.rowSpan}`)
			.openEnd();

		if (content.length > 0) {
			for (const child of content) {
				rm.renderControl(child);
			}
		} else {
			if (title) {
				rm.openStart("span", `${segment.getId()}-title`)
					.class("ui5MiscUtilToteSegment__title")
					.openEnd();
				rm.text(title);
				rm.close("span");
			}
			if (subtitle) {
				rm.openStart("span", `${segment.getId()}-subtitle`)
					.class("ui5MiscUtilToteSegment__subtitle")
					.openEnd();
				rm.text(subtitle);
				rm.close("span");
			}
		}

		// Visually-hidden state text. Appended last so AT reads
		// "title, subtitle, state" (or "<custom content>, state").
		if (state) {
			rm.openStart("span", `${segment.getId()}-a11yState`)
				.class("ui5MiscUtilToteSegment__a11yText")
				.openEnd();
			rm.text(state);
			rm.close("span");
		}

		rm.close("div");
	},

	/**
	 * One empty placeholder cell at a given visual position. Marked
	 * `aria-hidden` so screen readers skip over it and the `list`'s
	 * `posinset` / `setsize` only count real segments. Id pairs the
	 * logical cell coordinates (`{c}-{r}`, 1-based) with the control id so
	 * the same placeholder can be queried regardless of `startCorner`.
	 */
	renderEmptyCell(
		rm: RenderManager,
		controlId: string,
		logicalCol: number,
		logicalRow: number,
		visualCol: number,
		visualRow: number,
	): void {
		rm.openStart("div", `${controlId}-emptyCell-${logicalCol}-${logicalRow}`)
			.class("ui5MiscUtilToteSegment")
			.class("ui5MiscUtilToteSegment--empty")
			.attr("aria-hidden", "true")
			.style("grid-column", String(visualCol))
			.style("grid-row", String(visualRow))
			.openEnd();
		rm.close("div");
	},

	// --- private helpers ---

	/**
	 * Renders the header div using property-based content (title/subtitle).
	 * Applies the headerTextAlign value as an inline CSS custom property so the
	 * text-align rule in the LESS sheet picks it up.
	 */
	_renderHeaderProperties(rm: RenderManager, control: Tote, title: string): void {
		const headerId = `${control.getId()}-header`;
		const cssAlign = Renderer.getTextAlign(control.getHeaderTextAlign(), TextDirection.Inherit);
		rm.openStart("div", headerId)
			.class("ui5MiscUtilTote__header")
			.style("--ui5MiscUtilTote-headerAlign", cssAlign)
			.openEnd();
		rm.openStart("span", `${headerId}-title`).class("ui5MiscUtilTote__title").openEnd();
		rm.text(title);
		rm.close("span");
		const subtitle = control.getSubtitle();
		if (subtitle !== "") {
			rm.openStart("span", `${headerId}-subtitle`)
				.class("ui5MiscUtilTote__subtitle")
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
	_renderHeaderAggregation(rm: RenderManager, control: Tote, customHeader: Control[]): void {
		rm.openStart("div", `${control.getId()}-header`).class("ui5MiscUtilTote__header").openEnd();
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
	_headerIdIfPresent(control: Tote): string | null {
		if (control.getHeader().length === 0 && control.getTitle() === "") return null;
		return `${control.getId()}-header`;
	},
};

export default ToteRenderer;
