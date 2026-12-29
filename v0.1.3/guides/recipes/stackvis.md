# Recipes: `spatial/stack`

Consumer recipes for the [`spatial/stack` control family](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md). For custom load carriers, handling unit shapes, CSS custom property theming, height-guide escape hatches, and view renderer hooks, see [Recipes: `spatial/stack` Customization](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md).

**Demo:** [`Stackvis.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Stackvis.view.xml) · [`Stackvis.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Stackvis.controller.ts) · [`StackvisFormatter.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/util/StackvisFormatter.ts)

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
      baseHeight="{pallet>/baseHeight}"
      maxHeight="{pallet>/maxHeight}"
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
		if (item?.getState().toLowerCase() === "error") {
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

## 3. Pre-Placement Validation & Stack Diagnostics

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

## 4. Pointer Hit-Testing in `StackLayerView`

For pointer or click events at any `orientation`, call `StackLayerView#clientToCarrier(clientX, clientY)`. It converts browser client coordinates directly into world carrier `(x, y)` coordinates for `checkPlacement(...)`, accounting for CSS scaling, letterboxing, and inverse orientation rotation:

```ts
const worldPoint = layerView.clientToCarrier(event.clientX, event.clientY);
// worldPoint.x, worldPoint.y in carrier units (e.g. mm), or null if unrendered
```

If you need lower-level SVG viewBox coordinates or **oriented** `(rx, ry)` coordinates, call `clientToSvg(clientX, clientY)` (inherited from `StackViewBase`, so it works on all three views) and `computeLayout().fromSvg(svgX, svgY)`. Oriented coordinates equal world `(x, y)` only when `orientation === "Front"`:

```ts
const svgPoint = layerView.clientToSvg(event.clientX, event.clientY);
if (svgPoint) {
	const orientedPoint = layerView.computeLayout().fromSvg(svgPoint.x, svgPoint.y);
}
```

## 5. Progressive Configuration: Minimal, Selective, and Full EWM Capacity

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

For dynamic pill formatting (`formatMaxHeightLabel`), hiding the pill, pinning its position, or drawing a second height guide via `renderOverlay`, see [Height-Guide Customizations](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#4-height-guide-customizations).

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

Read `isoView.getStackSnapshot()` for `totalHeight` (cargo height above deck) / `overallHeight` (floor-to-top), `tareVolume` / `usedVolume` / `grossVolume` / `capacityVolume` / `volumeUtilization`, and `tareWeight` / `netWeight` / `grossWeight` / `weightUtilization`. Use `convertStackVolume()` from `StackHelper` with OpenUI5's `NumberFormat` to format cubic linear volumes into display units (`m³`, `L`, `ft³`). See [`StackvisFormatter.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/util/StackvisFormatter.ts) for a complete example, and [`docs/controls/stackvis.md`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md#height-volume--weight-metrics-sap-ewm-mapping) for the SAP EWM (`I_EWM_HandlingUnitHdr_2` / `OP_HANDLINGUNIT_0001` / `/SCWM/HUHDR`) field mapping table.

> [!IMPORTANT]
> When binding SAP EWM limits directly, set `maxHeightMode="Total"` (floor-to-top HU height) and `maxWeightMode="Load"` (`OP_HANDLINGUNIT_0001` `HandlingUnitMaxWeight` is allowed loading weight) explicitly, because the control defaults (`maxHeightMode="Load"`, `maxWeightMode="Total"`) are the opposite.

## Further Customization

See [Recipes: `spatial/stack` Customization](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md) for:

- [Custom Load Carriers (`registerStackCarrier`)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#1-custom-load-carriers-registerstackcarrier)
- [Custom Handling Unit Shapes (`registerStackShape` & `resolveShapeRenderer`)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#2-custom-handling-unit-shapes-registerstackshape--resolveshaperenderer)
- [Category & Carrier Theming via CSS Custom Properties](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#3-category--carrier-theming-via-css-custom-properties)
- [Height-Guide Customizations](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#4-height-guide-customizations)
- [Subclassing a View Renderer](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#5-subclassing-a-view-renderer)
