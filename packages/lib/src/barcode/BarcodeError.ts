import type BarcodeErrorCode from "./BarcodeErrorCode";
import type BarcodeSymbology from "./BarcodeSymbology";

export type { BarcodeErrorCode };

/**
 * Typed error thrown by `BarcodeGenerator` and `BarcodeEncoder` implementations
 * when barcode generation fails.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export default class BarcodeError extends Error {
	/** Stable identifier for handling the failure without parsing `message`. */
	public readonly code: BarcodeErrorCode;
	/** Barcode format requested when the operation failed. */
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
