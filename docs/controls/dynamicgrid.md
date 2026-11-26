> [Docs](../README.md) › [Controls](README.md) › `gridvis/dynamicgrid`

# gridvis/dynamicgrid

> API reference below. For consumer recipes (minimal JSONModel binding, merge / unmerge through anchor items, custom CSS for domain states, `setProperty` vs. `setData` merge for topology changes) see [Recipes: gridvis/dynamicgrid](../recipes/gridvis-dynamicgrid.md).

Row/column-positioned grid of cells with adaptive space redistribution when cells are absent. Unlike CSS Grid, which sizes tracks globally for all rows and all columns at once, `DynamicGrid` redistributes vertical track space per-column and horizontal track space per-row. A missing cell in one column grows the remaining cells of that column only, leaving neighbouring columns unchanged. Each item carries `fillDirection` (`None` / `Row` / `Column`) and `fillScope` (`All` / `Neighbors`) hints that act as barriers and scoping rules for the redistribution passes.

> For containers with inherent subdivision (totes, dividers), see [`gridvis/compartmentgrid`](./compartmentgrid.md).

## When to use it

Physical-layout scenarios where the grid shape is backend-derived and each slot carries structured identifiers:

- Warehouse handling unit bins, cold-storage compartments, shelving lanes.
- Server rack unit layouts, patch panels.
- Parking bay maps, seating plans.
- Lab sample trays, archive drawer grids.

The pattern is: the backend emits the grid shape (`maxCols`, `maxRows`, a list of items with grid coordinates, spans, and presence flags) alongside per-slot payload data. A single `DynamicGrid` renders any shape without per-scenario control subclassing.

## Data flow

The structured identifiers on each slot (`gridX`, `gridY`, `spanX`, `spanY`, `present`) are the source of truth, not the rendered DOM position. Backends that own the layout topology emit it verbatim, and consumers bind the `items` aggregation to a `JSONModel`. Cell redistribution is computed in-memory by the engine before rendering; the DOM never drives layout.

## Quick-start

```xml
<mvc:View
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:gridvis="ui5.misc.util.gridvis.dynamicgrid">
  <gridvis:DynamicGrid
    maxCols="3" maxRows="2"
    itemPress=".onItemPress"
    items="{/items}">
    <gridvis:DynamicGridItem
      gridX="{gridX}" gridY="{gridY}"
      spanX="{spanX}" spanY="{spanY}"
      present="{present}"
      title="{title}" subtitle="{subtitle}"
      state="{state}" />
  </gridvis:DynamicGrid>
</mvc:View>
```

## Control API: `DynamicGrid`

| Property           | Type                  | Default  | Description                                                                                                                    |
| ------------------ | --------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `maxCols`          | `int`                 | `5`      | Maximum number of columns in the grid coordinate space.                                                                        |
| `maxRows`          | `int`                 | `5`      | Maximum number of rows in the grid coordinate space.                                                                           |
| `gap`              | `int`                 | `3`      | Gap between cells in pixels (baked into per-cell `calc()` insets by the renderer).                                             |
| `width`            | `sap.ui.core.CSSSize` | `"100%"` | Overall control width.                                                                                                         |
| `height`           | `sap.ui.core.CSSSize` | `"100%"` | Overall control height.                                                                                                        |
| `showPlaceholders` | `boolean`             | `true`   | Render interactive placeholders for positions no present item's laid-out rect covers. Positions a neighbour absorbed get none. |
| `placeholderClass` | `string`              | `""`     | Additional CSS class appended to each placeholder.                                                                             |

| Event              | Parameters                       | Fires when                                                                                                                                                                                                                                                                                                           |
| ------------------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `itemPress`        | `item`, `browserEvent`           | A `DynamicGridItem` cell is activated by a tap (also on non-focusable content such as label spans or `sap.m.Text`) or by Enter / Space, with or without Shift, Ctrl or Alt (read the modifier from `browserEvent`). Taps and keys inside nested focusable content (inputs, buttons, links) are left to that content. |
| `placeholderPress` | `gridX`, `gridY`, `browserEvent` | A placeholder cell is activated via click or keyboard.                                                                                                                                                                                                                                                               |

