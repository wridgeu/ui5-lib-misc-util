import Event from "sap/ui/base/Event";
import BarcodeSymbology from "ui5/misc/util/barcode/BarcodeSymbology";
import { CSSSize } from "sap/ui/core/library";
import BarcodeRotation from "ui5/misc/util/barcode/BarcodeRotation";
import BarcodeEmptyBehavior from "ui5/misc/util/barcode/BarcodeEmptyBehavior";
import { CSSColor } from "sap/ui/core/library";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./Barcode" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $BarcodeSettings extends $ControlSettings {

        /**
         * Text payload to encode. Empty or whitespace-only values place the
        control in the `Empty` state (without firing `error`).
         */
        value?: string | PropertyBindingInfo;

        /**
         * Canonical symbology preset (e.g. `"Code128"`, `"GS1_128"`, `"QR"`,
        `"DataMatrix"`) or custom symbology registered on the generator.
         */
        symbology?: BarcodeSymbology | PropertyBindingInfo | `{${string}}`;

        /**
         * Outer width of the barcode container.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Outer height of the barcode container.
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Render human-readable text below the barcode (1D and 2D symbologies).
         */
        showText?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Module scaling factor forwarded to the active encoder.
         */
        scale?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Quiet-zone padding around the barcode symbol.
         */
        quietZone?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Clockwise rotation angle in degrees (`0`, `90`, `180`, `270`).
         */
        rotation?: BarcodeRotation | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional error correction level for 2D symbologies (`"L"`, `"M"`, `"Q"`, `"H"`).
         */
        errorCorrectionLevel?: string | PropertyBindingInfo;

        /**
         * Visual behavior when `value` is empty: `"Placeholder"` shows a
        subtle placeholder frame; `"Collapse"` hides the control.
         */
        emptyBehavior?: BarcodeEmptyBehavior | PropertyBindingInfo | `{${string}}`;

        /**
         * Guarantees high-contrast dark bars on a light quiet-zone surface
        across dark and High Contrast themes for physical scannability.
         */
        preserveLightSurface?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional explicit bar foreground color override (hex, e.g. `"#000000"`).
         */
        foregroundColor?: CSSColor | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional explicit quiet-zone background color override (hex, e.g. `"#ffffff"`).
         */
        backgroundColor?: CSSColor | PropertyBindingInfo | `{${string}}`;

        /**
         * Accessible label (`aria-label`). Falls back to a localized `"<symbology>: <value>"`.
         */
        alt?: string | PropertyBindingInfo;

        /**
         * When `true`, clicking anywhere on the barcode (or pressing Enter/Space)
        opens an enlarged high-contrast scan dialog, and a native
        `sap-icon://zoom-in` badge is shown in the top-right corner.
         */
        enlargeable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Controls or IDs that label this barcode (`aria-labelledby`).
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired after a barcode SVG is successfully generated and mounted.
         */
        rendered?: (event: Barcode$RenderedEvent) => void;

        /**
         * Fired when encoding a non-empty `value` fails or the encoder cannot load.
         */
        error?: (event: Barcode$ErrorEvent) => void;

        /**
         * Optional activation event (click, Enter, or Space) when a listener is attached.
         */
        press?: (event: Barcode$PressEvent) => void;
    }

    export default interface Barcode {

        // property: value

        /**
         * Gets current value of property "value".
         *
         * Text payload to encode. Empty or whitespace-only values place the
        control in the `Empty` state (without firing `error`).
         *
         * Default value is: ""
         * @returns Value of property "value"
         */
        getValue(): string;

        /**
         * Sets a new value for property "value".
         *
         * Text payload to encode. Empty or whitespace-only values place the
        control in the `Empty` state (without firing `error`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [value=""] New value for property "value"
         * @returns Reference to "this" in order to allow method chaining
         */
        setValue(value: string): this;

        // property: symbology

        /**
         * Gets current value of property "symbology".
         *
         * Canonical symbology preset (e.g. `"Code128"`, `"GS1_128"`, `"QR"`,
        `"DataMatrix"`) or custom symbology registered on the generator.
         *
         * Default value is: "Code128"
         * @returns Value of property "symbology"
         */
        getSymbology(): BarcodeSymbology;

        /**
         * Sets a new value for property "symbology".
         *
         * Canonical symbology preset (e.g. `"Code128"`, `"GS1_128"`, `"QR"`,
        `"DataMatrix"`) or custom symbology registered on the generator.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Code128"
         * @param [symbology="Code128"] New value for property "symbology"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSymbology(symbology: BarcodeSymbology): this;

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Outer width of the barcode container.
         *
         * Default value is: "auto"
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * Outer width of the barcode container.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "auto"
         * @param [width="auto"] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Gets current value of property "height".
         *
         * Outer height of the barcode container.
         *
         * Default value is: "auto"
         * @returns Value of property "height"
         */
        getHeight(): CSSSize;

        /**
         * Sets a new value for property "height".
         *
         * Outer height of the barcode container.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "auto"
         * @param [height="auto"] New value for property "height"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeight(height: CSSSize): this;

        // property: showText

        /**
         * Gets current value of property "showText".
         *
         * Render human-readable text below the barcode (1D and 2D symbologies).
         *
         * Default value is: true
         * @returns Value of property "showText"
         */
        getShowText(): boolean;

        /**
         * Sets a new value for property "showText".
         *
         * Render human-readable text below the barcode (1D and 2D symbologies).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [showText=true] New value for property "showText"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowText(showText: boolean): this;

        // property: scale

        /**
         * Gets current value of property "scale".
         *
         * Module scaling factor forwarded to the active encoder.
         *
         * Default value is: 2
         * @returns Value of property "scale"
         */
        getScale(): number;

        /**
         * Sets a new value for property "scale".
         *
         * Module scaling factor forwarded to the active encoder.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 2
         * @param [scale=2] New value for property "scale"
         * @returns Reference to "this" in order to allow method chaining
         */
        setScale(scale: number): this;

        // property: quietZone

        /**
         * Gets current value of property "quietZone".
         *
         * Quiet-zone padding around the barcode symbol.
         *
         * Default value is: 10
         * @returns Value of property "quietZone"
         */
        getQuietZone(): number;

        /**
         * Sets a new value for property "quietZone".
         *
         * Quiet-zone padding around the barcode symbol.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 10
         * @param [quietZone=10] New value for property "quietZone"
         * @returns Reference to "this" in order to allow method chaining
         */
        setQuietZone(quietZone: number): this;

        // property: rotation

        /**
         * Gets current value of property "rotation".
         *
         * Clockwise rotation angle in degrees (`0`, `90`, `180`, `270`).
         *
         * Default value is: 0
         * @returns Value of property "rotation"
         */
        getRotation(): BarcodeRotation;

        /**
         * Sets a new value for property "rotation".
         *
         * Clockwise rotation angle in degrees (`0`, `90`, `180`, `270`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [rotation=0] New value for property "rotation"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRotation(rotation: BarcodeRotation): this;

        // property: errorCorrectionLevel

        /**
         * Gets current value of property "errorCorrectionLevel".
         *
         * Optional error correction level for 2D symbologies (`"L"`, `"M"`, `"Q"`, `"H"`).
         *
         * Default value is: ""
         * @returns Value of property "errorCorrectionLevel"
         */
        getErrorCorrectionLevel(): string;

        /**
         * Sets a new value for property "errorCorrectionLevel".
         *
         * Optional error correction level for 2D symbologies (`"L"`, `"M"`, `"Q"`, `"H"`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [errorCorrectionLevel=""] New value for property "errorCorrectionLevel"
         * @returns Reference to "this" in order to allow method chaining
         */
        setErrorCorrectionLevel(errorCorrectionLevel: string): this;

        // property: emptyBehavior

        /**
         * Gets current value of property "emptyBehavior".
         *
         * Visual behavior when `value` is empty: `"Placeholder"` shows a
        subtle placeholder frame; `"Collapse"` hides the control.
         *
         * Default value is: "Placeholder"
         * @returns Value of property "emptyBehavior"
         */
        getEmptyBehavior(): BarcodeEmptyBehavior;

        /**
         * Sets a new value for property "emptyBehavior".
         *
         * Visual behavior when `value` is empty: `"Placeholder"` shows a
        subtle placeholder frame; `"Collapse"` hides the control.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Placeholder"
         * @param [emptyBehavior="Placeholder"] New value for property "emptyBehavior"
         * @returns Reference to "this" in order to allow method chaining
         */
        setEmptyBehavior(emptyBehavior: BarcodeEmptyBehavior): this;

        // property: preserveLightSurface

        /**
         * Gets current value of property "preserveLightSurface".
         *
         * Guarantees high-contrast dark bars on a light quiet-zone surface
        across dark and High Contrast themes for physical scannability.
         *
         * Default value is: true
         * @returns Value of property "preserveLightSurface"
         */
        getPreserveLightSurface(): boolean;

        /**
         * Sets a new value for property "preserveLightSurface".
         *
         * Guarantees high-contrast dark bars on a light quiet-zone surface
        across dark and High Contrast themes for physical scannability.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [preserveLightSurface=true] New value for property "preserveLightSurface"
         * @returns Reference to "this" in order to allow method chaining
         */
        setPreserveLightSurface(preserveLightSurface: boolean): this;

        // property: foregroundColor

        /**
         * Gets current value of property "foregroundColor".
         *
         * Optional explicit bar foreground color override (hex, e.g. `"#000000"`).
         *
         * Default value is: ""
         * @returns Value of property "foregroundColor"
         */
        getForegroundColor(): CSSColor;

        /**
         * Sets a new value for property "foregroundColor".
         *
         * Optional explicit bar foreground color override (hex, e.g. `"#000000"`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [foregroundColor=""] New value for property "foregroundColor"
         * @returns Reference to "this" in order to allow method chaining
         */
        setForegroundColor(foregroundColor: CSSColor): this;

        // property: backgroundColor

        /**
         * Gets current value of property "backgroundColor".
         *
         * Optional explicit quiet-zone background color override (hex, e.g. `"#ffffff"`).
         *
         * Default value is: ""
         * @returns Value of property "backgroundColor"
         */
        getBackgroundColor(): CSSColor;

        /**
         * Sets a new value for property "backgroundColor".
         *
         * Optional explicit quiet-zone background color override (hex, e.g. `"#ffffff"`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [backgroundColor=""] New value for property "backgroundColor"
         * @returns Reference to "this" in order to allow method chaining
         */
        setBackgroundColor(backgroundColor: CSSColor): this;

        // property: alt

        /**
         * Gets current value of property "alt".
         *
         * Accessible label (`aria-label`). Falls back to a localized `"<symbology>: <value>"`.
         *
         * Default value is: ""
         * @returns Value of property "alt"
         */
        getAlt(): string;

        /**
         * Sets a new value for property "alt".
         *
         * Accessible label (`aria-label`). Falls back to a localized `"<symbology>: <value>"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [alt=""] New value for property "alt"
         * @returns Reference to "this" in order to allow method chaining
         */
        setAlt(alt: string): this;

        // property: enlargeable

        /**
         * Gets current value of property "enlargeable".
         *
         * When `true`, clicking anywhere on the barcode (or pressing Enter/Space)
        opens an enlarged high-contrast scan dialog, and a native
        `sap-icon://zoom-in` badge is shown in the top-right corner.
         *
         * Default value is: false
         * @returns Value of property "enlargeable"
         */
        getEnlargeable(): boolean;

        /**
         * Sets a new value for property "enlargeable".
         *
         * When `true`, clicking anywhere on the barcode (or pressing Enter/Space)
        opens an enlarged high-contrast scan dialog, and a native
        `sap-icon://zoom-in` badge is shown in the top-right corner.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [enlargeable=false] New value for property "enlargeable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setEnlargeable(enlargeable: boolean): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         *
         * Controls or IDs that label this barcode (`aria-labelledby`).
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * Controls or IDs that label this barcode (`aria-labelledby`).
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * Controls or IDs that label this barcode (`aria-labelledby`).
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * Controls or IDs that label this barcode (`aria-labelledby`).
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // event: rendered

        /**
         * Attaches event handler "fn" to the "rendered" event of this "Barcode".
         *
         * Fired after a barcode SVG is successfully generated and mounted.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Barcode" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Barcode" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRendered(fn: (event: Barcode$RenderedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "rendered" event of this "Barcode".
         *
         * Fired after a barcode SVG is successfully generated and mounted.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Barcode" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Barcode" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRendered<CustomDataType extends object>(data: CustomDataType, fn: (event: Barcode$RenderedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "rendered" event of this "Barcode".
         *
         * Fired after a barcode SVG is successfully generated and mounted.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachRendered(fn: (event: Barcode$RenderedEvent) => void, listener?: object): this;

        /**
         * Fires event "rendered" to attached listeners.
         *
         * Fired after a barcode SVG is successfully generated and mounted.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.symbology]
         * @param [mParameters.value]
         * @param [mParameters.encoderId]
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireRendered(parameters?: Barcode$RenderedEventParameters): this;

        // event: error

        /**
         * Attaches event handler "fn" to the "error" event of this "Barcode".
         *
         * Fired when encoding a non-empty `value` fails or the encoder cannot load.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Barcode" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Barcode" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachError(fn: (event: Barcode$ErrorEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "error" event of this "Barcode".
         *
         * Fired when encoding a non-empty `value` fails or the encoder cannot load.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Barcode" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Barcode" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachError<CustomDataType extends object>(data: CustomDataType, fn: (event: Barcode$ErrorEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "error" event of this "Barcode".
         *
         * Fired when encoding a non-empty `value` fails or the encoder cannot load.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachError(fn: (event: Barcode$ErrorEvent) => void, listener?: object): this;

        /**
         * Fires event "error" to attached listeners.
         *
         * Fired when encoding a non-empty `value` fails or the encoder cannot load.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.code]
         * @param [mParameters.message]
         * @param [mParameters.symbology]
         * @param [mParameters.value]
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireError(parameters?: Barcode$ErrorEventParameters): this;

        // event: press

        /**
         * Attaches event handler "fn" to the "press" event of this "Barcode".
         *
         * Optional activation event (click, Enter, or Space) when a listener is attached.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Barcode" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Barcode" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress(fn: (event: Barcode$PressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "press" event of this "Barcode".
         *
         * Optional activation event (click, Enter, or Space) when a listener is attached.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Barcode" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Barcode" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: Barcode$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "press" event of this "Barcode".
         *
         * Optional activation event (click, Enter, or Space) when a listener is attached.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachPress(fn: (event: Barcode$PressEvent) => void, listener?: object): this;

        /**
         * Fires event "press" to attached listeners.
         *
         * Optional activation event (click, Enter, or Space) when a listener is attached.
         *
         * @param parameters Parameters to pass along with the event
         * @returns Reference to "this" in order to allow method chaining
         */
        firePress(parameters?: Barcode$PressEventParameters): this;
    }

    /**
     * Interface describing the parameters of Barcode's 'rendered' event.
     * Fired after a barcode SVG is successfully generated and mounted.
     */
    export interface Barcode$RenderedEventParameters {
        symbology?: string;
        value?: string;
        encoderId?: string;
    }

    /**
     * Interface describing the parameters of Barcode's 'error' event.
     * Fired when encoding a non-empty `value` fails or the encoder cannot load.
     */
    export interface Barcode$ErrorEventParameters {
        code?: string;
        message?: string;
        symbology?: string;
        value?: string;
    }

    /**
     * Interface describing the parameters of Barcode's 'press' event.
     * Optional activation event (click, Enter, or Space) when a listener is attached.
     */
    // eslint-disable-next-line
    export interface Barcode$PressEventParameters {
    }

    /**
     * Type describing the Barcode's 'rendered' event.
     * Fired after a barcode SVG is successfully generated and mounted.
     */
    export type Barcode$RenderedEvent = Event<Barcode$RenderedEventParameters>;

    /**
     * Type describing the Barcode's 'error' event.
     * Fired when encoding a non-empty `value` fails or the encoder cannot load.
     */
    export type Barcode$ErrorEvent = Event<Barcode$ErrorEventParameters>;

    /**
     * Type describing the Barcode's 'press' event.
     * Optional activation event (click, Enter, or Space) when a listener is attached.
     */
    export type Barcode$PressEvent = Event<Barcode$PressEventParameters>;
}
