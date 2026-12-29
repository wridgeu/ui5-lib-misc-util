# spatial/cellgrid

CSS Grid-based control for visualizing items on a grid. It supports arbitrary dimensions, cell spanning, rotation (0/90/180/270), drag-and-drop with position swapping, and click-to-cell mapping. Pointer paths honor RTL: empty-cell press, mouse drag-and-drop, and grip resize map column 1 to the right edge. A grip resize grows toward the left.

API: [`CellGrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/cellgrid/CellGrid.md) · [`CellGridItem`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/cellgrid/CellGridItem.md) · Recipes: [spatial/cellgrid](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md)

In warehouse terms, it models a tray, shelf board (German _Tablar_), rack level, or pallet footprint. See [Vocabulary](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/index.md#vocabulary) for the full mapping.

> For compartmentalized-container visualization with no item rearrangement, see [`spatial/compartmentgrid`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/compartmentgrid.md). For rotation math, `NearestFit` / displacement planning, and helper APIs, see [`CellGrid` Mechanics & Helpers](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/cellgrid-mechanics.md).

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

`getDomRef()` returns the outer wrapper. Layout and sizing properties (width, height, outer `class`, flex context) attach there. Visual chrome (background, border, padding, border-radius) attaches to `__shell`. Grid mechanics (track sizes, gap, computed layout) attach to `__grid`. Internal code accesses `__grid` via the private helper `_getGridDomRef()`.

The header above the shell is driven by one of two paths:

- **Property-driven:** Set `title`, `subtitle`, and `headerTextAlign`. The renderer suppresses the header only when `title`, `subtitle`, and the `header` aggregation are all empty. Otherwise, the header renders above the shell.
- **Aggregation-driven:** Fill the `header` aggregation with any controls (`sap.m.Title`, `sap.m.ObjectStatus`, icons, and so on). When non-empty, it overrides the property path.

Accessibility: `__shell` receives `role=region` only when an accessible-name source is present. Valid sources are `title`, `subtitle`, the `header` aggregation, `ariaLabelledBy`, or a `sap.m.Label` whose `labelFor` targets the control (merged into `aria-labelledby`). Without a source, the shell renders as a plain `div` because an unnamed `region` landmark violates ARIA 1.2 and screen readers drop it. When `role=region` is emitted, `aria-labelledby` points to the internal header ID and appends any consumer `ariaLabelledBy` IDs. Aggregation children must contribute to the accessible name via visible text, `tooltip`, or `alt`. A `header` aggregation with only decorative icons produces an empty region name.

`__grid` inside the shell has `role=list`, and each item cell has `role=listitem` with `aria-posinset` and `aria-setsize`. This matches `sap.f.GridContainer` and the APG list pattern. The APG grid pattern does not model spanning items in a free-form CSS Grid layout.

The accent variants (`accent="Grey" | "Blue" | "Red" | "White" | "None"`) live on the shell: the class is `.ui5MiscUtilCellGrid__shell--accent-{variant}` with the variant lowercased (e.g. `--accent-grey`).

## Keyboard shortcuts

Hold an arrow key to keep moving. Activation, pickup, drop, resize and rotation shortcuts run once per keypress. Release the key and press it again to repeat the action.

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

Each `CellGridItem` has a `rotation` property (0, 90, 180, 270) that swaps `columnSpan` and `rowSpan` at 90 and 270 degrees. The item content stays upright, and only the grid footprint changes.

On the control itself, `CellGrid.rotation` (0, 90, 180, 270) rotates the whole root grid. At 90 and 270 degrees, physical column and row counts swap. Fixed (non-flexible) `cellWidth` and `cellHeight` tracks swap with them so rectangular fixed slots keep their physical aspect ratio. Flexible tracks (such as the default `1fr` x `5rem`) stay on their CSS Grid axes so `1fr` never collapses rows in auto-height containers. Nested container inner frames (`innerColumns` x `innerRows`) do not rotate with control or parent-item rotation. Pointer hit-testing and resize support standard browser zoom, but wrapping a grid in CSS `transform: scale()` is not supported.

Interactive keyboard rotation requires `rotateEnabled="true"` on `CellGrid` (default `false`) and `rotatable="true"` on `CellGridItem` (default `true`). When enabled, press <kbd>R</kbd> on a focused item to rotate it 90 degrees clockwise. During keyboard drag-and-drop (<kbd>Space</kbd> → arrow keys → <kbd>Space</kbd>), press <kbd>R</kbd> to rotate the item tentatively before dropping. The indicator previews the new orientation, and the drop commits the rotation.

The drag-time rotation indicator goes through the same drop-resolution path as a non-rotating move, so it observes both `swapMode` and `placementMode`:

- **Fits at the current position** → indicator is `valid`, drop commits as a move + rotation.
- **Collides with occupants** → resolved via `swapMode` (see [Swap mode](#swap-mode-none-single-or-multi-item)). `Single` allows a 1-occupant swap, and `Multi` allows N-occupant displacement. When resolution succeeds, the indicator shows `Swap` and the drop commits the rotation plus the displaced placements.
- **Collides and no swap is possible** → with `placementMode="NearestFit"`, the indicator can shift the rotated item to a nearby empty cell within the cap (see [Rotation repositioning cap](#placement-mode)). `Strict` mode skips this fallback.
- **None of the above** → indicator is `Blocked`, and <kbd>Space</kbd> does not commit.

> [!NOTE]
> Rotation during an active mouse drag does not trigger. Use keyboard DnD (<kbd>Space</kbd> → arrow keys → <kbd>R</kbd> → <kbd>Space</kbd>) for rotation while dragging.

The cancelable `rotateRequested` event fires before a **standalone** rotation applies. This happens when the user presses <kbd>R</kbd> on a focused rotatable item with `rotateEnabled="true"` and no active drag. Its payload includes `oldColumn`, `oldRow`, `newColumn`, and `newRow`. `newColumn` and `newRow` match `oldColumn` and `oldRow` unless `placementMode="NearestFit"` shifted the item to fit the rotated footprint. If not prevented, the control applies the rotation (when `autoUpdate="true"`) and fires the `rotate` event with the same payload. An item with `movable="false"` is never shifted. It rotates in place if the rotated footprint fits, and blocks otherwise.

> [!IMPORTANT]
> Drag-time rotation is vetoed via `dropRequested`, not `rotateRequested`. Both `dropRequested` and `drop` carry `targetRotation` (the orientation to commit, whether rotated during the drag or unchanged). Call `preventDefault()` on `dropRequested` to suppress both the move and the associated rotation.

> [!NOTE]
> When using custom content in the `content` aggregation, ensure that your content renders correctly at any item rotation. The control only swaps footprint dimensions. It does not transform or reflow the content.

## Swap displacement animation

When a drop triggers a swap, the displaced item animates from its source cell to its destination cell using FLIP (`First-Last-Invert-Play`). The control commits the destination grid position immediately, then runs a Web Animations API transition from the source visual position back to identity. The default timing is 200ms ease-out.

The animation respects UI5's global animation mode (`ControlBehavior.getAnimationMode()`) and the OS `prefers-reduced-motion` preference. When either signals reduced motion, the swap commits without animation. There is no per-`CellGrid` property because the global mode matches how `MessageToast` and other UI5 controls suppress animation.

The Web Animations API is natively supported across all browsers in the OpenUI5 1.127+ baseline (Chrome 79+, Firefox 75+, Safari 14+).

Only the displaced item animates. The dragged item snaps to its target because the user placed it deliberately and animating it would feel laggy.

Back-to-back swaps cancel the prior animation cleanly via the Web Animations API. The next FLIP starts from the item's current visual position, so rapid drag activity flows smoothly without jumps.

## Container sizing contract

The CellGrid is a CSS Grid container. Its size is driven by four properties working together:

| Property                   | Role                                    | Default            |
| -------------------------- | --------------------------------------- | ------------------ |
| `width` / `height`         | Container size (any `CSSSize`)          | `""` (auto)        |
| `columns` / `rows`         | Logical grid topology                   | `1` / `1`          |
| `cellWidth` / `cellHeight` | Track distribution (any `CSSGridTrack`) | `"1fr"` / `"5rem"` |
| `gap`                      | Gap between cells                       | `"0.25rem"`        |

**Container-first, cells fit within.** The renderer wraps each track size in `minmax(0, <cellWidth>)`, treating `cellWidth` and `cellHeight` as a **maximum per track**. When the container is smaller than the intrinsic grid size (`columns × cellWidth + gaps > width`, or the row analogue), tracks shrink proportionally instead of overflowing. When the container is the same size or larger, tracks use the declared cell size exactly. `1fr` and `auto` behave identically under the wrap (`minmax(0, 1fr) ≡ 1fr`, `minmax(0, auto) ≡ auto`).

Two escape hatches for strict cell sizes:

1. **Pass an already-`minmax()`-wrapped value as `cellWidth` or `cellHeight`.** The renderer skips its `minmax(0, …)` wrap when the value already contains `minmax` or `fit-content(...)`, because `fit-content(...)` cannot sit inside `minmax()`. For example, `cellWidth="minmax(10rem, 10rem)"` creates tracks that do not shrink. Combine this with a large container `width` (or `overflow: auto` on a wrapping parent) to allow overflow.
2. **Override `grid-template-columns` on the inner `__grid` in consumer CSS.** The outer wrapper uses `display: flex`, while CSS Grid lives on `__grid`. A higher-specificity selector wins, and `!important` works as a last resort:

```less
.myAppOverflowCellGrid .ui5MiscUtilCellGrid__grid {
	grid-template-columns: repeat(6, 10rem); /* raw, no minmax wrap */
	overflow: auto; /* allow horizontal scroll on the grid itself */
}
```

**Smart-default container size.** When `width` or `height` is empty, the renderer checks whether `cellWidth` or `cellHeight` contains `fr` or `%`. Flexible tracks need a parent width to flex into, so the container stays block-level (`width: auto`) and stretches to its parent. Fixed-unit tracks have an intrinsic size, so the container uses `fit-content` and hugs its grid. Override either default with `--ui5MiscUtilCellGrid-width` and `--ui5MiscUtilCellGrid-height`, or set `width` and `height` explicitly.

## Drag stability contract

Keep grid configuration stable during an active drag. Changing `columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, or `rotation` between `dragStart` and `dragEnd` causes undefined behavior. Cached track sizes in the drag session no longer match the layout, and the drop indicator misaligns. This matches HTML5 native DnD, React DnD, and SortableJS conventions.

All six setters (`columns`, `rows`, `rotation`, `cellWidth`, `cellHeight`, `gap`) cancel an active keyboard drag, keyboard resize, or tap-move pickup and clear any pending FLIP capture before applying the change. They do not cancel an active mouse drag. Release the mouse drag before changing grid geometry.

Other mid-gesture changes end the gesture on the next render. Setting `dragDropEnabled` or the dragged item's `movable` to `false` cancels an active keyboard drag or tap-move pickup and fires `dragEnd`. Setting `dragDropEnabled` to `false` mid-drag aborts a running mouse drag without firing `dragEnd`. Setting `resizeEnabled` or the item's `resizable` to `false` cancels an active keyboard resize without committing. Any re-render during a mouse grip resize ends that gesture without a commit. Any other re-render during a keyboard drag, tap-move pickup, or keyboard resize keeps the gesture, indicator, and dragging feedback active.

## Drag lifecycle events

`CellGrid` exposes two cancelable/observational events for the drag lifecycle, so consumers can react when a drag begins and ends without having to listen only at drop time.

| Event       | Cancelable | Fires when                                                                                                                                      |
| ----------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `dragStart` | yes        | A drag begins: mouse drag-start, keyboard pickup via <kbd>Space</kbd>, or tap-move first tap (`tapMoveEnabled="true"`).                         |
| `dragEnd`   | no         | A drag ends, whether completed in a drop or canceled (<kbd>Escape</kbd>, re-tap in tap-move, or drop denied by `dropRequested.preventDefault`). |

`dragStart` carries `draggedItem`, `sourceColumn`, `sourceRow`, and `browserEvent`. `dragEnd` carries `draggedItem` and `browserEvent`. `browserEvent` is the originating native event: `DragEvent` for mouse, `KeyboardEvent` for keyboard <kbd>Space</kbd> or <kbd>Escape</kbd>, `MouseEvent`/`TouchEvent` for tap-move, or `undefined` on implicit cancels such as focusout or dimension setters. On a completed drop (pointer, tap-move, or keyboard), events fire in the order `dropRequested` → `drop` → `dragEnd`.

Call `preventDefault()` on `dragStart` to block a drag from starting. Use this for per-item or per-condition gating where rejecting at drop time would feel late. Use `dragEnd` to clean up visual state (such as highlights or dimmed zones) that you set up on `dragStart`.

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

The keyboard indicator applies `dropFilter` at pickup, including when the starting cell is blocked. After `dropRequested`, the grid rechecks the source, target and displaced items without invoking the filter again. If the proposed move is stale, the grid keeps the listener's changes and skips `drop`.

Drags stay within one control. Internal `DragInfo` and `DropInfo` use the control ID as `groupName`, so built-in drags do not drop items into another `CellGrid`. Consumer-attached `dragDropConfig` entries (such as a `sap.ui.core.dnd.DropInfo` with a custom `groupName` for cross-control drops from a `CompartmentGrid`) are preserved untouched across `dragDropEnabled` toggles and re-renders (see [EWM Pick & Pack Workstation](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/ewm-packstation.md)). A mouse drop released outside the grid tracks (over the header, or over empty background around fixed-size tracks) fires neither `dropRequested` nor `drop`.

## Resize

Enable user-driven resize by setting `resizeEnabled="true"` on the control (default `false`). When enabled, every cell with `resizable="true"` (the `CellGridItem` default) shows a corner grip on hover or focus-visible. On devices without hover (`@media (hover: none)`, typically touch), the grip is always visible as a 24px target. Drag the grip with a pointer to grow or shrink `columnSpan` and `rowSpan`, and hold <kbd>Shift</kbd> to lock to the dominant axis. With a keyboard, press <kbd>Shift</kbd> + <kbd>Space</kbd> on a focused cell to enter resize mode. Use arrow keys to move the free edges down to the 1x1 floor, press <kbd>Space</kbd> to commit, or press <kbd>Escape</kbd> to cancel.

Both gestures follow what the user sees rather than logical spans, with two independent transforms between them. Item `rotation` of 90 or 270 swaps which logical span renders horizontally, so a horizontal gesture drives `rowSpan`. Control-level `rotation` swaps the axes the same way and moves the cell's fixed corner: top-right at `rotation="90"`, bottom-right at `180`, and bottom-left at `270`. The grip renders on the opposite corner whose edges travel, and arrow keys move those same edges. At `rotation="90"`, the grip sits at bottom-left, so Left grows the cell and Right shrinks it. Under RTL, the grid mirrors horizontally and the grip and arrows mirror with it.

Resize never displaces neighbors. Any collision with an existing item or the grid edge blocks the gesture. The indicator turns blocked, and releasing does not commit.

| Event             | Cancelable | Fires when                                                                              |
| ----------------- | ---------- | --------------------------------------------------------------------------------------- |
| `resizeRequested` | yes        | A valid resize is about to commit. Blocked attempts never reach this event.             |
| `resize`          | no         | After the commit completes. Suppressed when `resizeRequested` was prevented or blocked. |

`resizeRequested` parameters are `item`, `oldColumnSpan`, `oldRowSpan`, `newColumnSpan`, `newRowSpan`, and `browserEvent` (pointer event for mouse commits, `KeyboardEvent` for keyboard commits). Call `preventDefault()` synchronously to deny the commit, matching `dropRequested`.

`resize` parameters: same payload as `resizeRequested`, no cancel flag.

`autoUpdate` controls span writes the same way it controls position writes. When `true` (default), the control writes `columnSpan` and `rowSpan` after `resizeRequested` succeeds. When `false`, write the spans in your `resize` handler, typically against a JSON or OData model.

Recipes and demo snippets: [Recipes: resize](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#resize).

## Placement mode

The `placementMode` property governs how both swap and rotation resolve spatial conflicts.

The default is `NearestFit`, which shifts items to a nearby valid slot when the exact target is blocked. On swap, it places the displaced item at the nearest free position. On rotation, it can shift the rotating item within a small radius. Set `placementMode="Strict"` to require an exact fit and block the operation otherwise.

| Value                    | Swap                                                                                                                                                                                                                                                          | Rotation (drag-time)                                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `"Strict"`               | `swapMode="Single"`: the displaced item moves to an anchor whose footprint contains the dragged item's source cell, trying the literal anchor swap first. `swapMode="Multi"`: displaced items must tile exactly into the source rectangle. Blocked otherwise. | Succeeds if the rotated footprint fits at the current position, or if the collision resolves as a swap under the active `swapMode` (see Swap cell). No shift fallback; blocked if neither path works.        |
| `"NearestFit"` (default) | Displaced item lands at the nearest valid position, biased along the drag axis (see below).                                                                                                                                                                   | Same swap-resolution path as Strict, with one extra step: when nothing fits and no swap is possible, the rotated item may shift to a nearby empty cell within a capped radius before being declared blocked. |

```xml
<cellgrid:CellGrid placementMode="NearestFit"> ... </cellgrid:CellGrid>
```

The runtime enum registers on the library namespace alongside `SwapMode` (`"None"`, `"Single"`, `"Multi"`) and `Rotation` (`None: 0`, `Quarter: 90`, `Half: 180`, `ThreeQuarter: 270`). TypeScript consumers can `import type PlacementMode from "ui5/misc/util/spatial/cellgrid/PlacementMode"` (and likewise for `SwapMode` and `Rotation`) for type checking. String literals `"Strict"` and `"NearestFit"` are assignable directly.

**Axis-biased swap displacement.** Under `NearestFit`, the displaced item prefers the slot along the dominant drag axis toward the vacated source. A drag down pushes the displaced item up within the same column; a drag right pushes it left within the same row. If that slot is blocked, the algorithm falls back to the nearest slot by Manhattan distance with no axis bias. Exact diagonal drags (`|deltaCol| === |deltaRow|`) have no dominant axis, so the fallback applies directly.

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

A grid-relative alternative (`max(2, ceil(min(columns, rows) / 3))`) would scale with grid size, capping a 15x15 grid at 5 regardless of item size. The piece-relative formula keeps small items predictable on sparse large grids while giving large items the room they need.

If no slot exists within the cap, the rotation is blocked. Swap has no cap because the drag target is user-chosen.

**`rotateRequested` and `rotate` event payloads.** Parameters are `item`, `oldRotation`, `newRotation`, `oldColumn`, `oldRow`, `newColumn`, `newRow`, and `browserEvent` (the `KeyboardEvent` of the <kbd>R</kbd> key). `newColumn` and `newRow` always hold the post-rotation target. Calling `preventDefault()` on `rotateRequested` blocks the rotation, any associated shift, and the subsequent `rotate` event. For drag-time rotation, `dropRequested` and `drop` carry `targetRotation` instead.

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

`showSwapDestination` (default `false`, active when `swapMode !== "None"`) previews where each displaced item lands during a swap or cross-frame `"Nest"`/`"Unnest"` exchange. This includes destinations inside a container's inner grid. The preview label falls back from `indicatorLabel` to `key`, then `title`.

**Interaction with `placementMode`.**

- `"Multi"` + `"Strict"`: All displaced items must tile exactly within the dragged item's source rectangle. This mode is deterministic with no nearest-fit search. If they do not fit, the drop is blocked.
- `"Multi"` + `"NearestFit"`: Displaced items use ordered-greedy placement (largest-span-first, Manhattan tiebreak) biased toward the vacated source. On failure, a bounded backtracking fallback tries alternate candidates per item and stays hard-capped for fast worst-case search.

**Failure is atomic.** If the algorithm cannot place every displaced item, the drop is blocked with no partial commits. For a mouse drop, `dropRequested` fires with `action: "Blocked"` so consumers can react. A blocked keyboard drop announces the blocked target and keeps the drag active.

**Event payload: `displacedPlacements`.** Both `dropRequested` and `drop` carry `displacedPlacements: { item, itemKey, column, row, parent, parentKey }[]` whenever `action === "Swap"` or a cross-frame `"Nest"`/`"Unnest"` drop resolves as an exchange. The array matches the order of `occupyingItems`. `swapMode: "Single"` also populates it as a length-1 array, so consumer code can handle single and multi swaps uniformly.

## Nesting (HU-in-HU)

A `CellGridItem` is either **atomic** or a **container**. Atomic is the default (`innerColumns: 1, innerRows: 1`). Atomic items render their own `title`, `subtitle`, or `content` and reject incoming children. Setting `innerColumns > 1` or `innerRows > 1` makes the item a container. The renderer emits a CSS Grid inside its outer footprint, and items whose `parentKey` matches its `key` render in that inner frame. A child's `column`, `row`, `columnSpan`, and `rowSpan` use the parent's `innerColumns` x `innerRows` coordinate space. Root-level items use the root grid's `columns` x `rows` frame. Nesting depth is unbounded, so a container child can itself be a container.

Each cell renders its item's `tooltip` as the `title` attribute at every depth. Because inner frames split a single footprint, nested labels truncate early. Bind `tooltip` to the full label to keep them readable on hover. A `listitem` takes no name from its content, so `tooltip` also supplies the cell's accessible name. Keep `tooltip` to the label because `state` text is announced separately.

Nesting uses keys rather than control references. `key` and `parentKey` are plain identifiers scoped to the grid, so literal values in a view nest just like bound values. Naming by key also makes nesting bindable, which control references cannot support. Bind a self-referential parent column from a flat collection directly to `parentKey`, so an aggregation-bound `items` binding produces nesting without a post-create pass.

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

"Matches nothing means root" is the primary path for a real service, not a fallback. A root-level row whose parent column is always populated names its outer frame rather than a sibling. Treating that as an error would reject every valid root item.

A duplicate `key` logs a warning, and the first item declaring it wins. Every member of a cycle resolves to a descendant of itself, so the whole cycle disbands into the root frame rather than breaking an arbitrary link. This keeps the outcome independent of aggregation order. Cycles and self-references log warnings instead of throwing. Bound properties receive values in arbitrary model order, so a transient cycle between two binding updates must not crash the view.

**Drag-and-drop across frames.** Both `dropRequested` and `drop` carry `sourceParent` and `sourceParentKey` for the source frame, plus `targetParent: CellGridItem | undefined` and `targetParentKey` for the destination frame (`undefined` means the root grid). `targetColumn` and `targetRow` use the destination frame's coordinates. Within-frame drops resolve to `"Move"`, `"Swap"`, or `"Blocked"`. Cross-frame drops resolve to `"Nest"` for a container destination and `"Unnest"` for the root frame. Atomic items reject incoming children as `"Blocked"`. Any drop that would make a container its own ancestor resolves to `"Blocked"` before commit.

**Cross-frame exchange.** With `swapMode` set to `"Single"` or `"Multi"`, a cross-frame drop onto an occupied cell trades the two items. The dragged item takes the target cell, and the occupant moves to the slot the dragged item vacated, frame included. The action stays `"Nest"` or `"Unnest"` to describe where the dragged item lands. The occupant's destination appears in `displacedPlacements`, with `parent` and `parentKey` naming its target frame. This rule is stricter than a within-frame swap: there must be exactly one occupant, and it must fit the vacated slot as-is with no relocation search (because that slot is in a frame the gesture never pointed at). A non-displaceable occupant, multiple occupants, or an occupant that does not fit resolves to `"Blocked"`.

Prefer keys over control references for anything that outlives the handler. A model refresh destroys and recreates every item clone, so a captured `CellGridItem` can point to a destroyed element by the time an async commit resolves. A string key stays valid.

| `action`    | Meaning                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| `"Move"`    | Within-frame relocation. No occupant displaced.                                                              |
| `"Swap"`    | Within-frame swap. One or more occupants displaced; `displacedPlacements` carries the post-swap coordinates. |
| `"Nest"`    | Cross-frame drop into a container. The dragged item's `parentKey` becomes the destination frame's key.       |
| `"Unnest"`  | Cross-frame drop onto the root frame. The dragged item's `parentKey` becomes the grid's own `key`.           |
| `"Blocked"` | The drop is rejected. No commit. Reasons include atomic-target rejection, cycle, or `dropFilter` veto.       |

**Keyboard gestures in a nested frame.** <kbd>Space</kbd> (drag), <kbd>Shift</kbd> + <kbd>Space</kbd> (resize), and <kbd>R</kbd> (rotate) act on the focused cell in its own frame. During a keyboard drag over a container item, press <kbd>Enter</kbd> or <kbd>PageDown</kbd> to step into its inner frame (`"Nest"`). Press <kbd>Backspace</kbd> or <kbd>PageUp</kbd> to step out to the enclosing parent frame (`"Unnest"` at root). Press <kbd>Space</kbd> to commit the cross-frame drop, or <kbd>Escape</kbd> to cancel. When targeting an inner frame, the indicator highlights the container cell just like pointer drag, while the commit writes the inner column and row.

**Sealing a container.** `movable` and `displaceable` are positional. They control whether the item can be picked up, targeted for a swap, or displaced, but they do not freeze membership. A container with both set to `false` still accepts `"Nest"` drops, and users can still drag its children out.

The control models nesting, not warehouse rules, so it cannot decide when a container is sealed. Membership rules are rarely a simple boolean: depth caps, type compatibility, and backend checks are common. Seal containers in `dropRequested`, which provides the destination frame as both a control reference and a domain key:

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

This veto is synchronous. When the rule needs a server round-trip, gate the commit instead. See **Backend-gated commits** below.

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

Children stay in the grid's flat `items` aggregation at every nesting depth. `parentKey` places them in a frame. Imperative updates work the same way: call `item.setParentKey(parent.getKey())`.

### Items with no position

`ManagedObject#validateProperty` converts a bound `null` or `undefined` to the property's default value, and `column` and `row` default to `1`. An unpositioned item would therefore bind to column 1, row 1 silently. Multiple unpositioned items would pile onto one cell, and the collision engine would see a layout that does not match the data.

Use `visible` to represent unpositioned items instead. An invisible item is not rendered, does not participate in collisions, is not a drop target, and is skipped by keyboard navigation. An invisible container hides its inner frame and children with it. `BasicCellGridItem` provides the same `visible` property and contract.

```xml
visible="{= ${StartPositionX} !== null }"
```

Both renderers also clamp any item with `column` or `row` below `1` to the first grid line and log a warning naming its `key`. `grid-column: 0` is invalid CSS grammar, and negative lines count from the far edge, so unclamped values would render at wrong positions. This warning covers out-of-range numbers only. A bound `null` becomes `1` before rendering, which is why you should bind `visible`.

**Backend-gated commits.** With `autoUpdate="false"`, the library fires `dropRequested` and `drop` without writing `parentKey`, `column`, or `row`. Read `action`, `targetParentKey`, `targetColumn`, `targetRow`, and `displacedPlacements` from the event. Call the backend, and on success write the new placement or refresh the binding:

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

Read the keys before the async call rather than inside the callback. This ensures the commit does not rely on item instances staying alive when the response returns.

`dropRequested` is the synchronous veto channel: call `event.preventDefault()` to block the gesture before any backend call.

For a runnable demo with a multi-level HU tree (pallet, carton, tote) bound to a read-only service, see [Recipes: cellgrid > nesting](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#cellgrid--nesting).

## Selection highlight (`selectedKey`)

`selectedKey` highlights the matching `CellGridItem` (by `key`) with `.ui5MiscUtilCellGridCell--selected` and `aria-current="true"`. Updating `selectedKey` toggles the DOM class and ARIA attribute in place (`suppressInvalidate: true`) without re-rendering the grid. This suits pick-by-light or barcode-scanned HU guidance. Pass `""` (or reset via binding) to clear the highlight.

## Two-tap touch move mode (`tapMoveEnabled`)

HTML5 drag-and-drop does not operate on iOS/Android touchscreens. Set `tapMoveEnabled="true"` alongside `dragDropEnabled="true"` to enable a click/tap-to-pick → click/tap-to-place mode:

1. **First tap** on a movable item picks it up (fires cancelable `dragStart`, applies `.ui5MiscUtilCellGridCell--tapPicked`).
2. **Second tap** on an empty cell, another item, or a container resolves the move/swap/nest through the same `dropFilter`, `dropRequested`, `drop`, and `dragEnd` pipeline as pointer drag.
3. **Cancel** by tapping the picked item again or pressing <kbd>Escape</kbd> (fires `dragEnd`). Starting another gesture (HTML5 drag, keyboard drag, or resize) also cancels any active tap-move pickup.

## State styling

`CellGridItem.state` writes `ui5MiscUtilCellGridCell--{state}` on the cell after trimming whitespace. Built-in defaults cover the four ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`), matched case-insensitively. Any other trimmed token matching `[A-Za-z0-9_-]+` is consumer-defined and emitted verbatim for consumer CSS. Invalid tokens log a warning and omit the modifier class. See the [State styling contract](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#state-styling-contract) for the full table and override recipe.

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

The `accent` property switches the container between five visual styles. The three colored variants are brand-coded gradients evoking industrial warehouse fixtures and do not track the active UI5 theme. `White` is fully theme-responsive. `None` is completely invisible.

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

| Value       | Default | Description                                                                   |
| ----------- | ------- | ----------------------------------------------------------------------------- |
| `"Rounded"` | yes     | Uses `var(--sapElement_BorderCornerRadius)`. Tracks active theme.             |
| `"Sharp"`   | no      | Forces zero border-radius on the shell, every cell, and drop/swap indicators. |

```xml
<cellgrid:CellGrid cornerShape="Sharp" ... />
```

See [Shared types: CornerShape](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#cornershape) for the full enum reference and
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

| Custom property                                   | Default                                                                                                                                                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ui5MiscUtilCellGrid-background`                | Variant-dependent (see Accent above)                                                                                                                                                            |
| `--ui5MiscUtilCellGrid-borderColor`               | Variant-dependent (see Accent above; unused under `accent="None"`, which sets `border: 0`)                                                                                                      |
| `--ui5MiscUtilCellGrid-borderWidth`               | `2px` (unused under `accent="None"`)                                                                                                                                                            |
| `--ui5MiscUtilCellGrid-borderRadius`              | `var(--sapElement_BorderCornerRadius)`                                                                                                                                                          |
| `--ui5MiscUtilCellGrid-padding`                   | `0.25rem`                                                                                                                                                                                       |
| `--ui5MiscUtilCellGrid-width`                     | `auto` (or `fit-content` for fixed tracks)                                                                                                                                                      |
| `--ui5MiscUtilCellGrid-height`                    | `auto` (or `fit-content` for fixed tracks)                                                                                                                                                      |
| `--ui5MiscUtilCellGrid-headerAlign`               | Written inline from `headerTextAlign` (default `start`), so an ancestor override has no effect; set the property instead.                                                                       |
| `--ui5MiscUtilCellGrid-headerGap`                 | `0.5rem` (between header and shell)                                                                                                                                                             |
| `--ui5MiscUtilCellGrid-headerPadding`             | `0` (inside the header block)                                                                                                                                                                   |
| `--ui5MiscUtilCellGrid-titleFontSize`             | `var(--sapFontHeader6Size)`                                                                                                                                                                     |
| `--ui5MiscUtilCellGrid-subtitleFontSize`          | `var(--sapFontSmallSize)`                                                                                                                                                                       |
| `--ui5MiscUtilCellGridCell-borderColor`           | `var(--sapTile_BorderColor)` (root) / `var(--sapList_BorderColor)` (nested); consumer overrides apply to both root and nested cells, while the four built-in state modifiers override per-cell. |
| `--ui5MiscUtilCellGridCell-borderRadius`          | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)`                                                                                                       |
| `--ui5MiscUtilCellGridCell-padding`               | `0.5rem`                                                                                                                                                                                        |
| `--ui5MiscUtilCellGridCell-focusOutline`          | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`                                                                                                        |
| `--ui5MiscUtilCellGridCell-restingShadow`         | Always-on two-layer `color-mix` drop-shadow stack (see source)                                                                                                                                  |
| `--ui5MiscUtilCellGridCell-hoverShadow`           | Two-layer `color-mix` drop-shadow stack on hover (see source)                                                                                                                                   |
| `--ui5MiscUtilCellGridCell-immovableOpacity`      | `0.7` (`1` in HCB/HCW/forced-colors)                                                                                                                                                            |
| `--ui5MiscUtilCellGridCell-immovableCursor`       | `default`                                                                                                                                                                                       |
| `--ui5MiscUtilCellGridCell-immovableMarker`       | `"\e153"` (SAP-icons lock); `none` hides it                                                                                                                                                     |
| `--ui5MiscUtilCellGridCell-nonDisplaceableMarker` | `"\e0a0"` (SAP-icons pin); `none` hides it                                                                                                                                                      |
| `--ui5MiscUtilCellGridCell-innerBackground`       | Faint `color-mix` tint behind a container's inner grid (see source)                                                                                                                             |
| `--ui5MiscUtilCellGridCell-nestedRestingShadow`   | Resting shadow for cells inside a container's inner grid; stronger than the root-cell stack (see source)                                                                                        |
| `--ui5MiscUtilCellGridCell-nestedHoverShadow`     | Hover shadow for cells inside a container's inner grid (see source)                                                                                                                             |
| `--ui5MiscUtilCellGridCell-nestedPadding`         | `0.25rem` (cells inside a container's inner grid)                                                                                                                                               |

Set `--ui5MiscUtilCellGridCell-focusOutline` to `none` in consumer CSS to disable the focus indicator (selection rings use an inset `box-shadow`, so muting focus outlines never hides selection). To mute the cell drop-shadow, set **both** `-restingShadow` and `-hoverShadow` to `none`, and set `-nestedRestingShadow` and `-nestedHoverShadow` for nested cells. Each rule sets `box-shadow` directly, so muting only one leaves an asymmetric shadow artifact on hover. For custom state rules (e.g. `.ui5MiscUtilCellGridCell.ui5MiscUtilCellGridCell--myState`), compound with the block class (`(0,2,0)`) so consumer styles beat the library's `(0,1,0)` base rule even when `library.css` or `sap-ui-core-customcss` loads late without `!important`. For the override recipe and a runnable demo, see [Recipes: mute focus and hover](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#recipe-mute-focus-and-hover).

## Binding against OData V4 (EWM)

`CellGrid` is the canonical V4 binding target in the `spatial` family. The demo binds against an `OP_HANDLINGUNIT_0001`-shaped mockserver so property names match the real SAP S/4HANA Cloud EWM service and the binding can be repointed at a live endpoint without renaming.

**Shape.** Bind the control (or its enclosing panel) to a single `HandlingUnit` key `(HandlingUnitExternalID, Warehouse)`. Bind the `items` aggregation to `_HandlingUnitItem` with `_NestedHandlingUnit` expanded so lock flags and weight fields are available inline on each item context.

| `CellGridItem` property   | EWM source                                                                                                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                     | `HandlingUnitItem/StockItemUUID`.                                                                                                                                                                     |
| `column`, `row`           | `HandlingUnitItem/_LayoutPosition/Column`, `HandlingUnitItem/_LayoutPosition/Row`. Two-way; PATCH on drop.                                                                                            |
| `columnSpan`, `rowSpan`   | `HandlingUnitItem/_LayoutPosition/ColumnSpan`, `HandlingUnitItem/_LayoutPosition/RowSpan`. Two-way; PATCH on resize.                                                                                  |
| `title`                   | Formatter on `HandlingUnitTypeOfContent` + `HandlingUnitNestedExternalID` (type "2") or `Material` (type "1").                                                                                        |
| `subtitle`                | Formatter on `_NestedHandlingUnit/GrossWeight`+`WeightUnit` (type "2") or `HandlingUnitQuantity`+`HandlingUnitQuantityUnit` (type "1"). Locale-aware via `NumberFormat`.                              |
| `state`                   | Formatter on the four lock flags from `_NestedHandlingUnit`. Priority: `EWMHUMovementChangeIsBlocked` over `EWMHUContentChangeIsBlocked` over `HandlingUnitIsClosed` over `EWMHandlingUnitIsInStock`. |
| `movable`, `displaceable` | `false` when `_NestedHandlingUnit/EWMHUMovementChangeIsBlocked` is set on a type "2" row; `true` for type "1".                                                                                        |

`HandlingUnitItemLayoutPosition` is a side-store entity, not part of standard `OP_HANDLINGUNIT_0001`. Standard EWM does not expose a layout extension, so consumers choose their own model for spatial UIs. The demo uses a 1:1 sibling entity reached through `_LayoutPosition`. `column`, `row`, `columnSpan`, and `rowSpan` accept any source.

**Write-back.** With `autoUpdate="true"` (default), drop and resize commits call `setColumn`, `setRow`, `setColumnSpan`, and `setRowSpan` on the item. TwoWay binding propagates these values to the V4 model as a queued PATCH. Submit through an `updateGroupId` aligned with your transaction boundaries. For server-confirmed flows, set `autoUpdate="false"` and write in `drop` or `resize` after a `requestSideEffects` round-trip.

For the working V4 demo (view XML, controller, formatters, drop log) see [Recipes: spatial/cellgrid (EWM V4)](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/gridvis-cellgrid.md#spatialcellgrid-ewm-v4).
