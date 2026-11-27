> [Docs](../README.md) › [Controls](README.md) › `gridvis/basiccellgrid`

# gridvis/basiccellgrid

> API reference below. For consumer recipes (state-styled cells, arbitrary SAPUI5 content via `BasicCellGridItem.content`, when to prefer BasicCellGrid over CellGrid or CompartmentGrid) see [Recipes: gridvis/basiccellgrid](../recipes/gridvis-basiccellgrid.md).

Simplified sibling of `gridvis/cellgrid` for consumers who want CSS-Grid + drag-and-drop without rotation, animation, resize, or NearestFit placement.

It models the same trays, shelves and rack levels as `CellGrid`; see [Vocabulary](./README.md#vocabulary).

> For compartmentalized-container visualization with no item rearrangement, see [`gridvis/compartmentgrid`](./compartmentgrid.md).

## Properties

| Property             | Type                                        | Default     | Description                                                                                                                                                                                                                                                                                                                                                        |
| -------------------- | ------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `key`                | `string`                                    | `""`        | Domain key of the grid in the consumer's model. The library does not interpret it.                                                                                                                                                                                                                                                                                 |
| `width`              | `sap.ui.core.CSSSize`                       | `""`        | Container width. Empty = auto (see sizing contract below).                                                                                                                                                                                                                                                                                                         |
| `height`             | `sap.ui.core.CSSSize`                       | `""`        | Container height.                                                                                                                                                                                                                                                                                                                                                  |
| `columns`            | `int`                                       | `1`         | Number of grid columns.                                                                                                                                                                                                                                                                                                                                            |
| `cornerShape`        | [`CornerShape`](./contracts.md#cornershape) | `"Rounded"` | Corner style. `Rounded` uses `var(--sapElement_BorderCornerRadius)`; `Sharp` zeros it. Cell corners follow the shell.                                                                                                                                                                                                                                              |
| `rows`               | `int`                                       | `1`         | Number of grid rows.                                                                                                                                                                                                                                                                                                                                               |
| `cellWidth`          | `sap.ui.layout.cssgrid.CSSGridTrack`        | `"1fr"`     | Per-column track size. Wrapped in `minmax(0, …)` unless value already contains `minmax` or `fit-content`.                                                                                                                                                                                                                                                          |
| `cellHeight`         | `sap.ui.layout.cssgrid.CSSGridTrack`        | `"5rem"`    | Per-row track size.                                                                                                                                                                                                                                                                                                                                                |
| `gap`                | `sap.ui.core.CSSSize`                       | `"0.25rem"` | Gap between cells.                                                                                                                                                                                                                                                                                                                                                 |
| `accent`             | `Accent`                                    | `"Grey"`    | Shell visual variant: `"Grey"`, `"Blue"`, `"Red"`, `"White"`, `"None"`. See below.                                                                                                                                                                                                                                                                                 |
| `title`              | `string`                                    | `""`        | Primary label rendered in the header block above the shell. Typically the handling-unit identifier in EWM scenarios. Empty value suppresses the header element entirely.                                                                                                                                                                                           |
| `subtitle`           | `string`                                    | `""`        | Optional secondary label rendered below the title.                                                                                                                                                                                                                                                                                                                 |
| `headerTextAlign`    | `sap.ui.core.TextAlign`                     | `"Begin"`   | Alignment of property-driven header text. Ignored when the `header` aggregation is filled.                                                                                                                                                                                                                                                                         |
| `dragDropEnabled`    | `boolean`                                   | `false`     | Enables drag-and-drop.                                                                                                                                                                                                                                                                                                                                             |
| `dropSwapEnabled`    | `boolean`                                   | `false`     | Enables swap on drop (requires `dragDropEnabled`).                                                                                                                                                                                                                                                                                                                 |
| `dragDropAutoUpdate` | `boolean`                                   | `true`      | Whether a committed drop writes the new `column` / `row` onto the dragged item and any displaced occupant. Set `false` when the bound entity is not updatable and commit from the `drop` event instead.                                                                                                                                                            |
| `dropFilter`         | `function \| null`                          | `null`      | `(draggedItem, column, row, occupyingItems) => boolean`; return `false` to veto a drop target. `occupyingItems` lists items already inside the drop footprint (empty for a plain move, populated on swap). See [Restricting drops](./contracts.md#restricting-drops-dropfilter-vs-the-pinned-placeholder-pattern) for when a pinned placeholder is the better fit. |
| `showDebugGrid`      | `boolean`                                   | `false`     | Renders a debug-grid overlay that visualizes every cell position.                                                                                                                                                                                                                                                                                                  |

## Aggregations

- `items: BasicCellGridItem[]` (default aggregation)
- `header: sap.ui.core.Control[]` -- custom header content. When non-empty, overrides the property-driven header (`title` / `subtitle` / `headerTextAlign`).

## Associations

- `ariaLabelledBy: sap.ui.core.Control[]`

## Outer shell header

`BasicCellGrid` renders as three nested layers; the responsibilities and accessibility contract are identical to `CellGrid` (see the [outer shell header section](cellgrid.md#outer-shell-header) under `gridvis/cellgrid`); only the CSS-class prefix differs:

```text
.ui5MiscUtilBasicCellGrid              outer layout wrapper (flex column)
  .ui5MiscUtilBasicCellGrid__header    (optional) title + subtitle above the shell
  .ui5MiscUtilBasicCellGrid__shell     bordered chrome, accent variant (role=region when labelled)
    .ui5MiscUtilBasicCellGrid__grid    CSS Grid with cells, role=list
```

Header paths: property-driven via `title` / `subtitle` / `headerTextAlign`, or aggregation-driven via `header`. Accent variants live on the shell (`.ui5MiscUtilBasicCellGrid__shell--accent-{variant}`, variant lowercased, e.g. `--accent-blue`). For HU-level status indicators, drop an `sap.m.ObjectStatus` into the `header` aggregation rather than reaching for a dedicated property. The same aggregation-child accessibility contract applies: at least one child must contribute to the accessible name or the `role=region` landmark ends up unnamed.

## Events

| Event           | Cancelable | Payload                                                                                                             |
| --------------- | ---------- | ------------------------------------------------------------------------------------------------------------------- |
| `press`         | no         | `column`, `row`, `item`, `browserEvent`                                                                             |
| `dragStart`     | yes        | `draggedItem`, `sourceColumn`, `sourceRow`, `browserEvent`                                                          |
| `dragEnd`       | no         | `draggedItem`, `browserEvent`                                                                                       |
| `dropRequested` | yes        | `draggedItem`, `targetColumn`, `targetRow`, `occupyingItems`, `action`, `browserEvent`                              |
| `drop`          | no         | `draggedItem`, `sourceColumn`, `sourceRow`, `targetColumn`, `targetRow`, `occupyingItems`, `result`, `browserEvent` |

`dragStart` and `dropRequested` are cancelable: call `preventDefault()` to block the drag from starting or to veto a specific drop target, respectively. `action` on `dropRequested` is a [`DropAction`](./contracts.md#dropaction). `result` on `drop` is a `{ success: boolean; reason: string }` object (`BasicCellGridDragResult`). `DragInfo` and `DropInfo` use the control id as `groupName`, so items cannot be dropped onto another `BasicCellGrid`; a consumer `DropInfo` without a `groupName` still accepts them.

Keyboard drag: Space picks the focused item up, arrow keys move the indicator, Space drops, and Escape cancels and refocuses the item without closing an enclosing `sap.m.Dialog`. Moving focus out of the grid cancels the drag and leaves focus where it went. A blocked mouse drop fires `dropRequested` with `action: "Blocked"`; a blocked keyboard drop only announces the blocked target and keeps the drag active.

**`press` payload contract.** When the click lands on an item, including on a control nested in its `content`, `column` and `row` report the item's logical anchor (`item.getColumn()` / `item.getRow()`) regardless of where inside a spanning footprint the click occurred. This matches `sap.m.List#itemPress` semantics: consumers think in terms of which item was activated, not which sub-cell of it was struck. For empty-cell hits, `item` is `undefined` and `column` / `row` are the pixel-mapped logical coordinates of the clicked cell. A tap that fires `press` is marked (`setMarked`), so an enclosing interactive container (e.g. a `ListItem` or an outer `BasicCellGrid`) does not fire its own press. `CellGrid` exposes the same contract.

## `BasicCellGridItem` properties

| Property       | Type      | Default | Description                                                                                                                                                       |
| -------------- | --------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`          | `string`  | `""`    | Unique item key.                                                                                                                                                  |
| `column`       | `int`     | `1`     | Grid column (1-based).                                                                                                                                            |
| `row`          | `int`     | `1`     | Grid row (1-based).                                                                                                                                               |
| `columnSpan`   | `int`     | `1`     | Number of columns the item spans.                                                                                                                                 |
| `rowSpan`      | `int`     | `1`     | Number of rows the item spans.                                                                                                                                    |
| `title`        | `string`  | `""`    | Primary label rendered in the cell.                                                                                                                               |
| `subtitle`     | `string`  | `""`    | Secondary label rendered below the title.                                                                                                                         |
| `state`        | `string`  | `""`    | State string written as CSS class suffix (see State styling below).                                                                                               |
| `movable`      | `boolean` | `true`  | Drag side: when `false`, the item cannot be picked up. See [The `movable` and `displaceable` properties](./contracts.md#the-movable-and-displaceable-properties). |
| `displaceable` | `boolean` | `true`  | Drop side: when `false`, no other item's drop can move it. See the same section.                                                                                  |
| `visible`      | `boolean` | `true`  | Whether the item takes part in the grid at all. See [Items with no position](cellgrid.md#items-with-no-position).                                                 |

`BasicCellGridItem` also exposes a default aggregation `content: sap.ui.core.Control[]`; when provided, the rendered children replace the built-in `title` / `subtitle` template.

`BasicCellGridItem` has no `rotation` property. Use `CellGrid` / `CellGridItem` if rotation is required.

> **Note:** `BasicCellGrid` auto-commits position changes on drop while `dragDropAutoUpdate` is `true` (the default). Consumers observe the committed position via the `drop` event or two-way binding propagation.

## State styling

`BasicCellGridItem.state` writes `ui5MiscUtilBasicCellGridCell--{state}` on the cell. Defaults ship for the four lowercase ValueState names; any other string is consumer-defined and requires consumer CSS. See the [State styling contract](./contracts.md#state-styling-contract) for the full contract.

CSS custom property namespaces: `--ui5MiscUtilBasicCellGrid-*` (container) and `--ui5MiscUtilBasicCellGridCell-*` (cells). These are separate from `CellGrid`'s `--ui5MiscUtilCellGrid-*` namespace.

## Accent (container visual style)

The `accent` property switches the container between five visual styles, identical in semantics to `CellGrid` for visual consistency:

| Value     | Appearance                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| `"Grey"`  | Grey gradient with a subtle diagonal-weave texture. **Default.**              |
| `"Blue"`  | Blue gradient with a subtle diagonal-weave texture.                           |
| `"Red"`   | Red gradient with a subtle diagonal-weave texture.                            |
| `"White"` | Theme-responsive neutral surface (`var(--sapGroup_ContentBackground)`).       |
| `"None"`  | Truly invisible: no background, no border. Consumers add their own if needed. |

Same brand-coded vs. theme-responsive distinction as `CellGrid`: the three coloured variants are fixed industrial hues; `White` tracks the active UI5 theme.

Three customization paths:

1. **Pick a variant** via `accent="Grey" | "Blue" | "Red" | "White" | "None"` (default: `"Grey"`).
2. **Override the variant defaults** via the `--ui5MiscUtilBasicCellGrid-background` and `--ui5MiscUtilBasicCellGrid-borderColor` CSS custom properties. These always win over any built-in variant.
3. **Full custom skin**: set `accent="None"` and write CSS targeting `.ui5MiscUtilBasicCellGrid__shell`, where border, background, padding, and border-radius live.

## Corner shape

The `cornerShape` property controls the border-radius of the BasicCellGrid shell
and all of its cells.

| Value       | Default | Description                                                       |
| ----------- | ------- | ----------------------------------------------------------------- |
| `"Rounded"` | yes     | Uses `var(--sapElement_BorderCornerRadius)`. Tracks active theme. |
| `"Sharp"`   | no      | Forces zero border-radius on the shell and every cell.            |

See [Shared types: CornerShape](./contracts.md#cornershape) for the full enum reference and
XML usage forms.

## Theming overrides

The shell and cells use SAP theme tokens by default and expose CSS custom
properties for spacing and radius adjustments. Declare overrides via
`manifest.json > sap.ui5.resources.css` as described in the
[CellGrid theming overrides](cellgrid.md#theming-overrides) section; the injection
contract is identical.

| Custom property                                        | Default                                                                                   |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `--ui5MiscUtilBasicCellGrid-background`                | Variant-dependent (see Accent above)                                                      |
| `--ui5MiscUtilBasicCellGrid-borderColor`               | Variant-dependent (see Accent above)                                                      |
| `--ui5MiscUtilBasicCellGrid-borderWidth`               | `2px`                                                                                     |
| `--ui5MiscUtilBasicCellGrid-borderRadius`              | `var(--sapElement_BorderCornerRadius)`                                                    |
| `--ui5MiscUtilBasicCellGrid-padding`                   | `0.25rem`                                                                                 |
| `--ui5MiscUtilBasicCellGrid-width`                     | `auto` (or `fit-content` for fixed tracks)                                                |
| `--ui5MiscUtilBasicCellGrid-height`                    | `auto` (or `fit-content` for fixed tracks)                                                |
| `--ui5MiscUtilBasicCellGrid-headerAlign`               | `start` (flow-relative)                                                                   |
| `--ui5MiscUtilBasicCellGrid-headerGap`                 | `0.5rem` (between header and shell)                                                       |
| `--ui5MiscUtilBasicCellGrid-headerPadding`             | `0` (inside the header block)                                                             |
| `--ui5MiscUtilBasicCellGrid-titleFontSize`             | `var(--sapFontHeader6Size)`                                                               |
| `--ui5MiscUtilBasicCellGrid-subtitleFontSize`          | `var(--sapFontSmallSize)`                                                                 |
| `--ui5MiscUtilBasicCellGridCell-borderRadius`          | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)` |
| `--ui5MiscUtilBasicCellGridCell-padding`               | `0.5rem`                                                                                  |
| `--ui5MiscUtilBasicCellGridCell-focusOutline`          | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`  |
| `--ui5MiscUtilBasicCellGridCell-restingShadow`         | Always-on two-layer `color-mix` drop-shadow stack (see source)                            |
| `--ui5MiscUtilBasicCellGridCell-hoverShadow`           | Two-layer `color-mix` drop-shadow stack on hover (see source)                             |
| `--ui5MiscUtilBasicCellGridCell-immovableOpacity`      | `0.7` (`1` under forced colors)                                                           |
| `--ui5MiscUtilBasicCellGridCell-immovableCursor`       | `default`                                                                                 |
| `--ui5MiscUtilBasicCellGridCell-immovableMarker`       | `"e153"` (SAP-icons lock); `none` hides it                                                |
| `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker` | `"e0a0"` (SAP-icons pin); `none` hides it                                                 |

Set `--ui5MiscUtilBasicCellGridCell-focusOutline` to `none` from consumer CSS to disable the focus indicator. Mute the cell drop-shadow by setting **both** `-restingShadow` and `-hoverShadow` to `none` (the resting and hover rules each define `box-shadow` outright, so muting only one of the two leaves an asymmetric "shadow appears or disappears on hover" artifact). Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [Recipes: Recipe: mute focus and hover](../recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Usage example

```xml
<mvc:View
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:basiccellgrid="ui5.misc.util.gridvis.basiccellgrid">

  <basiccellgrid:BasicCellGrid
    columns="4" rows="3"
    cellHeight="5rem" gap="0.25rem"
    dragDropEnabled="true"
    dropSwapEnabled="true"
    press=".onCellPress"
    drop=".onCellDrop"
    items="{/items}">
    <basiccellgrid:BasicCellGridItem
      key="{key}"
      column="{column}" row="{row}"
      columnSpan="{columnSpan}" rowSpan="{rowSpan}"
      title="{title}" subtitle="{subtitle}"
      state="{state}" />
  </basiccellgrid:BasicCellGrid>

</mvc:View>
```

## Binding against OData V4 (EWM)

`BasicCellGrid` binds against the same `OP_HANDLINGUNIT_0001`-shaped V4 service as `CellGrid` (see [§ CellGrid / Binding against OData V4 (EWM)](cellgrid.md#binding-against-odata-v4-ewm)). The mapping carries over with two deltas:

- `BasicCellGridItem` has no `rotation` property; rotation fields are not bound.
- `BasicCellGrid` auto-commits position changes on drop while `dragDropAutoUpdate` is `true` (the default), and TwoWay bindings on `column` / `row` propagate that write. Set it to `false`, or gate via `dropRequested` `preventDefault`, for server-confirmed flows.
