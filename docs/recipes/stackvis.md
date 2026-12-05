> [Docs](../README.md) › [Recipes](README.md) › `spatial/stack`

# Recipes: `spatial/stack`

Consumer recipes for the [`spatial/stack` control family](../controls/stackvis.md).

**Demo:** [`Stackvis.view.xml`](../../packages/demo-app/webapp/view/Stackvis.view.xml) · [`Stackvis.controller.ts`](../../packages/demo-app/webapp/controller/Stackvis.controller.ts)

## 1. Synchronized Isometric 3D + Layer 2D + Side Elevation Views

Bind all three views to a shared two-way `JSONModel`. Selecting an item or tapping an elevation layer band updates `selectedKey` and `activeLayer` across every view automatically:

```xml
<mvc:View
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:l="sap.ui.layout"
  xmlns:stack="ui5.misc.util.spatial.stack"
  controllerName="my.app.controller.Pallet">

  <l:Grid defaultSpan="XL4 L4 M12 S12">
    <stack:StackIsoView
      id="isoView"
      title="Isometric 3D View"
      baseLength="{pallet>/baseLength}"
      baseWidth="{pallet>/baseWidth}"
      baseHeight="{pallet>/baseHeight}"
      maxHeight="{pallet>/maxHeight}"
      baseStyle="{pallet>/baseStyle}"
      selectedKey="{pallet>/selectedKey}"
      activeLayer="{pallet>/activeLayer}"
      orientation="{pallet>/orientation}"
      itemPress=".onItemPress"
      items="{pallet>/boxes}">
      <stack:StackItem
        key="{pallet>key}"
        x="{pallet>x}" y="{pallet>y}" z="{pallet>z}"
        length="{pallet>length}" width="{pallet>width}" height="{pallet>height}"
        layer="{pallet>layer}"
        shape="{pallet>shape}"
        category="{pallet>category}"
        title="{pallet>title}"
        state="{pallet>state}"
        sequence="{pallet>sequence}" />
    </stack:StackIsoView>

    <stack:StackLayerView
      id="layerView"
      title="Layer 2D Top-Down"
      baseLength="{pallet>/baseLength}"
      baseWidth="{pallet>/baseWidth}"
      baseStyle="{pallet>/baseStyle}"
      selectedKey="{pallet>/selectedKey}"
      activeLayer="{pallet>/activeLayer}"
      orientation="{pallet>/orientation}"
      showUnderlay="true"
      itemPress=".onItemPress"
      items="{pallet>/boxes}">
      <stack:StackItem
        key="{pallet>key}"
        x="{pallet>x}" y="{pallet>y}" z="{pallet>z}"
        length="{pallet>length}" width="{pallet>width}" height="{pallet>height}"
        layer="{pallet>layer}"
        shape="{pallet>shape}"
        category="{pallet>category}"
        title="{pallet>title}"
        state="{pallet>state}"
        sequence="{pallet>sequence}" />
    </stack:StackLayerView>

    <stack:StackElevationView
      id="elevationView"
      title="Side Elevation"
      baseLength="{pallet>/baseLength}"
      baseWidth="{pallet>/baseWidth}"
      baseHeight="{pallet>/baseHeight}"
      maxHeight="{pallet>/maxHeight}"
      baseStyle="{pallet>/baseStyle}"
      selectedKey="{pallet>/selectedKey}"
      activeLayer="{pallet>/activeLayer}"
      orientation="{pallet>/orientation}"
      itemPress=".onItemPress"
      layerSelect=".onLayerSelect"
      items="{pallet>/boxes}">
      <stack:StackItem
        key="{pallet>key}"
        x="{pallet>x}" y="{pallet>y}" z="{pallet>z}"
        length="{pallet>length}" width="{pallet>width}" height="{pallet>height}"
        layer="{pallet>layer}"
        shape="{pallet>shape}"
        category="{pallet>category}"
        title="{pallet>title}"
        state="{pallet>state}"
        sequence="{pallet>sequence}" />
    </stack:StackElevationView>
  </l:Grid>
</mvc:View>
```

