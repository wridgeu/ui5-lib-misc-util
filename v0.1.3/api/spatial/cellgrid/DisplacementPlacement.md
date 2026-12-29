# `ui5/misc/util/spatial/cellgrid/DisplacementPlacement`

Source: [`packages/lib/src/spatial/cellgrid/DisplacementPlacement.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/cellgrid/DisplacementPlacement.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/cellgrid/DisplacementPlacement)

```ts
import type DisplacementPlacement from "ui5/misc/util/spatial/cellgrid/DisplacementPlacement";
```

#### `DisplacementPlacement` (interface, default export, type-only import, @since 0.1.0)

A planned displacement: a `CellGridItem` plus the grid position it will move to. Element type of the `displacedPlacements` payload on the `dropRequested` and `drop` events.

Members: `item: CellGridItem`, `itemKey: string`, `column: number`, `row: number`, `parent: CellGridItem | null`, `parentKey: string`
