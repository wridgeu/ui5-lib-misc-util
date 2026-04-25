---
status: implemented
date: 2026-04-17
issue: 39
follow_ups: [44, 45]
note: Collision helpers and locked items shipped. Follow-ups #44 (NearestFit for setters) and #45 (per-item DnD flags) are tracked separately.
---

# gridvis: collision-introspection helpers and locked items

**Scope:** `ui5.misc.util.gridvis.advancedtablar.AdvancedTablar`, `ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem`, `ui5.misc.util.gridvis.tablar.Tablar`, `ui5.misc.util.gridvis.tablar.TablarItem`

## Summary

Two additions to the `gridvis` controls:

1. A public, instance-level `checkPlacement(...)` method on both `AdvancedTablar` and `Tablar` that returns whether a proposed rectangle fits at a grid position and, if not, which existing items collide. The scan reuses the existing internal `checkCollision` helper; no new collision logic.
2. A `locked: boolean` property on `AdvancedTablarItem` and `TablarItem` that marks an item as immovable for drag-and-drop purposes: it cannot be picked up, cannot be dropped onto via swap, and cannot be chosen as a multi-item displacement target.

No render-time warning is emitted. Overlap caused by consumer code outside of drag-and-drop remains a valid runtime state, matching CSS Grid and every surveyed JS grid library.

## Motivation

`AdvancedTablar` and `Tablar` have well-defined collision semantics during drag-and-drop, built on the internal `checkCollision`, `findNearestFreePosition`, `_findSwapPosition`, and multi-item displacement routines. Collisions that arrive through other paths are not handled:

- Initial render with overlapping `items` aggregation entries.
- Programmatic `setColumn` / `setRow` / `setColumnSpan` / `setRowSpan` calls that land on top of other items.
- Consumer-driven resize flows where a user is allowed to grow an item beyond free space.

Today the library silently renders overlap, which is the correct floor: CSS Grid stacks in paint order, and every mature JS grid library surveyed (`react-grid-layout`, `gridstack.js`, `vue-grid-layout`, `angular-gridster2`, `muuri`, `sap.f.GridContainer`) does the same without throwing, without auto-resolving programmatic changes, and without logging. Consumers are the authority on placement validity because the data model is theirs.

What is missing is an ergonomic way for consumers to **ask** the control a validation question before committing a change. Today that requires either reading the internal `checkCollision` signature and reproducing its inputs, or consuming the `@internal` `AdvancedTablarGridHelper` module. Both are brittle. A small, stable public helper solves this cleanly.

The second addition, `locked`, is the declarative form of a pattern consumers already express today through `dragStart.preventDefault()` and `dropFilter`. The event paths cover "cannot be picked up" and "cannot be dropped at cell X", but do not cover "cannot be chosen as a displacement target by another drag's cascade." A `locked` property closes that gap and makes the common "this item is read-only by model state" case declarative and bindable.

## Prior art

Surveyed explicitly before this design:

| Library             | Overlap behavior                           | Public "fits?" helper                                          | Per-item lock                                             |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------- | --------------------------------------------------------- |
| react-grid-layout   | Silent; `compact()` cascades               | `collides`, `getFirstCollision`, `getAllCollisions` in `utils` | `static: true`                                            |
| gridstack.js        | Silent; `_fixCollisions()` cascades on add | `isAreaEmpty`, `collide`, `collideAll`                         | `locked: true`, `noMove`, `noResize`                      |
| vue-grid-layout     | Silent (inherits RGL)                      | Ports RGL helpers                                              | `static: true`                                            |
| angular-gridster2   | Silent; push/swap/compact                  | `checkCollision`, `findItemWithItem`                           | per-item layout flags, `allowMultiLayer` for overlap mode |
| muuri               | N/A (no coordinates)                       | N/A                                                            | N/A                                                       |
| sap.f.GridContainer | N/A (auto-flow only)                       | N/A                                                            | N/A                                                       |
| Raw CSS Grid        | Silent stack                               | N/A                                                            | N/A                                                       |

