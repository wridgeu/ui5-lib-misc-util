> [Docs](../README.md) › [Controls](README.md) › `spatial/stack`

# spatial/stack

Composable 2D and 3D SVG control family for palletization, mixed-case stacking, handling-unit (HU) inspection, and multi-layer load planning in SAP EWM and warehouse scenarios.

API: [`StackViewBase`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackViewBase) · [`StackIsoView`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackIsoView) · [`StackElevationView`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackElevationView) · [`StackLayerView`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackLayerView) · [`StackItem`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackItem) · [`StackHelper`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackHelper) · [`StackShapeRegistry`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackShapeRegistry) · [`StackCarrierRegistry`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackCarrierRegistry) · Recipes: [spatial/stack](../recipes/stackvis.md)

## Control Family

| Control              | Module                                           | View           | Primary Use                                                                                                                                        |
| -------------------- | ------------------------------------------------ | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StackViewBase`      | `ui5/misc/util/spatial/stack/StackViewBase`      | Abstract base  | Shared carrier geometry, `items` aggregation, `selectedKey`, `activeLayer`, `orientation`, events, rotation helpers, and `checkPlacement()`.       |
| `StackIsoView`       | `ui5/misc/util/spatial/stack/StackIsoView`       | 3D Isometric   | Full-stack spatial overview with 4-way rotation, max-height wireframe envelope, dimmed inactive layers, and occlusion-aware labels.                |
| `StackElevationView` | `ui5/misc/util/spatial/stack/StackElevationView` | Side Elevation | Vertical layer profile with interactive `L1` / `L2` / `L3` stepper bands, recession of items hidden behind nearer ones, and max-height limit line. |
| `StackLayerView`     | `ui5/misc/util/spatial/stack/StackLayerView`     | 2D Top-Down    | Single-layer or composite footprint inspection with dashed lower-layer support underlay and `computeLayout().fromSvg()` hit-testing.               |
| `StackItem`          | `ui5/misc/util/spatial/stack/StackItem`          | Data Element   | One stacked handling unit with 3D origin `(x, y, z)`, dimensions `(length, width, height)`, `layer`, `shape`, `category`, `state`, and `sequence`. |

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

- **Two-way sync:** when `selectionEnabled="true"`, activating an item updates `selectedKey` (and tapping a `StackElevationView` band updates `activeLayer`) unless `oEvent.preventDefault()` is called.
- **In-place selection updates:** `setSelectedKey()` toggles `.ui5MiscUtilStackItem--selected` and `aria-selected` (or `aria-current="true"` when `selectionEnabled="false"`) directly on the SVG `<g>` without triggering a full re-render.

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

![Spatial Stack 3D Coordinate System, 30-Degree Isometric Projection, and 4-Way Orientation](../../site/public/images/stackvis/isometric-projection.svg)

Every `StackItem` is placed in the load carrier's physical coordinate system (single linear unit matching `unitLabel`, default `mm`):

- **Origin `(0, 0, 0)`:** back-left corner on top of the carrier deck (`z = 0`).
- **Axes:** `+X` runs left-to-right (`0 .. baseLength`), `+Y` runs back-to-front (`0 .. baseWidth`), and `+Z` runs straight up (`z >= 0`).
- **4-Way Orientation:** `orientation` (`Front`, `Right`, `Back`, `Left`) rotates the camera in 90° steps via `view.rotateClockwise()` / `view.rotateCounterClockwise()` without mutating model data.
- **Isotropic `1:N` Scale & Painter's Order:** All three views auto-fit uniformly to their `viewBox`, and `StackIsoView` sorts overlapping boxes with Kahn's topological sort (`sortBoxesForIso()`).

For the full orientation transform table, 30° projection equations, worked numerical example, and occlusion-aware label rules, see [Architecture: `spatial/stack` Projection & Painter's Order](../architecture/stack-projection.md) or try the [interactive Isometric Painter's Algorithm explainer](../../site/public/interactive/iso-painter-explainer.html).

## Properties, Events & Methods Summary

### Shared Properties (`StackViewBase`)

| Property                                                                 | Type / Enum                                                 | Default                                    | Purpose                                                                                                  |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `baseLength`, `baseWidth`, `baseHeight`, `maxHeight`                     | `float`                                                     | `1200`, `800`, `144`, `0`                  | Physical carrier dimensions and optional height envelope (`0` disables limit).                           |
| `carrier`                                                                | `StackCarrier` (`Pallet` \| `Platform` \| `None` \| custom) | `"Pallet"`                                 | Registered load carrier; unknown names fall back to `Pallet` with a warning.                             |
| `carrierFrontOpacity`                                                    | `float`                                                     | `0.35`                                     | Opacity of the carrier's front part (near walls over the items), `[0, 1]`.                               |
| `unitLabel`                                                              | `string`                                                    | `"mm"`                                     | Unit suffix displayed in annotations, `Max N mm` pills, and ARIA labels.                                 |
| `selectedKey`, `selectionEnabled`                                        | `string`, `boolean`                                         | `""`, `true`                               | Controlled selection key and pointer/keyboard selection gate.                                            |
| `activeLayer`                                                            | `int`                                                       | `0`                                        | `0` shows all layers; `> 0` focuses that layer and dims/filters items outside it. See [Layers](#layers). |
| `orientation`                                                            | `StackOrientation` (`Front` \| `Right` \| `Back` \| `Left`) | `"Front"`                                  | Camera viewing angle in 90-degree increments (applies to all three views).                               |
| `showLabels`                                                             | `StackLabelMode` (`Auto` \| `Always` \| `Never`)            | `"Auto"`                                   | Label visibility policy across all views.                                                                |
| `showOverhang`, `showMaxHeight`, `showSequence`                          | `boolean`                                                   | `true`                                     | Toggles overhang dashed contours, max-height limit, and `#N` sequence prefixes.                          |
| `width`, `height`, `title`, `subtitle`, `headerTextAlign`, `cornerShape` | CSS / `sap.ui.core.TextAlign` / `CornerShape`               | `""`, `""`, `""`, `""`, `Begin`, `Rounded` | Outer shell sizing, header, and corner shape contract.                                                   |

