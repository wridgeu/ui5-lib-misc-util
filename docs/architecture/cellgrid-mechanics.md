> [Docs](../README.md) › Architecture › `CellGrid` Mechanics & Helpers

# `CellGrid` Mechanics & Helper Modules

Internal geometry, placement, displacement, nesting, and helper modules behind [`CellGrid`](../controls/cellgrid.md), [`BasicCellGrid`](../controls/basiccellgrid.md), and [`CompartmentGrid`](../controls/compartmentgrid.md).

---

## 1. Pure Geometry Helpers

Each CSS-Grid control keeps its coordinate math and collision detection in a pure, DOM-free helper module so it can be unit-tested independently (`CompartmentGridHelper` exports are `@internal`):

### `CellGridHelper` ([`packages/lib/src/gridvis/cellgrid/CellGridHelper.ts`](../../packages/lib/src/gridvis/cellgrid/CellGridHelper.ts))

| Export                                                                                                       | Purpose                                                                                                                                                                                                                                                                          |
| :----------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `calculatePosition(rotation, columnTracks, rowTracks, columnGap, rowGap, x, y, rows, columns)`               | Maps pointer pixel coordinates `(x, y)` against computed CSS Grid track sizes (`getComputedStyle().gridTemplateColumns`/`gridTemplateRows`) and returns the 1-based logical `{ column, row }`. Avoids `containerWidth / columns` drift when tracks are `"auto"` or mixed widths. |
| `mapPhysicalToLogical(physicalCol, physicalRow, maxColumns, maxRows, rotation, columnSpan = 1, rowSpan = 1)` | Converts a 1-based physical rendered cell back into logical coordinates under `0° / 90° / 180° / 270°` rotation.                                                                                                                                                                 |
| `rotateCoordinates(column, row, columnSpan, rowSpan, maxColumns, maxRows, rotation)`                         | Maps a logical item rect into physical CSS Grid `grid-column` / `grid-row` start + span values.                                                                                                                                                                                  |
| `resizeGrowthSigns(rotation, rtl)`                                                                           | Computes the `{ x, y }` drag-direction signs for grip resizing, accounting for both grid rotation and RTL layout.                                                                                                                                                                |
| `checkCollision(column, row, columnSpan, rowSpan, maxColumns, maxRows, existingItems, excludeId?)`           | Checks bounds and overlap within a coordinate frame, returning `{ fits: boolean; occupyingItems: CellGridItem[] }`.                                                                                                                                                              |
| `findNearestFreePosition(options)` / `findNearestFreePositions(options, limit)`                              | Searches outward from a desired cell for the closest non-colliding placement(s) (`PlacementMode: "NearestFit"` and consumer suggestion helpers).                                                                                                                                 |
| `findItemAtPhysicalCell(physicalCol, physicalRow, items, maxColumns, maxRows, rotation)`                     | Hit-tests which item occupies a physical cell.                                                                                                                                                                                                                                   |
| `calculateDragOffset(draggedColumn, draggedRow, grabColumn, grabRow)`                                        | Computes grab-cell offset so dragging a multi-cell item anchors relative to the grabbed cell rather than its top-left corner.                                                                                                                                                    |
| `findMultiItemDisplacement(options)`                                                                         | Plans `PlacementGeometry[]` (`Omit<DisplacementPlacement, "itemKey" \| "parent" \| "parentKey">`) for `SwapMode: "Multi"`, relocating one or more displaced items when a drop overlaps multiple targets.                                                                         |

### `BasicCellGridHelper` ([`packages/lib/src/gridvis/basiccellgrid/BasicCellGridHelper.ts`](../../packages/lib/src/gridvis/basiccellgrid/BasicCellGridHelper.ts))

Exposes the rotation-free subset: `calculatePosition`, `checkCollision`, `calculateDragOffset`, and `findItemAtPhysicalCell`.

### `CompartmentGridHelper` ([`packages/lib/src/gridvis/compartmentgrid/CompartmentGridHelper.ts`](../../packages/lib/src/gridvis/compartmentgrid/CompartmentGridHelper.ts))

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
2. **Pointer path (click, DnD, resize):** `CellGrid` reads the rendered track arrays from `getComputedStyle(gridDomRef)` and passes `x` measured from the container's **inline-start** edge (the right edge under RTL) into `calculatePosition(...)`. That walks half-open `[start, end)` track intervals plus gaps and maps physical `(col, row)` back to logical `(column, row)`.
3. **Resize path:** `resizeGrowthSigns(rotation, rtl)` translates pointer deltas into logical `columnSpan` / `rowSpan` changes so dragging a resize grip grows naturally in visual space even when rotated or in RTL.

