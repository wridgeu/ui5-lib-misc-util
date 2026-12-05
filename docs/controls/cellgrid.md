> [Docs](../README.md) › [Controls](README.md) › `spatial/cellgrid`

# spatial/cellgrid

> Narrative guide & contracts below. Full generated API reference (properties, aggregations, associations, events, methods): [`CellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/cellgrid/CellGrid) · [`CellGridItem`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/cellgrid/CellGridItem). For consumer recipes (standard bound grid, rotation-aware custom content via `CustomData`, `dropFilter` for position rules, the `cellWidth="auto"` + DnD gotcha) see [Recipes: spatial/cellgrid](../recipes/gridvis-cellgrid.md).

CSS Grid-based control for visualizing items positioned on a grid. Supports arbitrary dimensions, cell spanning, rotation (0/90/180/270), drag-and-drop with position swapping, and click-to-cell mapping. Pointer paths honor RTL: empty-cell press, mouse drag-and-drop and grip resize map column 1 to the right edge, and a grip resize grows toward the left.

In warehouse terms it models a tray, shelf board (German _Tablar_), rack level or pallet footprint; see [Vocabulary](./README.md#vocabulary) for the full mapping.

> For compartmentalized-container visualization with no item rearrangement, see [`spatial/compartmentgrid`](./compartmentgrid.md). For rotation math, `NearestFit` / displacement planning, and helper APIs, see [`CellGrid` Mechanics & Helpers](../architecture/cellgrid-mechanics.md).

```xml
<cellgrid:CellGrid
  columns="4" rows="3"
  cellHeight="5rem" gap="0.25rem"
  rotation="0"
  dragDropEnabled="true"
  swapMode="Single"
  placementMode="NearestFit"
  press=".onCellPress"
  drop=".onCellDrop"
  items="{/items}">
  <cellgrid:CellGridItem
    key="{key}"
    column="{column}" row="{row}"
    columnSpan="{columnSpan}" rowSpan="{rowSpan}"
    title="{title}" subtitle="{subtitle}"
    state="{state}" />
</cellgrid:CellGrid>
```

## Cell sizing

The default `cellWidth` is `"1fr"`, which distributes available space equally across all columns. Other valid values include fixed sizes (`"5rem"`, `"100px"`) or `"auto"` (sizes to content).

## Outer shell header

`CellGrid` renders as three nested layers, each with a single responsibility. Pick the layer that matches the style you want to change:

```text
.ui5MiscUtilCellGrid              outer layout wrapper (flex column)
  .ui5MiscUtilCellGrid__header    (optional) title + subtitle above the shell
  .ui5MiscUtilCellGrid__shell     bordered chrome (border, background, padding, border-radius, accent variant)
    .ui5MiscUtilCellGrid__grid    CSS Grid with cells, debug overlay, indicator overlay
```

`getDomRef()` returns the outer wrapper. Layout / sizing concerns (width, height, outer `class`, flex context) attach there. Visual chrome concerns (background, border, padding, border-radius) attach to `__shell`. Grid mechanics (track sizes, gap, computed layout) attach to `__grid`; internal code reaches it via the private helper `_getGridDomRef()`.

The header above the shell is driven by one of two paths:

- **Property-driven:** set `title` / `subtitle` / `headerTextAlign`. A header element is suppressed only when both `title` and `subtitle` are empty (and the `header` aggregation is empty); otherwise the header renders above the shell.
- **Aggregation-driven:** fill the `header` aggregation with any controls (`sap.m.Title`, `sap.m.ObjectStatus`, icons, etc.). When non-empty it wins over the property path.

Accessibility: the `__shell` is promoted to `role=region` only when at least one accessible-name source is present (`title`, `subtitle`, the `header` aggregation, the `ariaLabelledBy` association, or a `sap.m.Label` whose `labelFor` targets the control; its id is merged into `aria-labelledby`). Without any source, the shell renders as a plain `div` (an unnamed `region` landmark is an ARIA 1.2 violation that screen readers drop from the landmarks list). When `role=region` is emitted, `aria-labelledby` points at the internal header id and appends any `ariaLabelledBy` ids the consumer supplied. Aggregation children must contribute to the accessible name (visible text, `tooltip`, `alt`); a header aggregation filled with only decorative icons produces an empty region name.

The `__grid` inside the shell is a `role=list`; each item cell is a `role=listitem` with `aria-posinset` / `aria-setsize`. This matches `sap.f.GridContainer` and the APG list pattern; the APG grid pattern does not model spanning items in a free-form CSS Grid layout.

The accent variants (`accent="Grey" | "Blue" | "Red" | "White" | "None"`) live on the shell: the class is `.ui5MiscUtilCellGrid__shell--accent-{variant}` with the variant lowercased (e.g. `--accent-grey`).

## Keyboard shortcuts

| Key                                                                                      | Context                                     | Action                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| <kbd>Tab</kbd>                                                                           | Grid                                        | Moves focus into the grid onto the active roving tab stop.                                                                                                                                             |
| <kbd>ArrowUp</kbd> / <kbd>ArrowDown</kbd> / <kbd>ArrowLeft</kbd> / <kbd>ArrowRight</kbd> | Focused / dragging / resizing               | Moves focus between items (including entering or leaving nested frames), moves the drop indicator during keyboard drag, or moves the cell's free edges during keyboard resize.                         |
| <kbd>Home</kbd> / <kbd>End</kbd>                                                         | Focused                                     | Moves focus to the first or last visible root-frame item (also jumps back to the root frame from a nested cell; ignored while dragging or resizing).                                                   |
| <kbd>Enter</kbd>                                                                         | Focused                                     | Activates the focused item (fires `press`).                                                                                                                                                            |
| <kbd>Space</kbd>                                                                         | Focused / dragging / resizing               | Picks up the focused movable item to start a keyboard drag (when `dragDropEnabled="true"`), activates the focused item (when `dragDropEnabled="false"`), or commits an active keyboard drag or resize. |
| <kbd>R</kbd>                                                                             | Focused / dragging (`rotateEnabled="true"`) | Rotates the focused rotatable item 90 degrees clockwise, or previews a tentative rotation during an active keyboard drag.                                                                              |
| <kbd>Shift</kbd> + <kbd>Space</kbd>                                                      | Focused / resizing (`resizeEnabled="true"`) | Enters keyboard resize mode on the focused resizable cell, or commits when already resizing.                                                                                                           |
| <kbd>Enter</kbd> / <kbd>PageDown</kbd>                                                   | Dragging over a container                   | Steps the drop indicator into the container's inner frame (`action: "Nest"`).                                                                                                                          |
| <kbd>Backspace</kbd> / <kbd>PageUp</kbd>                                                 | Dragging in an inner frame                  | Steps the drop indicator back out to the enclosing parent frame (`action: "Unnest"` at root).                                                                                                          |
| <kbd>Escape</kbd>                                                                        | Dragging / resizing / tap-move              | Cancels the active gesture and restores focus without closing an enclosing dialog.                                                                                                                     |

## Item rotation

Each `CellGridItem` has a `rotation` property (0, 90, 180, 270) that swaps its `columnSpan` and `rowSpan` at 90/270 degrees. The item content stays upright; only the grid footprint changes.

On the control itself, `CellGrid.rotation` (0, 90, 180, 270) rotates the whole root grid: physical column/row counts swap at 90/270 degrees, and fixed (non-flexible) `cellWidth`/`cellHeight` tracks swap with them so rectangular fixed slots keep their physical aspect ratio (flexible tracks like the default `1fr` x `5rem` stay on their CSS Grid axes so `1fr` never collapses rows in auto-height containers). Nested container inner frames (`innerColumns` x `innerRows`) do not rotate with control or parent-item rotation. Standard browser zoom is supported for pointer hit-testing and resize; wrapping a grid in CSS `transform: scale()` is not.

Interactive keyboard rotation is gated by `rotateEnabled="true"` on `CellGrid` (default `false`) and `rotatable="true"` on `CellGridItem` (default `true`). When enabled, press <kbd>R</kbd> on a focused item to rotate it 90 degrees clockwise. During keyboard drag-and-drop (<kbd>Space</kbd> → arrow keys → <kbd>Space</kbd>), <kbd>R</kbd> rotates the item tentatively before dropping; the indicator updates to preview the new orientation and the rotation is committed at drop time as part of the drop action.

The drag-time rotation indicator goes through the same drop-resolution path as a non-rotating move, so it observes both `swapMode` and `placementMode`:

- **Fits at the current position** → indicator is `valid`, drop commits as a move + rotation.
- **Collides with occupants** → resolved via `swapMode` (see [Swap mode](#swap-mode-none-single-or-multi-item)). Single allows a 1-occupant swap; Multi allows N-occupant displacement. Successful resolution → indicator is `Swap`, drop commits the rotation plus the displaced placements.
- **Collides and no swap is possible** → with `placementMode="NearestFit"`, the indicator may shift the rotated item to a nearby empty cell (capped, see [Rotation repositioning cap](#placement-mode)). Strict mode skips this fallback.
- **None of the above** → indicator is `Blocked`; <kbd>Space</kbd> does not commit.

> [!NOTE]
> Rotation during an active mouse drag does not trigger. Use keyboard DnD (<kbd>Space</kbd> → arrow keys → <kbd>R</kbd> → <kbd>Space</kbd>) for rotation while dragging.

The `rotateRequested` event (cancelable) fires before a **standalone** rotation is applied: when the user presses <kbd>R</kbd> on a focused rotatable item with `rotateEnabled="true"` and no active drag. Its payload includes `oldColumn`, `oldRow`, `newColumn`, and `newRow`. `newColumn` and `newRow` equal `oldColumn` / `oldRow` unless `placementMode="NearestFit"` shifted the item to make room for the rotated footprint. When not prevented, the control applies the rotation (when `autoUpdate="true"`) and fires the post-commit `rotate` event with the same payload. An item with `movable="false"` is never shifted: it rotates in place when the rotated footprint fits there, and the rotation is blocked otherwise.

> [!IMPORTANT]
> Drag-time rotation is vetoed via `dropRequested`, not `rotateRequested`. Both `dropRequested` and `drop` carry `targetRotation` (the orientation to commit, whether rotated during the drag or unchanged). Call `preventDefault()` on `dropRequested` to suppress both the move and the associated rotation.

> [!NOTE]
> When using custom content via the `content` aggregation, consumers are responsible for ensuring their content renders correctly at any item rotation. The control only swaps the footprint dimensions; it does not transform or reflow the content.

## Swap displacement animation

When a drop triggers a swap, the displaced item animates from its source cell to its destination cell using a FLIP technique (`First-Last-Invert-Play`): the destination grid position is committed instantly, then a Web Animations API animation transitions the item from its source visual position back to identity. Default is 200ms ease-out.

The animation respects UI5's global animation mode (`ControlBehavior.getAnimationMode()`) and the user's `prefers-reduced-motion` OS preference. When either signals reduced motion, the swap commits without an animation. No per-CellGrid property: global mode is the right knob, matching how `MessageToast` and other UI5 controls handle animation suppression.

The Web Animations API is natively supported across all browsers in the OpenUI5 1.127+ baseline (Chrome 79+, Firefox 75+, Safari 14+).

Only the displaced item animates. The dragged item snaps to its target because the user placed it deliberately and animating it would feel laggy.

Back-to-back swaps cancel the prior animation cleanly via the Web Animations API; the next FLIP starts from the item's current visual position, so rapid drag activity flows continuously without jumps.

## Container sizing contract

The CellGrid is a CSS Grid container. Its size is driven by four properties working together:

| Property                   | Role                                    | Default            |
| -------------------------- | --------------------------------------- | ------------------ |
| `width` / `height`         | Container size (any `CSSSize`)          | `""` (auto)        |
| `columns` / `rows`         | Logical grid topology                   | `1` / `1`          |
| `cellWidth` / `cellHeight` | Track distribution (any `CSSGridTrack`) | `"1fr"` / `"5rem"` |
| `gap`                      | Gap between cells                       | `"0.25rem"`        |

**Container-first, cells fit within.** The renderer wraps every track size in `minmax(0, <cellWidth>)`, so `cellWidth` / `cellHeight` are interpreted as a **maximum per track**. When the container is smaller than the intrinsic grid size (`columns × cellWidth + gaps > width`, or the row analogue), tracks shrink proportionally rather than overflowing the container. When the container is the same size or larger, tracks use the declared cell size exactly. `1fr` and `auto` behave identically under the wrap (`minmax(0, 1fr) ≡ 1fr`, `minmax(0, auto) ≡ auto`).

Two escape hatches for strict cell sizes:

1. **Pass an already-`minmax()`-wrapped value as `cellWidth` / `cellHeight`.** The renderer skips its own `minmax(0, …)` wrap when the value already contains `minmax` (or `fit-content(...)`, which cannot be a `minmax()` argument), so `cellWidth="minmax(10rem, 10rem)"` produces tracks that refuse to shrink. Combine with a container `width` large enough (or `overflow: auto` on a wrapping parent) to allow the grid to overflow.
2. **Override `grid-template-columns` on the inner `__grid` via consumer CSS** (the outer wrapper is `display: flex`; the CSS Grid lives on `__grid`). Higher-specificity selector wins; `!important` works as a last resort:

```less
.myAppOverflowCellGrid .ui5MiscUtilCellGrid__grid {
	grid-template-columns: repeat(6, 10rem); /* raw, no minmax wrap */
	overflow: auto; /* allow horizontal scroll on the grid itself */
}
```

**Smart-default container size.** When `width` / `height` are left empty, the renderer detects whether `cellWidth` / `cellHeight` contain `fr` or `%`. Flexible tracks need a parent-supplied width to flex into, so the container stays block-level (`width: auto`, stretches to parent). Fixed-unit tracks have an intrinsic size, so the container uses `fit-content` and hugs its grid. Override either default with the CSS custom properties `--ui5MiscUtilCellGrid-width` / `--ui5MiscUtilCellGrid-height` or by setting the `width` / `height` properties explicitly.

## Drag stability contract

Grid configuration must be stable during an active drag. Changing `columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, or `rotation` between `dragStart` and `dragEnd` is undefined behavior: cached track sizes in the drag session do not match the changed layout, and the drop indicator visibly misaligns. This matches HTML5 native DnD, React DnD, and SortableJS conventions.

All six setters (`columns`, `rows`, `rotation`, `cellWidth`, `cellHeight`, `gap`) cancel an active keyboard drag, keyboard resize, or tap-move pickup and clear any pending FLIP capture before applying the change. An active mouse drag is not cancelled; release it before changing grid geometry.

Some other mid-gesture changes end the gesture at the next render. Setting `dragDropEnabled` or the dragged item's `movable` to `false` cancels an active keyboard drag or tap-move pickup (`dragEnd` fires); flipping `dragDropEnabled` to `false` mid-drag aborts a running mouse drag without firing `dragEnd`. Setting `resizeEnabled` or the item's `resizable` to `false` cancels an active keyboard resize without committing. Any re-render during a mouse grip resize ends that gesture without a commit. Any other re-render during a keyboard drag, tap-move pickup, or keyboard resize leaves the gesture active and keeps its indicator and dragging feedback.

## Drag lifecycle events

`CellGrid` exposes two cancelable/observational events for the drag lifecycle, so consumers can react when a drag begins and ends without having to listen only at drop time.

| Event       | Cancelable | Fires when                                                                                                                                       |
| ----------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `dragStart` | yes        | A drag begins: mouse drag-start, keyboard pickup via <kbd>Space</kbd>, or tap-move first tap (`tapMoveEnabled="true"`).                          |
| `dragEnd`   | no         | A drag ends, whether completed in a drop or cancelled (<kbd>Escape</kbd>, re-tap in tap-move, or drop denied by `dropRequested.preventDefault`). |

`dragStart` carries `draggedItem`, `sourceColumn`, `sourceRow`, and `browserEvent`; `dragEnd` carries `draggedItem` and `browserEvent`. `browserEvent` is the originating native event (`DragEvent` for mouse, `KeyboardEvent` for keyboard <kbd>Space</kbd> / <kbd>Escape</kbd>, `MouseEvent`/`TouchEvent` for tap-move, or `undefined` on implicit-cancel paths such as focusout or dimension setters). On a completed drop (pointer, tap-move, or keyboard), events fire in the order `dropRequested` → `drop` → `dragEnd`.

Calling `preventDefault()` on `dragStart` blocks the drag from starting at all, which is useful for per-item or per-condition gating where letting the user begin a drag and rejecting at drop time would feel late. `dragEnd` is the symmetric counterpart for cleaning up visual state (highlights, dimmed zones) set up on `dragStart`.

```ts
onDragStart(event: CellGrid$DragStartEvent): void {
    const item = event.getParameter("draggedItem");
    if (this.isLocked(item)) {
        event.preventDefault(); // never enters drag mode
    } else {
        this.dimNonDroppableZones();
    }
}

onDragEnd(): void {
    this.clearZoneHighlights();
}
```

Drags stay within one control: `DragInfo` and `DropInfo` use the control id as `groupName`, so an item cannot be dropped into another `CellGrid`. A mouse drop released outside the grid tracks (over the header, or the empty background around fixed-size tracks) fires neither `dropRequested` nor `drop`.

## Resize

User-driven resize is gated by the `resizeEnabled` property on the control (default `false`). When on, every cell whose `resizable` property is `true` (the `CellGridItem` default) shows a corner grip on hover or focus-visible. On devices without hover (`@media (hover: none)`, typically touch) the grip is always shown and enlarged to a 24px target. Pointer drag from the grip grows or shrinks `columnSpan` and `rowSpan`; hold <kbd>Shift</kbd> to lock to the dominant axis. Keyboard users press <kbd>Shift</kbd> + <kbd>Space</kbd> on a focused cell to enter resize mode, then arrow keys move the cell's free edges (down to the 1x1 floor). <kbd>Space</kbd> commits, <kbd>Escape</kbd> cancels.

Both gestures are stated in what the user sees rather than in logical spans, and two independent transforms sit between the two. Item `rotation` 90 / 270 swaps which logical span renders horizontally, so on a rotated item the horizontal gesture drives `rowSpan`. Control-level `rotation` swaps the axes the same way and also moves the cell's fixed corner: at `rotation="90"` it is the top-right, at `180` the bottom-right, at `270` the bottom-left. The grip is rendered on the opposite corner, the one whose edges travel, and an arrow key moves those same edges. So at `rotation="90"` the grip sits bottom-left and Left grows the cell while Right shrinks it. Under RTL the grid mirrors horizontally and the grip and arrows mirror with it.

Resize never displaces neighbours. Any collision with an existing item or the grid edge blocks the gesture: the indicator turns blocked and the user releases without a commit.

| Event             | Cancelable | Fires when                                                                              |
| ----------------- | ---------- | --------------------------------------------------------------------------------------- |
| `resizeRequested` | yes        | A valid resize is about to commit. Blocked attempts never reach this event.             |
| `resize`          | no         | After the commit completes. Suppressed when `resizeRequested` was prevented or blocked. |

`resizeRequested` parameters: `item`, `oldColumnSpan`, `oldRowSpan`, `newColumnSpan`, `newRowSpan`, `browserEvent` (pointer event for mouse commits, `KeyboardEvent` for keyboard commits). `preventDefault()` denies the commit and must be called synchronously, the same constraint as `dropRequested`.

`resize` parameters: same payload as `resizeRequested`, no cancel flag.

`autoUpdate` governs span-write behaviour the same way it governs position-write: when `true` (default), the control writes `columnSpan` / `rowSpan` after `resizeRequested` is allowed; when `false`, the consumer writes spans from inside the `resize` handler, typically against a JSON or OData model.

Recipes and demo snippets: [Recipes: resize](../recipes/gridvis-cellgrid.md#resize).

## Placement mode

The `placementMode` property governs how both swap and rotation resolve spatial conflicts.

The default is `NearestFit`, which shifts items to a nearby valid slot when the exact target is blocked: swap places the displaced item at the nearest free position, and rotation may shift the rotating item itself within a small radius. Set `placementMode="Strict"` to require an exact fit and block the operation otherwise.

| Value                    | Swap                                                                                                                                                                                                                                                          | Rotation (drag-time)                                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `"Strict"`               | `swapMode="Single"`: the displaced item moves to an anchor whose footprint contains the dragged item's source cell, trying the literal anchor swap first. `swapMode="Multi"`: displaced items must tile exactly into the source rectangle. Blocked otherwise. | Succeeds if the rotated footprint fits at the current position, or if the collision resolves as a swap under the active `swapMode` (see Swap cell). No shift fallback; blocked if neither path works.        |
| `"NearestFit"` (default) | Displaced item lands at the nearest valid position, biased along the drag axis (see below).                                                                                                                                                                   | Same swap-resolution path as Strict, with one extra step: when nothing fits and no swap is possible, the rotated item may shift to a nearby empty cell within a capped radius before being declared blocked. |

```xml
<cellgrid:CellGrid placementMode="NearestFit"> ... </cellgrid:CellGrid>
```

The runtime enum is registered on the library namespace alongside `SwapMode` (`"None"`, `"Single"`, `"Multi"`) and `Rotation` (`None: 0`, `Quarter: 90`, `Half: 180`, `ThreeQuarter: 270`). TypeScript consumers can `import type PlacementMode from "ui5/misc/util/spatial/cellgrid/PlacementMode"` (and likewise for `SwapMode` / `Rotation`) for type checking; string literals `"Strict"` / `"NearestFit"` are assignable directly.

**Axis-biased swap displacement.** Under `NearestFit`, the displaced item prefers the slot along the dominant drag axis toward the vacated source. A drag down pushes the displaced item up within the same column; a drag right pushes it left within the same row. If that slot is blocked, the algorithm falls back to the nearest slot by Manhattan distance (no axis preference). Exactly-diagonal drags (`|deltaCol| === |deltaRow|`) have no dominant axis; the bias is suppressed and the fallback applies directly.

**Rotation repositioning cap.** Rotation shifts are capped to prevent surprising jumps. The cap is **piece-relative**: it scales with the rotated item's footprint, not the grid.

```text
cap(columnSpan, rowSpan) = max(2, ceil(max(columnSpan, rowSpan) / 2))
```

| Rotated footprint       | Cap |
| ----------------------- | --- |
| 1x1, 1x2, 2x1, 2x2      | 2   |
| 1x3, 3x1, 1x4, 4x1, 2x3 | 2   |
| 1x5, 5x1                | 3   |
| 1x10, 10x1              | 5   |

A 1x1 item on a 20x20 grid caps at 2 (no teleport). A 1x10 item gets the 5-cell leeway it needs to find a valid rotated slot. The formula mirrors the implicit rule in Tetris SRS wall kicks, where the allowed shift is roughly half the piece's bounding box.

A grid-relative alternative (`max(2, ceil(min(columns, rows) / 3))`) would scale the cap with grid size: a 15x15 caps at 5 regardless of item. The piece-relative formula keeps small items predictable on sparse large grids while giving large items the room they need.

If no slot exists within the cap, the rotation is blocked. Swap has no cap because the drag target is user-chosen.

**`rotateRequested` and `rotate` event payloads.** Parameters: `item`, `oldRotation`, `newRotation`, `oldColumn`, `oldRow`, `newColumn`, `newRow`, `browserEvent` (the `KeyboardEvent` of the <kbd>R</kbd> key). `newColumn` and `newRow` always carry the post-rotation target. Calling `preventDefault()` on `rotateRequested` blocks the rotation, any associated shift, and the subsequent `rotate` event. For drag-time rotation, the post-rotation orientation is carried as `targetRotation` on `dropRequested` and `drop` instead.

## Swap mode (none, single, or multi-item)

The `swapMode` property controls whether and how many items may be displaced by a single swap-drop. It is only effective when `dragDropEnabled="true"`.

| Value              | Behavior                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `"None"` (default) | Swapping is disabled. Drops onto occupied cells are blocked.                                                              |
| `"Single"`         | A swap is allowed only when the dragged item collides with exactly one other item. N≥2 collisions are blocked.            |
| `"Multi"`          | Any collision count is eligible. Displaced items are relocated together; behavior depends on `placementMode` (see below). |

```xml
<cellgrid:CellGrid swapMode="Multi" placementMode="NearestFit"> ... </cellgrid:CellGrid>
```

`showSwapDestination` (default `false`, effective when `swapMode !== "None"`) previews where each displaced item lands during a swap as well as during cross-frame `"Nest"` / `"Unnest"` exchanges (including inside a container's inner grid). The preview label falls back from the displaced item's `indicatorLabel` to its `key`, then its `title`.

**Interaction with `placementMode`.**

- `"Multi"` + `"Strict"`: all displaced items must tile exactly within the dragged item's source rectangle. Deterministic, no nearest-fit search. If they don't fit, the drop is blocked.
- `"Multi"` + `"NearestFit"`: displaced items are placed via ordered-greedy placement (largest-span-first, Manhattan tiebreak) biased toward the vacated source. On failure, a bounded backtracking fallback tries alternate candidates per item, hard-capped so worst-case search stays fast.

**Failure is atomic.** If the algorithm cannot place every displaced item, the drop is blocked entirely with no partial commits. For a mouse drop, `dropRequested` fires with `action: "Blocked"` so consumers can react; a blocked keyboard drop only announces the blocked target and keeps the drag active.

**Event payload: `displacedPlacements`.** Both `dropRequested` and `drop` carry a `displacedPlacements: { item, itemKey, column, row, parent, parentKey }[]` array whenever `action === "Swap"` or a cross-frame `"Nest"` / `"Unnest"` drop resolves as an exchange, populated in the same order as `occupyingItems`. The single-swap path (`swapMode: "Single"`) populates it too, as a length-1 array, so consumer code can treat single and multi uniformly without branching.

## Nesting (HU-in-HU)

A `CellGridItem` is either **atomic** or a **container**. Atomic is the default: `innerColumns: 1, innerRows: 1`. Atomic items render their own `title` / `subtitle` / `content` and reject incoming children. Setting either `innerColumns > 1` or `innerRows > 1` makes the item a container: the renderer emits a CSS Grid inside the item's outer footprint, and any items whose `parentKey` names this item's `key` are placed in that inner frame. A child's `column` / `row` / `columnSpan` / `rowSpan` are interpreted in the parent's `innerColumns` x `innerRows` coordinate space; root-level items are interpreted in the root grid's `columns` x `rows` frame. Nesting depth is unbounded; a container child can itself be a container.

Each cell renders its item's standard `tooltip` as the `title` attribute, at every depth. Inner frames split a single footprint, so nested labels truncate early; bind `tooltip` to the full label to keep them readable on hover. A `listitem` takes no name from its content, so `tooltip` is also the cell's accessible name; keep it to the label, since `state` text is not part of it.

Nesting is named by key, not by control reference. `key` and `parentKey` are plain identifiers scoped to the grid, so literal values written in a view nest just as well as bound ones: nesting needs no service and no model. Naming by key is also what makes it bindable, which is the case a control reference cannot serve. A self-referential parent column on a flat collection binds straight onto `parentKey`, so an aggregation-bound `items` binding produces real nesting with no post-create pass.

| Member                | On             | Type                   | Default | Description                                                                                                           |
| --------------------- | -------------- | ---------------------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| `key`                 | `CellGrid`     | `string` property      | `""`    | Domain key of the root frame. Reported as `targetParentKey` / `sourceParentKey` for root-frame drops.                 |
| `key`                 | `CellGridItem` | `string` property      | `""`    | Domain key of the item. A container needs a non-empty key that is unique within its grid, or children cannot name it. |
| `parentKey`           | `CellGridItem` | `string` property      | `""`    | `key` of the container holding this item. Bindable.                                                                   |
| `visible`             | `CellGridItem` | `boolean` property     | `true`  | Whether the item takes part in the grid at all. See [Items with no position](#items-with-no-position).                |
| `innerColumns`        | `CellGridItem` | `int` property         | `1`     | Inner-grid column count. Greater than `1` (with `innerRows`) marks the item as a container.                           |
| `innerRows`           | `CellGridItem` | `int` property         | `1`     | Inner-grid row count. Greater than `1` (with `innerColumns`) marks the item as a container.                           |
| `isContainer()`       | `CellGridItem` | `() => boolean`        |         | `true` when the item has an inner grid (`innerColumns > 1` or `innerRows > 1`).                                       |
| `getChildItems()`     | `CellGridItem` | `() => CellGridItem[]` |         | Direct children: visible items whose `parentKey` resolves to this item. Order follows the grid's `items` order.       |
| `getChildItemCount()` | `CellGridItem` | `() => number`         |         | Number of direct children. Not a nesting level; use `getAncestorItems()` for that.                                    |
| `getAncestorItems()`  | `CellGridItem` | `() => CellGridItem[]` |         | Walks the resolved parent chain root-first. Scoped to one grid. Useful for consumer depth caps in `dropFilter`.       |

**How a parent key resolves.** The owning `CellGrid` indexes its items by `key` and resolves every `parentKey` against that index:

| `parentKey`                              | Frame                   | Diagnostic               |
| ---------------------------------------- | ----------------------- | ------------------------ |
| empty                                    | root                    | none                     |
| matches a container sibling item's `key` | that item's inner frame | none                     |
| matches an atomic sibling item's `key`   | root                    | warning naming both keys |
| matches nothing                          | root                    | none                     |
| equals the owning grid's `key`           | root                    | none                     |
| resolves to the item itself              | root                    | warning naming the key   |
| resolves to a descendant of the item     | root                    | warning naming both keys |

"Matches nothing means root" is the primary path against a real service, not a fallback: a root-level row in a service whose parent column is always populated names the frame it sits on rather than a sibling. Treating that as an error would reject every correctly modelled root item.

A duplicate `key` is logged and the first item declaring it wins. Every member of a cycle resolves to a descendant of itself, so a cycle disbands entirely rather than one arbitrary link breaking, which keeps the outcome independent of aggregation order. Cycles and self-references are logged, never thrown: a bound property receives values in whatever order the model applies them, so a cycle existing only between two binding updates must not tear down the view.

**Drag-and-drop across frames.** Both `dropRequested` and `drop` carry `sourceParent` / `sourceParentKey` (naming the frame the item came from) and `targetParent: CellGridItem | undefined` / `targetParentKey` (naming the destination frame), where `undefined` denotes the root grid's frame. `targetColumn` / `targetRow` are interpreted in the destination frame: the root grid when `targetParent` is `undefined`, or `targetParent`'s inner grid otherwise. Within-frame drops resolve to `"Move"`, `"Swap"`, or `"Blocked"`. Cross-frame drops resolve to `"Nest"` when the destination is any container item and to `"Unnest"` when the destination is the root frame. Atomic items reject incoming children (resolved as `"Blocked"`). A drop that would make a container its own ancestor is rejected with `"Blocked"` before any commit.

**Cross-frame exchange.** With `swapMode` set to `"Single"` or `"Multi"`, a cross-frame drop onto a taken cell trades the two items: the dragged item takes the cell, the occupant takes the slot the dragged item vacated, frame included. The action stays `"Nest"` / `"Unnest"`, since it names where the dragged item ends up; the occupant's destination rides in `displacedPlacements`, whose `parent` and `parentKey` fields name the frame each item lands in. The rule is narrower than a within-frame swap on purpose: exactly one occupant, and it has to fit the vacated slot as-is, with no relocation search, because that slot is in a frame the gesture never pointed at. A non-displaceable occupant, more than one occupant, or one that does not fit leaves the drop `"Blocked"`.

Prefer the keys over the control references for anything that outlives the handler. A model refresh destroys and recreates every item clone, so a captured `CellGridItem` can be pointing at a destroyed element by the time an asynchronous commit resolves; a string key cannot.

| `action`    | Meaning                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| `"Move"`    | Within-frame relocation. No occupant displaced.                                                              |
| `"Swap"`    | Within-frame swap. One or more occupants displaced; `displacedPlacements` carries the post-swap coordinates. |
| `"Nest"`    | Cross-frame drop into a container. The dragged item's `parentKey` becomes the destination frame's key.       |
| `"Unnest"`  | Cross-frame drop onto the root frame. The dragged item's `parentKey` becomes the grid's own `key`.           |
| `"Blocked"` | The drop is rejected. No commit. Reasons include atomic-target rejection, cycle, or `dropFilter` veto.       |

**Keyboard gestures in a nested frame.** <kbd>Space</kbd> (drag), <kbd>Shift</kbd> + <kbd>Space</kbd> (resize) and <kbd>R</kbd> (rotate) act on the focused cell wherever it sits, and start bounded by that cell's own frame. While a keyboard drag is active, pressing <kbd>Enter</kbd> or <kbd>PageDown</kbd> when the indicator sits over a container item steps into that container's inner frame (resolving as `"Nest"`), and pressing <kbd>Backspace</kbd> or <kbd>PageUp</kbd> steps back out to the enclosing parent frame (resolving as `"Unnest"` when returning to root). <kbd>Space</kbd> commits the cross-frame drop; <kbd>Escape</kbd> cancels. While the indicator targets an inner frame, it highlights the container cell just like the pointer path, while the commit writes the specific inner column and row.

**Sealing a container.** `movable` and `displaceable` are positional: they govern whether the item itself can be picked up, chosen as a swap target, or displaced. They do not freeze membership. A container with both set to `false` still admits `"Nest"` drops and its children can still be dragged out.

The control models the nesting, not the warehouse, so it has no basis for deciding a container is sealed. Membership rules are rarely a boolean anyway: depth caps and type compatibility are the common cases, and a rule needing the backend's opinion cannot be a property at all. Seal in `dropRequested`, which carries the destination frame as both a control reference and a domain key:

```js
onDropRequested(event) {
	if (event.getParameter("action") !== "Nest") return;
	// `targetParentKey` is the destination container's own `key`, so the
	// check reads straight from the model without touching control instances.
	const target = this.getView().getModel().getProperty(`/HU/${event.getParameter("targetParentKey")}`);
	if (target?.EWMHUContentChangeIsBlocked) event.preventDefault();
}
```

Cap nesting depth the same way. `getAncestorItems().length` is the destination container's own depth, so the dropped item lands one level below it:

```js
// Refuse anything deeper than two levels of nesting.
if (event.getParameter("targetParent")?.getAncestorItems().length >= 2) event.preventDefault();
```

The veto is synchronous. When the rule needs a server round-trip, gate the commit instead; see **Backend-gated commits** below.

**Binding nesting from a model.** The whole tree comes from one flat collection plus its parent column. Nothing is wired after the fact:

```xml
<cellgrid:CellGrid key="{TrayId}" columns="{SizeX}" rows="{SizeY}"
	items="{/BoxSet}">
	<cellgrid:CellGridItem
		key="{HandlingUnitUUID}"
		parentKey="{ParentHandlingUnitUUID}"
		column="{StartPositionX}" row="{StartPositionY}"
		columnSpan="{SizeX}" rowSpan="{SizeY}"
		innerColumns="{InnerSizeX}" innerRows="{InnerSizeY}" />
</cellgrid:CellGrid>
```

Children stay in the grid's flat `items` aggregation regardless of nesting depth; `parentKey` is what places them in a frame. Setting it imperatively works the same way: `item.setParentKey(parent.getKey())`.

### Items with no position

`ManagedObject#validateProperty` maps a bound `null` or `undefined` to the property's default value, and `column` / `row` default to `1`. An item that exists in the collection but carries no position therefore binds to column 1, row 1, silently, along with every other such item: they pile onto one cell and the collision engine reasons about a layout that does not match the data.

`visible` is how that is expressed instead. An invisible item is not rendered, is not a collision occupant, is not a drop target, and is not reachable by keyboard navigation; an invisible container takes its inner frame and its children with it. `BasicCellGridItem` carries the same property with the same contract.

```xml
visible="{= ${StartPositionX} !== null }"
```

Both renderers also clamp an item whose `column` or `row` is below 1 to the first grid line and log it, naming it by `key`. `grid-column: 0` is not valid CSS grammar and a negative line counts from the far edge, so either would otherwise render somewhere the data did not ask for. The warning covers the range only: a bound `null` has already become `1` before the renderer runs, which is what `visible` is for.

**Backend-gated commits.** With `autoUpdate="false"`, the library fires `dropRequested` and `drop` but does not write `parentKey`, `column`, or `row`. The consumer reads `action`, `targetParentKey`, `targetColumn`, `targetRow`, and `displacedPlacements` from the event, performs the backend call, and on success either writes the new placement or refreshes the binding:

```ts
cellgrid.attachDrop((event) => {
	// A vetoed drop still fires `drop` carrying the *resolved* action, so
	// `result.success` is the commit gate - `action` alone is not.
	if (!event.getParameter("result")?.success) return;
	const dragged = event.getParameter("draggedItem") as CellGridItem;
	const targetParentKey = event.getParameter("targetParentKey")!;
	void backend.commitMove(dragged.getKey(), targetParentKey).then((ok) => {
		if (!ok) return;
		dragged.setParentKey(targetParentKey);
		dragged.setColumn(event.getParameter("targetColumn")!);
		dragged.setRow(event.getParameter("targetRow")!);
		for (const dp of event.getParameter("displacedPlacements") ?? []) {
			dp.item.setParentKey(dp.parentKey);
			dp.item.setColumn(dp.column);
			dp.item.setRow(dp.row);
		}
	});
});
```

The keys are read before the asynchronous call rather than inside the callback, so the commit does not depend on the item instances still being alive when the response lands.

`dropRequested` is the synchronous veto channel: call `event.preventDefault()` to block the gesture before any backend call.

For a runnable demo with a multi-level HU tree (pallet, carton, tote) bound to a read-only service, see [Recipes: cellgrid > nesting](../recipes/gridvis-cellgrid.md#cellgrid--nesting).

## Selection highlight (`selectedKey`)

`selectedKey` highlights the matching `CellGridItem` (by `key`) with `.ui5MiscUtilCellGridCell--selected` and `aria-current="true"`. Updating `selectedKey` toggles the DOM class and ARIA attribute in place (`suppressInvalidate: true`) without re-rendering the grid, suited for pick-by-light or barcode-scanned HU guidance. Passing `""` (or resetting via a binding) clears the highlight.

## Two-tap touch move mode (`tapMoveEnabled`)

HTML5 drag-and-drop does not operate on iOS/Android touchscreens. Set `tapMoveEnabled="true"` alongside `dragDropEnabled="true"` to enable a click/tap-to-pick → click/tap-to-place mode:

1. **First tap** on a movable item picks it up (fires cancelable `dragStart`, applies `.ui5MiscUtilCellGridCell--tapPicked`).
2. **Second tap** on an empty cell, another item, or a container resolves the move/swap/nest through the same `dropFilter`, `dropRequested`, `drop`, and `dragEnd` pipeline as pointer drag.
3. **Cancel** by tapping the picked item again or pressing <kbd>Escape</kbd> (fires `dragEnd`). Starting another gesture (HTML5 drag, keyboard drag, or resize) also cancels any active tap-move pickup.

## State styling

`CellGridItem.state` writes `ui5MiscUtilCellGridCell--{state}` on the cell (trimmed). Defaults ship for the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively; any other trimmed token matching `[A-Za-z0-9_-]+` is consumer-defined and emitted verbatim for consumer CSS (invalid tokens log a warning and omit the modifier class). See the [State styling contract](./contracts.md#state-styling-contract) for the full table and override recipe.

Custom cell content via aggregation:

```xml
<cellgrid:CellGridItem key="hu1" column="1" row="1" columnSpan="2" rowSpan="1">
  <cellgrid:content>
    <m:VBox>
      <m:Text text="Custom content" />
      <m:ProgressIndicator percentValue="75" />
    </m:VBox>
  </cellgrid:content>
</cellgrid:CellGridItem>
```

## Accent (container visual style)

The `accent` property switches the container between five visual styles. The three coloured variants are brand-coded gradients evoking industrial warehouse fixtures and do not track the active UI5 theme. `White` is fully theme-responsive. `None` is completely invisible.

| Value     | Appearance                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| `"Grey"`  | Grey gradient with a subtle diagonal-weave texture. **Default.**              |
| `"Blue"`  | Blue gradient with a subtle diagonal-weave texture.                           |
| `"Red"`   | Red gradient with a subtle diagonal-weave texture.                            |
| `"White"` | Theme-responsive neutral surface (`var(--sapGroup_ContentBackground)`).       |
| `"None"`  | Truly invisible: no background, no border. Consumers add their own if needed. |

Three customization paths, from lightest to heaviest:

1. **Pick a variant** via `accent="Grey" | "Blue" | "Red" | "White" | "None"` (default: `"Grey"`).
2. **Override the variant defaults** via the `--ui5MiscUtilCellGrid-background` and `--ui5MiscUtilCellGrid-borderColor` CSS custom properties. These always win over any built-in variant, regardless of which value is active.
3. **Full custom skin**: set `accent="None"` and write CSS targeting `.ui5MiscUtilCellGrid__shell`, where border, background, padding, and border-radius live. The outer wrapper only owns layout.

```xml
<!-- Pick a built-in variant -->
<cellgrid:CellGrid accent="Blue" ... />

<!-- Override the variant's border via CSS custom prop (inherits into the shell) -->
<cellgrid:CellGrid accent="Grey" class="myCellGrid" ... />
<!-- .myCellGrid { --ui5MiscUtilCellGrid-borderColor: var(--sapHighlightColor); } -->

<!-- Fully custom look -->
<cellgrid:CellGrid accent="None" class="myCellGrid" ... />
<!-- .myCellGrid .ui5MiscUtilCellGrid__shell { background: var(--sapGroup_ContentBackground); border: 1px solid var(--sapGroup_ContentBorderColor); } -->
```

## Corner shape

The `cornerShape` property controls the border-radius of the CellGrid shell and
all of its cells.

| Value       | Default | Description                                                       |
| ----------- | ------- | ----------------------------------------------------------------- |
| `"Rounded"` | yes     | Uses `var(--sapElement_BorderCornerRadius)`. Tracks active theme. |
| `"Sharp"`   | no      | Forces zero border-radius on the shell and every cell.            |

```xml
<cellgrid:CellGrid cornerShape="Sharp" ... />
```

See [Shared types: CornerShape](./contracts.md#cornershape) for the full enum reference and
XML usage forms.

## Theming overrides

The shell and cells use SAP theme tokens by default and expose CSS custom
properties for spacing and radius adjustments without overriding individual
rules.

Declare overrides in `manifest.json > sap.ui5.resources.css`. UI5 injects
manifest-declared stylesheets after the library's own CSS, so a plain-class
rule at the same specificity wins by source order:

```json
{
	"sap.ui5": {
		"resources": {
			"css": [{ "uri": "css/app.css" }]
		}
	}
}
```

```css
/* webapp/css/app.css */
.ui5MiscUtilCellGrid {
	--ui5MiscUtilCellGrid-borderRadius: 0;
	--ui5MiscUtilCellGridCell-borderRadius: 0;
}
```

| Custom property                                   | Default                                                                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ui5MiscUtilCellGrid-background`                | Variant-dependent (see Accent above)                                                                                                          |
| `--ui5MiscUtilCellGrid-borderColor`               | Variant-dependent (see Accent above)                                                                                                          |
| `--ui5MiscUtilCellGrid-borderWidth`               | `2px`                                                                                                                                         |
| `--ui5MiscUtilCellGrid-borderRadius`              | `var(--sapElement_BorderCornerRadius)`                                                                                                        |
| `--ui5MiscUtilCellGrid-padding`                   | `0.25rem`                                                                                                                                     |
| `--ui5MiscUtilCellGrid-width`                     | `auto` (or `fit-content` for fixed tracks)                                                                                                    |
| `--ui5MiscUtilCellGrid-height`                    | `auto` (or `fit-content` for fixed tracks)                                                                                                    |
| `--ui5MiscUtilCellGrid-headerAlign`               | `start` (flow-relative)                                                                                                                       |
| `--ui5MiscUtilCellGrid-headerGap`                 | `0.5rem` (between header and shell)                                                                                                           |
| `--ui5MiscUtilCellGrid-headerPadding`             | `0` (inside the header block)                                                                                                                 |
| `--ui5MiscUtilCellGrid-titleFontSize`             | `var(--sapFontHeader6Size)`                                                                                                                   |
| `--ui5MiscUtilCellGrid-subtitleFontSize`          | `var(--sapFontSmallSize)`                                                                                                                     |
| `--ui5MiscUtilCellGridCell-borderColor`           | `var(--sapTile_BorderColor)`; `var(--sapList_BorderColor)` for cells inside a container's inner grid. Overridden by the four state modifiers. |
| `--ui5MiscUtilCellGridCell-borderRadius`          | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)`                                                     |
| `--ui5MiscUtilCellGridCell-padding`               | `0.5rem`                                                                                                                                      |
| `--ui5MiscUtilCellGridCell-focusOutline`          | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`                                                      |
| `--ui5MiscUtilCellGridCell-restingShadow`         | Always-on two-layer `color-mix` drop-shadow stack (see source)                                                                                |
| `--ui5MiscUtilCellGridCell-hoverShadow`           | Two-layer `color-mix` drop-shadow stack on hover (see source)                                                                                 |
| `--ui5MiscUtilCellGridCell-immovableOpacity`      | `0.7` (`1` under forced colors)                                                                                                               |
| `--ui5MiscUtilCellGridCell-immovableCursor`       | `default`                                                                                                                                     |
| `--ui5MiscUtilCellGridCell-immovableMarker`       | `"\e153"` (SAP-icons lock); `none` hides it                                                                                                   |
| `--ui5MiscUtilCellGridCell-nonDisplaceableMarker` | `"\e0a0"` (SAP-icons pin); `none` hides it                                                                                                    |
| `--ui5MiscUtilCellGridCell-innerBackground`       | Faint `color-mix` tint behind a container's inner grid (see source)                                                                           |
| `--ui5MiscUtilCellGridCell-nestedRestingShadow`   | Resting shadow for cells inside a container's inner grid; stronger than the root-cell stack (see source)                                      |
| `--ui5MiscUtilCellGridCell-nestedHoverShadow`     | Hover shadow for cells inside a container's inner grid (see source)                                                                           |
| `--ui5MiscUtilCellGridCell-nestedPadding`         | `0.25rem` (cells inside a container's inner grid)                                                                                             |

Set `--ui5MiscUtilCellGridCell-focusOutline` to `none` from consumer CSS to disable the focus indicator. Mute the cell drop-shadow by setting **both** `-restingShadow` and `-hoverShadow` to `none`, and `-nestedRestingShadow` / `-nestedHoverShadow` for nested cells (the resting and hover rules each define `box-shadow` outright, so muting only one of the two leaves an asymmetric "shadow appears or disappears on hover" artifact). Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [Recipes: Recipe: mute focus and hover](../recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Binding against OData V4 (EWM)

`CellGrid` is the canonical V4 binding target in the `spatial` family. The demo binds against an `OP_HANDLINGUNIT_0001`-shaped mockserver so property names match the real SAP S/4HANA Cloud EWM service and the binding can be repointed at a live endpoint without renaming.

**Shape.** The control (or its enclosing panel) binds to a single `HandlingUnit` key `(HandlingUnitExternalID, Warehouse)`. The `items` aggregation binds to the `_HandlingUnitItem` navigation with `_NestedHandlingUnit` expanded so lock flags and weight fields are inline on each item context.

| `CellGridItem` property   | EWM source                                                                                                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                     | `HandlingUnitItem/StockItemUUID`.                                                                                                                                                                     |
| `column`, `row`           | `HandlingUnitItem/_LayoutPosition/Column`, `HandlingUnitItem/_LayoutPosition/Row`. Two-way; PATCH on drop.                                                                                            |
| `columnSpan`, `rowSpan`   | `HandlingUnitItem/_LayoutPosition/ColumnSpan`, `HandlingUnitItem/_LayoutPosition/RowSpan`. Two-way; PATCH on resize.                                                                                  |
| `title`                   | Formatter on `HandlingUnitTypeOfContent` + `HandlingUnitNestedExternalID` (type "2") or `Material` (type "1").                                                                                        |
| `subtitle`                | Formatter on `_NestedHandlingUnit/GrossWeight`+`WeightUnit` (type "2") or `HandlingUnitQuantity`+`HandlingUnitQuantityUnit` (type "1"). Locale-aware via `NumberFormat`.                              |
| `state`                   | Formatter on the four lock flags from `_NestedHandlingUnit`. Priority: `EWMHUMovementChangeIsBlocked` over `EWMHUContentChangeIsBlocked` over `HandlingUnitIsClosed` over `EWMHandlingUnitIsInStock`. |
| `movable`, `displaceable` | `false` when `_NestedHandlingUnit/EWMHUMovementChangeIsBlocked` is set on a type "2" row; `true` for type "1".                                                                                        |

`HandlingUnitItemLayoutPosition` is a side-store entity, not part of real `OP_HANDLINGUNIT_0001`. Real EWM does not expose a layout extension; consumers wanting a spatial UI choose their own model. The demo wires one shape (a 1:1 sibling entity reached through `_LayoutPosition`). The control's `column` / `row` / `columnSpan` / `rowSpan` accept any source.

**Write-back.** With `autoUpdate="true"` (default), drop and resize commits invoke `setColumn` / `setRow` / `setColumnSpan` / `setRowSpan` on the item, and TwoWay binding propagates the value to the V4 model as a queued PATCH. Submit through an `updateGroupId` aligned with your transaction boundaries. For server-confirmed flows, set `autoUpdate="false"` and write through `drop` / `resize` after a `requestSideEffects` round-trip.

For the working V4 demo (view XML, controller, formatters, drop log) see [Recipes: spatial/cellgrid (EWM V4)](../recipes/gridvis-cellgrid.md#spatialcellgrid-ewm-v4).
