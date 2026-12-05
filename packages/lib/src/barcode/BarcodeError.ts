import type BarcodeSymbology from "./BarcodeSymbology";

/**
 * Machine-readable error codes emitted by `BarcodeGenerator`, `BarcodeEncoder`
 * implementations, and the `Barcode` control's `error` event.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export type BarcodeErrorCode =
	| "EMPTY_VALUE"
	| "UNSUPPORTED_SYMBOLOGY"
	| "ENCODING_FAILED"
	| "ENCODER_LOAD_FAILED"
	| "GENERATOR_DESTROYED";

/**
 * Typed error thrown by `BarcodeGenerator` and `BarcodeEncoder` implementations
 * when barcode generation fails.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export default class BarcodeError extends Error {
	public readonly code: BarcodeErrorCode;
	public readonly symbology: BarcodeSymbology;

	public constructor(
		code: BarcodeErrorCode,
		message: string,
		symbology: BarcodeSymbology,
		cause?: unknown,
	) {
		super(message, cause !== undefined ? { cause } : undefined);
		this.name = "BarcodeError";
		this.code = code;
		this.symbology = symbology;
	}
}
