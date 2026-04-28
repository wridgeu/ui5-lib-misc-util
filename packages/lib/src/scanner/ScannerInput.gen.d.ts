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
         */
        parser?: (Function | null) | PropertyBindingInfo | `{${string}}`;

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
         * HTML input type. Defaults to `Text`. Scanner-driven workflows
        almost always want `Text` because non-text modes (`Number`,
        `Email`, `Tel`, `Url`) impose DOM-level filtering that can
        reject valid barcode content before the `parser` callback
        ever runs. Use the `parser` callback for normalization
        instead of narrowing the input type.
         */
        getType(): InputType;

        /**
         * HTML input type. Defaults to `Text`. Scanner-driven workflows
        almost always want `Text` because non-text modes (`Number`,
        `Email`, `Tel`, `Url`) impose DOM-level filtering that can
        reject valid barcode content before the `parser` callback
        ever runs. Use the `parser` callback for normalization
        instead of narrowing the input type.
         */
        setType(type: InputType): this;

        // property: enableBrowserAutoComplete

        /**
         * When `true`, the browser's native autocomplete / history
        dropdown is allowed on the underlying input. Defaults to
        `false` because this control is intended for barcode-scanner
        workflows where the dropdown fights with the scanned value.
        Flip to `true` only when manual typing with history
        suggestions is the primary interaction.
         */
        getEnableBrowserAutoComplete(): boolean;

        /**
         * When `true`, the browser's native autocomplete / history
        dropdown is allowed on the underlying input. Defaults to
        `false` because this control is intended for barcode-scanner
        workflows where the dropdown fights with the scanned value.
        Flip to `true` only when manual typing with history
        suggestions is the primary interaction.
         */
        setEnableBrowserAutoComplete(enableBrowserAutoComplete: boolean): this;

        // property: clearOnSubmit

        /**
         * When `true`, the control's value is cleared after the
        `submit` event fires so the next scan starts from an empty
        state. Defaults to `false` to preserve caller-visible state.
        Cleared via `setValue("")`, so two-way bindings are notified.
         */
        getClearOnSubmit(): boolean;

        /**
         * When `true`, the control's value is cleared after the
        `submit` event fires so the next scan starts from an empty
        state. Defaults to `false` to preserve caller-visible state.
        Cleared via `setValue("")`, so two-way bindings are notified.
         */
        setClearOnSubmit(clearOnSubmit: boolean): this;

        // property: parser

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
         */
        getParser(): Function | null;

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
         */
        setParser(parser: Function | null): this;

        // event: submit

        /**
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
         */
        attachSubmit(fn: (event: ScannerInput$SubmitEvent) => void, listener?: object): this;

        /**
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
         */
        attachSubmit<CustomDataType extends object>(data: CustomDataType, fn: (event: ScannerInput$SubmitEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
         */
        detachSubmit(fn: (event: ScannerInput$SubmitEvent) => void, listener?: object): this;

        /**
         * Fired on Enter (keyboard or scanner-injected) when the
        control is enabled and editable. `value` is the post-parse
        string that was set on the control; `rawValue` is the
        pre-parse input content, useful for audit logging and
        diagnosing parser output.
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
        value?: string;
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
