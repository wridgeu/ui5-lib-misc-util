> [Docs](../README.md) › [Controls](README.md) › `spatial/stack`

# spatial/stack

Composable 2D and 3D SVG control family for palletization, mixed-case stacking, handling-unit (HU) inspection, and multi-layer load planning in SAP EWM and warehouse scenarios.

API: [`StackViewBase`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackViewBase) · [`StackIsoView`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackIsoView) · [`StackElevationView`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackElevationView) · [`StackLayerView`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackLayerView) · [`StackItem`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackItem) · [`StackHelper`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackHelper) · [`StackShapeRegistry`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/stack/StackShapeRegistry) · Recipes: [spatial/stack](../recipes/stackvis.md)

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

### 1. World Coordinate Frame

Every `StackItem` is placed in the load carrier's physical coordinate system (default unit `mm`, configurable via `unitLabel`):

- **Origin `(0, 0, 0)`:** back-left corner on top of the load carrier deck (`z = 0`).
- **`+X` (Length):** runs left-to-right across the carrier (`0 .. baseLength`, default `1200`).
- **`+Y` (Width):** runs back-to-front toward the viewer (`0 .. baseWidth`, default `800`).
- **`+Z` (Height):** runs straight up from the carrier deck (`z >= 0`). The carrier base itself is extruded downward from `z = 0` to `z = -baseHeight` (default `144`).

A box covers `[x, x + length] x [y, y + width] x [z, z + height]`. If `layer` is `0` (default), `buildStackSnapshot()` infers sequential 1-based layers by grouping distinct `z` elevations within a `1e-3` tolerance.

### Scale & Real-World Proportions

