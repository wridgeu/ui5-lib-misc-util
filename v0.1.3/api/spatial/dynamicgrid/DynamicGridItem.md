# `ui5/misc/util/spatial/dynamicgrid/DynamicGridItem`

Source: [`packages/lib/src/spatial/dynamicgrid/DynamicGridItem.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/dynamicgrid/DynamicGridItem.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/dynamicgrid/DynamicGridItem)

```ts
import DynamicGridItem from "ui5/misc/util/spatial/dynamicgrid/DynamicGridItem";
```

#### `DynamicGridItem` (element, default export, @since 0.1.0)

A single cell of a `DynamicGrid`.

Extends: `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `key: string = ""`, `gridX: int = 1`, `gridY: int = 1`, `spanX: int = 1`, `spanY: int = 1`, `present: boolean = true`, `fillDirection: ui5.misc.util.spatial.dynamicgrid.FillDirection = "Row"`, `fillScope: ui5.misc.util.spatial.dynamicgrid.FillScope = "All"`, `title: string = ""`, `subtitle: string = ""`, `state: string = ""`, `customClass: string = ""`

Aggregations: `content: sap.ui.core.Control` (0..n, default)

Constructor: `new DynamicGridItem(idOrSettings?: string | $DynamicGridItemSettings | undefined): DynamicGridItem`

Constructs a new DynamicGridItem. Delegates to `sap.ui.core.Element`; use the `$DynamicGridItemSettings` interface for the settings shape.

Constructor: `new DynamicGridItem(id?: string | undefined, settings?: $DynamicGridItemSettings | undefined): DynamicGridItem`

Methods:

- `static keyOfXY(x: number, y: number): string` — Returns the `x-y` cell key for raw coordinates (when no item is in hand).
