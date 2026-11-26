---
status: implemented
date: 2026-09-22
issue: 105
supersedes: ./2026-05-05-advancedtablar-nested-stacking-design.md
note: The carried-over locked semantics (line 54) are now settled. `locked` is positional only; a locked container still admits `stack` drops and its children can still leave. Sealing is a consumer rule vetoed in `dropRequested`. The predecessor spec's note left this open. Names in the body predate issue 106, which renamed AdvancedTablar to CellGrid, stackParentKey to parentKey, present to visible, and the stack and unstack actions to Nest and Unnest.
---

# gridvis: model-driven stacking and binding against a read-only service

**Author:** Marco Beier
**Target release:** 0.1.0

## Summary

Nested stacking stays exactly as the superseded spec built it: container items, inner coordinate frames, recursive rendering, frame-scoped collision and drag-and-drop, the `stack` / `unstack` drop actions, frame-aware arrow navigation. Only the parent-naming mechanism changes.

`AdvancedTablarItem.stackParent`, a UI5 association holding a control id, is replaced by `AdvancedTablarItem.stackParentKey`, a bindable `string` holding a domain key. `AdvancedTablar` resolves those keys against an index of its own items' `key` values. `key` is promoted from a display and DOM-attribute value to load-bearing identity, and both root controls gain a `key` of their own so a frame has a domain identity the drop payload can carry.

Alongside that, three gaps that only appear once the controls are bound to a real service are closed: `Tablar` gains `dragDropAutoUpdate` so it can be used against a service whose entity sets are read-only, both item types gain `present` so "exists in the model but is not placed" is expressible, and both renderers warn on an out-of-range position instead of emitting invalid CSS.

## Motivation

### The association cannot be driven from a model

This is structural, not a gap in the wiring recipe. `ManagedObject.prototype.clone` remaps association ids only when the target id is in `aLocalIds`. That array is built once per clone at `ManagedObject.js:4510-4514` (sap.ui.core 1.127) from `this.findAggregatedObjects(true, null, true)` plus the template's own id, so it covers the template's own subtree and nothing else. The scalar association branch at `:4594-4600` appends the clone suffix on an `indexOf` hit and otherwise assigns the id through untouched.

An `AdvancedTablarItem` template's `stackParent` points at a sibling item, which is never inside the template's own subtree. Under `items="{...}"` the id is therefore copied verbatim into every clone, and every clone's `stackParent` resolves to the template element rather than to a sibling clone. No amount of resolution cleverness on our side changes what the framework copied.

The demo harness shipping hand-written static XML with literal `stackParent="hu1001"` values is the visible symptom. Nesting has never been drivable from a model, which makes it unusable for the case the feature exists to serve.

A flat collection plus a foreign-key column, which is how the reviewed EWM handling-unit service models nesting, is consumed directly by a bindable `string` property.

### A read-only service cannot use the documented write-back flow

The library's documented server-backed pattern is a `TwoWay` binding on `column` / `row` plus `dragDropAutoUpdate="true"`. That works against an updatable layout entity, which is what the existing V4 demo route binds.

The reviewed service marks every entity set `sap:updatable="false"` and carries `Capabilities.UpdateRestrictions/Updatable=false`. Positions move only through a function import. The supported flow is `dragDropAutoUpdate="false"`, commit from `drop`, refresh the binding. `AdvancedTablar` supports it. `Tablar` does not: `_applyMoveOrSwap` calls `setColumn` / `setRow` unconditionally, so a consumer has to revert the control's own write on every drop.

### An unplaced item collapses onto the first cell

`ManagedObject.prototype.validateProperty` maps `null` and `undefined` to the property's default value. `column` and `row` default to `1`.

An item that exists in the collection but carries no position therefore binds to column 1, row 1, silently, along with every other such item. They pile onto one cell and the collision engine then reasons about a layout that does not match the data. Nothing in the API expresses "this item is in the model but is not on the grid".

