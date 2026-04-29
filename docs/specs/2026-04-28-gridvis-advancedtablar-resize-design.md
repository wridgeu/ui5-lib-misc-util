---
status: implemented
date: 2026-04-28
shipped_in: "#85"
issues: [58, 45]
---

# gridvis: user-driven resize on AdvancedTablar

**Author:** Marco Beier
**Target release:** 0.1.0

## Summary

Add a user-driven resize gesture to `AdvancedTablar`. Pointer users grab a corner grip on a focused or hovered cell and drag to grow or shrink the item's `columnSpan` and `rowSpan`. Keyboard users toggle a resize mode with Shift+Space and adjust spans with arrow keys. Resize is gated by a control-level master switch (`resizeEnabled`) and an item-level opt-out (`resizable`). Locked items never resize, and any collision with another item or with the grid edge blocks the gesture.

The feature reuses existing engine helpers (`checkPlacement`, `findNearestFreePosition`) for placement validation and the existing drop-indicator overlay for visual feedback. No displacement of neighbours: resize is a pure grow-into-empty-space gesture. Two new events (`resizeRequested`, `resize`) mirror the existing `dropRequested` / `drop` contract.

Scope is `AdvancedTablar` only. `Tablar` parity is explicitly out of scope and tracked separately if a consumer asks for it.

## Motivation

Issue #58 captures the request: today every span change on `AdvancedTablarItem` arrives through programmatic setters (`setColumnSpan`, `setRowSpan`). A consumer building an EWM-style HU layout, a dashboard composer, or a warehouse slot editor needs the user to be able to grow and shrink cells in place, not only move them.

Issue #45 candidate 3 (`resizable: boolean` per-item flag) has been parked behind this feature; without a resize gesture the flag has no behaviour to gate. This spec lands both at once.

The gesture also closes a usability gap with mature grid libraries (react-grid-layout, gridstack, Excel) that ship corner-grip resize as table stakes.

## Scope decisions

- **AdvancedTablar only.** No Tablar parity. The gesture, the property surface, and the demo recipe live in `packages/lib/src/gridvis/advancedtablar/` and `packages/demo-app/webapp/.../views/advancedtablar/`.
- **Two-level gating.** Control-level `resizeEnabled` (default `false`) is the master switch; per-item `resizable` (default `true`) opts an item out once the feature is on. Effective resize requires `resizeEnabled === true && item.getResizable() === true && !item.getLocked()`. Locked beats resizable.
- **No displacement.** Resize never displaces neighbours. Any collision with an existing item, or with a locked item, or with the grid edge, blocks the gesture. The indicator turns blocked; the user releases without a commit; no event fires. `placementMode` is irrelevant for resize because there is no second-step search to perform.
- **Hard 1x1 floor, no per-item min or max.** The library refuses to shrink below 1 column or 1 row. Per-item `minColumnSpan` / `maxColumnSpan` properties are explicitly out of scope; consumers needing tighter bounds clamp via `resizeRequested.preventDefault()`.
- **Reuse `dragDropAutoUpdate`.** The same flag governs whether the control writes the new spans after a successful resize. Consumers with two-way bindings to a model already set this to `false` for drag; it now also covers resize.
- **Reuse the drop indicator overlay.** Resize uses the same valid / blocked overlay states the drop path already paints. No swap state, no separate `_resizeIndicator` element.
- **No new enums.** Pointer vs keyboard is a single boolean (the master switch); axis-lock is a Shift modifier in pointer mode and a non-issue in keyboard mode (one axis per arrow press).
- **Bottom-right anchor.** Both the corner grip (pointer) and arrow-key growth (keyboard) anchor at the item's logical top-left. Spans grow toward the bottom-right; the item's `column` and `row` never change during resize. Top-left growth is left to consumers (write `column` / `row` from a `resize` handler if needed).

## Public API

### AdvancedTablar properties

