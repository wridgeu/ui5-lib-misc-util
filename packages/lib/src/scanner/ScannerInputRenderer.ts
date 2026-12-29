import InputBaseRenderer from "sap/m/InputBaseRenderer";
import { InputType } from "sap/m/library";
import Renderer from "sap/ui/core/Renderer";
import type RenderManager from "sap/ui/core/RenderManager";
import type ScannerInput from "./ScannerInput";

type InputBaseRendererType = typeof InputBaseRenderer;

/**
 * Type of {@link ScannerInputRenderer}, extending `sap.m.InputBaseRenderer` with
 * `ScannerInput`'s `writeInnerAttributes` override.
 *
 * @namespace ui5.misc.util.scanner
 * @since 0.1.0
 */
export interface ScannerInputRendererType extends InputBaseRendererType {
	/** Enables in-place DOM updates for the inherited input markup. */
	apiVersion: number;
	/** Writes the native input attributes for the configured scanner and input mode. */
	writeInnerAttributes(rm: RenderManager, control: ScannerInput): void;
}

/**
 * Renderer for `ScannerInput`. Extends `sap.m.InputBaseRenderer` so that
 * parent-renderer hooks stay callable via `this` from the inherited
 * `render()`. Overrides `writeInnerAttributes` to mirror
 * `sap.m.InputRenderer`'s pattern: lowercased `type` attribute,
 * `step="any"` when `type` is `Number`, conditional `autocomplete="off"`,
 * `spellcheck="false"`, and optional `inputmode`.
 *
 * Exported as a standalone object so subclasses of `ScannerInput` can
 * reuse it with `static readonly renderer = ScannerInputRenderer;`.
 *
 * @namespace ui5.misc.util.scanner
 * @since 0.1.0
 */
const ScannerInputRenderer: ScannerInputRendererType = Renderer.extend.call(
	InputBaseRenderer,
	"ui5.misc.util.scanner.ScannerInputRenderer",
	{
		apiVersion: 2,
		writeInnerAttributes(rm: RenderManager, control: ScannerInput): void {
			InputBaseRenderer.writeInnerAttributes(rm, control);
			rm.attr("type", control.getType().toLowerCase());
			if (control.getType() === InputType.Number) {
				rm.attr("step", "any");
			}
			if (!control.getAutocomplete()) {
				rm.attr("autocomplete", "off");
			}
			rm.attr("spellcheck", "false");
			const inputMode = control.getInputMode();
			if (inputMode) {
				rm.attr("inputmode", inputMode);
			}
		},
	},
) as ScannerInputRendererType;

export default ScannerInputRenderer;
