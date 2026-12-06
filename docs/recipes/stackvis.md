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
      carrier="{pallet>/carrier}"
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
      carrier="{pallet>/carrier}"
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
      carrier="{pallet>/carrier}"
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
> Each view scales its SVG to the container width, so labels shrink on narrow screens (about 6 px in a 390 px phone column at the default `viewBoxWidth`). For narrow containers, bind a smaller `viewBoxWidth` and `viewBoxHeight`. That lays out the stack in fewer viewBox units while keeping label font sizes fixed, so text renders larger relative to the boxes.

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

## 3. Custom Load Carriers (`registerStackCarrier`)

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

The library wraps each carrier part in an `aria-hidden`, click-through group. It applies `carrierFrontOpacity` to the front group so items stay readable and clickable. Return the carrier height from `getWallHeight` so auto-fit does not clip tall walls. Set `hasDeck: false` for deckless carriers.

Every context uses already-oriented dimensions. In `StackIsoView`, `farOutline` and `nearOutline` list the far-wall and near-wall corners for the active camera, so symmetric carriers draw directly along them. The demo roll cage builds on the `Platform` deck and adds corner posts and mesh rails:

<<< ../../packages/demo-app/webapp/util/StackCarriers.ts#doc:stackvis-rollcage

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

[`StackCarriers.ts`](../../packages/demo-app/webapp/util/StackCarriers.ts) has two more examples to copy, each covering a different kind of geometry. Pick them in the demo's _Scenario_ menu:

- **`MeshBox`** (mesh pallet box): Fixed-height walls on pallet feet. The wall top marks the load limit, so the dashed max-height guide sits on the top rail.
- **`UldContour`** (air-freight LD3 / IATA AKE): A deckless shell on a 1562 mm floor with a 445 mm overhang sloping up from the base rail. Define asymmetric geometry once in the carrier frame (the same frame as item `x` and `y`) and map it with `ctx.orient(x, y)`. Split faces into back and front based on which way they face the camera. In the demo, the lower tier stays on the floor, the upper tier extends over the slope, and oversized floor cartons are flagged. Because the library does not check items against carrier geometry, the demo runs `fitsUldContour` and sets the `error` state on misfits. A 1 m crate in the same load spans two layers (see [Layers](../controls/stackvis.md#layers)).

Style carriers in app CSS (the demo uses [`stackvis-categories.css`](../../packages/demo-app/webapp/css/stackvis-categories.css)), where you can also override front `opacity`. For a single view instance, override `resolveCarrierRenderer(name)` in a view subclass instead of registering globally.

### Subclassing a view renderer

To customize view elements other than the carrier (such as annotations, the max-height guide, or center-of-gravity markers), subclass the view. Declare a plain `renderer` object with `apiVersion: 4` and only the hooks you override. UI5 derives it from the parent renderer via `Renderer.extend`, inheriting all other hooks.

> [!IMPORTANT]
> Always include `apiVersion: 4` on a subclass renderer object. `RenderManager.getApiVersion` checks `apiVersion` as an own property and does not inherit it across prototype chains. Omitting it falls back to `apiVersion: 1`. Do not create the renderer with `Object.create(StackIsoViewRenderer)`, because `Renderer.extend` expects a plain object and logs a `console.assert` failure.

#### Calling base or sibling renderer hooks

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
			StackIsoViewRenderer.renderOverlay.call(this, rm, control, snapshot, proj, scale, vw, vh);
			// Additional overlay drawing or calls to sibling hooks via `this.*`
		},
	};
}
```

#### Subclassing without renderer overrides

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

Register a custom Handling Unit shape using `computeIsoBoxCorners()` (which returns `{ top, left, right }` face polygons) and `controlId`-scoped `<defs>`. Render SVG elements with `rm.openStart(...).openEnd().close(...)`, and include `.ui5MiscUtilStackItem__backing` to prevent background bleed-through. Unregister the shape in `Component#exit()` for multi-app Fiori Launchpad safety:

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

## 5. Pre-Placement Validation & Stack Diagnostics

Before adding or moving a handling unit, validate collisions, carrier overhang, and max-height limits directly on the view:

```ts
const check = isoView.checkPlacement(610, 410, 400, 590, 390, 450);
if (!check.fits) {
	// check.collidingKeys: conflicting item keys
	// check.overhang: true if outside [0..baseLength] x [0..baseWidth]
	// check.exceedsMaxHeight: true if z + height > effectiveMaxLoadHeight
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

For pointer or click events at any `orientation`, call `StackLayerView#clientToCarrier(clientX, clientY)`. It converts browser client coordinates directly into world carrier `(x, y)` coordinates for `checkPlacement(...)`, accounting for CSS scaling, letterboxing, and inverse orientation rotation:

```ts
const worldPoint = layerView.clientToCarrier(event.clientX, event.clientY);
// worldPoint.x, worldPoint.y in carrier units (e.g. mm), or null if unrendered
```

If you need lower-level SVG viewBox coordinates or **oriented** `(rx, ry)` coordinates, call `clientToSvg(clientX, clientY)` and `computeLayout().fromSvg(svgX, svgY)`. Oriented coordinates equal world `(x, y)` only when `orientation === "Front"`:

```ts
const svgPoint = layerView.clientToSvg(event.clientX, event.clientY);
if (svgPoint) {
	const orientedPoint = layerView.computeLayout().fromSvg(svgPoint.x, svgPoint.y);
}
```

