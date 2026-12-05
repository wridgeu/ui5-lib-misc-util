// #region doc:stackvis-rollcage
import type RenderManager from "sap/ui/core/RenderManager";
import {
	getOrientedBaseSize,
	type Point2D,
	type StackProjectionStrategy,
	type StackSnapshot,
} from "ui5/misc/util/spatial/stack/StackHelper";
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import StackIsoViewRenderer from "ui5/misc/util/spatial/stack/StackIsoViewRenderer";

/** Heights (as a fraction of the cage height) of the horizontal mesh rails. */
const RAIL_RATIOS = [0.25, 0.5, 0.75, 1];

/**
 * Draws one half of the cage. The iso camera is fixed: in the oriented frame
 * corner (0, 0) is the far corner and (W, D) the near one. `back` draws the far
 * post and the two far walls (x = 0, y = 0); `front` draws the other three posts
 * and the two near walls.
 */
function renderCage(
	rm: RenderManager,
	part: "back" | "front",
	w: number,
	d: number,
	h: number,
	proj: StackProjectionStrategy,
): void {
	const posts: [number, number][] =
		part === "back"
			? [[0, 0]]
			: [
					[w, 0],
					[w, d],
					[0, d],
				];
	const wall: [number, number][] =
		part === "back"
			? [
					[0, d],
					[0, 0],
					[w, 0],
				]
			: [
					[w, 0],
					[w, d],
					[0, d],
				];
	const points = (pts: Point2D[]): string =>
		pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

	rm.openStart("g")
		.class("demoStackvisRollCage")
		.class(`demoStackvisRollCage--${part}`)
		.attr("aria-hidden", "true")
		.openEnd();
	for (const [x, y] of posts) {
		rm.openStart("polyline")
			.class("demoStackvisRollCage__post")
			.attr("points", points([proj.project(x, y, 0), proj.project(x, y, h)]))
			.openEnd()
			.close("polyline");
	}
	for (const ratio of RAIL_RATIOS) {
		rm.openStart("polyline")
			.class("demoStackvisRollCage__rail")
			.attr("points", points(wall.map(([x, y]) => proj.project(x, y, h * ratio))))
			.openEnd()
			.close("polyline");
	}
	rm.close("g");
}

/**
 * Demo-app subclass of `StackIsoView` that draws a roll cage (wire container)
 * up to `maxHeight` around the load. The far walls render in `renderBase`, before
 * the items, so the load hides them. The near walls render in `renderOverlay`,
 * after the items, translucent so the load stays readable. Every other renderer
 * hook is inherited from `StackIsoViewRenderer`.
 *
 * @namespace demo.util.app.control
 */
export default class RollCageIsoView extends StackIsoView {
	static readonly metadata = {
		properties: {
			/** Draws the cage; `false` renders a plain `StackIsoView`. */
			showCage: { type: "boolean", defaultValue: true },
		},
	};

	static renderer = {
		apiVersion: 4,
		renderBase(
			this: typeof StackIsoViewRenderer,
			rm: RenderManager,
			control: StackIsoView,
			w: number,
			d: number,
			baseDepth: number,
			proj: StackProjectionStrategy,
		): void {
			StackIsoViewRenderer.renderBase.call(this, rm, control, w, d, baseDepth, proj);
			const h = control.getMaxHeight();
			if (control.getProperty("showCage") && h > 0) {
				renderCage(rm, "back", w, d, h, proj);
			}
		},
		renderOverlay(
			rm: RenderManager,
			control: StackIsoView,
			snapshot: StackSnapshot,
			proj: StackProjectionStrategy,
		): void {
			const h = control.getMaxHeight();
			if (!control.getProperty("showCage") || h <= 0) {
				return;
			}
			// renderOverlay gets the unrotated base; swap length/width for Left/Right.
			const { orientedLength, orientedWidth } = getOrientedBaseSize(
				snapshot.baseLength,
				snapshot.baseWidth,
				control.getOrientation(),
			);
			renderCage(rm, "front", orientedLength, orientedWidth, h, proj);
		},
	};
}
// #endregion doc:stackvis-rollcage
