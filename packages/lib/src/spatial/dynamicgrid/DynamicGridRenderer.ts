import Lib from "sap/ui/core/Lib";
import type RenderManager from "sap/ui/core/RenderManager";

import type DynamicGrid from "./DynamicGrid";
import type DynamicGridItem from "./DynamicGridItem";
import { MAX_GRID_CELLS, type EngineRect } from "./GridEngine";
import { getStateText, normalizeBuiltInState } from "../StateText";

const ROOT_CLASS = "ui5MiscUtilDynamicGrid";
const CELL_CLASS = "ui5MiscUtilDynamicGridCell";
const PLACEHOLDER_CLASS = "ui5MiscUtilDynamicGridPlaceholder";

// `rm.class()` accepts exactly one token; consumer class strings may hold several.
function addClasses(rm: RenderManager, classes: string): void {
	for (const c of classes.split(/\s+/)) if (c) rm.class(c);
}

const COORD_EPS = 1e-4;

function collectPlaceholderCoords(control: DynamicGrid): Array<{ x: number; y: number }> {
	if (!control.getShowPlaceholders()) return [];
	const maxCols = control.getMaxCols();
	const maxRows = control.getMaxRows();
	if (maxCols <= 0 || maxRows <= 0 || maxCols * maxRows > MAX_GRID_CELLS) return [];
	const covered = control.getOccupiedMap();
	const coords: Array<{ x: number; y: number }> = [];
	for (let y = 1; y <= maxRows; y++) {
		for (let x = 1; x <= maxCols; x++) {
			if (!covered.has(`${x}-${y}`)) coords.push({ x, y });
		}
	}
	return coords;
}

function writeLayoutCoordAttrs(
	rm: RenderManager,
	control: DynamicGrid,
	layout: NonNullable<EngineRect["layout"]>,
	item: DynamicGridItem,
): void {
	const maxCols = control.getMaxCols();
	const maxRows = control.getMaxRows();
	const layoutX = Number(((layout.left / 100) * maxCols + 1).toFixed(4));
	const layoutY = Number(((layout.top / 100) * maxRows + 1).toFixed(4));
	const layoutSpanX = Number(((layout.width / 100) * maxCols).toFixed(4));
	const layoutSpanY = Number(((layout.height / 100) * maxRows).toFixed(4));
	if (Math.abs(layoutX - item.getGridX()) > COORD_EPS) {
		rm.attr("data-grid-layout-x", String(layoutX));
	}
	if (Math.abs(layoutY - item.getGridY()) > COORD_EPS) {
		rm.attr("data-grid-layout-y", String(layoutY));
	}
	if (layoutSpanX > 1 + COORD_EPS || item.getSpanX() > 1) {
		rm.attr("data-grid-span-x", String(layoutSpanX));
	}
	if (layoutSpanY > 1 + COORD_EPS || item.getSpanY() > 1) {
		rm.attr("data-grid-span-y", String(layoutSpanY));
	}
}

/**
 * Renderer for the {@link ui5.misc.util.spatial.dynamicgrid.DynamicGrid DynamicGrid} control.
 *
 * Each extension-point method (`renderGridOpen`, `renderPlaceholders`,
 * `renderPlaceholder`, `renderItems`, `renderItem`, `renderItemContent`) is
 * individually overridable when a control subclass declares a partial
 * `static renderer = { apiVersion: 4, ... }` (UI5 derives it from
 * `DynamicGridRenderer` via `Renderer.extend`).
 *
 * @namespace ui5.misc.util.spatial.dynamicgrid
 * @since 0.1.0
 */
