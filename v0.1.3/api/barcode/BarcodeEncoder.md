# `ui5/misc/util/barcode/BarcodeEncoder`

Source: [`packages/lib/src/barcode/BarcodeEncoder.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/barcode/BarcodeEncoder.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeEncoder)

```ts
import type {
	BarcodeEncoder,
	BarcodeErrorCorrectionLevel,
	BarcodeExportOptions,
	BarcodeMimeType,
	BarcodeRenderRequest
} from "ui5/misc/util/barcode/BarcodeEncoder";
```

#### `BarcodeEncoder` (interface, named export, type-only import, @since 0.1.0)

Provider adapter contract implemented by barcode encoding backends.

Members: `id: string`

Methods:

- `supports(symbology: BarcodeSymbology): boolean` — Returns `true` when this encoder can handle `symbology`.
- `toSVG(request: BarcodeRenderRequest): Promise<string>` — Generates SVG markup for `request`. For display in `Barcode`, use a lowercase `<svg xmlns="http://www.w3.org/2000/svg">` root and static shapes, groups and text with presentation attributes such as `fill`. Headless exports preserve the encoder's markup.
- `toCanvas(request: BarcodeRenderRequest, canvas?: HTMLCanvasElement | undefined): Promise<HTMLCanvasElement>` — Renders `request` onto `canvas` (or a newly created canvas when omitted).

#### `BarcodeErrorCorrectionLevel` (enum, named export, type-only import, @since 0.1.0)

Error correction levels for 2D symbologies that support them (such as QR).

Re-exported from [`ui5/misc/util/barcode/BarcodeErrorCorrectionLevel`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeErrorCorrectionLevel.md).

Use `lib.BarcodeErrorCorrectionLevel` at runtime with `import lib from "ui5/misc/util/library";`.

#### `BarcodeExportOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `BarcodeGenerator.toDataURL()` and `BarcodeGenerator.toBlob()`.

Members: `mimeType?: BarcodeMimeType | undefined`, `quality?: number | undefined`

#### `BarcodeMimeType` (type, named export, type-only import, @since 0.1.0)

Supported MIME types for raster and vector barcode exports.

Values: `image/png`, `image/webp`, `image/svg+xml`

#### `BarcodeRenderRequest` (interface, named export, type-only import, @since 0.1.0)

Normalized, encoder-agnostic input for generating a barcode.

Members: `value: string`, `symbology: BarcodeSymbology`, `showText?: boolean | undefined`, `scale?: number | undefined`, `quietZone?: number | undefined`, `rotation?: BarcodeRotation | undefined`, `errorCorrectionLevel?: BarcodeErrorCorrectionLevel | undefined`, `foregroundColor?: string | undefined`, `backgroundColor?: string | undefined`, `encoderOptions?: Readonly<Record<string, unknown>> | undefined`
