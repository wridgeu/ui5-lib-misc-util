import type RenderManager from "sap/ui/core/RenderManager";
import type Tote from "./Tote";

/**
 * Renderer for the `Tote` control.
 *
 * Task 4 emits the outer shell, optional header band, and the grid container.
 * Task 5 will populate the grid with segment cells and empty placeholders.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
const ToteRenderer = {
	apiVersion: 4,

	render(rm: RenderManager, control: Tote): void {
		const title = control.getTitle();
		const huident = control.getHuident();
		const subtitle = control.getSubtitle();
		const displayTitle = title || huident;
		const headerVisible = Boolean(displayTitle || subtitle);
		const accessibleName = title || huident || undefined;

		rm.openStart("div", control);
		rm.class("ui5MiscUtilTote");
		rm.accessibilityState(control, {
			role: "region",
			label: accessibleName,
		});
		rm.openEnd();

		if (headerVisible) {
			rm.openStart("div");
			rm.class("ui5MiscUtilTote__header");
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

		// Grid container (body added in Task 5).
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

		// Task 5 populates the grid interior with segment cells and placeholders.

		rm.close("div");
		rm.close("div");
	},
};

export default ToteRenderer;
