import type BarcodeErrorCorrectionLevel from "./BarcodeErrorCorrectionLevel";
import type BarcodeRotation from "./BarcodeRotation";
import type BarcodeSymbology from "./BarcodeSymbology";

export type { BarcodeErrorCorrectionLevel };

/**
 * Supported MIME types for raster and vector barcode exports.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export type BarcodeMimeType = "image/png" | "image/webp" | "image/svg+xml";

/**
 * Normalized, encoder-agnostic input for generating a barcode.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export interface BarcodeRenderRequest {
	/** Text payload to encode. */
	readonly value: string;
	/** Canonical symbology preset (e.g. `"GS1_128"`, `"QR"`) or custom encoder ID. */
	readonly symbology: BarcodeSymbology;
	/** Render human-readable text below the barcode (default `true`). */
	readonly showText?: boolean;
	/** Module scaling factor (default `2`). */
	readonly scale?: number;
	/** Quiet-zone padding around the symbol in encoder units (default `10`). */
	readonly quietZone?: number;
	/** Clockwise rotation in degrees (`0`, `90`, `180`, `270`; default `0`). */
	readonly rotation?: BarcodeRotation;
	/** Optional error correction level for 2D symbologies such as QR. */
	readonly errorCorrectionLevel?: BarcodeErrorCorrectionLevel;
	/** Bar color. The default encoder accepts opaque hex or RGB, e.g. `"#000000"`. */
	readonly foregroundColor?: string;
	/** Quiet-zone color. The default encoder accepts opaque hex or RGB, e.g. `"#ffffff"`. */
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
 * @since 0.1.0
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
 * @since 0.1.0
 */
export interface BarcodeEncoder {
	/** Unique identifier for this encoder (used for diagnostics and unregistration). */
	readonly id: string;
	/** Returns `true` when this encoder can handle `symbology`. */
	supports(symbology: BarcodeSymbology): boolean;
	/**
	 * Generates SVG markup for `request`. For display in `Barcode`, use a
	 * lowercase `<svg xmlns="http://www.w3.org/2000/svg">` root and static
	 * shapes, groups and text with presentation attributes such as `fill`.
	 * Headless exports preserve the encoder's markup.
	 */
	toSVG(request: BarcodeRenderRequest): Promise<string>;
	/** Renders `request` onto `canvas` (or a newly created canvas when omitted). */
	toCanvas(request: BarcodeRenderRequest, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement>;
}
