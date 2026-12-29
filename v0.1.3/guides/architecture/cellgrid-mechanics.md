# `CellGrid` Mechanics & Helper Modules

Internal geometry, placement, displacement, nesting, and helper modules behind [`CellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md), [`BasicCellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/basiccellgrid.md), and [`CompartmentGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md).

---

## 1. Pure Geometry Helpers

Each CSS-Grid control keeps its coordinate math and collision detection in a pure, DOM-free `@internal` helper module (excluded from the public API surface) so it can be unit-tested independently:

### `CellGridHelper` ([`packages/lib/src/spatial/cellgrid/CellGridHelper.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/CellGridHelper.ts))

| Export                                                                                                       | Purpose                                                                                                                                                                                                                                                                       |
| :----------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calculatePosition(rotation, columnTracks, rowTracks, columnGap, rowGap, x, y, rows, columns)`               | Maps pointer pixel coordinates `(x, y)` against computed CSS Grid track sizes (`getComputedStyle().gridTemplateColumns`/`gridTemplateRows`). Returns the 1-based logical `{ column, row }`. Avoids `containerWidth / columns` drift when tracks use `"auto"` or mixed widths. |
| `mapPhysicalToLogical(physicalCol, physicalRow, maxColumns, maxRows, rotation, columnSpan = 1, rowSpan = 1)` | Converts a 1-based physical rendered cell back into logical coordinates under `0° / 90° / 180° / 270°` rotation.                                                                                                                                                              |
| `rotateCoordinates(column, row, columnSpan, rowSpan, maxColumns, maxRows, rotation)`                         | Maps a logical item rect into physical CSS Grid `grid-column` / `grid-row` start + span values.                                                                                                                                                                               |
| `resizeGrowthSigns(rotation, rtl)`                                                                           | Computes the `{ x, y }` drag-direction signs for grip resizing, accounting for both grid rotation and RTL layout.                                                                                                                                                             |
| `checkCollision(column, row, columnSpan, rowSpan, maxColumns, maxRows, existingItems, excludeId?)`           | Checks bounds and overlap within a coordinate frame, returning `{ fits: boolean; occupyingItems: CellGridItem[] }`.                                                                                                                                                           |
| `findNearestFreePosition(options)` / `findNearestFreePositions(options, limit)`                              | Ranks free positions by drag direction, distance and row-major order (`PlacementMode: "NearestFit"` and consumer suggestion helpers).                                                                                                                                         |
| `findItemAtPhysicalCell(physicalCol, physicalRow, items, maxColumns, maxRows, rotation)`                     | Hit-tests which item occupies a physical cell.                                                                                                                                                                                                                                |
| `calculateDragOffset(draggedColumn, draggedRow, grabColumn, grabRow)`                                        | Computes the grab-cell offset so dragging a multi-cell item anchors to the grabbed cell instead of the top-left corner. Both `CellGrid` and `BasicCellGrid` clamp the target anchor to track `1` when an off-anchor drop occurs near the top or start edge.                   |
| `findMultiItemDisplacement(options)`                                                                         | Plans `PlacementGeometry[]` (`Omit<DisplacementPlacement, "itemKey" \| "parent" \| "parentKey">`) for `SwapMode: "Multi"`. Relocates one or more displaced items when a drop overlaps multiple targets.                                                                       |

Nearest-fit search treats each possible top-left cell as an anchor. An occupied rectangle blocks every anchor whose footprint would overlap it. The search sweeps the rows where these blocked intervals start or end, then ranks the closest anchor in each free rectangle. For another suggestion it splits the winning rectangle around the returned cell. Memory scales with the blockers and requested results, even when the grid has many empty rows.

### `BasicCellGridHelper` ([`packages/lib/src/spatial/basiccellgrid/BasicCellGridHelper.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/basiccellgrid/BasicCellGridHelper.ts))

Exposes the rotation-free subset: `calculatePosition`, `checkCollision`, `calculateDragOffset`, and `findItemAtPhysicalCell`.

### `CompartmentGridHelper` ([`packages/lib/src/spatial/compartmentgrid/CompartmentGridHelper.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/compartmentgrid/CompartmentGridHelper.ts))

Internal (`@internal`) helpers for logical-position (`LogPos`) decoding and corner-flipping in divided containers:

| Export                                                                         | Purpose                                                                                                                                 |
| :----------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| `parseLogPos(logPos)`                                                          | Parses a 2-digit EWM-style `LogPos` integer (`11..99`, tens = row, ones = col) into 1-based `{ row, col }` (`LogPosCoords`), or `null`. |
| `applyStartCorner(row, col, columns, rows, startCorner)`                       | Mirrors coordinates for `TopLeft`, `TopRight`, `BottomLeft`, or `BottomRight` origin.                                                   |
| `clampSpan(col, row, columnSpan, rowSpan, columns, rows)`                      | Clamps compartment spans to grid bounds on both axes.                                                                                   |
| `applySpanAnchorShift(visualCol, visualRow, columnSpan, rowSpan, startCorner)` | Adjusts CSS Grid start line when a spanning compartment is anchored from a right or bottom corner.                                      |
| `checkCollision(col, row, columnSpan, rowSpan, existingRects)`                 | Detects overlapping compartments.                                                                                                       |

---

## 2. Coordinate Rotation & RTL Pointer Mapping

`CellGrid` keeps its data model strictly in **logical** coordinates (`column`, `row`, `columnSpan`, `rowSpan`) regardless of `rotation`:

