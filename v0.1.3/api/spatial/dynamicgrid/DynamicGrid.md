# `ui5/misc/util/spatial/dynamicgrid/DynamicGrid`

Source: [`packages/lib/src/spatial/dynamicgrid/DynamicGrid.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/dynamicgrid/DynamicGrid.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/dynamicgrid/DynamicGrid)

```ts
import DynamicGrid from "ui5/misc/util/spatial/dynamicgrid/DynamicGrid";
```

#### `DynamicGrid` (control, default export, @since 0.1.0)

DynamicGrid: adaptive-track-redistribution grid for non-uniform layouts.

Extends: `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `maxCols: int = 5`, `maxRows: int = 5`, `gap: int = 3`, `width: sap.ui.core.CSSSize = "100%"`, `height: sap.ui.core.CSSSize = "100%"`, `showPlaceholders: boolean = true`, `placeholderClass: string = ""`, `selectedKey: string = ""`

Aggregations: `items: ui5.misc.util.spatial.dynamicgrid.DynamicGridItem` (0..n, default)

Associations: `ariaLabelledBy: sap.ui.core.Control` (0..n)

Events: `itemPress({ item: ui5.misc.util.spatial.dynamicgrid.DynamicGridItem, browserEvent: object })`, `placeholderPress({ gridX: int, gridY: int, browserEvent: object })`

Constructor: `new DynamicGrid(idOrSettings?: string | $DynamicGridSettings | undefined): DynamicGrid`

Constructs a new DynamicGrid. Delegates to `sap.ui.core.Control`; use the `$DynamicGridSettings` interface for the settings shape.

Constructor: `new DynamicGrid(id?: string | undefined, settings?: $DynamicGridSettings | undefined): DynamicGrid`
