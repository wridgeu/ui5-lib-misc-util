---
status: implemented
date: 2026-05-05
shipped_in: PR#88
issue: 1
supersedes: ./2026-05-01-advancedtablar-stacking-design.md
note: Shipped with two API deltas from the body. `getStackDepth()` shipped as `getStackChildCount()` (it returns the direct-child count, not a nesting level, and sat next to `getStackAncestors()`); the DOM hook is `data-stack-child-count`. The "UI5 does not bind associations" note holds for binding only: a 0..1 association is settable declaratively in an XML view from an id attribute, which is how the demo wires its HU tree, and cycle detection resolves ids through the element registry so it covers that path too. Cross-frame swap and keyboard drag/resize from a nested cell remain out of scope. A locked container still accepts stack drops; the locked contract does not yet say whether it should.
---

# gridvis: AdvancedTablarItem nested stacking (HU-in-HU) with recursive coordinate frames

**Author:** Marco Beier
**Target release:** 0.1.0

## Summary

`AdvancedTablar` items can hold other items. Each item declares its own inner grid (`innerColumns` × `innerRows`); children placed inside that frame have their own `column` / `row` / `columnSpan` / `rowSpan` scoped to the parent's inner coordinates. Nesting is unbounded in depth: a child can itself be a parent. The renderer walks the tree recursively, emitting a CSS Grid per frame.

Stacking is the EWM **pack** action: writing a child's `stackParent` to point at another item, plus the child's coordinates inside the parent's inner grid. Unstacking (**unpack**) is the inverse. Pack and unpack ride one event family with the existing `dropRequested` / `drop` shape, plus a new `targetParent` parameter that names the destination frame (`null` for the root tablar's frame).

`stackable` and `stackPriority` from the previous draft are removed. Opting an item in to receiving children is now declarative through `innerColumns` / `innerRows`: an "atomic" item is `innerColumns: 1, innerRows: 1` (default) and rejects all stack drops. Any item with `innerColumns > 1` or `innerRows > 1` is a container. Drops on a container are stack-into-frame by default; drops on an atomic item are swap (existing behavior).

Property inheritance: `placementMode`, `swapMode`, `dropFilter`, `dragDropEnabled`, `dropSwapEnabled`, `dragDropAutoUpdate`, `resizeEnabled` are read from the root `AdvancedTablar` and apply to every frame. No per-parent overrides in the initial scope.

## Motivation

Issue #1: warehouse handling units nest. A pallet (HU-1001) packs cartons; a carton (HU-2001) packs totes; a tote (HU-3001) packs bags. The dimensions matter: a tote takes physical space inside the carton, and a tote that's too large for the remaining inner footprint cannot be packed. The control needs to model this directly, not as an opaque "set" of children.

The previous draft (`2026-05-01-advancedtablar-stacking-design.md`) modeled stacking as set semantics: stacked children had no position inside their parent, and the parent rendered identically with a depth attribute. The demo-app then had to paint that depth somehow. In practice the demo shipped no painting at all, and even with painting the model fundamentally cannot answer "is there room for one more carton?" because cartons have no extent. That model is rejected here.

The replacement: an AdvancedTablar IS one HU's interior. An AdvancedTablarItem is either a leaf HU (atomic, takes a cell footprint) or a container HU (has its own inner grid that can hold more items). The same control, recursive.

## Scope decisions