| Property        | Type      | Default | Group      | Notes                                                                                                                                                                                    |
| --------------- | --------- | ------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resizeEnabled` | `boolean` | `false` | `Behavior` | Master switch. When `false`, no corner grip is rendered, the keyboard resize mode cannot be entered, and `AdvancedTablarItem.resizable` is irrelevant. Symmetric with `dragDropEnabled`. |

### AdvancedTablar events

```ts
resizeRequested: {
  allowPreventDefault: true,
  parameters: {
    item: AdvancedTablarItem,
    oldColumnSpan: int,
    oldRowSpan: int,
    newColumnSpan: int,
    newRowSpan: int,
    /** Native pointer event for pointer commits; `undefined` for keyboard commits. */
    browserEvent: object,
  }
}

resize: {
  parameters: {
    item: AdvancedTablarItem,
    oldColumnSpan: int,
    oldRowSpan: int,
    newColumnSpan: int,
    newRowSpan: int,
    browserEvent: object,
  }
}
```

Firing semantics:

- `resizeRequested` fires only on a valid commit. The proposed footprint fits the grid, hits no other item, and respects the 1x1 floor. Blocked attempts never reach this event; the gesture aborts at the indicator stage.
- `preventDefault()` on `resizeRequested` denies the commit. As with `dropRequested`, the prevent-default flag is evaluated synchronously when the handler returns; calling `preventDefault()` after `await` will not deny the commit. Consumers needing async permission checks must resolve them before the gesture commits (typically by gating the gesture entirely via `resizable`).
- `resize` fires after a commit, whether or not the control auto-applied the new spans. Consumers wired to a model write spans from this handler when `dragDropAutoUpdate` is `false`.

### AdvancedTablarItem properties

| Property    | Type      | Default | Group      | Notes                                                                                                                                                                                                         |
| ----------- | --------- | ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resizable` | `boolean` | `true`  | `Behavior` | Per-item opt-out once `resizeEnabled` is on. Setting `false` hides the corner grip on this cell and makes it ignore the keyboard resize toggle. `locked: true` overrides this to `false` regardless of value. |

The default mirrors how `locked` interacts with `dragDropEnabled`: the master switch decides whether the feature exists at all, the per-item flag decides whether a particular cell participates, and the default is "participates". Consumers who want item-by-item opt-in flip the flag where needed.

### Public engine helpers

No new public helpers. The implementation reuses:

- `AdvancedTablar#checkPlacement(column, row, columnSpan, rowSpan, excludeId)` to validate a proposed footprint.
- `AdvancedTablar#findNearestFreePosition(...)` is **not** used during resize because the gesture never displaces.

`item.getEffectiveSpans()` continues to handle item-level rotation when the resize logic translates between pointer-physical axes and stored logical spans (see Rotation interaction below).

## Behaviour

### Effective gating

A cell is resizable at gesture-time when all of the following are true:

```
control.getResizeEnabled() === true
&& item.getResizable() === true
&& item.getLocked() === false
```

`locked` always wins over `resizable`. Per Issue #45 candidate 3 framing, `locked` opts an item out of every mutation gesture; `resizable` is a finer-grained dial below `locked`.

### Pointer drag (corner grip)

- The grip is rendered at the visual bottom-right of every cell that satisfies the gating condition above. The grip is visible on hover and on `:focus-visible`; it is hidden otherwise so untouched grids do not pick up additional visual chrome.
- Pointer-down on the grip starts a resize gesture and stops the event from propagating to the cell-press path. Pointer-down anywhere else on the cell continues to start a drag (when `dragDropEnabled`) or fire `press` (otherwise), unchanged.
- During the drag the control updates the existing drop-indicator overlay each pointer-move:
    - Compute the proposed `(columnSpan, rowSpan)` from the pointer's current cell mapped against the item's anchor cell. The anchor cell is the item's logical `(column, row)` translated to physical coordinates by the control's `rotation` if needed.
    - If Shift is held, snap the proposed spans to the dominant axis: whichever of `dCol = newColSpan - oldColSpan` and `dRow = newRowSpan - oldRowSpan` has the greater absolute value wins; the other axis stays at the old span.
    - Clamp to `>= 1` on each axis.
    - Call `checkPlacement(column, row, proposedColSpan, proposedRowSpan, item.getId())`. If `fits`, the indicator paints valid; otherwise blocked.
