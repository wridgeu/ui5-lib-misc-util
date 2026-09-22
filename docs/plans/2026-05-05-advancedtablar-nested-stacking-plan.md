---
status: superseded
date: 2026-05-05
shipped_in: PR#88
related_spec: ../specs/2026-05-05-advancedtablar-nested-stacking-design.md
issue: 1
supersedes: ./2026-05-01-advancedtablar-stacking-plan.md
note: Superseded along with its spec by ../specs/2026-09-22-gridvis-model-driven-stacking-design.md, which keeps the frame model and replaces the `stackParent` association with the bindable `stackParentKey`. The work described here did land on the stacking branch. Task checkboxes are left as written; see the related spec's note for the API deltas. Step 3.2 / 3.12's seed-via-`modelContextChange` recipe was dropped for the demo, which declares the parent link in the XML view instead.
---

# AdvancedTablar nested stacking implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

## Approach

Replace the set-semantics stacking from the previous spec with recursive coordinate frames. Each `AdvancedTablarItem` is either atomic (`innerColumns === 1 && innerRows === 1`, default) or a container. Containers render a CSS-Grid frame inside their footprint, holding their stacked children. Children's `column` / `row` / spans are interpreted in the parent frame. Drops carry `targetParent`; cross-frame drops are `"stack"` or `"unstack"`; within-frame drops keep `"move"` / `"swap"` semantics.

The work splits into three phases:

1. **Reset.** Strip set-semantics code (the `stackable` property, `stackPriority`, `unstackRequested` / `unstack` events, the Alt-modifier branch, the keyboard-pop handler, the demo-app set-semantics view). Keep `stackParent` association, keep the renderer's filter for top-level items, keep the QUnit harness modules but rewrite their assertions to the new model.
2. **Build the frame model.** Add `innerColumns` / `innerRows` to the item, make the renderer recursive, route the engine through frame-aware helpers, augment `dropRequested` / `drop` with `targetParent` / `sourceParent` and the `"stack"` / `"unstack"` action values, add cycle-checking `setStackParent`.
3. **Wire the demo + tests.** Build a 3-level HU tree harness with leaf and container HUs, write the QUnit suite to lock the new contract, run `npm run check`.

The previous spec's findings F1-F19 either dissolve under the new model (F1, F2, F3, F5, F10, F12, F14, F18) or remain as small mechanical fixes that fold naturally into phase 2 (F4 normalize truthy, F8 setStackParent clearing pattern, F9 redundant casts, F15 cycle JSDoc, F16 typed parent cast, F11/F7 wiring lifecycle in the new demo).

## Phase 1 - Reset

- [ ] **1.1** Mark previous spec / plan superseded (already done).
- [ ] **1.2** In `packages/lib/src/gridvis/advancedtablar/AdvancedTablarItem.ts`:
    - Remove `stackable` property.
    - Keep `stackParent` association as-is.
    - Remove `getStackDepth()` (will be re-added in 2.4 with frame-aware semantics).
- [ ] **1.3** In `packages/lib/src/gridvis/advancedtablar/AdvancedTablar.ts`:
    - Remove `stackPriority` property.
    - Remove `unstackRequested` and `unstack` events.
    - Remove the Alt-modifier branches in `_resolveDropAction`.
    - Remove the `_handleKeyboardUnstack` private method and its `Shift+Backspace` branch in `onkeydown`.
    - Remove the drag-out (stacked-child) branch in `_onDrop` (the block at L2030-L2192 in the current source).
    - Keep `_getVisibleItems` for now (renamed in 2.5).
- [ ] **1.4** Delete `packages/lib/src/gridvis/advancedtablar/StackPriority.ts`.
- [ ] **1.5** In `packages/lib/src/library.ts`:
    - Remove `StackPriority` enum registration.
