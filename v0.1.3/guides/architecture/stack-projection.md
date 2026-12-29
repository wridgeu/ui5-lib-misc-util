# `spatial/stack` Coordinate System, Projection & Painter's Order

Internal math and rendering mechanics for [`spatial/stack`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/stackvis.md) (`StackIsoView`, `StackElevationView`, `StackLayerView`, and `StackHelper`).

![Spatial Stack 3D Coordinate System, 30-Degree Isometric Projection, and 4-Way Orientation](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/images/stackvis/isometric-projection.svg)

## 1. World Coordinate Frame

Every `StackItem` uses the load carrier's physical coordinate system (default unit `mm`, configurable via `unitLabel`):

- **Origin `(0, 0, 0)`:** back-left corner on top of the load carrier deck (`z = 0`).
- **`+X` (Length):** left-to-right across the carrier (`0 .. baseLength`, default `1200`).
- **`+Y` (Width):** back-to-front toward the viewer (`0 .. baseWidth`, default `800`).
- **`+Z` (Height):** straight up from the carrier deck (`z >= 0`). The carrier base extrudes downward to `z = -baseHeight` (default `144`).

A box covers `[x, x + length] x [y, y + width] x [z, z + height]`. When `layer` is `0` (default), `buildStackSnapshot()` infers sequential 1-based layers by grouping distinct `z` elevations within a `1e-3` tolerance.

### Scale & Real-World Proportions

| Concern                          | Behavior                                                                                                                                                                                                                                                                                                                                                               |
| :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Single linear unit**           | Pass all carrier and item dimensions (`baseLength`, `baseWidth`, `baseHeight`, `carrierHeight`, `maxHeight`, `x`, `y`, `z`, `length`, `width`, `height`) in one unit (`mm`, `cm`, or `in`). Set `unitLabel` to match. Collision and painter-order checks use a fixed `1e-3` tolerance, so prefer `mm`, `cm`, or `in` over meters for thin items like 1 mm slip-sheets. |
| **Isotropic `1:N` scale**        | All three views compute a single uniform `scale` (SVG viewBox units per world unit) auto-fitted to their `viewBox`. One unit along X, Y, and Z always renders at the same visual length.                                                                                                                                                                               |
| **Inspecting or matching scale** | Read `scale` from `StackLayerView#computeLayout().scale`, `StackElevationView#computeLayout().scale`, or `StackIsoView#createProjection(...).scale`. To compare differently sized carriers at the same visual scale, match their `baseLength`/`baseWidth`/`maxHeight` envelope or override `createProjection()` / `computeLayout()`.                                   |
| **Why `1:N` instead of 1:1 cm**  | Browsers map CSS `1cm` to `96px / 2.54` regardless of monitor PPI or OS scaling, and pallets exceed screen size. True 1:1 sizing applies only to calibrated print/PDF layouts.                                                                                                                                                                                         |

## 2. Four-Way Camera Orientation (`orientBox`)

Before projecting to 2D or 3D, all three views rotate every box in the horizontal `XY` plane with `orientSnapshotBoxes()` using `orientation` (`StackOrientation`: `Front`, `Right`, `Back`, `Left`). They also obtain the rotated carrier footprint `(length, width)` via `getOrientedBaseSize()`.

Rotating `orientation` clockwise (`Front -> Right -> Back -> Left`) moves the viewer counter-clockwise around the fixed world carrier (`+Y -> +X -> -Y -> -X`). This rotates the carrier and boxes 90° clockwise in the screen `XY` plane so the viewed edge always faces the bottom (`+Y'`) camera:

| `orientation`      | Viewer Looks From | `rx`                      | `ry`                      | `(rLength, rWidth)` | Oriented Carrier `(L', W')` |
| ------------------ | ----------------- | ------------------------- | ------------------------- | ------------------- | --------------------------- |
| `Front` (`0°`)     | `+Y` edge         | `x`                       | `y`                       | `(length, width)`   | `(baseLength, baseWidth)`   |
| `Right` (`90° CW`) | `+X` edge         | `baseWidth - y - width`   | `x`                       | `(width, length)`   | `(baseWidth, baseLength)`   |
| `Back` (`180°`)    | `-Y` edge         | `baseLength - x - length` | `baseWidth - y - width`   | `(length, width)`   | `(baseLength, baseWidth)`   |
| `Left` (`270° CW`) | `-X` edge         | `y`                       | `baseLength - x - length` | `(width, length)`   | `(baseWidth, baseLength)`   |

Call `view.rotateClockwise()` or `view.rotateCounterClockwise()` on any `StackViewBase` subclass to update `orientation` directly and chain calls. You can also call `rotateOrientationClockwise()` or `rotateOrientationCounterClockwise()` in `StackHelper`.