Consistent across the field: no library throws on overlap, no library emits a console warning for it, and every coordinate-based library ships at least one `isAreaEmpty` / `collides` helper. The `static` / `locked` per-item flag is also consistent across coordinate-based libraries.

## Public API

### `checkPlacement` (instance method)

Added to both `AdvancedTablar` and `Tablar`. Signature:

```ts
// AdvancedTablar
checkPlacement(
    column: int,
    row: int,
    columnSpan: int,
    rowSpan: int,
    excludeId?: string,
): { fits: boolean; collidingItems: AdvancedTablarItem[] };

// Tablar
checkPlacement(
    column: int,
    row: int,
    columnSpan: int,
    rowSpan: int,
    excludeId?: string,
): { fits: boolean; collidingItems: TablarItem[] };
```

Semantics:

- Coordinates are 1-based logical grid coordinates, the same space `AdvancedTablarItem.getColumn()` / `getRow()` report. Rotation is not applied, because the control's rotation is a rendering transform that does not change which logical cells items occupy.
- `excludeId` is the id of an item to ignore during the scan, typically the item the consumer is about to move or resize (so it does not collide with itself). Pass `myItem.getId()`.
- Returns `{ fits: true, collidingItems: [] }` when the rectangle is free.
- Returns `{ fits: false, collidingItems: [...] }` listing the existing items the rectangle would overlap.
- Returns `{ fits: false, collidingItems: [] }` when the rectangle is out of bounds (column less than 1, row less than 1, or the rectangle exceeds the grid's `columns` / `rows`).
- Read-only. Calling `checkPlacement` never modifies the control or its items.

The method reads the control's current grid state (`columns`, `rows`, current items aggregation). No caching; every call is a fresh scan. Cost is O(n) in the number of items, matching what DnD already does per pointer move, so there is no performance concern for realistic grid sizes.

### `locked` (item property)

Added to both `AdvancedTablarItem` and `TablarItem`:

```xml
<AdvancedTablarItem locked="true" column="1" row="1" .../>
<TablarItem locked="{/items/0/readonly}" .../>
```

- Type: `boolean`, default `false`, bindable.
- Group: `"Behavior"`.

Semantics (see the behavior matrix below for the exact per-control application).

### Documentation delta

- `AdvancedTablarItem` / `TablarItem` JSDoc on `locked` describes all behavioral consequences.
- `AdvancedTablar` / `Tablar` JSDoc on the `dragStart` event is amended: "Not fired for items with `locked: true`. Use the `locked` property for per-item lock semantics; it is bindable and covers swap and displacement cases that event-level filtering cannot express."
- `packages/lib/README.md` gains a new **"Placement contract"** section covering:
    - Silent-stack as the deliberate floor, with a one-sentence justification referencing CSS Grid and the broader JS grid library convention.
    - `checkPlacement` signature, usage example for consumer-driven resize validation.
    - `locked` property, behavior table, CSS class hook, example stylesheet snippet (`cursor: not-allowed`, optional `::after` padlock pseudo-element, recommendation to theme via `--sap*` tokens when available).

## `locked` behavior matrix

| Behavior                                                             | AdvancedTablar                                                                                                                                                                     | Tablar                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Mouse or keyboard drag attempt on a locked item                      | `dragStart` does not fire; drag never starts. No event is visible to the consumer.                                                                                                 | Same.                                        |
| Swap-mode drop target is a locked item                               | Resolved action becomes `"blocked"`; drop indicator shows the blocked state; `drop` event fires with `success: false, reason: "Blocked"`.                                          | Same.                                        |
| Multi-item displacement chain would relocate a locked item           | Locked items are treated as immovable blockers in `findMultiItemDisplacement`. If the chain can route around them the drop succeeds; otherwise the action resolves as `"blocked"`. | N/A (Tablar has no multi-item displacement). |
| `setLocked(true)` called during a pending keyboard drag of that item | The drag is cancelled and `dragEnd` fires. Parallels how `setDragDropEnabled(false)` already cancels pending keyboard drags.                                                       | Same.                                        |
| `press` event on a locked item                                       | Still fires. "Locked" means locked from DnD participation, not "disabled".                                                                                                         | Same.                                        |
| CSS class on rendered item DOM when `locked === true`                | `ui5MiscUtilAdvancedTablarItem--locked` is added to the item's root element.                                                                                                       | `ui5MiscUtilTablarItem--locked`.             |
| Default styles for the `--locked` class                              | None shipped by the library. Matches the library's state styling contract, which ships defaults only for the four `sap.ui.core.ValueState` values.                                 | Same.                                        |

## Implementation outline

### `checkPlacement`

Both controls wrap the existing grid-helper function that underpins DnD resolution:

- `AdvancedTablar.checkPlacement(...)` calls `AdvancedTablarGridHelper.checkCollision(column, row, columnSpan, rowSpan, this.getColumns(), this.getRows(), this.getItems(), excludeId)` and maps `occupyingItems` to `collidingItems` in the returned object.
- `Tablar.checkPlacement(...)` does the same against `TablarGridHelper.checkCollision`.

No new algorithmic logic is introduced. `checkCollision` already performs the AABB-style overlap test and the in-bounds check. The public method is a thin adapter that binds the control's current state to the helper's parameters.

### `locked` wiring

**AdvancedTablarItem / TablarItem:** new metadata entry for the `locked` property and the generated getter/setter. Renderer adds the `ui5MiscUtilAdvancedTablarItem--locked` (respectively `ui5MiscUtilTablarItem--locked`) CSS class when the value is true. `locked` setter invalidates the item (standard UI5 property behavior), which triggers a re-render and picks up the class change.

**AdvancedTablar:**

1. Mouse drag (DragInfo's `dragStart`): at the top of the handler, if the source item's `getLocked()` returns true, call `event.preventDefault()` and return before firing AdvancedTablar's own `dragStart` event. UI5 cancels the drag based on the `preventDefault()` call; skipping our custom event dispatch keeps the lock silent to consumers.
2. Keyboard pickup (Space on a focused item): the handler checks `getLocked()` with the same short-circuit semantics before any drag state is initialized. Keyboard pickup is a separate entry point from the mouse path.
3. Swap target resolution: when the candidate swap target is a locked item, the resolver treats the swap as unavailable. In `_findSwapPosition` this is a top-level `occItem.getLocked()` check that returns `null`, which propagates to `"blocked"` in the caller.
4. Multi-item displacement (`findMultiItemDisplacement` in `AdvancedTablarGridHelper`): when enumerating candidate relays, skip any item whose `getLocked()` returns true. Locked items become immovable blockers alongside out-of-bounds rectangles. This is the only change that touches a shared helper rather than the control; it reuses the helper's existing filter pattern.
5. `setLocked(true)` on an item that is currently the source of a pending keyboard drag: the item invalidates through the standard UI5 property-setter path, which runs `AdvancedTablar.onBeforeRendering`. If the keyboard drag state's source matches the invalidated item and that item is now locked, the drag is cancelled and `dragEnd` fires. The existing `setDragDropEnabled(false)` cancellation path is the template.

**Tablar:**

1. Mouse drag (`_onDragStart`): same lock check and silent-preventDefault pattern as AdvancedTablar.
2. Keyboard pickup: same `getLocked()` short-circuit.
3. Swap resolution in `_resolveDropAction`: when the swap target's `getLocked()` returns true, the action resolves to `"blocked"`.
4. Keyboard-drag cancellation on `setLocked(true)` during a pending drag, mirroring AdvancedTablar.

### Invariants

- `checkPlacement` is read-only. No path through the method invalidates the control, mutates items, or triggers a re-render.
- `locked` does not affect rendering position or span. A locked item renders at exactly the `column`, `row`, `columnSpan`, `rowSpan` the consumer set, identical to an unlocked item.
- `locked` does not affect the `items` aggregation lifecycle. Locked items can be added, removed, destroyed, and rebound through normal UI5 aggregation operations.
- Setting `locked: true` on an item never auto-cancels a mouse drag in progress. Mouse drags are ephemeral state owned by the browser and `DragInfo`; interrupting them mid-gesture is more surprising than letting them complete. Keyboard drags are explicit, multi-step, and already cancellable via other property changes, so they do get cancelled on `setLocked(true)`.

## Testing

### `checkPlacement`

New QUnit tests in `gridvis/advancedtablar/AdvancedTablar.qunit.ts` and `gridvis/tablar/Tablar.qunit.ts`:

- Empty grid: every rectangle fits.
- `excludeId` matches an item currently at the target: reports as fitting.
- Single-item collision: reports the colliding item.
- Multi-item collision: reports all colliding items.
- Out-of-bounds (column < 1, row < 1, rectangle exceeds `columns` / `rows`): `{ fits: false, collidingItems: [] }`.
- Large spans that fit exactly inside the grid with no siblings.
- Rotation-invariance for `AdvancedTablar`: identical logical coordinates return identical results across all four rotation values.
- Method never mutates: item positions, spans, and ids before/after a call are deep-equal.

### `locked` regression

No new test code; the existing DnD suites for both controls are asserted to pass unchanged with zero items marked `locked`. The regression guarantee is: default value is `false`, and `false` means "behaves exactly like today."

### `locked` new behaviors

New QUnit tests in the same files:

- Mouse drag on a locked item: no `dragStart`, no `dragEnd`, item position unchanged.
- Keyboard pickup on a locked item: no `dragStart`, item stays focused.
- Swap-mode drop onto a locked item: resolved action is `"blocked"`, `drop` fires with `success: false, reason: "Blocked"`.
- Locked item covered only via `locked=true` (no `dropFilter`, no `dropRequested` handler) still blocks correctly.
- `setLocked(true)` during a pending keyboard drag of that item: drag cancelled, `dragEnd` fires, item returns to its source position.
- `setLocked(false)` afterward: mouse and keyboard drag both work again.
- `press` event still fires on a locked item.
- Rendered item DOM carries the expected CSS class when locked, and drops it when unlocked.

For `AdvancedTablar` specifically:

- Multi-item displacement routes around a locked item when a valid route exists.
- Multi-item displacement resolves to `"blocked"` when the only viable chain would relocate a locked item.
- The axis-bias scoring in `findMultiItemDisplacement` still prefers axis-aligned candidates when locked items are present, not just whatever-works.

### Demo app

Both `gridvis` demo pages gain a "Locked" checkbox in each item's toolbar / selection panel, bound to a new `locked` JSON model field. The demo's own stylesheet ships `cursor: not-allowed` and a small `::after` padlock pseudo-element for the `--locked` class, so the feature is visually obvious when tried manually. The library itself ships no default styles for the class.

## Non-goals

Explicitly out of scope. Each of the following was considered and rejected or deferred:

- **Render-time `Log.warning` on overlap.** No surveyed library does this. Overlap is declared intent in coordinate-based grids. Deferred: no issue, unlikely to revisit.
- **`allowOverlap` container flag.** Has no load-bearing meaning in `gridvis` because there is no always-on auto-resolver to disable. Rendering is already silent stack. Deferred: no issue.
- **`NearestFit` extending to setter-driven position changes.** Silently changing setter arguments is a footgun with no industry precedent. Tracked as #44.
- **Additional per-item DnD flags** (`draggableHandle`, `resizable`, split `draggable` vs `displaceable`, `swappable`). Each either duplicates `locked` or depends on a feature not yet scoped. Tracked as #45.

## Compatibility

No breaking changes. Default `locked: false` preserves every existing behavior. `checkPlacement` is additive. Public API surface grows by one instance method per control and one property per item class.

Consumption modes from `packages/lib/README.md` are unaffected. The required post-1.118 UI5 APIs do not change; `checkCollision` is a pure function that does not depend on runtime UI5 APIs beyond what `AdvancedTablar` already requires.
