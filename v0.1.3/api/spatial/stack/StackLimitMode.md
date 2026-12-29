# `ui5/misc/util/spatial/stack/StackLimitMode`

Source: [`packages/lib/src/spatial/stack/StackLimitMode.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackLimitMode.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackLimitMode)

```ts
import type StackLimitMode from "ui5/misc/util/spatial/stack/StackLimitMode";
```

#### `StackLimitMode` (enum, default export, type-only import, @since 0.1.0)

Reference basis for `maxHeight` and `maxWeight` limits on `spatial/stack` views. Shared by both `maxHeightMode` and `maxWeightMode` so both limits use the same `"Load"` (cargo only) vs. `"Total"` (carrier tare + cargo) distinction.

Values: `Load`, `Total`

Use `lib.StackLimitMode` at runtime with `import lib from "ui5/misc/util/library";`. See [spatial enums in XML views](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#using-spatial-enums-in-xml-views).