1. **Render path:** `CellGridRenderer` calls `rotateCoordinates(...)` to emit physical CSS Grid `grid-column` / `grid-row` placements. At `90°` and `270°`, visual column count and row count swap (`rows` ↔ `columns`).
2. **Pointer path (click, DnD, resize):** `CellGrid` reads rendered track arrays from `getComputedStyle(gridDomRef)`. It measures `x` from the container's **inline-start** edge (the right edge under RTL) and passes it to `calculatePosition(...)`. That helper walks half-open `[start, end)` track intervals plus gaps and maps physical `(col, row)` back to logical `(column, row)`.
3. **Resize path:** `resizeGrowthSigns(rotation, rtl)` translates pointer deltas into logical `columnSpan` / `rowSpan` changes. Dragging a resize grip then grows naturally in visual space even under rotation or RTL.

---

## 3. Placement, Swap & Displacement Mechanics

When a drag-and-drop gesture targets a cell in `CellGrid`:

1. **Action classification (`DropAction`):**
    - `"Move"`: The target footprint is empty.
    - `"Swap"`: The target overlaps one (`SwapMode: "Single"`) or more (`SwapMode: "Multi"`) `displaceable` items whose vacated space can hold the displaced items.
    - `"Nest"` / `"Unnest"`: The drop targets a container item or leaves a nested frame for an ancestor or root frame.
    - `"Blocked"`: The drop is out of bounds, collides with a non-`displaceable` item, has no valid displacement, or hits a `dropFilter` veto. This also applies when the target is occupied under the default `swapMode: "None"`.
2. **Displacement payload (`DisplacementPlacement`):**
    - `CellGridHelper.findMultiItemDisplacement` computes frame-relative `PlacementGeometry` (`{ item, column, row }`).
    - `CellGrid` stamps `itemKey: string`, `parent: CellGridItem | null`, and `parentKey: string` onto each entry. Here, `parent` is `null` for the root grid or the hosting container item for a nested frame. The resulting [`DisplacementPlacement`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/DisplacementPlacement.ts) entries emit on `dropRequested` and `drop`.
    - `CellGridDragResult` / `BasicCellGridDragResult` are type-only metadata modules describing the structured drop preview/result contracts.

---

## 4. Recursive Nesting Frame Model

`CellGrid` models HU-in-HU nesting through a flat `items` aggregation linked by `parentKey`. It avoids nested control aggregations because OData list bindings cannot easily bind recursively:

- Root items have `parentKey=""` (frame `parent = null`).
- Child items set `parentKey` to their parent item's `key`. They express `column` / `row` / `columnSpan` / `rowSpan` in the **parent item's** coordinate frame (`innerColumns` × `innerRows`).
- Collision checks, `NearestFit`, and `DisplacementPlacement` all evaluate **within the target frame**. Cross-frame drops (`Nest`, `Unnest`, or cross-frame exchange) carry the destination `parent` on both the dragged item and any displaced item.

For consumer-facing rules and binding examples, see [`CellGrid` API](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#nesting-hu-in-hu) and [Recipes: `spatial/cellgrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#cellgrid--nesting).

---

## 5. Internal Collaborators & UI5 Event Delegates

`CellGrid` decomposes its DOM-lifecycle and spatial concerns into internal (`@internal`) collaborators rather than keeping all gesture state in the main control class:

| Module                                                                                            | Role                                                                                                                                                                                                                                                                                                     |
| :------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`FlipAnimator`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/FlipAnimator.ts)                         | `sap/ui/base/Object` event delegate registered via `addEventDelegate`. Runs batched 3-pass FLIP swap animations (`cancel → read → animate`) in `onAfterRendering()`. Cancels in-flight animations in `destroy()`.                                                                                        |
| [`CellGridDropIndicator`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/CellGridDropIndicator.ts)       | `sap/ui/base/Object` event delegate registered via `addEventDelegate`. Owns the primary drop indicator and swap-destination overlays. Syncs overlay grid tracks once per gesture session using a `ResizeObserver` invalidator, and clears stale maps in `onBeforeRendering()`.                           |
| [`CellGridResizeController`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/CellGridResizeController.ts) | `sap/ui/base/Object` event delegate registered via `addEventDelegate`. Manages pointer and keyboard resize gestures. Attaches one capture-phase `pointerdown` listener on the grid root in `onAfterRendering()`. Deduplicates `pointermove` previews and cancels stale resizes in `onBeforeRendering()`. |
| [`NestIndex`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/NestIndex.ts)                               | Pure `parentKey` indexing (`buildNestIndex`, `rejectsNest`) with cycle and duplicate-key validation.                                                                                                                                                                                                     |
| [`GridDragDrop`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/GridDragDrop.ts)                                  | Manages each grid's internal UI5 drag and drop configurations across rendering, cloning and teardown.                                                                                                                                                                                                    |
| [`GridGeometry`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/GridGeometry.ts)                                  | Resolves tracks, spans, collisions and strict single swaps for both cell grids.                                                                                                                                                                                                                          |
| [`CellGridGesture`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/CellGridGesture.ts)                   | Describes which gesture owns input and the indicator. A grid can be idle, moving by keyboard or tap, or resizing by keyboard or pointer.                                                                                                                                                                 |
| [`GridDomUtils`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/GridDomUtils.ts)                                  | Shared internal DOM and event utilities across `spatial`. Provides CSS Grid track, inset, and RTL geometry (`readGridGeometry`, `toGridX`), zero-re-render `selectedKey` DOM sync (`syncSelectedKeyDom`), and UI5 `MarkedEvent` typing.                                                                  |