- **Single linear unit:** pass all dimensions (`baseLength`, `baseWidth`, `baseHeight`, `maxHeight`, and every item's `x`, `y`, `z`, `length`, `width`, `height`) in the same linear unit (e.g. `mm`, `cm`, or `in`) and set `unitLabel` to match. Collision and painter-order checks use a fixed `1e-3` unit tolerance, so prefer `mm`, `cm`, or `in` over meters when modeling thin items like 1 mm slip-sheets.
- **Isotropic `1:N` scale across all three views:** `StackIsoView`, `StackElevationView`, and `StackLayerView` each compute a single uniform `scale` (SVG viewBox units per world unit) auto-fitted to their `viewBox`. One unit along X, Y, and Z always renders at the same visual length, so boxes are never stretched or squashed.
- **Inspecting or matching scale:** read `scale` from `StackLayerView#computeLayout().scale`, `StackElevationView#computeLayout().scale`, or `StackIsoView#createProjection(...).scale` (for example to draw a custom scale bar in `renderOverlay`). Because each view auto-fits independently, comparing two differently sized carriers side-by-side at the same visual scale requires matching their `baseLength`/`baseWidth`/`maxHeight` envelope or overriding `createProjection()` (3D) / `computeLayout()` (2D).
- **Why `1:N` instead of 1:1 physical screen centimeters:** web browsers map CSS `1cm` to `96px / 2.54` regardless of actual monitor PPI or OS display scaling, and pallets exceed screen dimensions. True physical 1:1 sizing only applies to calibrated print/PDF layouts.

### 2. Four-Way Camera Orientation (`orientBox`)

Before projecting to 2D or 3D, all three views rotate every box in the horizontal `XY` plane via `orientSnapshotBoxes()` according to `orientation` (`StackOrientation`: `Front`, `Right`, `Back`, `Left`) and obtain the rotated carrier footprint `(length, width)` via `getOrientedBaseSize()`.

Rotating `orientation` clockwise (`Front -> Right -> Back -> Left`) moves the viewer counter-clockwise around the fixed world carrier (`+Y -> +X -> -Y -> -X`), which is equivalent to rotating the carrier and boxes 90° clockwise in the screen `XY` plane so the viewed edge always faces the bottom (`+Y'`) camera:

| `orientation`      | Viewer Looks From | `rx`                      | `ry`                      | `(rLength, rWidth)` | Oriented Carrier `(L', W')` |
| ------------------ | ----------------- | ------------------------- | ------------------------- | ------------------- | --------------------------- |
| `Front` (`0°`)     | `+Y` edge         | `x`                       | `y`                       | `(length, width)`   | `(baseLength, baseWidth)`   |
| `Right` (`90° CW`) | `+X` edge         | `baseWidth - y - width`   | `x`                       | `(width, length)`   | `(baseWidth, baseLength)`   |
| `Back` (`180°`)    | `-Y` edge         | `baseLength - x - length` | `baseWidth - y - width`   | `(length, width)`   | `(baseLength, baseWidth)`   |
| `Left` (`270° CW`) | `-X` edge         | `y`                       | `baseLength - x - length` | `(width, length)`   | `(baseWidth, baseLength)`   |

Call `view.rotateClockwise()` or `view.rotateCounterClockwise()` on any `StackViewBase` subclass (returns `this` for chaining and updates `orientation` directly), or use `rotateOrientationClockwise()` / `rotateOrientationCounterClockwise()` in `StackHelper`.

Both 3D and 2D views render orientation cues automatically: `StackIsoView` draws a bottom-left camera badge (`StackIsoViewRenderer#renderCameraBadge`), and `StackLayerView` draws orientation-aware opposite/near edge labels and oriented `L×W` dimensions in fixed top/bottom margins so overhanging items never cover them (`StackLayerViewRenderer#renderBase`).

### 3. True 30-Degree Isometric Projection (`createIsometricProjection`)

`StackIsoView` projects any oriented 3D point `(x, y, z)` using true 30-degree axonometric projection (`cos(30°) = sqrt(3)/2 ≈ 0.8660254`, `sin(30°) = 0.5`). Because SVG screen coordinates grow downward (`+Y` down), `+X` projects down-right at `+30°`, `+Y` projects down-left at `+150°`, and `+Z` projects straight up (`-z`):

```text
rawX(x, y, z) = (x - y) * 0.8660254
rawY(x, y, z) = (x + y) * 0.5 - z
```

To auto-frame the entire stack inside `viewBoxWidth x viewBoxHeight` without clipping overhangs or the max-height envelope:

1. Project all 8 corners of the carrier envelope (`[0..L'] x [0..W'] x [-baseDepth..maxVisualZ]`, where `baseDepth = baseStyle === "None" ? 0 : baseHeight` and `maxVisualZ = max(totalHeight, showMaxHeight ? maxHeight : 0, minZFloor)`) plus the 8 corners of every oriented box.
2. Compute the bounding box `[minX..maxX]`, `[minY..maxY]` in raw projected space.
3. Fit uniformly with symmetric `padding` (`28` in `StackIsoView`, default `30`):
   ```text
   scale   = min((viewBoxWidth - 2 * padding) / (maxX - minX),
                 (viewBoxHeight - 2 * padding) / (maxY - minY))
   offsetX = (viewBoxWidth  - (maxX - minX) * scale) / 2 - minX * scale
   offsetY = (viewBoxHeight - (maxY - minY) * scale) / 2 - minY * scale + 4
   svgX    = rawX * scale + offsetX
   svgY    = rawY * scale + offsetY
   ```

### 4. Worked Numerical Example

Consider a Euro pallet (`baseLength = 1200`, `baseWidth = 800`, `baseHeight = 144`, `maxHeight = 1600`) with carton `C-101` placed at the front-left corner:

- **Input:** `x = 0`, `y = 410`, `z = 0`, `length = 590`, `width = 390`, `height = 400`.
- **In `Front` (`0°`):** `rx = 0`, `ry = 410`, `rLength = 590`, `rWidth = 390`.
  - Top corners `t0..t3` (at `z = 400`):
    - `t0 (0, 410, 400)`: `rawX = (0 - 410) * 0.8660 = -355.1`, `rawY = (0 + 410) * 0.5 - 400 = -195.0`
    - `t1 (590, 410, 400)`: `rawX = (590 - 410) * 0.8660 = +155.9`, `rawY = (590 + 410) * 0.5 - 400 = +100.0`
    - `t2 (590, 800, 400)`: `rawX = (590 - 800) * 0.8660 = -181.9`, `rawY = (590 + 800) * 0.5 - 400 = +295.0`
    - `t3 (0, 800, 400)`: `rawX = (0 - 800) * 0.8660 = -692.8`, `rawY = (0 + 800) * 0.5 - 400 = 0.0`
  - Bottom corners `b0..b3` share the same `rawX` and add `+400` to `rawY` (since `z = 0`).
  - `computeIsoBoxCorners(ctx)` projects these corners and returns `{ top, left, right }` as three 4-point `Point2D[]` polygons painted by the `Box` shape renderer:
    - `left` (front-left wall facing `+Y`): `[t3, t2, b2, b3]`
    - `right` (front-right wall facing `+X`): `[t1, t2, b2, b1]`
    - `top` (top face facing `+Z`): `[t0, t1, t2, t3]`
- **Rotate 90° clockwise (`Right`):** `rx = 800 - 410 - 390 = 0`, `ry = 0`, `rLength = 390`, `rWidth = 590`. `C-101` moves to the back-left of the rotated `800 x 1200` carrier automatically, with zero changes to the model data.

### 5. Topological Painter's Order & Occlusion-Aware Labels

SVG has no depth buffer, so `sortBoxesForIso()` runs Kahn's topological sort using exact 3D occlusion rules (`eps = 1e-3`):

1. First check whether two boxes can overlap along the `(1, 1, 1)` isometric viewing ray (`tMin < tMax - eps`). Non-overlapping boxes produce no precedence edge.
2. When they overlap in screen space, box `A` paints before box `B` if separated along `Z` (`A.z + A.height <= B.z + eps`), then `X` (`A.rx + A.rLength <= B.rx + eps`), then `Y` (`A.ry + A.rWidth <= B.ry + eps`).
3. Boxes ready at the same time are emitted by box-center `depthScore = (rx + rLength / 2) + (ry + rWidth / 2) + (z + height / 2)`.
4. An occlusion cycle (a Penrose pinwheel, where no whole-box order is correct) stalls Kahn's sort. The remaining boxes are then appended in `depthScore` order, so every box is still painted, but at least one overlap in the cycle is drawn wrong. Boxes that intersect in 3D get no precedence edge (`compareIsoPair` returns `0`), so their relative order comes from the `depthScore` sort of the ready queue.

> [!TIP] Interactive visual walkthrough
> Want to see **Penrose occlusion cycles**, why **centroid depth** alone fails on unequal box sizes, and how the **centroid fallback** after Kahn's topological sort keeps every box (at the cost of one wrong overlap on a cycle)? [Open the interactive Isometric Painter's Algorithm explainer](https://wridgeu.github.io/ui5-lib-misc-util/interactive/iso-painter-explainer.html).

In `showLabels="Auto"` mode:

- `buildStackSnapshot()` sets `isTopCovered = true` when at least 50% of a box's top face union area is covered by non-`Sheet` boxes with `other.z >= box.z + box.height - 1e-3`.
- All three renderers hide labels below minimum pixel-size thresholds; `StackIsoView` and `StackElevationView` also hide labels occluded in 2D screen space.
- When `activeLayer > 0`, `StackIsoView` keeps focused-layer labels visible even when dimmed upper layers sit above them.

## Properties, Events & Methods Summary

### Shared Properties (`StackViewBase`)

| Property                                                                 | Type / Enum                                                 | Default                                    | Purpose                                                                         |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------- |
| `baseLength`, `baseWidth`, `baseHeight`, `maxHeight`                     | `float`                                                     | `1200`, `800`, `144`, `0`                  | Physical carrier dimensions and optional height envelope (`0` disables limit).  |
| `baseStyle`                                                              | `StackBaseStyle` (`Pallet` \| `Platform` \| `None`)         | `"Pallet"`                                 | Carrier deck chrome style.                                                      |
| `unitLabel`                                                              | `string`                                                    | `"mm"`                                     | Unit suffix displayed in annotations, `Max N mm` pills, and ARIA labels.        |
| `selectedKey`, `selectionEnabled`                                        | `string`, `boolean`                                         | `""`, `true`                               | Controlled selection key and pointer/keyboard selection gate.                   |
| `activeLayer`                                                            | `int`                                                       | `0`                                        | `0` shows all layers; `> 0` focuses that layer and dims/filters others.         |
| `orientation`                                                            | `StackOrientation` (`Front` \| `Right` \| `Back` \| `Left`) | `"Front"`                                  | Camera viewing angle in 90-degree increments (applies to all three views).      |
| `showLabels`                                                             | `StackLabelMode` (`Auto` \| `Always` \| `Never`)            | `"Auto"`                                   | Label visibility policy across all views.                                       |
| `showOverhang`, `showMaxHeight`, `showSequence`                          | `boolean`                                                   | `true`                                     | Toggles overhang dashed contours, max-height limit, and `#N` sequence prefixes. |
| `width`, `height`, `title`, `subtitle`, `headerTextAlign`, `cornerShape` | CSS / `sap.ui.core.TextAlign` / `CornerShape`               | `""`, `""`, `""`, `""`, `Begin`, `Rounded` | Outer shell sizing, header, and corner shape contract.                          |

### View-Specific Properties

- `StackIsoView`: `dimmedLayerOpacity` (`0.2`, clamped `[0.05, 1]`), `viewBoxWidth` (`440`), `viewBoxHeight` (`300`).
- `StackElevationView`: `allowToggleAll` (`true`), `dimmedLayerOpacity` (`0.3`), `viewBoxWidth` (`320`), `viewBoxHeight` (`260`).
- `StackLayerView`: `showUnderlay` (`true`, draws nearest populated lower layer when `activeLayer > 1`), `viewBoxWidth` (`380`), `viewBoxHeight` (`260`).

### Events & Public Methods

- **`itemPress`** (cancelable via `oEvent.preventDefault()`, fired by all three views): fires on click, `Enter`, or `Space` on a `StackItem`. Payload: `item`, `key`, `layer`, `selected`, `previousSelectedKey`, `nextSelectedKey`, `selectionChanged`, `browserEvent`.
- **`layerSelect`** (cancelable via `oEvent.preventDefault()`, fired by `StackElevationView` layer bands): Payload: `layer` (`0` when toggled back to all), `previousLayer`, `layerChanged`, `browserEvent`.
- **Aggregations & Associations on `StackViewBase`:** `items` (default aggregation of `StackItem`), `header` (optional custom header controls overriding `title`/`subtitle`), `ariaLabelledBy` (external labelling controls merged onto the shell region).
- **Methods on `StackViewBase`:** `getStackSnapshot()`, `checkPlacement(x, y, z, length, width, height, excludeKey?)`, `rotateClockwise()`, `rotateCounterClockwise()`, `resolveShapeRenderer(shape)`, `buildItemAriaLabel(box)`.
- **View layout, hit-testing & projection hooks:** `StackIsoView#createProjection(orientedLength, orientedWidth, maxVisualZ, baseDepth, viewWidth, viewHeight, orientedBoxes?)` (renderer extension hook), `StackElevationView#computeLayout()`, and `StackLayerView#computeLayout()` (with `fromSvg(sx, sy)`), plus `StackLayerView#clientToSvg(clientX, clientY)`, `StackLayerView#clientToCarrier(clientX, clientY)`, and `unorientPoint()` in `StackHelper`.

## Extensibility: Load Carriers, HU Shapes & Theming

### 1. Custom Load Carriers & Pallets

`StackViewBase` is carrier-agnostic. Configure any pallet, tray, dolly, roll cage, or air-freight ULD via properties:

| Carrier Type                        | `baseLength` | `baseWidth` | `baseHeight` | `maxHeight` | `baseStyle`                  | `unitLabel` |
| ----------------------------------- | -----------: | ----------: | -----------: | ----------: | ---------------------------- | ----------- |
| Euro Pallet (EPAL 1)                |       `1200` |       `800` |        `144` |      `1600` | `Pallet`                     | `"mm"`      |
| US GMA Pallet (48 x 40 in)          |         `48` |        `40` |        `5.5` |        `72` | `Pallet`                     | `"in"`      |
| Euro Half-Pallet (EPAL 6)           |        `800` |       `600` |        `144` |      `1200` | `Pallet`                     | `"mm"`      |
| Chemical Pallet (CP1)               |       `1200` |      `1000` |        `138` |      `1600` | `Pallet`                     | `"mm"`      |
| KLT Pick Tray / Dolly               |        `600` |       `400` |         `30` |       `500` | `Platform`                   | `"mm"`      |
| Roll Cage / Wire Container          |        `800` |       `720` |        `160` |      `1800` | `Platform` + `renderOverlay` | `"mm"`      |
| Air-Freight ULD (LD3) / Floor Stack |       `1534` |      `1562` |          `0` |      `1626` | `None` + `renderOverlay`     | `"mm"`      |

For custom carrier chrome (such as roll-cage side walls or ULD contour frames), subclass the concrete view and declare a partial `renderer` object containing `apiVersion: 4` and the hooks you override. UI5 derives that object from the parent's renderer via `Renderer.extend`. See [Recipes: stackvis](../recipes/stackvis.md#3-custom-load-carriers--carrier-overlays-renderoverlay) for copy-pasteable TypeScript and JavaScript examples.

Per-view `renderOverlay` signatures:

- `StackIsoViewRenderer`: `renderOverlay(rm, control, snapshot, proj, scale, vw, vh)`
- `StackElevationViewRenderer`: `renderOverlay(rm, control, snapshot, layout)`
- `StackLayerViewRenderer`: `renderOverlay(rm, control, snapshot, layout)`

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

- **`StackViewBaseRenderer`:** `render`, `getRootClass`, `hasHeader`, `renderOuter`, `renderHeader`, `renderShell`, `openSvg`, `renderSvg`, `renderDefs`, `openItemsContainer`, `openItemGroup`, `formatItemLabel`, `renderMaxHeightPill`.
- **`StackIsoViewRenderer`:** `getRootClass`, `renderSvg`, `renderBase`, `renderMaxHeightBack`, `renderMaxHeightFront`, `renderItems`, `renderItem`, `renderItemLabel`, `renderCameraBadge`, `renderOverlay`.
- **`StackElevationViewRenderer`:** `getRootClass`, `renderSvg`, `renderLayerBands`, `renderBase`, `renderMaxHeightLine`, `renderItems`, `renderItem`, `renderItemLabel`, `renderOverlay`.
- **`StackLayerViewRenderer`:** `getRootClass`, `renderSvg`, `renderBase`, `renderUnderlay`, `renderItems`, `renderItem`, `renderItemLabel`, `renderOverlay`.

## Theming & CSS Custom Properties

All CSS custom properties are inheritable from `:root`, an ancestor container, or `.ui5MiscUtilStackView` without shadowing.

### Fill & Contour Precedence

- **Fill cascade (lowest to highest):**
  1. Default fallback: `var(--sapNeutralColor)`.
  2. Consumer-defined category rule: define `.ui5MiscUtilStackItem--cat-<token>` setting `--ui5MiscUtilStackItem-categoryFill` (tokens are trimmed and validated against `[A-Za-z0-9_-]+`, case-sensitive).
  3. Semantic `state` (`Success`, `Warning`, `Error`, `Information`) or custom state class `.ui5MiscUtilStackItem--<customState>` sets `--ui5MiscUtilStackItem-fill`, taking precedence over category fill.
  4. 3D isometric faces automatically derive left (`-12%`) and right (`-24%`) shading from the resolved fill via `color-mix(in srgb, ...)`.
- **Contour cascade (lowest to highest):**
  `--backRow` -> `--overhang` (dashed `--sapNegativeColor`) -> `--error.--overhang` (high-contrast label-color dash on red error fill) -> `--selected` (continuous solid contour) -> `:focus-visible` (keyboard focus always wins).

> Reserved modifier suffixes on `.ui5MiscUtilStackItem--<suffix>`: `selected`, `dimmed`, `overhang`, `exceedsHeight`, `backRow`, and `cat-*`. See [Controls Contracts: State styling](./contracts.md#state-styling-contract).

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
| `--ui5MiscUtilStackItem-backRowOpacity`       | Elevation | `0.45` (`1` in HCB/HCW)                                                           |
| `--ui5MiscUtilStackItem-backRowActiveOpacity` | Elevation | `0.96` (`1` in HCB/HCW)                                                           |
| `--ui5MiscUtilStackItem-backRowFilter`        | Elevation | `saturate(0.55)` (`none` in HCB/HCW)                                              |
| `--ui5MiscUtilStackItem-backRowDasharray`     | Elevation | `none` (`3 2` in HCB/HCW)                                                         |
| `--ui5MiscUtilStackItem-sheetFillOpacity`     | Sheet     | `0.65` (`0.25` in Dark, `0.2` in HCB/HCW)                                         |

### Accessibility, RTL & High-Contrast Support

- **Keyboard & ARIA:** Items use a roving `tabindex` (`Tab` enters/exits the items container; `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`, `Home`, and `End` move focus between items; `Enter`/`Space` activates). When `selectionEnabled="true"`, items use `role="option"` and `aria-selected`; when `selectionEnabled="false"`, items use `role="listitem"` and `aria-current="true"`. Elevation layer bands use `role="button"`, `aria-pressed`, and `ArrowUp`/`ArrowDown`/`Home`/`End` navigation.
- **RTL:** The SVG coordinate space stays physically LTR (`direction: ltr`) so carrier geometry and viewBox labels never clip, while headers, annotations, and `<text>` use `unicode-bidi: plaintext` and logical alignment.
- **Themes & Motion:** Full parity across `sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`, `sap_fiori_3`, `sap_fiori_3_dark`, `sap_fiori_3_hcb`, `sap_fiori_3_hcw`, `@media (forced-colors: active)`, `@media (prefers-reduced-motion: reduce)`, and `html[data-sap-ui-animation="off"|"minimal"]`.
