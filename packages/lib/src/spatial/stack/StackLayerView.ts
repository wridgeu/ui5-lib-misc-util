import type { MetadataOptions } from "sap/ui/core/Element";
import {
	computeLayerLayout,
	orientSnapshotBoxes,
	unorientPoint,
	type OrientedStackBox,
	type Point2D,
	type StackLayerLayout,
	type StackSnapshot,
} from "./StackHelper";
import StackViewBase from "./StackViewBase";
import StackLayerViewRenderer from "./StackLayerViewRenderer";

/**
 * Orthographic 2D top-down layer slice control for `spatial/stack`.
 *
 * When `activeLayer >= 1`, renders only items occupying that layer (see
 * `activeLayer` on `StackViewBase`) with an optional
 * dashed support underlay (`showUnderlay="true"`) showing items from the
 * nearest populated lower layer underneath. When `activeLayer === 0`, renders
 * a composite bird's-eye view of all layers sorted bottom-to-top.
 *
 * Syncs with `StackIsoView` and `StackElevationView` through shared model
 * bindings (`items`, `selectedKey`, `activeLayer`, `orientation`).
 *
 * Exposes {@link computeLayout} (`toSvg` / `fromSvg`) so custom subclasses can
 * hit-test and snap pointer coordinates without duplicating renderer math.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export default class StackLayerView extends StackViewBase {
	/**
	 * Constructs a new StackLayerView. Delegates to `StackViewBase`; use the
	 * {@link $StackLayerViewSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $StackLayerViewSettings);
	constructor(id?: string, settings?: $StackLayerViewSettings);
	constructor(id?: string, settings?: $StackLayerViewSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * When `true` (default) and `activeLayer > 1`, renders dashed outlines of
			 * the nearest populated lower layer underneath to show physical support.
			 */
			showUnderlay: { type: "boolean", group: "Appearance", defaultValue: true },
			/** Logical SVG viewBox width in pixels (clamped to a minimum of `120`). */
			viewBoxWidth: { type: "int", group: "Dimension", defaultValue: 380 },
			/** Logical SVG viewBox height in pixels (clamped to a minimum of `120`). */
			viewBoxHeight: { type: "int", group: "Dimension", defaultValue: 260 },
		},
	};

	static readonly renderer: Partial<typeof StackLayerViewRenderer> = StackLayerViewRenderer;

	/**
	 * Computes the 2D top-down layout transform (`toSvg` / `fromSvg`) for rendering
	 * or interactive pointer hit-testing in subclasses.
	 */
	public computeLayout(
		snapshot: StackSnapshot = this.getStackSnapshot(),
		orientedBoxes?: readonly OrientedStackBox[],
	): StackLayerLayout {
		const orientation = this.getOrientation();
		const oriented = orientedBoxes ?? orientSnapshotBoxes(snapshot, orientation);
		const vw = Number.isFinite(this.getViewBoxWidth())
			? Math.max(120, this.getViewBoxWidth())
			: 380;
		const vh = Number.isFinite(this.getViewBoxHeight())
			? Math.max(120, this.getViewBoxHeight())
			: 260;
		return computeLayerLayout(snapshot, orientation, oriented, vw, vh);
	}

	/**
	 * Converts viewport client coordinates (`clientX`, `clientY`) into SVG `viewBox`
	 * coordinates, accounting for CSS scaling and `preserveAspectRatio="xMidYMid meet"` letterboxing.
	 */
	public clientToSvg(clientX: number, clientY: number): Point2D | null {
		const svg = this.getDomRef("svg") as SVGSVGElement | null;
		if (!svg || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
		const ctm = svg.getScreenCTM?.();
		if (ctm && Math.abs(ctm.a * ctm.d - ctm.b * ctm.c) > 1e-9) {
			const inv = ctm.inverse();
			const pt = {
				x: clientX * inv.a + clientY * inv.c + inv.e,
				y: clientX * inv.b + clientY * inv.d + inv.f,
			};
			if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
				return pt;
			}
		}
		const rect = svg.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return null;
		const rawW = this.getViewBoxWidth();
		const rawH = this.getViewBoxHeight();
		const vw = Number.isFinite(rawW) ? Math.max(120, rawW) : 380;
		const vh = Number.isFinite(rawH) ? Math.max(120, rawH) : 260;
		const scale = Math.min(rect.width / vw, rect.height / vh);
		const padX = (rect.width - vw * scale) / 2;
		const padY = (rect.height - vh * scale) / 2;
		return {
			x: (clientX - rect.left - padX) / scale,
			y: (clientY - rect.top - padY) / scale,
		};
	}

	/**
	 * Converts viewport client coordinates (`clientX`, `clientY`) into world carrier
	 * coordinates `(x, y)` (inverse-rotated from the current `orientation`), suitable for
	 * `checkPlacement(x, y, ...)` or placing new `StackItem`s.
	 */
	public clientToCarrier(clientX: number, clientY: number): Point2D | null {
		const svgPt = this.clientToSvg(clientX, clientY);
		if (!svgPt) return null;
		const snap = this.getStackSnapshot();
		const layout = this.computeLayout(snap);
		const orientedPt = layout.fromSvg(svgPt.x, svgPt.y);
		return unorientPoint(
			orientedPt.x,
			orientedPt.y,
			snap.baseLength,
			snap.baseWidth,
			this.getOrientation(),
		);
	}
}
