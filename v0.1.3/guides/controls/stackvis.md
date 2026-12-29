# spatial/stack

Composable 2D and 3D SVG control family for palletization, mixed-case stacking, handling-unit (HU) inspection, and multi-layer load planning in SAP EWM and warehouse scenarios.

API: [`StackViewBase`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackViewBase.md) · [`StackIsoView`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackIsoView.md) · [`StackElevationView`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackElevationView.md) · [`StackLayerView`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackLayerView.md) · [`StackItem`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackItem.md) · [`StackHelper`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackHelper.md) · [`StackShapeRegistry`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackShapeRegistry.md) · [`StackCarrierRegistry`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackCarrierRegistry.md) · Recipes: [spatial/stack](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis.md) · [Customization](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md)

## Control Family

| Control              | Module                                           | View           | Primary Use                                                                                                                                                  |
| -------------------- | ------------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `StackViewBase`      | `ui5/misc/util/spatial/stack/StackViewBase`      | Abstract base  | Shared carrier geometry, `items` aggregation, `selectedKey`, `activeLayer`, `orientation`, events, rotation helpers, and `checkPlacement()`.                 |
| `StackIsoView`       | `ui5/misc/util/spatial/stack/StackIsoView`       | 3D Isometric   | Full-stack spatial overview with 4-way rotation, max-height wireframe envelope, dimmed inactive layers, and occlusion-aware labels.                          |
| `StackElevationView` | `ui5/misc/util/spatial/stack/StackElevationView` | Side Elevation | Vertical layer profile with interactive `L1` / `L2` / `L3` stepper bands, recession of items hidden behind nearer ones, and max-height limit line.           |
| `StackLayerView`     | `ui5/misc/util/spatial/stack/StackLayerView`     | 2D Top-Down    | Single-layer or composite footprint inspection with dashed lower-layer support underlay and `computeLayout().fromSvg()` hit-testing.                         |
| `StackItem`          | `ui5/misc/util/spatial/stack/StackItem`          | Data Element   | One stacked handling unit with 3D origin `(x, y, z)`, dimensions `(length, width, height)`, `weight`, `layer`, `shape`, `category`, `state`, and `sequence`. |

## Quick Example

```xml
<sv:StackIsoView
    xmlns:sv="ui5.misc.util.spatial.stack"
    baseLength="1200"
    baseWidth="800"
    maxHeight="1450"
    selectedKey="{stack>/selectedKey}"
    activeLayer="{stack>/activeLayer}"
    orientation="{stack>/orientation}"
    items="{stack>/boxes}"
    itemPress=".onItemPress">
    <sv:StackItem
        key="{stack>key}"
        x="{stack>x}" y="{stack>y}" z="{stack>z}"
        length="{stack>length}" width="{stack>width}" height="{stack>height}"
        title="{stack>title}" shape="{stack>shape}" state="{stack>state}" />
</sv:StackIsoView>
```

## Multi-View Synchronization & Painter's Order

All three concrete views extend `StackViewBase` and bind to the same `items`, `selectedKey`, `activeLayer`, and `orientation` properties in a shared model:

- **Two-way sync:** Activating an item updates `selectedKey` when `selectionEnabled="true"`, and tapping a `StackElevationView` band updates `activeLayer` independently; both updates can be canceled via `oEvent.preventDefault()`.
- **In-place selection updates:** `setSelectedKey()` toggles `.ui5MiscUtilStackItem--selected` and `aria-selected` (or `aria-current="true"` when `selectionEnabled="false"`) directly on the SVG `<g>` without a full re-render.

```mermaid
flowchart LR
  subgraph PO["1. Painter's Order (sortBoxesForIso)"]
    direction TB
    B1["1. Box A: L1 back (ry=0, z=0)"] -->|"Y-axis (A.ry + A.rWidth <= B.ry + eps)"| B2["2. Box B: L1 front (ry=410, z=0)"]
    B2 -->|"Z-axis (A.z + h <= B.z + eps)"| B3["3. Box C: L2 top (ry=410, z=400)"]
  end

  subgraph MV["2. Synchronized Multi-View Bindings & Events"]
    direction TB
    M["Shared JSONModel / ODataModel<br/>items[] · selectedKey · activeLayer · orientation"]
    M <-->|"Two-way binding"| ISO["StackIsoView (3D Iso)<br/>Dims inactive layers · Fires itemPress"]
    M <-->|"Two-way binding"| LAY["StackLayerView (2D Top-Down)<br/>Active layer + underlay · Fires itemPress"]
    M <-->|"Two-way binding"| ELV["StackElevationView (Side)<br/>L1/L2/L3 stepper · Fires itemPress & layerSelect"]
    ISO -.->|"itemPress (cancelable)"| M
    LAY -.->|"itemPress (cancelable)"| M
    ELV -.->|"itemPress / layerSelect"| M
  end
```

## Coordinate System & Isometric Math

