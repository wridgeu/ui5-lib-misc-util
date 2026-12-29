# `ui5/misc/util/spatial/cellgrid/CellGrid`

Source: [`packages/lib/src/spatial/cellgrid/CellGrid.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/CellGrid.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/cellgrid/CellGrid)

```ts
import CellGrid, {
	type CellGridDragResult,
	type CellGridDropFilter,
	type DisplacementPlacement
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
```

#### `CellGrid` (control, default export, @since 0.1.0)

A CSS Grid-based control for visualizing items positioned on a grid. Supports arbitrary dimensions, cell spanning, rotation (0/90/180/270), drag-and-drop and two-tap touch move (`tapMoveEnabled`) with position swapping, recursive nesting (pointer and keyboard), pointer/keyboard resize, in-place `selectedKey` highlighting, and click-to-cell mapping.

Extends: `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `key: string = ""`, `width: sap.ui.core.CSSSize = ""`, `height: sap.ui.core.CSSSize = ""`, `columns: int = 1`, `cornerShape: ui5.misc.util.spatial.CornerShape = "Rounded"`, `headerTextAlign: sap.ui.core.TextAlign = "Begin"`, `rows: int = 1`, `subtitle: string = ""`, `title: string = ""`, `cellWidth: ui5.misc.util.spatial.CSSGridTrack = "1fr"`, `cellHeight: ui5.misc.util.spatial.CSSGridTrack = "5rem"`, `gap: sap.ui.core.CSSSize = "0.25rem"`, `accent: ui5.misc.util.spatial.Accent = "Grey"`, `rotation: ui5.misc.util.spatial.cellgrid.Rotation = 0`, `dragDropEnabled: boolean = false`, `swapMode: ui5.misc.util.spatial.cellgrid.SwapMode = "None"`, `placementMode: ui5.misc.util.spatial.cellgrid.PlacementMode = "NearestFit"`, `showSwapDestination: boolean = false`, `selectedKey: string = ""`, `tapMoveEnabled: boolean = false`, `showDebugGrid: boolean = false`, `autoUpdate: boolean = true`, `dropFilter: function = null`, `resizeEnabled: boolean = false`, `rotateEnabled: boolean = false`

Aggregations: `header: sap.ui.core.Control` (0..n), `items: ui5.misc.util.spatial.cellgrid.CellGridItem` (0..n, default)

Associations: `ariaLabelledBy: sap.ui.core.Control` (0..n)

Events: `press({ column: int, row: int, item: ui5.misc.util.spatial.cellgrid.CellGridItem, browserEvent: object })`, `dragStart({ draggedItem: ui5.misc.util.spatial.cellgrid.CellGridItem, sourceColumn: int, sourceRow: int, browserEvent: object })` (cancelable synchronously with `preventDefault()`), `dragEnd({ draggedItem: ui5.misc.util.spatial.cellgrid.CellGridItem, browserEvent: object })`, `dropRequested({ draggedItem: ui5.misc.util.spatial.cellgrid.CellGridItem, sourceParent: ui5.misc.util.spatial.cellgrid.CellGridItem, sourceParentKey: string, targetParent: ui5.misc.util.spatial.cellgrid.CellGridItem, targetParentKey: string, targetColumn: int, targetRow: int, targetRotation: ui5.misc.util.spatial.cellgrid.Rotation, occupyingItems: ui5.misc.util.spatial.cellgrid.CellGridItem[], action: ui5.misc.util.spatial.DropAction, displacedPlacements: ui5.misc.util.spatial.cellgrid.DisplacementPlacement[], browserEvent: object })` (cancelable synchronously with `preventDefault()`), `drop({ draggedItem: ui5.misc.util.spatial.cellgrid.CellGridItem, sourceParent: ui5.misc.util.spatial.cellgrid.CellGridItem, sourceParentKey: string, sourceColumn: int, sourceRow: int, targetParent: ui5.misc.util.spatial.cellgrid.CellGridItem, targetParentKey: string, targetColumn: int, targetRow: int, targetRotation: ui5.misc.util.spatial.cellgrid.Rotation, occupyingItems: ui5.misc.util.spatial.cellgrid.CellGridItem[], displacedPlacements: ui5.misc.util.spatial.cellgrid.DisplacementPlacement[], action: ui5.misc.util.spatial.DropAction, result: ui5.misc.util.spatial.cellgrid.CellGridDragResult, browserEvent: object })`, `rotateRequested({ item: ui5.misc.util.spatial.cellgrid.CellGridItem, oldRotation: ui5.misc.util.spatial.cellgrid.Rotation, newRotation: ui5.misc.util.spatial.cellgrid.Rotation, oldColumn: int, oldRow: int, newColumn: int, newRow: int, browserEvent: object })` (cancelable synchronously with `preventDefault()`), `rotate({ item: ui5.misc.util.spatial.cellgrid.CellGridItem, oldRotation: ui5.misc.util.spatial.cellgrid.Rotation, newRotation: ui5.misc.util.spatial.cellgrid.Rotation, oldColumn: int, oldRow: int, newColumn: int, newRow: int, browserEvent: object })`, `resizeRequested({ item: ui5.misc.util.spatial.cellgrid.CellGridItem, oldColumnSpan: int, oldRowSpan: int, newColumnSpan: int, newRowSpan: int, browserEvent: object })` (cancelable synchronously with `preventDefault()`), `resize({ item: ui5.misc.util.spatial.cellgrid.CellGridItem, oldColumnSpan: int, oldRowSpan: int, newColumnSpan: int, newRowSpan: int, browserEvent: object })`

Constructor: `new CellGrid(idOrSettings?: string | $CellGridSettings | undefined): CellGrid`

Constructs a new CellGrid. Delegates to `sap.ui.core.Control`; use the `$CellGridSettings` interface for the settings shape.

Constructor: `new CellGrid(id?: string | undefined, settings?: $CellGridSettings | undefined): CellGrid`

Methods:

- `checkPlacement(column: number, row: number, columnSpan: number, rowSpan: number, excludeId?: string | undefined): { fits: boolean; collidingItems: CellGridItem[]; }` — Check whether a rectangle of the given span fits at the given position on this grid, and if not, which existing items would collide.
  - `column`: - 1-based target column
  - `row`: - 1-based target row
  - `columnSpan`: - Number of columns the rectangle spans. For an item with per-item rotation (`90` / `270`), pass `item.getEffectiveSpans().columnSpan` so the check matches the item's rendered footprint.
  - `rowSpan`: - Number of rows the rectangle spans. Same rotation caveat as `columnSpan`.
  - `excludeId`: - Optional id of an item to ignore during the scan (pass the id of the item being moved or resized so it does not collide with itself)
  - Returns: `{ fits: true, collidingItems: [] }` when the rectangle fits; `{ fits: false, collidingItems: [...] }` when it overlaps existing items; `{ fits: false, collidingItems: [] }` when the rectangle is out of grid bounds.
- `findNearestFreePosition(column: number, row: number, columnSpan: number, rowSpan: number, excludeId?: string | undefined): { column: number; row: number; } | null` — Suggest the nearest grid cell where a rectangle of the given span would fit without colliding with any existing item or exceeding grid bounds.
  - `column`: - 1-based column anchoring the search
  - `row`: - 1-based row anchoring the search
  - `columnSpan`: - Number of columns the rectangle spans. For an item with per-item rotation (`90` / `270`), pass `item.getEffectiveSpans().columnSpan` so the search matches the item's rendered footprint.
  - `rowSpan`: - Number of rows the rectangle spans. Same rotation caveat as `columnSpan`.
  - `excludeId`: - Optional id of an item to ignore during the scan (pass the id of an item already on the grid so its own footprint does not block the search)
  - Returns: The nearest free `{ column, row }` position, or `null` when no cell fits the rectangle. The most common triggers are a fully occupied grid and a span that exceeds the grid dimensions; callers must handle `null` as a blocked outcome.
- `onfocusout(event: JQuery.Event): void` — Releases shortcuts on focus change and cancels keyboard gestures when focus leaves the grid.
- `onkeyup(event: JQuery.Event): void` — Releases the Shift+Space resize shortcut or the R rotation shortcut.
- `addEventDelegate(delegate: object, receiver?: object | undefined): this` — Registers an application delegate, retaining its receiver for clone rendering.
- `removeEventDelegate(delegate: object): this` — Removes an application delegate from this grid and future clones.
- `clone(sIdSuffix?: string | undefined, aLocalIds?: string[] | undefined, oOptions?: { cloneChildren?: boolean | undefined; cloneBindings?: boolean | undefined; } | undefined): this` — Copies application delegates while giving the clone its own gesture and rendering helpers.

#### `CellGridDragResult` (interface, named export, type-only import, @since 0.1.0)

Result of a drag-and-drop operation on the CellGrid.

Re-exported from [`ui5/misc/util/spatial/cellgrid/CellGridDragResult`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/cellgrid/CellGridDragResult.md).

#### `CellGridDropFilter` (type, named export, type-only import, @since 0.1.0)

Canonical signature for the `dropFilter` property. The `@ui5/ts-interface-generator` emits `Function | null` from the `type: "function"` metadata and cannot refine it further, so consumers can type their predicate against this alias (e.g. `const fn: CellGridDropFilter = ...`).

```ts
type CellGridDropFilter = (
	draggedItem: CellGridItem,
	column: number,
	row: number,
	occupyingItems: CellGridItem[],
	displacedPlacements: DisplacementPlacement[],
	targetParent: CellGridItem | null,
) => boolean;
```

#### `DisplacementPlacement` (interface, named export, type-only import, @since 0.1.0)

A planned displacement: a `CellGridItem` plus the grid position it will move to. Element type of the `displacedPlacements` payload on the `dropRequested` and `drop` events.

Re-exported from [`ui5/misc/util/spatial/cellgrid/DisplacementPlacement`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/cellgrid/DisplacementPlacement.md).
