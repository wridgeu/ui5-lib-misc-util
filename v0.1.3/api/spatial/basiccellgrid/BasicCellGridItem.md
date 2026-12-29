# `ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem`

Source: [`packages/lib/src/spatial/basiccellgrid/BasicCellGridItem.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/basiccellgrid/BasicCellGridItem.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/basiccellgrid/BasicCellGridItem)

```ts
import BasicCellGridItem from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";
```

#### `BasicCellGridItem` (element, default export, @since 0.1.0)

A grid cell element for the `BasicCellGrid` control. Carries its 1-based grid position (`column`, `row`), span (`columnSpan`, `rowSpan`), display fields (`title`, `subtitle`, `state`), the `movable` / `displaceable` drag-and-drop opt-outs, and an optional `content` aggregation for arbitrary nested controls. Does not render its own DOM; the parent BasicCellGrid's renderer handles all rendering.

Extends: `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `key: string = ""`, `column: int = 1`, `row: int = 1`, `columnSpan: int = 1`, `rowSpan: int = 1`, `title: string = ""`, `subtitle: string = ""`, `state: string = ""`, `movable: boolean = true`, `displaceable: boolean = true`, `visible: boolean = true`

Aggregations: `content: sap.ui.core.Control` (0..n, default)

Constructor: `new BasicCellGridItem(idOrSettings?: string | $BasicCellGridItemSettings | undefined): BasicCellGridItem`

Constructs a new BasicCellGridItem. Delegates to `sap.ui.core.Element`; use the `$BasicCellGridItemSettings` interface for the settings shape.

Constructor: `new BasicCellGridItem(id?: string | undefined, settings?: $BasicCellGridItemSettings | undefined): BasicCellGridItem`
