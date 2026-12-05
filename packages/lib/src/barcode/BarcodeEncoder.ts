import type BarcodeRotation from "./BarcodeRotation";
import type BarcodeSymbology from "./BarcodeSymbology";

/**
 * Error correction levels for 2D symbologies that support them (such as QR).
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export type BarcodeErrorCorrectionLevel = "L" | "M" | "Q" | "H";

/**
 * Supported MIME types for raster and vector barcode exports.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export type BarcodeMimeType = "image/png" | "image/webp" | "image/svg+xml";

/**
 * Normalized, encoder-agnostic input for generating a barcode.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export interface BarcodeRenderRequest {
	/** Text payload to encode. */
	readonly value: string;
	/** Canonical symbology preset (e.g. `"GS1_128"`, `"QR"`) or custom encoder ID. */
	readonly symbology: BarcodeSymbology;
	/** Render human-readable text below 1D symbologies (default `true`). */
	readonly showText?: boolean;
	/** Module scaling factor (default `2`). */
	readonly scale?: number;
	/** Quiet-zone padding around the symbol in encoder units (default `10`). */
	readonly quietZone?: number;
	/** Clockwise rotation in degrees (`0`, `90`, `180`, `270`; default `0`). */
	readonly rotation?: BarcodeRotation | 0 | 90 | 180 | 270;
	/** Optional error correction level for 2D symbologies such as QR. */
	readonly errorCorrectionLevel?: BarcodeErrorCorrectionLevel;
	/** Bar / module foreground color (hex string, e.g. `"#000000"`). */
	readonly foregroundColor?: string;
	/** Quiet-zone background color (hex string, e.g. `"#ffffff"`). */
	readonly backgroundColor?: string;
	/**
	 * Optional escape hatch for encoder-specific parameters. Ignored by encoders
	 * that do not recognize a given key.
	 */
	readonly encoderOptions?: Readonly<Record<string, unknown>>;
}

/**
 * Options for `BarcodeGenerator.toDataURL()` and `BarcodeGenerator.toBlob()`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export interface BarcodeExportOptions {
	/** Output MIME type. Defaults to `"image/png"`. */
	readonly mimeType?: BarcodeMimeType;
	/** Encoder quality (`0`..`1`) for lossy raster formats such as `"image/webp"`. */
	readonly quality?: number;
}

/**
 * Provider adapter contract implemented by barcode encoding backends.
 *
 * Register custom implementations on a `BarcodeGenerator` instance to override
 * or extend the built-in `BwipJsEncoder` without coupling consumers to any
 * single third-party library.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export interface BarcodeEncoder {
	/** Unique identifier for this encoder (used for diagnostics and unregistration). */
	readonly id: string;
	/** Returns `true` when this encoder can handle `symbology`. */
	supports(symbology: BarcodeSymbology): boolean;
	/** Generates crisp vector SVG markup for `request`. */
	toSVG(request: BarcodeRenderRequest): Promise<string>;
	/** Renders `request` onto `canvas` (or a newly created canvas when omitted). */
	toCanvas(request: BarcodeRenderRequest, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement>;
}
