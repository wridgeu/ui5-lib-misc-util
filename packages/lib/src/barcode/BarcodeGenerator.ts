import Log from "sap/base/Log";
import type { BarcodeEncoder, BarcodeExportOptions, BarcodeRenderRequest } from "./BarcodeEncoder";
import BarcodeError from "./BarcodeError";
import type BarcodeSymbology from "./BarcodeSymbology";
import BwipJsEncoder from "./BwipJsEncoder";

const LOG_COMPONENT = "ui5.misc.util.barcode.BarcodeGenerator";

/**
 * Construction options for `BarcodeGenerator`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export interface BarcodeGeneratorOptions {
	/**
	 * Explicit encoder list evaluated in order. When omitted, the generator
	 * starts with a single default `BwipJsEncoder` instance.
	 */
	readonly encoders?: readonly BarcodeEncoder[];
}

/**
 * Registration options for `BarcodeGenerator.registerEncoder()`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export interface RegisterEncoderOptions {
	/**
	 * When `true` (default), insert the encoder at the front of the routing
	 * list so it takes precedence over previously registered encoders (such as
	 * the default `BwipJsEncoder`).
	 */
	readonly prepend?: boolean;
}

function svgToBase64DataURL(svg: string): string {
	const bytes = new TextEncoder().encode(svg);
	let binary = "";
	for (const byte of bytes) {
		binary += String.fromCharCode(byte);
	}
	return `data:image/svg+xml;base64,${globalThis.btoa(binary)}`;
}

function canvasToBlob(
	canvas: HTMLCanvasElement,
	mimeType: "image/png" | "image/webp",
	symbology: BarcodeSymbology,
	quality?: number,
): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				if (blob) {
					resolve(blob);
				} else {
					reject(
						new BarcodeError(
							"ENCODING_FAILED",
							`Canvas failed to export '${mimeType}' blob.`,
							symbology,
						),
					);
				}
			},
			mimeType,
			quality,
		);
	});
}

function deduplicateEncoders(encoders: readonly BarcodeEncoder[]): BarcodeEncoder[] {
	const seen = new Set<string>();
	const result: BarcodeEncoder[] = [];
	for (const encoder of encoders) {
		if (!seen.has(encoder.id)) {
			seen.add(encoder.id);
			result.push(encoder);
		}
	}
	return result;
}

