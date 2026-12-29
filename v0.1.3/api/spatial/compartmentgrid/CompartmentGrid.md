# `ui5/misc/util/spatial/compartmentgrid/CompartmentGrid`

Source: [`packages/lib/src/spatial/compartmentgrid/CompartmentGrid.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/compartmentgrid/CompartmentGrid.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/compartmentgrid/CompartmentGrid)

```ts
import CompartmentGrid from "ui5/misc/util/spatial/compartmentgrid/CompartmentGrid";
```

#### `CompartmentGrid` (control, default export, @since 0.1.0)

A container control visualizing one top-level handling unit and its sub-HU compartments. Each `CompartmentGridItem` declares its logical position and optional span; the control places items on a CSS Grid and renders an outer shell whose header is driven by `title` / `subtitle` or the `header` aggregation.

Extends: `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `width: sap.ui.core.CSSSize = ""`, `height: sap.ui.core.CSSSize = ""`, `cornerShape: ui5.misc.util.spatial.CornerShape = "Rounded"`, `columns: int = 2`, `headerTextAlign: sap.ui.core.TextAlign = "Begin"`, `rows: int = 2`, `selectedKey: string = ""`, `selectionEnabled: boolean = true`, `startCorner: ui5.misc.util.spatial.compartmentgrid.StartCorner = "TopLeft"`, `subtitle: string = ""`, `title: string = ""`

Aggregations: `header: sap.ui.core.Control` (0..n), `items: ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem` (0..n, default)

Associations: `ariaLabelledBy: sap.ui.core.Control` (0..n)

Events: `itemPress({ item: ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem, key: string, previousSelectedKey: string, nextSelectedKey: string, selected: boolean, selectionChanged: boolean })` (cancelable synchronously with `preventDefault()`)

Constructor: `new CompartmentGrid(idOrSettings?: string | $CompartmentGridSettings | undefined): CompartmentGrid`

Constructs a new CompartmentGrid. Delegates to `sap.ui.core.Control`; use the `$CompartmentGridSettings` interface for the settings shape.

Constructor: `new CompartmentGrid(id?: string | undefined, settings?: $CompartmentGridSettings | undefined): CompartmentGrid`