- [ ] **1.6** In `packages/lib/src/messagebundle.properties`:
    - Remove the `ADVANCEDTABLAR_A11Y_STACK_*`, `ADVANCEDTABLAR_A11Y_UNSTACK_*` keys (will be re-added in 2.10 if/when the new model fires distinct announcements).
- [ ] **1.7** In `packages/lib/src/gridvis/advancedtablar/themes/base/AdvancedTablar.less`:
    - Remove the `--stacked` rule(s).
- [ ] **1.8** In `packages/demo-app/`:
    - Delete `webapp/controller/GridvisAdvancedTablarStacking.controller.ts`.
    - Delete `webapp/view/GridvisAdvancedTablarStacking.view.xml`.
    - Remove the route entry in `webapp/manifest.json`.
    - Remove the Overview tile in `webapp/view/Overview.view.xml`.
    - Remove the per-item `stackable` / `stackPriority` exposure in `webapp/controller/GridvisAdvancedTablar.controller.ts` and its view (added in commit `e57ec05`).
- [ ] **1.9** In `packages/lib/test/qunit/gridvis/advancedtablar/`:
    - Delete the QUnit modules added for set-semantics stacking. The grep at review time showed: stack drop action resolution, stack drop commit + events, drag-out unstack, keyboard unstack pop, locked invariants for stacking, focus restoration with stacked children. Some assertions will be re-added under the new model in phase 2; do not try to salvage in this phase, write fresh.
    - Delete `packages/lib/test/qunit/gridvis/advancedtablar/AdvancedTablarItem.qunit.ts`'s stacking section if it has one (added in commit `5b6c6d4`).
- [ ] **1.10** Run `npm run check`. Reset must leave the lib in a green state with the previous draft fully removed before phase 2 starts.

## Phase 2 - Frame model

### 2A - Item-side metadata

- [ ] **2.1** In `AdvancedTablarItem.ts`:
    - Add `innerColumns: { type: "int", group: "Behavior", defaultValue: 1 }`.
    - Add `innerRows: { type: "int", group: "Behavior", defaultValue: 1 }`.
    - Add JSDoc explaining: defaults make the item atomic; >1 makes it a container; setting either while the item has children that fall outside the new frame is undefined-behaviour for the consumer to resolve.
- [ ] **2.2** Override `setStackParent` in `AdvancedTablarItem.ts` to walk the candidate parent's ancestor chain and throw `Error("AdvancedTablarItem.setStackParent: cycle detected")` if the chain contains `this`. `null` / `undefined` clears the association without checking.
- [ ] **2.3** Add `isContainer()` method: `getInnerColumns() > 1 || getInnerRows() > 1`.
- [ ] **2.4** Add `getStackChildren()`: walk the root tablar's `getItems()` (via `getParent()` cast to `AdvancedTablar`), return items whose `getStackParent() === this.getId()`. Returns `[]` if not adopted by a tablar.
- [ ] **2.5** Add `getStackDepth()` returning `getStackChildren().length`.
- [ ] **2.6** Add `getStackAncestors()` walking `getStackParent()` chain, returning ancestors root-first (excluding self). Returns `[]` if root-level.
- [ ] **2.7** Run `npm run generate-interfaces` in `packages/lib`. Verify `AdvancedTablarItem.gen.d.ts` updates.

### 2B - Tablar property and event surface

- [ ] **2.8** In `AdvancedTablar.ts`:
    - Add to `dropRequested.parameters`: `targetParent: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" }` (UI5 metadata cannot type as nullable; document in JSDoc that `null` means root frame).
    - Update `dropRequested.parameters.action` JSDoc: union is `"move" | "swap" | "stack" | "unstack" | "blocked"`.
    - Add to `drop.parameters`: `sourceParent` (analogous), `targetParent`. Update `action` JSDoc.
- [ ] **2.9** Update the `AdvancedTablar` JSDoc class block to describe the recursive coordinate model.

### 2C - Frame-aware engine

