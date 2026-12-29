# `ui5/misc/util/spatial/DropAction`

Source: [`packages/lib/src/spatial/DropAction.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/packages/lib/src/spatial/DropAction.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/next/api/spatial/DropAction)

```ts
import type DropAction from "ui5/misc/util/spatial/DropAction";
```

#### `DropAction` (enum, default export, type-only import, @since 0.1.0)

The outcome a drag gesture resolves to on CellGrid/BasicCellGrid, surfaced as the `action` parameter of `dropRequested` and `drop`.

Values: `Move`, `Swap`, `Nest`, `Unnest`, `Blocked`

Use `lib.DropAction` at runtime with `import lib from "ui5/misc/util/library";`. See [spatial enums in XML views](https://wridgeu.github.io/ui5-lib-misc-util/next/guides/controls/contracts.md#using-spatial-enums-in-xml-views).