### View-Specific Properties

- `StackIsoView`: `dimmedLayerOpacity` (`0.2`, clamped `[0.05, 1]`), `viewBoxWidth` (`440`), `viewBoxHeight` (`300`).
- `StackElevationView`: `allowToggleAll` (`true`), `dimmedLayerOpacity` (`0.3`), `viewBoxWidth` (`320`), `viewBoxHeight` (`260`).
- `StackLayerView`: `showUnderlay` (`true`, draws nearest populated lower layer when `activeLayer > 1`), `viewBoxWidth` (`380`), `viewBoxHeight` (`260`).

### Layers

The `layer` property sets the base layer where an item stands. When `layer` is `0`, the control calculates the base layer from `z`.

A tall item also occupies each higher layer whose start height is inside the item height. For example, a 1000 mm crate beside two 500 mm layers occupies Layer 1 and Layer 2.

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
- **Aggregations & Associations on `StackViewBase`:** `items` (default aggregation of `StackItem`), `header` (optional custom header controls overriding `title`/`subtitle`), `ariaLabelledBy` (external labelling controls merged onto the shell region).
- **Methods on `StackViewBase`:** `getStackSnapshot()`, `checkPlacement(x, y, z, length, width, height, excludeKey?)`, `rotateClockwise()`, `rotateCounterClockwise()`, `resolveShapeRenderer(shape)`, `resolveCarrierRenderer(carrier)`, `getCarrierWallHeight()`, `buildItemAriaLabel(box)`.
- **View layout, hit-testing & projection hooks:** `StackIsoView#createProjection(orientedLength, orientedWidth, maxVisualZ, baseDepth, viewWidth, viewHeight, orientedBoxes?)` (renderer extension hook), `StackElevationView#computeLayout()`, and `StackLayerView#computeLayout()` (with `fromSvg(sx, sy)`), plus `StackLayerView#clientToSvg(clientX, clientY)`, `StackLayerView#clientToCarrier(clientX, clientY)`, and `orientPoint()` / `unorientPoint()` in `StackHelper`.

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
- `getWallHeight?(geometry)`: Return the hardware height above the deck so auto-fit includes the carrier. Set `hasDeck: false` for deckless carriers. Use `renderDefs?(rm, controlId)` for SVG patterns or gradients.