> [!TIP]
> Each view scales its SVG to the container width, so labels shrink with it (about 6 px in a 390 px phone column at the default `viewBoxWidth`). For narrow containers, bind a smaller `viewBoxWidth` (and `viewBoxHeight`): the stack is laid out in fewer viewBox units while label font sizes stay fixed, so text renders larger relative to the boxes.

## 2. Event Handling, Cancelable Guards & Rotation

`itemPress` and `layerSelect` update bound two-way properties automatically unless canceled with `oEvent.preventDefault()`. `rotateClockwise()` and `rotateCounterClockwise()` update `orientation` in place and return `this`:

```ts
import Controller from "sap/ui/core/mvc/Controller";
import type StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
import type {
	StackViewBase$ItemPressEvent,
	StackViewBase$LayerSelectEvent,
} from "ui5/misc/util/spatial/stack/StackViewBase";

export default class PalletController extends Controller {
	private _requireSingleLayer = false;

	public onItemPress(oEvent: StackViewBase$ItemPressEvent): void {
		const item = oEvent.getParameter("item");
		if (item?.getState() === "Error") {
			// Cancel selection change on blocked / error handling units
			oEvent.preventDefault();
			return;
		}
		// Two-way binding updates /selectedKey automatically; log or trigger side effects here.
		const nextKey = oEvent.getParameter("nextSelectedKey");
		console.info("Selected HU:", nextKey);
	}

	public onLayerSelect(oEvent: StackViewBase$LayerSelectEvent): void {
		const layer = oEvent.getParameter("layer");
		if (layer === 0 && this._requireSingleLayer) {
			oEvent.preventDefault();
		}
	}

	public onRotateCw(): void {
		const iso = this.byId("isoView") as StackIsoView;
		// Updates orientation (and two-way /orientation binding across all views) and returns `this`
		const current = iso.rotateClockwise().getOrientation();
		console.info("Orientation:", current);
	}
}
```

## 3. Custom Load Carriers & Carrier Overlays (`renderOverlay`)

Switch load carriers purely through `baseLength`, `baseWidth`, `baseHeight`, `maxHeight`, `baseStyle`, and `unitLabel`:

```ts
const CARRIER_PRESETS = {
	euroPallet: {
		baseLength: 1200,
		baseWidth: 800,
		baseHeight: 144,
		maxHeight: 1600,
		baseStyle: "Pallet",
		unitLabel: "mm",
	},
	gmaPallet: {
		baseLength: 48,
		baseWidth: 40,
		baseHeight: 5.5,
		maxHeight: 72,
		baseStyle: "Pallet",
		unitLabel: "in",
	},
	kltTray: {
		baseLength: 600,
		baseWidth: 400,
		baseHeight: 30,
		maxHeight: 500,
		baseStyle: "Platform",
		unitLabel: "mm",
	},
	rollCage: {
		baseLength: 800,
		baseWidth: 720,
		baseHeight: 160,
		maxHeight: 1800,
		baseStyle: "Platform",
		unitLabel: "mm",
	},
	uldLd3: {
		baseLength: 1534,
		baseWidth: 1562,
		baseHeight: 0,
		maxHeight: 1626,
		baseStyle: "None",
		unitLabel: "mm",
	},
} as const;
```

To draw carrier-specific hardware (such as roll-cage mesh posts), subclass `StackIsoView` and declare a plain `renderer` object containing `apiVersion: 4` and only the hooks you override. UI5 derives that object from `StackIsoViewRenderer` via `Renderer.extend`, so every other hook (`render`, `renderBase`, `renderItems`, ...) is inherited automatically.

> [!IMPORTANT]
> Always include `apiVersion: 4` on a subclass renderer object. UI5's `RenderManager.getApiVersion` checks `apiVersion` as an own property and does not inherit it across prototype chains; omitting it falls back to `apiVersion: 1` rendering. Do not construct the renderer with `Object.create(StackIsoViewRenderer)`, because `Renderer.extend` expects a plain object and logs a `console.assert` failure otherwise.

#### TypeScript

