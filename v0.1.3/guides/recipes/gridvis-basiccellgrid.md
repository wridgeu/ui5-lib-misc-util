# spatial/basiccellgrid

`BasicCellGrid` is the simpler sibling of `CellGrid`. It omits rotation, `NearestFit` placement, multi-item swaps, and rotation-aware content. Drag-and-drop is available for single items only. Choose `BasicCellGrid` when you want CSS Grid with optional DnD and a smaller feature surface than `CellGrid`. For warehouse terminology, see [API reference § Vocabulary](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/index.md#vocabulary).

**Demo view:** [`view/GridvisBasicCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml) · [`controller/GridvisBasicCellGrid.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/GridvisBasicCellGrid.controller.ts)

**Lib reference:** [spatial/basiccellgrid](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/basiccellgrid.md)

## Recipe: state-styled cells, property-driven

Bind `state` to a model path so the four built-in states (`success`, `error`, `warning`, `information`) style each cell. Add CSS only for custom domain states.

```xml
<basiccellgrid:BasicCellGrid id="demoBasicCellGrid" key="basic-demo"
	ariaLabelledBy="demoBasicCellGridLabel"
	visible="{= ${playground>/activePreset} !== 'content'}"
	columns="{playground>/columns}" rows="{playground>/rows}"
	cellWidth="{playground>/cellWidth}" cellHeight="{playground>/cellHeight}"
	width="{playground>/width}" height="{playground>/height}"
	gap="{playground>/gap}"
	cornerShape="{playground>/cornerShape}"
	accent="{playground>/accent}"
	title="{playground>/title}"
	subtitle="{playground>/subtitle}"
	headerTextAlign="{playground>/headerTextAlign}"
	dragDropEnabled="{playground>/dragDropEnabled}" dropSwapEnabled="{playground>/dropSwapEnabled}"
	autoUpdate="{playground>/autoUpdate}"
	showDebugGrid="{playground>/showDebugGrid}"
	press=".onCellPress"
	dragStart=".onDragStart"
	dragEnd=".onDragEnd"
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
		displaceable="{basiccellgrid>displaceable}"
		visible="{basiccellgrid>visible}" />
</basiccellgrid:BasicCellGrid>
```

See: [`GridvisBasicCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml).

## Recipe: outer shell header via properties or aggregation

`BasicCellGrid` uses the same outer-shell contract as `CellGrid`: properties (`title`, `subtitle`, `headerTextAlign`) or the `header` aggregation. See [`spatial/cellgrid` § Recipe: outer shell header](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#recipe-outer-shell-header-via-properties-or-aggregation) for the structure. The only difference is the CSS prefix (`ui5MiscUtilBasicCellGrid__shell--...`).

## Recipe: arbitrary SAPUI5 content inside `BasicCellGridItem`

`BasicCellGridItem` has a default `content` aggregation. When non-empty, it replaces the built-in `title` and `subtitle` rendering. Use it for dashboard cells, progress indicators, or inline actions without `CellGrid`'s rotation machinery.

```xml
<basiccellgrid:BasicCellGridItem key="dash-1" column="1" row="1" columnSpan="2" rowSpan="1" state="success">
	<VBox>
		<Title text="{i18n>basicCellGrid.dashboard}" level="H5" titleStyle="H6" />
		<ProgressIndicator percentValue="72" displayValue="72%" state="Success" />
	</VBox>
</basiccellgrid:BasicCellGridItem>
<basiccellgrid:BasicCellGridItem key="action-1" column="3" row="1" columnSpan="1" rowSpan="1">
	<VBox>
		<Title text="{i18n>basicCellGrid.zoneA}" level="H5" titleStyle="H6" />
		<Button text="{i18n>basicCellGrid.inspect}" press=".onItemAction('action-1')" type="Transparent" />
	</VBox>
</basiccellgrid:BasicCellGridItem>
```

See: [`GridvisBasicCellGrid.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/GridvisBasicCellGrid.view.xml).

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
