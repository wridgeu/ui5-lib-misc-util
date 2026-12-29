import Renderer from "sap/ui/core/Renderer";
import type RenderManager from "sap/ui/core/RenderManager";
import type Barcode from "./Barcode";

const rendererDef = {
	/** Lets UI5 keep the mounted SVG when only the parent control changes. */
	apiVersion: 4,

	/** Writes the barcode wrapper, the SVG mount point and the status text. */
	render(rm: RenderManager, control: Barcode): void {
		rm.openStart("div", control);
		this.writeRootAttributes(rm, control);
		rm.openEnd();

		this.renderSurface(rm, control);
		this.renderStatus(rm, control);

		rm.close("div");
	},

	/**
	 * Writes classes, ARIA attributes, tooltip, and inline dimensions onto the
	 * root `<div>` before `openEnd()`.
	 */
	writeRootAttributes(rm: RenderManager, control: Barcode): void {
		const state = control._getVisualState();
		const collapsed = state === "Empty" && control.getEmptyBehavior() === "Collapse";
		const interactive = control._isInteractive();

		rm.class("ui5MiscUtilBarcode");
		rm.class(`ui5MiscUtilBarcode--${state.toLowerCase()}`);
		if (control.getPreserveLightSurface() && !control.getBackgroundColor().trim()) {
			rm.class("ui5MiscUtilBarcode--lightSurface");
		}
		if (collapsed) {
			rm.class("ui5MiscUtilBarcode--collapsed");
			rm.attr("aria-hidden", "true");
		} else {
			if (interactive) {
				rm.class("ui5MiscUtilBarcode--interactive");
				rm.attr("tabindex", "0");
			}
			rm.accessibilityState(control, {
				role: interactive ? "button" : "img",
				label: control._getAccessibleLabel(),
				// aria-labelledby overrides aria-label: the self-reference keeps the
				// barcode's own text next to any label, including one a form adds.
				labelledby: { value: control.getId(), append: true },
				// A required label would add aria-required, which is invalid on these roles.
				required: null,
			});
		}

		const tooltip =
			control.getTooltip_AsString() ||
			(control.getEnlargeable() && state === "Ready" ? control._getEnlargeTooltip() : "");
		if (tooltip) rm.attr("title", tooltip);

		const width = control.getWidth();
		const height = control.getHeight();
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
	},

	/** Renders the inner container where `Barcode` mounts the parsed `<svg>`. */
	renderSurface(rm: RenderManager, control: Barcode): void {
		rm.openStart("div", `${control.getId()}-surface`)
			.class("ui5MiscUtilBarcodeSurface")
			.openEnd();
		rm.close("div");
	},

	/** Renders the status/placeholder text span (hidden in `Ready` state). */
	renderStatus(rm: RenderManager, control: Barcode): void {
		rm.openStart("span", `${control.getId()}-status`)
			.class("ui5MiscUtilBarcodeStatus")
			.openEnd();
		rm.text(control._getStatusText());
		rm.close("span");
	},
};

/**
 * Renderer for `ui5.misc.util.barcode.Barcode`.
 *
 * Created with `Renderer.extend` so subclasses can call `BarcodeRenderer.extend(...)`
 * and override `writeRootAttributes`, `renderSurface`, or `renderStatus` independently.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
const BarcodeRenderer: typeof rendererDef = Renderer.extend(
	"ui5.misc.util.barcode.BarcodeRenderer",
	rendererDef,
) as typeof rendererDef;

export default BarcodeRenderer;
