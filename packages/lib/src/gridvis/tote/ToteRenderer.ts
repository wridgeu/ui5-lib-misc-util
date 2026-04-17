import type RenderManager from "sap/ui/core/RenderManager";
import type Tote from "./Tote";

/**
 * Renderer for the `Tote` control. Tasks 4 and 5 flesh out the body.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.2.0
 */
const ToteRenderer = {
	apiVersion: 4,

	render(rm: RenderManager, control: Tote): void {
		rm.openStart("div", control);
		rm.class("ui5MiscUtilTote");
		rm.openEnd();
		// Body added in later tasks.
		rm.close("div");
	},
};

export default ToteRenderer;
