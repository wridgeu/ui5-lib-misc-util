sap.ui.define(["sap/ui/core/LabelEnablement", "sap/ui/core/Renderer"], function (LabelEnablement, Renderer) {
  "use strict";

  const rendererDef = {
    apiVersion: 4,
    render(rm, control) {
      rm.openStart("div", control);
      this.writeRootAttributes(rm, control);
      rm.openEnd();
      this.renderSurface(rm, control);
      this.renderStatus(rm, control);
      this.renderEnlargeBadge(rm, control);
      rm.close("div");
    },
    /**
     * Writes classes, ARIA attributes, tooltip, and inline dimensions onto the
     * root `<div>` before `openEnd()`.
     */
    writeRootAttributes(rm, control) {
      const state = control._getVisualState();
      const collapsed = state === "Empty" && control.getEmptyBehavior() === "Collapse";
      const interactive = control._isInteractive();
      rm.class("ui5MiscUtilBarcode");
      rm.class(`ui5MiscUtilBarcode--${state.toLowerCase()}`);
      if (control.getEnlargeable()) {
        rm.class("ui5MiscUtilBarcode--enlargeable");
      }
      if (control.getPreserveLightSurface() && !control.getBackgroundColor().trim()) {
        rm.class("ui5MiscUtilBarcode--lightSurface");
      }
      if (collapsed) {
        rm.class("ui5MiscUtilBarcode--collapsed");
        rm.attr("aria-hidden", "true");
      } else {
        if (interactive) {
          rm.class("ui5MiscUtilBarcode--interactive");
          rm.attr("role", "button");
          rm.attr("tabindex", "0");
        } else {
          rm.attr("role", "img");
        }
        rm.attr("aria-label", control._getAccessibleLabel());
        const labelledBy = [...LabelEnablement.getReferencingLabels(control), ...control.getAriaLabelledBy()];
        if (labelledBy.length > 0) {
          rm.attr("aria-labelledby", labelledBy.join(" "));
        }
      }
      const tooltip = control.getTooltip_AsString() || (control.getEnlargeable() && state === "Ready" ? control._getEnlargeTooltip() : "");
      if (tooltip) rm.attr("title", tooltip);
      const width = control.getWidth();
      const height = control.getHeight();
      if (width) rm.style("width", width);
      if (height) rm.style("height", height);
    },
    /** Renders the inner container where `Barcode` mounts the parsed `<svg>`. */
    renderSurface(rm, control) {
      rm.openStart("div", `${control.getId()}-surface`).class("ui5MiscUtilBarcodeSurface").openEnd();
      rm.close("div");
    },
    /** Renders the status/placeholder text span (hidden in `Ready` state). */
    renderStatus(rm, control) {
      rm.openStart("span", `${control.getId()}-status`).class("ui5MiscUtilBarcodeStatus").openEnd();
      rm.text(control._getStatusText());
      rm.close("span");
    },
    /** Renders the native `sap-icon://zoom-in` affordance badge when `enlargeable` is enabled. */
    renderEnlargeBadge(rm, control) {
      const icon = control._getEnlargeIcon();
      if (!icon) return;
      rm.openStart("span", `${control.getId()}-enlargeBadge`).class("ui5MiscUtilBarcodeEnlarge").attr("aria-hidden", "true").openEnd();
      rm.renderControl(icon);
      rm.close("span");
    }
  };

  /**
   * Renderer for `ui5.misc.util.barcode.Barcode`.
   *
   * Created with `Renderer.extend` so subclasses can call `BarcodeRenderer.extend(...)`
   * and override `writeRootAttributes`, `renderSurface`, `renderStatus`, or
   * `renderEnlargeBadge` independently.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */
  const BarcodeRenderer = Renderer.extend("ui5.misc.util.barcode.BarcodeRenderer", rendererDef);
  return BarcodeRenderer;
});
//# sourceMappingURL=BarcodeRenderer-dbg.js.map
