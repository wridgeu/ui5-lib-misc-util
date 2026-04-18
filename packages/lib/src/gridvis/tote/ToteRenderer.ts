import type RenderManager from "sap/ui/core/RenderManager";
import type Control from "sap/ui/core/Control";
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
 * bordered shell (role=region), the grid container, and the grid body
 * (segment cells plus empty placeholders).
 *
 * DOM structure:
 *   .ui5MiscUtilTote                    layout wrapper, no border/background
 *     .ui5MiscUtilTote__header          (optional) title + subtitle above shell
 *     .ui5MiscUtilTote__shell           bordered container, role=region
 *       .ui5MiscUtilTote__grid          CSS grid, role=grid
 *         segment cells + placeholders
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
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
		rm.openStart("div", control);
		rm.class("ui5MiscUtilTote");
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
	 * 2. `huident` or `title` is set -- renders property-based title/subtitle.
	 * 3. Both empty -- no header element emitted at all.
	 */
	renderHeader(rm: RenderManager, control: Tote): void {
		const customHeader = control.getHeader();
		if (customHeader.length > 0) {
			ToteRenderer._renderHeaderAggregation(rm, control, customHeader);
			return;
		}
		const huident = control.getHuident();
		const title = control.getTitle();
		if (huident === "" && title === "") {
			return;
		}
		ToteRenderer._renderHeaderProperties(rm, control, huident, title);
	},

	/**
	 * Shell: bordered container body with role=region. The labelling chain
	 * combines the internal header id (when a header is present via either
	 * path) with any controls referenced through the `ariaLabelledBy`
	 * association. Passing the control to `rm.accessibilityState` pulls in
	 * the association ids automatically; the internal header id is appended
	 * via the `{ value, append: true }` form so both sources survive into the
	 * final `aria-labelledby` attribute. Delegates grid layout to renderGrid.
	 */
	renderShell(rm: RenderManager, control: Tote): void {
		const headerId = ToteRenderer._headerIdIfPresent(control);
		rm.openStart("div");
		rm.class("ui5MiscUtilTote__shell");
		if (control.getCornerShape() === "Sharp") rm.class("ui5MiscUtilTote__shell--sharp");
		const shellA11y: Record<string, unknown> = { role: "region" };
		if (headerId) shellA11y.labelledby = { value: headerId, append: true };
		rm.accessibilityState(control, shellA11y);
		rm.openEnd();

		ToteRenderer.renderGrid(rm, control);

		rm.close("div");
	},

	/**
	 * Grid: CSS-Grid container with aria-rowcount/colcount plus all segment
	 * cells and empty placeholders. Handles logPos parsing, span clamping,
	 * collision detection, startCorner mirroring, and occupancy tracking.
	 */
	renderGrid(rm: RenderManager, control: Tote): void {
		const columns = control.getColumns();
		const rows = control.getRows();
		const startCorner = control.getStartCorner();
		const selectedKey = control.getSelectedKey();
		const isSharp = control.getCornerShape() === "Sharp";

		rm.openStart("div");
		rm.class("ui5MiscUtilTote__grid");
		rm.accessibilityState({
			role: "grid",
			colcount: columns,
			rowcount: rows,
		});
		rm.style("display", "grid");
		rm.style("grid-template-columns", `repeat(${columns}, 1fr)`);
		rm.style("grid-template-rows", `repeat(${rows}, 1fr)`);
		rm.openEnd();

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
			// For spans, the visual anchor shifts when the start corner mirrors
			// the axis, since the anchor moves from one corner of the segment's
			// own rectangle to the opposite corner.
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
		for (const p of placed) {
			ToteRenderer.renderSegmentCell(rm, p, selectedKey === p.segment.getKey(), isSharp);
		}

		for (let r = 1; r <= rows; r++) {
			for (let c = 1; c <= columns; c++) {
				if (occupancy[r][c]) continue;
				const visual = applyStartCorner(r, c, columns, rows, startCorner);
				ToteRenderer.renderEmptyCell(rm, visual.col, visual.row);
			}
		}

		rm.close("div"); // .ui5MiscUtilTote__grid
	},

	/**
	 * One placed segment cell: applies visual grid position, span, state
	 * classes, selection state, ARIA gridcell attributes, and content
	 * (aggregation override or default title/subtitle spans).
	 */
	renderSegmentCell(
		rm: RenderManager,
		p: PlacedRect,
		isSelected: boolean,
		isSharp: boolean,
	): void {
		const segment = p.segment;
		const state = segment.getState();
		const title = segment.getTitle();
		const subtitle = segment.getSubtitle();
		const content = segment.getContent();

		rm.openStart("div", segment);
		rm.attr("data-tote-key", segment.getKey());
		rm.attr("tabindex", "-1");
		const accState: Record<string, unknown> = {
			role: "gridcell",
			colindex: p.visualCol,
			rowindex: p.visualRow,
		};
		if (p.columnSpan > 1) accState.colspan = p.columnSpan;
		if (p.rowSpan > 1) accState.rowspan = p.rowSpan;
		if (isSelected) accState.selected = true;
		const labelParts = [title, state].filter(Boolean);
		if (labelParts.length > 0) accState.label = labelParts.join(", ");
		rm.accessibilityState(segment, accState);
		rm.class("ui5MiscUtilToteSegment");
		if (state) rm.class(`ui5MiscUtilToteSegment--${state}`);
		if (isSelected) rm.class("ui5MiscUtilToteSegment--selected");
		if (isSharp) rm.class("ui5MiscUtilToteSegment--sharp");
		rm.style("grid-column", `${p.visualCol} / span ${p.columnSpan}`);
		rm.style("grid-row", `${p.visualRow} / span ${p.rowSpan}`);
		rm.openEnd();

		if (content.length > 0) {
			for (const child of content) {
				rm.renderControl(child);
			}
		} else {
			if (title) {
				rm.openStart("span");
				rm.class("ui5MiscUtilToteSegment__title");
				rm.openEnd();
				rm.text(title);
				rm.close("span");
			}
			if (subtitle) {
				rm.openStart("span");
				rm.class("ui5MiscUtilToteSegment__subtitle");
				rm.openEnd();
				rm.text(subtitle);
				rm.close("span");
			}
		}

		rm.close("div");
	},

	/**
	 * One empty placeholder cell at a given visual position. Marks the cell
	 * as disabled so keyboard users skip it and screen readers skip over it.
	 */
	renderEmptyCell(rm: RenderManager, visualCol: number, visualRow: number): void {
		rm.openStart("div");
		rm.class("ui5MiscUtilToteSegment");
		rm.class("ui5MiscUtilToteSegment--empty");
		rm.accessibilityState({
			role: "gridcell",
			colindex: visualCol,
			rowindex: visualRow,
			disabled: true,
		});
		rm.style("grid-column", String(visualCol));
		rm.style("grid-row", String(visualRow));
		rm.openEnd();
		rm.close("div");
	},

	// --- private helpers ---

	/**
	 * Renders the header div using property-based content (huident/title/subtitle).
	 * Applies the headerTextAlign value as an inline CSS custom property so the
	 * text-align rule in the LESS sheet picks it up.
	 */
	_renderHeaderProperties(
		rm: RenderManager,
		control: Tote,
		huident: string,
		title: string,
	): void {
		const headerId = ToteRenderer._headerId(control);
		const cssAlign = ToteRenderer._textAlignToCss(control.getHeaderTextAlign());
		rm.openStart("div");
		rm.attr("id", headerId);
		rm.class("ui5MiscUtilTote__header");
		rm.style("--ui5MiscUtilTote-headerAlign", cssAlign);
		rm.openEnd();
		const displayTitle = title || huident;
		rm.openStart("span");
		rm.class("ui5MiscUtilTote__title");
		rm.openEnd();
		rm.text(displayTitle);
		rm.close("span");
		const subtitle = control.getSubtitle();
		if (subtitle !== "") {
			rm.openStart("span");
			rm.class("ui5MiscUtilTote__subtitle");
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
	_renderHeaderAggregation(rm: RenderManager, control: Tote, customHeader: Control[]): void {
		const headerId = ToteRenderer._headerId(control);
		rm.openStart("div");
		rm.attr("id", headerId);
		rm.class("ui5MiscUtilTote__header");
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
	_headerId(control: Tote): string {
		return `${control.getId()}-header`;
	},

	/**
	 * Returns the header id when a header will be rendered (either path), or
	 * null when no header is emitted. Used by renderShell to conditionally set
	 * aria-labelledby without ever pointing at a missing element.
	 */
	_headerIdIfPresent(control: Tote): string | null {
		if (control.getHeader().length > 0) return ToteRenderer._headerId(control);
		if (control.getHuident() !== "" || control.getTitle() !== "") {
			return ToteRenderer._headerId(control);
		}
		return null;
	},

	/**
	 * Maps a sap.ui.core.TextAlign enum string to the CSS text-align value
	 * used by the --ui5MiscUtilTote-headerAlign custom property.
	 */
	_textAlignToCss(value: string): string {
		switch (value) {
			case "Begin":
				return "start";
			case "End":
				return "end";
			case "Left":
				return "left";
			case "Right":
				return "right";
			case "Center":
				return "center";
			case "Initial":
				return "initial";
			default:
				return "start";
		}
	},
};

export default ToteRenderer;
