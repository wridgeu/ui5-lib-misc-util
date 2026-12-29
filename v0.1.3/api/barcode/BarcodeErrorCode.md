# `ui5/misc/util/barcode/BarcodeErrorCode`

Source: [`packages/lib/src/barcode/BarcodeErrorCode.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/barcode/BarcodeErrorCode.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeErrorCode)

```ts
import type BarcodeErrorCode from "ui5/misc/util/barcode/BarcodeErrorCode";
```

#### `BarcodeErrorCode` (enum, default export, type-only import, @since 0.1.0)

Machine-readable error codes emitted by `BarcodeGenerator`, `BarcodeEncoder` implementations, and the `Barcode` control's `error` event.

Values: `EMPTY_VALUE`, `UNSUPPORTED_SYMBOLOGY`, `ENCODING_FAILED`, `ENCODER_LOAD_FAILED`, `GENERATOR_DESTROYED`

Use `lib.BarcodeErrorCode` at runtime with `import lib from "ui5/misc/util/library";`.
