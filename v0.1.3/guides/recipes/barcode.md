# Barcode Recipes

**Demo:** [`Barcode.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Barcode.view.xml) · [`Barcode.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Barcode.controller.ts) · [`barcode-label.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/barcode-label.css) · [`formatter.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/formatter.ts)

**Lib reference:** [barcode](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/barcode.md)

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
> `Barcode` does not place an icon onto its quiet zone. To add a visible trigger, place a `sap.m.Button` (`icon="sap-icon://zoom-in"`) in a Panel `headerToolbar` or beside the barcode. Then call `this.byId("liveBarcode").openEnlargeDialog()` from the press handler.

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

Combine a custom `BarcodeEncoder` (see [`DemoCode39Encoder.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/util/DemoCode39Encoder.ts)) with the shipped `BwipJsEncoder`. `BarcodeGenerator` evaluates encoders in order. `Code39` and custom `DemoBinTag` route to `DemoCode39Encoder`, while `GS1_128`, `QR`, and `DataMatrix` fall through to `BwipJsEncoder`:

```ts
this._generator = new BarcodeGenerator({
	encoders: [new DemoCode39Encoder(), new BwipJsEncoder({ bwipjs })],
});
```

## SSCC / Shipping Label Preview & Print Export

When your backend already returns a rendered PDF or PNG label (for example from SAP Adobe Forms or Smart Forms), display it directly with `sap.m.PDFViewer` or `sap.m.Image`. When your backend sends structured OData fields instead, compose a thermal-label preview from standard UI5 layout controls and `<barcode:Barcode>`.

Give the card a fixed physical aspect ratio (`4 / 6` for 4×6 in thermal stock, or `105 / 148` for A6 via `data-format="A6"`) and a light paper surface (`background: #fff; color: #111`) in [`barcode-label.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/barcode-label.css) so the preview matches print output even in dark or High Contrast themes. Set `scale="3"` and `preserveLightSurface="true"` on `<barcode:Barcode>`, then call `exportDataURL({ mimeType: "image/png" })` to embed the barcode in a self-contained HTML print sheet with a matching `@page` size (`4in 6in` or `105mm 148mm`; see [`buildShippingLabelHtml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/model/shippingLabel.ts)).

```xml
<VBox
	id="shippingLabelPreview"
	renderType="Bare"
	class="demoShippingLabel"
>
	<customData>
		<core:CustomData key="format" value="{view>/label/format}" writeToDom="true" />
	</customData>
	<HBox justifyContent="SpaceBetween" alignItems="Start" renderType="Bare" class="demoShippingLabel__section demoShippingLabel__headerRow">
		<VBox renderType="Bare">
			<Text text="{i18n>barcode.labelCaptionShipFrom}" class="demoShippingLabel__caption" />
			<Text text="{view>/label/shipFrom}" />
		</VBox>
		<Text
			text="{parts: ['view>/label/format', 'i18n>barcode.labelFormat4x6', 'i18n>barcode.labelFormatA6'], formatter: 'formatter.barcodeLabel.formatLabel'}"
			wrapping="false"
			class="demoShippingLabel__badge"
		/>
	</HBox>

	<VBox renderType="Bare" class="demoShippingLabel__section">
		<Text text="{i18n>barcode.labelCaptionShipTo}" class="demoShippingLabel__caption" />
		<Text text="{view>/label/shipTo}" class="demoShippingLabel__strong" />
	</VBox>

	<VBox renderType="Bare" class="demoShippingLabel__section demoShippingLabel__metaGrid">
		<VBox renderType="Bare">
			<Text text="{i18n>barcode.labelCaptionMaterial}" class="demoShippingLabel__caption" />
			<Text text="{view>/label/material}" class="demoShippingLabel__strong" />
		</VBox>
		<VBox renderType="Bare">
			<Text text="{i18n>barcode.labelCaptionBatch}" class="demoShippingLabel__caption" />
			<Text text="{view>/label/batch}" />
		</VBox>
		<VBox renderType="Bare">
			<Text text="{i18n>barcode.labelCaptionWeight}" class="demoShippingLabel__caption" />
			<Text text="{view>/label/weight}" class="demoShippingLabel__strong" />
		</VBox>
	</VBox>

	<VBox
		renderType="Bare"
		alignItems="Center"
		visible="{path: 'view>/label/handling', formatter: 'formatter.barcodeLabel.hasText'}"
		class="demoShippingLabel__handling sapUiTinyMarginBottom"
	>
		<Text text="{view>/label/handling}" />
	</VBox>

	<VBox renderType="Bare" class="demoShippingLabel__barcodeZone">
		<Text text="{i18n>barcode.labelCaptionSscc}" class="demoShippingLabel__caption sapUiTinyMarginBottom" />
		<barcode:Barcode
			id="shippingLabelBarcode"
			value="{view>/label/sscc}"
			symbology="SSCC18"
			width="100%"
			height="8rem"
			scale="3"
			showText="true"
			preserveLightSurface="true"
			enlargeable="true"
			rendered=".onShippingLabelBarcodeRendered"
			error=".onShippingLabelBarcodeError"
		/>
	</VBox>
</VBox>
```

```ts
public async onPrintShippingLabel(): Promise<void> {
	if (this._isExportingLabel) return;
	// Open synchronously during user gesture so popup blockers do not reject it after await.
	const printWindow = window.open("", "_blank");
	if (!printWindow) {
		await this._reportPopupBlocked();
		return;
	}
	printWindow.opener = null;

	this._isExportingLabel = true;
	try {
		const exported = await this._exportShippingLabelHtml();
		if (!exported || !(await this._writeAndPrintHtml(printWindow, exported.html))) {
			if (!printWindow.closed) printWindow.close();
			return;
		}
		if (this._isDisposed()) return;
		this._reportLabelStatus(
			exported.bundle.getText("barcode.labelPrintReady", [
				exported.formatLabel,
				String(exported.sizeKb),
			]) ?? "",
			ValueState.Success,
		);
	} catch (err) {
		if (!printWindow.closed) printWindow.close();
		this._reportLabelError(err);
	} finally {
		this._isExportingLabel = false;
	}
}

public async onExportLabelHtml(): Promise<void> {
	if (this._isExportingLabel) return;
	this._isExportingLabel = true;
	try {
		const exported = await this._exportShippingLabelHtml();
		if (!exported) return;

		File.save(exported.html, exported.filename, "html", "text/html", "utf-8");
		this._reportLabelStatus(
			exported.bundle.getText("barcode.labelExportReady", [
				exported.formatLabel,
				String(exported.sizeKb),
			]) ?? "",
			ValueState.Success,
		);
	} finally {
		this._isExportingLabel = false;
	}
}

private async _exportShippingLabelHtml(): Promise<ExportedShippingLabel | null> {
	const barcode = this.byId("shippingLabelBarcode") as Barcode | undefined;
	if (!barcode || barcode.isDestroyed()) return null;

	const label: ShippingLabelData = {
		...this._viewModel.getProperty("/label"),
	};
	try {
		const [barcodeDataUrl, bundle] = await Promise.all([
			barcode.exportDataURL({ mimeType: "image/png" }),
			this.getResourceBundle(),
		]);
		if (this._isDisposed() || barcode.isDestroyed()) return null;
		if (!VALID_IMAGE_DATA_URL.test(barcodeDataUrl)) {
			throw new Error(bundle.getText("barcode.labelExportInvalidUrl") ?? "");
		}

		const formatLabel = this._getFormatLabel(bundle, label.format);
		const html = buildShippingLabelHtml(
			label,
			barcodeDataUrl,
			this._readLabelCaptions(bundle, label, formatLabel),
		);
		const sizeKb = Math.max(1, Math.round((barcodeDataUrl.length * 0.75) / 1024));
		const safeSscc = label.sscc.replaceAll(/[^0-9A-Za-z_-]/g, "") || "shipping-label";
		return {
			html,
			filename: `label-${safeSscc}`,
			formatLabel,
			sizeKb,
			bundle,
		};
	} catch (err) {
		this._reportLabelError(err);
		return null;
	}
}
```

See: [`Barcode.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Barcode.view.xml), [`Barcode.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Barcode.controller.ts), [`barcode-label.css`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/css/barcode-label.css).

> [!NOTE] Security and popup handling
> Encode all OData and user-entered fields with `sap/base/security/encodeXML` and validate the exported data URL before building the print HTML. Open the print window synchronously before `await` so popup blockers allow it, and populate it via `DOMParser` + `importNode` instead of `document.write()`. Keep a `sap/ui/core/util/File.save()` download fallback for kiosk browsers that block popups.

## Consumer Tips

- **GS1-128 & SSCC-18**: Pass parenthesized Application Identifiers such as `(00)123456789012345675(10)LOT42` for `GS1_128` or `(00)006141411234567890` for `SSCC18`. `bwip-js` inserts FNC1 separators automatically.
- **Dark mode**: Keep `preserveLightSurface="true"` (default) when users scan barcodes from a screen in `sap_horizon_dark` or High Contrast Black.
- **Forms**: Set `width="100%"` to fill the form cell, or a fixed `width` for a consistent scan size. The default `auto` keeps the natural size, which varies with the content.
- **Unbound OData views**: Use `emptyBehavior="Placeholder"` (default) to show a clear placeholder, or `emptyBehavior="Collapse"` to hide the control until data loads.
