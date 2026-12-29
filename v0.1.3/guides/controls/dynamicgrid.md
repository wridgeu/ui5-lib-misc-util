# spatial/dynamicgrid

Row/column-positioned grid of cells with adaptive space redistribution when cells are absent. Unlike CSS Grid, which sizes tracks globally for all rows and columns at once, `DynamicGrid` redistributes vertical space per column and horizontal space per row. A missing cell in one column grows only the remaining cells in that column, leaving neighboring columns unchanged. Each item carries `fillDirection` (`None` / `Row` / `Column`) and `fillScope` (`All` / `Neighbors`) hints that act as barriers and scoping rules during redistribution.

API: [`DynamicGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/dynamicgrid/DynamicGrid.md) · [`DynamicGridItem`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/dynamicgrid/DynamicGridItem.md) · [`GridEngine`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/dynamicgrid/GridEngine.md) · Recipes: [spatial/dynamicgrid](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-dynamicgrid.md)

> For containers with inherent subdivision (totes, dividers), see [`spatial/compartmentgrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md).

## When to use it

Physical-layout scenarios where the grid shape is backend-derived and each slot carries structured identifiers:

- Warehouse handling unit bins, cold-storage compartments, shelving lanes.
- Server rack unit layouts, patch panels.
- Parking bay maps, seating plans.
- Lab sample trays, archive drawer grids.

The pattern is: the backend emits the grid shape (`maxCols`, `maxRows`, a list of items with grid coordinates, spans, and presence flags) alongside per-slot payload data. A single `DynamicGrid` renders any shape without per-scenario control subclassing.

## Data flow

The structured identifiers on each slot (`gridX`, `gridY`, `spanX`, `spanY`, `present`) are the source of truth, not the rendered DOM position. Backends emit the layout topology verbatim, and consumers bind the `items` aggregation to a `JSONModel`. The engine computes cell redistribution in memory before rendering. The DOM never drives layout.

## Quick-start

```xml
<mvc:View
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:dynamicgrid="ui5.misc.util.spatial.dynamicgrid">
  <dynamicgrid:DynamicGrid
    height="20rem"
    maxCols="3" maxRows="2"
    itemPress=".onItemPress"
    items="{/items}">
    <dynamicgrid:DynamicGridItem
      gridX="{gridX}" gridY="{gridY}"
      spanX="{spanX}" spanY="{spanY}"
      present="{present}"
      title="{title}" subtitle="{subtitle}"
      state="{state}" />
  </dynamicgrid:DynamicGrid>
</mvc:View>
```

> [!NOTE]
> `DynamicGrid` defaults to `width="100%"` and `height="100%"` with `position: absolute` cells. Inside an auto-height parent (`VBox`, `Panel`), set an explicit `height` (for example, `height="20rem"`) or give the parent a definite height. Otherwise, the grid collapses to `0px`.

## Engine overview: Adaptive Track Redistribution (ATR)

`GridEngine` (`ui5/misc/util/spatial/dynamicgrid/GridEngine`) is a pure, deterministic layout engine that runs in three phases before rendering. It uses a flat `Uint8Array` cell bitmask (`(row - 1) * maxCols + (col - 1)`) with zero dynamic-key object lookups:

```text
EngineItem[]
   │
   ▼  Phase 0: Validate & index
   │  • Reject invalid grid dims (> MAX_GRID_CELLS = 10,000, <= 0, non-integer)
   │  • Reject out-of-range / overlapping items; floor & clamp spans; allowlist fillDirection/fillScope
   ▼  Phase 1: Vertical column ATR (per column)
   │  • Split runs around "None"/"Row" barriers and rigid spanX > 1 anchors
   │  • Distribute height proportionally to spanY; write moved cells to positions
   ▼  Coverage Bridge
   │  • Mark tracks covered by positions; flag blocked column gaps unabsorbed
   ▼  Phase 2: Horizontal row ATR (per row)
   │  • Single pass gathers spacers, missing columns, and row-wide fillScope
   │  • Place naturally, Neighbors-spread (O(maxCols)), or All-spread around anchors/spacers
   │  • Sweep sorted intervals to flag uncovered row gaps unabsorbed
   ▼
EngineRect[]  (1:1 in input order; layout in [0, 100]% or null)
```