Both 3D and 2D views render orientation cues automatically. `StackIsoView` draws a bottom-left camera badge (`StackIsoViewRenderer#renderCameraBadge`). `StackLayerView` draws opposite/near edge labels and oriented `L×W` dimensions in fixed top/bottom margins so overhanging items never cover them (`StackLayerViewRenderer#renderBase`).

## 3. True 30-Degree Isometric Projection (`createIsometricProjection`)

`StackIsoView` projects any oriented 3D point `(x, y, z)` using true 30-degree axonometric projection (`cos(30°) = sqrt(3)/2 ≈ 0.8660254`, `sin(30°) = 0.5`). Because SVG screen coordinates grow downward (`+Y` down), `+X` projects down-right at `+30°`, `+Y` projects down-left at `+150°`, and `+Z` projects straight up (`-z`):

```text
rawX(x, y, z) = (x - y) * sqrt(3) / 2
rawY(x, y, z) = (x + y) * 0.5 - z
```

To auto-frame the entire stack inside `viewBoxWidth x viewBoxHeight` without clipping overhangs or the max-height envelope:

1. Project all 8 corners of the carrier envelope (`[0..L'] x [0..W'] x [-baseDepth..maxVisualZ]`) and the 8 corners of every oriented box. Here, `baseDepth = carrier.hasDeck === false ? 0 : baseHeight` and `maxVisualZ = max(totalHeight, showMaxHeight ? effectiveMaxLoadHeight : 0, carrierWallHeight, max(L', W') / 4)`.
2. Compute the bounding box `[minX..maxX]`, `[minY..maxY]` in raw projected space.
3. Fit the projected bounds with a single scale. The isometric view applies `28` SVG units of padding to each edge. The standalone projection function defaults to `30`.

All three views measure margins in SVG coordinates. An axis uses its full extent if the requested margins are negative or would leave no room to draw. For direct layout calls, a zero, negative or non-finite viewport dimension leaves that axis unconstrained. The content fills that axis at the scale set by the other dimension. With both dimensions missing, the transform uses one SVG unit per projected unit. The layer and isometric views center the result. The elevation aligns the bottom of the deck with the lower plot edge.

The isometric and elevation views reserve vertical space above a shallow or empty carrier. This minimum height is a quarter of the longer base dimension in the isometric view and a quarter of the visible face length in the elevation. It scales with the physical dimensions, so converting between millimetres and metres preserves the framing.

For a centered isometric view with valid padding, the transform is

```text
scale   = min((viewBoxWidth  - 2 * padding) / (maxX - minX),
              (viewBoxHeight - 2 * padding) / (maxY - minY))
offsetX = (viewBoxWidth  - (maxX - minX) * scale) / 2 - minX * scale
offsetY = (viewBoxHeight - (maxY - minY) * scale) / 2 - minY * scale
svgX    = rawX * scale + offsetX
svgY    = rawY * scale + offsetY
```

## 4. Worked Numerical Example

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

## 5. Topological Painter's Order & Occlusion-Aware Labels

SVG has no depth buffer, so `sortBoxesForIso()` runs Kahn's topological sort using exact 3D occlusion rules (`eps = 1e-3`):

1. Check whether two boxes can overlap along the `(1, 1, 1)` isometric viewing ray (`tMin < tMax - eps`). Non-overlapping boxes produce no precedence edge.
2. When they overlap in screen space, box `A` paints before box `B` if separated along `Z` (`A.z + A.height <= B.z + eps`), then `X` (`A.rx + A.rLength <= B.rx + eps`), then `Y` (`A.ry + A.rWidth <= B.ry + eps`).
3. Sort ready boxes by box-center `depthScore = (rx + rLength / 2) + (ry + rWidth / 2) + (z + height / 2)`.
4. If an occlusion cycle (a Penrose pinwheel) stalls Kahn's sort, append remaining boxes in `depthScore` order. Every box still paints, at the cost of one wrong overlap in the cycle. Intersecting 3D boxes receive no precedence edge (`compareIsoPair` returns `0`) and fall back to `depthScore`.

> [!TIP] Interactive visual walkthrough
> Explore **Penrose occlusion cycles**, why **centroid depth** alone fails on unequal box sizes, and how Kahn's sort + fallback behaves in the [interactive Isometric Painter's Algorithm explainer](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/interactive/iso-painter-explainer.html).

In `showLabels="Auto"` mode:

- `buildStackSnapshot()` sets `isTopCovered = true` when non-`Sheet` boxes with `other.z >= box.z + box.height - 1e-3` cover at least 50% of a box's top-face union area.
- All three renderers hide labels below minimum pixel-size thresholds. `StackIsoView` and `StackElevationView` also hide labels occluded in 2D screen space, ignoring translucent shapes with `StackShapeRenderer.occludesLabels === false` (such as `Sheet`).
- When `activeLayer > 0`, `StackIsoView` keeps focused-layer labels visible even when dimmed upper layers sit above them.
