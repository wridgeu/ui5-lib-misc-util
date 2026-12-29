# `ui5/misc/util/barcode/BarcodeSymbology`

Source: [`packages/lib/src/barcode/BarcodeSymbology.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/barcode/BarcodeSymbology.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeSymbology)

```ts
import type BarcodeSymbology from "ui5/misc/util/barcode/BarcodeSymbology";
```

#### `BarcodeSymbology` (type, default export, type-only import, @since 0.1.0)

Canonical barcode symbology presets for `ui5.misc.util.barcode`.

```ts
type BarcodeSymbology =
	| "QR"
	| "GS1_QR"
	| "DataMatrix"
	| "GS1_DataMatrix"
	| "GS1_128"
	| "SSCC18"
	| "Code128"
	| "Code39"
	| "EAN13"
	| "EAN8"
	| "UPCA"
	| "ITF14"
	| "PDF417"
	| "Aztec"
	| (string & {});
```

Use `lib.BarcodeSymbology` at runtime with `import lib from "ui5/misc/util/library";`.
