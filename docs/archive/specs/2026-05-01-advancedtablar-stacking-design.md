---
status: superseded
date: 2026-05-01
issue: 1
note: Set-semantics model superseded by recursive nested-rendering model. The demo's UX gap (no visual cue, no inspection affordance) was load-bearing evidence that "stacked children are invisible to the renderer" did not match the EWM mental model: an AdvancedTablar IS a handling unit, and sub-HUs have dimensions and occupy space within it. Replaced by nested coordinate frames in the new spec.
---

# gridvis: AdvancedTablarItem stacking (HU-in-HU) with consumer intervention events

**Author:** Marco Beier
**Target release:** 0.1.0

## Summary

Add stacking to `AdvancedTablar`: an item dragged onto an occupied cell can become a child of the occupant rather than swap with it. The relationship is a 0..1 association (`stackParent`) on each `AdvancedTablarItem` pointing at its parent. Stacked children are invisible to grid logic and to the renderer; the parent cell carries a CSS class hook and a `data-stack-depth` attribute counting direct children. Stack inspection UI (popovers, expansion views) is consumer territory.

Stacking is the EWM **pack** action; unstacking by dragging a child onto an empty cell is the **unpack** action. Both fire request/commit event pairs that consumers can intercept synchronously to drive backend round-trips, in line with the existing `dropRequested` / `drop` contract.

Disambiguation between swap and stack on an occupied cell is governed by a new `stackPriority` property on `AdvancedTablar` and an Alt-key modifier during drag. Locked items remain inert to all DnD, including stack drops on them and unstack pickups of them.

Scope is `AdvancedTablar`. `Tablar` does not get stacking; the simpler control stays simple.

## Motivation

Issue #1: warehouse handling units (HUs) nest. A smaller HU is packed inside a larger one and shares its grid position. The control today supports move and swap; it has no representation for "this HU now contains that HU". Consumers building an EWM front end need to express pack and unpack as native gestures, with full backend control over whether the action is permitted (weight limits, material compatibility, capacity, business rules).

The existing `dropRequested` event already shapes the right intervention point for sync backend gating. The current scope extends that surface rather than inventing a parallel event system.

## Scope decisions

