# `ui5/misc/util/spatial/stack/StackItem`

Source: [`packages/lib/src/spatial/stack/StackItem.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackItem.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackItem)

```ts
import StackItem from "ui5/misc/util/spatial/stack/StackItem";
```

#### `StackItem` (element, default export, @since 0.1.0)

A 3D placed item inside a `spatial/stack` view (`StackIsoView`, `StackElevationView`, or `StackLayerView`). Represents one handling unit, carton, crate, drum, or divider placed at physical coordinates `(x, y, z)` on a load carrier.

Extends: `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `key: string = ""`, `x: float = 0`, `y: float = 0`, `z: float = 0`, `length: float = 100`, `width: float = 100`, `height: float = 100`, `weight: float = 0`, `layer: int = 0`, `shape: ui5.misc.util.spatial.stack.StackShape = "Box"`, `category: string = ""`, `title: string = ""`, `subtitle: string = ""`, `state: string = ""`, `sequence: int = 0`, `visible: boolean = true`

Constructor: `new StackItem(idOrSettings?: string | $StackItemSettings | undefined): StackItem`

Constructs a new StackItem. Delegates to `sap.ui.core.Element`; use the `$StackItemSettings` interface for the settings shape.

Constructor: `new StackItem(id?: string | undefined, settings?: $StackItemSettings | undefined): StackItem`
