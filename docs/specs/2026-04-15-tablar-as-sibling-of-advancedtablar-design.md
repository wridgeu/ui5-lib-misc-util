---
status: implemented
date: 2026-04-15
issue: 38
note: Tablar shipped under packages/lib/src/gridvis/tablar/. This spec captures the original sibling-control design; the shell-related properties (title/subtitle/headerTextAlign/header aggregation/showGrid debug overlay) and the post-#48 outer shell DOM are not part of this spec and were specified separately.
---

# Tablar: simplified sibling control for `gridvis`

**Target branch:** `feat/gridvis-tablar`

## Goal

Introduce a sibling control `Tablar` under `gridvis/tablar/` that trims rotation, FLIP animation, NearestFit placement, the secondary swap-destination preview, and the debug grid overlay from `AdvancedTablar`, while keeping the full drag-and-drop mechanism (mouse + keyboard), the primary drop-target indicator, the event surface, accessibility, and the CSS-Grid container model. `AdvancedTablar` remains the advanced control; `Tablar` is for consumers who want a simpler grid without rotation, animation, or fallback placement semantics.

## Non-goals

- Not a replacement or deprecation path for `AdvancedTablar`. Both ship and are documented together.
- Not a migration target for `AdvancedTablar` consumers.
- Not a refactor of `AdvancedTablar`. No changes to `gridvis/advancedtablar/` are part of this work.

## Decisions locked in during brainstorming

1. **Name**: `Tablar` / `TablarItem`.
2. **Module path**: own namespace `ui5.misc.util.gridvis.tablar`: sibling of `gridvis/advancedtablar`, clean separation for individual-module extraction.
3. **Helpers**: own `TablarGridHelper.ts`: duplicated from `AdvancedTablarGridHelper.ts` with rotation stripped. Not shared.
4. **Keyboard navigation**: **span-aware**, ported from current `AdvancedTablar._navigateDirection` (rotation stripped). This overrides the issue's "stock `ItemNavigation`" exclusion: the maintainer wants the span-aware, grid-aware behavior consumers already expect.
5. **`dragDropAutoUpdate` property**: **dropped entirely**. Tablar always auto-updates item positions on successful drop. Consumers observe via `drop` event or via two-way binding propagation.
6. **Implementation approach**: structural port + surgical trim. Use the current `AdvancedTablar` (modern conventions) and the ancestor-repo baseline (simpler math) as functional references during implementation, but author fresh TS against this repo's conventions.

## Public API surface

### `Tablar` properties (10)

| Property          | Type                                 | Default                                  |
| ----------------- | ------------------------------------ | ---------------------------------------- |
| `width`           | `sap.ui.core.CSSSize`                | `""`                                     |
| `height`          | `sap.ui.core.CSSSize`                | `""`                                     |
| `columns`         | `int`                                | `1`                                      |
| `rows`            | `int`                                | `1`                                      |
| `cellWidth`       | `sap.ui.layout.cssgrid.CSSGridTrack` | `"1fr"`                                  |
| `cellHeight`      | `sap.ui.layout.cssgrid.CSSGridTrack` | `"5rem"`                                 |
| `gap`             | `sap.ui.core.CSSSize`                | `"0.25rem"`                              |
| `dragDropEnabled` | `boolean`                            | `false`                                  |
| `dropSwapEnabled` | `boolean`                            | `false`                                  |
| `dropFilter`      | `function`                           | `null`: `(item, column, row) => boolean` |

### `Tablar` aggregations & associations

- `items: TablarItem[]` (default aggregation, `dnd: { draggable: true, droppable: false, layout: "Horizontal" }`)
- `ariaLabelledBy: sap.ui.core.Control[]` (association, multiple)

### `Tablar` events (5)

- `press`: `{ column: int, row: int, item: TablarItem | undefined, browserEvent: object }`. Fires on both item and empty-cell clicks.
- `dragStart` (preventable): `{ item, sourceColumn, sourceRow, browserEvent }`
- `dragEnd`: `{ item, browserEvent }`
- `dropRequested` (preventable): `{ dragged, targetColumn, targetRow, occupyingItems, action: "move"|"swap"|"blocked", browserEvent }`
- `drop`: `{ dragged, sourceColumn, sourceRow, targetColumn, targetRow, occupyingItems, result: TablarDragResult, browserEvent }`. Fires even when `action === "blocked"` (with `result.success=false`) so consumers can observe the failed gesture.

### `TablarItem` properties (9)