## What carries over unchanged

Everything in the superseded spec except the naming mechanism:

- Container items: `innerColumns` / `innerRows` greater than `1` makes an item a container; `1, 1` is atomic and rejects stack drops.
- Recursive coordinate frames and recursive rendering, one CSS Grid per frame, unbounded depth.
- Frame-scoped collision, swap, drop indicator and drag offset.
- The `move` / `swap` / `stack` / `unstack` / `blocked` action union on one `dropRequested` / `drop` event family.
- `targetParent` / `sourceParent` control references on the drop payloads.
- Frame-aware arrow navigation, per-frame `role="list"`, the container header strip, the CSS contract, the locked semantics.
- Property inheritance from the root control: `placementMode`, `swapMode`, `dropFilter`, `dragDropEnabled`, `dropSwapEnabled`, `dragDropAutoUpdate`, `resizeEnabled`.

## Scope decisions

- **One way to express nesting.** `stackParent` and `setStackParent` are removed outright rather than kept alongside `stackParentKey`. Two mechanisms for one relationship would mean precedence rules to document, test and explain. Nothing published has seen the association: the library is pre-release and the branch carrying stacking is unmerged.
- **The key index lives on the tablar, not the item.** `AdvancedTablar` owns a `Map<string, AdvancedTablarItem>` over its own items' `key` values. Item-level `getStackChildren` / `getStackAncestors` / `getStackChildCount` delegate to the owning tablar, so resolution is O(1) per link instead of a scan per call.
- **The index is invalidated, not recomputed eagerly.** `AdvancedTablar.invalidate()` marks the index dirty and the next read rebuilds it. Every write that can change resolution (`items` mutation, `setKey`, `setStackParentKey`) invalidates the item, which propagates to the parent control through `ManagedObject.prototype.invalidate`, so a stale index cannot be read after a change. Rebuild cost is one pass over `items`.
- **Resolution warns, it never throws.** Cycle detection moves from `setStackParent` into the index build. A throwing setter is correct for an imperative API where the caller chose the order of writes. A bound property receives values in whatever order the model applies them, so a cycle that exists only between two binding updates is expected and must not tear down the view.
- **Warnings are emitted during the index build, not per query.** The build runs once per change, which gives each distinct problem one warning per change rather than one per render or one per hit test. Warnings go through `sap/base/Log` with the control's existing log component, matching the renderer's existing warnings, rather than raw `console.warn`.
- **`key` is required for nesting, optional otherwise.** An item with an empty `key` can still be placed, dragged and rendered. It just cannot be named as a parent. Nothing forces consumers who do not nest to supply keys.
- **Duplicate keys are a defect with a defined outcome.** The index build warns and the first item with that key wins. Silently picking one without saying so would make a data bug look like a layout bug.
- **`getStackAncestors()` is scoped to one tablar.** Resolution through a key index cannot reach another tablar's items by construction. The association-based version could report a cross-tablar ancestor, which never rendered anyway, so the reach is dropped rather than reproduced.
- **`present` means absent from the grid, not absent from the layout maths.** `DynamicGridItem.present` participates in redistribution because that control reflows. `Tablar` and `AdvancedTablar` have fixed grids with authored positions, so a non-present item simply does not take part: not rendered, not a collision occupant, not a drop target, not reachable by keyboard.
- **A non-present container hides its subtree.** Its inner frame is not rendered, so its children have nowhere to render. They do not fall back to the root frame, because their `stackParentKey` still names a parent and root-level placement is not what the data says.
- **A cross-frame drop onto a taken cell is an exchange, not a refusal.** The superseded spec left this `blocked`, which made a container look full when the gesture had an obvious meaning: the two items trade places. The dragged item takes the contested cell, the occupant takes the slot being vacated, and both `stackParentKey` values are rewritten. The action stays `stack` / `unstack` rather than gaining a member, because it names where the dragged item ends up and the occupant destination already has a carrier in `displacedPlacements`.
- **The exchange is narrower than a within-frame swap, deliberately.** Exactly one occupant, and it has to fit the vacated slot as-is. Within a frame the displacement search may relocate an occupant, because the user is looking at that frame and can see where things went. The vacated slot is in a frame the gesture never pointed at, so a search there would move an item the user is not watching; a failed fit stays `blocked` instead.
- **Keyboard gestures are frame-scoped, not root-only.** Space, Shift+Space and `R` act on the focused cell in whatever frame it sits, bounded by that frame. The superseded spec made them root-only because the operand was resolved through the root focus index, which named the container rather than the cell; with a focus reference the operand is unambiguous and the rest is the frame threading the pointer path already had.
- **Crossing frames stays a pointer gesture.** Arrow keys during a keyboard drag walk inside the frame the item was picked up in, so `stack` and `unstack` are not reachable from the keyboard. Entering a container mid-drag needs a gesture of its own, and inventing one here would be guessing at a keymap rather than completing the frame model.
- **The renderer position warning covers the range, not the nullness.** By the time the renderer runs, a `null` bound into `column` has already become `1` through `validateProperty`. The renderer can only detect a value at or below zero, and that is what it warns on. `present` is the mechanism for the null case, and the two are documented together so the pairing is not left for a consumer to discover.

