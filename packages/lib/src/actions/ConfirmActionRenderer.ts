import "sap/ui/core/IconPool";
import Renderer from "sap/ui/core/Renderer";
import type RenderManager from "sap/ui/core/RenderManager";
import type ConfirmAction from "./ConfirmAction";

const rendererDef = {
	/** Lets UI5 reuse the confirmation control when only its parent rerenders. */
	apiVersion: 4,

	/** Renders the root `ConfirmAction` DOM structure. */
	render(rm: RenderManager, control: ConfirmAction): void {
		const reason = control.getDisabledReason().trim();
		const enabled = control.getEnabled();

		rm.openStart("div", control);
		this.writeRootAttributes(rm, control);
		rm.openEnd();

		this.renderTrack(rm, control);

		if (reason) {
			this.renderReason(rm, control);
		}
		if (enabled && !reason) {
			this.renderHint(rm, control);
		}

		rm.close("div");
	},

	/**
	 * Writes semantic, mode, hold-variant, and state classes plus optional
	 * width onto the outer root `<div>`.
	 */
	writeRootAttributes(rm: RenderManager, control: ConfirmAction): void {
		const mode = control.getMode();
		const holdVariant = control.getHoldVariant();
		const reason = control.getDisabledReason().trim();
		const enabled = control.getEnabled();
		const busy = control.getBusy();
		const blocked = Boolean(enabled && reason);
		const type = control.getType().toLowerCase();
		const iconOnly =
			mode === "Hold" &&
			control.getIcon().trim().length > 0 &&
			control.getText().trim().length === 0;

		rm.class("ui5MiscUtilConfirmAction");
		rm.class(`ui5MiscUtilConfirmAction--mode-${mode.toLowerCase()}`);
		if (mode === "Hold") {
			rm.class(`ui5MiscUtilConfirmAction--hold-${holdVariant.toLowerCase()}`);
			if (holdVariant !== "Bar") {
				rm.class("ui5MiscUtilConfirmAction--circular");
			}
			if (iconOnly) {
				rm.class("ui5MiscUtilConfirmAction--icon-only");
			}
		}
		rm.class(`ui5MiscUtilConfirmAction--type-${type}`);
		if (!enabled) rm.class("ui5MiscUtilConfirmAction--disabled");
		if (blocked) rm.class("ui5MiscUtilConfirmAction--blocked");
		if (busy) rm.class("ui5MiscUtilConfirmAction--busy");
		if (control._isConfirmed()) rm.class("ui5MiscUtilConfirmAction--confirmed");
		if (control._isConfirmedBySlide()) rm.class("ui5MiscUtilConfirmAction--confirmed-slide");

		const width = control.getWidth();
		if (width) {
			rm.style("width", width);
			rm.style("min-width", "0");
		}
	},

	/** Renders the focusable interactive track/button surface. */
	renderTrack(rm: RenderManager, control: ConfirmAction): void {
		const mode = control.getMode();
		const id = control.getId();
		const isRing = mode === "Hold" && control.getHoldVariant() === "CircleRing";

		rm.openStart("div", `${id}-track`);
		rm.class("ui5MiscUtilConfirmActionTrack");
		rm.attr("tabindex", control.getEnabled() ? "0" : "-1");
		this.writeTrackAccessibility(rm, control);
		rm.openEnd();

		if (isRing) {
			this.renderProgressRing(rm, control);
			this.renderLabelLayer(rm, control, "base");
		} else {
			rm.openStart("div", `${id}-fill`)
				.class("ui5MiscUtilConfirmActionFill")
				.attr("aria-hidden", "true")
				.openEnd();
			rm.close("div");

			this.renderLabelLayer(rm, control, "base");
			this.renderLabelLayer(rm, control, "fill");
		}

		if (mode === "Slide") {
			this.renderThumb(rm, control);
		}

		rm.close("div");
	},

	/** Writes ARIA attributes and optional tooltip onto the track surface. */
	writeTrackAccessibility(rm: RenderManager, control: ConfirmAction): void {
		const id = control.getId();
		const reason = control.getDisabledReason().trim();
		const enabled = control.getEnabled();
		const busy = control.getBusy();
		const hasText = control.getText().trim().length > 0;
		const localDescribedBy: string[] = [];
		if (reason) localDescribedBy.push(`${id}-reason`);
		if (enabled && !reason && !busy) localDescribedBy.push(`${id}-hint`);

		const tooltip = control.getTooltip_AsString()?.trim() ?? "";

		rm.accessibilityState(control, {
			role: "button",
			busy: busy || null,
			label: !hasText && tooltip ? tooltip : undefined,
			// Icon-only: the self-reference keeps the aria-label next to any external label.
			labelledby: { value: `${id}-${hasText ? "label" : "track"}`, append: true },
			// A required label would add aria-required, which is invalid on a button.
			required: null,
			describedby:
				localDescribedBy.length > 0
					? { value: localDescribedBy.join(" "), append: true }
					: undefined,
		});

		if (tooltip) rm.attr("title", tooltip);
	},

	/** Renders the perimeter SVG radial progress ring in `Hold` + `CircleRing` mode. */
	renderProgressRing(rm: RenderManager, control: ConfirmAction): void {
		rm.openStart("svg", `${control.getId()}-ring`)
			.class("ui5MiscUtilConfirmActionRing")
			.attr("viewBox", "0 0 100 100")
			.attr("aria-hidden", "true")
			.attr("focusable", "false")
			.openEnd();
		rm.openStart("g").attr("transform", "rotate(-90 50 50)").openEnd();
		rm.openStart("circle")
			.class("ui5MiscUtilConfirmActionRingTrack")
			.attr("cx", "50")
			.attr("cy", "50")
			.attr("r", "46")
			.attr("fill", "none")
			.openEnd();
		rm.close("circle");
		rm.openStart("circle")
			.class("ui5MiscUtilConfirmActionRingProgress")
			.attr("cx", "50")
			.attr("cy", "50")
			.attr("r", "46")
			.attr("fill", "none")
			.attr("pathLength", "100")
			.openEnd();
		rm.close("circle");
		rm.close("g");
		rm.close("svg");
	},

	/**
	 * Renders one label layer (`base` for unfilled surface and accessible name,
	 * `fill` for the `aria-hidden` progress-clipped inverse-contrast overlay).
	 */
	renderLabelLayer(rm: RenderManager, control: ConfirmAction, variant: "base" | "fill"): void {
		const mode = control.getMode();
		const icon = control.getIcon().trim();
		const displayText = control.getText();
		const idSuffix = variant === "base" ? "label" : "labelFill";
		rm.openStart("span", `${control.getId()}-${idSuffix}`)
			.class("ui5MiscUtilConfirmActionLabel")
			.class(`ui5MiscUtilConfirmActionLabel--${variant}`);
		if (variant === "fill") {
			rm.attr("aria-hidden", "true");
		}
		rm.openEnd();

		if (mode === "Hold" && icon) {
			rm.icon(icon, ["ui5MiscUtilConfirmActionIcon"], {
				id: `${control.getId()}-${idSuffix}-icon`,
				"aria-hidden": "true",
				title: null,
				"aria-label": null,
			});
		}
		rm.openStart("span", `${control.getId()}-${idSuffix}-text`)
			.class("ui5MiscUtilConfirmActionLabelText")
			.openEnd();
		if (displayText.trim().length > 0) {
			rm.text(displayText);
		}
		rm.close("span");

		rm.close("span");
	},

	/** Renders the draggable thumb handle in `Slide` mode. */
	renderThumb(rm: RenderManager, control: ConfirmAction): void {
		const icon = control.getIcon().trim();
		rm.openStart("div", `${control.getId()}-thumb`)
			.class("ui5MiscUtilConfirmActionThumb")
			.attr("aria-hidden", "true")
			.openEnd();

		if (icon) {
			rm.icon(icon, ["ui5MiscUtilConfirmActionThumbIcon"], {
				id: `${control.getId()}-thumb-icon`,
				"aria-hidden": "true",
				title: null,
				"aria-label": null,
			});
		} else {
			rm.openStart("svg")
				.class("ui5MiscUtilConfirmActionChevron")
				.attr("viewBox", "0 0 16 16")
				.attr("aria-hidden", "true")
				.attr("focusable", "false")
				.openEnd();
			rm.openStart("path")
				.attr("d", "M6 3.5L10.5 8L6 12.5")
				.attr("fill", "none")
				.attr("stroke", "currentColor")
				.attr("stroke-width", "2")
				.attr("stroke-linecap", "round")
				.attr("stroke-linejoin", "round")
				.openEnd();
			rm.close("path");
			rm.close("svg");
		}

		rm.close("div");
	},

	/** Renders the inline disabled/blocked reason below the track. */
	renderReason(rm: RenderManager, control: ConfirmAction): void {
		rm.openStart("div", `${control.getId()}-reason`)
			.class("ui5MiscUtilConfirmActionReason")
			.openEnd();
		rm.text(control.getDisabledReason().trim());
		rm.close("div");
	},

	/** Renders the visually hidden interaction hint referenced by `aria-describedby`. */
	renderHint(rm: RenderManager, control: ConfirmAction): void {
		rm.openStart("span", `${control.getId()}-hint`)
			.class("ui5MiscUtilConfirmActionSrOnly")
			.attr("aria-hidden", "true")
			.openEnd();
		rm.text(control._getHintText());
		rm.close("span");
	},
};

/**
 * Renderer for `ui5.misc.util.actions.ConfirmAction`.
 *
 * Created with `Renderer.extend` so subclasses can extend and override
 * individual rendering hooks cleanly.
 *
 * @namespace ui5.misc.util.actions
 * @since 0.1.0
 */
const ConfirmActionRenderer: typeof rendererDef = Renderer.extend(
	"ui5.misc.util.actions.ConfirmActionRenderer",
	rendererDef,
) as typeof rendererDef;

export default ConfirmActionRenderer;
