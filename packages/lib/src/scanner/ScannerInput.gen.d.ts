import Event from "sap/ui/base/Event";
import { InputType } from "sap/m/library";
import DebounceMode from "ui5/misc/util/scanner/DebounceMode";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $InputBaseSettings } from "sap/m/InputBase";

declare module "./ScannerInput" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $ScannerInputSettings extends $InputBaseSettings {

        /**
         * HTML input type. Defaults to `Text`. Scanner-driven workflows
        almost always want `Text` because non-text modes (`Number`,
        `Email`, `Tel`, `Url`) impose DOM-level filtering that can
        reject valid barcode content before the `parser` callback
        ever runs. Use the `parser` callback for normalization
        instead of narrowing the input type, and use `inputMode` to
        control the virtual keyboard (e.g. `inputMode="none"` or
        `"numeric"`) while keeping `type="Text"`.
         */
        type?: InputType | PropertyBindingInfo | `{${string}}`;

        /**
         * When `true`, the browser's native autocomplete / history
        dropdown is allowed on the underlying input. Defaults to
        `false` because this control is intended for barcode-scanner
        workflows where the dropdown fights with the scanned value.
        Flip to `true` only when manual typing with history
        suggestions is the primary interaction.
         */
        autocomplete?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * When `true`, the control's value is cleared after the
        `submit` event fires so the next scan starts from an empty
        state. Defaults to `false` to preserve caller-visible state.
        Cleared via `setValue("")`, so two-way bindings are notified;
        this also unconditionally overwrites any `setValue(...)` call
        made inside a `submit` listener.
        
        Skipped when `submit` is suppressed by `cancelOnParseError: true`
        or by a `parserError` listener calling `event.preventDefault()`.
        
        With `debounceMs > 0` and `debounceMode="Trailing"`, the clear
        runs together with the trailing submit so the field stays
        populated across coalesced repeats — unless the input's value
        changed during the debounce window (e.g. the user started typing
        or scanning a new value), in which case clearing is skipped to
        avoid wiping the newer input. Under `Leading` and `Dedupe`, the
        clear runs immediately on commit and also clears suppressed
        repeats so subsequent HID scans never concatenate.
         */
        clearOnSubmit?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional parser invoked on Enter. Receives the current input
        value and returns the string to set on the control before
        the `submit` event fires. Use this to strip, normalize, or
        remap scanner output without subclassing.
        
        `null` (default) is pass-through: the raw value flows into
        the submit event unchanged. A non-string return value logs a
        warning and fires `parserError`; a thrown error logs an error
        and fires `parserError`. By default (`cancelOnParseError: false`)
        `submit` still fires with `rawValue` unless a `parserError`
        listener calls `event.preventDefault()`; set
        `cancelOnParseError: true` to suppress `submit` and
        `clearOnSubmit` unconditionally on failure.
        
        XML view binding caveat: when wired in XML via `parser=".onParse"`,
        UI5 resolves the controller method as a plain function value rather
        than a bound event handler, so `this` is `undefined` when invoked.
        Use a pure function (no `this` access) or an arrow-function class
        property (`public onParse = (raw: string): string => ...`) when
        controller state is needed.
        
        Consumers who prefer subclassing can override the protected
        `parse` method instead (remember to re-declare
        `static readonly renderer = ScannerInputRenderer;` on the subclass).
        The property takes precedence over the method when both are set.
        
        The generated setter is typed `Function | null` because
        `@ui5/ts-interface-generator` cannot refine `type: "function"`.
        Type-check assignments with `satisfies ScannerInputParser` for
        the canonical `(rawValue: string) => string` signature.
         */
        parser?: (Function | null) | PropertyBindingInfo | `{${string}}`;

        /**
         * HTML `inputmode` attribute written onto the inner `<input>` element.
        Defaults to `""` (attribute omitted). Set to `"none"` on Zebra /
        Honeywell handhelds and rugged tablets using HID or DataWedge
        keystroke output so focusing the scanner field does not pop up the
        virtual keyboard on every scan. Other standard values (`"numeric"`,
        `"decimal"`, `"text"`, etc.) are forwarded as-is while keeping
        `type="Text"`.
         */
        inputMode?: string | PropertyBindingInfo;

