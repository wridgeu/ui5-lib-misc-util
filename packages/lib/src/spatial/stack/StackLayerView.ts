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
 * @since 0.1.0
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
			 * When `true` (default), a selected layer shows dashed outlines of
			 * the nearest populated layer below it by elevation. With a missing
			 * layer ID, the nearest lower populated ID supplies the outline.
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
