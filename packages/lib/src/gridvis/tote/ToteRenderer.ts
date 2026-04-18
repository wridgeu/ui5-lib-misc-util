import type RenderManager from "sap/ui/core/RenderManager";
import Log from "sap/base/Log";
import { applyStartCorner, checkCollision, clampSpan, parseLogPos } from "./ToteGridHelper";
import type Tote from "./Tote";
import type ToteSegment from "./ToteSegment";

interface PlacedRect {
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
		const isSharp = control.getCornerShape() === "Sharp";
		renderOuter(rm, control, () => renderGridBody(rm, control, isSharp));
	},
};

function renderOuter(rm: RenderManager, control: Tote, renderGrid: () => void): void {
	const title = control.getTitle();
	const huident = control.getHuident();
	const subtitle = control.getSubtitle();
	const displayTitle = title || huident;
	const headerVisible = Boolean(displayTitle || subtitle);
	const isSharp = control.getCornerShape() === "Sharp";

	// Outer wrapper: layout only, no border/background/padding.
	rm.openStart("div", control);
	rm.class("ui5MiscUtilTote");
	if (isSharp) rm.class("ui5MiscUtilTote--sharp");
	rm.openEnd();

	// Header block rendered ABOVE the shell, left-aligned.
	if (headerVisible) {
		rm.openStart("div");
		rm.class("ui5MiscUtilTote__header");
		rm.attr("id", `${control.getId()}-header`);
		rm.openEnd();
		if (displayTitle) {
			rm.openStart("span");
			rm.class("ui5MiscUtilTote__title");
			rm.openEnd();
			rm.text(displayTitle);
			rm.close("span");
		}
		if (subtitle) {
			rm.openStart("span");
			rm.class("ui5MiscUtilTote__subtitle");
			rm.openEnd();
			rm.text(subtitle);
			rm.close("span");
		}
		rm.close("div");
	}

	// Shell: bordered container, carries role=region and aria-labelledby when
	// a header exists.
	rm.openStart("div");
	rm.class("ui5MiscUtilTote__shell");
	if (isSharp) rm.class("ui5MiscUtilTote__shell--sharp");
	const shellA11y: Record<string, unknown> = { role: "region" };
	if (headerVisible) {
		shellA11y["labelledby"] = `${control.getId()}-header`;
	}
	rm.accessibilityState(shellA11y);
	rm.openEnd();

	const columns = control.getColumns();
	const rows = control.getRows();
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

	renderGrid();

	rm.close("div"); // .ui5MiscUtilTote__grid
	rm.close("div"); // .ui5MiscUtilTote__shell
	rm.close("div"); // .ui5MiscUtilTote
}

function renderGridBody(rm: RenderManager, control: Tote, isSharp: boolean): void {
	const columns = control.getColumns();
	const rows = control.getRows();
	const startCorner = control.getStartCorner();
	const selectedKey = control.getSelectedKey();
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

		const collision = checkCollision(col, row, clamped.columnSpan, clamped.rowSpan, priorRects);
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
		renderSegmentCell(rm, p, selectedKey === p.segment.getKey(), isSharp);
	}

	for (let r = 1; r <= rows; r++) {
		for (let c = 1; c <= columns; c++) {
			if (occupancy[r][c]) continue;
			const visual = applyStartCorner(r, c, columns, rows, startCorner);
			renderEmptyCell(rm, visual.col, visual.row);
		}
	}
}

function renderSegmentCell(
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
}

function renderEmptyCell(rm: RenderManager, visualCol: number, visualRow: number): void {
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
}

export default ToteRenderer;
