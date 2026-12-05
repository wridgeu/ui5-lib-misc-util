sap.ui.define(["./BarcodeError"], function (__BarcodeError) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BarcodeError = _interopRequireDefault(__BarcodeError);
  /**
   * Minimal render options shape accepted by `bwip-js/browser`.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */
  /**
   * Minimal runtime surface of `bwip-js/browser` consumed by `BwipJsEncoder`.
   *
   * Structurally compatible with `import bwipjs from "bwip-js/browser"`.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */
  /**
   * Configuration options for `BwipJsEncoder`.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */
  const CANONICAL_TO_BCID = {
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
    Aztec: "azteccode"
  };
  const TWO_D_BCIDS = new Set(["qrcode", "gs1qrcode", "datamatrix", "gs1datamatrix", "pdf417", "azteccode"]);
  const QR_BCIDS = new Set(["qrcode", "gs1qrcode"]);
  const ROTATION_TO_BWIP = {
    0: "N",
    90: "R",
    180: "I",
    270: "L"
  };
  const RAW_BCID_PATTERN = /^[a-z0-9-]+$/;
  const HEX_COLOR_PATTERN = /^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const RGB_COLOR_PATTERN = /^rgba?\(\s*(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?:\s*,\s*|\s+)(\d{1,3})(?:\s*(?:,|\/)\s*(?:0|1|0?\.\d+))?\s*\)$/i;
  function normalizeHexColor(color) {
    if (!color) return undefined;
    const trimmed = color.trim();
    if (!trimmed) return undefined;
    const rgbMatch = RGB_COLOR_PATTERN.exec(trimmed);
    if (rgbMatch) {
      const channels = [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
      if (channels.every(c => c >= 0 && c <= 255)) {
        return channels.map(c => c.toString(16).padStart(2, "0")).join("");
      }
      return undefined;
    }
    const hex = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
    if (!HEX_COLOR_PATTERN.test(hex)) {
      return undefined;
    }
    return hex.length === 3 ? `${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}` : hex;
  }
  function loadBwipJsViaUI5() {
    return new Promise((resolve, reject) => {
      sap.ui.require(["bwip-js/browser"], mod => {
        const candidate = mod && typeof mod.toSVG === "function" ? mod : mod?.default;
        if (!candidate || typeof candidate.toSVG !== "function" || typeof candidate.toCanvas !== "function") {
          reject(new Error("Loaded 'bwip-js/browser' module does not expose toSVG() and toCanvas()."));
          return;
        }
        resolve(candidate);
      }, err => {
        reject(err instanceof Error ? err : new Error(String(err)));
      });
    });
  }
  function mapEncodingError(err, symbology) {
    if (err instanceof BarcodeError) return err;
    const message = err instanceof Error ? err.message : String(err);
    const isUnknown = /unknown encoder|unknown bcid/i.test(message);
    return new BarcodeError(isUnknown ? "UNSUPPORTED_SYMBOLOGY" : "ENCODING_FAILED", message, symbology, err);
  }

  /**
   * Default `BarcodeEncoder` backed by `bwip-js/browser`.
   *
   * Maps canonical `ui5.misc.util.barcode` symbologies and options onto `bwip-js`
   * and loads `"bwip-js/browser"` lazily via `sap.ui.require` on first use so
   * `library-preload.js` stays free of the `bwip-js` payload for consumers that
   * do not use barcodes.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */
  class BwipJsEncoder {
    id = "bwip-js";
    _allowRawBcid;
    _runtime;
    _loadPromise = null;
    constructor(options) {
      this._runtime = options?.bwipjs ?? null;
      this._allowRawBcid = options?.allowRawBcid ?? true;
    }

    /**
     * Resolves a canonical `BarcodeSymbology` to its `bwip-js` `bcid`, or
     * returns `undefined` when unsupported.
     */
    resolveBcid(symbology) {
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
    supports(symbology) {
      return this.resolveBcid(symbology) !== undefined;
    }
    async toSVG(request) {
      const opts = this._buildOptions(request);
      const runtime = await this._getRuntime(request.symbology);
      try {
        return runtime.toSVG(opts);
      } catch (err) {
        throw mapEncodingError(err, request.symbology);
      }
    }
    async toCanvas(request, canvas) {
      const opts = this._buildOptions(request);
      const runtime = await this._getRuntime(request.symbology);
      const target = canvas ?? document.createElement("canvas");
      try {
        return runtime.toCanvas(target, opts);
      } catch (err) {
        throw mapEncodingError(err, request.symbology);
      }
    }
    async _getRuntime(symbology) {
      if (this._runtime) return this._runtime;
      if (!this._loadPromise) {
        this._loadPromise = loadBwipJsViaUI5().then(loaded => {
          this._runtime = loaded;
          return loaded;
        }, err => {
          this._loadPromise = null;
          throw err;
        });
      }
      try {
        return await this._loadPromise;
      } catch (err) {
        throw new BarcodeError("ENCODER_LOAD_FAILED", `Failed to load 'bwip-js/browser'. Install 'bwip-js' and configure ui5-tooling-modules, or inject a BwipJsRuntime into BwipJsEncoder.`, symbology, err);
      }
    }
    _buildOptions(request) {
      const bcid = this.resolveBcid(request.symbology);
      if (!bcid) {
        throw new BarcodeError("UNSUPPORTED_SYMBOLOGY", `Symbology '${request.symbology}' is not supported by BwipJsEncoder.`, request.symbology);
      }
      const rotKey = request.rotation ?? 0;
      const rotate = Object.hasOwn(ROTATION_TO_BWIP, rotKey) ? ROTATION_TO_BWIP[rotKey] : "N";
      const opts = {
        bcid,
        text: request.value,
        scale: request.scale ?? 2,
        padding: request.quietZone ?? 10,
        rotate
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
      const barcolor = normalizeHexColor(request.foregroundColor);
      if (barcolor) {
        opts.barcolor = barcolor;
        opts.textcolor = barcolor;
      }
      const backgroundcolor = normalizeHexColor(request.backgroundColor);
      if (backgroundcolor) {
        opts.backgroundcolor = backgroundcolor;
      }
      if (request.encoderOptions) {
        Object.assign(opts, request.encoderOptions, {
          bcid,
          text: request.value
        });
      }
      return opts;
    }
  }
  return BwipJsEncoder;
});
//# sourceMappingURL=BwipJsEncoder-dbg.js.map
