# `ui5/misc/util/spatial/basiccellgrid/BasicCellGrid`

Source: [`packages/lib/src/spatial/basiccellgrid/BasicCellGrid.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/basiccellgrid/BasicCellGrid.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/basiccellgrid/BasicCellGrid)

```ts
import BasicCellGrid, {
	type BasicCellGridDragResult,
	type BasicCellGridDropFilter
} from "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid";
```

#### `BasicCellGrid` (control, default export, @since 0.1.0)

Simplified sibling of `CellGrid`: CSS Grid plus drag-and-drop without rotation, animation, or NearestFit placement.

Extends: `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `key: string = ""`, `width: sap.ui.core.CSSSize = ""`, `height: sap.ui.core.CSSSize = ""`, `columns: int = 1`, `cornerShape: ui5.misc.util.spatial.CornerShape = "Rounded"`, `headerTextAlign: sap.ui.core.TextAlign = "Begin"`, `rows: int = 1`, `subtitle: string = ""`, `title: string = ""`, `cellWidth: ui5.misc.util.spatial.CSSGridTrack = "1fr"`, `cellHeight: ui5.misc.util.spatial.CSSGridTrack = "5rem"`, `gap: sap.ui.core.CSSSize = "0.25rem"`, `accent: ui5.misc.util.spatial.Accent = "Grey"`, `dragDropEnabled: boolean = false`, `dropFilter: function = null`, `dropSwapEnabled: boolean = false`, `autoUpdate: boolean = true`, `showDebugGrid: boolean = false`

Aggregations: `header: sap.ui.core.Control` (0..n), `items: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem` (0..n, default)

Associations: `ariaLabelledBy: sap.ui.core.Control` (0..n)

Events: `press({ column: int, row: int, item: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem, browserEvent: object })`, `dragStart({ draggedItem: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem, sourceColumn: int, sourceRow: int, browserEvent: object })` (cancelable synchronously with `preventDefault()`), `dragEnd({ draggedItem: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem, browserEvent: object })`, `dropRequested({ draggedItem: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem, targetColumn: int, targetRow: int, occupyingItems: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem[], action: ui5.misc.util.spatial.DropAction, swapColumn: int, swapRow: int, browserEvent: object })` (cancelable synchronously with `preventDefault()`), `drop({ draggedItem: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem, sourceColumn: int, sourceRow: int, targetColumn: int, targetRow: int, occupyingItems: ui5.misc.util.spatial.basiccellgrid.BasicCellGridItem[], action: ui5.misc.util.spatial.DropAction, swapColumn: int, swapRow: int, result: ui5.misc.util.spatial.basiccellgrid.BasicCellGridDragResult, browserEvent: object })`

Constructor: `new BasicCellGrid(idOrSettings?: string | $BasicCellGridSettings | undefined): BasicCellGrid`

Constructs a new BasicCellGrid. Delegates to `sap.ui.core.Control`; use the `$BasicCellGridSettings` interface for the settings shape.

Constructor: `new BasicCellGrid(id?: string | undefined, settings?: $BasicCellGridSettings | undefined): BasicCellGrid`

Methods:

- `checkPlacement(column: number, row: number, columnSpan: number, rowSpan: number, excludeId?: string | undefined): { fits: boolean; collidingItems: BasicCellGridItem[]; }` — Check whether a rectangle of the given span fits at the given position on this grid, and if not, which existing items would collide.
  - `column`: - 1-based target column
  - `row`: - 1-based target row
  - `columnSpan`: - Number of columns the rectangle spans
  - `rowSpan`: - Number of rows the rectangle spans
  - `excludeId`: - Optional id of an item to ignore during the scan
  - Returns: `{ fits: true, collidingItems: [] }` when the rectangle fits; `{ fits: false, collidingItems: [...] }` when it overlaps existing items; `{ fits: false, collidingItems: [] }` when the rectangle is out of grid bounds or a span is below 1.
- `onfocusout(event: JQuery.Event): void` — Cancels a keyboard drag when focus leaves the grid.
- `clone(sIdSuffix?: string | undefined, aLocalIds?: string[] | undefined, oOptions?: { cloneChildren?: boolean | undefined; cloneBindings?: boolean | undefined; } | undefined): this` — Clone consumer configuration and bind the internal drag handlers to the new grid.

#### `BasicCellGridDragResult` (interface, named export, type-only import, @since 0.1.0)

Result of a drag-and-drop operation on the BasicCellGrid.

Re-exported from [`ui5/misc/util/spatial/basiccellgrid/BasicCellGridDragResult`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/basiccellgrid/BasicCellGridDragResult.md).

#### `BasicCellGridDropFilter` (type, named export, type-only import, @since 0.1.0)

Canonical signature for the `dropFilter` property. The `@ui5/ts-interface-generator` emits `Function | null` from the `type: "function"` metadata and cannot refine it further, so consumers can type their predicate against this alias (e.g. `const fn: BasicCellGridDropFilter = ...`).

```ts
type BasicCellGridDropFilter = (
	draggedItem: BasicCellGridItem,
	column: number,
	row: number,
	occupyingItems: BasicCellGridItem[],
) => boolean;
```