The demo app ships a complete roll cage as a consumer-side extension: [`RollCageIsoView.ts`](../../packages/demo-app/webapp/control/RollCageIsoView.ts). Pick **Roll Cage** in the demo's _Scenario_ menu to see it live. A walled carrier needs two passes, because the load sits inside it:

- **Far walls in `renderBase`**, after calling the parent hook. They render before the items, so the load covers them. The iso camera is fixed: in the oriented frame, corner `(0, 0)` is the far corner and `(W, D)` the near one, so the far walls are `x = 0` and `y = 0`.
- **Near walls in `renderOverlay`**. They render after the items, so keep them translucent. `renderOverlay` receives the unrotated base size, so derive the oriented one with `getOrientedBaseSize`.

The `@namespace` JSDoc tag lets `ui5-tooling-transpile` turn the class into a `StackIsoView.extend(...)` call:

<<< ../../packages/demo-app/webapp/control/RollCageIsoView.ts#doc:stackvis-rollcage

Style it in app CSS. Give the overlay `pointer-events: none` so items stay clickable, and expose the colour and near-wall opacity as custom properties so each app or theme can tune them. The demo does both in [`stackvis-categories.css`](../../packages/demo-app/webapp/css/stackvis-categories.css). The view uses the control like any library control, through a namespace that points at the control folder: `xmlns:app="demo.util.app.control"`, then `<app:RollCageIsoView ...>` in place of `<stack:StackIsoView ...>`. See [`Stackvis.view.xml`](../../packages/demo-app/webapp/view/Stackvis.view.xml).

> [!WARNING]
> The iso view sizes its drawing to the load height, plus `maxHeight` only while `showMaxHeight` is `true`. Carrier hardware drawn in renderer hooks is not part of that fit, so a cage taller than the load is clipped when `showMaxHeight="false"`.

#### JavaScript

The same control without the TypeScript transpile step:

```js
sap.ui.define(
	[
		"ui5/misc/util/spatial/stack/StackIsoView",
		"ui5/misc/util/spatial/stack/StackIsoViewRenderer",
		"ui5/misc/util/spatial/stack/StackHelper",
	],
	(StackIsoView, StackIsoViewRenderer, StackHelper) => {
		"use strict";

		const RAIL_RATIOS = [0.25, 0.5, 0.75, 1];

		function renderCage(rm, part, w, d, h, proj) {
			const posts =
				part === "back"
					? [[0, 0]]
					: [
							[w, 0],
							[w, d],
							[0, d],
						];
			const wall =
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
			const points = (pts) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

			rm.openStart("g")
				.class("myRollCage")
				.class(`myRollCage--${part}`)
				.attr("aria-hidden", "true")
				.openEnd();
			for (const [x, y] of posts) {
				rm.openStart("polyline")
					.class("myRollCage__post")
					.attr("points", points([proj.project(x, y, 0), proj.project(x, y, h)]))
					.openEnd()
					.close("polyline");
			}
			for (const ratio of RAIL_RATIOS) {
				rm.openStart("polyline")
					.class("myRollCage__rail")
					.attr("points", points(wall.map(([x, y]) => proj.project(x, y, h * ratio))))
					.openEnd()
					.close("polyline");
			}
			rm.close("g");
		}

		return StackIsoView.extend("my.app.control.RollCageIsoView", {
			metadata: {
				properties: {
					showCage: { type: "boolean", defaultValue: true },
				},
			},
			renderer: {
				apiVersion: 4,
				renderBase(rm, control, w, d, baseDepth, proj) {
					StackIsoViewRenderer.renderBase.call(this, rm, control, w, d, baseDepth, proj);
					const h = control.getMaxHeight();
					if (control.getProperty("showCage") && h > 0) {
						renderCage(rm, "back", w, d, h, proj);
					}
				},
				renderOverlay(rm, control, snapshot, proj) {
					const h = control.getMaxHeight();
					if (!control.getProperty("showCage") || h <= 0) {
						return;
					}
					const { orientedLength, orientedWidth } = StackHelper.getOrientedBaseSize(
						snapshot.baseLength,
						snapshot.baseWidth,
						control.getOrientation(),
					);
					renderCage(rm, "front", orientedLength, orientedWidth, h, proj);
				},
			},
		});
	},
);
```

