import Renderer from "sap/ui/core/Renderer";
import type RenderManager from "sap/ui/core/RenderManager";
import LabelEnablement from "sap/ui/core/LabelEnablement";
import { normalizeBuiltInState } from "../StateText";
import { toCssTextAlign } from "../TextAlign";
import type { NormalizedStackBox, StackSnapshot } from "./StackHelper";
import type { StackCarrierRenderer } from "./StackCarrierRegistry";
import type { StackShapeRenderer } from "./StackShapeRegistry";
import type StackViewBase from "./StackViewBase";

const PILL_MIN_WIDTH = 54;
const PILL_CHAR_WIDTH = 5.6;
const PILL_HORIZONTAL_PADDING = 12;
const PILL_HEIGHT = 16;
const PILL_CORNER_RADIUS = 3;
const PILL_BASELINE_OFFSET = 3;

/**
 * Minimum inset from SVG `viewBox` edges when clamping `maxHeight` pill coordinates.
 *
 * @internal
 */
export const MAX_HEIGHT_PILL_VIEWBOX_MARGIN = 2;

/**
 * Computes the SVG bounding dimensions for a `maxHeight` threshold pill label.
 *
 * @internal
 */
export function measureMaxHeightPill(label: string): { width: number; height: number } {
	return {
		width: Math.max(PILL_MIN_WIDTH, label.length * PILL_CHAR_WIDTH + PILL_HORIZONTAL_PADDING),
		height: PILL_HEIGHT,
	};
}

/**
 * Applies the base item class and semantic/state/category/diagnostic modifier
 * classes (`--selected`, `--dimmed`, `--continued`, `--overhang`, `--exceedsHeight`)
 * onto an open SVG `<g>` element.
 */
function applyItemClasses(
	rm: RenderManager,
	control: StackViewBase,
	box: NormalizedStackBox,
	isSelected: boolean,
	isDimmed: boolean,
): void {
	rm.class("ui5MiscUtilStackItem");
	const normalizedState = normalizeBuiltInState(box.state);
	if (normalizedState) rm.class(`ui5MiscUtilStackItem--${normalizedState}`);
	if (box.category) rm.class(`ui5MiscUtilStackItem--cat-${box.category}`);
	if (isSelected) rm.class("ui5MiscUtilStackItem--selected");
	if (isDimmed) rm.class("ui5MiscUtilStackItem--dimmed");
	// In a focused layer above its seat, the item is space already taken, not work for this layer.
	const activeLayer = control.getActiveLayer();
	if (activeLayer !== box.layer && box.layers.includes(activeLayer)) {
		rm.class("ui5MiscUtilStackItem--continued");
	}
	if (box.overhang && control.getShowOverhang()) rm.class("ui5MiscUtilStackItem--overhang");
	if (box.exceedsMaxHeight && control.getShowMaxHeight()) {
		rm.class("ui5MiscUtilStackItem--exceedsHeight");
	}
}

