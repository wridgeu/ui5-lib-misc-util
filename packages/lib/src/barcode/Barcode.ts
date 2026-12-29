import Log from "sap/base/Log";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import VBox from "sap/m/VBox";
import Control from "sap/ui/core/Control";
import Lib from "sap/ui/core/Lib";
import type { MetadataOptions } from "sap/ui/core/Element";
import type jQuery from "sap/ui/thirdparty/jquery";
import { BarcodeErrorCorrectionLevel as CorrectionLevels } from "../library";
import type {
	BarcodeEncoder,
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

// Keep theme RGB channels opaque. Other color spaces fall back to black.
function themeBarColor(root: Element): string {
	const color = window.getComputedStyle(root).color;
	if (color.startsWith("rgb(")) return color;
	const rgba = /^rgba\((\d+, \d+, \d+), [\d.]+\)$/.exec(color);
	return rgba ? "rgb(" + rgba[1] + ")" : DEFAULT_LIGHT_FG;
}

const VALID_EC_LEVELS = Object.values(CorrectionLevels);
// Encoders supply geometry and labels. The control owns focus, events and styling.
const BARCODE_ELEMENTS = new Set([
	"g",
	"path",
	"rect",
	"circle",
	"ellipse",
	"line",
	"polygon",
	"polyline",
	"text",
	"tspan",
	"title",
	"desc",
]);
const OMITTED_ATTRIBUTES = new Set(["href", "style", "tabindex", "focusable"]);

type RenderState =
	| { kind: "Empty" | "Loading" }
	| { kind: "Ready"; encoder: BarcodeEncoder | undefined; key: string; svg: string }
	| { kind: "Error"; encoder: BarcodeEncoder | undefined; key: string; message: string };

type BarcodeVisualState = RenderState["kind"];

// Parameters only exposes the last overload of UI5's attachEvent (without data).
type AttachEventArgs =
	| Parameters<Control["attachEvent"]>
	| [
			eventId: string,
			data: object,
			handler: Parameters<Control["detachEvent"]>[1],
			listener?: object,
	  ];

const VISUAL_STATE_CLASSES = [
	"ui5MiscUtilBarcode--empty",
	"ui5MiscUtilBarcode--loading",
	"ui5MiscUtilBarcode--ready",
	"ui5MiscUtilBarcode--error",
] as const;

function sanitizeSvgTree(node: globalThis.Element): void {
	for (const attr of Array.from(node.attributes)) {
		const name = attr.localName.toLowerCase();
		if (name.startsWith("on") || OMITTED_ATTRIBUTES.has(name)) {
			node.removeAttributeNode(attr);
		}
	}
	for (const child of Array.from(node.children)) {
		if (child.namespaceURI !== node.namespaceURI || !BARCODE_ELEMENTS.has(child.localName)) {
			child.remove();
		} else {
			sanitizeSvgTree(child);
		}
	}
}

function parseSvgElement(svgMarkup: string): SVGSVGElement | null {
	const doc = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
	if (doc.querySelector("parsererror")) return null;
	const root: globalThis.Element = doc.documentElement;
	if (!(root instanceof SVGSVGElement)) return null;
	const svg = document.importNode(root, true);
	sanitizeSvgTree(svg);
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

function getBundleText(key: string, fallback: string, args?: unknown[]): string {
	return Lib.getResourceBundleFor("ui5.misc.util")?.getText(key, args, true) ?? fallback;
}

function parseErrorCorrectionLevel(raw: string): BarcodeErrorCorrectionLevel | undefined {
	const upper = raw.trim().toUpperCase();
	return VALID_EC_LEVELS.find((level) => level === upper);
}

function extractErrorCode(err: unknown): BarcodeErrorCode {
	return err instanceof BarcodeError ? err.code : "ENCODING_FAILED";
}

/**
 * Atomic UI5 barcode display control backed by `BarcodeGenerator`.
 *
 * Renders scannable 1D, GS1, and 2D barcodes (QR, DataMatrix, GS1-128, Code 128,
 * EAN-13, SSCC-18, PDF417, Aztec, and custom-registered symbologies) as crisp
 * sanitized inline SVG inside a responsive container suitable for `FlexBox`,
 * `Table`, `Dialog`, and forms.
 *
 * By default (`preserveLightSurface: true`), the control paints dark bars on a
 * light quiet-zone surface even in dark and High Contrast themes so optical and
 * laser scanners can read the screen reliably.
 *
 * @namespace ui5.misc.util.barcode
 * @since 0.1.0
 */
export default class Barcode extends Control {
	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		interfaces: ["sap.ui.core.ILabelable", "sap.ui.core.IFormContent"],
		properties: {
			/**
			 * Text payload to encode, including leading and trailing spaces. Empty or whitespace-only values place the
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
			/**
			 * Outer width of the barcode container. `auto` keeps the natural size,
			 * also in a form; set `100%` to fill the form cell.
			 */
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
			 * Optional error correction level (`""`, `"L"`, `"M"`, `"Q"`, `"H"`).
			 * Applies to QR symbologies (`QR`, `GS1_QR`); ignored by other symbologies.
			 */
			errorCorrectionLevel: {
				type: "ui5.misc.util.barcode.BarcodeErrorCorrectionLevel",
				group: "Data",
				defaultValue: "",
			},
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
			 * Bar color. Use opaque `#RGB`, `#RRGGBB` or comma-separated RGB with the default encoder.
			 * Takes precedence over `preserveLightSurface`.
			 */
			foregroundColor: {
				type: "sap.ui.core.CSSColor",
				group: "Appearance",
				defaultValue: "",
			},
			/**
			 * Quiet-zone color. Use opaque `#RGB`, `#RRGGBB` or comma-separated RGB with the default encoder.
			 * Takes precedence over `preserveLightSurface`.
			 */
			backgroundColor: {
				type: "sap.ui.core.CSSColor",
				group: "Appearance",
				defaultValue: "",
			},
			/**
			 * Accessible label (`aria-label`). Falls back to a localized `"<symbology> barcode: <value>"`.
			 * External labels (`ariaLabelledBy`, `<Label labelFor>`, or the label of a form line)
			 * are read before this text and do not replace it.
			 */
			alt: { type: "string", group: "Accessibility", defaultValue: "" },
			/**
			 * When `true`, clicking anywhere on the barcode (or pressing Enter/Space)
			 * opens an enlarged high-contrast scan dialog, with pointer/hover/focus
			 * styling and a localized tooltip. No icon badge is overlaid on the
			 * barcode quiet zone so consumers control their own chrome.
			 * Inactive in `Empty`, `Loading`, and `Error` states. When a `press`
			 * listener is also attached, calling `event.preventDefault()` in `press`
			 * cancels opening the built-in dialog.
			 */
			enlargeable: { type: "boolean", group: "Behavior", defaultValue: false },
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
					/** Symbology requested for the SVG now on screen. */
					symbology: { type: "ui5.misc.util.barcode.BarcodeSymbology" },
					/** Encoded text, including leading and trailing spaces. */
					value: { type: "string" },
					/** ID of the encoder that produced the SVG, or an empty string if unavailable. */
					encoderId: { type: "string" },
				},
			},
			/** Fired when encoding a non-empty `value` fails or the encoder cannot load. */
			error: {
				parameters: {
					/** Stable error code for choosing a recovery action. */
					code: { type: "ui5.misc.util.barcode.BarcodeErrorCode" },
					/** Diagnostic message from the failed encoding or rendering step. */
					message: { type: "string" },
					/** Symbology requested by the failed operation. */
					symbology: { type: "ui5.misc.util.barcode.BarcodeSymbology" },
					/** Original text submitted with the failed request. */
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

	static readonly renderer: Partial<typeof BarcodeRenderer> = BarcodeRenderer;

	// The following three lines were generated and should remain as-is to make TypeScript aware of the constructor signatures
	constructor(idOrSettings?: string | $BarcodeSettings);
	constructor(id?: string, settings?: $BarcodeSettings);
	constructor(id?: string, settings?: $BarcodeSettings) {
		super(id, settings);
	}

	private _generator: BarcodeGenerator | null = null;
	private _ownsGenerator = false;
	declare private _state: RenderState;
	private _renderEpoch = 0;
	private _colorObserver?: MutationObserver;
	private readonly _activationKeys = new Set<string>();
	private _enlargeDialog: Dialog | null = null;

	/** UI5 attaches press handlers from settings before subclass field initialization. */
	public override init(): void {
		super.init();
		this._state = { kind: "Empty" };
	}

	/** Implements `sap.ui.core.ILabelable`: root element is a `<div>`, not a form input. */
	public hasLabelableHTMLElement(): boolean {
		return false;
	}

	/** Implements `sap.ui.core.IFormContent`: opts out of the form's automatic `width: 100%`. */
	public getFormDoNotAdjustWidth(): boolean {
		return true;
	}

	/** Registers an event handler. The first `press` listener can make the barcode focusable. */
	public override attachEvent(
		eventId: string,
		data: object,
		handler: Parameters<Control["detachEvent"]>[1],
		listener?: object,
	): this;
	/** Registers an event handler. The first `press` listener can make the barcode focusable. */
	public override attachEvent(
		eventId: string,
		handler: Parameters<Control["detachEvent"]>[1],
		listener?: object,
	): this;
	public override attachEvent(...args: AttachEventArgs): this {
		const press = args[0] === "press";
		const wasInteractive = press && this._isInteractive();
		// Preserve both UI5 calling conventions, with and without listener data.
		Reflect.apply(Control.prototype.attachEvent, this, args);
		if (press && !wasInteractive && this._isInteractive()) {
			this.invalidate();
		}
		return this;
	}

	/** Removes a handler and updates keyboard access when the last `press` listener is gone. */
	public override detachEvent(...args: Parameters<Control["detachEvent"]>): this {
		const wasInteractive = args[0] === "press" && this._isInteractive();
		super.detachEvent(...args);
		if (wasInteractive && !this._isInteractive()) {
			this.invalidate();
		}
		return this;
	}

	public override exit(): void {
		this._stopWatchingColor();
		this._renderEpoch++;
		this._state = { kind: "Empty" };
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
	 * No-op when destroyed, when `value` is empty, or when the control is not in `Ready` state.
	 */
	public openEnlargeDialog(): void {
		const value = this.getValue();
		if (this.isDestroyed() || !value.trim() || this._state.kind !== "Ready") return;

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

		const dialog = new Dialog({
			title: getBundleText("BARCODE_ENLARGE_TITLE", `${this.getSymbology()} Barcode`, [
				this.getSymbology(),
			]),
			contentWidth: "28rem",
			content: [
				new VBox({
					width: "100%",
					alignItems: "Stretch",
					items: [enlarged],
				}),
			],
			endButton: new Button({
				text: getBundleText("BARCODE_CLOSE", "Close"),
				press: () => {
					dialog.close();
				},
			}),
			afterClose: () => {
				if (this._enlargeDialog === dialog) {
					this._enlargeDialog = null;
				}
				dialog.destroy();
			},
		}).addStyleClass("sapUiContentPadding");

		this._enlargeDialog = dialog;
		this.addDependent(dialog);
		dialog.open();
	}

	/** @internal */
	public _isInteractive(): boolean {
		const collapsed = this._state.kind === "Empty" && this.getEmptyBehavior() === "Collapse";
		if (collapsed) return false;
		if (this.hasListeners("press")) return true;
		return this.getEnlargeable() && this._state.kind === "Ready";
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
		this._enlargeDialog?.destroy();
		this._enlargeDialog = null;
		if (this._ownsGenerator && this._generator) {
			this._generator.destroy();
		}
		this._renderEpoch++;
		this._generator = generator;
		this._ownsGenerator = false;
		this._state = { kind: "Empty" };
		this.invalidate();
		return this;
	}

	/**
	 * Returns the active `BarcodeGenerator`, lazily creating a default instance
	 * if none was injected via `setGenerator()`.
	 */
	public getGenerator(): BarcodeGenerator {
		if (!this._generator || (this._ownsGenerator && this._generator.isDestroyed())) {
			this._generator = new BarcodeGenerator();
			this._ownsGenerator = true;
		}
		return this._generator;
	}

	/** Returns the encoder's original SVG markup, without the display control's filtering. */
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
		return this._state.kind;
	}

	/** @internal */
	public _getAccessibleLabel(): string {
		if (this._state.kind === "Error") {
			return this._getStatusText();
		}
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
		if (this._state.kind === "Empty") {
			return getBundleText("BARCODE_EMPTY_PLACEHOLDER", "No barcode value");
		}
		if (this._state.kind === "Loading") {
			return getBundleText("BARCODE_LOADING", "Generating barcode...");
		}
		if (this._state.kind === "Error") {
			return (
				this._state.message ||
				getBundleText("BARCODE_ERROR_FALLBACK", "Unable to render barcode")
			);
		}
		return "";
	}

	private _stopWatchingColor(): void {
		this._colorObserver?.disconnect();
		this._colorObserver = undefined;
	}

	// A theme tint is presentation state. Only explicit color changes should
	// retry failed data during an otherwise unrelated rerender.
	private _failureKey(request: BarcodeRenderRequest): string {
		return JSON.stringify(
			this.getPreserveLightSurface() || this.getForegroundColor().trim()
				? request
				: { ...request, foregroundColor: undefined },
		);
	}

	private _matchesRequest(): boolean {
		const state = this._state;
		if (state.kind !== "Ready" && state.kind !== "Error") return false;
		if (this._ownsGenerator && this._generator?.isDestroyed()) return false;
		const request = this._buildRequest();
		const key = state.kind === "Error" ? this._failureKey(request) : JSON.stringify(request);
		if (key !== state.key) return false;
		try {
			return state.encoder === this._generator?.resolveEncoder(request.symbology);
		} catch {
			// Keep an existing probe failure stable. Report a new one via _generateAndMount.
			return state.kind === "Error" && !state.encoder;
		}
	}

	public override onBeforeRendering(): void {
		this._stopWatchingColor();
		this._renderEpoch++;
		if (!this.getValue().trim()) {
			this._state = { kind: "Empty" };
			Log.debug("Barcode value is empty; rendering Empty state.", undefined, LOG_COMPONENT);
		} else if (!this._matchesRequest()) {
			this._state = { kind: "Loading" };
		}
	}

	private _usesThemeColor(): boolean {
		return (
			!this.getPreserveLightSurface() &&
			!this.getForegroundColor().trim() &&
			!!this.getValue().trim() &&
			this._state.kind !== "Error"
		);
	}

	public override onAfterRendering(): void {
		const root = this.getDomRef();
		if (root && this._usesThemeColor()) {
			// addStyleClass and inline styles can change color without invalidating UI5.
			let color = themeBarColor(root);
			this._colorObserver = new MutationObserver((records) => {
				if (!root.isConnected || this.isDestroyed() || !this._usesThemeColor()) {
					this._stopWatchingColor();
					return;
				}
				if (!records.some((record) => record.type === "attributes")) return;
				const next = themeBarColor(root);
				if (next === color) return;
				color = next;
				// Re-encode in place. A UI5 rerender would discard an inline override.
				void this._generateAndMount();
			});
			// Inherited theme variables can change on any ancestor.
			for (let node: Element | null = root; node; node = node.parentElement) {
				this._colorObserver.observe(node, {
					// Aggregation removal can detach the root without a rendering hook.
					childList: node !== root,
					attributes: true,
					attributeFilter: ["class", "style"],
				});
			}
		}
		if (this._state.kind === "Empty" || this._state.kind === "Error") {
			this._clearSurface();
			return;
		}
		if (this._state.kind === "Ready") {
			// A newly attached root may inherit a different theme color.
			if (this._matchesRequest()) {
				this._mountSvg(this._state.svg);
				return;
			}
			this._applyDomState({ kind: "Loading" });
		}
		void this._generateAndMount();
	}

	/** Regenerates theme-colored bars after a theme change. A fixed light surface needs no update. */
	public onThemeChanged(): void {
		if (!this.getPreserveLightSurface()) {
			this._renderEpoch++;
			if (this._state.kind === "Ready") this._state = { kind: "Loading" };
			this.invalidate();
		}
	}

	/** Activates an interactive barcode once, unless a nested handler marked the click. */
	public onclick(event?: jQuery.Event & { isMarked?(): boolean; setMarked?(): void }): void {
		if (event?.isMarked?.() || !this._isInteractive()) return;
		event?.setMarked?.();
		this._activate();
	}

	/** Activates the focused barcode once per Enter press. */
	public onsapenter(event: jQuery.Event): void {
		this._activateByKey(event, "Enter");
	}

	/** Activates the focused barcode with Space and suppresses page scrolling while it owns the key. */
	public onsapspace(event: jQuery.Event): void {
		this._activateByKey(event, " ");
	}

	/** Releases the activation key so the next press can fire a new event. */
	public onkeyup(event: jQuery.Event): void {
		this._activationKeys.delete(event.key);
	}

	/** Clears held activation keys if focus moves before key release. */
	public onfocusout(): void {
		this._activationKeys.clear();
	}

	private _activateByKey(
		event: jQuery.Event & { isMarked?(): boolean; setMarked?(): void },
		key: string,
	): void {
		const repeat = (event.originalEvent as KeyboardEvent | undefined)?.repeat;
		if (!repeat) this._activationKeys.delete(key);
		if (event.isMarked?.()) return;
		const ownsKey = repeat ? this._activationKeys.has(key) : this._isInteractive();
		if (!ownsKey) return;
		if (!repeat) this._activationKeys.add(key);
		event.setMarked?.();
		event.preventDefault();
		if (!repeat) this._activate();
	}

	private _activate(): void {
		const proceed = this.hasListeners("press") ? this.firePress() : true;
		if (proceed && this.getEnlargeable() && this._state.kind === "Ready") {
			this.openEnlargeDialog();
		}
	}

	private _buildRequest(): BarcodeRenderRequest {
		const light = this.getPreserveLightSurface();
		const explicitFg = this.getForegroundColor().trim();
		const explicitBg = this.getBackgroundColor().trim();
		const root = this.getDomRef();
		const themeFg = !light && !explicitFg && root ? themeBarColor(root) : undefined;
		const fg = explicitFg || (light ? DEFAULT_LIGHT_FG : themeFg);
		const bg = explicitBg || (light ? DEFAULT_LIGHT_BG : undefined);
		return {
			value: this.getValue(),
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
		const epoch = ++this._renderEpoch;
		let encoder: BarcodeEncoder | undefined;
		let rendered = false;

		try {
			const generator = this.getGenerator();
			encoder = generator.resolveEncoder(request.symbology);
			const key = JSON.stringify(request);
			const svg = await generator.toSVG(request);
			if (epoch !== this._renderEpoch || this.isDestroyed()) return;
			const parsed = parseSvgElement(svg);
			if (!parsed) {
				throw new BarcodeError(
					"ENCODING_FAILED",
					`Encoder '${encoder?.id ?? "unknown"}' returned invalid SVG markup.`,
					request.symbology,
				);
			}
			this._applyDomState({ kind: "Ready", encoder, key, svg });
			const surface = this.getDomRef("surface");
			if (surface) {
				surface.replaceChildren(parsed);
			}
			rendered = true;
		} catch (err) {
			if (epoch !== this._renderEpoch || this.isDestroyed()) return;
			const code = extractErrorCode(err);
			const message = err instanceof Error ? err.message : String(err);
			this._stopWatchingColor();
			this._clearSurface();
			this._applyDomState({
				kind: "Error",
				encoder,
				key: this._failureKey(request),
				message,
			});
			Log.error(`Barcode encoding failed (${code}): ${message}`, undefined, LOG_COMPONENT);
			this.fireError({
				code,
				message,
				symbology: request.symbology,
				value: request.value,
			});
		}

		if (rendered) {
			this.fireRendered({
				symbology: request.symbology,
				value: request.value,
				encoderId: encoder?.id ?? "",
			});
		}
	}

	private _applyDomState(state: RenderState): void {
		this._state = state;
		const next = state.kind;
		const root = this.getDomRef();
		if (root) {
			root.classList.remove(...VISUAL_STATE_CLASSES);
			root.classList.add(`ui5MiscUtilBarcode--${next.toLowerCase()}`);

			const interactive = this._isInteractive();
			root.classList.toggle("ui5MiscUtilBarcode--interactive", interactive);
			if (interactive) {
				root.setAttribute("role", "button");
				root.setAttribute("tabindex", "0");
			} else {
				root.setAttribute("role", "img");
				root.removeAttribute("tabindex");
			}
			const tooltip =
				this.getTooltip_AsString() ||
				(this.getEnlargeable() && next === "Ready" ? this._getEnlargeTooltip() : "");
			if (tooltip) {
				root.setAttribute("title", tooltip);
			} else {
				root.removeAttribute("title");
			}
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