## Public API

### `AdvancedTablarItem`

Removed: the `stackParent` association and the `setStackParent` override.

Added:

```ts
properties: {
    /**
     * Domain key of the container item that holds this item, matched
     * against sibling items' `key` values by the owning AdvancedTablar.
     * Empty (the default) places the item in the root frame.
     *
     * Bindable, which is the point: a self-referential foreign key on a
     * flat collection binds straight onto this property, and an
     * aggregation-bound `items` binding produces real nesting.
     */
    stackParentKey: { type: "string", group: "Data", defaultValue: "" },

    /**
     * Whether the item takes part in the grid at all. A non-present item
     * is not rendered, is not an occupant for collision resolution, is
     * not a drop target, and is not reachable by keyboard navigation. A
     * non-present container's inner frame and children are not rendered
     * either.
     *
     * Binds an existence condition that position alone cannot express,
     * because an unset position resolves to the property default rather
     * than staying unset.
     */
    present: { type: "boolean", group: "Data", defaultValue: true },
}
```

`key` keeps its type and default and gains its new role in its JSDoc: a container must carry a non-empty, tablar-unique `key` for children to name it.

Method signatures are unchanged. `isContainer()`, `getStackChildren()`, `getStackAncestors()` and `getStackChildCount()` resolve through the owning tablar's index instead of the association.

### `AdvancedTablar`

```ts
properties: {
    /**
     * Domain key of the root frame, which is the tablar's own identity in
     * the consumer's model. Reported as `targetParentKey` /
     * `sourceParentKey` for root-frame drops, so a commit can name the
     * destination without the consumer plumbing it out of band.
     */
    key: { type: "string", group: "Data", defaultValue: "" },
}
```

`dropRequested` and `drop` each gain:

```ts
/**
 * Domain key of the destination frame: the container item's `key` for a
 * nested frame, the tablar's own `key` for the root frame. Survives a
 * model refresh that recreated the item instances, which the
 * `targetParent` control reference does not.
 */
targetParentKey: { type: "string" },
```

and `drop` additionally gains `sourceParentKey` with the same contract for the frame the item came from.

The existing `targetParent` / `sourceParent` control references stay. They remain the right thing for synchronous work inside the handler. The keys are for anything that outlives the handler, which is every asynchronous commit.

### `Tablar`

```ts
properties: {
    /** Domain key of the grid, mirroring `AdvancedTablar.key`. */
    key: { type: "string", group: "Data", defaultValue: "" },

    /**
     * Whether a committed drop writes the new positions onto the items.
     * Default `true`, which is the current behavior. Set `false` when the
     * bound entity is not updatable: the events still fire, and the
     * consumer commits through whatever write the service does offer,
     * then refreshes the binding.
     */
    dragDropAutoUpdate: { type: "boolean", group: "Behavior", defaultValue: true },
}
```