- **AdvancedTablar only.** No Tablar parity. The property, association, event, renderer, and CSS additions live in `packages/lib/src/gridvis/advancedtablar/` and the demo recipe in `packages/demo-app/webapp/.../views/advancedtablar/`.
- **Set semantics, not sub-grid.** Stacked children form an unordered bag inside a parent. They have no position or layout within the parent footprint. This matches EWM packing (a container holds a set of inner containers, not an arrangement). A recursive sub-grid renderer is explicitly rejected.
- **Single source of truth: child-side association.** Each `AdvancedTablarItem` has a `stackParent` association of cardinality 0..1. The parent's children list is derived at render and event time by scanning `items` and bucketing by `stackParent`. No parent-side `children[]` aggregation; no derived state to keep consistent.
- **Native UI5 binding for `stackParent` is not supported by the framework.** UI5's public binding API has `bindProperty`, `bindAggregation`, `bindObject`. There is no `bindAssociation` (verified in `sap.ui.base.ManagedObject`, `mSettings` SINGLE_ASSOCIATION case bypasses `extractBindingInfo`). Initial wiring of the association from a model is therefore a consumer responsibility: a post-create pass over `items` that translates the model's parent identifier (e.g. an HU number) into the sibling `AdvancedTablarItem` reference and calls `setStackParent`. The lib README and demo-app document the recipe.
- **Reuse `dragDropAutoUpdate`.** The same control-level flag governs whether the library writes the association on stack and clears it on unstack, or whether it fires events only and lets the consumer mutate. Backend-gated EWM apps set the flag to `false`, fire EWM, then call `setStackParent` themselves on success.
- **One drop event surface.** `dropRequested` and `drop` extend their `action` parameter union from `"move" | "swap" | "blocked"` to `"move" | "swap" | "stack" | "blocked"`. Unstack is its own gesture (drag-out from a parent's children, or keyboard pop) and gets a parallel pair `unstackRequested` / `unstack`. There is no separate `stackRequested` event; stack is semantically a drop and rides the existing handler shape.
- **Alt is the modifier; default is "modifier required".** A new `stackPriority` enum on `AdvancedTablar` selects whether stack is reachable, requires the Alt modifier, or is the preferred action when both are eligible.
- **No library-painted badge default.** The library ships a CSS class hook (`ui5MiscUtilAdvancedTablarCell--stacked`) and a `data-stack-depth` attribute (direct-child count). Consumers paint the visual indicator themselves with the existing styling-contract doctrine (lib ships hooks, consumer brings paint).
- **No descendant counting, no max-depth property.** `getStackDepth()` on a parent reports direct-child count. Consumers needing transitive descendants walk children themselves. Maximum stack depth is a consumer-shaped business rule; consumers gate via `dropRequested` `preventDefault`.

## Public API

### `AdvancedTablarItem` additions

```ts
properties: {
    /**
     * When `true`, this item may participate in stacking: it can be dragged onto
     * an occupied cell to become a child of the occupant, and other stackable
     * items can be dragged onto it. Default `false`. Bindable.
     *
     * Has no effect when the parent AdvancedTablar's `stackPriority` is
     * `"Disabled"`. Has no effect on a locked item, which is always inert to
     * DnD regardless of `stackable`.
     */
    stackable: { type: "boolean", group: "Behavior", defaultValue: false },
},
associations: {
    /**
     * Reference to the AdvancedTablarItem that contains this item in a stack
     * (the "parent" handling unit). 0..1 cardinality: an item has at most one
     * parent at any time.
     *
     * When set, this item is treated as a stacked child: it is excluded from
     * grid-layout decisions (collision detection, indicator overlay, swap and
     * move resolution), is not rendered in the cell grid, and its `column` /
     * `row` properties are ignored until the association is cleared.
     *
     * UI5 does not bind associations natively. Set the reference by control
     * instance (or UI5 element ID) from consumer code, typically in a
     * post-create-pass that translates a domain identifier from the bound
     * model into the sibling control reference. See `packages/lib/README.md`
     * for the recipe.
     */
    stackParent: {
        type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
        multiple: false,
    },
},
```

`AdvancedTablarItem` gains a method:

```ts
/**
 * Returns the number of items whose `stackParent` association points at this
 * item. Direct children only, not transitive descendants. Computed by scanning
 * the parent AdvancedTablar's `items` aggregation; returns `0` for items that
 * have no parent control or whose parent has no items.
 */
getStackDepth(): number;
```

### `AdvancedTablar` additions

```ts
properties: {
    /**
     * Disambiguation policy for drops on an occupied cell when both swap and
     * stack are eligible (`dropSwapEnabled === true` and both items have
     * `stackable === true`).
     *
     * - `"Disabled"`: stacking is off control-wide. Items' `stackable` flag is
     *   ignored. `dropRequested.action` never reports `"stack"`.
     * - `"RequireModifier"` (default): swap is the default action; the user
     *   holds Alt during drag to elect stack instead.
     * - `"PreferStack"`: stack is the default action; the user holds Alt during
     *   drag to elect swap instead.
     *
     * The Alt modifier is read at drop time from the native pointer event
     * (`event.altKey`). Keyboard drops resolve as if no modifier were held;
     * keyboard-driven stacking is not supported in the initial scope.
     */
    stackPriority: {
        type: "ui5.misc.util.gridvis.advancedtablar.StackPriority",
        group: "Behavior",
        defaultValue: "RequireModifier",
    },
},
```

`StackPriority` is a new string-literal-union enum following the existing pattern (`SwapMode`, `PlacementMode`, `CornerShape`, `StartCorner`): a `.ts` declaring `type StackPriority = "Disabled" | "RequireModifier" | "PreferStack"`, a runtime object in `library.ts` registered via `DataType.registerEnum`, and listed in `Lib.init({ types: [...] })`.

### Events

`dropRequested` and `drop` extend their `action` parameter union to include `"stack"`. The parameter type stays `string` (UI5 metadata does not type-narrow event parameters), but the JSDoc and the TypeScript-side payload string union (in `.ts` source) is updated to `"move" | "swap" | "stack" | "blocked"`.

When `action === "stack"`:

- `occupyingItems` contains exactly one item: the prospective parent.
- `displacedPlacements` is empty.
- `targetColumn` / `targetRow` equal the parent's logical anchor (not the precise drop-pixel cell, which is meaningless for a stack).

Two new events:

```ts
events: {
    /**
     * Fired before a stacked child is extracted from its parent. Call
     * `preventDefault()` to deny.
     *
     * Triggered by:
     *   - dragging a stacked child onto an empty cell (mouse or future keyboard
     *     drag),
     *   - the keyboard unstack shortcut (Shift+Backspace on a focused parent
     *     with at least one direct child; pops the most recently added).
     *
     * Same synchronous-veto contract as `dropRequested`: `preventDefault()`
     * must be called inside the handler. Async permission checks must complete
     * before the gesture commits.
     */
    unstackRequested: {
        allowPreventDefault: true,
        parameters: {
            /** The item being unstacked (the child) */
            item: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            /** The previous parent (the item the child was nested in) */
            previousParent: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            /** 1-based column the child will land at after extraction */
            targetColumn: { type: "int" },
            /** 1-based row the child will land at after extraction */
            targetRow: { type: "int" },
            /** The native browser event; undefined for keyboard pops */
            browserEvent: { type: "object" },
        },
    },
    /**
     * Fired after an unstack has been processed (or denied).
     */
    unstack: {
        parameters: {
            item: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            previousParent: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            /** 1-based column the child landed at */
            targetColumn: { type: "int" },
            /** 1-based row the child landed at */
            targetRow: { type: "int" },
            /** The outcome of the unstack */
            result: { type: "object" },
            browserEvent: { type: "object" },
        },
    },
},
```

`result` is the existing `AdvancedTablarDragResult` shape (`{ success: boolean, reason: string }`).

## Drop action resolution

`_resolveDropAction` decides the action from the dragged item's parent state, the target cell, the parent's `stackPriority`, and `event.altKey`. Two predicates simplify the rules:

- `targetStackable(t)`: `t.getStackable() === true && !t.getLocked()`. The dragged item's `stackable` is also required for any stack action; if it is false, all `"stack"` rows below resolve as the next-listed branch.
- `stackChosen(priority, alt)`: returns `true` when stack is the elected action.
    - `"Disabled"`: always `false`.
    - `"RequireModifier"`: `true` iff `alt`.
    - `"PreferStack"`: `true` iff `!alt`.

**Source has no `stackParent` (top-level drag):**

| Target                                                                                                             | Resolution                                                     |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Empty cell                                                                                                         | `"move"`                                                       |
| Occupied, single occupant, occupant locked                                                                         | `"blocked"`                                                    |
| Occupied, single occupant, occupant unlocked, `dragged.stackable && targetStackable(occupant) && stackChosen(...)` | `"stack"`                                                      |
| Occupied, single occupant, occupant unlocked, otherwise                                                            | existing swap rules (`"swap"` or `"blocked"`)                  |
| Occupied, multiple occupants                                                                                       | existing multi-swap rules; stack ineligible (ambiguous parent) |

**Source has a `stackParent` (drag-out from a stack):**

| Target                                                                                                   | Resolution                                                                          |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Empty cell                                                                                               | `"unstack"` (routed through `unstackRequested` / `unstack`, not `dropRequested`)    |
| Occupied, locked occupant                                                                                | `"blocked"`                                                                         |
| Occupied, single unlocked occupant, `dragged.stackable && targetStackable(occupant) && stackChosen(...)` | re-pack (`"unstack"` then `"stack"` in one commit)                                  |
| Occupied, single unlocked occupant, otherwise                                                            | `"blocked"` (no swap fallback: a stacked child has no source rectangle on the grid) |
| Occupied, multiple occupants                                                                             | `"blocked"` (ambiguous parent)                                                      |

The `"unstack"` branch is not surfaced through `dropRequested.action` (which keeps its `"move" | "swap" | "stack" | "blocked"` vocabulary). Drag-out drops route through `unstackRequested` / `unstack`. A re-pack drop fires `unstackRequested` for the source side and `dropRequested` with `action: "stack"` for the destination side, in that order; both must be allowed for the commit to land.

`stackPriority === "Disabled"` collapses every `"stack"` and re-pack row above to its non-stack alternative or to `"blocked"`. Consumers who never opt in see no behaviour change.

## Renderer changes

The renderer's `items` iteration filters out parented children:

```ts
const visibleItems = control.getItems().filter((item) => !item.getStackParent());
```

Every item collection in the renderer (cell loop, FLIP capture, debug overlay, indicator overlay, hit-testing) reads `visibleItems` instead. Items whose `stackParent` resolves to a control no longer in the parent's `items` aggregation (dangling) are still hidden; they appear in DOM as detached elements only when the consumer mounts them elsewhere.

The cell renderer adds:

- class `ui5MiscUtilAdvancedTablarCell--stacked` on any item that has at least one direct child (i.e. some item's `stackParent` points at it),
- attribute `data-stack-depth="N"` on the same cell, where `N` is the direct-child count.

Both are absent on items with no children. The depth count is computed once per render via a single pass over `items`.

The `_resolveDropAction` engine, the swap helpers in `AdvancedTablarGridHelper`, and `findMultiItemDisplacement` filter the same way: stacked children are invisible to collision and displacement logic. This is the load-bearing simplification: no engine code path needs to know about stacking; the filter at the entry of each pass is sufficient.

## CSS contract

The library ships only the class hook and the data attribute. No selectors, no theme variables, no badge content. Consumer styling examples live in `packages/demo-app/webapp/.../views/advancedtablar/` and are referenced from `packages/demo-app/README.md`. Common consumer patterns documented in the demo-app README:

- Count badge in corner via `::after { content: attr(data-stack-depth); ... }`.
- Layered shadow effect via `box-shadow` to evoke a stack of cards.
- Color-coded by depth via attribute selectors.

The `state` CSS class mechanism is unchanged. Stacking is structural, not state; the two compose freely (a stacked cell can also be `--occupied`, `--error`, etc.).

## Keyboard

- **Drag with Alt:** Alt held during a mouse drag elects stack vs swap per `stackPriority`. Consistent with desktop file-manager DnD-with-modifier semantics.
- **Keyboard pop (Shift+Backspace):** when focus is on an item with `getStackDepth() > 0`, Shift+Backspace pops the most recently added child to the parent's cell with `placementMode: NearestFit` if the cell is occupied. Fires `unstackRequested` then `unstack`. Locked children (any depth) are skipped; if the most recent child is locked, the next-most is tried, and so on; if all children are locked, the gesture is a no-op.
- **Keyboard stack:** explicitly out of scope for the initial release. Modifier-driven stack-on-drop applies to mouse drags only; keyboard drops resolve as if no modifier were held. A future iteration can add a keyboard ratchet (e.g. Alt held while pressing Enter on a swap target) if consumers ask.

## Locked semantics

`locked: true` on an item:

- blocks the item from being picked up (existing behaviour),
- blocks the item from being chosen as a stack destination (new): `dropRequested.action` falls back to `"swap"` or `"blocked"` per the matrix even when both items are stackable,
- blocks the item from being unstacked, including via keyboard pop or drag-out (new): `unstackRequested` does not fire for a locked child; the gesture is rejected silently with no event.

The intent is parity with current locked semantics: a locked item is fully inert to DnD. Stacking and unstacking are DnD.

## Backend integration

The pattern for backend-gated stack and unstack mirrors the existing manual-commit recipe for swap and move:

1. Set `dragDropAutoUpdate: false` on the `AdvancedTablar`.
2. Listen on `dropRequested` / `unstackRequested` for early sync veto (cheap, local rules).
3. Listen on `drop` / `unstack` for the post-commit hook. Since `dragDropAutoUpdate` is false, the control fires the event without mutating; the consumer extracts the domain key from `item.getKey()`, calls EWM, and on success writes back via `setStackParent` (stack), `setStackParent(null)` plus `setColumn` / `setRow` (unstack), or `setColumn` / `setRow` (move/swap).
4. On EWM failure, the consumer does nothing. The control's state is unchanged. No rollback logic in the library.

Optimistic UI is available by leaving `dragDropAutoUpdate: true` and reverting in the `drop` / `unstack` handler on backend failure (call `setStackParent` to restore). This is identical to today's optimistic-swap pattern.

The demo-app ships one EWM-shaped recipe under `packages/demo-app/webapp/.../views/advancedtablar/Stacking.view.xml` (or equivalent) demonstrating both modes and at least one async EWM mock-server call gating a pack action.

## Initial wiring recipe

When initial backend state already has nested HUs, the consumer wires the `stackParent` association after the `items` aggregation has materialized. Sketch:

```ts
// AdvancedTablar bound to /HUSet, each row carries HuNumber and ParentHuNumber
this.byId("tablar").attachModelContextChange(() => {
	const items = this.byId("tablar").getItems();
	const byKey = new Map(items.map((it) => [it.getKey(), it]));
	for (const item of items) {
		const ctx = item.getBindingContext();
		const parentHuNumber = ctx?.getProperty("ParentHuNumber");
		if (parentHuNumber) {
			const parent = byKey.get(parentHuNumber);
			if (parent) item.setStackParent(parent);
		}
	}
});
```

The actual recipe in the demo-app uses whatever lifecycle hook fits the data flow (`updateFinished` on a list parent, `dataReceived` on the binding, an explicit `wireStackParents()` call). The lib README documents the pattern abstractly; the demo-app shows one concrete instantiation.

## Migration notes

Existing consumers see no behaviour change as long as they do not opt in:

- `stackable` defaults to `false` on items.
- `stackPriority` defaults to `"RequireModifier"` on the parent. Stack only occurs when both items are stackable AND the user holds Alt; the default action on an occupied cell stays swap.
- The `dropRequested.action` parameter union widens. Consumers writing exhaustive `switch (action)` statements get a TypeScript error on the new `"stack"` arm (a deliberate compile-time signal). The migration is one new case clause.
- The `drop` event sees the same widening with the same migration cost.
- No existing properties, events, or methods are removed or renamed.

## Testing strategy

Two layers, mirroring how the resize feature is tested.

**Engine-level QUnit (`AdvancedTablar.qunit.ts`, internals cast pattern):**

- `_resolveDropAction` returns the right `action` for each row of the matrix above. One test per row.
- Filter: `_resolveDropAction` and `findMultiItemDisplacement` ignore items with `stackParent` set.
- Event semantics: `dropRequested.preventDefault()` blocks stack just like it blocks swap and move.
- Re-pack: a single drop on a different occupied parent with Alt fires both `unstackRequested` and `dropRequested` in order, and either veto prevents commit.
- Locked: locked target rejects stack; locked child rejects unstack via keyboard pop.
- `stackPriority === "Disabled"` short-circuits stack everywhere.

**Renderer / DOM QUnit:**

- `--stacked` class and `data-stack-depth` attribute appear on parents and update on `setStackParent` writes.
- Children produce no DOM in the cell grid; the visible item count equals `items.filter(!stackParent).length`.
- Keyboard pop (Shift+Backspace) on a focused parent fires the event pair and updates the DOM.

**WDIO/QUnit integration suite:** one end-to-end test that drags item A onto item B with Alt, asserts the stack DOM result, then drags A out onto an empty cell and asserts the unstack result.

**Manual repro for the demo-app recipe:** the EWM-shaped view demonstrates both auto-commit and manual-commit paths, with the mock server gating one pack action async.

## Open questions

- **Multi-item drop with stack:** the current scope rejects stack when the dragged item collides with more than one occupant. A future iteration could allow "stack into the dominant occupant when ambiguity is resolvable", out of scope here.
- **Cross-control stacking (drag from one AdvancedTablar to another):** out of scope; the existing DnD path is intra-control. If extended later, `stackParent` referencing a sibling in a different control container is legal at the UI5 level but introduces aggregation-mobility questions that this scope does not address.
- **Animation on stack and unstack:** out of scope for the initial release. The existing FLIP path captures position changes for swap; a stack drop visually disappears (parent gains depth, child has no exit position). A future iteration can add a "shrink into parent" animation if it tests well.

## Non-goals

- Recursive sub-grid layout inside a parent footprint.
- Library-side max-stack-depth property.
- Library-side descendant counting (transitive).
- Library-painted badge default styling.
- Stack inspection UI (popover, expansion view): consumer-shaped.
- Backend rollback or retry logic on failed pack/unpack.
- Tablar parity.
