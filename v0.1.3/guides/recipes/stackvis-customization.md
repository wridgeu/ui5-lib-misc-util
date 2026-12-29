# Recipes: `spatial/stack` Customization

Customization recipes for the [`spatial/stack` control family](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md): custom load carriers, handling unit shapes, CSS custom property theming, height-guide escape hatches, and view renderer subclassing.

For core multi-view setup, event handling, placement validation, pointer hit-testing, and progressive EWM configuration, see [Recipes: `spatial/stack`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis.md).

**Demo:** [`StackCarriers.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/util/StackCarriers.ts) · [`stackvis-categories.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/stackvis-categories.css) · [`Stackvis.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Stackvis.controller.ts)

## 1. Custom Load Carriers (`registerStackCarrier`)

Switch carriers through `carrier`, plus `baseLength`, `baseWidth`, `baseHeight`, `maxHeight`, and `unitLabel`:

```ts
const CARRIER_PRESETS = {
	euroPallet: {
		carrier: "Pallet",
		baseLength: 1200,
		baseWidth: 800,
		baseHeight: 144,
		maxHeight: 1600,
		unitLabel: "mm",
	},
	gmaPallet: {
		carrier: "Pallet",
		baseLength: 48,
		baseWidth: 40,
		baseHeight: 5.5,
		maxHeight: 72,
		unitLabel: "in",
	},
	kltTray: {
		carrier: "Platform",
		baseLength: 600,
		baseWidth: 400,
		baseHeight: 30,
		maxHeight: 500,
		unitLabel: "mm",
	},
} as const;
```

The library ships three built-in carriers: `Pallet`, `Platform`, and `None`. Register custom carriers (such as a roll cage, mesh box, ULD, or stillage) as a `StackCarrierRenderer`, using the same pattern as custom handling-unit shapes. Each carrier implements one required back method per view (drawn behind the items) and one optional front method (drawn over the items):

| View                 | Back (required)   | Front (optional)       |
| -------------------- | ----------------- | ---------------------- |
| `StackIsoView`       | `renderIso`       | `renderIsoFront`       |
| `StackElevationView` | `renderElevation` | `renderElevationFront` |
| `StackLayerView`     | `renderTop`       | `renderTopFront`       |

The library wraps each carrier part in an `aria-hidden`, click-through group. It applies `carrierFrontOpacity` to the front group so items stay readable and clickable. Return the carrier height from `getWallHeight` so auto-fit does not clip tall walls. Set `hasDeck: false` for deckless carriers. For non-rectangular interiors (such as a sloped air-freight ULD), implement optional `getCapacityVolume(geometry)` so `getStackSnapshot().capacityVolume` reflects true usable volume whenever `maxVolume` is unset.

Every context uses already-oriented dimensions. In `StackIsoView`, `farOutline` and `nearOutline` list the far-wall and near-wall corners for the active camera, so symmetric carriers draw directly along them. The demo roll cage builds on the `Platform` deck and adds corner posts and mesh rails:

```ts
import type RenderManager from "sap/ui/core/RenderManager";
import { StackCarrier } from "ui5/misc/util/library";
import { formatSvgPoints, type Point2D } from "ui5/misc/util/spatial/stack/StackHelper";
import {
	getStackCarrier,
	type ElevationCarrierContext,
	type IsoCarrierContext,
	type StackCarrierRenderer,
	type TopCarrierContext,
} from "ui5/misc/util/spatial/stack/StackCarrierRegistry";

function polyline(rm: RenderManager, cls: string, pts: readonly Point2D[], closed = false): void {
	rm.openStart(closed ? "polygon" : "polyline")
		.class(cls)
		.attr("points", formatSvgPoints(pts))
		.openEnd()
		.close(closed ? "polygon" : "polyline");
}

function rimRect(rm: RenderManager, ctx: TopCarrierContext, cls: string): void {
	const { layout } = ctx;
	polyline(
		rm,
		cls,
		[
			layout.toSvg(0, 0),
			layout.toSvg(layout.orientedLength, 0),
			layout.toSvg(layout.orientedLength, layout.orientedWidth),
			layout.toSvg(0, layout.orientedWidth),
		],
		true,
	);
}

/** Cage height above the deck; fixed hardware, independent of `maxHeight`. */
const ROLL_CAGE_HEIGHT = 1800;
const ROLL_CAGE_RAILS = [0.25, 0.5, 0.75, 1];

/** Posts at `posts`, horizontal mesh rails along the wall run `wall`. */
function renderCageIso(
	rm: RenderManager,
	ctx: IsoCarrierContext,
	posts: readonly (readonly [number, number])[],
	wall: readonly (readonly [number, number])[],
): void {
	const p = ctx.projection;
	const h = ctx.wallHeight;
	for (const [x, y] of posts) {
		polyline(rm, "demoCarrier__post", [p.project(x, y, 0), p.project(x, y, h)]);
	}
	for (const ratio of ROLL_CAGE_RAILS) {
		polyline(
			rm,
			"demoCarrier__rail",
			wall.map(([x, y]) => p.project(x, y, h * ratio)),
		);
	}
}

function renderCageElevationPosts(rm: RenderManager, ctx: ElevationCarrierContext): void {
	const { layout, wallHeight: h, length } = ctx;
	for (const x of [0, length]) {
		polyline(rm, "demoCarrier__post", [
			{ x: layout.toX(x), y: layout.toY(0) },
			{ x: layout.toX(x), y: layout.toY(h) },
		]);
	}
}

function renderCageElevation(rm: RenderManager, ctx: ElevationCarrierContext): void {
	const { layout, wallHeight: h, length } = ctx;
	renderCageElevationPosts(rm, ctx);
	for (const ratio of ROLL_CAGE_RAILS) {
		const y = layout.toY(h * ratio);
		polyline(rm, "demoCarrier__rail", [
			{ x: layout.toX(0), y },
			{ x: layout.toX(length), y },
		]);
	}
}

/**
 * Roll cage (wire container): a platform deck, four corner posts, and mesh rails.
 * In 3D iso, far walls render behind the load and near walls over it. In 2D elevation,
 * the back pass draws the full posts and rails behind the items while the front pass
 * draws only the outer left/right posts so horizontal rails never cut across solid boxes.
 */
export const RollCageCarrier: StackCarrierRenderer = {
	getWallHeight: () => ROLL_CAGE_HEIGHT,
	renderIso(rm, ctx) {
		getStackCarrier(StackCarrier.Platform).renderIso(rm, ctx);
		renderCageIso(rm, ctx, [ctx.farOutline[1]], ctx.farOutline);
	},
	renderIsoFront(rm, ctx) {
		renderCageIso(rm, ctx, ctx.nearOutline, ctx.nearOutline);
	},
	renderElevation(rm, ctx) {
		getStackCarrier(StackCarrier.Platform).renderElevation(rm, ctx);
		renderCageElevation(rm, ctx);
	},
	renderElevationFront: renderCageElevationPosts,
	renderTop: (rm, ctx) => getStackCarrier(StackCarrier.Platform).renderTop(rm, ctx),
	renderTopFront: (rm, ctx) => rimRect(rm, ctx, "demoCarrier__rim"),
};
```

Style the carrier SVG classes in your app stylesheet (important: set `fill: none` so `<polyline>` and `<polygon>` outlines do not paint as solid black fills):

```css
.demoCarrier__post,
.demoCarrier__rail,
.demoCarrier__rim {
	fill: none;
	stroke: var(--sapContent_NonInteractiveIconColor, #6a6d70);
	stroke-linecap: round;
	stroke-linejoin: round;
}
.demoCarrier__post {
	stroke-width: 2.2;
}
.demoCarrier__rail,
.demoCarrier__rim {
	stroke-width: 1.2;
}
```

Register it once, for example in `onInit`, and unregister it in `onExit`:

```ts
import {
	registerStackCarrier,
	unregisterStackCarrier,
} from "ui5/misc/util/spatial/stack/StackCarrierRegistry";
import { RollCageCarrier } from "../util/StackCarriers";

// In Controller#onInit():
registerStackCarrier("RollCage", RollCageCarrier);

// In Controller#onExit() (or Component#exit() in FLP):
unregisterStackCarrier("RollCage");
```

Then use it in XML like a built-in: `<stack:StackIsoView carrier="RollCage" ... />`. Bind `carrier` on all three views so they stay in sync.

![Roll Cage custom load carrier rendered in StackIsoView with platform deck, four corner posts, translucent near rails, and the 1600 mm max-height guide below the 1800 mm cage top](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-carrier-rollcage.png)

### Keeping 2D side elevations unobstructed (outer frame vs. front rails)

In 3D isometric views, translucent near-side rails reinforce enclosure. In an orthographic 2D side elevation (`StackElevationView`), horizontal front rails drawn _over_ items can cross near layer boundaries and make solid boxes look overlapped or translucent. Two options keep the side profile crisp:

- **Per-carrier (shown in `RollCageCarrier` above):** Draw the full posts and rails in `renderElevation` (behind the items, visible through open spaces) and draw only the outer left/right posts in `renderElevationFront` (`renderCageElevationPosts`), leaving the middle open over the load.
- **Per-view without changing the carrier:** Set `carrierFrontOpacity="0"` on `StackElevationView` while keeping the default `0.35` on `StackIsoView`.

| Before (horizontal rails in `renderElevationFront`)                                                                                            | After (outer posts only in `renderElevationFront`)                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ![Roll Cage side elevation with translucent front horizontal rails cutting across L2 and L3 boxes](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-elevation-front-before.png) | ![Roll Cage side elevation with outer posts only in front, keeping L2 and L3 boxes unobstructed while background rails remain visible in empty space](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-elevation-front-after.png) |

[`StackCarriers.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/util/StackCarriers.ts) has two more examples to copy, each covering a different kind of geometry. Pick them in the demo's _Scenario_ menu:

- **`MeshBox`** (mesh pallet box): Fixed-height walls on pallet feet. The wall top marks the load limit, so the dashed max-height guide sits on the top rail.
- **`UldContour`** (air-freight LD3 / IATA AKE): A deckless shell on a 1562 mm floor with a 445 mm overhang sloping up from the base rail. Define asymmetric geometry once in the carrier frame (the same frame as item `x` and `y`) and map it with `ctx.orient(x, y)`. Split faces into back and front based on which way they face the camera, and implement `getCapacityVolume(geometry)` to report the trapezoidal interior volume. In the demo, the lower tier stays on the floor, the upper tier extends over the slope, and oversized floor cartons are flagged. Because the library does not check items against carrier geometry, the demo runs `fitsUldContour` and sets the `error` state on misfits. A 1 m crate in the same load spans two layers (see [Layers](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md#layers)).

| `MeshBox` (mesh walls on pallet feet, 800 mm load limit)                                                                                             | `UldContour` (sloped LD3 shell with misfit `#9 U-109` flagged in error state)                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![MeshBox custom carrier in StackIsoView with pallet feet, translucent mesh walls, and 800 mm max-height guide](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-carrier-meshbox.png) | ![UldContour custom carrier in StackIsoView showing the deckless sloped air-freight contour, upper tier extending over the slope, and error-flagged misfit carton](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-carrier-uld.png) |

Style carriers in app CSS (the demo uses [`stackvis-categories.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/stackvis-categories.css)), where you can also override front `opacity`. For a single view instance, override `resolveCarrierRenderer(name)` in a view subclass instead of registering globally.

## 2. Custom Handling Unit Shapes (`registerStackShape` & `resolveShapeRenderer`)

The fastest way to build a custom Handling Unit shape is to delegate base geometry to a built-in renderer (`getStackShape("Box")`) and overlay SVG details. The demo registers `ShrinkBundle` in `Stackvis.controller.ts`, adding dashed cross-straps in 3D and vertical side straps in 2D while keeping the centered item label unobstructed:

```ts
/** Two vertical straps near the sides, keeping the centered item label clear. */
function renderSideStraps(rm: RenderManager, ctx: RectShapeContext): void {
	for (const ratio of [0.15, 0.85]) {
		const x = (ctx.x + ctx.width * ratio).toFixed(1);
		rm.openStart("line")
			.class("demoStackvisShrinkStrap")
			.attr("x1", x)
			.attr("y1", ctx.y.toFixed(1))
			.attr("x2", x)
			.attr("y2", (ctx.y + ctx.height).toFixed(1))
			.openEnd()
			.close("line");
	}
}

/**
 * Custom shape renderer demonstrating `registerStackShape`:
 * delegates base geometry to `"Box"` and overlays strapping lines.
 */
const ShrinkBundleRenderer: StackShapeRenderer = {
	renderIso(rm, ctx) {
		getStackShape(BuiltInShape.Box).renderIso(rm, ctx);
		const { top } = computeIsoBoxCorners(ctx);
		rm.openStart("line")
			.class("demoStackvisShrinkStrap")
			.attr("x1", top[0].x.toFixed(1))
			.attr("y1", top[0].y.toFixed(1))
			.attr("x2", top[2].x.toFixed(1))
			.attr("y2", top[2].y.toFixed(1))
			.openEnd()
			.close("line");
		rm.openStart("line")
			.class("demoStackvisShrinkStrap")
			.attr("x1", top[1].x.toFixed(1))
			.attr("y1", top[1].y.toFixed(1))
			.attr("x2", top[3].x.toFixed(1))
			.attr("y2", top[3].y.toFixed(1))
			.openEnd()
			.close("line");
	},
	renderElevation(rm, ctx) {
		getStackShape(BuiltInShape.Box).renderElevation(rm, ctx);
		renderSideStraps(rm, ctx);
	},
	renderTop(rm, ctx) {
		getStackShape(BuiltInShape.Box).renderTop(rm, ctx);
		if (!ctx.isUnderlay) {
			renderSideStraps(rm, ctx);
		}
	},
};
```

Style the overlay strokes in your app stylesheet (`stackvis-categories.css`), register the shape in `onInit`, and unregister it in `onExit` (or `Component#exit()` in FLP):

```css
.demoStackvisShrinkStrap {
	stroke: var(--sapContent_ContrastTextColor);
	stroke-opacity: 0.7;
	stroke-width: 1.4;
	stroke-dasharray: 3 2;
	fill: none;
	pointer-events: none;
}
```

In the demo's _Mixed Shapes_ scenario, `#6 BND-01` uses `shape="ShrinkBundle"` alongside built-in `OpenCrate`, `Cylinder`, `Sheet`, and `Box` items:

| Isometric 3D view (`#6 BND-01` selected with top X-straps)                                                                                                      | Side elevation (`#6 BND-01` with vertical side straps)                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Mixed Shapes scenario in StackIsoView showing custom ShrinkBundle item #6 BND-01 with dashed diagonal top straps](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-shape-shrinkbundle-iso.png) | ![Mixed Shapes scenario in StackElevationView showing custom ShrinkBundle item #6 BND-01 with vertical dashed side straps flanking the centered label](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-shape-shrinkbundle-elevation.png) |

### Building a shape from scratch with `<defs>`

When delegating to a built-in shape is not enough, build the faces directly using `computeIsoBoxCorners()` (which returns `{ top, left, right }` face polygons) and `controlId`-scoped `<defs>`. Render SVG elements with `rm.openStart(...).openEnd().close(...)`, and include `.ui5MiscUtilStackItem__backing` to prevent background bleed-through. Translucent or thin full-span shapes (like the built-in `Sheet`) can also set optional capability flags on `StackShapeRenderer`: `occludesLabels: false` (do not hide labels or back-row items beneath them), `labelOnSurface: true` (apply `.ui5MiscUtilStackItem__label--onSurface` contrast styling across all three views), and `skipGap: true` (omit the 1 px inter-box gap in `StackElevationView`). Unregister the shape in `Component#exit()` for multi-app Fiori Launchpad safety:

```ts
import {
	computeIsoBoxCorners,
	registerStackShape,
	unregisterStackShape,
	type IsoShapeContext,
	type RectShapeContext,
	type StackShapeRenderer,
} from "ui5/misc/util/spatial/stack/StackShapeRegistry";
import { formatSvgPoints } from "ui5/misc/util/spatial/stack/StackHelper";

const ibcToteRenderer: StackShapeRenderer = {
	renderDefs(rm, controlId) {
		const gradId = `${controlId}-ibc-top`;
		rm.openStart("linearGradient", gradId)
			.attr("x1", "0%")
			.attr("y1", "0%")
			.attr("x2", "100%")
			.attr("y2", "100%")
			.openEnd();
		rm.openStart("stop")
			.attr("offset", "0%")
			.attr("stop-color", "#ffffff")
			.attr("stop-opacity", "0.25")
			.openEnd()
			.close("stop");
		rm.openStart("stop")
			.attr("offset", "100%")
			.attr("stop-color", "#000000")
			.attr("stop-opacity", "0.15")
			.openEnd()
			.close("stop");
		rm.close("linearGradient");
	},

	renderIso(rm, ctx: IsoShapeContext) {
		const { top, left, right } = computeIsoBoxCorners(ctx);
		const cx = top.reduce((sum, p) => sum + p.x, 0) / top.length;
		const cy = top.reduce((sum, p) => sum + p.y, 0) / top.length;

		// Backing polygons keep dimmed items opaque against lower layers
		for (const face of [left, right, top]) {
			rm.openStart("polygon")
				.class("ui5MiscUtilStackItem__backing")
				.attr("points", formatSvgPoints(face))
				.openEnd()
				.close("polygon");
		}
		rm.openStart("polygon")
			.class("ui5MiscUtilStackItem__faceLeft")
			.attr("points", formatSvgPoints(left))
			.openEnd()
			.close("polygon");
		rm.openStart("polygon")
			.class("ui5MiscUtilStackItem__faceRight")
			.attr("points", formatSvgPoints(right))
			.openEnd()
			.close("polygon");
		rm.openStart("polygon")
			.class("ui5MiscUtilStackItem__faceTop")
			.attr("points", formatSvgPoints(top))
			.openEnd()
			.close("polygon");
		// Top cap detail
		rm.openStart("ellipse")
			.class("ui5MiscUtilStackItem__detailLine")
			.attr("cx", cx.toFixed(1))
			.attr("cy", cy.toFixed(1))
			.attr("rx", "6")
			.attr("ry", "3.5")
			.attr("fill", `url(#${ctx.controlId}-ibc-top)`)
			.openEnd()
			.close("ellipse");
	},

	renderElevation(rm, ctx: RectShapeContext) {
		rm.openStart("rect")
			.class("ui5MiscUtilStackItem__backing")
			.attr("x", ctx.x.toFixed(1))
			.attr("y", ctx.y.toFixed(1))
			.attr("width", ctx.width.toFixed(1))
			.attr("height", ctx.height.toFixed(1))
			.attr("rx", "2")
			.openEnd()
			.close("rect");
		rm.openStart("rect")
			.class("ui5MiscUtilStackItem__faceTop")
			.attr("x", ctx.x.toFixed(1))
			.attr("y", ctx.y.toFixed(1))
			.attr("width", ctx.width.toFixed(1))
			.attr("height", ctx.height.toFixed(1))
			.attr("rx", "2")
			.openEnd()
			.close("rect");
		// Horizontal cage rib
		const midY = (ctx.y + ctx.height * 0.5).toFixed(1);
		rm.openStart("line")
			.class("ui5MiscUtilStackItem__detailLine")
			.attr("x1", ctx.x.toFixed(1))
			.attr("y1", midY)
			.attr("x2", (ctx.x + ctx.width).toFixed(1))
			.attr("y2", midY)
			.openEnd()
			.close("line");
	},

	renderTop(rm, ctx: RectShapeContext) {
		if (!ctx.isUnderlay) {
			rm.openStart("rect")
				.class("ui5MiscUtilStackItem__backing")
				.attr("x", ctx.x.toFixed(1))
				.attr("y", ctx.y.toFixed(1))
				.attr("width", ctx.width.toFixed(1))
				.attr("height", ctx.height.toFixed(1))
				.attr("rx", "2")
				.openEnd()
				.close("rect");
		}
		rm.openStart("rect")
			.class(
				ctx.isUnderlay
					? "ui5MiscUtilStackItem__underlayFace"
					: "ui5MiscUtilStackItem__faceTop",
			)
			.attr("x", ctx.x.toFixed(1))
			.attr("y", ctx.y.toFixed(1))
			.attr("width", ctx.width.toFixed(1))
			.attr("height", ctx.height.toFixed(1))
			.attr("rx", "2")
			.openEnd()
			.close("rect");
	},
};

registerStackShape("IbcTote", ibcToteRenderer);
// In Component#exit():
// unregisterStackShape("IbcTote");
```

Assign `shape="IbcTote"` on any `StackItem`. To scope a custom shape to a single view instance without mutating the global registry, override `resolveShapeRenderer(shape)` on a view subclass:

```ts
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import StackIsoViewRenderer from "ui5/misc/util/spatial/stack/StackIsoViewRenderer";
import type StackShape from "ui5/misc/util/spatial/stack/StackShape";
import type { StackShapeRenderer } from "ui5/misc/util/spatial/stack/StackShapeRegistry";

/**
 * @namespace my.app.control
 */
export default class CustomStackIsoView extends StackIsoView {
	static readonly renderer = StackIsoViewRenderer;

	public override resolveShapeRenderer(shape: StackShape): StackShapeRenderer {
		return shape === "IbcTote" ? ibcToteRenderer : super.resolveShapeRenderer(shape);
	}
}
```

## 3. Category & Carrier Theming via CSS Custom Properties

Map domain categories using `--ui5MiscUtilStackItem-categoryFill` and theme carrier chrome via inheritable `--ui5MiscUtilStackBase-*` tokens:

```css
/* Packaging / HU categories (active when item state is empty or "None") */
.ui5MiscUtilStackItem--cat-carton {
	--ui5MiscUtilStackItem-categoryFill: var(--sapAccentColor1);
}

.ui5MiscUtilStackItem--cat-klt {
	--ui5MiscUtilStackItem-categoryFill: var(--sapAccentColor6);
}

.ui5MiscUtilStackItem--cat-drum {
	--ui5MiscUtilStackItem-categoryFill: var(--sapNeutralColor);
}

/* Optional wood-tinted pallet theme scoped to one view */
.myWoodPalletView {
	--ui5MiscUtilStackBase-topFill: var(--sapAccentBackgroundColor1);
	--ui5MiscUtilStackBase-frontFill: var(--sapAccentColor1);
}
```

Switching the demo's _Color Mode_ from **State** to **Category** clears item `state` bindings so `--ui5MiscUtilStackItem-categoryFill` controls every item's base color (drums shift from `warning` orange to neutral steel, cartons from `success` green to amber):

| State mode (default `ValueState` fills)                                                                                                           | Category mode (`--ui5MiscUtilStackItem-categoryFill` tokens)                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Mixed Shapes scenario colored by semantic ValueState: orange warning drums, green export carton, blue totes](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-theming-state.png) | ![Mixed Shapes scenario colored by packaging category CSS tokens: neutral steel drums, amber export carton, blue totes, purple bundle](https://raw.githubusercontent.com/wridgeu/ui5-lib-misc-util/v0.1.3/docs/recipes/assets/stackvis-theming-category.png) |

See the [Complete CSS Custom Property Reference](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md#complete-css-custom-property-reference) for all inheritable view, shell, carrier, elevation, and item tokens.

## 4. Height-Guide Customizations

By design, `spatial/stack` ships **one** `maxHeight` guide with **automatic collision-avoiding pill placement** so the default view stays legible. Pick the lightest extension point for what you want to change:

| What you want to change                                                                                   | Recommended approach                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Change the pill text** (e.g. `"Bay 1800 mm"`, omit `"(total)"`)                                         | Bind `maxHeightLabel` in XML (works across both `StackIsoView` and `StackElevationView` with no subclassing).                                                                                   |
| **Change guide/pill colors**                                                                              | Set `--ui5MiscUtilStackMaxHeight-color` on the view or an ancestor container.                                                                                                                   |
| **Keep the dashed line, hide only the pill**                                                              | Either target `.ui5MiscUtilStackMaxHeight__pill, .ui5MiscUtilStackMaxHeight__label { display: none; }` in scoped CSS, or return `""` from `formatMaxHeightLabel`.                               |
| **Pin the pill to a fixed corner or side**                                                                | Override `renderMaxHeightFront` (`StackIsoView`) or `renderMaxHeightLine` (`StackElevationView`) and call `this.renderMaxHeightPill(rm, label, x, y, pillW, pillH)` at your chosen coordinates. |
| **Draw a second height guide** (e.g. physical rack clearance _and_ loading limit, or a soft warning line) | Override `renderOverlay(rm, control, snapshot, ...)` and project/draw your extra line at any `z` using `proj.project(...)` (Iso) or `layout.toY(z)` (Elevation).                                |

### Dynamic pill text (`formatMaxHeightLabel`)

For static or bound wording, set `maxHeightLabel` directly in XML (see [Progressive Configuration](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis.md#selective-floor-to-top-height-limit--custom-pill-wording)). To format the pill dynamically (or return `""` to keep only the dashed guide line), override `formatMaxHeightLabel` on a view subclass renderer:

```ts
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import type StackViewBase from "ui5/misc/util/spatial/stack/StackViewBase";
import type { StackSnapshot } from "ui5/misc/util/spatial/stack/StackHelper";

/**
 * @namespace my.app.control
 */
export default class ClearanceStackIsoView extends StackIsoView {
	static readonly renderer = {
		apiVersion: 4,
		formatMaxHeightLabel(control: StackViewBase, snapshot: StackSnapshot): string {
			const unit = control.getUnitLabel() || "mm";
			return `Bay ${Math.round(snapshot.maxHeight)} ${unit}`;
		},
	};
}
```

### Adding a second height guide (`renderOverlay`)

Example: adding a soft target height line in `StackElevationView` via `renderOverlay`:

```ts
import type RenderManager from "sap/ui/core/RenderManager";
import StackElevationView from "ui5/misc/util/spatial/stack/StackElevationView";
import type { StackElevationLayout, StackSnapshot } from "ui5/misc/util/spatial/stack/StackHelper";

/**
 * @namespace my.app.control
 */
export default class TargetHeightElevationView extends StackElevationView {
	static readonly renderer = {
		apiVersion: 4,
		renderOverlay(
			rm: RenderManager,
			_control: StackElevationView,
			_snapshot: StackSnapshot,
			layout: StackElevationLayout,
		): void {
			const y = layout.toY(1200); // Soft target height at 1200 mm above deck
			rm.openStart("line")
				.class("ui5MiscUtilStackMaxHeight__frame")
				.attr("x1", layout.padL.toFixed(1))
				.attr("y1", y.toFixed(1))
				.attr("x2", (layout.vw - layout.padR).toFixed(1))
				.attr("y2", y.toFixed(1))
				.attr("aria-hidden", "true")
				.openEnd()
				.close("line");
		},
	};
}
```

## 5. Subclassing a View Renderer

To customize view elements other than the carrier (such as annotations, the max-height guide, or center-of-gravity markers), subclass the view. Declare a plain `renderer` object with `apiVersion: 4` and only the hooks you override. UI5 derives it from the parent renderer via `Renderer.extend`, inheriting all other hooks.

> [!IMPORTANT]
> Always include `apiVersion: 4` on a subclass renderer object. `RenderManager.getApiVersion` checks `apiVersion` as an own property and does not inherit it across prototype chains. Omitting it falls back to `apiVersion: 1`. Do not create the renderer with `Object.create(StackIsoViewRenderer)`, because `Renderer.extend` expects a plain object and logs a `console.assert` failure.

### Calling base or sibling renderer hooks

Inside an override, `this` refers to the derived renderer, so `this.*` calls reach both your overrides and inherited hooks. To extend a default hook instead of replacing it, call the parent method on the imported renderer module with `.call(this, ...)`. In TypeScript, type `this` as `typeof StackIsoViewRenderer` to type-check inherited hooks:

```ts
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import StackIsoViewRenderer from "ui5/misc/util/spatial/stack/StackIsoViewRenderer";
import type RenderManager from "sap/ui/core/RenderManager";
import type {
	StackProjectionStrategy,
	StackSnapshot,
} from "ui5/misc/util/spatial/stack/StackHelper";

/**
 * @namespace my.app.control
 */
export default class ExtendedIsoView extends StackIsoView {
	static renderer = {
		apiVersion: 4,
		renderOverlay(
			this: typeof StackIsoViewRenderer,
			rm: RenderManager,
			control: StackIsoView,
			snapshot: StackSnapshot,
			proj: StackProjectionStrategy,
			scale: number,
			vw: number,
			vh: number,
		): void {
			StackIsoViewRenderer.renderOverlay.call(
				this,
				rm,
				control,
				snapshot,
				proj,
				scale,
				vw,
				vh,
			);
			// Additional overlay drawing or calls to sibling hooks via `this.*`
		},
	};
}
```

### Subclassing without renderer overrides

Always declare `renderer` on a control subclass. If you override only control methods (such as `createProjection` or `resolveShapeRenderer`) without customizing rendering, reuse the parent renderer directly. Otherwise, UI5 looks for a missing `<Subclass>Renderer` module:

```ts
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import StackIsoViewRenderer from "ui5/misc/util/spatial/stack/StackIsoViewRenderer";

/**
 * @namespace my.app.control
 */
export default class CustomProjectionIsoView extends StackIsoView {
	static readonly renderer = StackIsoViewRenderer;
}
```

```js
sap.ui.define(
	[
		"ui5/misc/util/spatial/stack/StackIsoView",
		"ui5/misc/util/spatial/stack/StackIsoViewRenderer",
	],
	(StackIsoView, StackIsoViewRenderer) => {
		"use strict";

		return StackIsoView.extend("my.app.control.CustomProjectionIsoView", {
			renderer: StackIsoViewRenderer,
		});
	},
);
```
