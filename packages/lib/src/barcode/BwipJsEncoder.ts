import type { BarcodeEncoder, BarcodeRenderRequest } from "./BarcodeEncoder";
import BarcodeError from "./BarcodeError";
import type BarcodeRotation from "./BarcodeRotation";
import type BarcodeSymbology from "./BarcodeSymbology";

/**
 * Minimal render options shape accepted by `bwip-js/browser`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export interface BwipJsRenderOptions {
	/** bwip-js encoder name after preset resolution, for example `"qrcode"`. */
	bcid: string;
	/** Payload passed to the encoder, including any significant whitespace. */
	text: string;
	[key: string]: unknown;
}

/**
 * Minimal runtime surface of `bwip-js/browser` consumed by `BwipJsEncoder`.
 *
 * Structurally compatible with `import bwipjs from "bwip-js/browser"`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export interface BwipJsRuntime {
	/** Encodes the payload and returns an SVG document as text. */
	toSVG(options: BwipJsRenderOptions): string;
	/** Draws into the supplied canvas and returns the rendered surface. */
	toCanvas(
		canvas: HTMLCanvasElement,
		options: BwipJsRenderOptions,
	): HTMLCanvasElement | OffscreenCanvas;
}

/**
 * Configuration options for `BwipJsEncoder`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export interface BwipJsEncoderOptions {
	/**
	 * Optional pre-loaded `bwip-js` browser runtime (for dependency injection,
	 * unit tests, or apps that do not use `ui5-tooling-modules`). When omitted,
	 * `BwipJsEncoder` lazily loads `"bwip-js/browser"` via `sap.ui.require` on
	 * the first encode call.
	 */
	readonly bwipjs?: BwipJsRuntime;
	/**
	 * When `true` (default), unrecognized symbology strings are forwarded as raw
	 * `bwip-js` `bcid` values after checking the canonical mapping table.
	 * Set to `false` to restrict this encoder strictly to the canonical presets.
	 */
	readonly allowRawBcid?: boolean;
}

// Open symbologies allow raw strings, but every named preset still needs a vendor ID.
const CANONICAL_TO_BCID: Readonly<Record<BarcodeSymbology, string>> = {
	QR: "qrcode",
	GS1_QR: "gs1qrcode",
	DataMatrix: "datamatrix",
	GS1_DataMatrix: "gs1datamatrix",
	GS1_128: "gs1-128",
	SSCC18: "sscc18",
	Code128: "code128",
	Code39: "code39",
	EAN13: "ean13",
	EAN8: "ean8",
	UPCA: "upca",
	ITF14: "itf14",
	PDF417: "pdf417",
	Aztec: "azteccode",
};

const QR_BCIDS = new Set([CANONICAL_TO_BCID.QR, CANONICAL_TO_BCID.GS1_QR]);
const TWO_D_BCIDS = new Set([
	...QR_BCIDS,
	CANONICAL_TO_BCID.DataMatrix,
	CANONICAL_TO_BCID.GS1_DataMatrix,
	CANONICAL_TO_BCID.PDF417,
	CANONICAL_TO_BCID.Aztec,
]);

const ROTATION_TO_BWIP: Readonly<Record<BarcodeRotation, "N" | "R" | "I" | "L">> = {
	0: "N",
	90: "R",
	180: "I",
	270: "L",
};

const RAW_BCID_PATTERN = /^[a-z0-9-]+$/;

