> [Docs](../README.md) › [Recipes](README.md) › `gridvis/basiccellgrid`

# gridvis/basiccellgrid

`BasicCellGrid` is the simpler sibling of `CellGrid`: no rotation, no `NearestFit` placement, no multi-item swap, no rotation-aware content. Drag-and-drop is available but single-item only. Reach for BasicCellGrid when you want CSS Grid + optional DnD without the feature surface (and cost) of CellGrid. For the warehouse names it goes by see [API reference § Vocabulary](../controls/README.md#vocabulary).

**Demo view:** [`view/GridvisBasicCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml) · [`controller/GridvisBasicCellGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisBasicCellGrid.controller.ts)

**Lib reference:** [gridvis/basiccellgrid](../controls/basiccellgrid.md)

## Recipe: state-styled cells, property-driven

Bind `state` to a model path and let the library's four default states (`success`, `error`, `warning`, `information`) handle the visuals; add CSS only for custom domain states.

<<< ../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml#doc:basiccellgrid-bound

See: [`GridvisBasicCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml).

## Recipe: outer shell header via properties or aggregation

`BasicCellGrid` exposes the same outer-shell contract as `CellGrid`: property-driven (`title` / `subtitle` / `headerTextAlign`) or aggregation-driven via `header`. See [`gridvis/cellgrid` § Recipe: outer shell header](gridvis-cellgrid.md#recipe-outer-shell-header-via-properties-or-aggregation) for the shape; the only difference is the CSS prefix (`ui5MiscUtilBasicCellGrid__shell--...`).

## Recipe: arbitrary SAPUI5 content inside `BasicCellGridItem`

`BasicCellGridItem` has a default `content` aggregation. When non-empty, it replaces the built-in `title`/`subtitle` rendering. Useful for dashboard-style cells, progress indicators, or inline actions without needing CellGrid's rotation machinery.

<<< ../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml#doc:basiccellgrid-content

See: [`GridvisBasicCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml).

## When to prefer BasicCellGrid over CellGrid

- No rotation needed; items render in a fixed orientation.
- Single-item swaps only (or no swaps at all).
- No `NearestFit` placement needed; positions are always explicit.
- You want a simpler event contract: BasicCellGrid has no `rotateRequested`, no `displacedPlacements` on `dropRequested` / `drop`, no swap destination indicator.

If any of the above are needed, reach for `CellGrid`. If you also need compartmentalized-container semantics (no rearrangement, visible dividers), reach for `CompartmentGrid`.

## Known gotchas

- `BasicCellGrid` auto-commits position changes on drop while `dragDropAutoUpdate` is `true` (the default). Observe via the `drop` event or two-way binding propagation.
- `dropFilter` signature differs from `CellGrid`: `(draggedItem, col, row, occupyingItems) => boolean`. BasicCellGrid has no cascade, so no `displacedPlacements` parameter.
- CSS variable namespace is `--ui5MiscUtilBasicCellGrid-*` / `--ui5MiscUtilBasicCellGridCell-*`, distinct from CellGrid's `--ui5MiscUtilCellGrid-*`.
