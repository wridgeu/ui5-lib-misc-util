import Log from "sap/base/Log";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import VBox from "sap/m/VBox";
import Control from "sap/ui/core/Control";
import Icon from "sap/ui/core/Icon";
import Lib from "sap/ui/core/Lib";
import type { MetadataOptions } from "sap/ui/core/Element";
import type jQuery from "sap/ui/thirdparty/jquery";
import type {
	BarcodeErrorCorrectionLevel,
	BarcodeExportOptions,
	BarcodeRenderRequest,
} from "./BarcodeEncoder";
import BarcodeError, { type BarcodeErrorCode } from "./BarcodeError";
import BarcodeGenerator from "./BarcodeGenerator";
import BarcodeRenderer from "./BarcodeRenderer";
import type BarcodeSymbology from "./BarcodeSymbology";

const LOG_COMPONENT = "ui5.misc.util.barcode.Barcode";
const DEFAULT_LIGHT_FG = "#000000";
const DEFAULT_LIGHT_BG = "#ffffff";
const VALID_EC_LEVELS = new Set<string>(["L", "M", "Q", "H"]);

type BarcodeVisualState = "Empty" | "Loading" | "Ready" | "Error";

function parseSvgElement(svgMarkup: string): SVGSVGElement | null {
	const doc = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
	if (doc.querySelector("parsererror")) return null;
	const root = doc.documentElement;
	if (!root || root.tagName.toLowerCase() !== "svg") return null;
	const svg = document.importNode(root, true) as unknown as SVGSVGElement;
	if (!svg.hasAttribute("viewBox")) {
		const w = Number.parseFloat(svg.getAttribute("width") ?? "");
		const h = Number.parseFloat(svg.getAttribute("height") ?? "");
		if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
			svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
		}
	}
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("focusable", "false");
	svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
	svg.removeAttribute("width");
	svg.removeAttribute("height");
	svg.classList.add("ui5MiscUtilBarcodeSvg");
	return svg;
}

function getLibBundle(): ResourceBundle | undefined {
	return Lib.getResourceBundleFor("ui5.misc.util");
}

function getBundleText(key: string, fallback: string, args?: unknown[]): string {
	return getLibBundle()?.getText(key, args) ?? fallback;
}

function parseErrorCorrectionLevel(raw: string): BarcodeErrorCorrectionLevel | undefined {
	const upper = raw.trim().toUpperCase();
	return VALID_EC_LEVELS.has(upper) ? (upper as BarcodeErrorCorrectionLevel) : undefined;
}

function buildRequestKey(request: BarcodeRenderRequest): string {
	return JSON.stringify([
		request.value,
		request.symbology,
		request.showText,
		request.scale,
		request.quietZone,
		request.rotation,
		request.errorCorrectionLevel ?? "",
		request.foregroundColor ?? "",
		request.backgroundColor ?? "",
	]);
}

function extractErrorCode(err: unknown): BarcodeErrorCode {
	return err instanceof BarcodeError ? err.code : "ENCODING_FAILED";
}

/**
 * Atomic UI5 barcode display control backed by `BarcodeGenerator`.
 *
 * Renders scannable 1D, GS1, and 2D barcodes (QR, DataMatrix, GS1-128, Code 128,
 * EAN-13, SSCC-18, PDF417, Aztec, and custom-registered symbologies) as crisp
 * inline SVG inside a responsive container suitable for `FlexBox`, `Table`,
 * `Dialog`, and forms.
 *
 * By default (`preserveLightSurface: true`), the control paints dark bars on a
 * light quiet-zone surface even in dark and High Contrast themes so optical and
 * laser scanners can read the screen reliably.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.2.0
 */
