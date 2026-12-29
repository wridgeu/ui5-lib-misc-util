/**
 * Error correction levels for 2D symbologies that support them (such as QR).
 *
 * Use `""` (default) to let the active encoder choose its default level, or
 * `"L"`, `"M"`, `"Q"`, or `"H"` to request a specific QR error correction level.
 *
 * Registered as UI5 DataType `ui5.misc.util.barcode.BarcodeErrorCorrectionLevel`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
type BarcodeErrorCorrectionLevel = "" | "L" | "M" | "Q" | "H";

export default BarcodeErrorCorrectionLevel;
