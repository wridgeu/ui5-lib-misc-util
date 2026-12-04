import type { MetadataOptions } from "sap/ui/core/Element";
import {
	computeLayerLayout,
	orientSnapshotBoxes,
	type OrientedStackBox,
	type StackLayerLayout,
	type StackSnapshot,
} from "./StackHelper";
import StackViewBase from "./StackViewBase";
import StackLayerViewRenderer from "./StackLayerViewRenderer";

/**
 * Orthographic 2D top-down layer slice control for `stackvis`.
 *
 * When `activeLayer >= 1`, renders only items in that layer with an optional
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
 * @namespace ui5.misc.util.stackvis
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
			/** Logical SVG viewBox width in pixels. */
			viewBoxWidth: { type: "int", group: "Dimension", defaultValue: 380 },
			/** Logical SVG viewBox height in pixels. */
			viewBoxHeight: { type: "int", group: "Dimension", defaultValue: 260 },
		},
	};

	static readonly renderer = StackLayerViewRenderer;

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
}