`_applyMoveOrSwap` becomes conditional on the flag. With it off, neither the dragged item nor the displaced occupant is written.

### `TablarItem`

Gains `present` with the same contract as `AdvancedTablarItem.present`.

## Key resolution

The index maps `key` to item over the tablar's `items` aggregation. Each item's frame is then decided from its `stackParentKey`:

| `stackParentKey`                                     | Frame                   | Diagnostic               |
| ---------------------------------------------------- | ----------------------- | ------------------------ |
| empty                                                | root                    | none                     |
| matches a sibling item's `key`                       | that item's inner frame | none                     |
| matches nothing                                      | root                    | none                     |
| equals the owning tablar's `key`                     | root                    | none                     |
| resolves to the item itself                          | root                    | warning naming the key   |
| resolves to an item that is a descendant of this one | root                    | warning naming both keys |

"Matches nothing means root" is the primary path against real data, not a fallback. A root-level box in the reviewed service carries the tray's UUID in its parent column, so the value is populated and meaningful but names no sibling. Treating that as an error would reject every correctly modelled root item.

A duplicate `key` warns once per index build and the first item wins.

Every member of a cycle resolves to a descendant of itself, so a cycle disbands entirely rather than one arbitrary link breaking. The outcome does not depend on aggregation order, which matters when the values arrive from a binding. Items hanging below a cycle keep their parent; that parent has simply moved to the root frame.

Resolving to a non-container sibling is left alone here: it is already handled downstream, where a drop onto an atomic item resolves to `blocked`, and a child naming an atomic parent renders in the root frame because an atomic item has no inner frame to render into.

## Coordinate semantics

Unchanged and restated because the service mapping raises it. `column` and `row` are 1-based CSS grid line numbers, passed into `grid-column: ${column} / span ${n}` as authored. CSS grid lines start at `1` and `0` is not valid grammar.

UI5 is 0-based for collection indices and 1-based for layout: `sap.ui.layout.cssgrid.GridItemLayoutData#gridColumn` is a documented CSS passthrough. The handling-unit domain is 1-based as well, with `LogPos` rows and columns running 1 through 9.

The `+ 1` that appears next to `grid-column` in the renderer is the `aria-posinset` value, derived from a 0-based array index. It is a different number from the grid line and the two are not related.

A 0-based service is absorbed by the consumer with `column="{= ${StartPositionX} + 1 }"`, which needs no API surface. That expression is one-way, which would conflict with a `TwoWay` write-back, but a service that needs the offset and is also updatable has not turned up. No `columnOffset` property is added.

## Renderer changes

Both renderers:

- Skip items whose `present` is `false`, before any other per-item work.
- Warn, naming the item's `key`, when a present item has a `column` or `row` at or below zero. One warning per item per render pass, through `sap/base/Log`. The item is still rendered; clamping is out of scope here.

`AdvancedTablarRenderer` additionally skips a non-present container's inner frame and its children, which follows from skipping the container itself.

`data-stack-child-count` is unchanged. The container's child count now comes from the key index.

## Binding against a read-only service

The supported shape when the bound entity sets are not updatable:

- `dragDropAutoUpdate="false"` on the root control.
- `column` / `row` bound one-way.
- The `drop` handler reads `targetParentKey`, `targetColumn`, `targetRow` and the dragged item's `key`, calls whatever write the service offers, and refreshes the binding on success.
- The control's rendered state between the drop and the refresh is the pre-drop state, because nothing was written locally. A consumer wanting optimistic feedback paints it themselves.

The frame keys matter here specifically because the commit is asynchronous. A list-binding refresh destroys and recreates the item clones, so a captured `AdvancedTablarItem` reference can be pointing at a destroyed element by the time the response lands. A string key cannot be.