- **AdvancedTablar only.** Tablar does not get nested stacking; the simpler control stays simple.
- **Recursive frames, unbounded depth.** Each container item renders its own CSS Grid, sized to its outer footprint, holding its children. Children render the same way. The renderer recurses; depth is bounded by the data, not the library.
- **Single source of truth: child-side `stackParent` association.** Unchanged from the previous draft. A child's `stackParent` points at its parent item (or is unset for root-level items). The parent's children list is derived at render time by scanning the tablar's full `items` aggregation and bucketing by `stackParent`. No parent-side `children[]` aggregation.
- **Inner dimensions are item properties, not aggregations.** `AdvancedTablarItem.innerColumns` and `AdvancedTablarItem.innerRows` (defaults `1, 1`) declare the parent's inner coordinate space. Setting either > 1 makes the item a container.
- **Atomic items reject incoming children.** An item with `innerColumns: 1, innerRows: 1` cannot be a stack target. Drops on it resolve to swap (existing behavior) or blocked. Migration from the previous draft's `stackable: true` is: replace with `innerColumns="N" innerRows="M"` for whatever inner footprint the parent should expose.
- **Property inheritance, not duplication.** `placementMode`, `swapMode`, `dropFilter`, `dragDropEnabled`, `dropSwapEnabled`, `dragDropAutoUpdate`, `resizeEnabled` live only on the root `AdvancedTablar` and apply uniformly to every frame in the tree. Per-parent overrides are out of scope; consumers branch on `targetParent` inside their `dropFilter` if they need frame-specific rules.
- **Cycle prevention in `setStackParent`.** The setter walks the candidate parent's ancestor chain; if it hits the item being set, the call is rejected (UI5 `setAssociation` returns `this`; we throw an `Error` with a clear message). O(depth) at write time. Cycles cannot be observed by render time.
- **Frame-cross DnD: one event family, augmented payload.** `dropRequested` and `drop` add `targetParent: AdvancedTablarItem | null`. `targetColumn` / `targetRow` are interpreted in `targetParent`'s inner frame (or root frame when `targetParent === null`). The existing `action` union extends to `"move" | "swap" | "stack" | "unstack" | "blocked"`. Move within a frame is `move`; swap within a frame is `swap`; cross-frame moves where the destination frame differs from the source frame split into either `unstack` (destination is shallower or sideways and child becomes root-level) or `stack` (destination frame is a different container).
- **`stackPriority` and Alt modifier removed.** With nested rendering the swap-vs-stack ambiguity is geometric, not policy-driven: a drop targeting a cell of a parent's inner grid is unambiguously a stack into that parent. A drop targeting a cell of the root grid that lands on an atomic item is a swap. There is no overloaded "either/or" cell. Alt is no longer a modifier; the gesture is determined by where the drop lands.
- **`unstackRequested` / `unstack` events removed.** Unstack is just a drop where `targetParent` differs from the source's `stackParent`. The existing `dropRequested` / `drop` veto contract handles it. Consumers branch on `action === "unstack"` if they need a separate code path.
- **Reuse `dragDropAutoUpdate`.** Same flag, same semantics. When `true`, the library writes `stackParent`, `column`, `row` (and `columnSpan` / `rowSpan` for the displaced item) on commit. When `false`, only events fire and the consumer mutates.
- **No depth cap on the property side.** A consumer that wants a max nesting depth gates via `dropRequested.preventDefault()`, walking the prospective parent's ancestor chain.
- **No descendant counting in the lib.** `getStackChildren()` returns direct children only. Transitive descendants are a tree walk the consumer does themselves.
- **Visualization is intrinsic.** The previous draft's "lib ships hooks, consumer brings paint" doctrine collapses for stacking: the children render with their own DOM, content, state styling, and resize grips inside the parent's frame. The depth class hook (`--stacked`) and `data-stack-depth` attribute are kept on parent items because they are still useful for theming (e.g. dropping a colored ring around containers), but they are no longer load-bearing for "did stacking happen at all".

## Public API

### `AdvancedTablarItem` additions

```ts
properties: {
    /**
     * Inner-grid column count for items that contain other items. Default 1.
     * When `innerColumns === 1 && innerRows === 1` the item is "atomic": it
     * has no inner grid, rejects stack drops, and renders only its own
     * `title` / `subtitle` / `content`. When either is > 1 the item is a
     * container: it renders an inner CSS Grid with `innerColumns` x
     * `innerRows` cells inside its outer footprint, and accepts children
     * whose `stackParent` association points at it.
     *
     * Bindable.
     */
    innerColumns: { type: "int", group: "Behavior", defaultValue: 1 },

    /**
     * Inner-grid row count. See `innerColumns`.
     */
    innerRows: { type: "int", group: "Behavior", defaultValue: 1 },
},
associations: {
    /**
     * Reference to the AdvancedTablarItem that contains this item. 0..1
     * cardinality. When set, this item is rendered inside the parent's
     * inner grid (using its own `column` / `row` / spans, scoped to the
     * parent's `innerColumns` x `innerRows` coordinate space) instead of
     * the root tablar's grid.
     *
     * The library prevents cycles: `setStackParent` rejects a parent that
     * is a transitive descendant of this item.
     *
     * UI5 does not bind associations. Initial wiring from a model is the
     * consumer's responsibility (see lib README).
     */
    stackParent: {
        type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem",
        multiple: false,
    },
},
```