/**
 * Headless, instance-scoped barcode generator and output-adapter service.
 *
 * Routes each render request to the first registered `BarcodeEncoder` that
 * supports the requested symbology, and converts the result into SVG markup,
 * a Base64 data URL, an `HTMLCanvasElement`, or a `Blob`.
 *
 * Instantiate in `Component.init()` (and call `destroy()` in `Component.exit()`)
 * when sharing custom encoders across views, or let `Barcode` manage its own
 * default instance. No mutable state is stored at module scope.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export default class BarcodeGenerator {
	private _encoders: BarcodeEncoder[];
	private _destroyed = false;

	public constructor(options?: BarcodeGeneratorOptions) {
		this._encoders = options?.encoders
			? deduplicateEncoders(options.encoders)
			: [new BwipJsEncoder()];
	}

	/**
	 * Registers a `BarcodeEncoder`. Replaces any existing encoder with the same
	 * `id`. By default (`prepend: true`), the new encoder takes priority over
	 * earlier encoders so custom symbology renderers override the default.
	 */
	public registerEncoder(encoder: BarcodeEncoder, options?: RegisterEncoderOptions): void {
		this._assertNotDestroyed("");
		this._encoders = this._encoders.filter((existing) => existing.id !== encoder.id);
		if (options?.prepend ?? true) {
			this._encoders.unshift(encoder);
		} else {
			this._encoders.push(encoder);
		}
	}

	/**
	 * Removes the encoder with the given `id`. Returns `true` if one was removed.
	 */
	public unregisterEncoder(id: string): boolean {
		this._assertNotDestroyed("");
		const before = this._encoders.length;
		this._encoders = this._encoders.filter((existing) => existing.id !== id);
		return this._encoders.length < before;
	}

	/** Returns a shallow snapshot of the registered encoders in priority order. */
	public getEncoders(): readonly BarcodeEncoder[] {
		return [...this._encoders];
	}

	/** Returns `true` if any registered encoder supports `symbology`. */
	public supports(symbology: BarcodeSymbology): boolean {
		return this.resolveEncoder(symbology) !== undefined;
	}

	/**
	 * Returns the first registered `BarcodeEncoder` that handles `symbology`,
	 * or `undefined` if none matches (or the generator is destroyed).
	 */
	public resolveEncoder(symbology: BarcodeSymbology): BarcodeEncoder | undefined {
		for (const candidate of this._encoders) {
			const supported = candidate.supports(symbology);
			// A custom probe can destroy the generator and release the entire registry.
			if (this._destroyed) return undefined;
			if (supported) return candidate;
		}
		return undefined;
	}

	/** Generates crisp vector SVG markup for `request`. */
	public async toSVG(request: BarcodeRenderRequest): Promise<string> {
		const encoder = this._resolveEncoder(request);
		const svg = await encoder.toSVG(request);
		this._assertNotDestroyed(request.symbology);
		return svg;
	}

	/** Renders `request` onto `canvas` (or a newly created canvas when omitted). */
	public async toCanvas(
		request: BarcodeRenderRequest,
		canvas?: HTMLCanvasElement,
	): Promise<HTMLCanvasElement> {
		const encoder = this._resolveEncoder(request);
		const rendered = await encoder.toCanvas(request, canvas);
		this._assertNotDestroyed(request.symbology);
		return rendered;
	}

	/**
	 * Generates a Base64 data URL (`data:image/png;base64,...` by default, or
	 * `data:image/webp;base64,...` / `data:image/svg+xml;base64,...`).
	 */
	public async toDataURL(
		request: BarcodeRenderRequest,
		options?: BarcodeExportOptions,
	): Promise<string> {
		const mimeType = options?.mimeType ?? "image/png";
		if (mimeType === "image/svg+xml") {
			const svg = await this.toSVG(request);
			this._assertNotDestroyed(request.symbology);
			return svgToBase64DataURL(svg);
		}
		const canvas = await this.toCanvas(request);
		this._assertNotDestroyed(request.symbology);
		return canvas.toDataURL(mimeType, options?.quality);
	}

	/**
	 * Generates a `Blob` (`image/png` by default, or `image/webp` /
	 * `image/svg+xml`) suitable for file downloads or clipboard writes.
	 */
	public async toBlob(
		request: BarcodeRenderRequest,
		options?: BarcodeExportOptions,
	): Promise<Blob> {
		const mimeType = options?.mimeType ?? "image/png";
		if (mimeType === "image/svg+xml") {
			const svg = await this.toSVG(request);
			this._assertNotDestroyed(request.symbology);
			return new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
		}
		const canvas = await this.toCanvas(request);
		this._assertNotDestroyed(request.symbology);
		const blob = await canvasToBlob(canvas, mimeType, request.symbology, options?.quality);
		this._assertNotDestroyed(request.symbology);
		return blob;
	}

	/** Returns `true` after `destroy()` has been called. */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/** Releases encoders. Pending encodes and exports discard late results with `GENERATOR_DESTROYED`. */
	public destroy(): void {
		if (this._destroyed) return;
		this._destroyed = true;
		this._encoders = [];
	}

	private _assertNotDestroyed(symbology: BarcodeSymbology): void {
		if (this._destroyed) {
			throw new BarcodeError(
				"GENERATOR_DESTROYED",
				"BarcodeGenerator has been destroyed.",
				symbology,
			);
		}
	}

	private _resolveEncoder(request: BarcodeRenderRequest): BarcodeEncoder {
		this._assertNotDestroyed(request.symbology);
		if (typeof request.value !== "string" || !request.value.trim()) {
			Log.debug("Skipped barcode generation for empty value.", undefined, LOG_COMPONENT);
			throw new BarcodeError(
				"EMPTY_VALUE",
				"Barcode value must be a non-empty string.",
				request.symbology,
			);
		}
		if (
			request.scale !== undefined &&
			(!Number.isFinite(request.scale) || request.scale <= 0)
		) {
			throw new BarcodeError(
				"ENCODING_FAILED",
				`Barcode scale must be a positive finite number (received ${String(request.scale)}).`,
				request.symbology,
			);
		}
		if (
			request.quietZone !== undefined &&
			(!Number.isFinite(request.quietZone) || request.quietZone < 0)
		) {
			throw new BarcodeError(
				"ENCODING_FAILED",
				`Barcode quietZone must be a non-negative finite number (received ${String(request.quietZone)}).`,
				request.symbology,
			);
		}
		const encoder = this.resolveEncoder(request.symbology);
		if (!encoder) {
			this._assertNotDestroyed(request.symbology);
			const err = new BarcodeError(
				"UNSUPPORTED_SYMBOLOGY",
				`No registered BarcodeEncoder supports symbology '${request.symbology}'.`,
				request.symbology,
			);
			Log.error(err.message, undefined, LOG_COMPONENT);
			throw err;
		}
		return encoder;
	}
}