- **Phase 0: Validation & safety guards.** Grids with non-integer or non-positive dimensions, or with `maxCols * maxRows > MAX_GRID_CELLS` (`10_000`), return unplaced rects and log a `Log.warning`. This prevents unbounded memory allocation on untrusted inputs. The engine rejects items whose `gridX` or `gridY` is not an integer in `[1, maxCols]` / `[1, maxRows]` (non-integers and out-of-range coordinates are rejected), present items that overlap a claimed cell, and absent items that overlap a prior absent item. Spans `< 1` (including `0`) or `NaN` clamp to `1` with a `Log.warning`. Fractional or overflowing spans floor and clamp to the remaining tracks. Unknown runtime `fillDirection` or `fillScope` values fall back to `"Row"` and `"All"` with a warning.
- **Phase 1: Vertical redistribution, per-column.** For each column, absent `"Column"` cells yield their row height to remaining single-column cells in the same column. `"None"` and `"Row"` gaps, plus rigid `spanX > 1` cells, act as spacers that isolate vertical segments.
- **Phase 2: Horizontal redistribution, per-row.** For each row, absent `"Row"` cells yield their column width to remaining cells in the same row. `"None"` gaps, Phase-1-covered columns, unabsorbed column gaps, and `spanY > 1` anchors act as barriers. `fillScope` controls the reach: `"All"` redistributes proportionally across each barrier-bounded segment, while `"Neighbors"` distributes only to immediate left and right neighbors. The scope applies per row: one `"Neighbors"` gap switches every gap in that row to neighbors distribution unless a `spanY > 1` cell sits in or crosses the row.

