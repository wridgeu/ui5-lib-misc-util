> [Docs](../README.md) › Modules › `barcode`

# barcode

Headless barcode generation (`BarcodeGenerator`, `BarcodeEncoder`, `BwipJsEncoder`) and an atomic UI5 display control (`Barcode`) for 1D, GS1, and 2D logistics symbologies.

API: [`Barcode`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/barcode/Barcode) · [`BarcodeGenerator`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/barcode/BarcodeGenerator) · [`BwipJsEncoder`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/barcode/BwipJsEncoder) · Recipes: [barcode](../recipes/barcode.md)

## Architecture

The barcode module separates **headless encoding** from **UI5 rendering** through the `BarcodeEncoder` adapter interface. Use `BarcodeGenerator` alone for PDFs, print sheets, or canvas exports. Bind `Barcode` in an XMLView for live SVG rendering in the UI.

```mermaid
flowchart TB
  View["XMLView / Controller"]
  Headless["Headless Caller<br/>(PDF, Print, Export)"]

  subgraph Display["UI5 Display Layer"]
    Barcode["Barcode<br/>(sap.ui.core.Control)"]
    Renderer["BarcodeRenderer<br/>(apiVersion: 4)"]
    Dialog["sap.m.Dialog<br/>(nested Barcode)"]
    Barcode -->|"static renderer"| Renderer
    Barcode -.->|"openEnlargeDialog() or click<br/>when Ready & enlargeable"| Dialog
  end

  subgraph Core["Headless Service Layer"]
    Generator["BarcodeGenerator<br/>(instance-scoped)"]
    Adapter["BarcodeEncoder<br/>(BwipJsEncoder or custom)"]
    Runtime["bwip-js/browser<br/>(optional peer)"]
    Generator -->|"resolveEncoder() -> encode"| Adapter
    Adapter -.->|"lazy sap.ui.require<br/>or injected { bwipjs }"| Runtime
  end

  View -->|"properties, events,<br/>setGenerator(), export*()"| Barcode
  Barcode -->|"resolveEncoder / toSVG /<br/>toDataURL / toBlob"| Generator
  Headless -->|"toSVG / toCanvas /<br/>toDataURL / toBlob"| Generator
```

### Key Building Blocks

- **`BarcodeEncoder` (adapter interface)**: Minimal contract (`{ id, supports(symbology), toSVG(request), toCanvas(request, canvas?) }`). It ships with `BwipJsEncoder`, backed by `bwip-js/browser` (lazy-loaded on first encode via `sap.ui.require`, or pre-injected via `new BwipJsEncoder({ bwipjs })`). Apps can plug in custom or symbology-specific encoders without changing calling code.
- **`BarcodeGenerator` (headless service)**: Instance-scoped service with `destroy()` and `isDestroyed()` and no module-level global state. It owns the ordered list of encoders, routes each request to the first matching encoder (`resolveEncoder`), and exposes `toSVG`, `toCanvas`, `toDataURL`, and `toBlob`.
- **`Barcode` & `BarcodeRenderer` (UI5 display control)**: Native `sap.ui.core.Control` with `Empty`, `Loading`, `Ready`, and `Error` states, SVG XSS sanitization, and `exportSVG()` / `exportDataURL()` / `exportBlob()` helpers. It defaults to a light quiet zone across dark and High Contrast SAP themes (`preserveLightSurface`). It supports an `enlargeable` scan dialog (also callable via `openEnlargeDialog()` in `Ready` state) that embeds a nested `Barcode` sharing the active generator. Subclasses can also extend `BarcodeRenderer` hooks (`writeRootAttributes`, `renderSurface`, `renderStatus`).

### Extending & Lifecycle Ownership

```mermaid
flowchart TB
  App["App / Component"]
  Ctrl["Barcode Control"]
  Gen["BarcodeGenerator<br/>(ordered encoders list)"]
  Check{"CustomEncoder<br/>supports(symbology)?"}
  Custom["CustomEncoder<br/>(app extension)"]
  Bwip["BwipJsEncoder<br/>(default encoder)"]
  Iface["BarcodeEncoder<br/>interface"]

  App -->|"new BarcodeGenerator({ encoders })<br/>or registerEncoder(customEnc)"| Gen
  App -.->|"barcode.setGenerator(gen)<br/>(caller owns destroy())"| Ctrl
  Ctrl -->|"encode request"| Gen
  Gen -->|"1. check prepended"| Check
  Check -->|"Yes"| Custom
  Check -->|"No (fall through)"| Bwip
  Custom -.->|"implements"| Iface
  Bwip -.->|"implements"| Iface
```

