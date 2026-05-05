import InputBase from "sap/m/InputBase";
import Log from "sap/base/Log";
import ScannerInputRenderer from "./ScannerInputRenderer";

const LOG_COMPONENT = "ui5.misc.util.scanner.ScannerInput";

/**
 * `sap.m.InputBase` subclass that converts the "Enter" gesture (whether from
 * a barcode scanner injecting keypresses or a manual keystroke) into a
 * `submit` event, with an optional synchronous `parser` hook for normalizing
 * the scanned value before it fires.
 *
 * Not a barcode detector: this control does no camera, image, or hardware
 * decoding work. It is a plain input field for HID-keyboard scanners (e.g.
 * Zebra USB/Bluetooth devices) that emit the scanned value followed by
 * Enter. For most apps the SAP-standard
 * {@link https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton sap.ndc.BarcodeScannerButton}
 * is the right default; reach for `ScannerInput` only when that control
 * does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.
 *
 * @namespace ui5.misc.util.scanner
 * @since 0.1.0
 */
export default class ScannerInput extends InputBase {
	static readonly metadata = {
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
			type: { type: "sap.m.InputType", group: "Data", defaultValue: "Text" },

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
				defaultValue: false,
			},

			/**
			 * When `true`, the control's value is cleared after the
			 * `submit` event fires so the next scan starts from an empty
			 * state. Defaults to `false` to preserve caller-visible state.
			 * Cleared via `setValue("")`, so two-way bindings are notified.
			 */
			clearOnSubmit: { type: "boolean", group: "Behavior", defaultValue: false },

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
			 */
			parser: { type: "function", group: "Behavior", defaultValue: null },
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
					value: { type: "string" },
					rawValue: { type: "string" },
				},
			},
		},
	};

	static readonly renderer = ScannerInputRenderer;

	/**
	 * Subclass hook. Default pass-through. Override in a subclass to
	 * provide a domain-specific parse that does not need to live on the
	 * view.
	 *
	 * Precedence: if the `parser` property is a function, it is called
	 * and this method is not. Only when `parser` is `null` does this
	 * method run.
	 */
	protected parse(rawValue: string): string {
		return rawValue;
	}

	onsapenter(event: jQuery.Event): void {
		// @ts-expect-error: UI5 keyboard delegate methods are not declared on the InputBase TS type.
		super.onsapenter(event);
		if (!this.getEnabled() || !this.getEditable()) return;

		const rawValue = this.getValue() ?? "";
		const parsedValue = this._resolveParsed(rawValue);
		if (parsedValue !== rawValue) {
			this.setValue(parsedValue);
		}

		this.fireSubmit({ value: parsedValue, rawValue });

		if (this.getClearOnSubmit()) {
			this.setValue("");
		}
	}

	private _resolveParsed(rawValue: string): string {
		const parser = this.getParser();
		try {
			const result = typeof parser === "function" ? parser(rawValue) : this.parse(rawValue);
			if (typeof result !== "string") {
				Log.warning(
					"ScannerInput: parser returned a non-string value; using raw value instead.",
					undefined,
					LOG_COMPONENT,
				);
				return rawValue;
			}
			return result;
		} catch (error) {
			Log.error(
				"ScannerInput: parser invocation threw; using raw value instead.",
				error instanceof Error ? (error.stack ?? error.message) : String(error),
				LOG_COMPONENT,
			);
			return rawValue;
		}
	}
}
