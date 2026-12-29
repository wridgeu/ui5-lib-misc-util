# `ui5/misc/util/spatial/dynamicgrid/GridEngine`

Source: [`packages/lib/src/spatial/dynamicgrid/GridEngine.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/dynamicgrid/GridEngine.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/dynamicgrid/GridEngine)

```ts
import {
	calculateLayout,
	type EngineItem,
	type EngineLayout,
	type EngineRect,
	MAX_GRID_CELLS
} from "ui5/misc/util/spatial/dynamicgrid/GridEngine";
```

#### `calculateLayout` (function, named export, @since 0.1.0)

Compute the visual layout of a dynamic grid.

Signature: `calculateLayout(items: EngineItem[] | null | undefined, maxCols: number, maxRows: number): EngineRect[]`

#### `EngineItem` (interface, named export, type-only import, @since 0.1.0)

Input to the engine. `DynamicGridItem.toEngineItem()` produces one of these per element, with `ref` set to the owning element so the renderer can map rects back to UI5 elements after `calculateLayout`.

Members: `gridX: number`, `gridY: number`, `spanX?: number | undefined`, `spanY?: number | undefined`, `present?: boolean | undefined`, `fillDirection?: FillDirection | undefined`, `fillScope?: FillScope | undefined`, `ref?: unknown`, `label?: string | undefined`

#### `EngineLayout` (interface, named export, type-only import, @since 0.1.0)

Percentage-based rect. All values in `[0, 100]`.

Members: `left: number`, `top: number`, `width: number`, `height: number`

#### `EngineRect` (interface, named export, type-only import, @since 0.1.0)

Engine output. `item` is reference-equal to the corresponding input item. `layout` is `null` for invalid items, for every absent item (regardless of whether the gap was absorbed), and for present items that could not be placed. `redistributed` is meaningful only for absent items: `true` iff the gap's space was fully absorbed by neighboring cells.

Members: `item: EngineItem`, `layout: EngineLayout | null`, `redistributed: boolean`

#### `MAX_GRID_CELLS` (const, named export, @since 0.1.0)

Hard upper bound on `maxCols * maxRows` to prevent unbounded memory allocation / browser DoS when dimensions originate from untrusted data. Grids exceeding this cap return unplaced rects with a warning.

```ts
declare const MAX_GRID_CELLS: 10000;
```
