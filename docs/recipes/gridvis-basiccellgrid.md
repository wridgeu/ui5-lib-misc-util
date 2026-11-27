> [Docs](../README.md) › [Recipes](README.md) › `gridvis/basiccellgrid`

# gridvis/basiccellgrid

`BasicCellGrid` is the simpler sibling of `CellGrid`: no rotation, no `NearestFit` placement, no multi-item swap, no rotation-aware content. Drag-and-drop is available but single-item only. Reach for BasicCellGrid when you want CSS Grid + optional DnD without the feature surface (and cost) of CellGrid. For the warehouse names it goes by see [API reference § Vocabulary](../controls/README.md#vocabulary).

**Demo view:** [`view/GridvisBasicCellGrid.view.xml`](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml) · [`controller/GridvisBasicCellGrid.controller.ts`](../../packages/demo-app/webapp/controller/GridvisBasicCellGrid.controller.ts)

**Lib reference:** [gridvis/basiccellgrid](../controls/basiccellgrid.md)

## Recipe: state-styled cells, property-driven

Bind `state` to a model path and let the library's four default states (`success`, `error`, `warning`, `information`) handle the visuals; add CSS only for custom domain states.

```xml
<basiccellgrid:BasicCellGrid id="demoBasicCellGrid"
    columns="{playground>/columns}" rows="{playground>/rows}"
    cellWidth="{playground>/cellWidth}" cellHeight="{playground>/cellHeight}"
    width="{playground>/width}" height="{playground>/height}"
    gap="{playground>/gap}"
    cornerShape="{playground>/cornerShape}"
    accent="{playground>/accent}"
    title="{playground>/title}"
    subtitle="{playground>/subtitle}"
    dragDropEnabled="{playground>/dragDropEnabled}" dropSwapEnabled="{playground>/dropSwapEnabled}"
    press=".onCellPress"
    dropRequested=".onDropRequested"
    drop=".onCellDrop"
    items="{basiccellgrid>/items}">
    <basiccellgrid:BasicCellGridItem
        key="{basiccellgrid>key}"
        column="{basiccellgrid>column}" row="{basiccellgrid>row}"
        columnSpan="{basiccellgrid>columnSpan}" rowSpan="{basiccellgrid>rowSpan}"
        title="{basiccellgrid>title}" subtitle="{basiccellgrid>subtitle}"
        state="{basiccellgrid>state}"
        movable="{basiccellgrid>movable}"
        displaceable="{basiccellgrid>displaceable}" />
</basiccellgrid:BasicCellGrid>
```

See: [`GridvisBasicCellGrid.view.xml` lines 241-271](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml#L241-L271). The snippet leaves out `key`, `ariaLabelledBy`, `visible`, `showDebugGrid`, the `dragStart` / `dragEnd` handlers and the item `visible` binding.

## Recipe: outer shell header via properties or aggregation

`BasicCellGrid` exposes the same outer-shell contract as `CellGrid`: property-driven (`title` / `subtitle` / `headerTextAlign`) or aggregation-driven via `header`. See [`gridvis/cellgrid` § Recipe: outer shell header](gridvis-cellgrid.md#recipe-outer-shell-header-via-properties-or-aggregation) for the shape; the only difference is the CSS prefix (`ui5MiscUtilBasicCellGrid__shell--...`).

## Recipe: arbitrary SAPUI5 content inside `BasicCellGridItem`

`BasicCellGridItem` has a default `content` aggregation. When non-empty, it replaces the built-in `title`/`subtitle` rendering. Useful for dashboard-style cells, progress indicators, or inline actions without needing CellGrid's rotation machinery.

```xml
<basiccellgrid:BasicCellGridItem key="dash-1" column="1" row="1" columnSpan="2" rowSpan="1" state="success">
    <VBox>
        <Title text="Dashboard" level="H6" />
        <ProgressIndicator percentValue="72" displayValue="72%" state="Success" />
    </VBox>
</basiccellgrid:BasicCellGridItem>
<basiccellgrid:BasicCellGridItem key="action-1" column="3" row="1" columnSpan="1" rowSpan="1">
    <VBox>
        <Title text="Zone A" level="H6" />
        <Button text="Inspect" press=".onItemAction('action-1')" type="Transparent" />
    </VBox>
</basiccellgrid:BasicCellGridItem>
```

See: [`GridvisBasicCellGrid.view.xml` lines 302-313](../../packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml#L302-L313).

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