`key`, `column`, `row`, `columnSpan`, `rowSpan`, `title`, `subtitle`, `state`, `indicatorLabel`. Same defaults as `AdvancedTablarItem`. **No `rotation` property.** **No events.**

### `TablarItem` aggregations

- `content: sap.ui.core.Control[]` (default aggregation, multiple)

## File layout

```
packages/lib/src/gridvis/tablar/
  Tablar.ts                      # main control
  Tablar.gen.d.ts                # generated: do not hand-edit
  TablarItem.ts                  # element
  TablarItem.gen.d.ts            # generated
  TablarRenderer.ts              # apiVersion: 4
  TablarGridHelper.ts            # own helper module
  types.ts                            # TablarDragResult interface
  themes/base/Tablar.less        # own stylesheet
```

Library registration (`packages/lib/src/library.ts`):

- Controls: `ui5.misc.util.gridvis.tablar.Tablar`
- Elements: `ui5.misc.util.gridvis.tablar.TablarItem`
- **No new data types registered** (no Rotation, no PlacementMode).

## Internal architecture

### Instance state (private fields on `Tablar`)

- `_focusedItemIndex: number`: roving tabindex target.
- `_itemNavigation: TablarFocusDelegate | undefined`: subclass of `ItemNavigation` that inherits `onfocusin` roving but no-ops arrow/Home/End so our span-aware `onsap*` handlers win.
- `_keyboardDragState: { draggedItem, indicatorCol, indicatorRow, indicatorState } | undefined`: present only during an active keyboard drag.
- `_domListenerController: AbortController | undefined`: reset each `onAfterRendering`; `apiVersion 4` patches DOM in place, so listeners would otherwise accumulate. Aborted on `exit()`.
- `_invisibleMessage: InvisibleMessage`: singleton, for a11y announcements.
- `_dragInfo`, `_dropInfo`: `DragInfo` / `DropInfo` dragDropConfig entries, added once and kept in sync with `dragDropEnabled`.

### Renderer (`TablarRenderer.ts`, `apiVersion: 4`)

- Root `<div>` with `role="grid"`, `aria-colcount`, `aria-rowcount`, `aria-labelledby` (merged from association), inline `grid-template-columns` / `-rows` / `gap` / `width` / `height`, `minmax(0, …)` wrap on each track.
- One `<div class="ui5MiscUtilTablarCell">` per item, positioned via inline `style="grid-column: X / span N; grid-row: Y / span M"`, `role="gridcell"`, `tabindex="-1"` (roving: the focused index becomes `0`).
- One `<div class="ui5MiscUtilTablarIndicatorGrid">` overlay containing the lazily-created drop indicator. Pinned to implicit-track 0 so out-of-bounds drop attempts still render sensibly.
- **Not present**: rotation transforms, debug-grid layer, swap-destination layer.

### Helpers (`TablarGridHelper.ts`)

Exported:

- `calculatePosition(colTracks, rowTracks, colGap, rowGap, x, y, rows, cols) → { column, row }`: pixel→cell. No rotation argument.
- `checkCollision(col, row, colSpan, rowSpan, maxCol, maxRow, items, excludeId?) → { fits, occupyingItems }`.
- `calculateDragOffset(draggedCol, draggedRow, grabCol, grabRow) → { offsetColumn, offsetRow }`.
- `findItemAtPhysicalCell(col, row, items) → TablarItem | undefined`. "Physical" and "logical" collapse because no rotation.

Internal (file-local): `findTrackIndex`, `isFlexibleTrack`, `safeTrack`.

Not ported: `rotateCoordinates`, `mapPhysicalToLogical`, `findNearestFreePosition`, any FLIP or animation helpers.

## DnD data flow

### Mouse path

1. `onBeforeRendering`: if `dragDropEnabled` changed, add/remove `DragInfo` (sourceAggregation `"items"`) and `DropInfo` (whole control droppable).
2. `_onDragStart(event)`: resolve dragged `TablarItem`, fire `dragStart` (preventable). On preventDefault → `event.preventDefault()` on the drag session. Otherwise cache grid tracks (via `getComputedStyle` on root for `grid-template-columns` / `-rows` / `gap`) into `dragSession.getData()`.
3. `_onDragEnter` / `_onDragOver`: read cached tracks, map cursor (`clientX/Y` - rect offset) to logical `(col, row)` via `calculatePosition`, apply `calculateDragOffset` for multi-span grabs, run `checkCollision`, consult `dropFilter`. Resolve `action`:
    - empty target that fits → `"move"`
    - exactly one non-self occupant, same span footprint, `dropSwapEnabled=true`, passes `dropFilter` → `"swap"`
    - everything else → `"blocked"`