- Pointer-up:
    - If the latest indicator state is valid and `(newColSpan, newRowSpan) !== (oldColSpan, oldRowSpan)`, fire `resizeRequested`. If not prevented, write spans (when `dragDropAutoUpdate`), fire `resize`.
    - If blocked, or unchanged, no event fires.
- Pointer cancel (Escape, page hidden, drag interrupted): no commit, no event. The indicator is cleared, the cell returns to its rendered spans.

### Keyboard mode

- A focused cell that satisfies the gating condition can enter resize mode with Shift+Space.
- In resize mode:
    - Right arrow grows `columnSpan` by 1 (logical, not physical, matching the existing `onsapright` behaviour during drag).
    - Left arrow shrinks `columnSpan` by 1, clamped to 1.
    - Down arrow grows `rowSpan` by 1.
    - Up arrow shrinks `rowSpan` by 1, clamped to 1.
    - Each arrow press calls `checkPlacement`. If the result is blocked, the proposed change is rejected and the indicator state flashes blocked for one tick (the announcer announces "Resize blocked"); the previous valid state is preserved.
    - `R` is ignored in resize mode (rotation and resize are separate gestures).
    - Space commits, Escape cancels. Both follow the same commit / no-commit logic as pointer-up.
- Resize mode and the existing keyboard drag mode are mutually exclusive: entering resize cancels any active drag, and vice versa. Setters that already cancel keyboard drag (`setColumns`, `setRows`, `setRotation`) cancel keyboard resize as well.

### Rotation interaction

Rotation is a pure rendering transform; logical `column`, `row`, `columnSpan`, `rowSpan` are unchanged at the data layer.

- **Pointer**: physical. The grip is always at the visual bottom-right; pointer-right always means "grow toward the right of the screen". Under control rotation 90 / 180 / 270, the control translates the screen-space delta into a logical-axis delta before computing proposed spans. Item-level rotation (`AdvancedTablarItem.rotation` of 90 or 270) is handled by translating the proposed visible spans back to logical spans via the same swap that `getEffectiveSpans` already performs.
- **Keyboard**: logical. Right arrow always grows `columnSpan` regardless of either rotation, matching the existing keyboard-drag pattern.
- Resize on rotated items is supported. The math is "compute proposed effective spans, validate via `checkPlacement`, write back logical spans". No special-case branching beyond the rotation translation already present in `_getSpansForRotation`.

### Indicator

The existing drop-indicator overlay (`_dropIndicator` / `_indicatorGrid`) is reused. Resize paints two states only:

- `valid`: the proposed footprint fits.
- `blocked`: the proposed footprint hits another item, a locked item, or the grid edge.

There is no `swap` state during resize because resize never displaces. The existing CSS classes apply unchanged.

### Auto-update

`dragDropAutoUpdate: true` (default): on a successful commit, the control calls `setColumnSpan` / `setRowSpan` on the item before firing `resize`.

`dragDropAutoUpdate: false`: the control fires `resize` without writing spans. The consumer writes them from inside the handler, typically against a JSON or OData model bound to the item's `columnSpan` / `rowSpan` properties.

### Accessibility

- The corner grip is a presentational element; the gesture is initiated and announced through the same focused cell. The cell continues to carry `role=listitem` and the existing `aria-keyshortcuts="r"` attribute when `dragDropEnabled` is on.
- Resize mode entry, axis changes, blocked attempts, and commit are announced via the existing `InvisibleMessage` plumbing. Resource-bundle keys:
    - `ADVANCEDTABLAR_A11Y_RESIZE_ENTERED` ("Resizing {0}, {1} columns by {2} rows. Use arrows to resize, Space to confirm, Escape to cancel.")
    - `ADVANCEDTABLAR_A11Y_RESIZE_CHANGED` ("{0} columns by {1} rows.")
    - `ADVANCEDTABLAR_A11Y_RESIZE_BLOCKED` ("Resize blocked.")
    - `ADVANCEDTABLAR_A11Y_RESIZE_COMMITTED` ("Resized {0} to {1} columns by {2} rows.")
    - `ADVANCEDTABLAR_A11Y_RESIZE_CANCELLED` ("Resize cancelled.")
