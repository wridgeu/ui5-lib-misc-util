# `ui5/misc/util/spatial/stack/StackLayerView`

Source: [`packages/lib/src/spatial/stack/StackLayerView.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackLayerView.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackLayerView)

```ts
import StackLayerView from "ui5/misc/util/spatial/stack/StackLayerView";
```

#### `StackLayerView` (control, default export, @since 0.1.0)

Orthographic 2D top-down layer slice control for `spatial/stack`.

Extends: [`StackViewBase`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackViewBase.md) → `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `showUnderlay: boolean = true`, `viewBoxWidth: int = 380`, `viewBoxHeight: int = 260`

Constructor: `new StackLayerView(idOrSettings?: string | $StackLayerViewSettings | undefined): StackLayerView`

Constructs a new StackLayerView. Delegates to `StackViewBase`; use the `$StackLayerViewSettings` interface for the settings shape.

Constructor: `new StackLayerView(id?: string | undefined, settings?: $StackLayerViewSettings | undefined): StackLayerView`

Methods:

- `computeLayout(snapshot?: StackSnapshot, orientedBoxes?: readonly OrientedStackBox[] | undefined): StackLayerLayout` — Computes the 2D top-down layout transform (`toSvg` / `fromSvg`) for rendering or interactive pointer hit-testing in subclasses.
- `clientToCarrier(clientX: number, clientY: number): Point2D | null` — Converts viewport client coordinates (`clientX`, `clientY`) into world carrier coordinates `(x, y)` (inverse-rotated from the current `orientation`), suitable for `checkPlacement(x, y, ...)` or placing new `StackItem`s.
