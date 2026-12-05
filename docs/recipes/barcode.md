> [Docs](../README.md) › [Recipes](README.md) › Barcode

# Barcode Recipes

**Demo:** [`Barcode.view.xml`](../../packages/demo-app/webapp/view/Barcode.view.xml) · [`Barcode.controller.ts`](../../packages/demo-app/webapp/controller/Barcode.controller.ts)

**Lib reference:** [barcode](../modules/barcode.md)

## Data-Bound Control with Built-In Enlarge Dialog

Set `enlargeable="true"` so clicking anywhere on the barcode (or pressing Enter/Space) opens a high-contrast scan dialog:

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
	enlargeable="true"
	rendered=".onBarcodeRendered"
	error=".onBarcodeError"
/>
```

> [!TIP] Adding an explicit zoom button
> Because `Barcode` does not overlay an opinionated icon onto its quiet zone, you can place a `sap.m.Button` (`icon="sap-icon://zoom-in"`) in a Panel `headerToolbar` or beside the barcode and call `this.byId("liveBarcode").openEnlargeDialog()` whenever you want a visible trigger.

## Headless PNG Base64 Export

Use `BarcodeGenerator` directly to populate a standard `sap.m.Image`, embed into print HTML, or download a file:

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

## Multi-Encoder Routing with a Custom Encoder

Combine a custom `BarcodeEncoder` (see [`DemoCode39Encoder.ts`](../../packages/demo-app/webapp/util/DemoCode39Encoder.ts)) with the shipped `BwipJsEncoder`. Encoders are evaluated in order, so `Code39` and custom `DemoBinTag` route to `DemoCode39Encoder` while `GS1_128`, `QR`, and `DataMatrix` fall through to `BwipJsEncoder`:

```ts
this._generator = new BarcodeGenerator({
	encoders: [new DemoCode39Encoder(), new BwipJsEncoder({ bwipjs })],
});
```

## Consumer Tips

- **GS1-128 & SSCC-18**: Pass parenthesized Application Identifiers such as `(00)123456789012345675(10)LOT42` for `GS1_128` or `(00)006141411234567890` for `SSCC18`. `bwip-js` inserts FNC1 separators automatically.
- **Dark mode**: Keep `preserveLightSurface="true"` (default) when barcodes are scanned off a screen in `sap_horizon_dark` or High Contrast Black.
- **Unbound OData views**: Use `emptyBehavior="Placeholder"` (default) to show a clear placeholder, or `emptyBehavior="Collapse"` to hide the control until data loads.