- [ ] **2.10** Define a `Frame` type local to `AdvancedTablar.ts`:
    ```ts
    interface Frame {
    	host: AdvancedTablar | AdvancedTablarItem;
    	items: AdvancedTablarItem[];
    	columns: number;
    	rows: number;
    	parent: AdvancedTablarItem | null; // null === root
    }
    ```
- [ ] **2.11** Add private helpers:
    - `_getRootFrame(): Frame` - returns frame for root: `{ host: this, items: getItems().filter(i => !i.getStackParent()), columns, rows, parent: null }`.
    - `_getItemFrame(parent: AdvancedTablarItem): Frame` - returns frame for a container: `{ host: parent, items: parent.getStackChildren(), columns: parent.getInnerColumns(), rows: parent.getInnerRows(), parent }`.
    - `_findFrameAt(x, y, root: Frame): { frame: Frame, col: number, row: number } | null` - pixel-space hit-test that descends into nested grids based on DOM. Returns the deepest frame containing the point and the inner-frame logical coordinates. Used by drop and indicator paths.
- [ ] **2.12** Replace `_getVisibleItems()` with `_getRootFrame().items` at every call site. Remove the helper.
- [ ] **2.13** Refactor `_resolveDropAction(...)` to take a `Frame` instead of a flat `items` reference and resolve the action per the new matrix:
    - Cycle check first: if dragged item is an ancestor of `frame.parent`, return `"blocked"`.
    - Atomic-target check: if `frame.parent !== null` and `!frame.parent.isContainer()`, return `"blocked"`. (Reachable when consumer passes a non-container as target; the indicator path should not, but defensive.)
    - Within-frame: `frame.parent === draggedItem.getStackParent() || (frame.parent === null && draggedItem.getStackParent() === null)`. Compute via `checkCollision` against `frame.items`. `move` / `swap` per existing logic.
    - Cross-frame:
        - `frame.parent === null`: action is `"unstack"`.
        - else: action is `"stack"`.
    - Apply `dropFilter`.

### 2D - Renderer recursion

- [ ] **2.14** Refactor `AdvancedTablarRenderer.renderGrid` into a `renderFrame(rm, frame: Frame)` that emits the CSS-Grid container.
- [ ] **2.15** Refactor the per-item loop body into `renderCell(rm, item, frame)` that:
    - Emits the cell `div` with `grid-column` / `grid-row` from the item's coordinates and the frame's dimensions for clamping.
    - For atomic items: render `title` / `subtitle` / `content` as before.
    - For container items: render a `containerHeader` strip (title + subtitle, fixed height), then call `renderFrame(rm, _getItemFrame(item))` for the inner grid.
- [ ] **2.16** Inner-grid CSS: emit `grid-template-columns: repeat(N, minmax(0, 1fr))` and `grid-template-rows: repeat(M, minmax(0, 1fr))`. No `cellWidth` / `cellHeight` for inner frames in v0.1.0.
- [ ] **2.17** Indicator overlay per frame: each frame renders its own `.ui5MiscUtilAdvancedTablarIndicatorGrid` as the last child. The drag handler updates only the active frame's overlay.
- [ ] **2.18** `data-stack-depth` and `--container` class on container cells; remove `--stacked` (gone with the previous model).
- [ ] **2.19** ARIA: each frame is its own `role=list`. `posinset` / `setsize` count within frame. `aria-keyshortcuts` no longer advertises `Shift+Backspace`.

### 2E - DnD wire-up across frames