For the full technical specification ([why not native CSS](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/grid-engine.md#why-not-native-css), visual layout examples A-H, bitmask flags, spanning rigidity, and fuzz/mutation testing), see [`GridEngine` Architecture](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/grid-engine.md) and [`GridEngine.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/dynamicgrid/GridEngine.ts). Four test suites pin the engine's behavior: [`test/qunit/spatial/dynamicgrid/fixtures/engine-snapshots.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/test/qunit/spatial/dynamicgrid/fixtures/engine-snapshots.ts) records expected layouts, [`GridEngine.behavior.qunit.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/test/qunit/spatial/dynamicgrid/GridEngine.behavior.qunit.ts) tests individual rules, [`GridEngine.validation.qunit.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/test/qunit/spatial/dynamicgrid/GridEngine.validation.qunit.ts) tests input guards and bounds, and [`GridEngine.fuzz.qunit.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/test/qunit/spatial/dynamicgrid/GridEngine.fuzz.qunit.ts) checks layout invariants on random grids.

## Selection highlight (`selectedKey`)

`selectedKey` highlights the matching `DynamicGridItem` with `.ui5MiscUtilDynamicGridCell--selected` and `aria-current="true"` in place (`suppressInvalidate: true`, zero re-render). Each item matches its explicit `key` property when set, falling back to its coordinate key `"{gridX}-{gridY}"`.

## Styling contract

`DynamicGridItem.state` writes `ui5MiscUtilDynamicGridCell--{state}` on the cell after trimming whitespace. Built-in defaults cover the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively. Any other trimmed token matching `[A-Za-z0-9_-]+` is consumer-defined and emitted verbatim for consumer CSS. Invalid tokens log a warning and omit the modifier class. See the [State styling contract](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#state-styling-contract) for the full contract and override recipe.

For an example of consumer-defined states (`default`, `active`, `occupied`, `full`, `blocked`), see [`packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css).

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

`-focusOutline` is shared by `.ui5MiscUtilDynamicGridCell` and `.ui5MiscUtilDynamicGridPlaceholder`. Set it to `none` to disable the focus ring on both without changing focus behavior. For per-rule overrides, write a more specific consumer selector. Inter-cell spacing comes from the `gap` property (default `3` px; negative values clamp to `0` with a `Log.warning`). There is no CSS variable for `gap` because the renderer bakes it into per-cell `calc()` insets.

Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [Recipes: mute focus and hover](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Accessibility

| Key                                                                                      | Action                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <kbd>Tab</kbd>                                                                           | Moves focus into the grid onto the active roving tab stop.                                                                                                                                                              |
| <kbd>ArrowUp</kbd> / <kbd>ArrowDown</kbd> / <kbd>ArrowLeft</kbd> / <kbd>ArrowRight</kbd> | Traverses item cells and placeholders spatially (horizontal arrows mirror under RTL to match visual layout).                                                                                                            |
| <kbd>Home</kbd> / <kbd>End</kbd>                                                         | Moves focus to the first or last cell overlapping the focused cell's row(s).                                                                                                                                            |
| <kbd>Enter</kbd> / <kbd>Space</kbd>                                                      | Activates the focused item cell (fires `itemPress`) or placeholder cell (fires `placeholderPress`). Modifier combinations (<kbd>Shift</kbd>, <kbd>Ctrl</kbd>, <kbd>Alt</kbd>) also activate and forward `browserEvent`. |

- The root element carries `role="list"`. The `ariaLabelledBy` association emits `aria-labelledby`, and `tooltip` emits the `title` attribute on both the root and item cells.
- Item cells and placeholders use `role="listitem"` with `aria-posinset` and `aria-setsize` (no grid attributes such as `aria-colindex`). Keyboard navigation reads positions from `data-grid-layout-x`/`data-grid-layout-y` (when ATR shifts the origin), `data-grid-key`/`data-grid-placeholder-key`, and `data-grid-span-x`/`data-grid-span-y` (reflecting ATR-redistributed spans). Placeholders announce "Empty position, column {x}, row {y}" via a visually hidden span without a duplicate `aria-label`.
- Placeholders are keyboard-reachable. Arrow-key handlers traverse cells **and** placeholders spatially (mirroring horizontal arrows under RTL), and the control owns the roving tabindex with one `tabindex="0"` cell following focus.
- Item cells omit `aria-label` on `role="listitem"` for screen-reader compatibility (NVDA #10324). Screen readers announce `title`, `subtitle`, or custom `content` as listitem content. A non-empty `state` renders as visually hidden text (`<itemId>-a11yState`) appended last so AT reads `"<content>, state"`.
- The control records the focused cell's key on `focusin` (click, <kbd>Tab</kbd>, `focus()`, or arrow keys). `onAfterRendering` keeps that cell as the only `tabindex="0"` stop, while the grid root always carries `tabindex="-1"`. UI5's `getFocusInfo` and `applyFocusInfo` hooks restore focus across re-renders (using `data-grid-placeholder-key` for placeholders).

## Future improvements

Not yet scheduled:

- Layout cache across content-only renders: diff the item topology and skip engine re-runs when only per-cell display fields changed.
- Extended Change Detection on the `items` aggregation: preserve cell DOM (and its internal state) across model updates that do not mutate topology.

## Possible mapping if you wire your own V4 source

`DynamicGrid` is read-only at the control level with no drag, resize, or write-back path. All `DynamicGridItem` properties bind one-way. The control is layout-only and storage-agnostic. The table below shows one possible mapping (storage-bin scenarios via `OP_WAREHOUSESTORAGEBIN_0001`), though other shapes work equally well.

| `DynamicGridItem` property | Possible source                                                                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gridX`, `gridY`           | Bin coordinates. `OP_WAREHOUSESTORAGEBIN_0001` exposes `StorageBin` and the `StorageType`/`StorageSection` parents, but not direct row/column scalars; consumers parse the bin coordinate out of `StorageBin` (typical EWM convention) or supply via a CDS extension. |
| `spanX`, `spanY`           | Default `1`. Bins that occupy multiple physical compartments override; otherwise omit.                                                                                                                                                                                |
| `present`                  | Derived from bin existence, or `StorageBinIsBlocked` for the inverse. Absent bins yield space according to `fillDirection`.                                                                                                                                           |
| `title`                    | `StorageBin` (bin number) or any short scalar.                                                                                                                                                                                                                        |
| `subtitle`                 | `BinAccessType`, occupancy counts, or any short scalar via expression binding.                                                                                                                                                                                        |
| `state`                    | A consumer-defined string mapped to a CSS-class suffix (e.g. `StorageBinIsBlocked` resolved to one of the four built-in ValueState names, matched case-insensitively, plus consumer states).                                                                          |

The demo app does not include a V4 storage-bin mockserver. The `CellGrid` HU demo already covers V4 integration for the `spatial` family. Because `DynamicGrid` is one-way only, a separate V4 demo would only re-test shared UI5 binding plumbing.
