# `ui5/misc/util/spatial/stack/StackCarrier`

Source: [`packages/lib/src/spatial/stack/StackCarrier.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/spatial/stack/StackCarrier.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/spatial/stack/StackCarrier)

```ts
import type StackCarrier from "ui5/misc/util/spatial/stack/StackCarrier";
```

#### `StackCarrier` (type, default export, type-only import, @since 0.1.0)

Load carrier drawn beneath (and, for walled carriers, around) the stacked items.

```ts
type StackCarrier = "Pallet" | "Platform" | "None" | (string & {});
```

Use `lib.StackCarrier` at runtime with `import lib from "ui5/misc/util/library";`. See [spatial enums in XML views](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/controls/contracts.md#using-spatial-enums-in-xml-views).
