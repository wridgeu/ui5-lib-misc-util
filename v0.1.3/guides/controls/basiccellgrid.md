# spatial/basiccellgrid

Simplified sibling of `spatial/cellgrid` for consumers who want CSS-Grid + drag-and-drop without rotation, animation, resize, or NearestFit placement.

API: [`BasicCellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/basiccellgrid/BasicCellGrid.md) · [`BasicCellGridItem`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/basiccellgrid/BasicCellGridItem.md) · Recipes: [spatial/basiccellgrid](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-basiccellgrid.md)

It models the same trays, shelves, and rack levels as `CellGrid`. See [Vocabulary](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/index.md#vocabulary).

> For compartmentalized-container visualization with no item rearrangement, see [`spatial/compartmentgrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md).

## Outer shell header

`BasicCellGrid` renders as three nested layers. Its responsibilities and accessibility contract match `CellGrid` (see the [outer shell header section](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#outer-shell-header) under `spatial/cellgrid`). Only the CSS class prefix differs:

```text
.ui5MiscUtilBasicCellGrid              outer layout wrapper (flex column)
  .ui5MiscUtilBasicCellGrid__header    (optional) title + subtitle above the shell
  .ui5MiscUtilBasicCellGrid__shell     bordered chrome, accent variant (role=region when labeled)
    .ui5MiscUtilBasicCellGrid__grid    CSS Grid with cells, role=list
```

You can configure the header in two ways: set `title`, `subtitle`, and `headerTextAlign`, or populate the `header` aggregation. Accent variants apply to the shell as `.ui5MiscUtilBasicCellGrid__shell--accent-{variant}`, with the variant in lowercase (for example, `--accent-blue`). For HU-level status indicators, place an `sap.m.ObjectStatus` inside the `header` aggregation instead of looking for a dedicated property. The same accessibility contract applies to aggregation children: at least one child must contribute to the accessible name, or the `role=region` landmark remains unnamed.

## Event & interaction contracts

`dragStart` and `dropRequested` are cancelable. Call `preventDefault()` to block a drag from starting or to veto a specific drop target. The `action` parameter on `dropRequested` and `drop` is a [`DropAction`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#dropaction). When `action === "Swap"`, both `dropRequested` and `drop` also include `swapColumn` and `swapRow` for the displaced item's destination. The `result` parameter on `drop` is a `{ success: boolean; reason: string }` object (`BasicCellGridDragResult`). `DragInfo` and `DropInfo` use the control ID as `groupName`, so users cannot drop items onto another `BasicCellGrid`. A consumer `DropInfo` without a `groupName` still accepts them.

After `dropRequested`, the grid checks the source position, target occupancy and swap destination again. If a listener changes the proposed move, the grid leaves those changes in place and skips `drop`. The geometry check does not call `dropFilter` again.

Keyboard drag uses <kbd>Space</kbd> to pick up the focused item and arrow keys to move the indicator. Press <kbd>Space</kbd> to drop, or press <kbd>Escape</kbd> to cancel and refocus the item without closing an enclosing `sap.m.Dialog`. Moving focus out of the grid cancels the drag and leaves focus at the new target. A blocked mouse drop fires `dropRequested` with `action: "Blocked"`. A blocked keyboard drop announces the blocked target and keeps the drag active. A completed keyboard drop fires `dropRequested` → `drop` → `dragEnd`, matching pointer drops. Screen-reader drag announcements label items with `title || key`.

### Keyboard shortcuts

Release <kbd>Space</kbd> after pickup and press it again to drop. Holding <kbd>Enter</kbd> or <kbd>Space</kbd> never repeats an action.

| Key                                                                                      | Action                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <kbd>Tab</kbd>                                                                           | Moves focus into the grid onto the active roving tab stop.                                                                                                                                                |
| <kbd>ArrowUp</kbd> / <kbd>ArrowDown</kbd> / <kbd>ArrowLeft</kbd> / <kbd>ArrowRight</kbd> | Moves focus between items, or moves the drop indicator during an active keyboard drag.                                                                                                                    |
| <kbd>Home</kbd> / <kbd>End</kbd>                                                         | Moves focus to the first or last visible item (ignored while dragging).                                                                                                                                   |
| <kbd>Enter</kbd>                                                                         | Activates the focused item (fires `press`; ignored while dragging).                                                                                                                                       |
| <kbd>Space</kbd>                                                                         | Picks up the focused movable item to start a keyboard drag (when `dragDropEnabled="true"`), commits the drop when dragging, or activates the focused item (fires `press`) when `dragDropEnabled="false"`. |
| <kbd>Escape</kbd>                                                                        | Cancels an active keyboard drag and returns focus to the item without closing an enclosing dialog.                                                                                                        |

**`press` payload contract.** When a click lands on an item (including on a control inside its `content`), `column` and `row` report the item's logical anchor (`item.getColumn()` and `item.getRow()`). This holds regardless of which sub-cell of a spanning footprint the user clicked. It matches `sap.m.List#itemPress`, where consumers care which item was activated rather than which sub-cell was struck. For empty-cell clicks, `item` is `undefined`, and `column` and `row` report the logical coordinates of the clicked cell. A tap that fires `press` is marked (`setMarked`), so an enclosing interactive container (such as a `ListItem` or an outer `BasicCellGrid`) does not fire its own press. `CellGrid` exposes the same contract.

`BasicCellGridItem` exposes a default aggregation `content: sap.ui.core.Control[]`. When populated, its children replace the built-in `title` and `subtitle` template. `BasicCellGridItem` has no `rotation` property. Use `CellGrid` and `CellGridItem` when you need rotation.

> [!NOTE]
> `BasicCellGrid` auto-commits position changes on drop while `autoUpdate` is `true` (the default). Consumers observe the committed position via the `drop` event or two-way binding propagation.

## State styling

`BasicCellGridItem.state` writes `ui5MiscUtilBasicCellGridCell--{state}` on the cell after trimming whitespace. Built-in defaults cover the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively. Any other trimmed token matching `[A-Za-z0-9_-]+` is consumer-defined and emitted verbatim for consumer CSS. Invalid tokens log a warning and omit the modifier class. See the [State styling contract](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#state-styling-contract) for the full contract.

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

The same brand-coded versus theme-responsive distinction applies as in `CellGrid`. The three colored variants use fixed industrial hues, while `White` tracks the active UI5 theme.

Three customization paths:

1. **Pick a variant** via `accent="Grey" | "Blue" | "Red" | "White" | "None"` (default: `"Grey"`).
2. **Override the variant defaults** via the `--ui5MiscUtilBasicCellGrid-background` and `--ui5MiscUtilBasicCellGrid-borderColor` CSS custom properties (`-borderColor` and `-borderWidth` apply to the bordered variants; `accent="None"` sets `border: 0`).
3. **Full custom skin**: set `accent="None"` and write CSS targeting `.ui5MiscUtilBasicCellGrid__shell`, where border, background, padding, and border-radius live.

## Corner shape

The `cornerShape` property controls the border-radius of the BasicCellGrid shell
and all of its cells.

| Value       | Default | Description                                                                 |
| ----------- | ------- | --------------------------------------------------------------------------- |
| `"Rounded"` | yes     | Uses `var(--sapElement_BorderCornerRadius)`. Tracks active theme.           |
| `"Sharp"`   | no      | Forces zero border-radius on the shell, every cell, and the drop indicator. |

See [Shared types: CornerShape](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#cornershape) for the full enum reference and
XML usage forms.

## Theming overrides

The shell and cells use SAP theme tokens by default and expose CSS custom
properties for spacing and radius adjustments. Declare overrides in
`manifest.json > sap.ui5.resources.css` as described in
[CellGrid theming overrides](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#theming-overrides). The injection
contract is identical.

| Custom property                                        | Default                                                                                                                   |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `--ui5MiscUtilBasicCellGrid-background`                | Variant-dependent (see Accent above)                                                                                      |
| `--ui5MiscUtilBasicCellGrid-borderColor`               | Variant-dependent (see Accent above)                                                                                      |
| `--ui5MiscUtilBasicCellGrid-borderWidth`               | `2px`                                                                                                                     |
| `--ui5MiscUtilBasicCellGrid-borderRadius`              | `var(--sapElement_BorderCornerRadius)`                                                                                    |
| `--ui5MiscUtilBasicCellGrid-padding`                   | `0.25rem`                                                                                                                 |
| `--ui5MiscUtilBasicCellGrid-width`                     | `auto` (or `fit-content` for fixed tracks)                                                                                |
| `--ui5MiscUtilBasicCellGrid-height`                    | `auto` (or `fit-content` for fixed tracks)                                                                                |
| `--ui5MiscUtilBasicCellGrid-headerAlign`               | Written inline from `headerTextAlign` (default `start`), so an ancestor override has no effect; set the property instead. |
| `--ui5MiscUtilBasicCellGrid-headerGap`                 | `0.5rem` (between header and shell)                                                                                       |
| `--ui5MiscUtilBasicCellGrid-headerPadding`             | `0` (inside the header block)                                                                                             |
| `--ui5MiscUtilBasicCellGrid-titleFontSize`             | `var(--sapFontHeader6Size)`                                                                                               |
| `--ui5MiscUtilBasicCellGrid-subtitleFontSize`          | `var(--sapFontSmallSize)`                                                                                                 |
| `--ui5MiscUtilBasicCellGridCell-borderRadius`          | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)`                                 |
| `--ui5MiscUtilBasicCellGridCell-padding`               | `0.5rem`                                                                                                                  |
| `--ui5MiscUtilBasicCellGridCell-focusOutline`          | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`                                  |
| `--ui5MiscUtilBasicCellGridCell-restingShadow`         | Always-on two-layer `color-mix` drop-shadow stack (see source)                                                            |
| `--ui5MiscUtilBasicCellGridCell-hoverShadow`           | Two-layer `color-mix` drop-shadow stack on hover (see source)                                                             |
| `--ui5MiscUtilBasicCellGridCell-immovableOpacity`      | `0.7` (`1` in HCB/HCW/forced-colors)                                                                                      |
| `--ui5MiscUtilBasicCellGridCell-immovableCursor`       | `default`                                                                                                                 |
| `--ui5MiscUtilBasicCellGridCell-immovableMarker`       | `"\e153"` (SAP-icons lock); `none` hides it                                                                               |
| `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker` | `"\e0a0"` (SAP-icons pin); `none` hides it                                                                                |

Set `--ui5MiscUtilBasicCellGridCell-focusOutline` to `none` in consumer CSS to disable the focus indicator. To mute the cell drop-shadow, set **both** `-restingShadow` and `-hoverShadow` to `none`. Each rule sets `box-shadow` directly, so muting only one leaves an asymmetric shadow artifact on hover. For custom state rules (e.g. `.ui5MiscUtilBasicCellGridCell.ui5MiscUtilBasicCellGridCell--myState`), compound with the block class (`(0,2,0)`) so consumer styles beat the library's `(0,1,0)` base rule even when `library.css` or `sap-ui-core-customcss` loads late without `!important`. For the override recipe and a runnable demo, see [Recipes: mute focus and hover](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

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

`BasicCellGrid` binds against the same `OP_HANDLINGUNIT_0001`-shaped V4 service as `CellGrid` (see [§ CellGrid / Binding against OData V4 (EWM)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/cellgrid.md#binding-against-odata-v4-ewm)). The mapping carries over with two deltas:

- `BasicCellGridItem` has no `rotation` property, so do not bind rotation fields.
- `BasicCellGrid` auto-commits position changes on drop while `autoUpdate` is `true` (the default), and TwoWay bindings on `column` / `row` propagate that write. Set `autoUpdate` to `false`, or veto in `dropRequested` with `preventDefault()`, for server-confirmed flows.
