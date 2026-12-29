/**
 * Machine-readable error codes emitted by `BarcodeGenerator`, `BarcodeEncoder`
 * implementations, and the `Barcode` control's `error` event.
 *
 * Registered as UI5 DataType `ui5.misc.util.barcode.BarcodeErrorCode`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
type BarcodeErrorCode =
	| "EMPTY_VALUE"
	| "UNSUPPORTED_SYMBOLOGY"
	| "ENCODING_FAILED"
	| "ENCODER_LOAD_FAILED"
	| "GENERATOR_DESTROYED";

export default BarcodeErrorCode;
