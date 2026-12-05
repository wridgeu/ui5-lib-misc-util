sap.ui.define(["sap/base/Log", "sap/m/Button", "sap/m/Dialog", "sap/m/VBox", "sap/ui/core/Control", "sap/ui/core/Icon", "sap/ui/core/Lib", "./BarcodeError", "./BarcodeGenerator", "./BarcodeRenderer"], function (Log, Button, Dialog, VBox, Control, Icon, Lib, __BarcodeError, __BarcodeGenerator, __BarcodeRenderer) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BarcodeError = _interopRequireDefault(__BarcodeError);
  const BarcodeGenerator = _interopRequireDefault(__BarcodeGenerator);
  const BarcodeRenderer = _interopRequireDefault(__BarcodeRenderer);
  const LOG_COMPONENT = "ui5.misc.util.barcode.Barcode";
  const DEFAULT_LIGHT_FG = "#000000";
  const DEFAULT_LIGHT_BG = "#ffffff";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const VALID_EC_LEVELS = new Set(["L", "M", "Q", "H"]);
  const FORBIDDEN_SVG_TAGS = new Set(["script", "foreignobject", "iframe", "object", "embed", "style", "animate", "animatemotion", "animatetransform", "set", "use", "image"]);
  const VISUAL_STATE_CLASSES = ["ui5MiscUtilBarcode--empty", "ui5MiscUtilBarcode--loading", "ui5MiscUtilBarcode--ready", "ui5MiscUtilBarcode--error"];
  function sanitizeSvgTree(node) {
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith("on") || (name === "href" || name === "xlink:href") && (value.startsWith("javascript:") || value.startsWith("data:"))) {
        node.removeAttribute(attr.name);
      }
    }
    for (const child of Array.from(node.children)) {
      if (FORBIDDEN_SVG_TAGS.has(child.localName.toLowerCase())) {
        child.remove();
      } else {
        sanitizeSvgTree(child);
      }
    }
  }
  function parseSvgElement(svgMarkup) {
    const doc = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
    if (doc.querySelector("parsererror")) return null;
    const root = doc.documentElement;
    if (!root || root.localName.toLowerCase() !== "svg" || root.namespaceURI !== null && root.namespaceURI !== SVG_NS) {
      return null;
    }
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
  function getLibBundle() {
    return Lib.getResourceBundleFor("ui5.misc.util");
  }
  function getBundleText(key, fallback, args) {
    return getLibBundle()?.getText(key, args) ?? fallback;
  }
  function parseErrorCorrectionLevel(raw) {
    const upper = raw.trim().toUpperCase();
    return VALID_EC_LEVELS.has(upper) ? upper : undefined;
  }
  function buildRequestKey(request, encoderId) {
    return JSON.stringify([encoderId, request.value, request.symbology, request.showText, request.scale, request.quietZone, request.rotation, request.errorCorrectionLevel ?? "", request.foregroundColor ?? "", request.backgroundColor ?? ""]);
  }
  function extractErrorCode(err) {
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
   * @since 0.2.0
   */
  const Barcode = Control.extend("ui5.misc.util.barcode.Barcode", {
    renderer: BarcodeRenderer,
    metadata: {
      library: "ui5.misc.util",
      interfaces: ["sap.ui.core.ILabelable"],
      properties: {
        /**
         * Text payload to encode. Empty or whitespace-only values place the
         * control in the `Empty` state (without firing `error`).
         */
        value: {
          type: "string",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Canonical symbology preset (e.g. `"Code128"`, `"GS1_128"`, `"QR"`,
         * `"DataMatrix"`) or custom symbology registered on the generator.
         */
        symbology: {
          type: "ui5.misc.util.barcode.BarcodeSymbology",
          group: "Data",
          defaultValue: "Code128"
        },
        /** Outer width of the barcode container. */
        width: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: "auto"
        },
        /** Outer height of the barcode container. */
        height: {
          type: "sap.ui.core.CSSSize",
          group: "Dimension",
          defaultValue: "auto"
        },
        /** Render human-readable text below the barcode (1D and 2D symbologies). */
        showText: {
          type: "boolean",
          group: "Appearance",
          defaultValue: true
        },
        /** Module scaling factor forwarded to the active encoder. Must be a positive finite number (`> 0`). */
        scale: {
          type: "int",
          group: "Appearance",
          defaultValue: 2
        },
        /** Quiet-zone padding around the barcode symbol. Must be a non-negative finite number (`>= 0`). */
        quietZone: {
          type: "int",
          group: "Appearance",
          defaultValue: 10
        },
        /** Clockwise rotation angle in degrees (`0`, `90`, `180`, `270`). */
        rotation: {
          type: "ui5.misc.util.barcode.BarcodeRotation",
          group: "Appearance",
          defaultValue: 0
        },
        /**
         * Optional error correction level (`""`, `"L"`, `"M"`, `"Q"`, `"H"`).
         * Applies to QR symbologies (`QR`, `GS1_QR`); ignored by other symbologies.
         */
        errorCorrectionLevel: {
          type: "ui5.misc.util.barcode.BarcodeErrorCorrectionLevel",
          group: "Data",
          defaultValue: ""
        },
        /**
         * Visual behavior when `value` is empty or whitespace-only: `"Placeholder"`
         * shows a dashed placeholder frame; `"Collapse"` hides the control (`display: none`,
         * `aria-hidden="true"`). Ignored once a non-empty `value` is set.
         */
        emptyBehavior: {
          type: "ui5.misc.util.barcode.BarcodeEmptyBehavior",
          group: "Behavior",
          defaultValue: "Placeholder"
        },
        /**
         * Guarantees dark bars (`#000000`) on a light quiet-zone surface (`#ffffff`)
         * across dark and High Contrast themes for physical scannability.
         * Explicit `foregroundColor` or `backgroundColor` values take precedence over
         * this default; when `false` and no explicit colors are set, bars inherit the
         * control's computed theme text color over the theme container background.
         */
        preserveLightSurface: {
          type: "boolean",
          group: "Appearance",
          defaultValue: true
        },
        /**
         * Optional explicit bar foreground color override (hex or `rgb(...)`).
         * Takes precedence over `preserveLightSurface`.
         */
        foregroundColor: {
          type: "sap.ui.core.CSSColor",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Optional explicit quiet-zone background color override (hex or `rgb(...)`).
         * Takes precedence over `preserveLightSurface`.
         */
        backgroundColor: {
          type: "sap.ui.core.CSSColor",
          group: "Appearance",
          defaultValue: ""
        },
        /**
         * Accessible label (`aria-label`). Falls back to a localized `"<symbology> barcode: <value>"`.
         * When external labels reference this control via `ariaLabelledBy` or `<Label labelFor>`,
         * `aria-labelledby` is also emitted and takes precedence in screen readers.
         */
        alt: {
          type: "string",
          group: "Accessibility",
          defaultValue: ""
        },
        /**
         * When `true`, clicking anywhere on the barcode (or pressing Enter/Space)
         * opens an enlarged high-contrast scan dialog, and a native
         * `sap-icon://zoom-in` badge is shown in the top-right corner.
         * Inactive in `Empty`, `Loading`, and `Error` states. When a `press`
         * listener is also attached, calling `event.preventDefault()` in `press`
         * cancels opening the built-in dialog.
         */
        enlargeable: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        }
      },
      aggregations: {
        _enlargeIcon: {
          type: "sap.ui.core.Icon",
          multiple: false,
          visibility: "hidden"
        }
      },
      associations: {
        /** Controls or IDs that label this barcode (`aria-labelledby`). */
        ariaLabelledBy: {
          type: "sap.ui.core.Control",
          multiple: true,
          singularName: "ariaLabelledBy"
        }
      },
      events: {
        /** Fired after a barcode SVG is successfully generated and mounted. */
        rendered: {
          parameters: {
            symbology: {
              type: "ui5.misc.util.barcode.BarcodeSymbology"
            },
            value: {
              type: "string"
            },
            encoderId: {
              type: "string"
            }
          }
        },
        /** Fired when encoding a non-empty `value` fails or the encoder cannot load. */
        error: {
          parameters: {
            code: {
              type: "ui5.misc.util.barcode.BarcodeErrorCode"
            },
            message: {
              type: "string"
            },
            symbology: {
              type: "ui5.misc.util.barcode.BarcodeSymbology"
            },
            value: {
              type: "string"
            }
          }
        },
        /**
         * Fired when the user activates the barcode via click, Enter, or Space.
         * Supports `event.preventDefault()` to cancel opening the built-in
         * enlarge dialog when `enlargeable="true"`.
         */
        press: {
          allowPreventDefault: true
        }
      }
    },
    constructor: function _constructor(id, settings) {
      Control.prototype.constructor.call(this, id, settings);
      this._generator = null;
      this._ownsGenerator = false;
      this._visualState = "Empty";
      this._renderedKey = "";
      this._failedKey = "";
      this._lastSvg = null;
      this._lastErrorMessage = "";
      this._renderEpoch = 0;
      this._enlargeDialog = null;
    },
    /** Implements `sap.ui.core.ILabelable`: root element is a `<div>`, not a form input. */hasLabelableHTMLElement: function _hasLabelableHTMLElement() {
      return false;
    },
    attachEvent: function _attachEvent(eventId, ...rest) {
      const wasInteractive = eventId === "press" ? this._isInteractive() : false;
      Control.prototype.attachEvent.apply(this, [eventId, ...rest]);
      if (eventId === "press" && !wasInteractive && this._isInteractive()) {
        this.invalidate();
      }
      return this;
    },
    detachEvent: function _detachEvent(eventId, ...rest) {
      const wasInteractive = eventId === "press" ? this._isInteractive() : false;
      Control.prototype.detachEvent.apply(this, [eventId, ...rest]);
      if (eventId === "press" && wasInteractive && !this._isInteractive()) {
        this.invalidate();
      }
      return this;
    },
    exit: function _exit() {
      this._renderEpoch++;
      this._lastSvg = null;
      this._renderedKey = "";
      this._failedKey = "";
      this._lastErrorMessage = "";
      this._enlargeDialog?.destroy();
      this._enlargeDialog = null;
      if (this._ownsGenerator && this._generator) {
        this._generator.destroy();
      }
      this._generator = null;
      this._ownsGenerator = false;
    },
    /**
     * Opens the enlarged high-contrast scan dialog for the current barcode.
     * No-op when destroyed, when `value` is empty, or when the control is not in `Ready` state.
     */
    openEnlargeDialog: function _openEnlargeDialog() {
      const value = this.getValue().trim();
      if (this.isDestroyed() || !value || this._visualState !== "Ready") return;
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
        alt: this._getAccessibleLabel()
      }).setGenerator(this.getGenerator());
      const dialog = new Dialog({
        title: getBundleText("BARCODE_ENLARGE_TITLE", `${this.getSymbology()} Barcode`, [this.getSymbology()]),
        contentWidth: "28rem",
        content: [new VBox({
          width: "100%",
          alignItems: "Center",
          items: [enlarged]
        })],
        endButton: new Button({
          text: getBundleText("BARCODE_CLOSE", "Close"),
          press: () => {
            dialog.close();
          }
        }),
        afterClose: () => {
          if (this._enlargeDialog === dialog) {
            this._enlargeDialog = null;
          }
          dialog.destroy();
        }
      }).addStyleClass("sapUiContentPadding");
      this._enlargeDialog = dialog;
      this.addDependent(dialog);
      dialog.open();
    },
    /** @internal */_getEnlargeIcon: function _getEnlargeIcon() {
      if (!this.getEnlargeable()) return null;
      let icon = this.getAggregation("_enlargeIcon");
      if (!icon) {
        icon = new Icon(`${this.getId()}-enlargeIcon`, {
          src: "sap-icon://zoom-in",
          decorative: true
        });
        this.setAggregation("_enlargeIcon", icon, true);
      }
      return icon;
    },
    /** @internal */_isInteractive: function _isInteractive() {
      const collapsed = this._visualState === "Empty" && this.getEmptyBehavior() === "Collapse";
      if (collapsed) return false;
      if (this.hasListeners("press")) return true;
      return this.getEnlargeable() && this._visualState === "Ready";
    },
    /** @internal */_getEnlargeTooltip: function _getEnlargeTooltip() {
      return getBundleText("BARCODE_ENLARGE_TOOLTIP", "Enlarge barcode");
    },
    /**
     * Injects a caller-owned `BarcodeGenerator` (for example, a component-scoped
     * instance with custom encoders). The control does not destroy an injected
     * generator on `exit()`. Pass `null` to revert to a lazily created default
     * generator.
     */
    setGenerator: function _setGenerator(generator) {
      if (this._generator === generator) return this;
      this._enlargeDialog?.destroy();
      this._enlargeDialog = null;
      if (this._ownsGenerator && this._generator) {
        this._generator.destroy();
      }
      this._renderEpoch++;
      this._generator = generator;
      this._ownsGenerator = false;
      this._renderedKey = "";
      this._failedKey = "";
      this._lastSvg = null;
      this.invalidate();
      return this;
    },
    /**
     * Returns the active `BarcodeGenerator`, lazily creating a default instance
     * if none was injected via `setGenerator()`.
     */
    getGenerator: function _getGenerator() {
      if (!this._generator || this._ownsGenerator && this._generator.isDestroyed()) {
        this._generator = new BarcodeGenerator();
        this._ownsGenerator = true;
      }
      return this._generator;
    },
    /** Exports the control's current barcode as crisp SVG markup. */exportSVG: function _exportSVG() {
      return this.getGenerator().toSVG(this._buildRequest());
    },
    /** Exports the control's current barcode as a Base64 data URL. */exportDataURL: function _exportDataURL(options) {
      return this.getGenerator().toDataURL(this._buildRequest(), options);
    },
    /** Exports the control's current barcode as a `Blob`. */exportBlob: function _exportBlob(options) {
      return this.getGenerator().toBlob(this._buildRequest(), options);
    },
    /** @internal */_getVisualState: function _getVisualState() {
      return this._visualState;
    },
    /** @internal */_getAccessibleLabel: function _getAccessibleLabel() {
      if (this._visualState === "Error") {
        return this._getStatusText();
      }
      const alt = this.getAlt().trim();
      if (alt) return alt;
      const value = this.getValue().trim();
      if (!value) {
        return getBundleText("BARCODE_EMPTY_PLACEHOLDER", "No barcode value");
      }
      return getBundleText("BARCODE_A11Y_LABEL", `${this.getSymbology()} barcode: ${value}`, [this.getSymbology(), value]);
    },
    /** @internal */_getStatusText: function _getStatusText() {
      if (this._visualState === "Empty") {
        return getBundleText("BARCODE_EMPTY_PLACEHOLDER", "No barcode value");
      }
      if (this._visualState === "Loading") {
        return getBundleText("BARCODE_LOADING", "Generating barcode...");
      }
      if (this._visualState === "Error") {
        return this._lastErrorMessage || getBundleText("BARCODE_ERROR_FALLBACK", "Unable to render barcode");
      }
      return "";
    },
    onBeforeRendering: function _onBeforeRendering() {
      const value = this.getValue().trim();
      if (!value) {
        this._renderEpoch++;
        this._visualState = "Empty";
        this._renderedKey = "";
        this._failedKey = "";
        this._lastSvg = null;
        this._lastErrorMessage = "";
        Log.debug("Barcode value is empty; rendering Empty state.", undefined, LOG_COMPONENT);
        return;
      }
      const request = this._buildRequest();
      const encoderId = this._resolveCurrentEncoderId(request.symbology);
      const key = buildRequestKey(request, encoderId);
      if (key === this._renderedKey && this._lastSvg) {
        this._renderEpoch++;
        this._visualState = "Ready";
      } else if (key === this._failedKey) {
        this._renderEpoch++;
        this._visualState = "Error";
      } else {
        this._visualState = "Loading";
        this._lastErrorMessage = "";
      }
    },
    onAfterRendering: function _onAfterRendering() {
      if (this._visualState === "Empty" || this._visualState === "Error") {
        this._clearSurface();
        return;
      }
      if (this._visualState === "Ready" && this._lastSvg) {
        this._mountSvg(this._lastSvg);
        return;
      }
      void this._generateAndMount();
    },
    onThemeChanged: function _onThemeChanged() {
      if (!this.getPreserveLightSurface()) {
        this._renderedKey = "";
        this._failedKey = "";
        this._lastSvg = null;
        this.invalidate();
      }
    },
    onclick: function _onclick() {
      this._activate();
    },
    onsapenter: function _onsapenter(event) {
      if (this._isInteractive()) {
        event.preventDefault();
        this._activate();
      }
    },
    onsapspace: function _onsapspace(event) {
      if (this._isInteractive()) {
        event.preventDefault();
        this._activate();
      }
    },
    _activate: function _activate() {
      const proceed = this.hasListeners("press") ? this.firePress() : true;
      if (proceed && this.getEnlargeable() && this._visualState === "Ready") {
        this.openEnlargeDialog();
      }
    },
    _resolveCurrentEncoderId: function _resolveCurrentEncoderId(symbology) {
      if (!this._generator || this._generator.isDestroyed()) return "";
      return this._generator.resolveEncoder(symbology)?.id ?? "";
    },
    _buildRequest: function _buildRequest() {
      const light = this.getPreserveLightSurface();
      const explicitFg = this.getForegroundColor().trim();
      const explicitBg = this.getBackgroundColor().trim();
      const root = this.getDomRef();
      const themeFg = !light && !explicitFg && root ? window.getComputedStyle(root).color : undefined;
      const fg = explicitFg || (light ? DEFAULT_LIGHT_FG : themeFg);
      const bg = explicitBg || (light ? DEFAULT_LIGHT_BG : undefined);
      return {
        value: this.getValue().trim(),
        symbology: this.getSymbology(),
        showText: this.getShowText(),
        scale: this.getScale(),
        quietZone: this.getQuietZone(),
        rotation: this.getRotation(),
        errorCorrectionLevel: parseErrorCorrectionLevel(this.getErrorCorrectionLevel()),
        foregroundColor: fg,
        backgroundColor: bg
      };
    },
    _generateAndMount: async function _generateAndMount() {
      const request = this._buildRequest();
      const epoch = ++this._renderEpoch;
      let encoderId = "";
      let rendered = false;
      try {
        const generator = this.getGenerator();
        encoderId = generator.resolveEncoder(request.symbology)?.id ?? "";
        const key = buildRequestKey(request, encoderId);
        const svg = await generator.toSVG(request);
        if (epoch !== this._renderEpoch || this.isDestroyed()) return;
        const parsed = parseSvgElement(svg);
        if (!parsed) {
          throw new BarcodeError("ENCODING_FAILED", `Encoder '${encoderId || "unknown"}' returned invalid SVG markup.`, request.symbology);
        }
        this._renderedKey = key;
        this._failedKey = "";
        this._lastSvg = svg;
        this._lastErrorMessage = "";
        this._applyDomState("Ready");
        const surface = this.getDomRef("surface");
        if (surface) {
          surface.replaceChildren(parsed);
        }
        rendered = true;
      } catch (err) {
        if (epoch !== this._renderEpoch || this.isDestroyed()) return;
        const code = extractErrorCode(err);
        const message = err instanceof Error ? err.message : String(err);
        this._renderedKey = "";
        this._failedKey = buildRequestKey(request, encoderId);
        this._lastSvg = null;
        this._lastErrorMessage = message;
        this._clearSurface();
        this._applyDomState("Error");
        Log.error(`Barcode encoding failed (${code}): ${message}`, undefined, LOG_COMPONENT);
        this.fireError({
          code,
          message,
          symbology: request.symbology,
          value: request.value
        });
      }
      if (rendered) {
        this.fireRendered({
          symbology: request.symbology,
          value: request.value,
          encoderId
        });
      }
    },
    _applyDomState: function _applyDomState(next) {
      this._visualState = next;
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
        const tooltip = this.getTooltip_AsString() || (this.getEnlargeable() && next === "Ready" ? this._getEnlargeTooltip() : "");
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
    },
    _clearSurface: function _clearSurface() {
      const surface = this.getDomRef("surface");
      if (surface) {
        surface.replaceChildren();
      }
    },
    _mountSvg: function _mountSvg(svgMarkup) {
      const surface = this.getDomRef("surface");
      if (!surface) return;
      const svg = parseSvgElement(svgMarkup);
      if (svg) {
        surface.replaceChildren(svg);
      } else {
        surface.replaceChildren();
      }
    }
  });
  return Barcode;
});
//# sourceMappingURL=Barcode-dbg.js.map
