# `ui5/misc/util/barcode/Barcode`

Source: [`packages/lib/src/barcode/Barcode.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/barcode/Barcode.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/Barcode)

```ts
import Barcode from "ui5/misc/util/barcode/Barcode";
```

#### `Barcode` (control, default export, @since 0.1.0)

Atomic UI5 barcode display control backed by `BarcodeGenerator`.

Extends: `sap.ui.core.Control` → `sap.ui.core.Element` → `sap.ui.base.ManagedObject` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Properties: `value: string = ""`, `symbology: ui5.misc.util.barcode.BarcodeSymbology = "Code128"`, `width: sap.ui.core.CSSSize = "auto"`, `height: sap.ui.core.CSSSize = "auto"`, `showText: boolean = true`, `scale: int = 2`, `quietZone: int = 10`, `rotation: ui5.misc.util.barcode.BarcodeRotation = 0`, `errorCorrectionLevel: ui5.misc.util.barcode.BarcodeErrorCorrectionLevel = ""`, `emptyBehavior: ui5.misc.util.barcode.BarcodeEmptyBehavior = "Placeholder"`, `preserveLightSurface: boolean = true`, `foregroundColor: sap.ui.core.CSSColor = ""`, `backgroundColor: sap.ui.core.CSSColor = ""`, `alt: string = ""`, `enlargeable: boolean = false`

Associations: `ariaLabelledBy: sap.ui.core.Control` (0..n)

Events: `rendered({ symbology: ui5.misc.util.barcode.BarcodeSymbology, value: string, encoderId: string })`, `error({ code: ui5.misc.util.barcode.BarcodeErrorCode, message: string, symbology: ui5.misc.util.barcode.BarcodeSymbology, value: string })`, `press` (cancelable synchronously with `preventDefault()`)

Constructor: `new Barcode(idOrSettings?: string | $BarcodeSettings | undefined): Barcode`

Constructor: `new Barcode(id?: string | undefined, settings?: $BarcodeSettings | undefined): Barcode`

Methods:

- `hasLabelableHTMLElement(): boolean` — Implements `sap.ui.core.ILabelable`: root element is a `<div>`, not a form input.
- `getFormDoNotAdjustWidth(): boolean` — Implements `sap.ui.core.IFormContent`: opts out of the form's automatic `width: 100%`.
- `attachEvent(eventId: string, data: object, handler: Parameters<Control["detachEvent"]>[1], listener?: object): this` · `attachEvent(eventId: string, handler: Parameters<Control["detachEvent"]>[1], listener?: object): this` — Registers an event handler. The first `press` listener can make the barcode focusable.
- `detachEvent(sEventId: string, fnFunction: Function, oListener?: object | undefined): this` — Removes a handler and updates keyboard access when the last `press` listener is gone.
- `openEnlargeDialog(): void` — Opens the enlarged high-contrast scan dialog for the current barcode. No-op when destroyed, when `value` is empty, or when the control is not in `Ready` state.
- `setGenerator(generator: BarcodeGenerator | null): this` — Injects a caller-owned `BarcodeGenerator` (for example, a component-scoped instance with custom encoders). The control does not destroy an injected generator on `exit()`. Pass `null` to revert to a lazily created default generator.
- `getGenerator(): BarcodeGenerator` — Returns the active `BarcodeGenerator`, lazily creating a default instance if none was injected via `setGenerator()`.
- `exportSVG(): Promise<string>` — Returns the encoder's original SVG markup, without the display control's filtering.
- `exportDataURL(options?: BarcodeExportOptions | undefined): Promise<string>` — Exports the control's current barcode as a Base64 data URL.
- `exportBlob(options?: BarcodeExportOptions | undefined): Promise<Blob>` — Exports the control's current barcode as a `Blob`.
- `onclick(event?: any): void` — Activates an interactive barcode once, unless a nested handler marked the click.
- `onkeyup(event: JQuery.Event): void` — Releases the activation key so the next press can fire a new event.
- `onfocusout(): void` — Clears held activation keys if focus moves before key release.