`AdvancedTablarItem` gains:

```ts
/** Direct children (items whose stackParent association points at this item). */
getStackChildren(): AdvancedTablarItem[];

/**
 * Equivalent to `getStackChildren().length`.
 */
getStackDepth(): number;

/**
 * Walks the ancestor chain from this item via `getStackParent()`. Returns
 * `null` if this item is at the root level. Used internally for cycle
 * detection and exposed for consumer ancestor-walking (e.g. depth-cap
 * checks in `dropFilter`).
 */
getStackAncestors(): AdvancedTablarItem[];

/** Override of UI5's setStackParent that rejects cycles. */
setStackParent(parent: AdvancedTablarItem | string | null): this;
```

### `AdvancedTablar` removals from previous draft

- `stackPriority` property: gone.
- `unstackRequested` event: gone.
- `unstack` event: gone.
- Item-level `stackable` property: gone.

### `AdvancedTablar` additions

`dropRequested` and `drop` parameter list:

```ts
events: {
    dropRequested: {
        allowPreventDefault: true,
        parameters: {
            draggedItem: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            /**
             * The destination frame. `null` means the root tablar's frame
             * (the dragged item lands as a top-level item). An
             * `AdvancedTablarItem` value means the drop lands inside that
             * item's inner grid; the targetColumn/targetRow are interpreted
             * in that frame.
             */
            targetParent: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" /* nullable; UI5 metadata cannot express nullability */ },
            /** 1-based column in the target frame. */
            targetColumn: { type: "int" },
            /** 1-based row in the target frame. */
            targetRow: { type: "int" },
            occupyingItems: { type: "object" },     // existing
            displacedPlacements: { type: "object" }, // existing
            /**
             * One of "move" | "swap" | "stack" | "unstack" | "blocked".
             * - "move": within the same frame, no occupancy collision.
             * - "swap": within the same frame, exactly one occupant displaced.
             * - "stack": cross-frame, destination is a different container.
             * - "unstack": cross-frame, destination is the root frame
             *              (or any frame shallower in the source's ancestry).
             *              Differentiated from "stack" because consumers
             *              typically log/audit pack vs unpack distinctly.
             * - "blocked": no commit.
             */
            action: { type: "string" },
            browserEvent: { type: "object" },
        },
    },
    drop: {
        parameters: {
            draggedItem: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            /**
             * The frame the dragged item came from. `null` if it was at
             * root level before the drop.
             */
            sourceParent: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            /** Source coordinates in `sourceParent`'s frame (or root). */
            sourceColumn: { type: "int" },
            sourceRow: { type: "int" },
            targetParent: { type: "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" },
            targetColumn: { type: "int" },
            targetRow: { type: "int" },
            occupyingItems: { type: "object" },
            displacedPlacements: { type: "object" },
            action: { type: "string" },
            result: { type: "object" },
            browserEvent: { type: "object" },
        },
    },
},
```

### Coordinate semantics

Every item has `column` / `row` / `columnSpan` / `rowSpan`. These are interpreted in the item's parent frame:

- For a root-level item, the frame is the root `AdvancedTablar`'s `columns` x `rows` grid.
- For a stacked item, the frame is its `stackParent`'s `innerColumns` x `innerRows` grid.

When `setStackParent` changes the parent, the item's `column` / `row` are NOT auto-cleared; the consumer is responsible for setting valid coordinates in the new frame, or the library writes them on commit when `dragDropAutoUpdate` is `true`.

## Render frame model

Pseudocode for the renderer:

