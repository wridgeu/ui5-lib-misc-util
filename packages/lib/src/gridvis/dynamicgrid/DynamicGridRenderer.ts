import Lib from "sap/ui/core/Lib";
import type RenderManager from "sap/ui/core/RenderManager";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";

import type DynamicGrid from "./DynamicGrid";
import type DynamicGridItem from "./DynamicGridItem";
import type { EngineRect } from "./GridEngine";

const ROOT_CLASS = "ui5MiscUtilDynamicGrid";
const CELL_CLASS = "ui5MiscUtilDynamicGridCell";
const PLACEHOLDER_CLASS = "ui5MiscUtilDynamicGridPlaceholder";

/**
 * Renderer for the {@link ui5.misc.util.gridvis.dynamicgrid.DynamicGrid DynamicGrid} control.
 *
 * Each extension-point method (`renderGridOpen`, `renderPlaceholders`,
 * `renderPlaceholder`, `renderItems`, `renderItem`, `renderItemContent`) is
 * individually overridable by consumers subclassing the renderer.
 *
 * @namespace ui5.misc.util.gridvis.dynamicgrid
 * @since 0.1.0
 */
const DynamicGridRenderer = {
	apiVersion: 4,

	render(rm: RenderManager, control: DynamicGrid): void {
		this.renderGridOpen(rm, control);
		const rects = control.getCalculatedLayout();
		this.renderPlaceholders(rm, control, rects);
		this.renderItems(rm, control, rects);
		rm.close("div");
	},

	renderGridOpen(rm: RenderManager, control: DynamicGrid): void {
		// `accessibilityState` writes `aria-labelledby` from the standard
		// association. Accessible naming is the consumer's job via
		// `ariaLabelledBy`, matching the convention used by AdvancedTablar.
		// ARIA choice: `role=list` / `role=listitem`, like the sibling gridvis
		// renderers. The grid pattern requires `grid > row > gridcell`, which
		// does not model spanning cells positioned absolutely.
		rm.openStart("div", control)
			.class(ROOT_CLASS)
			.accessibilityState(control, { role: "list" });
		// Emit the standard HTML `title` attribute from the control's
		// tooltip so consumers get hover-text without needing custom CSS.
		const tooltip = control.getTooltip_AsString();
		if (tooltip) rm.attr("title", tooltip);
		rm.style("width", control.getWidth()).style("height", control.getHeight()).openEnd();
	},

	renderPlaceholders(
		rm: RenderManager,
		control: DynamicGrid,
		rects: readonly EngineRect[],
	): void {
		if (!control.getShowPlaceholders()) return;
		// `getOccupiedMap()` is cached on the control and shared with any
		// other code that needs the same answer in the same render pass.
		// The `rects` parameter is the same data source the cache is built
		// from; consumers overriding this method receive it for symmetry
		// with `renderItems` and to avoid the extra control lookup.
		void rects;
		const covered = control.getOccupiedMap();
		const maxCols = control.getMaxCols();
		const maxRows = control.getMaxRows();
		for (let y = 1; y <= maxRows; y++) {
			for (let x = 1; x <= maxCols; x++) {
				if (covered.has(`${x}-${y}`)) continue;
				this.renderPlaceholder(rm, control, x, y);
			}
		}
	},

	renderPlaceholder(rm: RenderManager, control: DynamicGrid, gridX: number, gridY: number): void {
		const maxCols = control.getMaxCols();
		const maxRows = control.getMaxRows();
		const gap = control.getGap();
		const left = ((gridX - 1) / maxCols) * 100;
		const top = ((gridY - 1) / maxRows) * 100;
		const width = (1 / maxCols) * 100;
		const height = (1 / maxRows) * 100;
		const bundle = Lib.getResourceBundleFor("ui5.misc.util") as ResourceBundle;

		rm.openStart("div", `${control.getId()}--ph-${gridX}-${gridY}`).class(PLACEHOLDER_CLASS);
		const extra = control.getPlaceholderClass();
		if (extra) rm.class(extra);
		rm.attr("role", "listitem")
			.attr("data-grid-placeholder-key", `${gridX}-${gridY}`)
			.attr("tabindex", "-1")
			.attr(
				"aria-label",
				bundle.getText("DYNAMICGRID_A11Y_EMPTY_POSITION", [String(gridX), String(gridY)]),
			)
			// Apply gap as a pixel inset on each side so adjacent cells don't
			// visually butt up against each other. Matches the prototype's
			// `gap` contract.
			.style("position", "absolute")
			.style("left", `calc(${left}% + ${gap}px)`)
			.style("top", `calc(${top}% + ${gap}px)`)
			.style("width", `calc(${width}% - ${gap * 2}px)`)
			.style("height", `calc(${height}% - ${gap * 2}px)`)
			.openEnd();
		rm.close("div");
	},

	renderItems(rm: RenderManager, control: DynamicGrid, rects: readonly EngineRect[]): void {
		for (const r of rects) {
			if (!r.layout) continue;
			const item = r.item.ref as DynamicGridItem | undefined;
			if (!item) continue;
			this.renderItem(rm, control, r, item);
		}
	},

	renderItem(
		rm: RenderManager,
		control: DynamicGrid,
		rect: EngineRect,
		item: DynamicGridItem,
	): void {
		const layout = rect.layout;
		if (!layout) return;
		const { left, top, width, height } = layout;
		const gap = control.getGap();
		rm.openStart("div", item);
		rm.class(CELL_CLASS);
		const status = item.getStatus();
		if (status) rm.class(`${CELL_CLASS}--${status}`);
		const extra = item.getCustomClass();
		if (extra) rm.class(extra);
		rm.attr("role", "listitem");
		rm.attr("data-grid-key", `${item.getGridX()}-${item.getGridY()}`);
		// Span attrs are read by the control's coord-driven keyboard
		// navigation to compute spatial neighbors of `spanX>1`/`spanY>1`
		// items.
		if (item.getSpanX() > 1) rm.attr("data-grid-span-x", String(item.getSpanX()));
		if (item.getSpanY() > 1) rm.attr("data-grid-span-y", String(item.getSpanY()));
		rm.attr("tabindex", "-1");
		if (item.getContent().length === 0) {
			const label = item.getLabel();
			const sublabel = item.getSublabel();
			const parts = [label, sublabel, status].filter(Boolean);
			if (parts.length) rm.attr("aria-label", parts.join(", "));
		}
		rm.style("position", "absolute");
		// Apply gap as pixel inset on each side so adjacent cells don't
		// visually butt up against each other. Matches the prototype's
		// `gap` contract.
		rm.style("left", `calc(${left}% + ${gap}px)`);
		rm.style("top", `calc(${top}% + ${gap}px)`);
		rm.style("width", `calc(${width}% - ${gap * 2}px)`);
		rm.style("height", `calc(${height}% - ${gap * 2}px)`);
		rm.openEnd();
		this.renderItemContent(rm, item);
		// Visually-hidden status text. `status` is otherwise only a color, and
		// custom content has no `aria-label`; appended last so AT reads
		// "<content>, status".
		if (status) {
			rm.openStart("span", `${item.getId()}-a11yState`)
				.class(`${CELL_CLASS}__a11yText`)
				.openEnd();
			rm.text(status);
			rm.close("span");
		}
		rm.close("div");
	},

	renderItemContent(rm: RenderManager, item: DynamicGridItem): void {
		const content = item.getContent();
		if (content.length > 0) {
			for (const child of content) {
				rm.renderControl(child);
			}
			return;
		}
		const label = item.getLabel();
		const sublabel = item.getSublabel();
		if (label) {
			rm.openStart("span");
			rm.class(`${CELL_CLASS}__label`);
			rm.openEnd();
			rm.text(label);
			rm.close("span");
		}
		if (sublabel) {
			rm.openStart("span");
			rm.class(`${CELL_CLASS}__sublabel`);
			rm.openEnd();
			rm.text(sublabel);
			rm.close("span");
		}
	},
};

export default DynamicGridRenderer;