- **Priority routing**: `generator.registerEncoder(encoder)` prepends by default (`{ prepend: true }`). A custom encoder intercepts its target symbologies first, while other symbologies fall through to `BwipJsEncoder`. Re-registering an encoder with the same `id` removes the existing entry to avoid duplicates. It then inserts the new entry at the front (`prepend: true`, default) or back (`prepend: false`). Pass `new BarcodeGenerator({ encoders: [...] })` to control the exact initial list (for example, to inject a pre-loaded `new BwipJsEncoder({ bwipjs })` or omit `BwipJsEncoder`).
- **Sharing a generator with `Barcode`**: By default, `Barcode` lazily creates an internal `BarcodeGenerator` and destroys it in `exit()`. Because there is no global registry, a standalone generator affects `Barcode` only if you inject it with `barcode.setGenerator(sharedGenerator)` (or register directly on `barcode.getGenerator()`). When injected via `setGenerator()`, `Barcode` does **not** destroy the generator in `exit()`. The caller remains responsible for calling `sharedGenerator.destroy()`.
- **Customizing markup**: Subclass `Barcode` and extend `BarcodeRenderer` to override `writeRootAttributes`, `renderSurface`, or `renderStatus` without duplicating the core control lifecycle.

## Dependency setup

`bwip-js` (`^4.0.0`) is an **optional peer dependency** of `ui5-lib-misc-util`. Apps that do not use `barcode` pay zero bundle cost. If your app uses `BwipJsEncoder` or `Barcode` with the default encoder, install `bwip-js` and `ui5-tooling-modules` (see [Installation](../getting-started/installation.md#optional-peer-dependency-for-barcode)). Alternatively, pass a `bwip-js/browser` runtime to `new BwipJsEncoder({ bwipjs })`.

## Control usage (XMLView)

```xml
<mvc:View
	xmlns:mvc="sap.ui.core.mvc"
	xmlns="sap.m"
	xmlns:barcode="ui5.misc.util.barcode"
>
	<barcode:Barcode
		value="{/handlingUnit}"
		symbology="GS1_128"
		width="18rem"
		height="8rem"
		showText="true"
		preserveLightSurface="true"
		enlargeable="true"
		rendered=".onBarcodeRendered"
		error=".onBarcodeError"
	/>
</mvc:View>
```

## Headless generator usage

```ts
import BarcodeGenerator from "ui5/misc/util/barcode/BarcodeGenerator";

const generator = new BarcodeGenerator();
const pngDataUrl = await generator.toDataURL({
	value: "(00)123456789012345675(10)LOT42",
	symbology: "GS1_128",
	showText: true,
	foregroundColor: "#000000",
	backgroundColor: "#ffffff",
});
```

## Canonical symbologies

Registered as `ui5.misc.util.barcode.BarcodeSymbology` (runtime constants exposed on `ui5/misc/util/library` as `BarcodeSymbology`):

| Preset           | Family     | `bwip-js` `bcid` |
| ---------------- | ---------- | ---------------- |
| `QR`             | 2D         | `qrcode`         |
| `GS1_QR`         | 2D / GS1   | `gs1qrcode`      |
| `DataMatrix`     | 2D         | `datamatrix`     |
| `GS1_DataMatrix` | 2D / GS1   | `gs1datamatrix`  |
| `GS1_128`        | 1D / GS1   | `gs1-128`        |
| `SSCC18`         | 1D / GS1   | `sscc18`         |
| `Code128`        | 1D         | `code128`        |
| `Code39`         | 1D         | `code39`         |
| `EAN13`          | 1D         | `ean13`          |
| `EAN8`           | 1D         | `ean8`           |
| `UPCA`           | 1D         | `upca`           |
| `ITF14`          | 1D         | `itf14`          |
| `PDF417`         | 2D stacked | `pdf417`         |
| `Aztec`          | 2D         | `azteccode`      |

Custom encoders can advertise additional symbology strings. `BwipJsEncoder` also forwards raw lowercase `bwip-js` `bcid` identifiers unless `allowRawBcid: false` is set.

## Visual states & theming

- **`Empty`**: Blank `value` (such as an unbound OData model). Renders a dashed placeholder (`emptyBehavior="Placeholder"`, default) or hides (`emptyBehavior="Collapse"`), logs at `debug`, and does not fire `error`.
- **`Loading`**: Preserves `width` and `height` while async encoding runs. Stale completions are discarded via an internal render epoch.
- **`Ready`**: Mounts the parsed inline `<svg>` with `role="img"`, or `role="button"` and `tabindex="0"` when `enlargeable="true"` or a `press` listener is attached. `preserveLightSurface="true"` (default) paints dark bars on a white surface even in dark and High Contrast Black themes.
- **`Error`**: Non-empty invalid input renders an error frame, logs via `sap/base/Log.error`, and fires `error` with `{ code, message, symbology, value }`.

## Events

| Event      | Cancelable               | Parameters                            | When fired                                                                                                                 |
| ---------- | ------------------------ | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `rendered` | No                       | `{ symbology, value, encoderId }`     | After SVG generation succeeds and the SVG mounts into the DOM                                                              |
| `error`    | No                       | `{ code, message, symbology, value }` | When encoding a non-empty value fails, encoder loading fails, or a custom encoder returns malformed SVG                    |
| `press`    | Yes (`preventDefault()`) | `{}`                                  | On click, Enter, or Space. Calling `event.preventDefault()` cancels the built-in enlarge dialog when `enlargeable="true"`. |

## Property interactions

- Encoding, export, events and enlargement preserve leading and trailing whitespace for nonblank values. The default accessible label trims the displayed value. Use `alt` or `ariaLabelledBy` when padding distinguishes two barcodes.
- For the control's UI5 `CSSColor` properties, use `#RGB`, `#RRGGBB` or opaque comma-separated RGB with the default encoder. Explicit named colors, HSL and partial transparency produce `ENCODING_FAILED`.
- Direct generator requests also accept bare three- or six-digit hex, `#RGBA` or `#RRGGBBAA` with alpha `F` or `FF`, and space-separated RGB. Four or eight digits require the `#` prefix to distinguish CSS alpha from raw encoder formats. RGB channels must be in range (0–255 or 0–100%). Use matching units with commas. Space-separated channels may mix units. Optional decimal alpha must equal 1 or 100%.
- Explicit `foregroundColor` and `backgroundColor` override `preserveLightSurface`. When `preserveLightSurface="false"` and no colors are set, bars use the computed theme text RGB over the container background. Changing a class or inline style on the control or an ancestor refreshes the bars if the text color changes. Bars remain opaque even when text is translucent. Other computed color spaces fall back to black.
- **`emptyBehavior` vs. `value`**: Applies only while `value` is blank (`Empty` state). When `emptyBehavior="Collapse"`, the empty control hides with `display: none` and `aria-hidden="true"` regardless of `width` and `height`.
- **`errorCorrectionLevel` vs. `symbology`**: Applies only to QR symbologies (`QR`, `GS1_QR`). Other symbologies ignore this property.
- **`enlargeable` vs. `press` vs. `tooltip`**: `enlargeable="true"` makes the control interactive (`role="button"`, `tabindex="0"`) and defaults `title` to `"Enlarge barcode"` when `tooltip` is unset. `press` fires first and can call `event.preventDefault()` to suppress the built-in dialog. `enlargeable` is inactive in `Empty`, `Loading`, and `Error` states. For toolbar affordance tips with `openEnlargeDialog()`, see [Recipes: barcode](../recipes/barcode.md).
- **`scale` and `quietZone`**: `scale` must be `> 0` and `quietZone` must be `>= 0`. Invalid values enter `Error` state and fire `error` with `code: "ENCODING_FAILED"`.

## CSS custom properties

- `--ui5MiscUtilBarcode-padding` (default `0.5rem`)
- `--ui5MiscUtilBarcode-borderRadius` (default `var(--sapElement_BorderCornerRadius)`)
- `--ui5MiscUtilBarcode-borderColor` (default `var(--sapField_BorderColor)`)
- `--ui5MiscUtilBarcode-surfaceBg` (default `#fff`)
- `--ui5MiscUtilBarcode-minWidth` (default `8rem`)
- `--ui5MiscUtilBarcode-minHeight` (default `3.5rem`)

The stylesheet respects `@media (prefers-reduced-motion: reduce)`, `html[data-sap-ui-animation="off"]`, `html[data-sap-ui-animation-mode="none"|"minimal"]`, `@media (hover: hover)`, and `@media (forced-colors: active)` (preserving the scannable light quiet-zone surface with `forced-color-adjust: none` when `preserveLightSurface="true"`).