| Aggregation | Cardinality | Type                                                |
| ----------- | ----------- | --------------------------------------------------- |
| `items`     | `0..n`      | `ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem` |

| Association      | Type                             | Description                                                                                                                                                                  |
| ---------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ariaLabelledBy` | `sap.ui.core.Control` (multiple) | Controls whose text is used as the accessible name for the grid root (emitted as `aria-labelledby`). The base hover-text surface comes from the standard `tooltip` property. |

## Item API: `DynamicGridItem`

| Property        | Type                                              | Default | Description                                                                                                                                                                              |
| --------------- | ------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gridX`         | `int`                                             | `1`     | 1-based column origin of the cell.                                                                                                                                                       |
| `gridY`         | `int`                                             | `1`     | 1-based row origin of the cell.                                                                                                                                                          |
| `spanX`         | `int`                                             | `1`     | Column span.                                                                                                                                                                             |
| `spanY`         | `int`                                             | `1`     | Row span.                                                                                                                                                                                |
| `present`       | `boolean`                                         | `true`  | Whether the cell occupies its slot. When `false`, the item's space is redistributed according to `fillDirection` / `fillScope`.                                                          |
| `fillDirection` | `ui5.misc.util.gridvis.dynamicgrid.FillDirection` | `"Row"` | Redistribution hint: `"None"`, `"Row"`, `"Column"`.                                                                                                                                      |
| `fillScope`     | `ui5.misc.util.gridvis.dynamicgrid.FillScope`     | `"All"` | Redistribution scope: `"All"` or `"Neighbors"`. Row-wide: one `"Neighbors"` gap switches its whole row to neighbours distribution, unless a `spanY > 1` cell sits in or crosses the row. |
| `title`         | `string`                                          | `""`    | Primary label text.                                                                                                                                                                      |
| `subtitle`      | `string`                                          | `""`    | Secondary label text.                                                                                                                                                                    |
| `state`         | `string`                                          | `""`    | State class suffix (see [State styling contract](./contracts.md#state-styling-contract)).                                                                                                |
| `customClass`   | `string`                                          | `""`    | Additional CSS class appended to the cell root.                                                                                                                                          |

| Aggregation | Cardinality | Type                                        |
| ----------- | ----------- | ------------------------------------------- |
| `content`   | `0..n`      | `sap.ui.core.Control` (default aggregation) |

Methods:

- `getKey()`: returns the `"{gridX}-{gridY}"` cell key.
- `static keyOfXY(x, y)`: returns the `"{x}-{y}"` cell key for raw coordinates (when no item is in hand).
- `toEngineItem()`: snapshot of the element as a plain `EngineItem` consumed by `GridEngine`.

## Engine overview: Adaptive Track Redistribution (ATR)

`GridEngine` (`ui5/misc/util/gridvis/dynamicgrid/GridEngine`) is a pure, deterministic layout engine that runs in three phases before rendering, backed by a flat `Uint8Array` cell bitmask (`(row - 1) * maxCols + (col - 1)`) with zero dynamic-key object lookups:

```text
EngineItem[]
   │
   ▼  Phase 0: Validate & index
   │  • Reject invalid grid dims (> MAX_GRID_CELLS = 10,000, <= 0, non-integer)
   │  • Reject out-of-range / overlapping items; floor & clamp spans; allowlist fillDirection/fillScope
   ▼  Phase 1: Vertical column ATR (per column)
   │  • Split runs around "None"/"Row" barriers and rigid spanX > 1 anchors
   │  • Distribute height proportionally to spanY; write moved cells to customY
   ▼  Coverage Bridge
   │  • Mark tracks covered by customY; flag blocked column gaps unabsorbed
   ▼  Phase 2: Horizontal row ATR (per row)
   │  • Single pass gathers spacers, missing columns, and row-wide fillScope
   │  • Place naturally, Neighbors-spread (O(maxCols)), or All-spread around anchors/spacers
   │  • Sweep sorted intervals to flag uncovered row gaps unabsorbed
   ▼
EngineRect[]  (1:1 in input order; layout in [0, 100]% or null)
```

- **Phase 0: Validation & safety guards.** Grids with non-integer/non-positive dimensions or `maxCols * maxRows > MAX_GRID_CELLS` (`10_000`) bail safely with unplaced rects and a `Log.warning` to prevent unbounded memory allocation on untrusted inputs. Items whose `gridX` / `gridY` are not integers in `[1, maxCols]` / `[1, maxRows]` are rejected, as are present items overlapping an already-claimed cell and absent items overlapping a prior absent item. Fractional or overflowing spans are floored and clamped to the remaining tracks; unknown runtime `fillDirection` / `fillScope` values fall back to `"Row"` / `"All"` with a warning.
- **Phase 1: Vertical redistribution, per-column.** For each column, absent `"Column"` cells yield their row height to remaining single-column cells of the same column. `"None"` / `"Row"` gaps and rigid `spanX > 1` cells act as spacers that isolate vertical segments.
- **Phase 2: Horizontal redistribution, per-row.** For each row, absent `"Row"` cells yield their column width to remaining cells of the same row. `"None"` gaps, Phase-1-covered columns, unabsorbed column gaps, and `spanY > 1` anchors act as barriers. `fillScope` decides the reach: `"All"` redistributes proportionally across each barrier-bounded segment, `"Neighbors"` only to immediate left/right neighbours. The scope applies per row: one `"Neighbors"` gap switches every gap in its row to neighbours distribution unless a `spanY > 1` cell sits in or crosses the row.

For the full technical specification (visual layout examples A–H, bitmask flags, spanning rigidity, and fuzz/mutation testing), see [`GridEngine` Architecture](../architecture/grid-engine.md) and [`GridEngine.ts`](../../packages/lib/src/gridvis/dynamicgrid/GridEngine.ts). These suites pin the engine's behaviour: the snapshot fixture at [`test/qunit/gridvis/dynamicgrid/fixtures/engine-snapshots.ts`](../../packages/lib/test/qunit/gridvis/dynamicgrid/fixtures/engine-snapshots.ts) records expected layouts for representative inputs, [`GridEngine.behavior.qunit.ts`](../../packages/lib/test/qunit/gridvis/dynamicgrid/GridEngine.behavior.qunit.ts) covers individual rules, [`GridEngine.validation.qunit.ts`](../../packages/lib/test/qunit/gridvis/dynamicgrid/GridEngine.validation.qunit.ts) covers input guards and bounds, and [`GridEngine.fuzz.qunit.ts`](../../packages/lib/test/qunit/gridvis/dynamicgrid/GridEngine.fuzz.qunit.ts) checks layout invariants on random grids.

## Styling contract

`DynamicGridItem.state` writes `ui5MiscUtilDynamicGridCell--{state}` on the cell. Defaults ship for the four lowercase ValueState names; any other string is consumer-defined and requires consumer CSS. See the [State styling contract](./contracts.md#state-styling-contract) for the full contract and override recipe.

For an example of consumer-defined states (`occupied`, `empty`, `reserved`, `picked`, etc.), see [`packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css`](../../packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css).

## CSS custom properties

Set any of these on the `DynamicGrid` root (or a parent) to theme the control without overriding individual selectors:

| Variable                                          | Default                                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `--ui5MiscUtilDynamicGrid-focusOutline`           | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)` |
| `--ui5MiscUtilDynamicGridCell-background`         | `var(--sapTile_Background)`                                                              |
| `--ui5MiscUtilDynamicGridCell-color`              | `var(--sapTextColor)`                                                                    |
| `--ui5MiscUtilDynamicGridCell-borderColor`        | `var(--sapGroup_ContentBorderColor)`                                                     |
| `--ui5MiscUtilDynamicGridCell-borderRadius`       | `var(--sapElement_BorderCornerRadius)` (placeholders inherit)                            |
| `--ui5MiscUtilDynamicGridPlaceholder-background`  | hatched gradient (see source)                                                            |
| `--ui5MiscUtilDynamicGridPlaceholder-borderColor` | `var(--sapField_BorderColor)`                                                            |

`-focusOutline` is shared by `.ui5MiscUtilDynamicGridCell` and `.ui5MiscUtilDynamicGridPlaceholder`. Set it to `none` to disable the visual ring on both at once; focus behavior is unchanged. For per-rule overrides, write a more specific consumer selector. Inter-cell spacing comes from the control's `gap` property (no CSS variable; the renderer bakes `gap` into the per-cell `calc()` insets).

Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [Recipes: Recipe: mute focus and hover](../recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Accessibility

- The root element carries `role="list"`; the `ariaLabelledBy` association is emitted as `aria-labelledby`, and the standard `tooltip` property emits the hover-text `title` attribute.
- Item cells and placeholders are `role="listitem"` with no positional ARIA attributes (`aria-colindex` etc.). Keyboard navigation reads positions from `data-grid-key` / `data-grid-placeholder-key` and `data-grid-span-x` / `data-grid-span-y`. Placeholders are labelled "Empty position, column {x}, row {y}".
- Placeholders are keyboard-reachable: the control's own arrow-key handlers traverse cells **and** placeholders spatially, and the control owns the roving tabindex (one `tabindex="0"` cell that follows focus).
- When `content` is empty, a cell's `aria-label` is composed from `title` + `subtitle` + `state`; consumers supplying custom content own its labelling. A non-empty `state` also renders as visually hidden text (`<itemId>-a11yState`), so custom-content cells still announce it.
- The focused cell's key is recorded on `focusin` (click, Tab, `focus()` or arrow keys), and `onAfterRendering` keeps that cell as the only `tabindex="0"` stop; the grid root is `tabindex="-1"` whenever cells exist. Focus itself is restored across re-rendering by UI5's `getFocusInfo` / `applyFocusInfo` hooks (placeholders via their `data-grid-placeholder-key`).

## Future improvements

Not yet scheduled:

- Layout cache across content-only renders: diff the item topology and skip engine re-runs when only per-cell display fields changed.
- Extended Change Detection on the `items` aggregation: preserve cell DOM (and its internal state) across model updates that do not mutate topology.

## Possible mapping if you wire your own V4 source

`DynamicGrid` is read-only at the control level: no drag, no resize, no write-back path. All `DynamicGridItem` properties bind one-way. The control is layout-only and storage-agnostic; the table below sketches one mapping (storage-bin scenarios, e.g. via `OP_WAREHOUSESTORAGEBIN_0001`) for orientation. Other shapes work equally well.

| `DynamicGridItem` property | Possible source                                                                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gridX`, `gridY`           | Bin coordinates. `OP_WAREHOUSESTORAGEBIN_0001` exposes `StorageBin` and the `StorageType`/`StorageSection` parents, but not direct row/column scalars; consumers parse the bin coordinate out of `StorageBin` (typical EWM convention) or supply via a CDS extension. |
| `spanX`, `spanY`           | Default `1`. Bins that occupy multiple physical compartments override; otherwise omit.                                                                                                                                                                                |
| `present`                  | Derived from bin existence, or `StorageBinIsBlocked` for the inverse. Absent bins yield space according to `fillDirection`.                                                                                                                                           |
| `title`                    | `StorageBin` (bin number) or any short scalar.                                                                                                                                                                                                                        |
| `subtitle`                 | `BinAccessType`, occupancy counts, or any short scalar via expression binding.                                                                                                                                                                                        |
| `state`                    | A consumer-defined string mapped to a CSS-class suffix (e.g. `StorageBinIsBlocked` resolved to one of the four ValueState lowercase names plus consumer states).                                                                                                      |

The demo-app does not ship a V4 storage-bin mockserver: V4 demo coverage at the gridvis-family level is provided by the `CellGrid` HU demo. `DynamicGrid`'s binding contract is one-way only, so a V4 demo would re-test shared UI5 binding plumbing.