const DynamicGridRenderer = {
	/** Lets UI5 reuse the grid DOM when only its parent changes. */
	apiVersion: 4,

	/** Renders placeholders and placed items as a single accessible list. */
	render(rm: RenderManager, control: DynamicGrid): void {
		this.renderGridOpen(rm, control);
		const rects = control.getCalculatedLayout();
		const placeholderCoords = collectPlaceholderCoords(control);
		const placeholderCount = placeholderCoords.length;
		const itemCount = rects.filter((r) => r.layout && r.item.ref).length;
		const setsize = placeholderCount + itemCount;
		this.renderPlaceholders(rm, control, rects, setsize, placeholderCoords);
		this.renderItems(rm, control, rects, placeholderCount + 1, setsize);
		rm.close("div");
	},

	/** Opens the grid container with its size, accessible name and list role. */
	renderGridOpen(rm: RenderManager, control: DynamicGrid): void {
		// `accessibilityState` writes `aria-labelledby` from the standard
		// association. Accessible naming is the consumer's job via
		// `ariaLabelledBy`, matching the convention used by CellGrid.
		// ARIA choice: `role=list` / `role=listitem`, like the sibling spatial
		// renderers. The grid pattern requires `grid > row > gridcell`, which
		// does not model spanning cells positioned absolutely.
		// Focusable by click and focus(), never a Tab stop: the cells carry the roving tabindex.
		rm.openStart("div", control)
			.class(ROOT_CLASS)
			.attr("tabindex", "-1")
			.accessibilityState(control, { role: "list" });
		// Emit the standard HTML `title` attribute from the control's
		// tooltip so consumers get hover-text without needing custom CSS.
		const tooltip = control.getTooltip_AsString();
		if (tooltip) rm.attr("title", tooltip);
		rm.style("width", control.getWidth()).style("height", control.getHeight()).openEnd();
	},

	/** Renders one placeholder for each empty position before the placed items. */
	renderPlaceholders(
		rm: RenderManager,
		control: DynamicGrid,
		_rects: readonly EngineRect[],
		setsize?: number,
		precomputedCoords?: ReadonlyArray<{ x: number; y: number }>,
	): void {
		const coords = precomputedCoords ?? collectPlaceholderCoords(control);
		for (let i = 0; i < coords.length; i++) {
			const { x, y } = coords[i];
			this.renderPlaceholder(rm, control, x, y, i + 1, setsize ?? coords.length);
		}
	},

	/**
	 * Renders a single empty placeholder cell at the given 1-based coordinates.
	 *
	 * @param rm - active render manager
	 * @param control - `DynamicGrid` instance
	 * @param gridX - 1-based column coordinate
	 * @param gridY - 1-based row coordinate
	 * @param posinset - optional 1-based ARIA list position
	 * @param setsize - optional total ARIA list item count
	 */
	renderPlaceholder(
		rm: RenderManager,
		control: DynamicGrid,
		gridX: number,
		gridY: number,
		posinset?: number,
		setsize?: number,
	): void {
		const maxCols = control.getMaxCols();
		const maxRows = control.getMaxRows();
		const gap = Math.max(0, control.getGap());
		const left = ((gridX - 1) / maxCols) * 100;
		const top = ((gridY - 1) / maxRows) * 100;
		const width = (1 / maxCols) * 100;
		const height = (1 / maxRows) * 100;
		const bundle = Lib.getResourceBundleFor("ui5.misc.util");
		const emptyLabel =
			bundle?.getText("DYNAMICGRID_A11Y_EMPTY_POSITION", [String(gridX), String(gridY)]) ??
			"";
		const a11yState: Record<string, unknown> = { role: "listitem" };
		if (posinset != null && setsize != null) {
			a11yState.posinset = posinset;
			a11yState.setsize = setsize;
		}

		rm.openStart("div", `${control.getId()}--ph-${gridX}-${gridY}`).class(PLACEHOLDER_CLASS);
		addClasses(rm, control.getPlaceholderClass());
		rm.accessibilityState(a11yState)
			.attr("data-grid-placeholder-key", `${gridX}-${gridY}`)
			.attr("tabindex", "-1")
			// Apply gap as a pixel inset on each side so adjacent cells don't
			// visually butt up against each other. Logical inset-inline-start
			// mirrors columns automatically under RTL.
			.style("position", "absolute")
			.style("inset-inline-start", `calc(${left}% + ${gap}px)`)
			.style("top", `calc(${top}% + ${gap}px)`)
			.style("width", `calc(${width}% - ${gap * 2}px)`)
			.style("height", `calc(${height}% - ${gap * 2}px)`)
			.openEnd();
		rm.openStart("span", `${control.getId()}--ph-${gridX}-${gridY}-a11yText`)
			.class(`${CELL_CLASS}__a11yText`)
			.openEnd();
		rm.text(emptyLabel);
		rm.close("span");
		rm.close("div");
	},

	/** Renders entries with a layout and an item reference, numbering them from `startPos`. */
	renderItems(
		rm: RenderManager,
		control: DynamicGrid,
		rects: readonly EngineRect[],
		startPos = 1,
		setsize?: number,
	): void {
		const placed: Array<{ rect: EngineRect; item: DynamicGridItem }> = [];
		for (const r of rects) {
			if (!r.layout) continue;
			const item = r.item.ref as DynamicGridItem | undefined;
			if (!item) continue;
			placed.push({ rect: r, item });
		}
		const total = setsize ?? placed.length;
		for (let i = 0; i < placed.length; i++) {
			this.renderItem(rm, control, placed[i].rect, placed[i].item, startPos + i, total);
		}
	},

	/** Positions one cell in its computed rectangle and exposes its selection and state. */
	renderItem(
		rm: RenderManager,
		control: DynamicGrid,
		rect: EngineRect,
		item: DynamicGridItem,
		posinset?: number,
		setsize?: number,
	): void {
		const layout = rect.layout;
		if (!layout) return;
		const { left, top, width, height } = layout;
		const gap = Math.max(0, control.getGap());
		const a11yState: Record<string, unknown> = { role: "listitem" };
		if (posinset != null && setsize != null) {
			a11yState.posinset = posinset;
			a11yState.setsize = setsize;
		}
		const selectedKey = control.getSelectedKey();
		const isSelected = selectedKey !== "" && item.getKey() === selectedKey;
		rm.openStart("div", item);
		rm.class(CELL_CLASS);
		if (isSelected) {
			rm.class(`${CELL_CLASS}--selected`);
			rm.attr("aria-current", "true");
		}
		const state = item.getState();
		const stateSuffix = state ? normalizeBuiltInState(state) : "";
		if (stateSuffix) rm.class(`${CELL_CLASS}--${stateSuffix}`);
		addClasses(rm, item.getCustomClass());
		// `aria-label` is not reliably read on `role=listitem` across AT (NVDA #10324),
		// so title, subtitle and visually-hidden state text are read as content.
		rm.accessibilityState(item, a11yState);
		const tooltip = item.getTooltip_AsString();
		if (tooltip) rm.attr("title", tooltip);
		rm.attr("data-grid-key", `${item.getGridX()}-${item.getGridY()}`);
		// Layout attrs reflect ATR-redistributed bounds for spatial keyboard navigation.
		writeLayoutCoordAttrs(rm, control, layout, item);
		rm.attr("tabindex", "-1");
		rm.style("position", "absolute");
		// Apply gap as pixel inset on each side so adjacent cells don't
		// visually butt up against each other. Logical inset-inline-start
		// mirrors columns automatically under RTL.
		rm.style("inset-inline-start", `calc(${left}% + ${gap}px)`);
		rm.style("top", `calc(${top}% + ${gap}px)`);
		rm.style("width", `calc(${width}% - ${gap * 2}px)`);
		rm.style("height", `calc(${height}% - ${gap * 2}px)`);
		rm.openEnd();
		this.renderItemContent(rm, item);
		// Visually-hidden state text appended last so AT reads "<content>, state".
		const trimmedState = state.trim();
		const stateText = trimmedState ? getStateText(trimmedState) : "";
		if (stateText) {
			rm.openStart("span", `${item.getId()}-a11yState`)
				.class(`${CELL_CLASS}__a11yText`)
				.openEnd();
			rm.text(stateText);
			rm.close("span");
		}
		rm.close("div");
	},

	/** Renders the content aggregation, falling back to the title and subtitle when empty. */
	renderItemContent(rm: RenderManager, item: DynamicGridItem): void {
		const content = item.getContent();
		if (content.length > 0) {
			for (const child of content) {
				rm.renderControl(child);
			}
			return;
		}
		const title = item.getTitle();
		const subtitle = item.getSubtitle();
		if (title) {
			rm.openStart("span", `${item.getId()}-title`);
			rm.class(`${CELL_CLASS}__title`);
			rm.openEnd();
			rm.text(title);
			rm.close("span");
		}
		if (subtitle) {
			rm.openStart("span", `${item.getId()}-subtitle`);
			rm.class(`${CELL_CLASS}__subtitle`);
			rm.openEnd();
			rm.text(subtitle);
			rm.close("span");
		}
	},
};

export default DynamicGridRenderer;
