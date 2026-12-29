# `ui5/misc/util/barcode/BarcodeError`

Source: [`packages/lib/src/barcode/BarcodeError.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/barcode/BarcodeError.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeError)

```ts
import BarcodeError, {
	type BarcodeErrorCode
} from "ui5/misc/util/barcode/BarcodeError";
```

#### `BarcodeError` (class, default export, @since 0.1.0)

Typed error thrown by `BarcodeGenerator` and `BarcodeEncoder` implementations when barcode generation fails.

Extends: `Error`

Constructor: `new BarcodeError(code: BarcodeErrorCode, message: string, symbology: BarcodeSymbology, cause?: unknown): BarcodeError`

Members: `code: BarcodeErrorCode`, `symbology: BarcodeSymbology`

#### `BarcodeErrorCode` (enum, named export, type-only import, @since 0.1.0)

Machine-readable error codes emitted by `BarcodeGenerator`, `BarcodeEncoder` implementations, and the `Barcode` control's `error` event.

Re-exported from [`ui5/misc/util/barcode/BarcodeErrorCode`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeErrorCode.md).

Use `lib.BarcodeErrorCode` at runtime with `import lib from "ui5/misc/util/library";`.