![Spatial Stack 3D Coordinate System, 30-Degree Isometric Projection, and 4-Way Orientation](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/images/stackvis/isometric-projection.svg)

Every `StackItem` is placed in the load carrier's physical coordinate system (single linear unit matching `unitLabel`, default `mm`):

- **Origin `(0, 0, 0)`:** back-left corner on top of the carrier deck (`z = 0`).
- **Axes:** `+X` runs left-to-right (`0 .. baseLength`), `+Y` runs back-to-front (`0 .. baseWidth`), and `+Z` runs straight up (`z >= 0`).
- **4-Way Orientation:** `orientation` (`Front`, `Right`, `Back`, `Left`) rotates the camera in 90° steps via `view.rotateClockwise()` / `view.rotateCounterClockwise()` without mutating model data.
- **Isotropic `1:N` Scale & Painter's Order:** All three views auto-fit uniformly to their `viewBox`. `StackIsoView` sorts overlapping boxes with Kahn's topological sort (`sortBoxesForIso()`).

For the full orientation transform table, 30° projection equations, worked numerical example, and occlusion-aware label rules, see [Architecture: `spatial/stack` Projection & Painter's Order](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/stack-projection.md). You can also try the [interactive Isometric Painter's Algorithm explainer](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/interactive/iso-painter-explainer.html).

## Properties, Events & Methods Summary

### Shared Properties (`StackViewBase`)