## 8. Progressive Configuration: Minimal, Selective, and Full EWM Capacity

Every height-mode, volume, and weight property on `StackViewBase` and `StackItem` is optional. Adopt only the level your scenario needs:

### Minimal (geometry only)

Omit limits, modes, and weights when you only need a 3D stack overview on the default Euro pallet (`1200 x 800 x 144 mm`):

```xml
<stack:StackIsoView
  xmlns:stack="ui5.misc.util.spatial.stack"
  items="{stack>/boxes}">
  <stack:StackItem
    key="{stack>key}"
    x="{stack>x}" y="{stack>y}" z="{stack>z}"
    length="{stack>length}" width="{stack>width}" height="{stack>height}" />
</stack:StackIsoView>
```

No max-height guide renders, weight is omitted from ARIA labels, and `getStackSnapshot()` still computes `totalHeight`, `overallHeight`, `usedVolume`, and `packingEfficiency`.

### Selective (floor-to-top height limit + custom pill wording)

When rack bay clearance or truck height includes the pallet deck, set `maxHeightMode="Total"`. Use `maxHeightLabel` to override the pill text declaratively across views without subclassing:

```xml
<stack:StackElevationView
  xmlns:stack="ui5.misc.util.spatial.stack"
  baseLength="1200"
  baseWidth="800"
  baseHeight="144"
  maxHeight="1800"
  maxHeightMode="Total"
  maxHeightLabel="Bay 1800 mm"
  items="{stack>/boxes}">
  <stack:StackItem
    key="{stack>key}"
    x="{stack>x}" y="{stack>y}" z="{stack>z}"
    length="{stack>length}" width="{stack>width}" height="{stack>height}" />
</stack:StackElevationView>
```

To format the pill dynamically — or return `""` to keep only the dashed guide line — override `formatMaxHeightLabel` on a view subclass renderer:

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

### Full EWM capacity (height, volume, and weight)

Bind carrier tare and limits alongside item weights to drive KPI strips from `getStackSnapshot()`:

```xml
<stack:StackIsoView
  xmlns:stack="ui5.misc.util.spatial.stack"
  baseLength="{hu>/baseLength}"
  baseWidth="{hu>/baseWidth}"
  baseHeight="{hu>/baseHeight}"
  carrierHeight="{hu>/carrierHeight}"
  maxHeight="{hu>/maxHeight}"
  maxHeightMode="{hu>/maxHeightMode}"
  maxVolume="{hu>/maxVolume}"
  tareWeight="{hu>/tareWeight}"
  maxWeight="{hu>/maxWeight}"
  maxWeightMode="{hu>/maxWeightMode}"
  weightUnit="kg"
  carrier="{hu>/carrier}"
  items="{hu>/boxes}">
  <stack:StackItem
    key="{hu>key}"
    x="{hu>x}" y="{hu>y}" z="{hu>z}"
    length="{hu>length}" width="{hu>width}" height="{hu>height}"
    weight="{hu>weight}"
    title="{hu>title}" />
</stack:StackIsoView>
```

Read `isoView.getStackSnapshot()` for `totalHeight` / `overallHeight`, `tareVolume` / `usedVolume` / `grossVolume` / `capacityVolume` / `volumeUtilization`, and `tareWeight` / `netWeight` / `grossWeight` / `weightUtilization`. See [`docs/controls/stackvis.md`](../controls/stackvis.md#height-volume--weight-metrics-sap-ewm-mapping) for the SAP EWM (`I_EWM_HandlingUnitHdr_2` / `OP_HANDLINGUNIT_0001` / `/SCWM/HUHDR`) field mapping table.

### Common height-guide customizations (opinionated defaults & escape hatches)

By design, `spatial/stack` ships **one** `maxHeight` guide with **automatic collision-avoiding pill placement** so the default view stays clean and legible. Every piece follows the open/closed principle — pick the lightest lever for what you want to change:

| What you want to change                                                                                   | Recommended approach                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Change the pill text** (e.g. `"Bay 1800 mm"`, omit `"(total)"`)                                         | Bind `maxHeightLabel` in XML (works across both `StackIsoView` and `StackElevationView` with no subclassing).                                                                                   |
| **Change guide/pill colors**                                                                              | Set `--ui5MiscUtilStackMaxHeight-color` on the view or an ancestor container.                                                                                                                   |
| **Keep the dashed line, hide only the pill**                                                              | Either target `.ui5MiscUtilStackMaxHeight__pill, .ui5MiscUtilStackMaxHeight__label { display: none; }` in scoped CSS, or return `""` from `formatMaxHeightLabel`.                               |
| **Pin the pill to a fixed corner or side**                                                                | Override `renderMaxHeightFront` (`StackIsoView`) or `renderMaxHeightLine` (`StackElevationView`) and call `this.renderMaxHeightPill(rm, label, x, y, pillW, pillH)` at your chosen coordinates. |
| **Draw a second height guide** (e.g. physical rack clearance _and_ loading limit, or a soft warning line) | Override `renderOverlay(rm, control, snapshot, ...)` and project/draw your extra line at any `z` using `proj.project(...)` (Iso) or `layout.toY(z)` (Elevation).                                |

Example — adding a second reference line (soft target height) in `StackElevationView` via `renderOverlay`:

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
