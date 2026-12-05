sap.ui.define(["sap/base/security/encodeXML", "ui5/misc/util/barcode/BarcodeError"], function (encodeXML, __BarcodeError) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const BarcodeError = _interopRequireDefault(__BarcodeError);
  /**
   * ISO/IEC 16388 Code 39 bar/space module patterns (`n` = narrow, `w` = wide).
   * Each character has 9 elements (5 bars, 4 spaces) starting and ending with a bar.
   */
  const CODE39_PATTERNS = {
    "0": "nnnwwnwnn",
    "1": "wnnwnnnnw",
    "2": "nnwwnnnnw",
    "3": "wnwwnnnnn",
    "4": "nnnwwnnnw",
    "5": "wnnwwnnnn",
    "6": "nnwwwnnnn",
    "7": "nnnwnnwnw",
    "8": "wnnwnnwnn",
    "9": "nnwwnnwnn",
    A: "wnnnnwnnw",
    B: "nnwnnwnnw",
    C: "wnwnnwnnn",
    D: "nnnnwwnnw",
    E: "wnnnwwnnn",
    F: "nnwnwwnnn",
    G: "nnnnnwwnw",
    H: "wnnnnwwnn",
    I: "nnwnnwwnn",
    J: "nnnnwwwnn",
    K: "wnnnnnnww",
    L: "nnwnnnnww",
    M: "wnwnnnnwn",
    N: "nnnnwnnww",
    O: "wnnnwnnwn",
    P: "nnwnwnnwn",
    Q: "nnnnnnwww",
    R: "wnnnnnwwn",
    S: "nnwnnnwwn",
    T: "nnnnwnwwn",
    U: "wwnnnnnnw",
    V: "nwwnnnnnw",
    W: "wwwnnnnnn",
    X: "nwnnwnnnw",
    Y: "wwnnwnnnn",
    Z: "nwwnwnnnn",
    "-": "nwnnnnwnw",
    ".": "wwnnnnwnn",
    " ": "nwwnnnwnn",
    $: "nwnwnwnnn",
    "/": "nwnwnnnwn",
    "+": "nwnnnwnwn",
    "%": "nnnwnwnwn",
    "*": "nwnnwnwnn"
  };
  function encodeCode39Bars(rawValue, symbology, narrowWidth) {
    const normalized = typeof rawValue === "string" ? rawValue.trim().toUpperCase() : "";
    if (!normalized) {
      throw new BarcodeError("EMPTY_VALUE", "Barcode value must be non-empty.", symbology);
    }
    if (normalized.includes("*")) {
      throw new BarcodeError("ENCODING_FAILED", "Code 39 data payload must not contain start/stop character '*'.", symbology);
    }
    const wideWidth = narrowWidth * 3;
    const framed = `*${normalized}*`;
    const bars = [];
    let cursor = 0;
    for (let i = 0; i < framed.length; i++) {
      const ch = framed[i];
      if (!Object.hasOwn(CODE39_PATTERNS, ch)) {
        throw new BarcodeError("ENCODING_FAILED", `Unsupported Code 39 character '${ch}' in '${rawValue}'.`, symbology);
      }
      const pattern = CODE39_PATTERNS[ch];
      for (let j = 0; j < pattern.length; j++) {
        const w = pattern[j] === "w" ? wideWidth : narrowWidth;
        if (j % 2 === 0) {
          bars.push({
            x: cursor,
            width: w
          });
        }
        cursor += w;
      }
      if (i < framed.length - 1) {
        cursor += narrowWidth;
      }
    }
    return {
      bars,
      totalWidth: cursor,
      normalized
    };
  }

  /**
   * Pure-TypeScript demo `BarcodeEncoder` showcasing Open-Closed extensibility.
   *
   * Lives exclusively in `packages/demo-app` (not shipped in `packages/lib`) and
   * handles two symbologies:
   * - `Code39`: overrides the default `BwipJsEncoder` with a lightweight,
   *   zero-dependency Code 39 renderer.
   * - `DemoBinTag`: custom warehouse bin-location tag symbology not present in
   *   `bwip-js`.
   *
   * @namespace demo.util.app.util
   */
  class DemoCode39Encoder {
    static ID = "demo-code39";
    id = DemoCode39Encoder.ID;
    supports(symbology) {
      if (typeof symbology !== "string") return false;
      const key = symbology.trim();
      return key === "Code39" || key === "DemoBinTag";
    }
    async toSVG(request) {
      const rawScale = request.scale ?? 2;
      const rawPad = request.quietZone ?? 10;
      const scale = Number.isFinite(rawScale) ? Math.max(1, Math.round(rawScale)) : 2;
      const pad = Number.isFinite(rawPad) ? Math.max(0, Math.round(rawPad)) : 10;
      const fg = encodeXML(request.foregroundColor || "#000000");
      const bg = encodeXML(request.backgroundColor || "#ffffff");
      const isBinTag = request.symbology.trim() === "DemoBinTag";
      const {
        bars,
        totalWidth,
        normalized
      } = encodeCode39Bars(request.value, request.symbology, scale);
      const headerHeight = isBinTag ? 18 : 0;
      const barHeight = 52;
      const textHeight = request.showText === false ? 0 : 16;
      const width = totalWidth + pad * 2;
      const height = headerHeight + barHeight + textHeight + pad * 2;
      const barTop = pad + headerHeight;
      const rects = bars.map(b => `<rect x="${pad + b.x}" y="${barTop}" width="${b.width}" height="${barHeight}" fill="${fg}"/>`).join("");
      const header = isBinTag ? `<rect x="${pad}" y="${pad}" width="${totalWidth}" height="14" rx="2" fill="${fg}"/><text x="${width / 2}" y="${pad + 10.5}" text-anchor="middle" font-family="monospace" font-size="9" font-weight="bold" fill="${bg}">BIN TAG</text>` : "";
      const label = request.showText === false ? "" : `<text x="${width / 2}" y="${barTop + barHeight + 13}" text-anchor="middle" font-family="monospace" font-size="11" fill="${fg}">${encodeXML(normalized)}</text>`;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${bg}"/>${header}${rects}${label}</svg>`;
    }
    async toCanvas(request, canvas) {
      const rawScale = request.scale ?? 2;
      const rawPad = request.quietZone ?? 10;
      const scale = Number.isFinite(rawScale) ? Math.max(1, Math.round(rawScale)) : 2;
      const pad = Number.isFinite(rawPad) ? Math.max(0, Math.round(rawPad)) : 10;
      const fg = request.foregroundColor || "#000000";
      const bg = request.backgroundColor || "#ffffff";
      const isBinTag = request.symbology.trim() === "DemoBinTag";
      const {
        bars,
        totalWidth,
        normalized
      } = encodeCode39Bars(request.value, request.symbology, scale);
      const headerHeight = isBinTag ? 18 : 0;
      const barHeight = 52;
      const textHeight = request.showText === false ? 0 : 16;
      const target = canvas ?? document.createElement("canvas");
      target.width = totalWidth + pad * 2;
      target.height = headerHeight + barHeight + textHeight + pad * 2;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, target.width, target.height);
        if (isBinTag) {
          ctx.fillStyle = fg;
          ctx.fillRect(pad, pad, totalWidth, 14);
          ctx.fillStyle = bg;
          ctx.font = "bold 9px monospace";
          ctx.textAlign = "center";
          ctx.fillText("BIN TAG", target.width / 2, pad + 10.5);
        }
        ctx.fillStyle = fg;
        const barTop = pad + headerHeight;
        for (const b of bars) {
          ctx.fillRect(pad + b.x, barTop, b.width, barHeight);
        }
        if (request.showText !== false) {
          ctx.font = "11px monospace";
          ctx.textAlign = "center";
          ctx.fillText(normalized, target.width / 2, barTop + barHeight + 13);
        }
      }
      return target;
    }
  }
  return DemoCode39Encoder;
});
//# sourceMappingURL=DemoCode39Encoder-dbg.js.map