| Property                                                                 | Type / Enum                                                 | Default                                    | Purpose                                                                                                                                           |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `baseLength`, `baseWidth`, `baseHeight`, `carrierHeight`, `maxHeight`    | `float`                                                     | `1200`, `800`, `144`, `0`, `0`             | Physical carrier dimensions, optional bindable wall height (`0` defers to carrier), and optional height limit (`0` disables limit).               |
| `maxHeightMode`, `maxHeightLabel`                                        | `StackLimitMode` (`Load` \| `Total`), `string`              | `"Load"`, `""`                             | Reference basis for `maxHeight` (`"Load"` from deck `z = 0` or `"Total"` from floor) and optional custom pill text (`""` uses localized default). |
| `maxVolume`                                                              | `float`                                                     | `0`                                        | Optional explicit maximum loading volume capacity in cubic linear units (`0` derives from `carrier.getCapacityVolume()` or envelope).             |
| `tareWeight`, `maxWeight`, `maxWeightMode`, `weightUnit`                 | `float`, `float`, `StackLimitMode`, `string`                | `0`, `0`, `"Total"`, `"kg"`                | Carrier tare weight, optional weight limit (`0` disables), limit basis (`"Total"` gross vs. `"Load"` net), and weight unit suffix.                |
| `carrier`                                                                | `StackCarrier` (`Pallet` \| `Platform` \| `None` \| custom) | `"Pallet"`                                 | Registered load carrier; unknown names fall back to `Pallet` with a warning.                                                                      |
| `carrierFrontOpacity`                                                    | `float`                                                     | `0.35`                                     | Opacity of the carrier's front part (near walls over the items), `[0, 1]`.                                                                        |
| `unitLabel`                                                              | `string`                                                    | `"mm"`                                     | Unit suffix displayed in annotations, `Max N mm` pills, and ARIA labels.                                                                          |
| `selectedKey`, `selectionEnabled`                                        | `string`, `boolean`                                         | `""`, `true`                               | Controlled selection key and pointer/keyboard selection gate.                                                                                     |
| `activeLayer`                                                            | `int`                                                       | `0`                                        | `0` shows all layers; `> 0` focuses that layer and dims/filters items outside it. See [Layers](#layers).                                          |
| `orientation`                                                            | `StackOrientation` (`Front` \| `Right` \| `Back` \| `Left`) | `"Front"`                                  | Camera viewing angle in 90-degree increments (applies to all three views).                                                                        |
| `showLabels`                                                             | `StackLabelMode` (`Auto` \| `Always` \| `Never`)            | `"Auto"`                                   | Label visibility policy across all views.                                                                                                         |
| `showOverhang`, `showMaxHeight`, `showSequence`                          | `boolean`                                                   | `true`                                     | Toggles overhang dashed contours, max-height guide lines (plus `--exceedsHeight` contours/ARIA across all 3 views), and `#N` sequence prefixes.   |
| `width`, `height`, `title`, `subtitle`, `headerTextAlign`, `cornerShape` | CSS / `sap.ui.core.TextAlign` / `CornerShape`               | `""`, `""`, `""`, `""`, `Begin`, `Rounded` | Outer shell sizing, header, and corner shape contract.                                                                                            |

### View-Specific Properties

- `StackIsoView`: `dimmedLayerOpacity` (`0.2`, clamped `[0.05, 1]`), `viewBoxWidth` (`440`), `viewBoxHeight` (`300`).
- `StackElevationView`: `allowToggleAll` (`true`), `dimmedLayerOpacity` (`0.3`), `viewBoxWidth` (`320`), `viewBoxHeight` (`260`).
- `StackLayerView`: `showUnderlay` (`true`, draws the nearest lower layer by elevation when `activeLayer > 0`, falling back to the nearest lower ID for gaps in the selection), `viewBoxWidth` (`380`), `viewBoxHeight` (`260`).

### Height, Volume & Weight Metrics (SAP EWM Mapping)

`getStackSnapshot()` computes tare, load (net), and total (gross) metrics for height, volume, and weight in a single cached pass, plus per-layer area, volume, and seated weight on `StackLayerSummary`.

> [!IMPORTANT] Opposite defaults on maxHeightMode vs. maxWeightMode
> `maxHeightMode` defaults to `"Load"` (deck-relative cargo height), whereas `maxWeightMode` defaults to `"Total"` (gross weight = tare + net, matching forklift/rack load limits). When binding SAP EWM header limits (`I_EWM_HandlingUnitHdr_2` / `OP_HANDLINGUNIT_0001`), set both modes explicitly: typically `maxHeightMode="Total"` (floor-to-top HU height) and `maxWeightMode="Load"` (allowed loading weight).

#### Height: Load vs. Total Reference

- **`baseHeight`** is the carrier tare height (deck thickness below `z = 0`; `0` for deckless carriers with `hasDeck: false`).
- **`carrierHeight`** optionally binds the physical wall/container height above the deck (`0` defers to `carrier.getWallHeight()`), keeping hardware height independent of the loading limit `maxHeight`. Deck-only carriers without walls ignore `carrierHeight`.
- **`maxHeightMode`** (using the shared `StackLimitMode` enum, also used by `maxWeightMode`) controls whether `maxHeight` includes the carrier base:
    - `"Load"` (default): `maxHeight` is measured from the deck top (`z = 0`). `effectiveMaxLoadHeight === maxHeight`.
    - `"Total"`: `maxHeight` is measured from the floor (`z = -baseHeight`), matching rack bay clearances and overall HU limits. `effectiveMaxLoadHeight = max(0, maxHeight - baseHeight)`, and the default guide pill renders `Max N <unit> (total)` (set `maxHeightLabel` for custom text, or override `formatMaxHeightLabel` on the renderer to customize dynamically / return `""` to omit the pill).
- **`StackSnapshot`** exposes both `totalHeight` (net **cargo** height above the deck, evaluated against `effectiveMaxLoadHeight`) and `overallHeight` (**floor-to-top** height = `totalHeight + baseHeight`). `checkPlacement()` evaluates candidates against `effectiveMaxLoadHeight`.

#### Volume & Capacity Precedence

All volume fields use cubic linear units matching `unitLabel` (for example, `mm³`, where `1 L = 1e6 mm³` and `1 m³ = 1e9 mm³`). Use `convertStackVolume(cubicValue, fromLinearUnit, toVolumeUnit)` from `StackHelper` (`StackLinearUnit`: `"mm" | "cm" | "m" | "in" | "ft"`; `StackVolumeUnit`: `"mm3" | "cm3" | "dm3" | "L" | "m3" | "in3" | "ft3"`) to convert snapshot volumes into display units for OpenUI5's `NumberFormat` or `sap.ui.model.type.Unit`:

- **`tareVolume`**: `baseLength * baseWidth * baseHeight` (`0` for deckless carriers).
- **`usedVolume`**: sum of visible item bounding volumes (`Σ length * width * height`, net loading volume).
- **`grossVolume`**: `tareVolume + usedVolume`.
- **`boundingVolume`** and **`packingEfficiency`**: `baseLength * baseWidth * totalHeight` and `usedVolume / boundingVolume` (`null` when empty), measuring packing tightness regardless of whether a height limit is set.
- **`capacityVolume`**, **`volumeUtilization`**, and **`exceedsMaxVolume`**: resolved in precedence order:
    1. Explicit `maxVolume` property on the view (`> 0`).
    2. Custom carrier hook `StackCarrierRenderer.getCapacityVolume?(geometry)` (`> 0`), for non-rectangular interiors such as sloped air-freight ULDs.
    3. Rectangular envelope `baseLength * baseWidth * effectiveMaxLoadHeight` when `effectiveMaxLoadHeight > 0`.
    4. `0` when unlimited (`volumeUtilization` is `null`).
- **Per-layer (`StackLayerSummary`):** `usedArea`, `areaUtilization`, and `usedVolume` include tall items continuing from lower layers; `weight` stays seat-based so summing across layers equals `netWeight`.

#### Weight: Tare, Net & Gross

Bind `tareWeight`, `maxWeight`, `maxWeightMode`, and `weightUnit` on the view and `weight` on each `StackItem`:

- **`netWeight`**: sum of visible item weights.
- **`grossWeight`**: `tareWeight + netWeight`.
- **`maxWeightMode`**: `"Total"` (default) evaluates `grossWeight <= maxWeight` (`effectiveMaxLoadWeight = max(0, maxWeight - tareWeight)`); `"Load"` evaluates `netWeight <= maxWeight`.
- **`weightUtilization`** and **`exceedsMaxWeight`**: ratio and violation flag against `maxWeight` (`null` / `false` when `maxWeight === 0`). When `StackItem.weight > 0`, `buildItemAriaLabel()` appends the formatted weight.

#### SAP EWM Field Mapping (`I_EWM_HandlingUnitHdr_2` / `OP_HANDLINGUNIT_0001` / `/SCWM/HUHDR`)

Standard SAP S/4HANA EWM exposes these header fields on the V2 CDS view `I_EWM_HandlingUnitHdr_2` (backed by `/SCWM/HUHDR`) and the OData V4 service `OP_HANDLINGUNIT_0001` (`API_HANDLINGUNIT`):

| SAP EWM Field (`I_EWM_HandlingUnitHdr_2` / `OP_HANDLINGUNIT_0001` / `/SCWM/HUHDR`) | `spatial/stack` Property / Snapshot Field                | Notes                                                                                                                                                             |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HandlingUnitLength` / `LENGTH`                                                    | `baseLength` (carrier) or `StackItem.length`             | Single linear unit matching `unitLabel` (`UnitOfMeasureDimension` / `UNIT_LWH`).                                                                                  |
| `HandlingUnitWidth` / `WIDTH`                                                      | `baseWidth` (carrier) or `StackItem.width`               | Same linear unit.                                                                                                                                                 |
| `HandlingUnitHeight` / `HEIGHT`                                                    | `snapshot.overallHeight` (carrier) or `StackItem.height` | Overall HU height includes carrier tare height (`baseHeight`).                                                                                                    |
| `HandlingUnitMaxHeight` / `/SCWM/HUHDR-MAX_HEIGHT` (`UNIT_MAX_LWH`)                | `maxHeight` + `maxHeightMode`                            | Exposed on `I_EWM_HandlingUnitHdr_2` and `/SCWM/HUHDR` (not on `OP_HANDLINGUNIT_0001`). Use `"Total"` for floor-to-top limits, `"Load"` for deck-relative limits. |
| `HandlingUnitTareWeight` / `T_WEIGHT`                                              | `tareWeight`                                             | Paired with `HandlingUnitTareWeightUnit` / `UNIT_TW` in EWM; convert to `weightUnit` when units differ.                                                           |
| `NetWeight` / `N_WEIGHT`                                                           | `snapshot.netWeight` (from `StackItem.weight`)           | Sum of visible item weights in `weightUnit` (`WeightUnit` / `UNIT_GW`).                                                                                           |
| `GrossWeight` / `G_WEIGHT`                                                         | `snapshot.grossWeight`                                   | `tareWeight + netWeight` (`WeightUnit` / `UNIT_GW`).                                                                                                              |
| `HandlingUnitMaxWeight` / `MAX_WEIGHT`                                             | `maxWeight` + `maxWeightMode`                            | `OP_HANDLINGUNIT_0001` defines this as allowed loading weight (`maxWeightMode="Load"`); keep default `"Total"` for gross HU / forklift limits.                    |
| `HandlingUnitTareVolume` / `T_VOLUME`                                              | `snapshot.tareVolume`                                    | Geometric `baseLength * baseWidth * baseHeight` (`0` for deckless carriers); EWM stores `T_VOLUME` in `HandlingUnitTareVolumeUnit` / `UNIT_TV`.                   |
| `HandlingUnitNetVolume` / `N_VOLUME`                                               | `snapshot.usedVolume`                                    | Sum of visible item bounding volumes in cubic linear units (`VolumeUnit` / `UNIT_GV` in EWM).                                                                     |
| `GrossVolume` / `G_VOLUME`                                                         | `snapshot.grossVolume`                                   | `tareVolume + usedVolume`.                                                                                                                                        |
| `HandlingUnitMaxVolume` / `MAX_VOLUME`                                             | `maxVolume` (`snapshot.capacityVolume`)                  | Allowed loading volume; convert `VolumeUnit` (e.g. `M3`, `CD3`) to cubic `unitLabel` units before binding.                                                        |

### Layers

The `layer` property sets the base layer where an item stands. When `layer` is `0`, the control calculates the base layer from `z`.

A tall item also occupies every layer whose seat lies strictly between its bottom and top, regardless of the numeric layer ID. For example, a 1000 mm crate beside two 500 mm layers occupies Layer 1 and Layer 2.

- When you focus a layer, the views keep every item that occupies that layer in focus. `StackIsoView` and `StackElevationView` do not dim the item. `StackLayerView` includes the item in the slice so occupied space does not look empty.
- In each layer above its base layer, the item gets the `ui5MiscUtilStackItem--continued` class. This class shows faded faces and a dashed outline. It marks space that is already occupied, not a new placement for that layer.
- The underlay for the lower layer does not repeat the item.
- Each layer band stops at the start height of the next layer. Layer bands do not overlap.
- The item count for a layer (`Layer 2, 3 items`) includes only items that stand in that layer.
- The ARIA label for the item shows the layer range (`Layers 1 to 2`).

`NormalizedStackBox.layers` contains all layers that the item occupies. Use `isInLayer(box, activeLayer)` from `StackHelper` to apply the same rule in custom renderers.

### Events & Public Methods

- **`itemPress`** (cancelable via `oEvent.preventDefault()`, fired by all three views): fires on click, `Enter`, or `Space` on a `StackItem`. Payload: `item`, `key`, `layer`, `selected`, `previousSelectedKey`, `nextSelectedKey`, `selectionChanged`, `browserEvent`.
- **`layerSelect`** (cancelable via `oEvent.preventDefault()`, fired by `StackElevationView` layer bands): Payload: `layer` (`0` when toggled back to all), `previousLayer`, `layerChanged`, `browserEvent`.
- **Aggregations & Associations on `StackViewBase`:** `items` (default aggregation of `StackItem`), `header` (optional custom header controls overriding `title`/`subtitle`), `ariaLabelledBy` (external labeling controls merged onto the shell region).
- **Methods on `StackViewBase`:** `getStackSnapshot()`, `checkPlacement(x, y, z, length, width, height, excludeKey?)`, `rotateClockwise()`, `rotateCounterClockwise()`, `resolveShapeRenderer(shape)`, `resolveCarrierRenderer(carrier)`, `getCarrierWallHeight()`, `buildItemAriaLabel(box)`, `clientToSvg(clientX, clientY)`.
- **Runtime enum imports (TypeScript):** Import runtime enum constants (`StackLimitMode`, `StackOrientation`, `StackLabelMode`, `StackCarrier`, `StackShape`) from `ui5/misc/util/library`; the per-enum modules under `ui5/misc/util/spatial/stack/<Enum>` export TypeScript types only.
- **View layout, hit-testing & projection hooks:** `StackIsoView#createProjection(orientedLength, orientedWidth, maxVisualZ, baseDepth, viewWidth, viewHeight, orientedBoxes?)` (renderer extension hook), `StackElevationView#computeLayout()`, and `StackLayerView#computeLayout()` (with `fromSvg(sx, sy)`), plus `StackLayerView#clientToCarrier(clientX, clientY)` and `orientPoint()` / `unorientPoint()` / `convertStackVolume()` in `StackHelper`.

## Extensibility: Load Carriers, HU Shapes & Theming

### 1. Load Carriers

The carrier is drawn beneath and, for walled carriers, around the load. Dimensions stay on the bindable properties; `carrier` picks the drawing:

| Carrier Type               | `carrier`  | `baseLength` | `baseWidth` | `baseHeight` | `maxHeight` | `unitLabel` |
| -------------------------- | ---------- | -----------: | ----------: | -----------: | ----------: | ----------- |
| Euro Pallet (EPAL 1)       | `Pallet`   |       `1200` |       `800` |        `144` |      `1600` | `"mm"`      |
| US GMA Pallet (48 x 40 in) | `Pallet`   |         `48` |        `40` |        `5.5` |        `72` | `"in"`      |
| Euro Half-Pallet (EPAL 6)  | `Pallet`   |        `800` |       `600` |        `144` |      `1200` | `"mm"`      |
| Chemical Pallet (CP1)      | `Pallet`   |       `1200` |      `1000` |        `138` |      `1600` | `"mm"`      |
| KLT Pick Tray / Dolly      | `Platform` |        `600` |       `400` |         `30` |       `500` | `"mm"`      |
| Floor Stack                | `None`     |       `1200` |      `1000` |          `0` |      `1800` | `"mm"`      |

The library ships only these three built-in carriers. Register custom carriers (such as a roll cage, mesh pallet box, air-freight ULD, or stillage) in your application:

- **Global registry:** Call `registerStackCarrier(name, renderer)` from `ui5/misc/util/spatial/stack/StackCarrierRegistry`. Remove the registration with `unregisterStackCarrier(name)` in `Component#exit()`, or call `resetStackCarriers()` in tests. Use `listStackCarriers()` and `getStackCarrier(name)` to inspect active carriers.
- **Per-view override:** Subclass a view and override `resolveCarrierRenderer(carrier)`.

A `StackCarrierRenderer` implements these methods:

- `renderIso(rm, ctx)` and optional `renderIsoFront?(rm, ctx)`: `IsoCarrierContext` adds `projection`, `scale`, `wallHeight`, `farOutline`, and `nearOutline`.
- `renderElevation(rm, ctx)` and optional `renderElevationFront?(rm, ctx)`: `ElevationCarrierContext` adds `layout` and `wallHeight`.
- `renderTop(rm, ctx)` and optional `renderTopFront?(rm, ctx)`: `TopCarrierContext` adds `layout`.
- `getWallHeight?(geometry)`: Return the hardware height above the deck so auto-fit includes the carrier. Set `hasDeck: false` for deckless carriers. Implement optional `getCapacityVolume?(geometry)` for non-rectangular interiors (such as a sloped ULD) so `getStackSnapshot().capacityVolume` reflects true usable volume when `maxVolume` is unset. Use `renderDefs?(rm, controlId)` for SVG patterns or gradients.

All contexts share `StackCarrierGeometry`: `controlId`, `control`, `orientation`, unoriented `baseLength` / `baseWidth`, oriented `length` / `width`, `deckHeight`, `carrierHeight`, `maxHeight`, `maxHeightMode`, `effectiveMaxLoadHeight`, and `orient(x, y)` for asymmetric geometry.

Each view renders in a fixed order: carrier back, items, carrier front, max-height guide, and overlays. The view wraps each carrier part in a click-through `<g class="ui5MiscUtilStackCarrier ui5MiscUtilStackCarrier--back|front" data-carrier="{name}" aria-hidden="true">` group. The front group uses the control's `carrierFrontOpacity` property.

The demo app registers three worked examples (`RollCage`, `MeshBox`, `UldContour`). See [Recipes: Custom Load Carriers](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#1-custom-load-carriers-registerstackcarrier).

### 2. Custom Handling Unit Shapes

Built-in `StackShape` values are `Box`, `OpenCrate`, `Cylinder`, and `Sheet`. Register domain-specific handling units (such as IBC totes, kegs, shrink-wrapped bundles, or slip-sheets) in two ways:

- **Global registry:** Call `registerStackShape(name, renderer)` from `ui5/misc/util/spatial/stack/StackShapeRegistry`. Clean up with `unregisterStackShape(name)` in `Component#exit()` for Fiori Launchpad apps, or call `resetStackShapes()` in tests. Inspect active shapes with `listStackShapes()` or `getStackShape(name)`.
- **Per-view override:** Subclass a view and override `resolveShapeRenderer(shape)` without changing global state.

A `StackShapeRenderer` implements:

- `renderDefs?(rm, controlId)`: Optional `<defs>` gradients or patterns scoped with `${controlId}-...` IDs (deduplicated once per SVG).
- `renderIso(rm, isoCtx)`: Draws the 3D shape using `IsoShapeContext` (`controlId`, `oriented`, `projection`, `scale`, `item`, `isSelected`, `isDimmed`, `orientation`) and `computeIsoBoxCorners(isoCtx)`, which returns `{ top, left, right }`.
- `renderElevation(rm, rectCtx)`: Draws the side elevation using `RectShapeContext` (`controlId`, `x`, `y`, `width`, `height`, `oriented`, `item`, `isSelected`, `isDimmed`, `isBackRow`, `isUnderlay`, `orientation`).
- `renderTop(rm, rectCtx)`: Draws the 2D top-down footprint. Check `rectCtx.isUnderlay` to emit `.ui5MiscUtilStackItem__underlayFace` for lower-layer ghosts.
- Optional capability flags: `occludesLabels` (set `false` on translucent shapes such as `Sheet` so they do not hide labels or back-row items beneath them), `labelOnSurface` (set `true` to apply `.ui5MiscUtilStackItem__label--onSurface` contrast styling across all three views so labels remain readable on translucent shapes), and `skipGap` (set `true` on thin full-span shapes to omit the 1 px inter-box gap in `StackElevationView`).

Use `rm.openStart(...).openEnd().close(...)` for SVG elements instead of `voidStart`/`voidEnd`. Apply the standard classes (`.ui5MiscUtilStackItem__backing`, `__faceTop`, `__faceLeft`, `__faceRight`, `__detailLine`) so custom shapes inherit semantic fills, 3D `color-mix()` shading, overhang dashes, selection contours, and High-Contrast / `forced-colors` rules. See [Recipes: Custom Handling Unit Shapes](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#2-custom-handling-unit-shapes-registerstackshape--resolveshaperenderer).

### 3. Renderer Subclass Hooks

All concrete renderers use `apiVersion: 4` and call every hook through `this.*`. A view subclass can override any hook in its partial `renderer` object (derived via `Renderer.extend`). Include `apiVersion: 4` as an own property to keep semantic rendering:

- **`StackViewBaseRenderer`:** `render`, `getRootClass`, `hasHeader`, `renderOuter`, `renderHeader`, `renderShell`, `openSvg`, `renderSvg`, `renderDefs`, `renderCarrierPart`, `openItemsContainer`, `openItemGroup`, `formatItemLabel`, `formatMaxHeightLabel`, `renderMaxHeightPill`.
- **`StackIsoViewRenderer`:** `getRootClass`, `renderSvg`, `renderBase`, `renderMaxHeightBack`, `renderMaxHeightFront`, `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`, `renderCameraBadge`, `renderOverlay`.
- **`StackElevationViewRenderer`:** `getRootClass`, `renderSvg`, `renderLayerBands`, `renderBase`, `renderMaxHeightLine`, `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`, `renderOverlay`.
- **`StackLayerViewRenderer`:** `getRootClass`, `renderSvg`, `renderBase`, `renderUnderlay`, `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`, `renderOverlay`.

`renderBase(rm, control, carrier, ctx)` and `renderCarrierFront(rm, control, carrier, ctx)` receive the resolved carrier and its view context. Register a custom carrier rather than overriding these hooks.

Per-view `renderOverlay` signatures:

- `StackIsoViewRenderer`: `renderOverlay(rm, control, snapshot, proj, scale, vw, vh)`
- `StackElevationViewRenderer`: `renderOverlay(rm, control, snapshot, layout)`
- `StackLayerViewRenderer`: `renderOverlay(rm, control, snapshot, layout)`

See [Recipes: Subclassing a View Renderer](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#5-subclassing-a-view-renderer) and [Height-Guide Customizations](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/stackvis-customization.md#4-height-guide-customizations) for worked examples.

## Theming & CSS Custom Properties

All CSS custom properties are inheritable from `:root`, an ancestor container, or `.ui5MiscUtilStackView` without shadowing across Light, Dark, HCB, and HCW themes (except `--ui5MiscUtilStackView-headerAlign` and `--ui5MiscUtilStackItem-dimmedOpacity`, which are written inline from `headerTextAlign` and `dimmedLayerOpacity`; set those control properties instead).

### Fill & Contour Precedence

- **Fill cascade (lowest to highest):**
    1. Default fallback: `var(--sapNeutralColor)`.
    2. Consumer-defined category rule: define `.ui5MiscUtilStackItem--cat-<token>` to set `--ui5MiscUtilStackItem-categoryFill`. Tokens are trimmed and validated case-sensitively against `[A-Za-z0-9_-]+`.
    3. Semantic `state` (`Success`, `Warning`, `Error`, `Information`) or custom state class `.ui5MiscUtilStackItem--<customState>` sets `--ui5MiscUtilStackItem-fill` and overrides category fill.
    4. 3D isometric faces automatically derive left (`-12%`) and right (`-24%`) shading from the resolved fill via `color-mix(in srgb, ...)`.
- **Contour cascade (lowest to highest):**
  `--backRow` -> `--continued` (tinted dashed contour) -> `--overhang` / `--exceedsHeight` (dashed `--sapNegativeColor`) -> `--error.--overhang` / `--error.--exceedsHeight` (high-contrast label-color dash on red error fill) -> `--selected` (continuous solid contour) -> `:focus-visible` (keyboard focus always wins).

> Reserved modifier suffixes on `.ui5MiscUtilStackItem--<suffix>`: `selected`, `dimmed`, `continued`, `overhang`, `exceedsHeight`, `backRow`, and `cat-*`. See [Controls Contracts: State styling](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#state-styling-contract).

### Complete CSS Custom Property Reference

| Custom Property                               | Scope     | Default                                                                           |
| --------------------------------------------- | --------- | --------------------------------------------------------------------------------- |
| `--ui5MiscUtilStackView-headerGap`            | View      | `0.5rem`                                                                          |
| `--ui5MiscUtilStackView-headerPadding`        | View      | `0`                                                                               |
| `--ui5MiscUtilStackView-headerAlign`          | View      | `start` (driven by `headerTextAlign`)                                             |
| `--ui5MiscUtilStackView-titleFontSize`        | View      | `var(--sapFontHeader6Size, 0.875rem)`                                             |
| `--ui5MiscUtilStackView-subtitleFontSize`     | View      | `var(--sapFontSmallSize, 0.75rem)`                                                |
| `--ui5MiscUtilStackView-padding`              | Shell     | `0.5rem`                                                                          |
| `--ui5MiscUtilStackView-background`           | Shell     | `var(--sapGroup_ContentBackground)`                                               |
| `--ui5MiscUtilStackView-borderColor`          | Shell     | `var(--sapGroup_ContentBorderColor)`                                              |
| `--ui5MiscUtilStackView-borderWidth`          | Shell     | `1px`                                                                             |
| `--ui5MiscUtilStackView-borderRadius`         | Shell     | `var(--sapElement_BorderCornerRadius, 0.5rem)`                                    |
| `--ui5MiscUtilStackBase-topFill`              | Carrier   | `var(--sapList_HeaderBackground)`                                                 |
| `--ui5MiscUtilStackBase-frontFill`            | Carrier   | `var(--sapNeutralBorderColor)`                                                    |
| `--ui5MiscUtilStackBase-sideFill`             | Carrier   | `var(--sapContent_NonInteractiveIconColor)`                                       |
| `--ui5MiscUtilStackBase-stroke`               | Carrier   | `var(--sapGroup_ContentBorderColor)`                                              |
| `--ui5MiscUtilStackMaxHeight-color`           | Envelope  | `var(--sapContent_LabelColor)`                                                    |
| `--ui5MiscUtilStackElevation-activeColor`     | Elevation | `var(--sapSelectedColor)`                                                         |
| `--ui5MiscUtilStackItem-categoryFill`         | Item      | unset (falls back to `--sapNeutralColor`; `var(--sapAccentColor10)` in HCB/HCW)   |
| `--ui5MiscUtilStackItem-fill`                 | Item      | overrides `categoryFill`                                                          |
| `--ui5MiscUtilStackItem-stroke`               | Item      | `var(--sapGroup_ContentBackground)` (`--sapGroup_ContentBorderColor` in HCB/HCW)  |
| `--ui5MiscUtilStackItem-strokeWidth`          | Item      | `1.1` (`1` in HCB/HCW)                                                            |
| `--ui5MiscUtilStackItem-labelColor`           | Item      | `var(--sapContent_ContrastTextColor)` (`--sapGroup_ContentBackground` in HCB/HCW) |
| `--ui5MiscUtilStackItem-labelShadow`          | Item      | subtle shadow (`none` in Dark/HCB/HCW)                                            |
| `--ui5MiscUtilStackItem-hoverFilter`          | Item      | `brightness(1.06)`                                                                |
| `--ui5MiscUtilStackItem-overhangColor`        | Item      | `var(--sapNegativeColor)`                                                         |
| `--ui5MiscUtilStackItem-selectedColor`        | Item      | `var(--sapTextColor)` (`--sapContent_Selected_ForegroundColor` in HCB/HCW)        |
| `--ui5MiscUtilStackItem-selectedStrokeWidth`  | Item      | `2` (`3.5` in HCB/HCW)                                                            |
| `--ui5MiscUtilStackItem-selectedFilter`       | Item      | `none` (polygon `drop-shadow` halo in HCB/HCW)                                    |
| `--ui5MiscUtilStackItem-focusColor`           | Item      | `var(--sapContent_FocusColor)`                                                    |
| `--ui5MiscUtilStackItem-focusStrokeWidth`     | Item      | `2.6` (`3.5` in HCB/HCW)                                                          |
| `--ui5MiscUtilStackItem-dimmedOpacity`        | Item      | `0.2` (Iso) / `0.3` (Elevation), driven by `dimmedLayerOpacity`                   |
| `--ui5MiscUtilStackItem-continuedFillOpacity` | Item      | `0.25` (`1` in HCB/HCW), face fill of an item continuing from a lower layer       |
| `--ui5MiscUtilStackItem-continuedLabelColor`  | Item      | `var(--sapTextColor)` (`--sapGroup_ContentBackground` in HCB/HCW)                 |
| `--ui5MiscUtilStackItem-continuedStroke`      | Item      | resolved item fill (`--sapGroup_ContentBorderColor` in HCB/HCW)                   |
| `--ui5MiscUtilStackItem-continuedDasharray`   | Item      | `4 3`, face outline of a continuing item                                          |
| `--ui5MiscUtilStackItem-backRowOpacity`       | Elevation | `0.45` (`1` in HCB/HCW)                                                           |
| `--ui5MiscUtilStackItem-backRowActiveOpacity` | Elevation | `0.96` (`1` in HCB/HCW)                                                           |
| `--ui5MiscUtilStackItem-backRowFilter`        | Elevation | `saturate(0.55)` (`none` in HCB/HCW)                                              |
| `--ui5MiscUtilStackItem-backRowDasharray`     | Elevation | `none` (`3 2` in HCB/HCW)                                                         |
| `--ui5MiscUtilStackItem-sheetFillOpacity`     | Sheet     | `0.65` (`0.25` in Dark, `0.2` in HCB/HCW)                                         |

### Accessibility, RTL & High-Contrast Support

- **Keyboard & ARIA:** Items use a roving `tabindex`. `Tab` enters or exits the items container, arrow keys plus `Home` and `End` move focus between items, and `Enter` or `Space` activates. When `selectionEnabled="true"`, items use `role="option"` and `aria-selected`. When `selectionEnabled="false"`, items use `role="listitem"` and `aria-current="true"`. Elevation layer bands also use a roving `tabindex`, `role="button"`, `aria-pressed`, and `ArrowUp`/`ArrowDown`/`Home`/`End` navigation.
- **RTL:** The SVG coordinate space stays physically LTR (`direction: ltr`) so carrier geometry and viewBox labels never clip. Headers, annotations, and `<text>` use `unicode-bidi: plaintext` and logical alignment.
- **Themes & Motion:** Full parity across `sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`, `sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`, `@media (forced-colors: active)`, `@media (prefers-reduced-motion: reduce)`, and `html[data-sap-ui-animation="off"|"minimal"]`.