const HEX_COLOR_PATTERN = /^[0-9a-f]{3}(?:[0-9a-f]{3})?$/i;
const RGB_CHANNEL = /^\+?(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?%?$/i;
// Compare the spelling so a nearly opaque decimal cannot round up to 1.
const OPAQUE_ALPHA = /^\+?0*(?:1(?:\.0+)?|100(?:\.0+)?%)$/;
// JS trim and \s also accept non-breaking spaces, which CSS treats as data.
const NON_CSS_WHITESPACE = /[^\S \t\n\r\f]/;

function rgbChannels(color: string): string[] | undefined {
	const body = /^rgba?\(([^()]*)\)$/i.exec(color)?.[1]?.trim();
	if (!body) return undefined;
	// Comma syntax requires matching units. Space syntax permits mixed units and slash alpha.
	let channels: string[];
	let alpha: string | undefined;
	if (body.includes(",")) {
		channels = body.split(",").map((part) => part.trim());
		if (channels.length === 4) alpha = channels.pop();
		if (channels.some((c) => c.endsWith("%") !== channels[0].endsWith("%"))) return undefined;
	} else {
		const parts = body.split("/");
		if (parts.length > 2) return undefined;
		channels = parts[0].trim().split(/\s+/);
		alpha = parts[1]?.trim();
	}
	if (alpha !== undefined && !OPAQUE_ALPHA.test(alpha)) return undefined;
	if (channels.length !== 3 || !channels.every((c) => RGB_CHANNEL.test(c))) return undefined;
	return channels;
}

function normalizeHexColor(
	color: string | undefined,
	symbology: BarcodeSymbology,
): string | undefined {
	if (!color) return undefined;
	if (NON_CSS_WHITESPACE.test(color)) {
		throw new BarcodeError(
			"ENCODING_FAILED",
			"Invalid whitespace in barcode color.",
			symbology,
		);
	}
	const trimmed = color.trim();
	if (!trimmed) return undefined;
	const rgbMatch = rgbChannels(trimmed);
	if (rgbMatch) {
		const channels = rgbMatch.map((channel) =>
			channel.endsWith("%") ? (Number(channel.slice(0, -1)) * 255) / 100 : Number(channel),
		);
		if (channels.every((c) => c >= 0 && c <= 255)) {
			return channels.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
		}
	}
	// bwip-js treats eight digits as CMYK. Only pass opaque six-digit RGB.
	let hex = trimmed;
	if (hex.startsWith("#")) {
		hex = hex.slice(1);
		if (hex.length === 8 && /ff$/i.test(hex)) hex = hex.slice(0, 6);
		if (hex.length === 4 && /f$/i.test(hex)) hex = hex.slice(0, 3);
	}
	if (!HEX_COLOR_PATTERN.test(hex)) {
		throw new BarcodeError(
			"ENCODING_FAILED",
			"Expected an opaque hex or RGB barcode color.",
			symbology,
		);
	}
	return hex.length === 3 ? `${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}` : hex;
}

function loadBwipJsViaUI5(): Promise<BwipJsRuntime> {
	return new Promise((resolve, reject) => {
		sap.ui.require(
			["bwip-js/browser"],
			(mod: unknown) => {
				const candidate =
					mod && typeof (mod as BwipJsRuntime).toSVG === "function"
						? (mod as BwipJsRuntime)
						: (mod as { default?: BwipJsRuntime } | undefined)?.default;
				if (
					!candidate ||
					typeof candidate.toSVG !== "function" ||
					typeof candidate.toCanvas !== "function"
				) {
					reject(
						new Error(
							"Loaded 'bwip-js/browser' module does not expose toSVG() and toCanvas().",
						),
					);
					return;
				}
				resolve(candidate);
			},
			(err: unknown) => {
				reject(err instanceof Error ? err : new Error(String(err)));
			},
		);
	});
}

function mapEncodingError(err: unknown, symbology: BarcodeSymbology): BarcodeError {
	if (err instanceof BarcodeError) return err;
	const message = err instanceof Error ? err.message : String(err);
	const isUnknown = /unknown encoder|unknown bcid/i.test(message);
	return new BarcodeError(
		isUnknown ? "UNSUPPORTED_SYMBOLOGY" : "ENCODING_FAILED",
		message,
		symbology,
		err,
	);
}

/**
 * Default `BarcodeEncoder` backed by `bwip-js/browser`.
 *
 * Maps canonical `ui5.misc.util.barcode` symbologies and options onto `bwip-js`
 * and loads `"bwip-js/browser"` lazily via `sap.ui.require` on first use so
 * `library-preload.js` stays free of the `bwip-js` payload for consumers that
 * do not use barcodes.
 *
 * Colors accept three or six hex digits with an optional `#`, or opaque
 * `#RGBA` and `#RRGGBBAA`. RGB functions accept in-range numbers or percentages
 * with comma or space separators and optional fully opaque decimal alpha.
 * Unsupported colors fail with `ENCODING_FAILED`.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export default class BwipJsEncoder implements BarcodeEncoder {
	/** Encoder identifier reported by the barcode's `rendered` event. */
	public readonly id = "bwip-js";
	private readonly _allowRawBcid: boolean;
	private _runtime?: Promise<BwipJsRuntime>;

	public constructor(options?: BwipJsEncoderOptions) {
		if (options?.bwipjs) this._runtime = Promise.resolve(options.bwipjs);
		this._allowRawBcid = options?.allowRawBcid ?? true;
	}

	/**
	 * Resolves a canonical `BarcodeSymbology` to its `bwip-js` `bcid`, or
	 * returns `undefined` when unsupported.
	 */
	public resolveBcid(symbology: BarcodeSymbology): string | undefined {
		if (typeof symbology !== "string") return undefined;
		const trimmed = symbology.trim();
		if (!trimmed) return undefined;
		if (Object.hasOwn(CANONICAL_TO_BCID, trimmed)) {
			return CANONICAL_TO_BCID[trimmed];
		}
		if (this._allowRawBcid && RAW_BCID_PATTERN.test(trimmed)) {
			return trimmed;
		}
		return undefined;
	}

	/** Checks preset or raw ID syntax without loading bwip-js. The runtime can still reject the ID. */
	public supports(symbology: BarcodeSymbology): boolean {
		return this.resolveBcid(symbology) !== undefined;
	}

	/** Encodes the request as SVG, loading the browser runtime on first use. */
	public async toSVG(request: BarcodeRenderRequest): Promise<string> {
		const opts = this._buildOptions(request);
		const runtime = await this._getRuntime(request.symbology);
		try {
			return runtime.toSVG(opts);
		} catch (err) {
			throw mapEncodingError(err, request.symbology);
		}
	}

	/** Renders into the given canvas, or creates one in the current document. */
	public async toCanvas(
		request: BarcodeRenderRequest,
		canvas?: HTMLCanvasElement,
	): Promise<HTMLCanvasElement> {
		const opts = this._buildOptions(request);
		const runtime = await this._getRuntime(request.symbology);
		const target = canvas ?? document.createElement("canvas");
		try {
			return runtime.toCanvas(target, opts) as HTMLCanvasElement;
		} catch (err) {
			throw mapEncodingError(err, request.symbology);
		}
	}

	private async _getRuntime(symbology: BarcodeSymbology): Promise<BwipJsRuntime> {
		// Share one load across requests. A rejected load must be retryable.
		const pending = (this._runtime ??= loadBwipJsViaUI5());
		try {
			return await pending;
		} catch (err) {
			if (this._runtime === pending) this._runtime = undefined;
			throw new BarcodeError(
				"ENCODER_LOAD_FAILED",
				`Failed to load 'bwip-js/browser'. Install 'bwip-js' and configure ui5-tooling-modules, or inject a BwipJsRuntime into BwipJsEncoder.`,
				symbology,
				err,
			);
		}
	}

	private _buildOptions(request: BarcodeRenderRequest): BwipJsRenderOptions {
		const bcid = this.resolveBcid(request.symbology);
		if (!bcid) {
			throw new BarcodeError(
				"UNSUPPORTED_SYMBOLOGY",
				`Symbology '${request.symbology}' is not supported by BwipJsEncoder.`,
				request.symbology,
			);
		}

		const rotKey = request.rotation ?? 0;
		const rotate = Object.hasOwn(ROTATION_TO_BWIP, rotKey)
			? ROTATION_TO_BWIP[rotKey]
			: ROTATION_TO_BWIP[0];
		const opts: BwipJsRenderOptions = {
			bcid,
			text: request.value,
			scale: request.scale ?? 2,
			padding: request.quietZone ?? 10,
			rotate,
		};

		if (request.showText !== false) {
			opts.textxalign = "center";
			if (TWO_D_BCIDS.has(bcid)) {
				opts.alttext = request.value;
				opts.textyalign = "below";
				opts.textyoffset = -2;
			} else {
				opts.includetext = true;
			}
		}
		if (request.errorCorrectionLevel && QR_BCIDS.has(bcid)) {
			opts.eclevel = request.errorCorrectionLevel;
		}
		const barcolor = normalizeHexColor(request.foregroundColor, request.symbology);
		if (barcolor) {
			opts.barcolor = barcolor;
			opts.textcolor = barcolor;
		}
		const backgroundcolor = normalizeHexColor(request.backgroundColor, request.symbology);
		if (backgroundcolor) {
			opts.backgroundcolor = backgroundcolor;
		}
		if (request.encoderOptions) {
			Object.assign(opts, request.encoderOptions, { bcid, text: request.value });
		}
		return opts;
	}
}
