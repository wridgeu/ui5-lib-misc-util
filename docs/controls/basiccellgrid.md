> [Docs](../README.md) › [Controls](README.md) › `spatial/basiccellgrid`

# spatial/basiccellgrid

> Narrative guide & contracts below. Full generated API reference (properties, aggregations, associations, events, methods): [`BasicCellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/basiccellgrid/BasicCellGrid) · [`BasicCellGridItem`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/basiccellgrid/BasicCellGridItem). For consumer recipes (state-styled cells, arbitrary SAPUI5 content via `BasicCellGridItem.content`, when to prefer BasicCellGrid over CellGrid or CompartmentGrid) see [Recipes: spatial/basiccellgrid](../recipes/gridvis-basiccellgrid.md).

Simplified sibling of `spatial/cellgrid` for consumers who want CSS-Grid + drag-and-drop without rotation, animation, resize, or NearestFit placement.

It models the same trays, shelves and rack levels as `CellGrid`; see [Vocabulary](./README.md#vocabulary).

> For compartmentalized-container visualization with no item rearrangement, see [`spatial/compartmentgrid`](./compartmentgrid.md).

## Outer shell header

`BasicCellGrid` renders as three nested layers; the responsibilities and accessibility contract are identical to `CellGrid` (see the [outer shell header section](cellgrid.md#outer-shell-header) under `spatial/cellgrid`); only the CSS-class prefix differs:

```text
.ui5MiscUtilBasicCellGrid              outer layout wrapper (flex column)
  .ui5MiscUtilBasicCellGrid__header    (optional) title + subtitle above the shell
  .ui5MiscUtilBasicCellGrid__shell     bordered chrome, accent variant (role=region when labelled)
    .ui5MiscUtilBasicCellGrid__grid    CSS Grid with cells, role=list
```

Header paths: property-driven via `title` / `subtitle` / `headerTextAlign`, or aggregation-driven via `header`. Accent variants live on the shell (`.ui5MiscUtilBasicCellGrid__shell--accent-{variant}`, variant lowercased, e.g. `--accent-blue`). For HU-level status indicators, drop an `sap.m.ObjectStatus` into the `header` aggregation rather than reaching for a dedicated property. The same aggregation-child accessibility contract applies: at least one child must contribute to the accessible name or the `role=region` landmark ends up unnamed.

## Event & interaction contracts

`dragStart` and `dropRequested` are cancelable: call `preventDefault()` to block the drag from starting or to veto a specific drop target, respectively. `action` on `dropRequested` and `drop` is a [`DropAction`](./contracts.md#dropaction). When `action === "Swap"`, both `dropRequested` and `drop` also carry `swapColumn` and `swapRow` with the displaced item's resolved destination coordinates. `result` on `drop` is a `{ success: boolean; reason: string }` object (`BasicCellGridDragResult`). `DragInfo` and `DropInfo` use the control id as `groupName`, so items cannot be dropped onto another `BasicCellGrid`; a consumer `DropInfo` without a `groupName` still accepts them.

Keyboard drag: <kbd>Space</kbd> picks the focused item up, arrow keys move the indicator, <kbd>Space</kbd> drops, and <kbd>Escape</kbd> cancels and refocuses the item without closing an enclosing `sap.m.Dialog`. Moving focus out of the grid cancels the drag and leaves focus where it went. A blocked mouse drop fires `dropRequested` with `action: "Blocked"`; a blocked keyboard drop only announces the blocked target and keeps the drag active. A completed keyboard drop fires `dropRequested` → `drop` → `dragEnd` (matching pointer drops), and screen-reader drag announcements label items using `title || key`.

### Keyboard shortcuts

| Key                                                                                      | Action                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <kbd>Tab</kbd>                                                                           | Moves focus into the grid onto the active roving tab stop.                                                                                                                                                |
| <kbd>ArrowUp</kbd> / <kbd>ArrowDown</kbd> / <kbd>ArrowLeft</kbd> / <kbd>ArrowRight</kbd> | Moves focus between items, or moves the drop indicator during an active keyboard drag.                                                                                                                    |
| <kbd>Home</kbd> / <kbd>End</kbd>                                                         | Moves focus to the first or last visible item (ignored while dragging).                                                                                                                                   |
| <kbd>Enter</kbd>                                                                         | Activates the focused item (fires `press`; ignored while dragging).                                                                                                                                       |
| <kbd>Space</kbd>                                                                         | Picks up the focused movable item to start a keyboard drag (when `dragDropEnabled="true"`), commits the drop when dragging, or activates the focused item (fires `press`) when `dragDropEnabled="false"`. |
| <kbd>Escape</kbd>                                                                        | Cancels an active keyboard drag and returns focus to the item without closing an enclosing dialog.                                                                                                        |

**`press` payload contract.** When the click lands on an item, including on a control nested in its `content`, `column` and `row` report the item's logical anchor (`item.getColumn()` / `item.getRow()`) regardless of where inside a spanning footprint the click occurred. This matches `sap.m.List#itemPress` semantics: consumers think in terms of which item was activated, not which sub-cell of it was struck. For empty-cell hits, `item` is `undefined` and `column` / `row` are the pixel-mapped logical coordinates of the clicked cell. A tap that fires `press` is marked (`setMarked`), so an enclosing interactive container (e.g. a `ListItem` or an outer `BasicCellGrid`) does not fire its own press. `CellGrid` exposes the same contract.

`BasicCellGridItem` exposes a default aggregation `content: sap.ui.core.Control[]`; when provided, the rendered children replace the built-in `title` / `subtitle` template. `BasicCellGridItem` has no `rotation` property (use `CellGrid` / `CellGridItem` if rotation is required).

> [!NOTE]
> `BasicCellGrid` auto-commits position changes on drop while `autoUpdate` is `true` (the default). Consumers observe the committed position via the `drop` event or two-way binding propagation.

## State styling

`BasicCellGridItem.state` writes `ui5MiscUtilBasicCellGridCell--{state}` on the cell (trimmed). Defaults ship for the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively; any other trimmed token matching `[A-Za-z0-9_-]+` is consumer-defined and emitted verbatim for consumer CSS (invalid tokens log a warning and omit the modifier class). See the [State styling contract](./contracts.md#state-styling-contract) for the full contract.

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
| `--ui5MiscUtilBasicCellGridCell-immovableMarker`       | `"\e153"` (SAP-icons lock); `none` hides it                                               |
| `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker` | `"\e0a0"` (SAP-icons pin); `none` hides it                                                |

Set `--ui5MiscUtilBasicCellGridCell-focusOutline` to `none` from consumer CSS to disable the focus indicator. Mute the cell drop-shadow by setting **both** `-restingShadow` and `-hoverShadow` to `none` (the resting and hover rules each define `box-shadow` outright, so muting only one of the two leaves an asymmetric "shadow appears or disappears on hover" artifact). Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [Recipes: Recipe: mute focus and hover](../recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Usage example

```xml
<mvc:View
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:basiccellgrid="ui5.misc.util.spatial.basiccellgrid">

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
- `BasicCellGrid` auto-commits position changes on drop while `autoUpdate` is `true` (the default), and TwoWay bindings on `column` / `row` propagate that write. Set it to `false`, or gate via `dropRequested` `preventDefault`, for server-confirmed flows.