## Migration notes

Breaking relative to the superseded spec. Nothing published depends on it.

- Replace `stackParent="<view-local id>"` with `stackParentKey="<parent's key>"`, and give every container a `key`.
- Replace `item.setStackParent(parent)` with `item.setStackParentKey(parent.getKey())`.
- Replace `item.getStackParent()` reads with `item.getStackParentKey()`. The value is now a domain key, not a control id.
- Code relying on `setStackParent` throwing on a cycle reads the log instead. The write always succeeds; the resolution declines to honour it.
- `getStackAncestors()` on an item with no owning tablar returns `[]` rather than walking the element registry.

## Testing strategy

The headline regression is the one that could not be written before: an aggregation-bound `items` binding over a flat collection with a parent-key column produces real nesting. It is written first and fails for the right reason against the association before any of this exists.

`AdvancedTablarItem`:

- Resolution rows from the table above: empty, match, no match, tablar key, self-reference, cycle.
- Duplicate keys: first wins, warning emitted.
- `getStackChildren` / `getStackAncestors` / `getStackChildCount` over the index, including the no-owning-tablar case.

`AdvancedTablar`:

- The aggregation-binding nesting regression.
- `targetParentKey` / `sourceParentKey` across root and nested frames, in both `dropRequested` and `drop`.
- `dragDropAutoUpdate="false"`: a cross-frame drop fires the events and writes nothing, including `stackParentKey`.
- Non-present items: excluded from rendering, from collision occupancy, from drop targeting, from arrow navigation. A non-present container hides its children.
- Position warning fires at or below zero and stays quiet otherwise.

`Tablar`:

- `dragDropAutoUpdate="false"` writes nothing on move and on swap; `true` preserves current behavior for both.
- Non-present items excluded, same axes as above.

Refresh during a gesture, per the open question: a list-binding refresh landing mid-drag, mid-keyboard-gesture and mid-FLIP-capture, asserting the control does not strand transient state against destroyed instances.

## Open questions

1. **Coordinate origin of the reviewed service.** `StartPositionX` / `StartPositionY` carry no `sap:label` and no annotation saying whether they are 0-based or 1-based. The domain's own `LogPos` is 1-based, which is the stronger signal, but it is not confirmation. The demo mock is built 1-based and binds with no offset; the README names the assumption until live data settles it.

2. **A container's own inner capacity has nothing to bind to.** On a tray, the size fields are grid capacity. On a box, they are the footprint the box occupies on its tray. Nothing in the service states a box's internal capacity, and footprint and capacity are independent: a box occupying two cells may hold a four by four grid inside. `innerColumns` / `innerRows` therefore has no field to bind against, and the demo supplies it out of band. Worth asking whoever owns the service whether a capacity field exists upstream and was not projected.

3. **Orientation value domain.** The tray's orientation field is `Edm.String(40)` whose label and quickinfo both describe a handling-unit identifier rather than an orientation, so the field looks overloaded. Its actual values are unknown. The mock picks an explicit documented set and the formatter recipe is written so swapping the set is a one-line change.

## Non-goals

- Renaming the Tablar family's position properties toward the `DynamicGrid` vocabulary. The divergence is real and the mapping table in the README makes it visible, but naming is not what blocks binding.
- `rotation` on `Tablar`. Still a deliberate exclusion. The chooser heuristic gains the consequence instead: a model-supplied frame orientation requires `AdvancedTablar`.
- A `columnOffset` / `rowOffset` property or a `positionOrigin` enum.
- Deriving `innerColumns` / `innerRows` from the outer spans. It would make every multi-cell item a container, which collapses the atomic-versus-container distinction the whole frame model rests on.
- Clamping or repositioning an out-of-range item. The renderer warns; correcting the data is the consumer's.
- Keeping `stackParent` as a deprecated alias.