```ts
function renderFrame(
	rm,
	frame: {
		items: AdvancedTablarItem[];
		columns: number;
		rows: number;
		host: AdvancedTablar | AdvancedTablarItem;
	},
) {
	rm.openStart("div"); // .ui5MiscUtilAdvancedTablar__grid (root) or .ui5MiscUtilAdvancedTablarCell__inner (nested)
	rm.style("display", "grid");
	rm.style("grid-template-columns", `repeat(${columns}, ${safeTrack(cellWidth)})`);
	rm.style("grid-template-rows", `repeat(${rows}, ${safeTrack(cellHeight)})`);
	rm.openEnd();

	for (const item of frame.items) {
		renderCell(rm, item);
	}
	renderIndicatorOverlay(rm, frame);

	rm.close("div");
}

function renderCell(rm, item: AdvancedTablarItem) {
	rm.openStart("div", item);
	rm.class("ui5MiscUtilAdvancedTablarCell");
	rm.style("grid-column", `${item.column} / span ${item.columnSpan}`);
	rm.style("grid-row", `${item.row} / span ${item.rowSpan}`);
	rm.openEnd();

	if (isContainer(item)) {
		rm.class("ui5MiscUtilAdvancedTablarCell--container");
		rm.attr("data-stack-depth", String(item.getStackChildren().length));
		// Render header strip (title/subtitle in a thin band) above the inner grid.
		renderContainerHeader(rm, item);
		renderFrame(rm, {
			items: item.getStackChildren(),
			columns: item.innerColumns,
			rows: item.innerRows,
			host: item,
		});
	} else {
		renderLeafContent(rm, item); // existing title/subtitle/content path
	}

	rm.close("div");
}
```