- [ ] **2.20** Pointer drop (`_onDrop`): use `_findFrameAt` from the drop event coords to determine `targetParent` (the frame's `parent`) and inner column/row. Pass into `_resolveDropAction` with the resolved frame. On commit, write `stackParent`, `column`, `row` per the action:
    - `"move"`: write column/row in source frame.
    - `"swap"`: write column/row of dragged + displaced, both in same frame.
    - `"stack"`: write `stackParent = frame.parent`, column/row in new frame.
    - `"unstack"`: write `stackParent = null`, column/row in root frame.
- [ ] **2.21** Indicator update during drag: walk frames as the pointer moves; the indicator renders inside whichever frame the pointer is currently over.
- [ ] **2.22** Keyboard drag: pick up with Space, arrows move within current frame. Edge-cross is implicit via arrow-key navigation while not dragging (handled in 2.23). For now keyboard drag stays within the source frame; cross-frame keyboard drag is a follow-up.
- [ ] **2.23** Roving tabindex per frame: `_focusedItemIndex` becomes `_focusedItem` (the actual item reference) so it survives re-renders that change indices. Arrow-key navigation:
    - Within frame: existing behaviour.
    - Down from a container cell or its header: enters the container's first cell.
    - Up from the first row of an inner frame: returns to the container cell.
    - Left/right at frame edges: bubbles to the parent frame.

### 2F - Interactions with existing features

- [ ] **2.24** Resize: continues to work per item, in its own frame's coordinate space. Container's outer footprint resizes; inner grid auto-reflows.
- [ ] **2.25** Rotation: container rotation rotates the outer footprint. Inner grid re-derives its track sizes (no special-casing needed: `1fr` tracks adapt).
- [ ] **2.26** FLIP: existing `getBoundingClientRect` capture is viewport-absolute; cross-frame swap/move animations work without modification. Verify in 3.6.
- [ ] **2.27** `dropFilter`: pass `targetParent` in the call signature: `(draggedItem, column, row, occupyingItems, displacedPlacements, targetParent) => boolean`. Existing consumers ignore the new arg. Document in JSDoc.

## Phase 3 - Demo + tests

### 3A - Demo

- [ ] **3.1** Re-create `packages/demo-app/webapp/view/GridvisAdvancedTablarStacking.view.xml` with a 3-level HU tree:
    - Root: 6×4 tablar.
    - HU-1001 (Pallet, 2×2 footprint, `innerColumns="3" innerRows="2"`).
    - HU-1002 (Pallet, atomic 1×1).
    - HU-X (Sealed, 1×1 atomic) - kept as a `dropFilter`-driven veto demo.
    - Inside HU-1001: HU-2001 (Carton, 1×1, `innerColumns="2" innerRows="2"`); HU-2002 (Carton, 1×1 atomic); HU-2003 (Carton, 2×1 atomic).
    - Inside HU-2001: HU-3001 (Tote, 1×1 atomic), HU-3002 (Tote, 1×1 atomic).
- [ ] **3.2** Re-create the controller with a `_seedInitialStack` that wires `setStackParent` recursively. Use `attachEventOnce("modelContextChange", ...)` instead of `attachAfterRendering` (addresses F7 + F11).
- [ ] **3.3** Demo controls panel: keep `dragDropAutoUpdate` toggle, drop the `stackPriority` segmented button (no longer applicable), keep simulated-backend-delay switch and Reset.
- [ ] **3.4** Demo `dropFilter`: HU-X rejects all incoming children (atomic so it can't anyway, but illustrates the override path); a depth cap of 4 levels via `getStackAncestors().length`.
- [ ] **3.5** Demo CSS: light styling on `--container` (subtle inner border, header strip background tied to `state`), no badge needed (children are visible).

### 3B - Tests

- [ ] **3.6** Engine QUnit (`AdvancedTablar.qunit.ts`):
    - `_resolveDropAction` matrix: within-frame move, within-frame swap, cross-frame stack (atomic source → container target), cross-frame unstack (child → root), cross-frame stack (child → different container), atomic-target rejection, cycle rejection.
    - `setStackParent` cycle check throws.
    - `dropFilter` receives `targetParent`.
- [ ] **3.7** Renderer QUnit:
    - Container item emits inner grid DOM.
    - Inner grid `data-stack-depth` matches child count.
    - Atomic item with `content` aggregation logs warning when set on a container (one-time, per id).
    - Roving tabindex per frame: only one cell across the entire tree carries `tabindex="0"`.
- [ ] **3.8** Keyboard QUnit:
    - Down-arrow on container cell enters first inner cell.
    - Up from first inner row returns to container.
    - `R` rotation works on container; inner grid re-renders.
- [ ] **3.9** Locked invariants QUnit:
    - Locked container rejects pickup of itself.
    - Locked container rejects new children (stack-into-it is `"blocked"`).
    - Locked container's existing children remain interactive.
- [ ] **3.10** Integration WDIO: drag a leaf into a 2-level nested container; verify final DOM shape and `stackParent` chain.

### 3C - Documentation

- [ ] **3.11** Rewrite `packages/lib/README.md` § Stacking section to describe the nested model: `innerColumns` / `innerRows`, no `stackable`, no `stackPriority`, `targetParent` payload, `"stack"` / `"unstack"` actions, cycle prevention. Drop the `--stacked` class hook documentation.
- [ ] **3.12** Rewrite `packages/demo-app/README.md` § advancedtablar > stacking to point at the new view, describe the 3-level HU tree, the seed-via-`modelContextChange` recipe.
- [ ] **3.13** `since` tags: still 0.1.0 (pre-release); no change.

### 3D - Lint, typecheck, ship

- [ ] **3.14** `npm run check` (fmt:check + lint + lint:ui5 + typecheck) green.
- [ ] **3.15** `npm test` (WDIO/QUnit) green.
- [ ] **3.16** Manual smoke-test in the demo:
    - Pack: drag HU-3001 from inside HU-2001 onto a free cell in HU-1001 (cross-frame stack, depth -1).
    - Unpack: drag HU-2002 from inside HU-1001 onto a root-level free cell (unstack to root).
    - Re-pack: drag HU-2002 from inside HU-1001 directly into HU-2001's inner frame (cross-frame stack, depth same).
    - Cycle: programmatically attempt `HU-1001.setStackParent(HU-2001)` (where HU-2001 is already inside HU-1001) and verify the throw.
    - dropFilter: HU-X refuses an incoming child.
- [ ] **3.17** Single squash commit per phase or per logical chunk; PR stays on `feat/advancedtablar-stacking`.

## Risks and rollbacks

- **Renderer recursion correctness.** The single biggest risk. If the recursion model breaks, the indicator overlay misalignments are subtle and only surface in DnD. Mitigation: write a focused renderer-QUnit test (3.7) that snapshots the DOM for a known 2-level tree before wiring DnD.
- **Hit-test across nested grids.** `_findFrameAt` needs to descend into the inner grid that contains the pointer. Rely on `document.elementFromPoint` plus a walk up the DOM looking for `[data-advancedtablar-key]`; the closest match identifies the cell, and the cell's parent identifies the frame. Implementation will likely need adjustment after the first manual smoke test.
- **Keyboard frame-cross feel.** Down-arrow entering a container is a non-standard gesture; verify with NVDA whether it announces "entering pallet 1001" sensibly. May need an `aria-describedby` link from the inner frame back to the parent.
- **Migration cost in tests.** ~1100 lines added in the previous draft's `AdvancedTablar.qunit.ts` will be deleted in 1.9 and rewritten in 3.6. This is intentional - the assertions baked in set-semantics shape and would mislead more than they help.

## Out of scope (revisit post-0.1.0)

- Per-parent overrides of root properties (`placementMode` / `swapMode` / `dropFilter` / `dragDropEnabled`).
- Cross-frame keyboard drag (initiate Space in frame A, drop in frame B).
- `containerHeader` aggregation for custom container chrome.
- Per-parent `innerCellWidth` / `innerCellHeight` properties.
- Animation of the source-frame reflow when a child unstacks (the source frame's other children reflow if any; FLIP captures source-frame children too).