export default class Barcode extends Control {
	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * Text payload to encode. Empty or whitespace-only values place the
			 * control in the `Empty` state (without firing `error`).
			 */
			value: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Canonical symbology preset (e.g. `"Code128"`, `"GS1_128"`, `"QR"`,
			 * `"DataMatrix"`) or custom symbology registered on the generator.
			 */
			symbology: {
				type: "ui5.misc.util.barcode.BarcodeSymbology",
				group: "Data",
				defaultValue: "Code128",
			},
			/** Outer width of the barcode container. */
			width: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "auto" },
			/** Outer height of the barcode container. */
			height: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "auto" },
			/** Render human-readable text below the barcode (1D and 2D symbologies). */
			showText: { type: "boolean", group: "Appearance", defaultValue: true },
			/** Module scaling factor forwarded to the active encoder. Must be a positive finite number (`> 0`). */
			scale: { type: "int", group: "Appearance", defaultValue: 2 },
			/** Quiet-zone padding around the barcode symbol. Must be a non-negative finite number (`>= 0`). */
			quietZone: { type: "int", group: "Appearance", defaultValue: 10 },
			/** Clockwise rotation angle in degrees (`0`, `90`, `180`, `270`). */
			rotation: {
				type: "ui5.misc.util.barcode.BarcodeRotation",
				group: "Appearance",
				defaultValue: 0,
			},
			/**
			 * Optional error correction level (`"L"`, `"M"`, `"Q"`, `"H"`, case-insensitive).
			 * Applies to 2D symbologies that support error correction (`QR`, `GS1_QR`, `PDF417`, `Aztec`);
			 * ignored by 1D symbologies and `DataMatrix`. Unrecognized values are ignored.
			 */
			errorCorrectionLevel: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Visual behavior when `value` is empty or whitespace-only: `"Placeholder"`
			 * shows a dashed placeholder frame; `"Collapse"` hides the control (`display: none`,
			 * `aria-hidden="true"`). Ignored once a non-empty `value` is set.
			 */
			emptyBehavior: {
				type: "ui5.misc.util.barcode.BarcodeEmptyBehavior",
				group: "Behavior",
				defaultValue: "Placeholder",
			},
			/**
			 * Guarantees dark bars (`#000000`) on a light quiet-zone surface (`#ffffff`)
			 * across dark and High Contrast themes for physical scannability.
			 * Explicit `foregroundColor` or `backgroundColor` values take precedence over
			 * this default; when `false` and no explicit colors are set, bars inherit the
			 * control's computed theme text color over the theme container background.
			 */
			preserveLightSurface: { type: "boolean", group: "Appearance", defaultValue: true },
			/**
			 * Optional explicit bar foreground color override (hex or `rgb(...)`).
			 * Takes precedence over `preserveLightSurface`.
			 */
			foregroundColor: { type: "sap.ui.core.CSSColor", group: "Appearance", defaultValue: "" },
			/**
			 * Optional explicit quiet-zone background color override (hex or `rgb(...)`).
			 * Takes precedence over `preserveLightSurface`.
			 */
			backgroundColor: { type: "sap.ui.core.CSSColor", group: "Appearance", defaultValue: "" },
			/**
			 * Accessible label (`aria-label`). Falls back to a localized `"<symbology> barcode: <value>"`.
			 * When external labels reference this control via `ariaLabelledBy` or `<Label labelFor>`,
			 * `aria-labelledby` is also emitted and takes precedence in screen readers.
			 */
			alt: { type: "string", group: "Accessibility", defaultValue: "" },
			/**
			 * When `true`, clicking anywhere on the barcode (or pressing Enter/Space)
			 * opens an enlarged high-contrast scan dialog, and a native
			 * `sap-icon://zoom-in` badge is shown in the top-right corner.
			 * Has no effect in `Empty`, `Loading`, or `Error` states. When a `press`
			 * listener is also attached, calling `event.preventDefault()` in `press`
			 * cancels opening the built-in dialog.
			 */
			enlargeable: { type: "boolean", group: "Behavior", defaultValue: false },
		},
		aggregations: {
			_enlargeIcon: {
				type: "sap.ui.core.Icon",
				multiple: false,
				visibility: "hidden",
			},
		},
		associations: {
			/** Controls or IDs that label this barcode (`aria-labelledby`). */
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
		},
		events: {
			/** Fired after a barcode SVG is successfully generated and mounted. */
			rendered: {
				parameters: {
					symbology: { type: "string" },
					value: { type: "string" },
					encoderId: { type: "string" },
				},
			},
			/** Fired when encoding a non-empty `value` fails or the encoder cannot load. */
			error: {
				parameters: {
					code: { type: "string" },
					message: { type: "string" },
					symbology: { type: "string" },
					value: { type: "string" },
				},
			},
			/**
			 * Fired when the user activates the barcode via click, Enter, or Space.
			 * Supports `event.preventDefault()` to cancel opening the built-in
			 * enlarge dialog when `enlargeable="true"`.
			 */
			press: {
				allowPreventDefault: true,
			},
		},
	};

	static readonly renderer = BarcodeRenderer;

	// The following three lines were generated and should remain as-is to make TypeScript aware of the constructor signatures
	constructor(idOrSettings?: string | $BarcodeSettings);
	constructor(id?: string, settings?: $BarcodeSettings);
	constructor(id?: string, settings?: $BarcodeSettings) {
		super(id, settings);
	}

	private _generator: BarcodeGenerator | null = null;
	private _ownsGenerator = false;
	private _visualState: BarcodeVisualState = "Empty";
	private _renderedKey = "";
	private _lastSvg: string | null = null;
	private _lastErrorMessage = "";
	private _renderEpoch = 0;
	private _enlargeDialog: Dialog | null = null;

	public override attachEvent(eventId: string, ...rest: unknown[]): this {
		const hadPress = eventId === "press" ? this.hasListeners("press") : false;
		Control.prototype.attachEvent.apply(this, [eventId, ...rest] as never);
		if (eventId === "press" && !hadPress && this.hasListeners("press")) {
			this.invalidate();
		}
		return this;
	}

	public override detachEvent(eventId: string, ...rest: unknown[]): this {
		const hadPress = eventId === "press" ? this.hasListeners("press") : false;
		Control.prototype.detachEvent.apply(this, [eventId, ...rest] as never);
		if (eventId === "press" && hadPress && !this.hasListeners("press")) {
			this.invalidate();
		}
		return this;
	}

	public override exit(): void {
		this._renderEpoch++;
		this._lastSvg = null;
		this._renderedKey = "";
		this._lastErrorMessage = "";
		this._enlargeDialog?.destroy();
		this._enlargeDialog = null;
		if (this._ownsGenerator && this._generator) {
			this._generator.destroy();
		}
		this._generator = null;
		this._ownsGenerator = false;
	}

	/**
	 * Opens the enlarged high-contrast scan dialog for the current barcode.
	 * No-op when `value` is empty or the control is in the `Error` state.
	 */
	public openEnlargeDialog(): void {
		const value = this.getValue().trim();
		if (!value || this._visualState === "Error") return;

		this._enlargeDialog?.destroy();
		const enlarged = new Barcode({
			value,
			symbology: this.getSymbology(),
			width: "100%",
			height: "14rem",
			showText: this.getShowText(),
			scale: Math.max(3, this.getScale()),
			quietZone: this.getQuietZone(),
			rotation: this.getRotation(),
			errorCorrectionLevel: this.getErrorCorrectionLevel(),
			preserveLightSurface: true,
			alt: this._getAccessibleLabel(),
		}).setGenerator(this.getGenerator());

		this._enlargeDialog = new Dialog({
			title: getBundleText("BARCODE_ENLARGE_TITLE", `${this.getSymbology()} Barcode`, [
				this.getSymbology(),
			]),
			contentWidth: "28rem",
			content: [
				new VBox({
					width: "100%",
					alignItems: "Center",
					items: [enlarged],
				}).addStyleClass("sapUiSmallMargin"),
			],
			endButton: new Button({
				text: getBundleText("BARCODE_CLOSE", "Close"),
				press: () => {
					this._enlargeDialog?.close();
				},
			}),
			afterClose: () => {
				this._enlargeDialog?.destroy();
				this._enlargeDialog = null;
			},
		});
		this._enlargeDialog.open();
	}

	/** @internal */
	public _getEnlargeIcon(): Icon | null {
		if (!this.getEnlargeable()) return null;
		let icon = this.getAggregation("_enlargeIcon") as Icon | null;
		if (!icon) {
			icon = new Icon(`${this.getId()}-enlargeIcon`, {
				src: "sap-icon://zoom-in",
				decorative: true,
			});
			this.setAggregation("_enlargeIcon", icon, true);
		}
		return icon;
	}

	/** @internal */
	public _isInteractive(): boolean {
		return this.hasListeners("press") || this.getEnlargeable();
	}

	/** @internal */
	public _getEnlargeTooltip(): string {
		return getBundleText("BARCODE_ENLARGE_TOOLTIP", "Enlarge barcode");
	}

	/**
	 * Injects a caller-owned `BarcodeGenerator` (for example, a component-scoped
	 * instance with custom encoders). The control does not destroy an injected
	 * generator on `exit()`. Pass `null` to revert to a lazily created default
	 * generator.
	 */
	public setGenerator(generator: BarcodeGenerator | null): this {
		if (this._generator === generator) return this;
		if (this._ownsGenerator && this._generator) {
			this._generator.destroy();
		}
		this._renderEpoch++;
		this._generator = generator;
		this._ownsGenerator = false;
		this._renderedKey = "";
		this._lastSvg = null;
		this.invalidate();
		return this;
	}

	/**
	 * Returns the active `BarcodeGenerator`, lazily creating a default instance
	 * if none was injected via `setGenerator()`.
	 */
	public getGenerator(): BarcodeGenerator {
		if (!this._generator || this._generator.isDestroyed()) {
			this._generator = new BarcodeGenerator();
			this._ownsGenerator = true;
		}
		return this._generator;
	}

	/** Exports the control's current barcode as crisp SVG markup. */
	public exportSVG(): Promise<string> {
		return this.getGenerator().toSVG(this._buildRequest());
	}

	/** Exports the control's current barcode as a Base64 data URL. */
	public exportDataURL(options?: BarcodeExportOptions): Promise<string> {
		return this.getGenerator().toDataURL(this._buildRequest(), options);
	}

	/** Exports the control's current barcode as a `Blob`. */
	public exportBlob(options?: BarcodeExportOptions): Promise<Blob> {
		return this.getGenerator().toBlob(this._buildRequest(), options);
	}

	/** @internal */
	public _getVisualState(): BarcodeVisualState {
		return this._visualState;
	}

	/** @internal */
	public _getAccessibleLabel(): string {
		const alt = this.getAlt().trim();
		if (alt) return alt;
		const value = this.getValue().trim();
		if (!value) {
			return getBundleText("BARCODE_EMPTY_PLACEHOLDER", "No barcode value");
		}
		return getBundleText("BARCODE_A11Y_LABEL", `${this.getSymbology()} barcode: ${value}`, [
			this.getSymbology(),
			value,
		]);
	}

	/** @internal */
	public _getStatusText(): string {
		if (this._visualState === "Empty") {
			return getBundleText("BARCODE_EMPTY_PLACEHOLDER", "No barcode value");
		}
		if (this._visualState === "Loading") {
			return getBundleText("BARCODE_LOADING", "Generating barcode...");
		}
		if (this._visualState === "Error") {
			return (
				this._lastErrorMessage ||
				getBundleText("BARCODE_ERROR_FALLBACK", "Unable to render barcode")
			);
		}
		return "";
	}

	public override onBeforeRendering(): void {
		const value = this.getValue().trim();
		if (!value) {
			this._renderEpoch++;
			this._visualState = "Empty";
			this._renderedKey = "";
			this._lastSvg = null;
			this._lastErrorMessage = "";
			Log.debug("Barcode value is empty; rendering Empty state.", undefined, LOG_COMPONENT);
			return;
		}

		const request = this._buildRequest();
		const key = buildRequestKey(request);
		if (key === this._renderedKey && this._lastSvg) {
			this._visualState = "Ready";
		} else {
			this._visualState = "Loading";
			this._lastErrorMessage = "";
		}
	}

	public override onAfterRendering(): void {
		if (this._visualState === "Empty") {
			this._clearSurface();
			return;
		}
		if (this._visualState === "Ready" && this._lastSvg) {
			this._mountSvg(this._lastSvg);
			return;
		}
		void this._generateAndMount();
	}

	public onThemeChanged(): void {
		if (!this.getPreserveLightSurface()) {
			this._renderedKey = "";
			this._lastSvg = null;
			this.invalidate();
		}
	}

	public onclick(): void {
		this._activate();
	}

	public onsapenter(event: jQuery.Event): void {
		if (this._isInteractive()) {
			event.preventDefault();
			this._activate();
		}
	}

	public onsapspace(event: jQuery.Event): void {
		if (this._isInteractive()) {
			event.preventDefault();
			this._activate();
		}
	}

	private _activate(): void {
		const proceed = this.hasListeners("press") ? this.firePress() : true;
		if (proceed && this.getEnlargeable() && this._visualState === "Ready") {
			this.openEnlargeDialog();
		}
	}

	private _buildRequest(): BarcodeRenderRequest {
		const light = this.getPreserveLightSurface();
		const explicitFg = this.getForegroundColor().trim();
		const explicitBg = this.getBackgroundColor().trim();
		const root = this.getDomRef();
		const themeFg = !light && !explicitFg && root ? window.getComputedStyle(root).color : undefined;
		const fg = explicitFg || (light ? DEFAULT_LIGHT_FG : themeFg);
		const bg = explicitBg || (light ? DEFAULT_LIGHT_BG : undefined);
		return {
			value: this.getValue().trim(),
			symbology: this.getSymbology() as BarcodeSymbology,
			showText: this.getShowText(),
			scale: this.getScale(),
			quietZone: this.getQuietZone(),
			rotation: this.getRotation(),
			errorCorrectionLevel: parseErrorCorrectionLevel(this.getErrorCorrectionLevel()),
			foregroundColor: fg,
			backgroundColor: bg,
		};
	}

	private async _generateAndMount(): Promise<void> {
		const request = this._buildRequest();
		const key = buildRequestKey(request);
		const epoch = ++this._renderEpoch;
		const generator = this.getGenerator();
		const encoderId = generator.resolveEncoder(request.symbology)?.id ?? "";

		try {
			const svg = await generator.toSVG(request);
			if (epoch !== this._renderEpoch || this.isDestroyed()) return;
			const parsed = parseSvgElement(svg);
			if (!parsed) {
				throw new BarcodeError(
					"ENCODING_FAILED",
					`Encoder '${encoderId || "unknown"}' returned invalid SVG markup.`,
					request.symbology,
				);
			}
			this._renderedKey = key;
			this._lastSvg = svg;
			this._lastErrorMessage = "";
			this._applyDomState("Ready");
			const surface = this.getDomRef("surface");
			if (surface) {
				surface.replaceChildren(parsed);
			}
			this.fireRendered({ symbology: request.symbology, value: request.value, encoderId });
		} catch (err) {
			if (epoch !== this._renderEpoch || this.isDestroyed()) return;
			const code = extractErrorCode(err);
			const message = err instanceof Error ? err.message : String(err);
			this._renderedKey = "";
			this._lastSvg = null;
			this._lastErrorMessage = message;
			this._clearSurface();
			this._applyDomState("Error");
			Log.error(`Barcode encoding failed (${code}): ${message}`, undefined, LOG_COMPONENT);
			this.fireError({
				code,
				message,
				symbology: request.symbology,
				value: request.value,
			});
		}
	}

	private _applyDomState(next: BarcodeVisualState): void {
		this._visualState = next;
		const root = this.getDomRef();
		if (root) {
			root.classList.remove(
				"ui5MiscUtilBarcode--empty",
				"ui5MiscUtilBarcode--loading",
				"ui5MiscUtilBarcode--ready",
				"ui5MiscUtilBarcode--error",
			);
			root.classList.add(`ui5MiscUtilBarcode--${next.toLowerCase()}`);
			root.setAttribute("aria-label", this._getAccessibleLabel());
		}
		const statusEl = this.getDomRef("status");
		if (statusEl) {
			statusEl.textContent = this._getStatusText();
		}
	}

	private _clearSurface(): void {
		const surface = this.getDomRef("surface");
		if (surface) {
			surface.replaceChildren();
		}
	}

	private _mountSvg(svgMarkup: string): void {
		const surface = this.getDomRef("surface");
		if (!surface) return;
		const svg = parseSvgElement(svgMarkup);
		if (svg) {
			surface.replaceChildren(svg);
		} else {
			surface.replaceChildren();
		}
	}
}
