# `ui5/misc/util/spatial/stack/StackIsoView`

Source: [`packages/lib/src/spatial/stack/StackIsoView.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackIsoView.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackIsoView)

```ts
import StackIsoView from "ui5/misc/util/spatial/stack/StackIsoView";
```

#### `StackIsoView` (control, default export, @since 0.1.0)

Isometric 3D visualization control for stacked items on a load carrier (e.g. cartons, crates, drums, and slip-sheets on a Euro pallet).

Extends: [`StackViewBase`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackViewBase.md) → `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `dimmedLayerOpacity: float = 0.2`, `viewBoxWidth: int = 440`, `viewBoxHeight: int = 300`

Constructor: `new StackIsoView(idOrSettings?: string | $StackIsoViewSettings | undefined): StackIsoView`

Constructs a new StackIsoView. Delegates to `StackViewBase`; use the `$StackIsoViewSettings` interface for the settings shape.

Constructor: `new StackIsoView(id?: string | undefined, settings?: $StackIsoViewSettings | undefined): StackIsoView`

Methods:

- `createProjection(orientedLength: number, orientedWidth: number, maxVisualZ: number, baseDepth: number, viewWidth: number, viewHeight: number, orientedBoxes?: readonly OrientedStackBox[]): { strategy: StackProjectionStrategy; scale: number; }` — Extension hook returning the 3D-to-2D projection strategy for rendering. Subclasses can override this to customize axonometric angles or framing.
