# `ui5/misc/util/barcode/BwipJsEncoder`

Source: [`packages/lib/src/barcode/BwipJsEncoder.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/barcode/BwipJsEncoder.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BwipJsEncoder)

```ts
import BwipJsEncoder, {
	type BwipJsEncoderOptions,
	type BwipJsRenderOptions,
	type BwipJsRuntime
} from "ui5/misc/util/barcode/BwipJsEncoder";
```

#### `BwipJsEncoder` (class, default export, @since 0.1.0)

Default `BarcodeEncoder` backed by `bwip-js/browser`.

Implements: [`BarcodeEncoder`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeEncoder.md)

Constructor: `new BwipJsEncoder(options?: BwipJsEncoderOptions | undefined): BwipJsEncoder`

Members: `id: "bwip-js"`

Methods:

- `resolveBcid(symbology: BarcodeSymbology): string | undefined` — Resolves a canonical `BarcodeSymbology` to its `bwip-js` `bcid`, or returns `undefined` when unsupported.
- `supports(symbology: BarcodeSymbology): boolean` — Checks preset or raw ID syntax without loading bwip-js. The runtime can still reject the ID.
- `toSVG(request: BarcodeRenderRequest): Promise<string>` — Encodes the request as SVG, loading the browser runtime on first use.
- `toCanvas(request: BarcodeRenderRequest, canvas?: HTMLCanvasElement | undefined): Promise<HTMLCanvasElement>` — Renders into the given canvas, or creates one in the current document.

#### `BwipJsEncoderOptions` (interface, named export, type-only import, @since 0.1.0)

Configuration options for `BwipJsEncoder`.

Members: `bwipjs?: BwipJsRuntime | undefined`, `allowRawBcid?: boolean | undefined`

#### `BwipJsRenderOptions` (interface, named export, type-only import, @since 0.1.0)

Minimal render options shape accepted by `bwip-js/browser`.

Members: `bcid: string`, `text: string`

#### `BwipJsRuntime` (interface, named export, type-only import, @since 0.1.0)

Minimal runtime surface of `bwip-js/browser` consumed by `BwipJsEncoder`.

Methods:

- `toSVG(options: BwipJsRenderOptions): string` — Encodes the payload and returns an SVG document as text.
- `toCanvas(canvas: HTMLCanvasElement, options: BwipJsRenderOptions): HTMLCanvasElement | OffscreenCanvas` — Draws into the supplied canvas and returns the rendered surface.