---

## 3. Placement, Swap & Displacement Mechanics

When a drag-and-drop gesture targets a cell in `CellGrid`:

1. **Action classification (`DropAction`):**
   - `"Move"`: target footprint is empty (or resolved via `NearestFit`).
   - `"Swap"`: target overlaps one (`SwapMode: "Single"`) or more (`SwapMode: "Multi"`) `displaceable` items whose vacated space can accommodate the displaced items.
   - `"Nest"` / `"Unnest"`: dropping onto a container item or out of a nested frame into an ancestor/root frame.
   - `"Blocked"`: out of bounds, target is occupied while `swapMode: "None"` (default), collides with a non-`displaceable` item, no valid displacement exists, or vetoed by `dropFilter`.
2. **Displacement payload (`DisplacementPlacement`):**
   - `CellGridHelper.findMultiItemDisplacement` computes frame-relative `PlacementGeometry` (`{ item, column, row }`).
   - `CellGrid` stamps `itemKey: string`, `parent: CellGridItem | null` (`null` for the root grid, or the hosting container item for a nested frame), and `parentKey: string` onto each entry to produce [`DisplacementPlacement`](../../packages/lib/src/gridvis/cellgrid/DisplacementPlacement.ts) entries emitted on `dropRequested` and `drop`.
   - `CellGridDragResult` / `BasicCellGridDragResult` are type-only metadata modules describing the structured drop preview/result contracts.

---

## 4. Recursive Nesting Frame Model

`CellGrid` models HU-in-HU nesting through a flat `items` aggregation linked by `parentKey` rather than nested control aggregations (which OData list bindings cannot easily bind recursively):

- Root items have `parentKey=""` (frame `parent = null`).
- Child items set `parentKey` to their parent item's `key`, and express `column` / `row` / `columnSpan` / `rowSpan` in the **parent item's** coordinate frame (`innerColumns` × `innerRows`).
- Collision checks, `NearestFit`, and `DisplacementPlacement` all evaluate **within the target frame**, while cross-frame drops (`Nest` / `Unnest` / cross-frame exchange) carry the destination `parent` on both the dragged item and any displaced item.

For consumer-facing rules and binding examples, see [`CellGrid` API](../controls/cellgrid.md#nesting-hu-in-hu) and [Recipes: `gridvis/cellgrid`](../recipes/gridvis-cellgrid.md#cellgrid--nesting).

---

## 5. Internal Collaborators & UI5 Event Delegates

`CellGrid` decomposes its DOM-lifecycle and spatial concerns into internal (`@internal`) collaborators rather than keeping all gesture state in the main control class:

| Module                                                                                            | Role                                                                                                                                                                                                                                                                                                                            |
| :------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`FlipAnimator`](../../packages/lib/src/gridvis/cellgrid/FlipAnimator.ts)                         | `sap/ui/base/Object` event delegate registered via `addEventDelegate`. Runs batched 3-pass FLIP swap animations (`cancel → read → animate`) in `onAfterRendering()` and cancels in-flight animations in `destroy()`.                                                                                                            |
| [`CellGridDropIndicator`](../../packages/lib/src/gridvis/cellgrid/CellGridDropIndicator.ts)       | `sap/ui/base/Object` event delegate registered via `addEventDelegate`. Owns the primary drop indicator and swap-destination overlays, syncs overlay grid tracks once per gesture session with a `ResizeObserver` invalidator, and clears stale maps in `onBeforeRendering()`.                                                   |
| [`CellGridResizeController`](../../packages/lib/src/gridvis/cellgrid/CellGridResizeController.ts) | `sap/ui/base/Object` event delegate registered via `addEventDelegate`. Manages pointer and keyboard resize gestures, attaches a single capture-phase delegated `pointerdown` listener on the grid root in `onAfterRendering()`, deduplicates `pointermove` previews, and prunes/cancels stale resizes in `onBeforeRendering()`. |
| [`NestIndex`](../../packages/lib/src/gridvis/cellgrid/NestIndex.ts)                               | Pure `parentKey` indexing (`buildNestIndex`, `rejectsNest`) with cycle and duplicate-key validation.                                                                                                                                                                                                                            |
| [`GridDomUtils`](../../packages/lib/src/gridvis/GridDomUtils.ts)                                  | Shared internal DOM/event utilities across `gridvis`: CSS Grid track/inset/RTL geometry (`readGridGeometry`, `toGridX`), zero-re-render `selectedKey` DOM sync (`syncSelectedKeyDom`), and UI5 `MarkedEvent` typing.                                                                                                            |
