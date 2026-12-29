# barcode

Headless barcode generation (`BarcodeGenerator`, `BarcodeEncoder`, `BwipJsEncoder`) and an atomic UI5 display control (`Barcode`) for 1D, GS1, and 2D logistics symbologies.

API: [`Barcode`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/Barcode.md) · [`BarcodeGenerator`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeGenerator.md) · [`BwipJsEncoder`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BwipJsEncoder.md) · Recipes: [barcode](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/barcode.md)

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

- **`BarcodeEncoder` (adapter interface)**: Minimal contract (`{ id, supports(symbology), toSVG(request), toCanvas(request, canvas?) }`). It ships with `BwipJsEncoder`, backed by `bwip-js/browser` (lazy-loaded on first encode via `sap.ui.require`, or pre-injected via `new BwipJsEncoder({ bwipjs })`).
- **`BarcodeGenerator` (headless service)**: Instance-scoped service with `destroy()` and `isDestroyed()` and no module-level global state. It owns the ordered list of encoders, routes each request to the first matching encoder (`resolveEncoder`), and exposes `toSVG`, `toCanvas`, `toDataURL`, and `toBlob`.
- **`Barcode` & `BarcodeRenderer` (UI5 display control)**: Native `sap.ui.core.Control` with `Empty`, `Loading`, `Ready`, and `Error` states, static SVG rendering, and `exportSVG()` / `exportDataURL()` / `exportBlob()` helpers. It defaults to a light quiet zone across dark and High Contrast SAP themes (`preserveLightSurface`). It supports an `enlargeable` scan dialog (also callable via `openEnlargeDialog()` in `Ready` state) that embeds a nested `Barcode` sharing the active generator.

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

- **Priority routing**: `generator.registerEncoder(encoder)` inserts at the front by default (`prepend: false` appends). A custom encoder therefore handles its symbologies first, and others fall through to `BwipJsEncoder`. Registering an encoder with an existing `id` removes the old entry first. Pass `new BarcodeGenerator({ encoders: [...] })` to set the exact initial list, for example to inject a pre-loaded `new BwipJsEncoder({ bwipjs })` or omit `BwipJsEncoder`.
- **Sharing a generator with `Barcode`**: By default, `Barcode` lazily creates its own `BarcodeGenerator` and destroys it in `exit()`. There is no global registry: inject a shared generator with `barcode.setGenerator(sharedGenerator)`, or register encoders on `barcode.getGenerator()`. `Barcode` does **not** destroy an injected generator, so the caller must call `sharedGenerator.destroy()`.
- **Customizing markup**: Subclass `Barcode` and extend `BarcodeRenderer` to override `writeRootAttributes`, `renderSurface`, or `renderStatus` without duplicating the core control lifecycle.

## Dependency setup

