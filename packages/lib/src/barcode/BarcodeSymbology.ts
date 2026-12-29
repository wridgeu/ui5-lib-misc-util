/**
 * Canonical barcode symbology presets for `ui5.misc.util.barcode`.
 *
 * Built-in presets cover the core 1D, GS1, and 2D logistics symbologies and
 * are mapped internally by each `BarcodeEncoder` (so consumer code does not
 * couple directly to a vendor-specific `bcid`). Custom-registered encoders or
 * advanced `bwip-js` consumers may also pass any non-empty symbology string.
 *
 * Registered as a UI5 `DataType` extending `string` in `library.ts`.
 * Access the runtime preset constants via `BarcodeSymbology` on
 * `ui5/misc/util/library`. Do not import this file directly at runtime;
 * use `import type` for TypeScript type checking.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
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

export default BarcodeSymbology;
