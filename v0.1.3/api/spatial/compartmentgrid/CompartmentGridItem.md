# `ui5/misc/util/spatial/compartmentgrid/CompartmentGridItem`

Source: [`packages/lib/src/spatial/compartmentgrid/CompartmentGridItem.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/compartmentgrid/CompartmentGridItem.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/compartmentgrid/CompartmentGridItem)

```ts
import CompartmentGridItem from "ui5/misc/util/spatial/compartmentgrid/CompartmentGridItem";
```

#### `CompartmentGridItem` (element, default export, @since 0.1.0)

A compartment element inside a `CompartmentGrid`. Represents one sub-HU occupying a logical position inside the parent handling unit.

Extends: `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `key: string = ""`, `logPos: int = 0`, `columnSpan: int = 1`, `rowSpan: int = 1`, `title: string = ""`, `subtitle: string = ""`, `state: string = ""`

Aggregations: `content: sap.ui.core.Control` (0..n, default)

Constructor: `new CompartmentGridItem(idOrSettings?: string | $CompartmentGridItemSettings | undefined): CompartmentGridItem`

Constructs a new CompartmentGridItem. Delegates to `sap.ui.core.Element`; use the `$CompartmentGridItemSettings` interface for the settings shape.

Constructor: `new CompartmentGridItem(id?: string | undefined, settings?: $CompartmentGridItemSettings | undefined): CompartmentGridItem`