All contexts share `StackCarrierGeometry`: `controlId`, `control`, `orientation`, unoriented `baseLength` / `baseWidth`, oriented `length` / `width`, `deckHeight`, `maxHeight`, and `orient(x, y)` for asymmetric geometry.

Each view renders in a fixed order: carrier back, items, carrier front, max-height guide, and overlays. The view wraps each carrier part in a click-through `<g class="ui5MiscUtilStackCarrier ui5MiscUtilStackCarrier--back|front" data-carrier="{name}" aria-hidden="true">` group. The front group uses the control's `carrierFrontOpacity` property.

The demo app registers three worked examples (`RollCage`, `MeshBox`, `UldContour`). See [Recipes: stackvis](../recipes/stackvis.md#3-custom-load-carriers-registerstackcarrier).

### 2. Custom Handling Unit Shapes

Built-in `StackShape` values are `Box`, `OpenCrate`, `Cylinder`, and `Sheet`. Register domain-specific handling units (for example IBC totes, kegs, shrink-wrapped bundles, or slip-sheets) in two ways:

- **Global registry:** call `registerStackShape(name, renderer)` from `ui5/misc/util/spatial/stack/StackShapeRegistry` (clean up with `unregisterStackShape(name)` on Component `exit()` in Fiori Launchpad apps, or `resetStackShapes()` in tests). Inspect active shapes with `listStackShapes()` or `getStackShape(name)`.
- **Per-view override:** subclass a view and override `resolveShapeRenderer(shape)` without mutating global state.

A `StackShapeRenderer` implements:

- `renderDefs?(rm, controlId)`: optional `<defs>` gradients/patterns scoped with `${controlId}-...` IDs (deduplicated once per SVG).
- `renderIso(rm, isoCtx)`: draws the 3D shape using `IsoShapeContext` (`controlId`, `oriented`, `projection`, `scale`, `item`, `isSelected`, `isDimmed`, `orientation`) and `computeIsoBoxCorners(isoCtx)` which returns `{ top, left, right }`.
- `renderElevation(rm, rectCtx)`: draws the side elevation using `RectShapeContext` (`controlId`, `x`, `y`, `width`, `height`, `oriented`, `item`, `isSelected`, `isDimmed`, `isBackRow`, `isUnderlay`, `orientation`).
- `renderTop(rm, rectCtx)`: draws the 2D top-down footprint (check `rectCtx.isUnderlay` to emit `.ui5MiscUtilStackItem__underlayFace` for lower-layer ghosts).

Use `rm.openStart(...).openEnd().close(...)` for SVG elements (not `voidStart`/`voidEnd`) and apply the standard classes (`.ui5MiscUtilStackItem__backing`, `__faceTop`, `__faceLeft`, `__faceRight`, `__detailLine`) so custom shapes inherit semantic fills, 3D `color-mix()` shading, overhang dashes, selection contours, and High-Contrast / `forced-colors` rules automatically.

### 3. Renderer Subclass Hooks

All concrete renderers are `apiVersion: 4` and call every hook through `this.*`, so a view subclass's partial `renderer` object (derived by UI5 via `Renderer.extend`; include `apiVersion: 4` as an own property to keep semantic rendering) can override any of them:

- **`StackViewBaseRenderer`:** `render`, `getRootClass`, `hasHeader`, `renderOuter`, `renderHeader`, `renderShell`, `openSvg`, `renderSvg`, `renderDefs`, `renderCarrierPart`, `openItemsContainer`, `openItemGroup`, `formatItemLabel`, `renderMaxHeightPill`.
- **`StackIsoViewRenderer`:** `getRootClass`, `renderSvg`, `renderBase`, `renderMaxHeightBack`, `renderMaxHeightFront`, `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`, `renderCameraBadge`, `renderOverlay`.
- **`StackElevationViewRenderer`:** `getRootClass`, `renderSvg`, `renderLayerBands`, `renderBase`, `renderMaxHeightLine`, `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`, `renderOverlay`.
- **`StackLayerViewRenderer`:** `getRootClass`, `renderSvg`, `renderBase`, `renderUnderlay`, `renderItems`, `renderItem`, `renderItemLabel`, `renderCarrierFront`, `renderOverlay`.

`renderBase(rm, control, carrier, ctx)` and `renderCarrierFront(rm, control, carrier, ctx)` receive the resolved carrier and its view context; prefer a registered carrier over overriding them.

Per-view `renderOverlay` signatures:

- `StackIsoViewRenderer`: `renderOverlay(rm, control, snapshot, proj, scale, vw, vh)`
- `StackElevationViewRenderer`: `renderOverlay(rm, control, snapshot, layout)`
- `StackLayerViewRenderer`: `renderOverlay(rm, control, snapshot, layout)`

## Theming & CSS Custom Properties

All CSS custom properties are inheritable from `:root`, an ancestor container, or `.ui5MiscUtilStackView` without shadowing.

### Fill & Contour Precedence

- **Fill cascade (lowest to highest):**
  1. Default fallback: `var(--sapNeutralColor)`.
  2. Consumer-defined category rule: define `.ui5MiscUtilStackItem--cat-<token>` setting `--ui5MiscUtilStackItem-categoryFill` (tokens are trimmed and validated against `[A-Za-z0-9_-]+`, case-sensitive).
  3. Semantic `state` (`Success`, `Warning`, `Error`, `Information`) or custom state class `.ui5MiscUtilStackItem--<customState>` sets `--ui5MiscUtilStackItem-fill`, taking precedence over category fill.
  4. 3D isometric faces automatically derive left (`-12%`) and right (`-24%`) shading from the resolved fill via `color-mix(in srgb, ...)`.
- **Contour cascade (lowest to highest):**
  `--backRow` -> `--continued` (tinted dashed contour) -> `--overhang` (dashed `--sapNegativeColor`) -> `--error.--overhang` (high-contrast label-color dash on red error fill) -> `--selected` (continuous solid contour) -> `:focus-visible` (keyboard focus always wins).

> Reserved modifier suffixes on `.ui5MiscUtilStackItem--<suffix>`: `selected`, `dimmed`, `continued`, `overhang`, `exceedsHeight`, `backRow`, and `cat-*`. See [Controls Contracts: State styling](./contracts.md#state-styling-contract).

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

- **Keyboard & ARIA:** Items use a roving `tabindex` (`Tab` enters/exits the items container; `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`, `Home`, and `End` move focus between items; `Enter`/`Space` activates). When `selectionEnabled="true"`, items use `role="option"` and `aria-selected`; when `selectionEnabled="false"`, items use `role="listitem"` and `aria-current="true"`. Elevation layer bands use `role="button"`, `aria-pressed`, and `ArrowUp`/`ArrowDown`/`Home`/`End` navigation.
- **RTL:** The SVG coordinate space stays physically LTR (`direction: ltr`) so carrier geometry and viewBox labels never clip, while headers, annotations, and `<text>` use `unicode-bidi: plaintext` and logical alignment.
- **Themes & Motion:** Full parity across `sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`, `sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`, `@media (forced-colors: active)`, `@media (prefers-reduced-motion: reduce)`, and `html[data-sap-ui-animation="off"|"minimal"]`.