- The grip's hit target is at least 16x16 CSS pixels (matches the SAP Horizon hit-target target for affordances on touch). Hover and focus-visible visibility avoids cluttering keyboards-only users.

### Interaction with existing surface

- **`dropFilter`**: does not run during resize. The two paths are independent.
- **`dropSwapEnabled`, `swapMode`, `showSwapDestination`**: ignored during resize.
- **`dragDropEnabled`**: independent of `resizeEnabled`. A consumer can ship resize-only or drag-only or both.
- **`dragDropAutoUpdate`**: governs both gestures, as documented.
- **Item `press`**: continues to fire when the user clicks anywhere on the cell that is not the grip. The grip's pointer-down explicitly stops the press path.
- **Pending-FLIP captures**: resize does not animate via FLIP because the item is the one growing or shrinking; the item's bounding box is not relocating. The existing `_pendingFlip` map remains untouched by the resize path.

## Implementation outline

The control file (`AdvancedTablar.ts`) already organises by concern: metadata, lifecycle, drag-drop config, drag-over math, keyboard handlers, helper computations. Resize fits into the same shape:

1. **Metadata**: add `resizeEnabled` to `AdvancedTablar.metadata.properties`, the two new events to `AdvancedTablar.metadata.events`, and `resizable` to `AdvancedTablarItem.metadata.properties`. Run `npm run generate-interfaces` to regenerate the `*.gen.d.ts` files.
2. **State**: a single `_keyboardResizeState | undefined` field, parallel to `_keyboardDragState`, stored on the control instance and cleared in `init`, the same setters that already cancel keyboard drag (`setColumns`, `setRows`, `setRotation`), and on `onBeforeRendering` when the resized item becomes locked.
3. **Renderer**: `AdvancedTablarRenderer` writes the corner-grip element as a child of each cell that satisfies the gating condition, with class `ui5MiscUtilAdvancedTablarCell__resizeGrip`. CSS in `AdvancedTablar.less` styles the grip (visible on `:hover` of the cell and on `:focus-visible`, hidden otherwise) and provides the cursor (`nwse-resize` for free, `ew-resize` / `ns-resize` when Shift is held, handled via a state class added to the cell during the gesture).
4. **Pointer handling**: a private `_onResizePointerDown(event, item)` attached at `onAfterRendering` for cells that have a grip. The handler installs `pointermove` and `pointerup` listeners on the grid root (with the existing `_domListenerController` `AbortController` for cleanup), drives `_updateDropIndicator` per move, and either commits (firing `resizeRequested`) or aborts on release.
5. **Keyboard handling**: extend `onsapspace` to recognise Shift+Space as the resize toggle. While `_keyboardResizeState` is non-null, the existing `onsapleft` / `onsapright` / `onsapup` / `onsapdown` handlers already branch on `_keyboardDragState`; add a parallel branch for `_keyboardResizeState`. `onsapescape` already cancels keyboard drag; extend to cancel keyboard resize. `onkeydown` is the catch-all that prevents `r` and other shortcuts during resize mode.
6. **Validation**: a single private `_validateResize(item, newColSpan, newRowSpan)` that returns `{ fits, collidingItems }` from `checkPlacement`. Used by both pointer and keyboard paths.
7. **Commit**: a single private `_commitResize(item, newColSpan, newRowSpan, browserEvent)` that fires `resizeRequested`, respects the prevent-default, optionally writes spans (gated on `dragDropAutoUpdate`), fires `resize`, and announces success.
8. **Tests**: unit tests for `_validateResize` (helper-style, in `AdvancedTablarGridHelper.qunit.ts` if the validation is hoisted, otherwise in the AdvancedTablar suite). Integration tests using the existing internals-cast pattern: gating combinations, pointer-style commit (synthesized via `dispatchEvent`), keyboard commit, blocked attempts, rotation interaction, locked-neighbour blocking, `dragDropAutoUpdate: false` no-write contract.

