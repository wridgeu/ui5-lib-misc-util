> [Docs](../README.md) › [Recipes](README.md) › Barcode

# Barcode Recipes

Demo view: [`packages/demo-app/webapp/view/Barcode.view.xml`](../../packages/demo-app/webapp/view/Barcode.view.xml) · Controller: [`packages/demo-app/webapp/controller/Barcode.controller.ts`](../../packages/demo-app/webapp/controller/Barcode.controller.ts) · API reference: [Barcode](../modules/barcode.md)

## Data-Bound Control with Tap-to-Enlarge

Bind `value`, `symbology`, `rotation`, `showText`, `emptyBehavior`, and `preserveLightSurface` directly from a view model. Attaching `press` makes the barcode keyboard-focusable (`role="button"`) so operators can tap it to open an enlarged high-contrast scan dialog:

```xml
<barcode:Barcode
	id="liveBarcode"
	value="{view>/value}"
	symbology="{view>/symbology}"
	width="18rem"
	height="9rem"
	showText="{view>/showText}"
	rotation="{view>/rotation}"
	emptyBehavior="{view>/emptyBehavior}"
	preserveLightSurface="{view>/preserveLightSurface}"
	rendered=".onBarcodeRendered"
	error=".onBarcodeError"
	press=".onBarcodePress"
/>
```

## Headless PNG Base64 & SVG Download

Use `BarcodeGenerator` directly when you want to render into a standard `sap.m.Image`, embed into an HTML/print template, or download an SVG file:

```ts
public async onGenerateDataUrl(): Promise<void> {
	const value = this._viewModel.getProperty("/value") as string;
	const symbology = this._viewModel.getProperty("/symbology") as BarcodeSymbology;
	try {
		const dataUrl = await this._generator.toDataURL({
			value,
			symbology,
			showText: this._viewModel.getProperty("/showText") as boolean,
			rotation: this._viewModel.getProperty("/rotation") as BarcodeRotation,
			foregroundColor: "#000000",
			backgroundColor: "#ffffff",
		});
		this._viewModel.setProperty("/dataUrl", dataUrl);
	} catch (err) {
		MessageToast.show(err instanceof Error ? err.message : String(err));
	}
}
```

## Plugging in a Custom Encoder

Register a custom `BarcodeEncoder` on a component-scoped `BarcodeGenerator` and pass it to `Barcode.setGenerator(generator)`. Prepended encoders take priority for their supported symbologies while all other symbologies fall through to `BwipJsEncoder`:

```ts
const generator = new BarcodeGenerator();
generator.registerEncoder(myCustomEncoder);
barcodeControl.setGenerator(generator);
```

## Consumer Tips

- **GS1-128 & SSCC-18 formatting**: Pass parenthesized Application Identifiers such as `(00)123456789012345675(10)LOT42` for `GS1_128` or `(00)006141411234567890` for `SSCC18`; `bwip-js` inserts FNC1 separators automatically.
- **Dark mode scannability**: Keep `preserveLightSurface="true"` (the default) whenever barcodes may be scanned off a screen in `sap_horizon_dark` or High Contrast Black.
- **Unbound OData views**: Use `emptyBehavior="Placeholder"` (default) when missing data should remain visible, or `emptyBehavior="Collapse"` to hide the control until binding data arrives.