        /**
         * When `true`, a parser failure (thrown error or non-string return)
        fires `parserError` and suppresses `submit` (as well as
        `clearOnSubmit`) instead of falling back to `rawValue`. Individual
        `parserError` listeners can also suppress a single failed scan via
        `event.preventDefault()` while keeping this property `false`. Under
        `Leading` and `Dedupe` debounce modes, a cancelled parse does not
        start the suppression window so an immediate retry is not blocked.
        The inherited `change` event still fires with `rawValue`. Defaults
        to `false` so existing consumers keep pass-through fallback
        behavior.
         */
        cancelOnParseError?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Debounce window in milliseconds. `0` (default) disables debouncing
        so every Enter fires immediately. When `> 0`, the suppression
        strategy is controlled by `debounceMode`.
        
        Non-finite or negative numbers are clamped to `0` with a warning,
        values above the 32-bit timer limit (`2147483647`) are clamped to
        `2147483647` with a warning, and updating `debounceMs` resets any
        armed debounce timer or suppression window.
         */
        debounceMs?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Controls how `debounceMs > 0` suppresses rapid Enter gestures
        (ignored when `debounceMs <= 0`). Updating `debounceMode` resets
        any armed debounce timer or suppression window.
        
        - `Leading` (default): the first Enter submits (and clears)
          immediately, then all subsequent Enters are ignored for
          `debounceMs` (use for hardware double-Enter `\r\r` suppression).
        - `Trailing`: consecutive Enter gestures inside the window collapse
          into a single trailing `submit` (last value wins) and
          `clearOnSubmit` runs with the trailing submit.
        - `Dedupe`: every Enter submits (and clears) immediately unless the
          incoming `rawValue` (checked *before* `parser` runs) matches
          either the previous `rawValue` or the previous committed parsed
          value within `debounceMs` (use for accidental double-scans of
          the same barcode).
         */
        debounceMode?: DebounceMode | PropertyBindingInfo | `{${string}}`;

        /**
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled, editable, and not blocked: no control
        wrapping it in the DOM is `busy`/`blocked` over its section,
        it is not `inert`, and no modal block layer covers it (see the
        module docs' "Busy guard"). `value` is the post-parse string that was
        set on the control; `rawValue` is the pre-parse input
        content, useful for audit logging and diagnosing parser
        output.
         */
        submit?: (event: ScannerInput$SubmitEvent) => void;