#### Calling base or sibling renderer hooks

Inside an override, `this` is the derived renderer, so calls on `this` dispatch to your own overrides as well as inherited hooks. To extend a default hook rather than replace it, call the parent method on the imported renderer module with `.call(this, ...)`. In TypeScript, annotate `this` with `typeof StackIsoViewRenderer` to type-check inherited hooks:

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
			StackIsoViewRenderer.renderOverlay.call(this, rm, control, snapshot, proj, scale, vw, vh);
			// Additional overlay drawing or calls to sibling hooks via `this.*`
		},
	};
}
```

#### Subclassing without renderer overrides

Always declare `renderer` on a control subclass. If you only override control methods (such as `createProjection` or `resolveShapeRenderer`) and do not customize rendering, reuse the parent renderer directly so UI5 does not look for a missing `<Subclass>Renderer` module:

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
	["ui5/misc/util/spatial/stack/StackIsoView", "ui5/misc/util/spatial/stack/StackIsoViewRenderer"],
	(StackIsoView, StackIsoViewRenderer) => {
		"use strict";

		return StackIsoView.extend("my.app.control.CustomProjectionIsoView", {
			renderer: StackIsoViewRenderer,
		});
	},
);
```

## 4. Custom Handling Unit Shape (`registerStackShape` + `<defs>`)

Register a custom Handling Unit shape using `computeIsoBoxCorners()` (which returns `{ top, left, right }` face polygons) and `controlId`-scoped `<defs>`. Use `rm.openStart(...).openEnd().close(...)` for SVG elements, include `.ui5MiscUtilStackItem__backing` to prevent background bleed-through, and unregister in Component `exit()` for multi-app Fiori Launchpad safety:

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
				ctx.isUnderlay ? "ui5MiscUtilStackItem__underlayFace" : "ui5MiscUtilStackItem__faceTop",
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
export default class CustomStackIsoView extends StackIsoView {
	public override resolveShapeRenderer(shape: string): StackShapeRenderer {
		return shape === "IbcTote" ? ibcToteRenderer : super.resolveShapeRenderer(shape);
	}
}
```

## 5. Pre-Placement Validation & Stack Diagnostics

Before adding or moving a handling unit, validate collisions, carrier overhang, and max-height limits directly on the view:

```ts
const check = isoView.checkPlacement(610, 410, 400, 590, 390, 450);
if (!check.fits) {
	// check.collidingKeys: conflicting item keys
	// check.overhang: true if outside [0..baseLength] x [0..baseWidth]
	// check.exceedsMaxHeight: true if z + height > maxHeight
}

const snapshot = isoView.getStackSnapshot();
// snapshot.hasCollisions, snapshot.collisions, snapshot.hasOverhang,
// snapshot.exceedsMaxHeight, snapshot.totalHeight, snapshot.layers
```

## 6. Category & Carrier Theming via CSS Custom Properties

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

## 7. Pointer Hit-Testing in `StackLayerView`

For pointer/click events across any `orientation`, use `StackLayerView#clientToCarrier(clientX, clientY)` to convert browser client coordinates directly into world carrier `(x, y)` coordinates (accounting for CSS scaling, letterboxing, and inverse orientation rotation) suitable for `checkPlacement(...)`:

```ts
const worldPoint = layerView.clientToCarrier(event.clientX, event.clientY);
// worldPoint.x, worldPoint.y in carrier units (e.g. mm), or null if unrendered
```

If you need lower-level SVG viewBox coordinates or **oriented** `(rx, ry)` coordinates (equal to world `(x, y)` only when `orientation === "Front"`), use `clientToSvg(clientX, clientY)` and `computeLayout().fromSvg(svgX, svgY)`:

```ts
const svgPoint = layerView.clientToSvg(event.clientX, event.clientY);
if (svgPoint) {
	const orientedPoint = layerView.computeLayout().fromSvg(svgPoint.x, svgPoint.y);
}
```
