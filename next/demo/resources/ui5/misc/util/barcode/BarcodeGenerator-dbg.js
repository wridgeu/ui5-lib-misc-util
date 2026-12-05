sap.ui.define(["sap/base/Log", "./BarcodeError", "./BwipJsEncoder"], function (Log, __BarcodeError, __BwipJsEncoder) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BarcodeError = _interopRequireDefault(__BarcodeError);
  const BwipJsEncoder = _interopRequireDefault(__BwipJsEncoder);
  const LOG_COMPONENT = "ui5.misc.util.barcode.BarcodeGenerator";

  /**
   * Construction options for `BarcodeGenerator`.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */

  /**
   * Registration options for `BarcodeGenerator.registerEncoder()`.
   *
   * @namespace ui5.misc.util.barcode
   * @since 0.2.0
   */

  function svgToBase64DataURL(svg) {
    const bytes = new TextEncoder().encode(svg);
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return `data:image/svg+xml;base64,${globalThis.btoa(binary)}`;
  }
  function canvasToBlob(canvas, mimeType, symbology, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new BarcodeError("ENCODING_FAILED", `Canvas failed to export '${mimeType}' blob.`, symbology));
        }
      }, mimeType, quality);
    });
  }
  function deduplicateEncoders(encoders) {
    const seen = new Set();
    const result = [];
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
   * @since 0.2.0
   */
  class BarcodeGenerator {
    _encoders;
    _destroyed = false;
    constructor(options) {
      this._encoders = options?.encoders ? deduplicateEncoders(options.encoders) : [new BwipJsEncoder()];
    }

    /**
     * Registers a `BarcodeEncoder`. Replaces any existing encoder with the same
     * `id`. By default (`prepend: true`), the new encoder takes priority over
     * earlier encoders so custom symbology renderers override the default.
     */
    registerEncoder(encoder, options) {
      this._assertNotDestroyed("");
      this._encoders = this._encoders.filter(existing => existing.id !== encoder.id);
      if (options?.prepend ?? true) {
        this._encoders.unshift(encoder);
      } else {
        this._encoders.push(encoder);
      }
    }

    /**
     * Removes the encoder with the given `id`. Returns `true` if one was removed.
     */
    unregisterEncoder(id) {
      this._assertNotDestroyed("");
      const before = this._encoders.length;
      this._encoders = this._encoders.filter(existing => existing.id !== id);
      return this._encoders.length < before;
    }

    /** Returns a shallow snapshot of the registered encoders in priority order. */
    getEncoders() {
      return [...this._encoders];
    }

    /** Returns `true` if any registered encoder supports `symbology`. */
    supports(symbology) {
      return this.resolveEncoder(symbology) !== undefined;
    }

    /**
     * Returns the first registered `BarcodeEncoder` that handles `symbology`,
     * or `undefined` if none matches (or the generator is destroyed).
     */
    resolveEncoder(symbology) {
      if (this._destroyed) return undefined;
      return this._encoders.find(candidate => candidate.supports(symbology));
    }

    /** Generates crisp vector SVG markup for `request`. */
    async toSVG(request) {
      const encoder = this._resolveEncoder(request);
      const svg = await encoder.toSVG(request);
      this._assertNotDestroyed(request.symbology);
      return svg;
    }

    /** Renders `request` onto `canvas` (or a newly created canvas when omitted). */
    async toCanvas(request, canvas) {
      const encoder = this._resolveEncoder(request);
      const rendered = await encoder.toCanvas(request, canvas);
      this._assertNotDestroyed(request.symbology);
      return rendered;
    }

    /**
     * Generates a Base64 data URL (`data:image/png;base64,...` by default, or
     * `data:image/webp;base64,...` / `data:image/svg+xml;base64,...`).
     */
    async toDataURL(request, options) {
      const mimeType = options?.mimeType ?? "image/png";
      if (mimeType === "image/svg+xml") {
        const svg = await this.toSVG(request);
        return svgToBase64DataURL(svg);
      }
      const canvas = await this.toCanvas(request);
      return canvas.toDataURL(mimeType, options?.quality);
    }

    /**
     * Generates a `Blob` (`image/png` by default, or `image/webp` /
     * `image/svg+xml`) suitable for file downloads or clipboard writes.
     */
    async toBlob(request, options) {
      const mimeType = options?.mimeType ?? "image/png";
      if (mimeType === "image/svg+xml") {
        const svg = await this.toSVG(request);
        return new Blob([svg], {
          type: "image/svg+xml;charset=utf-8"
        });
      }
      const canvas = await this.toCanvas(request);
      return canvasToBlob(canvas, mimeType, request.symbology, options?.quality);
    }

    /** Returns `true` after `destroy()` has been called. */
    isDestroyed() {
      return this._destroyed;
    }

    /** Releases registered encoder references and marks this instance destroyed. */
    destroy() {
      if (this._destroyed) return;
      this._destroyed = true;
      this._encoders = [];
    }
    _assertNotDestroyed(symbology) {
      if (this._destroyed) {
        throw new BarcodeError("GENERATOR_DESTROYED", "BarcodeGenerator has been destroyed.", symbology);
      }
    }
    _resolveEncoder(request) {
      this._assertNotDestroyed(request.symbology);
      if (typeof request.value !== "string" || !request.value.trim()) {
        Log.debug("Skipped barcode generation for empty value.", undefined, LOG_COMPONENT);
        throw new BarcodeError("EMPTY_VALUE", "Barcode value must be a non-empty string.", request.symbology);
      }
      if (request.scale !== undefined && (!Number.isFinite(request.scale) || request.scale <= 0)) {
        throw new BarcodeError("ENCODING_FAILED", `Barcode scale must be a positive finite number (received ${String(request.scale)}).`, request.symbology);
      }
      if (request.quietZone !== undefined && (!Number.isFinite(request.quietZone) || request.quietZone < 0)) {
        throw new BarcodeError("ENCODING_FAILED", `Barcode quietZone must be a non-negative finite number (received ${String(request.quietZone)}).`, request.symbology);
      }
      const encoder = this.resolveEncoder(request.symbology);
      if (!encoder) {
        const err = new BarcodeError("UNSUPPORTED_SYMBOLOGY", `No registered BarcodeEncoder supports symbology '${request.symbology}'.`, request.symbology);
        Log.error(err.message, undefined, LOG_COMPONENT);
        throw err;
      }
      return encoder;
    }
  }
  return BarcodeGenerator;
});
//# sourceMappingURL=BarcodeGenerator-dbg.js.map