Cell tracks for inner grids: each parent's inner grid sizes its tracks to fill the parent's content box. Concretely the renderer emits inline `grid-template-columns: repeat(N, minmax(0, 1fr))` for nested grids (no fixed `cellWidth` / `cellHeight` for inner frames; the parent's outer footprint sets the absolute size). The container header above the inner grid takes a fixed height (`--ui5MiscUtilAdvancedTablar-containerHeaderHeight`, default `1.5rem`); the inner grid takes the remainder.

`AdvancedTablarItem.content` aggregation behavior: for atomic items, unchanged (renders custom content). For container items, the aggregation is ignored (rendered as title strip + inner grid); the library logs a one-time warning per item if the aggregation is non-empty. Open question: should we hard-error instead? See "Open questions".

## Drop action resolution

`_resolveDropAction(draggedItem, targetParent, targetCol, targetRow, draggedSpans)`:

1. Determine the frame: `targetParent` is `null` for root or an `AdvancedTablarItem` for nested.
2. Build the candidate-list for that frame: `frame.items = (targetParent ? targetParent.getStackChildren() : root.getItems().filter(i => !i.getStackParent()))`.
3. Run `checkCollision` against `frame.items`, with frame dimensions (`targetParent ? innerColumns/innerRows : root.columns/rows`).
4. Determine action:
    - If `targetParent !== null` and `!isContainer(targetParent)`: `"blocked"` (atomic items don't receive children).
    - If the dragged item's resulting frame differs from its current frame:
        - If `targetParent === null` and `draggedItem.stackParent !== null`: `"unstack"` (back to root; or if collision.fits is false, fall through to swap or blocked per the inner-frame rules below).
        - Else: `"stack"` (cross-frame into a different container).
    - If the resulting frame is unchanged (within-frame move):
        - `collision.fits`: `"move"`.
        - `collision.occupyingItems.length === 1` and `dropSwapEnabled`: try `"swap"`.
        - Else: `"blocked"`.
5. Apply `dropFilter`. The filter receives the same payload as the event (including `targetParent`).
6. Cycle check: if a stack/unstack would make the dragged item its own ancestor (i.e. dropping a parent into one of its descendants), the action is `"blocked"` and the indicator shows blocked.

The `Alt` modifier is no longer used. Stack vs swap is determined by the frame.

## Renderer changes

- Renderer becomes recursive (`renderFrame` / `renderCell`). Engine call sites that iterated `getItems()` for a flat list now iterate the relevant frame's items.
- `_getVisibleItems` is replaced by `_getRootFrameItems` (root-level only) and `_getFrameItems(parent)` (parent's children). The previous "filter items with stackParent set" logic moves into `_getRootFrameItems`.
- Hit-testing and indicator overlay become per-frame. Each frame has its own `IndicatorGrid` overlay, anchored to the frame's container.
- FLIP capture is per-frame: rectangles measured relative to the frame, not the root. Frame-cross moves capture both the source and destination frame rects and animate using viewport-absolute coordinates for the cross. Detail in implementation plan.
- DOM structure (per item):
    ```
    .ui5MiscUtilAdvancedTablarCell                        leaf or container
      .ui5MiscUtilAdvancedTablarCell__title                leaf only
      .ui5MiscUtilAdvancedTablarCell__subtitle             leaf only
      .ui5MiscUtilAdvancedTablarCell__containerHeader      container only
      .ui5MiscUtilAdvancedTablarCell__inner                container only (CSS Grid)
         .ui5MiscUtilAdvancedTablarCell                    nested cell
         ...
    ```

## CSS contract

- The root tablar's `cellWidth` / `cellHeight` apply only to the root frame.
- Inner frames use `1fr` tracks by default, sized by the parent's inner box. Consumers can override per-parent via CSS custom properties on the cell:
    ```css
    .ui5MiscUtilAdvancedTablarCell[data-stack-depth] {
    	--ui5MiscUtilAdvancedTablarCell-innerCellWidth: 2rem;
    }
    ```
    (Open question: is this needed in the initial scope? See Open questions.)
- Container header height: `--ui5MiscUtilAdvancedTablar-containerHeaderHeight` default `1.5rem`.
- `state` styling continues to apply per-cell, leaf or container.

## Keyboard

- Arrow-key navigation: roving tabindex per frame. Edge of a frame: arrow-up from the first row of an inner frame moves focus to the parent cell; arrow-down from the parent cell moves into the first row of its inner frame. Tab cycles through frames in document order.
- `R` rotation: per item, scoped to its frame. Rotation of a container rotates its outer footprint; the inner grid's tracks adjust automatically (CSS Grid handles this trivially since tracks are derived from the box).
- Keyboard drag: `Space` to pick up, arrows to move within the current frame, `Tab` to cross into a sibling frame (open question: gesture for this), `Enter` to commit, `Escape` to cancel.
- `Shift+Backspace` removed. Unstacking is now "drag out" or "keyboard drag out".

## Locked semantics

`locked: true` on an item:

- blocks pickup (existing),
- blocks being chosen as a swap destination (existing),
- blocks being chosen as a stack destination (a locked container rejects new children),
- a locked container's existing children remain interactive (children are not transitively locked; lock is a property of the item, not its frame). Consumers wanting "lock the whole stack" walk children themselves.

## Backend integration

Same shape as before:

1. `dragDropAutoUpdate: false`.
2. Listen on `dropRequested` for sync veto. The handler reads `action`, `targetParent`, `draggedItem` and decides.
3. Listen on `drop` for the post-commit hook. On success, the consumer writes:
    - `draggedItem.setStackParent(targetParent)` (or `null` for unstack-to-root),
    - `draggedItem.setColumn(targetColumn)`,
    - `draggedItem.setRow(targetRow)`,
    - and any displaced items per `displacedPlacements`.
4. On EWM failure, no writes.

## Initial wiring recipe

Updated for the nested model. `parentHuNumber` from the data model still maps to the sibling's `key`; the wiring is the same shape:

```ts
this.byId("tablar").attachEventOnce("modelContextChange", () => {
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

The `dataReceived` / `updateFinished` variant from the previous review is still preferred for consumers using a list binding for items.

## Migration notes

This is a breaking change relative to the previous draft. Since neither draft has shipped, no consumer code exists. For internal/demo migration:

- Replace `stackable: true` on items with `innerColumns="N" innerRows="M"` for whichever inner footprint makes sense for that item type.
- Remove `stackPriority` from the AdvancedTablar.
- Replace `dropRequested.action === "stack"` checks with `targetParent !== null` checks (or keep the action check; both work).
- Replace `unstackRequested` / `unstack` listeners with `dropRequested` / `drop` listeners that branch on `action === "unstack"`.

Demo-app: `GridvisAdvancedTablarStacking.view.xml` is rewritten with a 3-level HU tree (pallet > carton > tote). The controller's `_seedInitialStack` becomes a recursive `_seedHuTree` that wires several `stackParent` references.

## Testing strategy

Engine-level QUnit:

- `_resolveDropAction` per frame: move/swap/stack/unstack/blocked rows.
- Cycle prevention in `setStackParent`.
- Atomic-item rejection on stack drops.
- Frame-cross drop: source frame's items reflow correctly; destination frame's items collide correctly.
- `dropFilter` receives `targetParent` and gates correctly.

Renderer:

- Recursive DOM structure: container cell contains inner grid contains nested cells.
- `data-stack-depth` updates on `setStackParent` writes.
- Inner-frame indicator overlay: drag indicator renders inside the parent's frame, not the root grid.

Keyboard:

- Arrow-key navigation crosses frame edges.
- Keyboard drag: pick up, move, commit, cancel - within frame and across frames.

WDIO/QUnit integration:

- One end-to-end test that drags a leaf into a 2-level nested container.

Manual repro: demo-app shipping a 3-level HU tree, with Lock/Unlock toggles and a backend-delay simulator.

## Resolved questions

- **Container `content` aggregation:** when `content` is non-empty on a container item, the library logs a one-time warning per item id (via `Log.warning` to the existing `LOG_COMPONENT`) and renders the item as a container (header strip + inner grid), ignoring `content`. Consumers wanting custom container chrome subclass `AdvancedTablarItem` and override the renderer hook.
- **Inner cell sizing:** v0.1.0 ships `repeat(N, minmax(0, 1fr))` only. No per-parent `innerCellWidth` / `innerCellHeight`. Added later if a consumer asks.
- **Keyboard frame-cross gesture:** arrow-key edge-cross only. Down-arrow from a container cell enters the first cell of its inner frame; up/left/right from a frame edge moves focus to the parent frame's neighbouring cell. `Tab` keeps its standard browser behaviour and is not used for navigation.
- **Container header content:** v0.1.0 renders the container's `title` / `subtitle` properties on a fixed-height strip (`--ui5MiscUtilAdvancedTablar-containerHeaderHeight`, default `1.5rem`). No `containerHeader` aggregation. Added later if a consumer asks.
- **Per-parent `dragDropEnabled` override:** not in scope. Consumers gate via `locked` on the container or `dropFilter` on the root.
- **Animation across frames:** FLIP applies to cross-frame moves. Existing FLIP capture already uses `getBoundingClientRect` (viewport-absolute), so cross-frame is the same code path with no special-casing.
- **Locked semantics on containers:** `locked` is per-item only, not transitive. A locked container rejects pickup of itself and rejects being chosen as a stack destination (matching the existing locked semantics for swap targets), but its existing children remain interactive: they can be picked up, dragged out, swapped, and replaced. Consumers wanting "lock the whole stack" walk children themselves and lock each.
- **`dropRequested.action === "unstack"`:** kept as a distinct action value, even though geometrically it is a special case of cross-frame `"stack"`. The distinction is consumer-facing: pack and unpack are typically logged, audited, and gated separately in EWM workflows. Action union: `"move" | "swap" | "stack" | "unstack" | "blocked"`.
- **Drop indicator overlay scope:** v0.1.0 ships a single root-anchored indicator overlay. Cross-frame hovers (cursor over an inner grid) paint the indicator over the parent cell's outer footprint in root coordinates, with the `--stack` / `--unstack` state class. Per-frame `IndicatorGrid` overlays anchored to each inner grid (which would let the indicator track the exact inner cell on hover) are out of scope and added later if needed. The drop commit itself uses inner-frame coordinates (`_findFrameAt` + `_pixelToLogical` against the hit grid) and is unaffected.

## Non-goals

- Per-parent overrides of `placementMode` / `swapMode` / `dropFilter` / `stackPriority`.
- Library-side max-stack-depth property.
- `stackPriority` and Alt modifier (removed).
- `unstackRequested` / `unstack` separate events (collapsed into `dropRequested` / `drop`).
- Inspection popovers / expansion views (consumer-shaped, but no longer load-bearing).
- Backend rollback or retry logic.
- Tablar parity.
