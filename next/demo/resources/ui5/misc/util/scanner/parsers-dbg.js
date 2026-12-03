sap.ui.define([], function () {
  "use strict";

  /**
   * Small parser utilities for `ScannerInput`. Consumers compose these into the
   * `parser` property (or a `parse()` subclass override) to normalize scanner
   * output without re-implementing the primitives.
   *
   * The library deliberately ships no domain-specific parsers (material
   * numbers, handling units, check-digit validation, etc.). Customer policy
   * stays in consumer code; this module ships the small reusable building
   * blocks.
   *
   * @namespace ui5.misc.util.scanner.parsers
   * @since 0.1.0
   */

  /**
   * SAP ALPHA input conversion (`CONVERSION_EXIT_ALPHA_INPUT`): left-pads `raw`
   * with `0` characters to `width` **only** when `raw` consists exclusively of
   * ASCII digits (`/^\d+$/`). Alphanumeric values (such as `"MAT-01"` or
   * `"abc"`), empty strings, values already at or above `width`, and invalid
   * widths (non-integer or `<= 0`) are returned unchanged.
   *
   * For unconditional leading-zero padding (including alphanumeric or empty
   * strings), use the built-in `raw.padStart(width, "0")` directly.
   *
   * @example
   *   alphaInput("123", 18)     // "000000000000000123"
   *   alphaInput("MAT-01", 18)  // "MAT-01"
   *   alphaInput("abc", 5)      // "abc"
   *   alphaInput("", 5)         // ""
   *   alphaInput("123456", 4)   // "123456"
   *
   * @since 0.1.0
   */
  function alphaInput(raw, width) {
    if (!Number.isInteger(width) || width <= 0 || !/^\d+$/.test(raw)) {
      return raw;
    }
    return raw.padStart(width, "0");
  }

  /**
   * Strips every leading `0` character from `raw`. An all-zero input collapses
   * to a single `"0"` rather than the empty string so numeric roundtrips stay
   * well-defined. An empty input stays empty.
   *
   * @example
   *   stripLeadingZeros("")          // ""
   *   stripLeadingZeros("0")         // "0"
   *   stripLeadingZeros("0000")      // "0"
   *   stripLeadingZeros("00012")     // "12"
   *   stripLeadingZeros("001020")    // "1020"
   *   stripLeadingZeros("00abc")     // "abc"
   *
   * @since 0.1.0
   */
  function stripLeadingZeros(raw) {
    if (raw === "") return "";
    const stripped = raw.replace(/^0+/, "");
    return stripped === "" ? "0" : stripped;
  }

  /**
   * Pipes parsers left-to-right into a single parser. The first parser in
   * the list receives the raw value; each subsequent parser receives the
   * previous parser's output. An empty `pipe()` returns an identity
   * function.
   *
   * @example
   *   const digits = (v: string) => v.replace(/\D/g, "");
   *   const parser = pipe(digits, stripLeadingZeros);
   *   parser("abc 0042xyz"); // "42"
   *
   * @since 0.1.0
   */
  function pipe(...parsers) {
    return raw => parsers.reduce((v, p) => p(v), raw);
  }
  var __exports = {
    __esModule: true
  };
  __exports.alphaInput = alphaInput;
  __exports.stripLeadingZeros = stripLeadingZeros;
  __exports.pipe = pipe;
  return __exports;
});
//# sourceMappingURL=parsers-dbg.js.map
