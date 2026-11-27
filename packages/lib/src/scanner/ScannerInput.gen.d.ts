import Event from "sap/ui/base/Event";
import { InputType } from "sap/m/library";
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
        instead of narrowing the input type.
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
        enableBrowserAutoComplete?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * When `true`, the control's value is cleared after the
        `submit` event fires so the next scan starts from an empty
        state. Defaults to `false` to preserve caller-visible state.
        Cleared via `setValue("")`, so two-way bindings are notified.
        With `debounceMs > 0`, the clear runs together with the
        trailing submit, not before it, so the field stays populated
        across coalesced rapid repeats.
         */
        clearOnSubmit?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional parser invoked on Enter. Receives the current input
        value and returns the string to set on the control before
        the `submit` event fires. Use this to strip, normalize, or
        remap scanner output without subclassing.
        
        `null` (default) is pass-through: the raw value flows into
        the submit event unchanged. A non-string return value is
        treated as a misuse: a warning is logged and the raw value
        is used. A thrown error is logged and the raw value is used.
        
        Consumers who prefer subclassing can override the protected
        `parse` method instead. The property takes precedence over
        the method when both are set.
        
        The generated setter is typed `Function | null` because
        `@ui5/ts-interface-generator` cannot refine `type: "function"`.
        Cast assignments to `ScannerInputParser` for the canonical
        `(rawValue: string) => string` signature.
         */
        parser?: (Function | null) | PropertyBindingInfo | `{${string}}`;

        /**
         * Debounce window in milliseconds. When `> 0`, consecutive Enter
        gestures inside the window collapse into a single trailing
        `submit` (the last value wins). `0` (default) disables
        debouncing: every Enter fires immediately. With `debounceMs > 0`,
        the `parser` runs once, on the last Enter's value, together
        with the trailing `submit`, so the field keeps the unparsed
        value inside the window. Useful when a scanner profile injects
        redundant Enter suffixes or a user holds the trigger and the
        consumer does not want to implement its own idempotency.
         */
        debounceMs?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
         */
        submit?: (event: ScannerInput$SubmitEvent) => void;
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
        instead of narrowing the input type.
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
        instead of narrowing the input type.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Text"
         * @param [type="Text"] New value for property "type"
         * @returns Reference to "this" in order to allow method chaining
         */
        setType(type: InputType): this;

        // property: enableBrowserAutoComplete

        /**
         * Gets current value of property "enableBrowserAutoComplete".
         *
         * When `true`, the browser's native autocomplete / history
        dropdown is allowed on the underlying input. Defaults to
        `false` because this control is intended for barcode-scanner
        workflows where the dropdown fights with the scanned value.
        Flip to `true` only when manual typing with history
        suggestions is the primary interaction.
         *
         * Default value is: false
         * @returns Value of property "enableBrowserAutoComplete"
         */
        getEnableBrowserAutoComplete(): boolean;

        /**
         * Sets a new value for property "enableBrowserAutoComplete".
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
         * @param [enableBrowserAutoComplete=false] New value for property "enableBrowserAutoComplete"
         * @returns Reference to "this" in order to allow method chaining
         */
        setEnableBrowserAutoComplete(enableBrowserAutoComplete: boolean): this;

        // property: clearOnSubmit

        /**
         * Gets current value of property "clearOnSubmit".
         *
         * When `true`, the control's value is cleared after the
        `submit` event fires so the next scan starts from an empty
        state. Defaults to `false` to preserve caller-visible state.
        Cleared via `setValue("")`, so two-way bindings are notified.
        With `debounceMs > 0`, the clear runs together with the
        trailing submit, not before it, so the field stays populated
        across coalesced rapid repeats.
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
        Cleared via `setValue("")`, so two-way bindings are notified.
        With `debounceMs > 0`, the clear runs together with the
        trailing submit, not before it, so the field stays populated
        across coalesced rapid repeats.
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
        the submit event unchanged. A non-string return value is
        treated as a misuse: a warning is logged and the raw value
        is used. A thrown error is logged and the raw value is used.
        
        Consumers who prefer subclassing can override the protected
        `parse` method instead. The property takes precedence over
        the method when both are set.
        
        The generated setter is typed `Function | null` because
        `@ui5/ts-interface-generator` cannot refine `type: "function"`.
        Cast assignments to `ScannerInputParser` for the canonical
        `(rawValue: string) => string` signature.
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
        the submit event unchanged. A non-string return value is
        treated as a misuse: a warning is logged and the raw value
        is used. A thrown error is logged and the raw value is used.
        
        Consumers who prefer subclassing can override the protected
        `parse` method instead. The property takes precedence over
        the method when both are set.
        
        The generated setter is typed `Function | null` because
        `@ui5/ts-interface-generator` cannot refine `type: "function"`.
        Cast assignments to `ScannerInputParser` for the canonical
        `(rawValue: string) => string` signature.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * @param parser New value for property "parser"
         * @returns Reference to "this" in order to allow method chaining
         */
        setParser(parser: Function | null): this;

        // property: debounceMs

        /**
         * Gets current value of property "debounceMs".
         *
         * Debounce window in milliseconds. When `> 0`, consecutive Enter
        gestures inside the window collapse into a single trailing
        `submit` (the last value wins). `0` (default) disables
        debouncing: every Enter fires immediately. With `debounceMs > 0`,
        the `parser` runs once, on the last Enter's value, together
        with the trailing `submit`, so the field keeps the unparsed
        value inside the window. Useful when a scanner profile injects
        redundant Enter suffixes or a user holds the trigger and the
        consumer does not want to implement its own idempotency.
         *
         * Default value is: 0
         * @returns Value of property "debounceMs"
         */
        getDebounceMs(): number;

        /**
         * Sets a new value for property "debounceMs".
         *
         * Debounce window in milliseconds. When `> 0`, consecutive Enter
        gestures inside the window collapse into a single trailing
        `submit` (the last value wins). `0` (default) disables
        debouncing: every Enter fires immediately. With `debounceMs > 0`,
        the `parser` runs once, on the last Enter's value, together
        with the trailing `submit`, so the field keeps the unparsed
        value inside the window. Useful when a scanner profile injects
        redundant Enter suffixes or a user holds the trigger and the
        consumer does not want to implement its own idempotency.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [debounceMs=0] New value for property "debounceMs"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDebounceMs(debounceMs: number): this;

        // event: submit

        /**
         * Attaches event handler "fn" to the "submit" event of this "ScannerInput".
         *
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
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
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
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
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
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
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.value] Post-parse scanned value set on the control.
         * @param [mParameters.rawValue] Pre-parse raw input value prior to normalization.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireSubmit(parameters?: ScannerInput$SubmitEventParameters): this;
    }

    /**
     * Interface describing the parameters of ScannerInput's 'submit' event.
     * Fired on Enter (keyboard or scanner-injected) when the
    control is enabled and editable. `value` is the post-parse
    string that was set on the control; `rawValue` is the
    pre-parse input content, useful for audit logging and
    diagnosing parser output.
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
     * Type describing the ScannerInput's 'submit' event.
     * Fired on Enter (keyboard or scanner-injected) when the
    control is enabled and editable. `value` is the post-parse
    string that was set on the control; `rawValue` is the
    pre-parse input content, useful for audit logging and
    diagnosing parser output.
     */
    export type ScannerInput$SubmitEvent = Event<ScannerInput$SubmitEventParameters>;
}