4. Update/create the `.ui5MiscUtilTablarDropIndicator` overlay with matching modifier (`--valid`, `--swap`, `--blocked`) and i18n text (`TABLAR_DROP_MOVE/SWAP/BLOCKED`).
5. `_onDrop(event)`: fire `dropRequested` (preventable) with the resolved payload. If not prevented **and** `action !== "blocked"`: commit via `_applyMoveOrSwap` (always auto: no gate). Fire `dragEnd`, then `drop` with `result`. If `action === "blocked"`, `drop` still fires with `result.success=false` (parity with current AdvancedTablar).
6. Always clean up the drop indicator and any drag-scoped body classes.

### Keyboard path

1. `onsapspace` on a focused item when not already dragging → create `_keyboardDragState`, add `ui5MiscUtilTablarCell--keyboardDragging` to source, fire `dragStart` (preventable), announce `TABLAR_A11Y_PICKED_UP`.
2. `onsapleft/right/up/down` while `_keyboardDragState` is set → move `indicatorCol/Row` one step, span-aware (the dragged item's footprint is respected). Re-run the same `action` resolver as mouse path, update indicator, announce `INDICATOR_MOVE/SWAP/BLOCKED`.
3. `onsapspace` with active state → fire `dropRequested`, commit on approval, fire `drop`, clear state, restore focus on the (possibly moved) dragged item.
4. `onsapescape` → fire `dragEnd` without drop, clear state, remove `--keyboardDragging`, return focus to source.
5. `focusout` when focus leaves AdvancedTablar root while dragging → cancel (equivalent to Escape).

### Commit helper

`_applyMoveOrSwap(dragged, targetCol, targetRow, occupyingItems, action)`:

- `"move"` → `dragged.setColumn(targetCol); dragged.setRow(targetRow);`
- `"swap"` → plus `occupyingItems[0].setColumn(dragged.getColumn()); occupyingItems[0].setRow(dragged.getRow());`
- Returns `{ success: true, reason: "Moved"|"Swapped" }`, or `{ success: false, reason }` for early-exits.

### Explicitly not implemented

FLIP capture, pending FLIP runner, `_shouldAnimateSwap`, `prefers-reduced-motion` / `ControlBehavior.getAnimationMode` plumbing, NearestFit fallback on blocked, swap-destination preview indicator, debug grid overlay.

## Accessibility & non-drag keyboard navigation

- Root: `role="grid"`, `aria-colcount`, `aria-rowcount`, `aria-labelledby`.
- Cells: `role="gridcell"`, roving `tabindex`.
- `TablarFocusDelegate extends ItemNavigation`: inherits `onfocusin` for roving; no-ops `onsapleft/right/up/down/home/end` so span-aware handlers on `Tablar` are authoritative.
- `_navigateDirection(dx, dy)`: span-aware grid walk, ported from current AdvancedTablar with rotation removed. `Home` / `End` jump first/last item in DOM order.
- `InvisibleMessage` announcements with `TABLAR_A11Y_*` i18n keys.

## Theming / CSS

**File:** `packages/lib/src/gridvis/tablar/themes/base/Tablar.less`

### Module-level CSS custom properties (consumer-overridable)

- `--ui5MiscUtilTablar-background`: default transparent. Tablar ships no pegboard gradient; the "plainer" look is the default. Consumers can set this to any `background` value to restore a textured look.
- `--ui5MiscUtilTablar-borderColor`: `var(--sapGroup_ContentBorderColor)`.
- `--ui5MiscUtilTablar-borderWidth`: `1px`.
- `--ui5MiscUtilTablar-borderRadius`: `var(--sapElement_BorderCornerRadius)`.
- `--ui5MiscUtilTablar-padding`: `0.25rem`.
- `--ui5MiscUtilTablar-width`: unset; set to `fit-content` to make the container hug the grid.
- `--ui5MiscUtilTablar-height`: unset.
- `--ui5MiscUtilTablarCell-borderRadius`: `var(--sapElement_BorderCornerRadius)`.

### CSS classes

- `.ui5MiscUtilTablar` (+ `--fitWidth` / `--fitHeight` modifiers for `fit-content` track wrap)
- `.ui5MiscUtilTablarCell` + `.ui5MiscUtilTablarCell--{state}`: built-in CSS only for the four `sap.ui.core.ValueState` values (`success`, `error`, `warning`, `information`). Any other `state` string = consumer-defined, no library CSS (matches AdvancedTablar / BinVis state-styling contract).
- `.ui5MiscUtilTablarCell--keyboardDragging`: opacity + dashed border on source during keyboard drag.
- `.ui5MiscUtilTablarCell__title`, `.ui5MiscUtilTablarCell__subtitle`
- `.ui5MiscUtilTablarDropIndicator` (+ `--valid`, `--swap`, `--blocked`)
- `.ui5MiscUtilTablarIndicatorGrid`

### Not present

`ui5MiscUtilTablarSwapDestination`, `ui5MiscUtilTablarDebugGrid`, `ui5MiscUtilTablarGridCell`, any CSS transition/animation on cell positions.

## Testing

**Location:** `packages/lib/test/qunit/gridvis/tablar/`

- **`Tablar.qunit.ts`**: control tests:
    - Property round-trip for all 10 properties; aggregation round-trip; association merges into `aria-labelledby`.
    - Renders `role="grid"` / `role="gridcell"` with correct `aria-*count`; inline `grid-column` / `grid-row` match `column/row/span`.
    - `press` fires with `{column, row, item|undefined}` for both item and empty-cell clicks.
    - **Mouse DnD paths:** `dragStart` preventable; indicator shows `--valid`/`--swap`/`--blocked` per state; `dropFilter` veto works; `dropRequested` preventable; `drop` payload correct; auto-update mutates `column/row` on success; swap exchanges positions; out-of-bounds drop = blocked; `drop` fires with `result.success=false` when blocked.
    - **Keyboard DnD paths:** `Space` pickup sets state + announces; arrows move indicator and resolve action; `Space` commits; `Escape` cancels; `focusout` cancels.
    - **Navigation (non-drag):** arrow keys move focus across items span-aware; `Home`/`End` jump first/last; focus survives re-render.
    - **Lifecycle:** `AbortController` aborts listeners on re-render: simulate event after invalidate, assert handler does not double-fire.
- **`TablarItem.qunit.ts`**: property round-trip, default aggregation.
- **`TablarGridHelper.qunit.ts`**: unit tests for the four exported helpers.

Follow the repo's internals-cast pattern for reaching private methods. Register tests in the `wdio-qunit.conf.ts` `tests` array and `testsuite.qunit.ts` manifest.

## Demo app

New route in `packages/demo-app`:

- `manifest.json`: route `"gridvis-tablar"` → target `"gridvisTablar"`
- View: `GridvisTablar.view.xml`, controller `GridvisTablar.controller.ts`
- Side-nav entry alongside the existing `gridvis-advancedtablar` entry.

Toolbar (pared-down AdvancedTablar playground):

- Scenario presets (Fluid, Pegboard, FluidInFixed, FixedInFixed, Overflow, AutoCells, Large 10×10)
- Item layout presets (Default, States, Sparse, Full 3×3, Spanning, Content)
- Reset button
- Grid topology: Cols, Rows
- Sizing: Cell Width, Cell Height, Gap, Container Width/Height
- Corner style: Round/Sharp (CSS override)
- DnD toggles: `dragDropEnabled`, `dropSwapEnabled`
- Item-list editor (column/row/spans/title/subtitle/state/indicatorLabel)

Not in the demo: rotation select, placement-mode select, `showSwapDestination` toggle, `showGrid` toggle.

## Docs

- `packages/lib/README.md`: new section "Choosing between `AdvancedTablar` and `Tablar`" with heuristic (no rotation + no animation + no NearestFit → `Tablar`; else `AdvancedTablar`) and an API block mirroring the existing AdvancedTablar block. Module map at the top gains `gridvis/tablar/`.
- No changes to existing `AdvancedTablar` docs.

## Acceptance criteria (from issue #38)

- [ ] `Tablar` renders a CSS Grid with items; supports mouse and keyboard drag-and-drop with Move/Swap/Blocked drop indicator.
- [ ] `press`, `dragStart`, `dragEnd`, `dropRequested`, `drop` fire with documented payloads.
- [ ] TypeScript API surface matches the locked list above.
- [ ] `apiVersion: 4` renderer, `AbortController` listener lifecycle, CSS custom-property theming, `minmax(0, …)` track wrap, smart-default container sizing.
- [ ] `oxlint` / `oxfmt` / `ui5lint` clean; `typecheck` passes.
- [ ] Full QUnit suite covering both mouse and keyboard drag paths.
- [ ] Demo route `#/gridvis-tablar` reachable and interactive.
- [ ] `README.md` decision section added.
- [ ] No changes to `gridvis/advancedtablar/`.