`bwip-js` (`^4.0.0`) is an **optional peer dependency** of `ui5-lib-misc-util`. Apps that do not use `barcode` pay zero bundle cost. If your app uses `BwipJsEncoder` or `Barcode` with the default encoder, install `bwip-js` and `ui5-tooling-modules` (see [Installation](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/installation.md#optional-peer-dependency-for-barcode)). Alternatively, pass a `bwip-js/browser` runtime to `new BwipJsEncoder({ bwipjs })`.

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

- **`Empty`** shows a dashed placeholder for blank values without firing `error`. Set `emptyBehavior="Collapse"` to hide the control instead.
- **`Loading`** keeps the configured dimensions while encoding. Only the latest request can update the barcode.
- **`Ready`** displays the SVG. Custom encoders must return a lowercase `<svg xmlns="http://www.w3.org/2000/svg">` root. Use static shapes, groups and text with SVG presentation attributes such as `fill` and `stroke`. The control omits links, inline styles, focus targets and embedded resources. `exportSVG()` returns the original encoder output, so use trusted encoders. The control has `role="img"` unless it has a `press` listener or `enlargeable="true"`, in which case it becomes a keyboard-accessible button.
- **`Error`** shows the error message and fires `error` once for the failed request. Changing the theme or width leaves the error in place. Correct the data or encoding options to retry.

## Events

| Event      | Cancelable               | Parameters                            | When fired                                                                                                    |
| ---------- | ------------------------ | ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `rendered` | No                       | `{ symbology, value, encoderId }`     | After SVG generation succeeds and the SVG mounts into the DOM                                                 |
| `error`    | No                       | `{ code, message, symbology, value }` | When encoding a non-empty value fails, encoder loading fails, or a custom encoder returns malformed SVG       |
| `press`    | Yes (`preventDefault()`) | `{}`                                  | Once per click, tap or keypress (Enter or Space). Call `event.preventDefault()` to cancel the enlarge dialog. |

## Property interactions

### Accessible name

- **Own text:** `alt`, or by default the symbology and value ("Code128 barcode: 4711"). In the `Error` state, it is the error message.
- **External labels:** `ariaLabelledBy`, `<Label labelFor>` and form labels come before the own text and do not replace it. A barcode labeled "SSCC" reads "SSCC Code128 barcode: 4711".
- **Whitespace:** The default text trims the value, so `" A "` and `"A"` sound the same. Use `alt` when padding matters. Encoding, export, events and enlargement preserve spaces and tabs around nonblank values.

### Forms

`Barcode` implements `sap.ui.core.IFormContent`, which `ColumnLayout` requires. A form stretches fields with an empty or `auto` width to 100%. `Barcode` opts out, so `width="auto"` (default) keeps its natural size. An explicit `width` still applies.

### Colors

By default, the control draws black bars on white, even in dark themes. With `preserveLightSurface="false"`, it uses the computed text color over the container background. Changes to a class or inline style on the control or an ancestor refresh the bars when the text color changes. The bars stay opaque. Computed colors outside `rgb()` and `rgba()` fall back to black.

Explicit `foregroundColor` and `backgroundColor` override their respective defaults. The default encoder accepts these formats.

| Input                                         | Supported examples                                            |
| --------------------------------------------- | ------------------------------------------------------------- |
| UI5 control properties                        | `#123`, `#112233`, `rgb(17, 34, 51)`, `rgba(17, 34, 51, 1)`   |
| Additional formats for direct generator calls | `123`, `112233`, `#123F`, `#112233FF`, `rgb(17 34 51 / 100%)` |

RGB channels must be in range (0–255 or 0–100%). Comma-separated channels must use the same units. Space-separated channels can mix units. Alpha must be fully opaque (1 or 100%). Four- and eight-digit hex values require a leading `#`. The encoder reports `ENCODING_FAILED` for named colors, HSL and partial transparency.

### Display and encoding options

- `errorCorrectionLevel` applies only to `QR` and `GS1_QR`.
- With `enlargeable="true"`, activating a ready barcode opens the enlarge dialog. The default tooltip is “Enlarge barcode”. For a separate toolbar button, see [Open the dialog from a toolbar](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/barcode.md).
- Set `scale` above zero and `quietZone` to zero or greater. Invalid values trigger `ENCODING_FAILED`.

## CSS custom properties

- `--ui5MiscUtilBarcode-padding` (default `0.5rem`)
- `--ui5MiscUtilBarcode-borderRadius` (default `var(--sapElement_BorderCornerRadius)`)
- `--ui5MiscUtilBarcode-borderColor` (default `var(--sapField_BorderColor)`)
- `--ui5MiscUtilBarcode-surfaceBg` (default `#fff`)
- `--ui5MiscUtilBarcode-minWidth` (default `8rem`)
- `--ui5MiscUtilBarcode-minHeight` (default `3.5rem`)

The stylesheet respects `@media (prefers-reduced-motion: reduce)`, `html[data-sap-ui-animation="off"]`, `html[data-sap-ui-animation-mode="none"|"minimal"]`, `@media (hover: hover)`, and `@media (forced-colors: active)` (preserving the scannable light quiet-zone surface with `forced-color-adjust: none` when `preserveLightSurface="true"`).
