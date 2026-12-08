> [Docs](../README.md) › [Recipes](README.md) › `spatial/basiccellgrid`

# spatial/basiccellgrid

`BasicCellGrid` is the simpler sibling of `CellGrid`. It omits rotation, `NearestFit` placement, multi-item swaps, and rotation-aware content. Drag-and-drop is available for single items only. Choose `BasicCellGrid` when you want CSS Grid with optional DnD and a smaller feature surface than `CellGrid`. For warehouse terminology, see [API reference § Vocabulary](../controls/README.md#vocabulary).

**Demo view:** [`view/GridvisBasicCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml) · [`controller/GridvisBasicCellGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisBasicCellGrid.controller.ts)

**Lib reference:** [spatial/basiccellgrid](../controls/basiccellgrid.md)

## Recipe: state-styled cells, property-driven

Bind `state` to a model path so the four built-in states (`success`, `error`, `warning`, `information`) style each cell. Add CSS only for custom domain states.

<<< ../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml#doc:basiccellgrid-bound

See: [`GridvisBasicCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml).

## Recipe: outer shell header via properties or aggregation

`BasicCellGrid` uses the same outer-shell contract as `CellGrid`: properties (`title`, `subtitle`, `headerTextAlign`) or the `header` aggregation. See [`spatial/cellgrid` § Recipe: outer shell header](gridvis-cellgrid.md#recipe-outer-shell-header-via-properties-or-aggregation) for the structure. The only difference is the CSS prefix (`ui5MiscUtilBasicCellGrid__shell--...`).

## Recipe: arbitrary SAPUI5 content inside `BasicCellGridItem`

`BasicCellGridItem` has a default `content` aggregation. When non-empty, it replaces the built-in `title` and `subtitle` rendering. Use it for dashboard cells, progress indicators, or inline actions without `CellGrid`'s rotation machinery.

<<< ../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml#doc:basiccellgrid-content

See: [`GridvisBasicCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml).

## When to prefer BasicCellGrid over CellGrid

- You do not need rotation. Items render in a fixed orientation.
- You need single-item swaps only (or no swaps at all).
- You do not need `NearestFit` placement. Positions are always explicit.
- You want a simpler event contract. `BasicCellGrid` has no `rotateRequested`, no `displacedPlacements` on `dropRequested` or `drop`, and no swap-destination indicator.

Use `CellGrid` if you need any of these features. Use `CompartmentGrid` if you need compartmentalized containers with visible dividers and no rearrangement.

## Known gotchas

- **`autoUpdate` defaults to `true`.** `BasicCellGrid` auto-commits position changes on drop while `autoUpdate` is `true`. Observe changes through the `drop` event or two-way binding propagation.
- **No `displacedPlacements` parameter in `dropFilter`.** The `dropFilter` signature is `(draggedItem, col, row, occupyingItems) => boolean` because `BasicCellGrid` has no swap cascade.
- **Separate CSS custom-property namespace.** Override `--ui5MiscUtilBasicCellGrid-*` and `--ui5MiscUtilBasicCellGridCell-*`, not `CellGrid`'s `--ui5MiscUtilCellGrid-*`.
