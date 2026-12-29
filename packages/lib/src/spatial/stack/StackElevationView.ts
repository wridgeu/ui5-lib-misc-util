import type { MetadataOptions } from "sap/ui/core/Element";
import {
	computeElevationLayout,
	orientSnapshotBoxes,
	type OrientedStackBox,
	type StackElevationLayout,
	type StackSnapshot,
} from "./StackHelper";
import StackViewBase from "./StackViewBase";
import StackElevationViewRenderer from "./StackElevationViewRenderer";
import { applyRovingTabIndex, type MarkedEvent } from "../GridDomUtils";

/**
 * Orthographic 2D side-elevation control and interactive layer stepper for
 * `spatial/stack`. Displays vertical stack profile, carrier deck, `maxHeight`
 * clearance line, and keyboard/pointer-accessible layer bands (`L1`, `L2`, …)
 * that drive two-way bound `activeLayer`.
 *
 * Syncs with `StackIsoView` and `StackLayerView` through shared model bindings
 * (`items`, `selectedKey`, `activeLayer`, `orientation`).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export default class StackElevationView extends StackViewBase {
	/**
	 * Constructs a new StackElevationView. Delegates to `StackViewBase`; use the
	 * {@link $StackElevationViewSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $StackElevationViewSettings);
	constructor(id?: string, settings?: $StackElevationViewSettings);
	constructor(id?: string, settings?: $StackElevationViewSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * When `true` (default), clicking or activating the currently active layer
			 * band toggles `activeLayer` back to `0` (All layers). When `false`,
			 * activating a band always selects that layer.
			 */
			allowToggleAll: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
			 * Clamped to `[0.05, 1]`.
			 */
			dimmedLayerOpacity: { type: "float", group: "Appearance", defaultValue: 0.3 },
			/** Logical SVG viewBox width in pixels (clamped to a minimum of `120`). */
			viewBoxWidth: { type: "int", group: "Dimension", defaultValue: 320 },
			/** Logical SVG viewBox height in pixels (clamped to a minimum of `120`). */
			viewBoxHeight: { type: "int", group: "Dimension", defaultValue: 260 },
		},
	};

	static readonly renderer: Partial<typeof StackElevationViewRenderer> =
		StackElevationViewRenderer;

	/**
	 * Computes the 2D elevation layout transform for rendering or subclass overlays.
	 */
	public computeLayout(
		snapshot: StackSnapshot = this.getStackSnapshot(),
		orientedBoxes?: readonly OrientedStackBox[],
		baseDepth?: number,
		wallHeight?: number,
	): StackElevationLayout {
		const orientation = this.getOrientation();
		const oriented = orientedBoxes ?? orientSnapshotBoxes(snapshot, orientation);
		const vw = Number.isFinite(this.getViewBoxWidth())
			? Math.max(120, this.getViewBoxWidth())
			: 320;
		const vh = Number.isFinite(this.getViewBoxHeight())
			? Math.max(120, this.getViewBoxHeight())
			: 260;
		const carrier =
			baseDepth === undefined || wallHeight === undefined
				? this.resolveCarrierRenderer(this.getCarrier())
				: undefined;
		return computeElevationLayout(
			snapshot,
			orientation,
			oriented,
			baseDepth ?? this.getBaseDepth(carrier),
			this.getShowMaxHeight(),
			vw,
			vh,
			wallHeight ?? this.getCarrierWallHeight(snapshot, carrier),
		);
	}

	/** Handles layer band activation, toggling back to `0` (all) when `allowToggleAll` is enabled. */
	protected override onLayerBandTap(layer: number, browserEvent?: Event): void {
		const nextLayer = this.getAllowToggleAll() && this.getActiveLayer() === layer ? 0 : layer;
		this.activateLayer(nextLayer, browserEvent);
	}

	/** Preserves focus on the active layer band across re-renders triggered by `setActiveLayer`. */
	public override getFocusInfo(): { preventScroll?: boolean; bandId?: string } {
		const info = super.getFocusInfo() as { preventScroll?: boolean; bandId?: string };
		const dom = this.getDomRef();
		const active = document.activeElement;
		const bandEl =
			active instanceof Element ? active.closest("[data-stackvis-band-layer]") : null;
		if (bandEl && dom?.contains(bandEl) && bandEl.id) {
			info.bandId = bandEl.id;
		}
		return info;
	}

	private _syncBandRovingTabIndex(dom: Element, activeBand: Element): void {
		applyRovingTabIndex(
			dom.querySelectorAll<Element>("[data-stackvis-band-layer]"),
			activeBand,
		);
	}

	/** Keeps layer-band roving tabindex synced on direct pointer or programmatic focus. */
	public override onfocusin(oEvent: jQuery.Event): void {
		const target = oEvent.target instanceof Element ? oEvent.target : null;
		const dom = this.getDomRef();
		const bandEl = target?.closest("[data-stackvis-band-layer]");
		if (bandEl && dom?.contains(bandEl)) {
			this._syncBandRovingTabIndex(dom, bandEl);
			return;
		}
		super.onfocusin(oEvent);
	}

	/** Restores focus onto the previously focused layer band without jump-scrolling the viewport. */
	public override applyFocusInfo(oFocusInfo: { preventScroll?: boolean; bandId?: string }): this {
		const dom = this.getDomRef();
		if (oFocusInfo?.bandId && dom) {
			const bandEl: Element | null = document.getElementById(oFocusInfo.bandId);
			if (
				bandEl &&
				dom.contains(bandEl) &&
				(bandEl instanceof HTMLElement || bandEl instanceof SVGElement)
			) {
				this._syncBandRovingTabIndex(dom, bandEl);
				bandEl.focus({ preventScroll: oFocusInfo.preventScroll !== false });
				return this;
			}
		}
		return super.applyFocusInfo(oFocusInfo);
	}

	private _moveBandFocus(
		oEvent: jQuery.Event & MarkedEvent,
		getNextIndex: (idx: number, len: number) => number,
	): boolean {
		const target = oEvent.target instanceof Element ? oEvent.target : null;
		const bandEl = target?.closest("[data-stackvis-band-layer]");
		const dom = this.getDomRef();
		if (oEvent.isMarked?.() || !bandEl || !dom?.contains(bandEl)) return false;
		const bands = Array.from(dom.querySelectorAll<Element>("[data-stackvis-band-layer]"));
		const idx = bands.indexOf(bandEl);
		if (idx < 0) return false;
		oEvent.preventDefault();
		oEvent.setMarked?.();
		const next = bands[getNextIndex(idx, bands.length)];
		this._syncBandRovingTabIndex(dom, next);
		if (next instanceof HTMLElement || next instanceof SVGElement) {
			next.focus();
		}
		return true;
	}

	/** Moves up through layer bands with wraparound, or delegates to item navigation. */
	public override onsapup(oEvent: jQuery.Event & MarkedEvent): void {
		if (!this._moveBandFocus(oEvent, (i, n) => (i + 1) % n)) {
			super.onsapup(oEvent);
		}
	}

	/** Moves down through layer bands with wraparound, or delegates to item navigation. */
	public override onsapdown(oEvent: jQuery.Event & MarkedEvent): void {
		if (!this._moveBandFocus(oEvent, (i, n) => (i - 1 + n) % n)) {
			super.onsapdown(oEvent);
		}
	}

	/** Focuses the first band when navigating layers, or the first focusable item otherwise. */
	public override onsaphome(oEvent: jQuery.Event & MarkedEvent): void {
		if (!this._moveBandFocus(oEvent, () => 0)) {
			super.onsaphome(oEvent);
		}
	}

	/** Focuses the last band when navigating layers, or the last focusable item otherwise. */
	public override onsapend(oEvent: jQuery.Event & MarkedEvent): void {
		if (!this._moveBandFocus(oEvent, (_i, n) => n - 1)) {
			super.onsapend(oEvent);
		}
	}
}
