# `ui5/misc/util/spatial/stack/StackShapeRegistry`

Source: [`packages/lib/src/spatial/stack/StackShapeRegistry.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackShapeRegistry.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackShapeRegistry)

```ts
import {
	computeIsoBoxCorners,
	getStackShape,
	type IsoShapeContext,
	listStackShapes,
	type RectShapeContext,
	registerStackShape,
	/* ... */
} from "ui5/misc/util/spatial/stack/StackShapeRegistry";
```

#### `computeIsoBoxCorners` (function, named export, @since 0.1.0)

Computes the three visible isometric face polygons (`top`, `left`, `right`) for an oriented axis-aligned box. Exported for reuse by custom shape renderers.

Signature: `computeIsoBoxCorners(ctx: Pick<IsoShapeContext, "oriented" | "projection">): { top: Point2D[]; left: Point2D[]; right: Point2D[]; }`

#### `getStackShape` (function, named export, @since 0.1.0)

Resolves a shape renderer by name, checking custom registrations before built-ins and falling back to `"Box"` (with a warning) when unknown.

Signature: `getStackShape(name: StackShape): StackShapeRenderer`

#### `IsoShapeContext` (interface, named export, type-only import, @since 0.1.0)

Geometry context passed to `StackShapeRenderer.renderIso`.

Members: `controlId: string`, `orientation: StackOrientation`, `oriented: OrientedStackBox`, `item?: StackItem | undefined`, `projection: StackProjectionStrategy`, `scale: number`, `isSelected: boolean`, `isDimmed: boolean`

#### `listStackShapes` (function, named export, @since 0.1.0)

Returns the list of all currently registered shape names (built-ins + custom).

Signature: `listStackShapes(): string[]`

#### `RectShapeContext` (interface, named export, type-only import, @since 0.1.0)

Geometry context passed to `StackShapeRenderer.renderElevation` and `renderTop`.

Members: `controlId: string`, `orientation: StackOrientation`, `oriented: OrientedStackBox`, `item?: StackItem | undefined`, `x: number`, `y: number`, `width: number`, `height: number`, `isSelected: boolean`, `isDimmed: boolean`, `isUnderlay?: boolean | undefined`, `isBackRow?: boolean | undefined`

#### `registerStackShape` (function, named export, @since 0.1.0)

Registers a custom geometric shape renderer under `name`. Overriding a built-in name is reversible via `unregisterStackShape`.

Signature: `registerStackShape(name: string, renderer: StackShapeRenderer): void`

#### `resetStackShapes` (function, named export, @since 0.1.0)

Clears all custom shape registrations, restoring the built-in defaults. Useful in tests and FLP `Component.exit()` cleanup.

Signature: `resetStackShapes(): void`

#### `StackShapeRenderer` (interface, named export, type-only import, @since 0.1.0)

Extensibility interface for item geometries in `spatial/stack`.

Members: `occludesLabels?: boolean | undefined`, `labelOnSurface?: boolean | undefined`, `skipGap?: boolean | undefined`

Methods:

- `renderDefs?(rm: RenderManager, controlId: string): void` — Optional hook called once per SVG render inside `<defs>` when this shape is used, allowing custom shapes to emit control-scoped `<pattern>` or `<linearGradient>` definitions (e.g. `rm.openStart("linearGradient", controlId + "-...")`).
- `renderIso(rm: RenderManager, ctx: IsoShapeContext): void` — Renders the item geometry in `StackIsoView` (isometric 3D projection).
- `renderElevation(rm: RenderManager, ctx: RectShapeContext): void` — Renders the item geometry in `StackElevationView` (2D side elevation).
- `renderTop(rm: RenderManager, ctx: RectShapeContext): void` — Renders the item geometry in `StackLayerView` (2D top-down slice or underlay).

#### `unregisterStackShape` (function, named export, @since 0.1.0)

Unregisters a custom shape registration (or restores a built-in shape if it was overridden). Returns `false` if `name` has no custom registration.

Signature: `unregisterStackShape(name: string): boolean`
