# `ui5/misc/util/scanner/DebounceMode`

Source: [`packages/lib/src/scanner/DebounceMode.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/scanner/DebounceMode.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/scanner/DebounceMode)

```ts
import type DebounceMode from "ui5/misc/util/scanner/DebounceMode";
```

#### `DebounceMode` (enum, default export, type-only import, @since 0.1.0)

How `ScannerInput` handles repeated Enter gestures when `debounceMs > 0`.

Values: `Trailing`, `Leading`, `Dedupe`

Use `lib.DebounceMode` at runtime with `import lib from "ui5/misc/util/library";`.
