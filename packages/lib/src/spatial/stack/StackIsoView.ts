import type { MetadataOptions } from "sap/ui/core/Element";
import {
	createIsometricProjection,
	type OrientedStackBox,
	type StackProjectionStrategy,
} from "./StackHelper";
import StackViewBase from "./StackViewBase";
import StackIsoViewRenderer from "./StackIsoViewRenderer";

/**
 * Isometric 3D visualization control for stacked items on a load carrier
 * (e.g. cartons, crates, drums, and slip-sheets on a Euro pallet).
 *
 * Syncs with sibling `StackElevationView` and `StackLayerView` controls via
 * standard UI5 two-way bindings on `items`, `selectedKey`, `activeLayer`,
 * and `orientation`.
 *
 * Extension points:
 * - Register custom item shapes via `registerStackShape` or override
 *   `resolveShapeRenderer` on a subclass.
 * - Override {@link createProjection} in a subclass to plug in a custom
 *   `StackProjectionStrategy` (e.g. dimetric or cabinet projection).
 * - Override `StackIsoViewRenderer` hooks by declaring a partial
 *   `static renderer = { apiVersion: 4, renderOverlay() { ... } }` on a
 *   subclass; UI5 derives it from `StackIsoViewRenderer` via `Renderer.extend`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export default class StackIsoView extends StackViewBase {
	/**
	 * Constructs a new StackIsoView. Delegates to `StackViewBase`; use the
	 * {@link $StackIsoViewSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $StackIsoViewSettings);
	constructor(id?: string, settings?: $StackIsoViewSettings);
	constructor(id?: string, settings?: $StackIsoViewSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * Opacity applied to items outside `activeLayer` when `activeLayer > 0`.
			 * Clamped to `[0.05, 1]`.
			 */
			dimmedLayerOpacity: { type: "float", group: "Appearance", defaultValue: 0.2 },
			/**
			 * Logical SVG viewBox width in pixels (clamped to a minimum of `120`).
			 * Controls aspect ratio; the SVG scales to fit the container width.
			 */
			viewBoxWidth: { type: "int", group: "Dimension", defaultValue: 440 },
			/** Logical SVG viewBox height in pixels (clamped to a minimum of `120`). */
			viewBoxHeight: { type: "int", group: "Dimension", defaultValue: 300 },
		},
	};

	static readonly renderer: Partial<typeof StackIsoViewRenderer> = StackIsoViewRenderer;

	/**
	 * Extension hook returning the 3D-to-2D projection strategy for rendering.
	 * Subclasses can override this to customize axonometric angles or framing.
	 */
	public createProjection(
		orientedLength: number,
		orientedWidth: number,
		maxVisualZ: number,
		baseDepth: number,
		viewWidth: number,
		viewHeight: number,
		orientedBoxes: readonly OrientedStackBox[] = [],
	): { strategy: StackProjectionStrategy; scale: number } {
		return createIsometricProjection(
			orientedLength,
			orientedWidth,
			maxVisualZ,
			baseDepth,
			viewWidth,
			viewHeight,
			28,
			orientedBoxes,
		);
	}
}
