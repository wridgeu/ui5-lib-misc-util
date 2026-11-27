sap.ui.define(["sap/m/InputBase", "sap/base/Log", "./ScannerInputRenderer"], function (InputBase, Log, __ScannerInputRenderer) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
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
   * by default. Set `debounceMs` to collapse rapid repeats into a single
   * trailing `submit` when the scanner profile or trigger style produces
   * unintended doubles. For business-level idempotency (request-in-flight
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
         * With `debounceMs > 0`, the clear runs together with the
         * trailing submit, not before it, so the field stays populated
         * across coalesced rapid repeats.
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
         * the submit event unchanged. A non-string return value is
         * treated as a misuse: a warning is logged and the raw value
         * is used. A thrown error is logged and the raw value is used.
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
         * Debounce window in milliseconds. When `> 0`, consecutive Enter
         * gestures inside the window collapse into a single trailing
         * `submit` (the last value wins). `0` (default) disables
         * debouncing: every Enter fires immediately. With `debounceMs > 0`,
         * the `parser` runs once, on the last Enter's value, together
         * with the trailing `submit`, so the field keeps the unparsed
         * value inside the window. Useful when a scanner profile injects
         * redundant Enter suffixes or a user holds the trigger and the
         * consumer does not want to implement its own idempotency.
         */
        debounceMs: {
          type: "int",
          group: "Behavior",
          defaultValue: 0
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
        }
      }
    },
    constructor: function _constructor(id, settings) {
      InputBase.prototype.constructor.call(this, id, settings);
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
        clearTimeout(this._debounceTimer);
        this._debounceTimer = setTimeout(() => this._commit(rawValue), debounceMs);
        return;
      }
      this._commit(rawValue);
    },
    exit: function _exit() {
      clearTimeout(this._debounceTimer);
      // InputBase.exit destroys _oValueStateMessage and _oInvisibleMessage.
      InputBase.prototype.exit.call(this);
    },
    _commit: function _commit(rawValue) {
      if (this.isDestroyed() || !this.getEnabled() || !this.getEditable()) return;
      const parsedValue = this._resolveParsed(rawValue);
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
    },
    _resolveParsed: function _resolveParsed(rawValue) {
      const parser = this.getParser();
      try {
        const result = typeof parser === "function" ? parser(rawValue) : this.parse(rawValue);
        if (typeof result !== "string") {
          Log.warning("ScannerInput: parser returned a non-string value; using raw value instead.", undefined, LOG_COMPONENT);
          return rawValue;
        }
        return result;
      } catch (error) {
        Log.error("ScannerInput: parser invocation threw; using raw value instead.", error instanceof Error ? error.stack ?? error.message : String(error), LOG_COMPONENT);
        return rawValue;
      }
    }
  });
  return ScannerInput;
});
//# sourceMappingURL=ScannerInput-dbg.js.map
