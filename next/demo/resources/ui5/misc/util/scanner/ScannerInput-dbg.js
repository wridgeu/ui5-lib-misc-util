sap.ui.define(["sap/m/InputBase", "sap/base/Log", "../library", "./ScannerInputRenderer"], function (InputBase, Log, ___library, __ScannerInputRenderer) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const DebounceMode = ___library["DebounceMode"];
  const ScannerInputRenderer = _interopRequireDefault(__ScannerInputRenderer);
  const LOG_COMPONENT = "ui5.misc.util.scanner.ScannerInput";

  /**
   * Canonical signature for the `parser` property. The
   * `@ui5/ts-interface-generator` emits `Function | null` from the
   * `type: "function"` metadata and cannot refine it further, so consumers
   * should cast on assignment, e.g. `scanner.setParser(fn as ScannerInputParser)`
   * or `scanner.setParser(fn satisfies ScannerInputParser)`.
   */
  /**
   * `sap.m.InputBase` subclass that converts the "Enter" gesture (whether from
   * a barcode scanner injecting keypresses or a manual keystroke) into a
   * `submit` event, with an optional synchronous `parser` hook for normalizing
   * the scanned value before it fires.
   *
   * Scanner configuration: ScannerInput listens on Enter only. Configure your
   * scanner template to emit Enter (CR / `\r`) as the suffix; Tab and other
   * suffixes fire UI5's keyboard navigation but do not trigger `submit`. Some
   * scanner profiles default to Tab; verify the suffix before deployment.
   *
   * Duplicate scans: two consecutive Enter presses fire two `submit` events
   * by default. Set `debounceMs` together with `debounceMode` (`Trailing`,
   * `Leading`, or `Dedupe`) when the scanner profile or trigger style produces
   * unintended repeats. For business-level idempotency (request-in-flight
   * guard, server-side idempotency key) keep the responsibility on the
   * consumer; debounce only protects against transport-level repeats.
   *
   * @namespace ui5.misc.util.scanner
   * @since 0.1.0
   */
  const ScannerInput = InputBase.extend("ui5.misc.util.scanner.ScannerInput", {
    renderer: ScannerInputRenderer,
    metadata: {
      library: "ui5.misc.util",
      properties: {
        /**
         * HTML input type. Defaults to `Text`. Scanner-driven workflows
         * almost always want `Text` because non-text modes (`Number`,
         * `Email`, `Tel`, `Url`) impose DOM-level filtering that can
         * reject valid barcode content before the `parser` callback
         * ever runs. Use the `parser` callback for normalization
         * instead of narrowing the input type.
         */
        type: {
          type: "sap.m.InputType",
          group: "Data",
          defaultValue: "Text"
        },
        /**
         * When `true`, the browser's native autocomplete / history
         * dropdown is allowed on the underlying input. Defaults to
         * `false` because this control is intended for barcode-scanner
         * workflows where the dropdown fights with the scanned value.
         * Flip to `true` only when manual typing with history
         * suggestions is the primary interaction.
         */
        enableBrowserAutoComplete: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * When `true`, the control's value is cleared after the
         * `submit` event fires so the next scan starts from an empty
         * state. Defaults to `false` to preserve caller-visible state.
         * Cleared via `setValue("")`, so two-way bindings are notified.
         *
         * With `debounceMs > 0` and `debounceMode="Trailing"`, the clear
         * runs together with the trailing submit so the field stays
         * populated across coalesced repeats. Under `Leading` and
         * `Dedupe`, the clear runs immediately on commit and also clears
         * suppressed repeats so subsequent HID scans never concatenate.
         */
        clearOnSubmit: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Optional parser invoked on Enter. Receives the current input
         * value and returns the string to set on the control before
         * the `submit` event fires. Use this to strip, normalize, or
         * remap scanner output without subclassing.
         *
         * `null` (default) is pass-through: the raw value flows into
         * the submit event unchanged. A non-string return value logs a
         * warning and fires `parserError`; a thrown error logs an error
         * and fires `parserError`. By default (`cancelOnParseError: false`)
         * `submit` still fires with `rawValue`; set `cancelOnParseError: true`
         * to suppress `submit` and `clearOnSubmit` on failure.
         *
         * Consumers who prefer subclassing can override the protected
         * `parse` method instead. The property takes precedence over
         * the method when both are set.
         *
         * The generated setter is typed `Function | null` because
         * `@ui5/ts-interface-generator` cannot refine `type: "function"`.
         * Cast assignments to `ScannerInputParser` for the canonical
         * `(rawValue: string) => string` signature.
         */
        parser: {
          type: "function",
          group: "Behavior",
          defaultValue: null
        },
        /**
         * HTML `inputmode` attribute written onto the inner `<input>` element.
         * Defaults to `""` (attribute omitted). Set to `"none"` on Zebra /
         * Honeywell handhelds and rugged tablets using HID or DataWedge
         * keystroke output so focusing the scanner field does not pop up the
         * virtual keyboard on every scan. Other standard values (`"numeric"`,
         * `"decimal"`, `"text"`, etc.) are forwarded as-is while keeping
         * `type="Text"`.
         */
        inputMode: {
          type: "string",
          group: "Behavior",
          defaultValue: ""
        },
        /**
         * When `true`, a parser failure (thrown error or non-string return)
         * fires `parserError` and suppresses `submit` (as well as
         * `clearOnSubmit`) instead of falling back to `rawValue`. Defaults
         * to `false` so existing consumers keep pass-through fallback
         * behavior.
         */
        cancelOnParseError: {
          type: "boolean",
          group: "Behavior",
          defaultValue: false
        },
        /**
         * Debounce window in milliseconds. `0` (default) disables debouncing
         * so every Enter fires immediately. When `> 0`, the suppression
         * strategy is controlled by `debounceMode`.
         */
        debounceMs: {
          type: "int",
          group: "Behavior",
          defaultValue: 0
        },
        /**
         * Controls how `debounceMs > 0` suppresses rapid Enter gestures
         * (ignored when `debounceMs <= 0`):
         *
         * - `Trailing` (default): consecutive Enter gestures inside the
         *   window collapse into a single trailing `submit` (last value wins)
         *   and `clearOnSubmit` runs with the trailing submit.
         * - `Leading`: the first Enter submits (and clears) immediately, then
         *   all subsequent Enters are ignored for `debounceMs` (use for
         *   hardware double-Enter `\r\r` suppression).
         * - `Dedupe`: every Enter submits (and clears) immediately unless the
         *   same `rawValue` was already submitted within `debounceMs` (use
         *   for accidental double-scans of the same barcode).
         */
        debounceMode: {
          type: "ui5.misc.util.scanner.DebounceMode",
          group: "Behavior",
          defaultValue: DebounceMode.Trailing
        }
      },
      events: {
        /**
         * Fired on Enter (keyboard or scanner-injected) when the
         * control is enabled and editable. `value` is the post-parse
         * string that was set on the control; `rawValue` is the
         * pre-parse input content, useful for audit logging and
         * diagnosing parser output.
         */
        submit: {
          parameters: {
            /** Post-parse scanned value set on the control. */
            value: {
              type: "string"
            },
            /** Pre-parse raw input value prior to normalization. */
            rawValue: {
              type: "string"
            }
          }
        },
        /**
         * Fired when the configured `parser` (or overridden `parse()`)
         * throws an error or returns a non-string value. When
         * `cancelOnParseError` is `true`, `submit` is suppressed; otherwise
         * `submit` still fires with `rawValue` afterwards.
         */
        parserError: {
          parameters: {
            /** Pre-parse raw input value that failed to parse. */
            rawValue: {
              type: "string"
            },
            /** Error thrown by the parser, or a TypeError for non-string returns. */
            error: {
              type: "any"
            }
          }
        }
      }
    },
    constructor: function _constructor(id, settings) {
      InputBase.prototype.constructor.call(this, id, settings);
      this._leadingBlockedUntil = 0;
      this._dedupeUntil = 0;
    },
    /**
     * Subclass hook. Default pass-through. Override in a subclass to
     * provide a domain-specific parse that does not need to live on the
     * view.
     *
     * Precedence: if the `parser` property is a function, it is called
     * and this method is not. Only when `parser` is `null` does this
     * method run.
     */
    parse: function _parse(rawValue) {
      return rawValue;
    },
    onsapenter: function _onsapenter(event) {
      // @ts-expect-error: UI5 keyboard delegate methods are not declared on the InputBase TS type.
      InputBase.prototype.onsapenter.call(this, event);
      if (!this.getEnabled() || !this.getEditable()) return;
      const rawValue = this.getValue();
      const debounceMs = this.getDebounceMs();
      if (debounceMs > 0) {
        const mode = this.getDebounceMode();
        if (mode === DebounceMode.Leading) {
          clearTimeout(this._debounceTimer);
          const now = Date.now();
          if (now < this._leadingBlockedUntil) {
            if (this.getClearOnSubmit()) this.setValue("");
            return;
          }
          if (this._commit(rawValue) && !this.isDestroyed()) {
            this._leadingBlockedUntil = now + debounceMs;
          }
          return;
        }
        if (mode === DebounceMode.Dedupe) {
          clearTimeout(this._debounceTimer);
          const now = Date.now();
          if (this._lastSubmittedValue === rawValue && now < this._dedupeUntil) {
            if (this.getClearOnSubmit()) this.setValue("");
            return;
          }
          if (this._commit(rawValue) && !this.isDestroyed()) {
            this._lastSubmittedValue = rawValue;
            this._dedupeUntil = now + debounceMs;
          }
          return;
        }
        clearTimeout(this._debounceTimer);
        this._debounceTimer = setTimeout(() => {
          this._commit(rawValue);
        }, debounceMs);
        return;
      }
      this._commit(rawValue);
    },
    exit: function _exit() {
      clearTimeout(this._debounceTimer);
      this._leadingBlockedUntil = 0;
      this._dedupeUntil = 0;
      this._lastSubmittedValue = undefined;
      // InputBase.exit destroys _oValueStateMessage and _oInvisibleMessage.
      InputBase.prototype.exit.call(this);
    },
    _commit: function _commit(rawValue) {
      if (this.isDestroyed() || !this.getEnabled() || !this.getEditable()) return false;
      const resolved = this._resolveParsed(rawValue);
      if (!resolved.ok) {
        this.fireParserError({
          rawValue,
          error: resolved.error
        });
        if (this.isDestroyed() || this.getCancelOnParseError()) {
          return false;
        }
      }
      const parsedValue = resolved.value;
      if (parsedValue !== rawValue) {
        this.setValue(parsedValue);
      }
      this.fireSubmit({
        value: parsedValue,
        rawValue
      });
      if (!this.isDestroyed() && this.getClearOnSubmit()) {
        this.setValue("");
      }
      return true;
    },
    _resolveParsed: function _resolveParsed(rawValue) {
      const parser = this.getParser();
      const fallbackAction = this.getCancelOnParseError() ? "cancelling submit." : "using raw value instead.";
      try {
        const result = typeof parser === "function" ? parser(rawValue) : this.parse(rawValue);
        if (typeof result !== "string") {
          const err = new TypeError("ScannerInput: parser returned a non-string value.");
          Log.warning(`ScannerInput: parser returned a non-string value; ${fallbackAction}`, undefined, LOG_COMPONENT);
          return {
            ok: false,
            value: rawValue,
            error: err
          };
        }
        return {
          ok: true,
          value: result
        };
      } catch (error) {
        Log.error(`ScannerInput: parser invocation threw; ${fallbackAction}`, error instanceof Error ? error.stack ?? error.message : String(error), LOG_COMPONENT);
        return {
          ok: false,
          value: rawValue,
          error
        };
      }
    }
  });
  return ScannerInput;
});
//# sourceMappingURL=ScannerInput-dbg.js.map
