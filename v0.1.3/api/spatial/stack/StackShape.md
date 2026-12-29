# `ui5/misc/util/spatial/stack/StackShape`

Source: [`packages/lib/src/spatial/stack/StackShape.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackShape.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackShape)

```ts
import type StackShape from "ui5/misc/util/spatial/stack/StackShape";
```

#### `StackShape` (type, default export, type-only import, @since 0.1.0)

Built-in geometric shape presets for `StackItem`.

```ts
type StackShape = "Box" | "OpenCrate" | "Cylinder" | "Sheet" | (string & {});
```

Use `lib.StackShape` at runtime with `import lib from "ui5/misc/util/library";`. See [spatial enums in XML views](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#using-spatial-enums-in-xml-views).
