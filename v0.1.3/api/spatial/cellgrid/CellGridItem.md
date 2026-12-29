# `ui5/misc/util/spatial/cellgrid/CellGridItem`

Source: [`packages/lib/src/spatial/cellgrid/CellGridItem.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/CellGridItem.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/cellgrid/CellGridItem)

```ts
import CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
```

#### `CellGridItem` (element, default export, @since 0.1.0)

A grid cell element for the CellGrid control. Does not render its own DOM -- the parent CellGrid's renderer handles all rendering.

Extends: `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `key: string = ""`, `column: int = 1`, `row: int = 1`, `columnSpan: int = 1`, `rowSpan: int = 1`, `title: string = ""`, `subtitle: string = ""`, `state: string = ""`, `indicatorLabel: string = ""`, `rotation: ui5.misc.util.spatial.cellgrid.Rotation = 0`, `movable: boolean = true`, `displaceable: boolean = true`, `resizable: boolean = true`, `rotatable: boolean = true`, `innerColumns: int = 1`, `innerRows: int = 1`, `parentKey: string = ""`, `visible: boolean = true`

Aggregations: `content: sap.ui.core.Control` (0..n, default)

Constructor: `new CellGridItem(idOrSettings?: string | $CellGridItemSettings | undefined): CellGridItem`

Constructs a new CellGridItem. Delegates to `sap.ui.core.Element`; use the `$CellGridItemSettings` interface for the settings shape.

Constructor: `new CellGridItem(id?: string | undefined, settings?: $CellGridItemSettings | undefined): CellGridItem`

Methods:

- `getEffectiveSpans(): { columnSpan: number; rowSpan: number; }` — Returns the effective column/row spans accounting for item rotation. At 90/270 degrees, columnSpan and rowSpan are swapped.
- `isContainer(): boolean` — Whether this item is a container (has an inner grid that holds nested children). Equivalent to `innerColumns > 1 || innerRows > 1`.
- `getChildItems(): CellGridItem[]` — Direct children of this item: visible items of the same grid whose `parentKey` resolves to this item's `key`, in aggregation order. Empty while the item has no grid.
- `getChildItemCount(): number` — Number of direct children of this item. Equivalent to `getChildItems().length`. Not a nesting level: use `#getAncestorItems` for that.
- `getAncestorItems(): CellGridItem[]` — Walks the resolved parent chain upward, returning ancestors root-first and excluding this item. Returns `[]` for a root-level item and for an item with no grid. Useful for consumer-side depth caps in `dropFilter`.