The control file already exceeds 2500 lines; resize adds an estimated 300 lines of TS plus 60 lines of CSS plus interface regeneration. The structure mirrors the existing keyboard-drag and drag-over flows so reviewers familiar with one can read the other quickly.

## Tests

QUnit, run via `npm test`:

- **Gating matrix**: every combination of (`resizeEnabled` on / off) x (`resizable` true / false) x (`locked` true / false) produces the expected behaviour. Locked overrides resizable.
- **Pointer commit**: synthesised pointer-down on the grip plus pointer-move plus pointer-up commits the expected new spans. Free-axis and Shift-axis-lock variants each tested.
- **Keyboard commit**: Shift+Space enters resize mode, arrows mutate spans, Space commits, `resize` fires with the right payload.
- **Blocked attempts**: pointer and keyboard. Indicator turns blocked, no events fire, item retains old spans.
- **Locked-neighbour blocking**: a locked neighbour in the proposed footprint blocks the gesture.
- **`dragDropAutoUpdate: false`**: `resizeRequested` and `resize` fire with the right payload, the control does not call `setColumnSpan` / `setRowSpan`.
- **`preventDefault` on `resizeRequested`**: spans remain unchanged, `resize` does not fire.
- **Rotation**: control-level 90 / 180 / 270 and item-level 90 / 270 each produce correct logical spans after pointer and keyboard commits.
- **Interaction**: a cell in active keyboard drag cannot be resized; entering resize cancels the drag and vice versa.
- **Cleanup**: pointer cancel (Escape during pointer drag, document hidden) leaves no residual indicator and no orphan listeners.

A11y is covered by:

- An assertion that `InvisibleMessage` receives the expected resource-bundle keys at each transition (entered, changed, blocked, committed, cancelled). The messaging plumbing already exercised for keyboard drag is reused.
- A manual repro plan in the demo-app README's resize section: verify with a screen reader that the announcements are spoken at each step.

## Demo-app surface

Two touchpoints in `packages/demo-app`, both inside the existing AdvancedTablar playground view:

- **Existing AdvancedTablar demo view**: add a `resizeEnabled` checkbox to the existing settings panel, with an info button that opens a popover (matching the demo-app convention for the other settings popovers). The popover copy explains the gesture and mentions the per-item `resizable` toggle in the selected-item toolbar.
- **Item configuration toolbar**: extend the existing per-item toolbar with a `resizable` checkbox, alongside `locked` and any other per-item toggles already present.
- **Resize layout preset**: a new entry in the existing `Item layout` Select that loads a layout exercising the corners (control + item rotation, blocked-by-locked, per-item opt-out). The playground's existing settings (control rotation, dragDropAutoUpdate, etc.) drive the rest.

Documentation:

- `packages/demo-app/README.md`: new `## advancedtablar > resize` section pointing at the playground view, with the relevant configuration controls and the keyboard cheat sheet.
- `packages/lib/README.md`: the existing `### gridvis/advancedtablar` section gains a property table row for `resizeEnabled` and an item-property row for `resizable`, plus a callout pointer to the demo-app section.

## Out of scope

- **Tablar parity.** Tracked separately if a consumer needs it.
- **Per-item `minColumnSpan` / `maxColumnSpan` / `minRowSpan` / `maxRowSpan`.** Consumers clamp via `resizeRequested.preventDefault()` until concrete demand appears.
- **Top-left growth.** The gesture grows toward the bottom-right only. Consumers wanting top-left growth write `column` / `row` from a `resize` handler.
- **Resize that displaces neighbours.** Resize never displaces. A consumer wanting "grow and push" implements it themselves by listening to `resizeRequested` and calling `setColumn` / `setRow` on neighbours before allowing the commit.
- **A separate resize indicator overlay.** The drop indicator is reused; valid / blocked states cover what resize needs.
- **`resizeStart` event.** Gating is handled by `resizable` plus `locked`; a third event would mostly duplicate those checks.
- **Async `preventDefault`.** Same constraint as `dropRequested`: the prevent-default flag is read synchronously when the handler returns. Consumers needing async checks gate via `resizable` instead.

## Open questions

None at spec-write time. Outstanding decisions all resolved during brainstorming.
