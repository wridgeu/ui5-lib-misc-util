sap.ui.define(["sap/m/InputBaseRenderer", "sap/m/library", "sap/ui/core/Renderer"], function (InputBaseRenderer, sap_m_library, Renderer) {
  "use strict";

  const InputType = sap_m_library["InputType"];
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
  /**
   * Type of {@link ScannerInputRenderer}, extending `sap.m.InputBaseRenderer` with
   * `ScannerInput`'s `writeInnerAttributes` override.
   *
   * @namespace ui5.misc.util.scanner
   * @since 0.1.0
   */
  const ScannerInputRenderer = Renderer.extend.call(InputBaseRenderer, "ui5.misc.util.scanner.ScannerInputRenderer", {
    apiVersion: 2,
    writeInnerAttributes(rm, control) {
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
    }
  });
  return ScannerInputRenderer;
});
//# sourceMappingURL=ScannerInputRenderer-dbg.js.map
