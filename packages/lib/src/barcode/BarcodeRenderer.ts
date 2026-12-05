import Renderer from "sap/ui/core/Renderer";
import type RenderManager from "sap/ui/core/RenderManager";
import type Barcode from "./Barcode";

/**
 * Renderer for `ui5.misc.util.barcode.Barcode`.
 *
 * Emits the semantic outer container, state modifier classes, accessible role
 * and label, and the inner surface slot where the control mounts the parsed
 * vector SVG after asynchronous generation.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
const BarcodeRenderer = Renderer.extend("ui5.misc.util.barcode.BarcodeRenderer", {
	apiVersion: 4,

	render(rm: RenderManager, control: Barcode): void {
		const state = control._getVisualState();
		const isEmpty = state === "Empty";
		const collapsed = isEmpty && control.getEmptyBehavior() === "Collapse";
		const interactive = control.hasListeners("press");

		rm.openStart("div", control).class("ui5MiscUtilBarcode");
		rm.class(`ui5MiscUtilBarcode--${state.toLowerCase()}`);
		if (control.getPreserveLightSurface()) {
			rm.class("ui5MiscUtilBarcode--lightSurface");
		}
		if (interactive) {
			rm.class("ui5MiscUtilBarcode--interactive");
			rm.attr("role", "button");
			rm.attr("tabindex", "0");
		} else {
			rm.attr("role", "img");
		}
		if (collapsed) {
			rm.class("ui5MiscUtilBarcode--collapsed");
			rm.attr("aria-hidden", "true");
		} else {
			rm.attr("aria-label", control._getAccessibleLabel());
		}

		const tooltip = control.getTooltip_AsString();
		if (tooltip) {
			rm.attr("title", tooltip);
		}

		const width = control.getWidth();
		const height = control.getHeight();
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
		rm.openEnd();

		rm.openStart("div", `${control.getId()}-surface`).class("ui5MiscUtilBarcodeSurface").openEnd();
		rm.close("div");

		rm.openStart("span", `${control.getId()}-status`).class("ui5MiscUtilBarcodeStatus").openEnd();
		rm.text(control._getStatusText());
		rm.close("span");

		rm.close("div");
	},
});

export default BarcodeRenderer;
