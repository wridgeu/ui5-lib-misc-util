import ConfirmMethod from "ui5/misc/util/actions/ConfirmMethod";
import Event from "sap/ui/base/Event";
import ConfirmMode from "ui5/misc/util/actions/ConfirmMode";
import ConfirmActionType from "ui5/misc/util/actions/ConfirmActionType";
import { URI } from "sap/ui/core/library";
import ConfirmHoldVariant from "ui5/misc/util/actions/ConfirmHoldVariant";
import { CSSSize } from "sap/ui/core/library";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./ConfirmAction" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $ConfirmActionSettings extends $ControlSettings {

        /**
         * Primary action label shown inside the track or button.
        May be left empty in `Hold` mode for icon-only buttons when `icon` is set;
        when empty, provide an accessible name via `tooltip` (which also populates
        `aria-label` and screen-reader announcements) or `ariaLabelledBy` / `<Label labelFor>`.
         */
        text?: string | PropertyBindingInfo;

        /**
         * Interaction mode: `"Slide"` (drag thumb horizontally across the track)
        or `"Hold"` (press and hold for `holdDurationMs`).
         */
        mode?: ConfirmMode | PropertyBindingInfo | `{${string}}`;

        /**
         * Fiori semantic button style: `"Default"`, `"Emphasized"`, `"Accept"`,
        `"Reject"`, or `"Attention"`.
         */
        type?: ConfirmActionType | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional SAP icon URI for the slide thumb or hold button leading icon.
        When empty in `Slide` mode, a directional chevron is rendered.
        In `Hold` mode, leave `icon` empty for text-only buttons, or leave `text`
        empty for compact centered icon-only buttons (`Bar`, `CircleFill`,
        `CircleRing`) paired with `tooltip` or `ariaLabelledBy`.
         */
        icon?: URI | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether the control is enabled. When `false` (or when an ancestor
        control is disabled via `EnabledPropagator`), gestures and activation
        are blocked.
         */
        enabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional inline explanation of why the action is unavailable (binds
        directly to `ActionState`'s `/{id}/reason`). Trimmed before evaluation:
        whitespace-only strings are treated as empty. When non-empty, displayed
        inline below the track, wired into `aria-describedby`, and blocks slide
        and hold gestures; if `enabled` is `true` and `busy` is `false`
        (`explainWhenDisabled`), a single tap or `Space`/`Enter` fires
        `blockedPress`.
         */
        disabledReason?: string | PropertyBindingInfo;

        /**
         * Visual presentation in `Hold` mode: `"Bar"` (default rectangular
        button with linear fill), `"CircleFill"` (circular button with
        outward-growing fill), or `"CircleRing"` (circular button with a
        perimeter SVG progress ring). Ignored when `mode` is `"Slide"`.
         */
        holdVariant?: ConfirmHoldVariant | PropertyBindingInfo | `{${string}}`;

        /**
         * Required press duration in milliseconds in `Hold` mode. Clamped to
        `[200, 10000]` with a warning on out-of-range or non-finite values.
         */
        holdDurationMs?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional custom prompt shown while armed in the two-step Arm -> Confirm
        fallback. Defaults to a localized `"Press again to confirm: <text>"`
        (shortened visually to `"Confirm: <text>"` / `"Confirm?"` on circular
        `Hold` variants). On icon-only `Hold` buttons, the visual label stays
        hidden unless `armedText` is explicitly set, while screen readers announce
        the full prompt (falling back to `tooltip`).
         */
        armedText?: string | PropertyBindingInfo;

        /**
         * Optional explicit CSS width for the outer control container. Defaults
        to `100%` in `Slide` mode and `auto` in `Hold` mode via CSS (`min-width: 8rem`
        for text `Bar`, square `height × height` for icon-only `Bar`). On circular
        `Hold` variants (`CircleFill`, `CircleRing`), `width` constrains both the
        circle (`max-width: 100%`) and any wrapped `disabledReason`; to grow a circle
        above its default diameter, override `--ui5MiscUtilConfirmAction-circleSize`.
        In a form cell, an unset `width` stretches a text `Bar` to the cell;
        circular and icon-only buttons keep their natural size.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Controls or IDs that label this control (`aria-labelledby`).
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Controls or IDs that describe this control (`aria-describedby`).
         */
        ariaDescribedBy?: Control | string | (Control | string)[];

        /**
         * Fired when the operator completes the slide, completes the hold, or
        completes the two-step Arm -> Confirm fallback. Gesture progress resets
        before firing; if `busy="true"` is set synchronously or during the brief
        confirmation pulse, committed visuals remain held under UI5's
        `BusyIndicator` until `setBusy(false)`.
         */
        confirm?: (event: ConfirmAction$ConfirmEvent) => void;

        /**
         * Fired when `enabled` is `true`, `busy` is `false`, trimmed
        `disabledReason` is non-empty, and the operator taps or presses
        `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
        without requiring a full slide or hold.
         */
        blockedPress?: (event: ConfirmAction$BlockedPressEvent) => void;
    }

    export default interface ConfirmAction {

        // property: text

        /**
         * Gets current value of property "text".
         *
         * Primary action label shown inside the track or button.
        May be left empty in `Hold` mode for icon-only buttons when `icon` is set;
        when empty, provide an accessible name via `tooltip` (which also populates
        `aria-label` and screen-reader announcements) or `ariaLabelledBy` / `<Label labelFor>`.
         *
         * Default value is: ""
         * @returns Value of property "text"
         */
        getText(): string;

        /**
         * Sets a new value for property "text".
         *
         * Primary action label shown inside the track or button.
        May be left empty in `Hold` mode for icon-only buttons when `icon` is set;
        when empty, provide an accessible name via `tooltip` (which also populates
        `aria-label` and screen-reader announcements) or `ariaLabelledBy` / `<Label labelFor>`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [text=""] New value for property "text"
         * @returns Reference to "this" in order to allow method chaining
         */
        setText(text: string): this;

        // property: mode

        /**
         * Gets current value of property "mode".
         *
         * Interaction mode: `"Slide"` (drag thumb horizontally across the track)
        or `"Hold"` (press and hold for `holdDurationMs`).
         *
         * Default value is: "Slide"
         * @returns Value of property "mode"
         */
        getMode(): ConfirmMode;

        /**
         * Sets a new value for property "mode".
         *
         * Interaction mode: `"Slide"` (drag thumb horizontally across the track)
        or `"Hold"` (press and hold for `holdDurationMs`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Slide"
         * @param [mode="Slide"] New value for property "mode"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMode(mode: ConfirmMode): this;

        // property: type

        /**
         * Gets current value of property "type".
         *
         * Fiori semantic button style: `"Default"`, `"Emphasized"`, `"Accept"`,
        `"Reject"`, or `"Attention"`.
         *
         * Default value is: "Default"
         * @returns Value of property "type"
         */
        getType(): ConfirmActionType;

        /**
         * Sets a new value for property "type".
         *
         * Fiori semantic button style: `"Default"`, `"Emphasized"`, `"Accept"`,
        `"Reject"`, or `"Attention"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Default"
         * @param [type="Default"] New value for property "type"
         * @returns Reference to "this" in order to allow method chaining
         */
        setType(type: ConfirmActionType): this;

        // property: icon

        /**
         * Gets current value of property "icon".
         *
         * Optional SAP icon URI for the slide thumb or hold button leading icon.
        When empty in `Slide` mode, a directional chevron is rendered.
        In `Hold` mode, leave `icon` empty for text-only buttons, or leave `text`
        empty for compact centered icon-only buttons (`Bar`, `CircleFill`,
        `CircleRing`) paired with `tooltip` or `ariaLabelledBy`.
         *
         * Default value is: ""
         * @returns Value of property "icon"
         */
        getIcon(): URI;

        /**
         * Sets a new value for property "icon".
         *
         * Optional SAP icon URI for the slide thumb or hold button leading icon.
        When empty in `Slide` mode, a directional chevron is rendered.
        In `Hold` mode, leave `icon` empty for text-only buttons, or leave `text`
        empty for compact centered icon-only buttons (`Bar`, `CircleFill`,
        `CircleRing`) paired with `tooltip` or `ariaLabelledBy`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [icon=""] New value for property "icon"
         * @returns Reference to "this" in order to allow method chaining
         */
        setIcon(icon: URI): this;

        // property: enabled

        /**
         * Gets current value of property "enabled".
         *
         * Whether the control is enabled. When `false` (or when an ancestor
        control is disabled via `EnabledPropagator`), gestures and activation
        are blocked.
         *
         * Default value is: true
         * @returns Value of property "enabled"
         */
        getEnabled(): boolean;

        /**
         * Sets a new value for property "enabled".
         *
         * Whether the control is enabled. When `false` (or when an ancestor
        control is disabled via `EnabledPropagator`), gestures and activation
        are blocked.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [enabled=true] New value for property "enabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setEnabled(enabled: boolean): this;

        // property: disabledReason

        /**
         * Gets current value of property "disabledReason".
         *
         * Optional inline explanation of why the action is unavailable (binds
        directly to `ActionState`'s `/{id}/reason`). Trimmed before evaluation:
        whitespace-only strings are treated as empty. When non-empty, displayed
        inline below the track, wired into `aria-describedby`, and blocks slide
        and hold gestures; if `enabled` is `true` and `busy` is `false`
        (`explainWhenDisabled`), a single tap or `Space`/`Enter` fires
        `blockedPress`.
         *
         * Default value is: ""
         * @returns Value of property "disabledReason"
         */
        getDisabledReason(): string;

        /**
         * Sets a new value for property "disabledReason".
         *
         * Optional inline explanation of why the action is unavailable (binds
        directly to `ActionState`'s `/{id}/reason`). Trimmed before evaluation:
        whitespace-only strings are treated as empty. When non-empty, displayed
        inline below the track, wired into `aria-describedby`, and blocks slide
        and hold gestures; if `enabled` is `true` and `busy` is `false`
        (`explainWhenDisabled`), a single tap or `Space`/`Enter` fires
        `blockedPress`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [disabledReason=""] New value for property "disabledReason"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDisabledReason(disabledReason: string): this;

        // property: holdVariant

        /**
         * Gets current value of property "holdVariant".
         *
         * Visual presentation in `Hold` mode: `"Bar"` (default rectangular
        button with linear fill), `"CircleFill"` (circular button with
        outward-growing fill), or `"CircleRing"` (circular button with a
        perimeter SVG progress ring). Ignored when `mode` is `"Slide"`.
         *
         * Default value is: "Bar"
         * @returns Value of property "holdVariant"
         */
        getHoldVariant(): ConfirmHoldVariant;

        /**
         * Sets a new value for property "holdVariant".
         *
         * Visual presentation in `Hold` mode: `"Bar"` (default rectangular
        button with linear fill), `"CircleFill"` (circular button with
        outward-growing fill), or `"CircleRing"` (circular button with a
        perimeter SVG progress ring). Ignored when `mode` is `"Slide"`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Bar"
         * @param [holdVariant="Bar"] New value for property "holdVariant"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHoldVariant(holdVariant: ConfirmHoldVariant): this;

        // property: holdDurationMs

        /**
         * Gets current value of property "holdDurationMs".
         *
         * Required press duration in milliseconds in `Hold` mode. Clamped to
        `[200, 10000]` with a warning on out-of-range or non-finite values.
         *
         * Default value is: 800
         * @returns Value of property "holdDurationMs"
         */
        getHoldDurationMs(): number;

        /**
         * Sets a new value for property "holdDurationMs".
         *
         * Required press duration in milliseconds in `Hold` mode. Clamped to
        `[200, 10000]` with a warning on out-of-range or non-finite values.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 800
         * @param [holdDurationMs=800] New value for property "holdDurationMs"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHoldDurationMs(holdDurationMs: number): this;

        // property: armedText

        /**
         * Gets current value of property "armedText".
         *
         * Optional custom prompt shown while armed in the two-step Arm -> Confirm
        fallback. Defaults to a localized `"Press again to confirm: <text>"`
        (shortened visually to `"Confirm: <text>"` / `"Confirm?"` on circular
        `Hold` variants). On icon-only `Hold` buttons, the visual label stays
        hidden unless `armedText` is explicitly set, while screen readers announce
        the full prompt (falling back to `tooltip`).
         *
         * Default value is: ""
         * @returns Value of property "armedText"
         */
        getArmedText(): string;

        /**
         * Sets a new value for property "armedText".
         *
         * Optional custom prompt shown while armed in the two-step Arm -> Confirm
        fallback. Defaults to a localized `"Press again to confirm: <text>"`
        (shortened visually to `"Confirm: <text>"` / `"Confirm?"` on circular
        `Hold` variants). On icon-only `Hold` buttons, the visual label stays
        hidden unless `armedText` is explicitly set, while screen readers announce
        the full prompt (falling back to `tooltip`).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [armedText=""] New value for property "armedText"
         * @returns Reference to "this" in order to allow method chaining
         */
        setArmedText(armedText: string): this;

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Optional explicit CSS width for the outer control container. Defaults
        to `100%` in `Slide` mode and `auto` in `Hold` mode via CSS (`min-width: 8rem`
        for text `Bar`, square `height × height` for icon-only `Bar`). On circular
        `Hold` variants (`CircleFill`, `CircleRing`), `width` constrains both the
        circle (`max-width: 100%`) and any wrapped `disabledReason`; to grow a circle
        above its default diameter, override `--ui5MiscUtilConfirmAction-circleSize`.
        In a form cell, an unset `width` stretches a text `Bar` to the cell;
        circular and icon-only buttons keep their natural size.
         *
         * Default value is: ""
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * Optional explicit CSS width for the outer control container. Defaults
        to `100%` in `Slide` mode and `auto` in `Hold` mode via CSS (`min-width: 8rem`
        for text `Bar`, square `height × height` for icon-only `Bar`). On circular
        `Hold` variants (`CircleFill`, `CircleRing`), `width` constrains both the
        circle (`max-width: 100%`) and any wrapped `disabledReason`; to grow a circle
        above its default diameter, override `--ui5MiscUtilConfirmAction-circleSize`.
        In a form cell, an unset `width` stretches a text `Bar` to the cell;
        circular and icon-only buttons keep their natural size.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [width=""] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: CSSSize): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         *
         * Controls or IDs that label this control (`aria-labelledby`).
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * Controls or IDs that label this control (`aria-labelledby`).
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * Controls or IDs that label this control (`aria-labelledby`).
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * Controls or IDs that label this control (`aria-labelledby`).
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // association: ariaDescribedBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaDescribedBy".
         *
         * Controls or IDs that describe this control (`aria-describedby`).
         */
        getAriaDescribedBy(): string[];

        /**
         * Adds some ariaDescribedBy into the association "ariaDescribedBy".
         *
         * Controls or IDs that describe this control (`aria-describedby`).
         *
         * @param ariaDescribedBy The ariaDescribedBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaDescribedBy(ariaDescribedBy: string | Control): this;

        /**
         * Removes an ariaDescribedBy from the association named ariaDescribedBy.
         *
         * Controls or IDs that describe this control (`aria-describedby`).
         *
         * @param ariaDescribedBy The ariaDescribedBy to be removed or its index or ID
         * @returns The removed ariaDescribedBy or "null"
         */
        removeAriaDescribedBy(ariaDescribedBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaDescribedBy.
         *
         * Controls or IDs that describe this control (`aria-describedby`).
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaDescribedBy(): string[];

        // event: confirm

        /**
         * Attaches event handler "fn" to the "confirm" event of this "ConfirmAction".
         *
         * Fired when the operator completes the slide, completes the hold, or
        completes the two-step Arm -> Confirm fallback. Gesture progress resets
        before firing; if `busy="true"` is set synchronously or during the brief
        confirmation pulse, committed visuals remain held under UI5's
        `BusyIndicator` until `setBusy(false)`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ConfirmAction" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ConfirmAction" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachConfirm(fn: (event: ConfirmAction$ConfirmEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "confirm" event of this "ConfirmAction".
         *
         * Fired when the operator completes the slide, completes the hold, or
        completes the two-step Arm -> Confirm fallback. Gesture progress resets
        before firing; if `busy="true"` is set synchronously or during the brief
        confirmation pulse, committed visuals remain held under UI5's
        `BusyIndicator` until `setBusy(false)`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ConfirmAction" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ConfirmAction" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachConfirm<CustomDataType extends object>(data: CustomDataType, fn: (event: ConfirmAction$ConfirmEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "confirm" event of this "ConfirmAction".
         *
         * Fired when the operator completes the slide, completes the hold, or
        completes the two-step Arm -> Confirm fallback. Gesture progress resets
        before firing; if `busy="true"` is set synchronously or during the brief
        confirmation pulse, committed visuals remain held under UI5's
        `BusyIndicator` until `setBusy(false)`.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachConfirm(fn: (event: ConfirmAction$ConfirmEvent) => void, listener?: object): this;

        /**
         * Fires event "confirm" to attached listeners.
         *
         * Fired when the operator completes the slide, completes the hold, or
        completes the two-step Arm -> Confirm fallback. Gesture progress resets
        before firing; if `busy="true"` is set synchronously or during the brief
        confirmation pulse, committed visuals remain held under UI5's
        `BusyIndicator` until `setBusy(false)`.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.method] Interaction method used to confirm (`"slide"`, `"hold"`, `"keyboard"`, or `"tap"`).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireConfirm(parameters?: ConfirmAction$ConfirmEventParameters): this;

        // event: blockedPress

        /**
         * Attaches event handler "fn" to the "blockedPress" event of this "ConfirmAction".
         *
         * Fired when `enabled` is `true`, `busy` is `false`, trimmed
        `disabledReason` is non-empty, and the operator taps or presses
        `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
        without requiring a full slide or hold.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ConfirmAction" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ConfirmAction" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachBlockedPress(fn: (event: ConfirmAction$BlockedPressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "blockedPress" event of this "ConfirmAction".
         *
         * Fired when `enabled` is `true`, `busy` is `false`, trimmed
        `disabledReason` is non-empty, and the operator taps or presses
        `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
        without requiring a full slide or hold.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "ConfirmAction" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "ConfirmAction" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachBlockedPress<CustomDataType extends object>(data: CustomDataType, fn: (event: ConfirmAction$BlockedPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "blockedPress" event of this "ConfirmAction".
         *
         * Fired when `enabled` is `true`, `busy` is `false`, trimmed
        `disabledReason` is non-empty, and the operator taps or presses
        `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
        without requiring a full slide or hold.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachBlockedPress(fn: (event: ConfirmAction$BlockedPressEvent) => void, listener?: object): this;

        /**
         * Fires event "blockedPress" to attached listeners.
         *
         * Fired when `enabled` is `true`, `busy` is `false`, trimmed
        `disabledReason` is non-empty, and the operator taps or presses
        `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
        without requiring a full slide or hold.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.reason] Trimmed `disabledReason` string active at press time.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireBlockedPress(parameters?: ConfirmAction$BlockedPressEventParameters): this;
    }

    /**
     * Interface describing the parameters of ConfirmAction's 'confirm' event.
     * Fired when the operator completes the slide, completes the hold, or
    completes the two-step Arm -> Confirm fallback. Gesture progress resets
    before firing; if `busy="true"` is set synchronously or during the brief
    confirmation pulse, committed visuals remain held under UI5's
    `BusyIndicator` until `setBusy(false)`.
     */
    export interface ConfirmAction$ConfirmEventParameters {

        /**
         * Interaction method used to confirm (`"slide"`, `"hold"`, `"keyboard"`, or `"tap"`).
         */
        method?: ConfirmMethod;
    }

    /**
     * Interface describing the parameters of ConfirmAction's 'blockedPress' event.
     * Fired when `enabled` is `true`, `busy` is `false`, trimmed
    `disabledReason` is non-empty, and the operator taps or presses
    `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
    without requiring a full slide or hold.
     */
    export interface ConfirmAction$BlockedPressEventParameters {

        /**
         * Trimmed `disabledReason` string active at press time.
         */
        reason?: string;
    }

    /**
     * Type describing the ConfirmAction's 'confirm' event.
     * Fired when the operator completes the slide, completes the hold, or
    completes the two-step Arm -> Confirm fallback. Gesture progress resets
    before firing; if `busy="true"` is set synchronously or during the brief
    confirmation pulse, committed visuals remain held under UI5's
    `BusyIndicator` until `setBusy(false)`.
     */
    export type ConfirmAction$ConfirmEvent = Event<ConfirmAction$ConfirmEventParameters>;

    /**
     * Type describing the ConfirmAction's 'blockedPress' event.
     * Fired when `enabled` is `true`, `busy` is `false`, trimmed
    `disabledReason` is non-empty, and the operator taps or presses
    `Space`/`Enter`. Enables `ActionState` `explainWhenDisabled` wiring
    without requiring a full slide or hold.
     */
    export type ConfirmAction$BlockedPressEvent = Event<ConfirmAction$BlockedPressEventParameters>;
}