        /**
         * Fired when the configured `parser` (or overridden `parse()`)
        throws an error or returns a non-string value. Named `parserError`
        rather than `parseError` to avoid colliding with `ManagedObject`'s
        built-in binding `parseError` event. Calling
        `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
        for this scan (and avoids starting `Leading` / `Dedupe`
        cooldowns). When `cancelOnParseError` is `true`, `submit` is
        suppressed regardless; otherwise `submit` still fires with
        `rawValue` afterwards.
         */
        parserError?: (event: ScannerInput$ParserErrorEvent) => void;
    }

    export default interface ScannerInput {

        // property: type

        /**
         * Gets current value of property "type".
         *
         * HTML input type. Defaults to `Text`. Scanner-driven workflows
        almost always want `Text` because non-text modes (`Number`,
        `Email`, `Tel`, `Url`) impose DOM-level filtering that can
        reject valid barcode content before the `parser` callback
        ever runs. Use the `parser` callback for normalization
        instead of narrowing the input type, and use `inputMode` to
        control the virtual keyboard (e.g. `inputMode="none"` or
        `"numeric"`) while keeping `type="Text"`.
         *
         * Default value is: "Text"
         * @returns Value of property "type"
         */
        getType(): InputType;

        /**
         * Sets a new value for property "type".
         *
         * HTML input type. Defaults to `Text`. Scanner-driven workflows
        almost always want `Text` because non-text modes (`Number`,
        `Email`, `Tel`, `Url`) impose DOM-level filtering that can
        reject valid barcode content before the `parser` callback
        ever runs. Use the `parser` callback for normalization
        instead of narrowing the input type, and use `inputMode` to
        control the virtual keyboard (e.g. `inputMode="none"` or
        `"numeric"`) while keeping `type="Text"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Text"
         * @param [type="Text"] New value for property "type"
         * @returns Reference to "this" in order to allow method chaining
         */
        setType(type: InputType): this;

        // property: autocomplete

        /**
         * Gets current value of property "autocomplete".
         *
         * When `true`, the browser's native autocomplete / history
        dropdown is allowed on the underlying input. Defaults to
        `false` because this control is intended for barcode-scanner
        workflows where the dropdown fights with the scanned value.
        Flip to `true` only when manual typing with history
        suggestions is the primary interaction.
         *
         * Default value is: false
         * @returns Value of property "autocomplete"
         */
        getAutocomplete(): boolean;

        /**
         * Sets a new value for property "autocomplete".
         *
         * When `true`, the browser's native autocomplete / history
        dropdown is allowed on the underlying input. Defaults to
        `false` because this control is intended for barcode-scanner
        workflows where the dropdown fights with the scanned value.
        Flip to `true` only when manual typing with history
        suggestions is the primary interaction.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [autocomplete=false] New value for property "autocomplete"
         * @returns Reference to "this" in order to allow method chaining
         */
        setAutocomplete(autocomplete: boolean): this;

        // property: clearOnSubmit

        /**
         * Gets current value of property "clearOnSubmit".
         *
         * When `true`, the control's value is cleared after the
        `submit` event fires so the next scan starts from an empty
        state. Defaults to `false` to preserve caller-visible state.
        Cleared via `setValue("")`, so two-way bindings are notified;
        this also unconditionally overwrites any `setValue(...)` call
        made inside a `submit` listener.
        
        Skipped when `submit` is suppressed by `cancelOnParseError: true`
        or by a `parserError` listener calling `event.preventDefault()`.
        
        With `debounceMs > 0` and `debounceMode="Trailing"`, the clear
        runs together with the trailing submit so the field stays
        populated across coalesced repeats — unless the input's value
        changed during the debounce window (e.g. the user started typing
        or scanning a new value), in which case clearing is skipped to
        avoid wiping the newer input. Under `Leading` and `Dedupe`, the
        clear runs immediately on commit and also clears suppressed
        repeats so subsequent HID scans never concatenate.
         *
         * Default value is: false
         * @returns Value of property "clearOnSubmit"
         */
        getClearOnSubmit(): boolean;

        /**
         * Sets a new value for property "clearOnSubmit".
         *
         * When `true`, the control's value is cleared after the
        `submit` event fires so the next scan starts from an empty
        state. Defaults to `false` to preserve caller-visible state.
        Cleared via `setValue("")`, so two-way bindings are notified;
        this also unconditionally overwrites any `setValue(...)` call
        made inside a `submit` listener.
        
        Skipped when `submit` is suppressed by `cancelOnParseError: true`
        or by a `parserError` listener calling `event.preventDefault()`.
        
        With `debounceMs > 0` and `debounceMode="Trailing"`, the clear
        runs together with the trailing submit so the field stays
        populated across coalesced repeats — unless the input's value
        changed during the debounce window (e.g. the user started typing
        or scanning a new value), in which case clearing is skipped to
        avoid wiping the newer input. Under `Leading` and `Dedupe`, the
        clear runs immediately on commit and also clears suppressed
        repeats so subsequent HID scans never concatenate.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [clearOnSubmit=false] New value for property "clearOnSubmit"
         * @returns Reference to "this" in order to allow method chaining
         */
        setClearOnSubmit(clearOnSubmit: boolean): this;

        // property: parser

        /**
         * Gets current value of property "parser".
         *
         * Optional parser invoked on Enter. Receives the current input
        value and returns the string to set on the control before
        the `submit` event fires. Use this to strip, normalize, or
        remap scanner output without subclassing.
        
        `null` (default) is pass-through: the raw value flows into
        the submit event unchanged. A non-string return value logs a
        warning and fires `parserError`; a thrown error logs an error
        and fires `parserError`. By default (`cancelOnParseError: false`)
        `submit` still fires with `rawValue` unless a `parserError`
        listener calls `event.preventDefault()`; set
        `cancelOnParseError: true` to suppress `submit` and
        `clearOnSubmit` unconditionally on failure.
        
        XML view binding caveat: when wired in XML via `parser=".onParse"`,
        UI5 resolves the controller method as a plain function value rather
        than a bound event handler, so `this` is `undefined` when invoked.
        Use a pure function (no `this` access) or an arrow-function class
        property (`public onParse = (raw: string): string => ...`) when
        controller state is needed.
        
        Consumers who prefer subclassing can override the protected
        `parse` method instead (remember to re-declare
        `static readonly renderer = ScannerInputRenderer;` on the subclass).
        The property takes precedence over the method when both are set.
        
        The generated setter is typed `Function | null` because
        `@ui5/ts-interface-generator` cannot refine `type: "function"`.
        Type-check assignments with `satisfies ScannerInputParser` for
        the canonical `(rawValue: string) => string` signature.
         *
         * @returns Value of property "parser"
         */
        getParser(): Function | null;

        /**
         * Sets a new value for property "parser".
         *
         * Optional parser invoked on Enter. Receives the current input
        value and returns the string to set on the control before
        the `submit` event fires. Use this to strip, normalize, or
        remap scanner output without subclassing.
        
        `null` (default) is pass-through: the raw value flows into
        the submit event unchanged. A non-string return value logs a
        warning and fires `parserError`; a thrown error logs an error
        and fires `parserError`. By default (`cancelOnParseError: false`)
        `submit` still fires with `rawValue` unless a `parserError`
        listener calls `event.preventDefault()`; set
        `cancelOnParseError: true` to suppress `submit` and
        `clearOnSubmit` unconditionally on failure.
        
        XML view binding caveat: when wired in XML via `parser=".onParse"`,
        UI5 resolves the controller method as a plain function value rather
        than a bound event handler, so `this` is `undefined` when invoked.
        Use a pure function (no `this` access) or an arrow-function class
        property (`public onParse = (raw: string): string => ...`) when
        controller state is needed.
        
        Consumers who prefer subclassing can override the protected
        `parse` method instead (remember to re-declare
        `static readonly renderer = ScannerInputRenderer;` on the subclass).
        The property takes precedence over the method when both are set.
        
        The generated setter is typed `Function | null` because
        `@ui5/ts-interface-generator` cannot refine `type: "function"`.
        Type-check assignments with `satisfies ScannerInputParser` for
        the canonical `(rawValue: string) => string` signature.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * @param parser New value for property "parser"
         * @returns Reference to "this" in order to allow method chaining
         */
        setParser(parser: Function | null): this;

        // property: inputMode

        /**
         * Gets current value of property "inputMode".
         *
         * HTML `inputmode` attribute written onto the inner `<input>` element.
        Defaults to `""` (attribute omitted). Set to `"none"` on Zebra /
        Honeywell handhelds and rugged tablets using HID or DataWedge
        keystroke output so focusing the scanner field does not pop up the
        virtual keyboard on every scan. Other standard values (`"numeric"`,
        `"decimal"`, `"text"`, etc.) are forwarded as-is while keeping
        `type="Text"`.
         *
         * Default value is: ""
         * @returns Value of property "inputMode"
         */
        getInputMode(): string;

        /**
         * Sets a new value for property "inputMode".
         *
         * HTML `inputmode` attribute written onto the inner `<input>` element.
        Defaults to `""` (attribute omitted). Set to `"none"` on Zebra /
        Honeywell handhelds and rugged tablets using HID or DataWedge
        keystroke output so focusing the scanner field does not pop up the
        virtual keyboard on every scan. Other standard values (`"numeric"`,
        `"decimal"`, `"text"`, etc.) are forwarded as-is while keeping
        `type="Text"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [inputMode=""] New value for property "inputMode"
         * @returns Reference to "this" in order to allow method chaining
         */
        setInputMode(inputMode: string): this;

        // property: cancelOnParseError

        /**
         * Gets current value of property "cancelOnParseError".
         *
         * When `true`, a parser failure (thrown error or non-string return)
        fires `parserError` and suppresses `submit` (as well as
        `clearOnSubmit`) instead of falling back to `rawValue`. Individual
        `parserError` listeners can also suppress a single failed scan via
        `event.preventDefault()` while keeping this property `false`. Under
        `Leading` and `Dedupe` debounce modes, a cancelled parse does not
        start the suppression window so an immediate retry is not blocked.
        The inherited `change` event still fires with `rawValue`. Defaults
        to `false` so existing consumers keep pass-through fallback
        behavior.
         *
         * Default value is: false
         * @returns Value of property "cancelOnParseError"
         */
        getCancelOnParseError(): boolean;

        /**
         * Sets a new value for property "cancelOnParseError".
         *
         * When `true`, a parser failure (thrown error or non-string return)
        fires `parserError` and suppresses `submit` (as well as
        `clearOnSubmit`) instead of falling back to `rawValue`. Individual
        `parserError` listeners can also suppress a single failed scan via
        `event.preventDefault()` while keeping this property `false`. Under
        `Leading` and `Dedupe` debounce modes, a cancelled parse does not
        start the suppression window so an immediate retry is not blocked.
        The inherited `change` event still fires with `rawValue`. Defaults
        to `false` so existing consumers keep pass-through fallback
        behavior.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [cancelOnParseError=false] New value for property "cancelOnParseError"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCancelOnParseError(cancelOnParseError: boolean): this;

        // property: debounceMs

        /**
         * Gets current value of property "debounceMs".
         *
         * Debounce window in milliseconds. `0` (default) disables debouncing
        so every Enter fires immediately. When `> 0`, the suppression
        strategy is controlled by `debounceMode`.
        
        Non-finite or negative numbers are clamped to `0` with a warning,
        values above the 32-bit timer limit (`2147483647`) are clamped to
        `2147483647` with a warning, and updating `debounceMs` resets any
        armed debounce timer or suppression window.
         *
         * Default value is: 0
         * @returns Value of property "debounceMs"
         */
        getDebounceMs(): number;

        /**
         * Sets a new value for property "debounceMs".
         *
         * Debounce window in milliseconds. `0` (default) disables debouncing
        so every Enter fires immediately. When `> 0`, the suppression
        strategy is controlled by `debounceMode`.
        
        Non-finite or negative numbers are clamped to `0` with a warning,
        values above the 32-bit timer limit (`2147483647`) are clamped to
        `2147483647` with a warning, and updating `debounceMs` resets any
        armed debounce timer or suppression window.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [debounceMs=0] New value for property "debounceMs"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDebounceMs(debounceMs: number): this;

        // property: debounceMode

        /**
         * Gets current value of property "debounceMode".
         *
         * Controls how `debounceMs > 0` suppresses rapid Enter gestures
        (ignored when `debounceMs <= 0`). Updating `debounceMode` resets
        any armed debounce timer or suppression window.
        
        - `Leading` (default): the first Enter submits (and clears)
          immediately, then all subsequent Enters are ignored for
          `debounceMs` (use for hardware double-Enter `\r\r` suppression).
        - `Trailing`: consecutive Enter gestures inside the window collapse
          into a single trailing `submit` (last value wins) and
          `clearOnSubmit` runs with the trailing submit.
        - `Dedupe`: every Enter submits (and clears) immediately unless the
          incoming `rawValue` (checked *before* `parser` runs) matches
          either the previous `rawValue` or the previous committed parsed
          value within `debounceMs` (use for accidental double-scans of
          the same barcode).
         *
         * Default value is: "Leading"
         * @returns Value of property "debounceMode"
         */
        getDebounceMode(): DebounceMode;

        /**
         * Sets a new value for property "debounceMode".
         *
         * Controls how `debounceMs > 0` suppresses rapid Enter gestures
        (ignored when `debounceMs <= 0`). Updating `debounceMode` resets
        any armed debounce timer or suppression window.
        
        - `Leading` (default): the first Enter submits (and clears)
          immediately, then all subsequent Enters are ignored for
          `debounceMs` (use for hardware double-Enter `\r\r` suppression).
        - `Trailing`: consecutive Enter gestures inside the window collapse
          into a single trailing `submit` (last value wins) and
          `clearOnSubmit` runs with the trailing submit.
        - `Dedupe`: every Enter submits (and clears) immediately unless the
          incoming `rawValue` (checked *before* `parser` runs) matches
          either the previous `rawValue` or the previous committed parsed
          value within `debounceMs` (use for accidental double-scans of
          the same barcode).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Leading"
         * @param [debounceMode="Leading"] New value for property "debounceMode"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDebounceMode(debounceMode: DebounceMode): this;

        // event: submit

        /**
         * Attaches event handler "fn" to the "submit" event of this "ScannerInput".
         *
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled, editable, and not blocked: no control
        wrapping it in the DOM is `busy`/`blocked` over its section,
        it is not `inert`, and no modal block layer covers it (see the
        module docs' "Busy guard"). `value` is the post-parse string that was
        set on the control; `rawValue` is the pre-parse input
        content, useful for audit logging and diagnosing parser
        output.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ScannerInput" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ScannerInput" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachSubmit(fn: (event: ScannerInput$SubmitEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "submit" event of this "ScannerInput".
         *
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled, editable, and not blocked: no control
        wrapping it in the DOM is `busy`/`blocked` over its section,
        it is not `inert`, and no modal block layer covers it (see the
        module docs' "Busy guard"). `value` is the post-parse string that was
        set on the control; `rawValue` is the pre-parse input
        content, useful for audit logging and diagnosing parser
        output.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ScannerInput" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ScannerInput" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachSubmit<CustomDataType extends object>(data: CustomDataType, fn: (event: ScannerInput$SubmitEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "submit" event of this "ScannerInput".
         *
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled, editable, and not blocked: no control
        wrapping it in the DOM is `busy`/`blocked` over its section,
        it is not `inert`, and no modal block layer covers it (see the
        module docs' "Busy guard"). `value` is the post-parse string that was
        set on the control; `rawValue` is the pre-parse input
        content, useful for audit logging and diagnosing parser
        output.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachSubmit(fn: (event: ScannerInput$SubmitEvent) => void, listener?: object): this;

        /**
         * Fires event "submit" to attached listeners.
         *
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled, editable, and not blocked: no control
        wrapping it in the DOM is `busy`/`blocked` over its section,
        it is not `inert`, and no modal block layer covers it (see the
        module docs' "Busy guard"). `value` is the post-parse string that was
        set on the control; `rawValue` is the pre-parse input
        content, useful for audit logging and diagnosing parser
        output.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.value] Post-parse scanned value set on the control.
         * @param [mParameters.rawValue] Pre-parse raw input value prior to normalization.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireSubmit(parameters?: ScannerInput$SubmitEventParameters): this;

        // event: parserError

        /**
         * Attaches event handler "fn" to the "parserError" event of this "ScannerInput".
         *
         * Fired when the configured `parser` (or overridden `parse()`)
        throws an error or returns a non-string value. Named `parserError`
        rather than `parseError` to avoid colliding with `ManagedObject`'s
        built-in binding `parseError` event. Calling
        `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
        for this scan (and avoids starting `Leading` / `Dedupe`
        cooldowns). When `cancelOnParseError` is `true`, `submit` is
        suppressed regardless; otherwise `submit` still fires with
        `rawValue` afterwards.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ScannerInput" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ScannerInput" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachParserError(fn: (event: ScannerInput$ParserErrorEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "parserError" event of this "ScannerInput".
         *
         * Fired when the configured `parser` (or overridden `parse()`)
        throws an error or returns a non-string value. Named `parserError`
        rather than `parseError` to avoid colliding with `ManagedObject`'s
        built-in binding `parseError` event. Calling
        `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
        for this scan (and avoids starting `Leading` / `Dedupe`
        cooldowns). When `cancelOnParseError` is `true`, `submit` is
        suppressed regardless; otherwise `submit` still fires with
        `rawValue` afterwards.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ScannerInput" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ScannerInput" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachParserError<CustomDataType extends object>(data: CustomDataType, fn: (event: ScannerInput$ParserErrorEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "parserError" event of this "ScannerInput".
         *
         * Fired when the configured `parser` (or overridden `parse()`)
        throws an error or returns a non-string value. Named `parserError`
        rather than `parseError` to avoid colliding with `ManagedObject`'s
        built-in binding `parseError` event. Calling
        `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
        for this scan (and avoids starting `Leading` / `Dedupe`
        cooldowns). When `cancelOnParseError` is `true`, `submit` is
        suppressed regardless; otherwise `submit` still fires with
        `rawValue` afterwards.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachParserError(fn: (event: ScannerInput$ParserErrorEvent) => void, listener?: object): this;

        /**
         * Fires event "parserError" to attached listeners.
         *
         * Fired when the configured `parser` (or overridden `parse()`)
        throws an error or returns a non-string value. Named `parserError`
        rather than `parseError` to avoid colliding with `ManagedObject`'s
        built-in binding `parseError` event. Calling
        `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
        for this scan (and avoids starting `Leading` / `Dedupe`
        cooldowns). When `cancelOnParseError` is `true`, `submit` is
        suppressed regardless; otherwise `submit` still fires with
        `rawValue` afterwards.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.rawValue] Pre-parse raw input value that failed to parse.
         * @param [mParameters.error] Error thrown by the parser, or a TypeError for non-string returns.
         *
         * @returns Whether or not to prevent the default action
         */
        fireParserError(parameters?: ScannerInput$ParserErrorEventParameters): boolean;
    }

    /**
     * Interface describing the parameters of ScannerInput's 'submit' event.
     * Fired on Enter (keyboard or scanner-injected) when the
    control is enabled, editable, and not blocked: no control
    wrapping it in the DOM is `busy`/`blocked` over its section,
    it is not `inert`, and no modal block layer covers it (see the
    module docs' "Busy guard"). `value` is the post-parse string that was
    set on the control; `rawValue` is the pre-parse input
    content, useful for audit logging and diagnosing parser
    output.
     */
    export interface ScannerInput$SubmitEventParameters {

        /**
         * Post-parse scanned value set on the control.
         */
        value?: string;

        /**
         * Pre-parse raw input value prior to normalization.
         */
        rawValue?: string;
    }

    /**
     * Interface describing the parameters of ScannerInput's 'parserError' event.
     * Fired when the configured `parser` (or overridden `parse()`)
    throws an error or returns a non-string value. Named `parserError`
    rather than `parseError` to avoid colliding with `ManagedObject`'s
    built-in binding `parseError` event. Calling
    `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
    for this scan (and avoids starting `Leading` / `Dedupe`
    cooldowns). When `cancelOnParseError` is `true`, `submit` is
    suppressed regardless; otherwise `submit` still fires with
    `rawValue` afterwards.
     */
    export interface ScannerInput$ParserErrorEventParameters {

        /**
         * Pre-parse raw input value that failed to parse.
         */
        rawValue?: string;

        /**
         * Error thrown by the parser, or a TypeError for non-string returns.
         */
        error?: any;
    }

    /**
     * Type describing the ScannerInput's 'submit' event.
     * Fired on Enter (keyboard or scanner-injected) when the
    control is enabled, editable, and not blocked: no control
    wrapping it in the DOM is `busy`/`blocked` over its section,
    it is not `inert`, and no modal block layer covers it (see the
    module docs' "Busy guard"). `value` is the post-parse string that was
    set on the control; `rawValue` is the pre-parse input
    content, useful for audit logging and diagnosing parser
    output.
     */
    export type ScannerInput$SubmitEvent = Event<ScannerInput$SubmitEventParameters>;

    /**
     * Type describing the ScannerInput's 'parserError' event.
     * Fired when the configured `parser` (or overridden `parse()`)
    throws an error or returns a non-string value. Named `parserError`
    rather than `parseError` to avoid colliding with `ManagedObject`'s
    built-in binding `parseError` event. Calling
    `event.preventDefault()` suppresses `submit` and `clearOnSubmit`
    for this scan (and avoids starting `Leading` / `Dedupe`
    cooldowns). When `cancelOnParseError` is `true`, `submit` is
    suppressed regardless; otherwise `submit` still fires with
    `rawValue` afterwards.
     */
    export type ScannerInput$ParserErrorEvent = Event<ScannerInput$ParserErrorEventParameters>;
}