/**
 * Base renderer prototype inherited by `StackIsoViewRenderer`,
 * `StackElevationViewRenderer`, and `StackLayerViewRenderer`.
 *
 * Every rendering phase is invoked via `this.*` so control subclasses (via a
 * partial `static renderer = { apiVersion: 4, ... }`, which UI5 derives from
 * the concrete renderer via `Renderer.extend`) can override any rendering step
 * (`getRootClass`, `hasHeader`, `renderOuter`, `renderHeader`, `renderShell`,
 * `openSvg`, `renderSvg`, `renderDefs`, `renderCarrierPart`, `formatItemLabel`,
 * `formatMaxHeightLabel`, `renderMaxHeightPill`, `openItemsContainer`, `openItemGroup`) independently.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
const StackViewBaseRenderer = {
	/** Lets UI5 reuse the stack view DOM when only its parent changes. */
	apiVersion: 4,

	/** Renders the shared view frame and delegates the projection to the concrete renderer. */
	render(rm: RenderManager, control: StackViewBase): void {
		this.renderOuter(rm, control);
	},

	/**
	 * Returns the concrete view-specific CSS root class (overridden by subclasses).
	 */
	getRootClass(_control: StackViewBase): string {
		return "";
	},

	/**
	 * Returns `true` when the control emits a property-driven or aggregation-driven header.
	 */
	hasHeader(control: StackViewBase): boolean {
		return (
			control.getHeader().length > 0 || Boolean(control.getTitle() || control.getSubtitle())
		);
	},

	/**
	 * Outer flex wrapper holding `[header, shell]`.
	 */
	renderOuter(rm: RenderManager, control: StackViewBase): void {
		rm.openStart("div", control).class("ui5MiscUtilStackView");
		const rootClass = this.getRootClass(control);
		if (rootClass) rm.class(rootClass);
		rm.attr("tabindex", "-1");
		const tooltip = control.getTooltip_AsString();
		if (tooltip) rm.attr("title", tooltip);
		if (control.getCornerShape() === "Sharp") rm.class("ui5MiscUtilStackView--sharp");
		if (!control.getSelectionEnabled()) rm.class("ui5MiscUtilStackView--nonSelectable");
		const width = control.getWidth();
		const height = control.getHeight();
		if (width) rm.style("width", width);
		if (height) rm.style("height", height);
		rm.openEnd();

		this.renderHeader(rm, control);
		this.renderShell(rm, control);

		rm.close("div");
	},

	/**
	 * Renders the optional header above the shell.
	 */
	renderHeader(rm: RenderManager, control: StackViewBase): void {
		if (!this.hasHeader(control)) return;

		const headerId = `${control.getId()}-header`;
		const headerControls = control.getHeader();
		const title = control.getTitle();
		const subtitle = control.getSubtitle();

		rm.openStart("div", headerId).class("ui5MiscUtilStackView__header");
		if (headerControls.length === 0) {
			rm.style(
				"--ui5MiscUtilStackView-headerAlign",
				toCssTextAlign(control.getHeaderTextAlign()),
			);
		}
		rm.openEnd();

		if (headerControls.length > 0) {
			for (const child of headerControls) {
				rm.renderControl(child);
			}
		} else {
			if (title) {
				rm.openStart("span", `${headerId}-title`)
					.class("ui5MiscUtilStackView__title")
					.openEnd()
					.text(title)
					.close("span");
			}
			if (subtitle) {
				rm.openStart("span", `${headerId}-subtitle`)
					.class("ui5MiscUtilStackView__subtitle")
					.openEnd()
					.text(subtitle)
					.close("span");
			}
		}

		rm.close("div");
	},

	/**
	 * Bordered shell container with conditional `role="region"` landmark.
	 */
	renderShell(rm: RenderManager, control: StackViewBase): void {
		const hasHeader = this.hasHeader(control);
		const hasExternalLabel =
			control.getAriaLabelledBy().length > 0 ||
			LabelEnablement.getReferencingLabels(control).length > 0;

		rm.openStart("div", `${control.getId()}-shell`).class("ui5MiscUtilStackView__shell");
		if (control.getCornerShape() === "Sharp") {
			rm.class("ui5MiscUtilStackView__shell--sharp");
		}
		if (hasHeader || hasExternalLabel) {
			const shellA11y: { role: string; labelledby?: { value: string; append: boolean } } = {
				role: "region",
			};
			if (hasHeader) {
				shellA11y.labelledby = { value: `${control.getId()}-header`, append: true };
			}
			rm.accessibilityState(control, shellA11y);
		}
		rm.openEnd();

		this.renderSvg(rm, control);

		rm.close("div");
	},

	/**
	 * Opens the root `<svg>` element with shared class, role, and `viewBox`.
	 */
	openSvg(rm: RenderManager, control: StackViewBase, vw: number, vh: number): void {
		rm.openStart("svg", `${control.getId()}-svg`)
			.class("ui5MiscUtilStackView__svg")
			.attr("role", "group")
			.attr("viewBox", `0 0 ${vw} ${vh}`)
			.attr("preserveAspectRatio", "xMidYMid meet")
			.openEnd();
	},

	/**
	 * Renders the SVG canvas inside the shell (overridden by concrete renderers).
	 */
	renderSvg(_rm: RenderManager, _control: StackViewBase): void {
		// Concrete subclasses implement SVG rendering.
	},

	/**
	 * Resolves every distinct shape in `snapshot` once, emits `<defs>` deduplicated
	 * by shape renderer instance (plus the active carrier's `renderDefs`), and
	 * returns the per-render shape map.
	 */
	renderDefs(
		rm: RenderManager,
		control: StackViewBase,
		snapshot: StackSnapshot,
		carrier: StackCarrierRenderer = control.resolveCarrierRenderer(control.getCarrier()),
	): Map<string, StackShapeRenderer> {
		const shapeMap = new Map<string, StackShapeRenderer>();
		const defsRenderers = new Set<
			StackShapeRenderer & { renderDefs: NonNullable<StackShapeRenderer["renderDefs"]> }
		>();

		for (const box of snapshot.boxes) {
			if (shapeMap.has(box.shape)) continue;
			const renderer = control.resolveShapeRenderer(box.shape);
			shapeMap.set(box.shape, renderer);
			if (renderer.renderDefs) {
				defsRenderers.add(
					renderer as StackShapeRenderer & {
						renderDefs: NonNullable<StackShapeRenderer["renderDefs"]>;
					},
				);
			}
		}

		if (defsRenderers.size > 0 || carrier.renderDefs) {
			rm.openStart("defs").openEnd();
			const controlId = control.getId();
			carrier.renderDefs?.(rm, controlId);
			for (const renderer of defsRenderers) {
				renderer.renderDefs(rm, controlId);
			}
			rm.close("defs");
		}

		return shapeMap;
	},

	/**
	 * Runs one carrier part inside an `aria-hidden`, click-through `<g>`
	 * (`ui5MiscUtilStackCarrier--back|front`, `data-carrier="{name}"`). The front
	 * group carries the clamped `carrierFrontOpacity`.
	 */
	renderCarrierPart(
		rm: RenderManager,
		control: StackViewBase,
		part: "back" | "front",
		draw: () => void,
	): void {
		rm.openStart("g")
			.class("ui5MiscUtilStackCarrier")
			.class(`ui5MiscUtilStackCarrier--${part}`)
			.attr("data-carrier", control.getCarrier().trim() || "Pallet")
			.attr("aria-hidden", "true");
		if (part === "front") {
			const raw = control.getCarrierFrontOpacity();
			const opacity = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.35;
			rm.attr("opacity", String(opacity));
		}
		rm.openEnd();
		draw();
		rm.close("g");
	},

	/**
	 * Formats the primary item label with optional `#sequence` prefix.
	 */
	formatItemLabel(control: StackViewBase, box: NormalizedStackBox): string {
		const text = box.title || box.key;
		const showSeq = control.getShowSequence() && box.sequence > 0;
		return showSeq ? `#${box.sequence} ${text}` : text;
	},

	/**
	 * Formats the `maxHeight` threshold pill label. Override in a view subclass
	 * renderer to customize the wording or return `""` to omit the pill while
	 * keeping the dashed height guide.
	 */
	formatMaxHeightLabel(control: StackViewBase, snapshot: StackSnapshot): string {
		const custom = control.getMaxHeightLabel().trim();
		return custom || control.getMaxHeightLabelText(snapshot);
	},

	/**
	 * Renders a compact threshold pill badge (`<rect>` + `<text>`) for `maxHeight`.
	 * When `pillW` is omitted, width is automatically measured from `label`.
	 */
	renderMaxHeightPill(
		rm: RenderManager,
		label: string,
		pillX: number,
		pillY: number,
		pillW?: number,
		pillH = PILL_HEIGHT,
	): void {
		const width = pillW ?? measureMaxHeightPill(label).width;
		rm.openStart("rect")
			.class("ui5MiscUtilStackMaxHeight__pill")
			.attr("x", pillX.toFixed(1))
			.attr("y", pillY.toFixed(1))
			.attr("width", width.toFixed(1))
			.attr("height", String(pillH))
			.attr("rx", String(PILL_CORNER_RADIUS))
			.openEnd()
			.close("rect");

		rm.openStart("text")
			.class("ui5MiscUtilStackMaxHeight__label")
			.attr("x", (pillX + width / 2).toFixed(1))
			.attr("y", (pillY + pillH / 2 + PILL_BASELINE_OFFSET).toFixed(1))
			.attr("text-anchor", "middle")
			.openEnd()
			.text(label)
			.close("text");
	},

	/**
	 * Opens the items container `<g>` with appropriate ARIA role (`listbox` when
	 * selectable, `list` when non-selectable) and accessible name.
	 */
	openItemsContainer(rm: RenderManager, control: StackViewBase): void {
		const hasHeader = this.hasHeader(control);
		rm.openStart("g", `${control.getId()}-items`)
			.class("ui5MiscUtilStackView__items")
			.accessibilityState({
				role: control.getSelectionEnabled() ? "listbox" : "list",
				labelledby: hasHeader ? `${control.getId()}-header` : undefined,
				label: hasHeader
					? undefined
					: control.getLibraryText(
							"STACKVIS_A11Y_ITEMS_REGION",
							undefined,
							"Stacked items",
						),
			})
			.openEnd();
	},

	/**
	 * Opens the interactive `<g>` wrapper for one visible `StackItem`, applying
	 * state, category, selection, dimming, continued, overhang, max-height, and ARIA
	 * attributes (`aria-labelledby` pointing to `<title>`).
	 */
	openItemGroup(
		rm: RenderManager,
		control: StackViewBase,
		box: NormalizedStackBox,
		isSelected: boolean,
		isDimmed: boolean,
		posInSet: number,
		setSize: number,
		itemOpacity?: number,
		onBeforeOpenEnd?: (r: RenderManager) => void,
	): void {
		const item = box.ref;
		const titleId = item
			? `${item.getId()}-title`
			: `${control.getId()}-item-${posInSet}-title`;
		const ariaText = item?.getTooltip_AsString() || control.buildItemAriaLabel(box);
		const selectable = control.getSelectionEnabled();

		rm.openStart("g", item);
		applyItemClasses(rm, control, box, isSelected, isDimmed);

		rm.attr("tabindex", "-1")
			.attr("data-stackvis-key", box.key)
			.attr("data-stackvis-layer", String(box.layer))
			.accessibilityState(item, {
				role: selectable ? "option" : "listitem",
				posinset: posInSet,
				setsize: setSize,
				labelledby: titleId,
				selected: selectable ? isSelected : undefined,
				current: !selectable && isSelected ? "true" : undefined,
			});

		if (itemOpacity !== undefined) {
			rm.style("opacity", String(itemOpacity));
		}
		onBeforeOpenEnd?.(rm);
		rm.openEnd();

		rm.openStart("title", titleId).openEnd().text(ariaText).close("title");
	},
};

/**
 * Combines the shared rendering methods with a view's own hooks. A named type
 * keeps inherited methods linked to their JSDoc in the emitted declarations.
 *
 * @private Referenced by the three concrete renderer declarations.
 */
export type StackRenderer<Hooks> = typeof StackViewBaseRenderer & Hooks;

/**
 * Creates a renderer inheriting from `StackViewBaseRenderer` via UI5's
 * `Renderer.extend` with full TypeScript typing for `this.*` dispatch across
 * inherited and own hooks.
 *
 * @internal
 */
export function extendStackRenderer<T extends Record<string, unknown>>(
	name: string,
	methods: T & ThisType<StackRenderer<T>>,
): StackRenderer<T> {
	return Renderer.extend.call(StackViewBaseRenderer, name, methods) as StackRenderer<T>;
}

export default StackViewBaseRenderer;
