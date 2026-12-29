# `ui5/misc/util/spatial/stack/StackElevationView`

Source: [`packages/lib/src/spatial/stack/StackElevationView.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackElevationView.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackElevationView)

```ts
import StackElevationView from "ui5/misc/util/spatial/stack/StackElevationView";
```

#### `StackElevationView` (control, default export, @since 0.1.0)

Orthographic 2D side-elevation control and interactive layer stepper for `spatial/stack`. Displays vertical stack profile, carrier deck, `maxHeight` clearance line, and keyboard/pointer-accessible layer bands (`L1`, `L2`, …) that drive two-way bound `activeLayer`.

Extends: [`StackViewBase`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackViewBase.md) → `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `allowToggleAll: boolean = true`, `dimmedLayerOpacity: float = 0.3`, `viewBoxWidth: int = 320`, `viewBoxHeight: int = 260`

Constructor: `new StackElevationView(idOrSettings?: string | $StackElevationViewSettings | undefined): StackElevationView`

Constructs a new StackElevationView. Delegates to `StackViewBase`; use the `$StackElevationViewSettings` interface for the settings shape.

Constructor: `new StackElevationView(id?: string | undefined, settings?: $StackElevationViewSettings | undefined): StackElevationView`

Methods:

- `computeLayout(snapshot?: StackSnapshot, orientedBoxes?: readonly OrientedStackBox[] | undefined, baseDepth?: number | undefined, wallHeight?: number | undefined): StackElevationLayout` — Computes the 2D elevation layout transform for rendering or subclass overlays.
- `protected onLayerBandTap(layer: number, browserEvent?: Event | undefined): void` — Handles layer band activation, toggling back to `0` (all) when `allowToggleAll` is enabled.
