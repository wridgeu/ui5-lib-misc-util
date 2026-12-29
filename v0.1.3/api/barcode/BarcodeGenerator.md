# `ui5/misc/util/barcode/BarcodeGenerator`

Source: [`packages/lib/src/barcode/BarcodeGenerator.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/barcode/BarcodeGenerator.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/barcode/BarcodeGenerator)

```ts
import BarcodeGenerator, {
	type BarcodeGeneratorOptions,
	type RegisterEncoderOptions
} from "ui5/misc/util/barcode/BarcodeGenerator";
```

#### `BarcodeGenerator` (class, default export, @since 0.1.0)

Headless, instance-scoped barcode generator and output-adapter service.

Constructor: `new BarcodeGenerator(options?: BarcodeGeneratorOptions | undefined): BarcodeGenerator`

Methods:

- `registerEncoder(encoder: BarcodeEncoder, options?: RegisterEncoderOptions | undefined): void` — Registers a `BarcodeEncoder`. Replaces any existing encoder with the same `id`. By default (`prepend: true`), the new encoder takes priority over earlier encoders so custom symbology renderers override the default.
- `unregisterEncoder(id: string): boolean` — Removes the encoder with the given `id`. Returns `true` if one was removed.
- `getEncoders(): readonly BarcodeEncoder[]` — Returns a shallow snapshot of the registered encoders in priority order.
- `supports(symbology: BarcodeSymbology): boolean` — Returns `true` if any registered encoder supports `symbology`.
- `resolveEncoder(symbology: BarcodeSymbology): BarcodeEncoder | undefined` — Returns the first registered `BarcodeEncoder` that handles `symbology`, or `undefined` if none matches (or the generator is destroyed).
- `toSVG(request: BarcodeRenderRequest): Promise<string>` — Generates crisp vector SVG markup for `request`.
- `toCanvas(request: BarcodeRenderRequest, canvas?: HTMLCanvasElement | undefined): Promise<HTMLCanvasElement>` — Renders `request` onto `canvas` (or a newly created canvas when omitted).
- `toDataURL(request: BarcodeRenderRequest, options?: BarcodeExportOptions | undefined): Promise<string>` — Generates a Base64 data URL (`data:image/png;base64,...` by default, or `data:image/webp;base64,...` / `data:image/svg+xml;base64,...`).
- `toBlob(request: BarcodeRenderRequest, options?: BarcodeExportOptions | undefined): Promise<Blob>` — Generates a `Blob` (`image/png` by default, or `image/webp` / `image/svg+xml`) suitable for file downloads or clipboard writes.
- `isDestroyed(): boolean` — Returns `true` after `destroy()` has been called.
- `destroy(): void` — Releases encoders. Pending encodes and exports discard late results with `GENERATOR_DESTROYED`.

#### `BarcodeGeneratorOptions` (interface, named export, type-only import, @since 0.1.0)

Construction options for `BarcodeGenerator`.

Members: `encoders?: readonly BarcodeEncoder[] | undefined`

#### `RegisterEncoderOptions` (interface, named export, type-only import, @since 0.1.0)

Registration options for `BarcodeGenerator.registerEncoder()`.

Members: `prepend?: boolean | undefined`
