---
status: draft
date: 2026-12-05
issue: 220
note: Initial architecture and design draft following brainstorm; dependency bundling and GS1 AI ergonomics remain open research spikes before implementation.
---

# Barcode Generation & Display (`ui5.misc.util.barcode`): Design

**Tracking issue:** [#220](https://github.com/wridgeu/ui5-lib-misc-util/issues/220)

## Problem

SAP EWM and logistics UI5 applications routinely need to **generate and display** scannable barcodes (handling units, storage bins, SSCC-18, GS1-128 / EAN-128, QR, DataMatrix, Code 128, etc.) from UI state or OData-bound values. Today, `ui5.misc.util.scanner` covers the _input_ side (hardware wedge scanners), while there is no reusable counterpart for _output_:

1. **Tight coupling between encoding and DOM rendering.** Ad-hoc integrations typically call a third-party barcode library directly inside a controller's `onAfterRendering` or embed raw `<canvas>` / `<img>` HTML, losing UI5 data binding, resize/theme lifecycle handling, accessibility, and clean error reporting.
2. **Inconsistent output formats.** Some screens want a responsive UI5 control inside a `FlexBox`, `Table`, or `Dialog`; other flows need a headless Base64 data URL, SVG string, `HTMLCanvasElement`, or `Blob` for `<Image src="...">`, native HTML, downloads, clipboard copy, or print/PDF handoff.
3. **Direct coupling to a single vendor API.** Exposing a third-party library's raw options and symbology names (`bcid`, PostScript flags) leaks upstream breaking changes into every consumer and prevents plugging in specialized renderers (e.g., Zebra or proprietary symbologies) alongside the default encoder.
4. **Real-world warehouse & theming pitfalls.** Dark mode (`sap_horizon_dark`) and High Contrast themes can invert barcodes into unscannable white-on-black patterns or strip quiet zones; unbound OData models start with `""` / `undefined` values that should neither crash rendering nor render unexplained blank rectangles.

## Goals

- **Separate generation from display.** Provide a headless `BarcodeGenerator` service with symmetric output adapters (`SVG`, Base64 `DataURL`, `Canvas`, `Blob`) that can be used standalone or as the engine behind UI5 controls.
- **Follow the Open-Closed Principle for encoders.** Define a small `BarcodeEncoder` provider interface and instance-scoped routing so `bwip-js` ships as the default encoder while consumers can register alternative or symbology-specific encoders without modifying library code.
- **Own the symbology and option contract.** Expose typed, parsable, UI5-validated canonical symbology identifiers (not a 1:1 wrapper around `bwip-js`), while preserving an open extension mechanism for custom-registered encoders.
- **Ship a native, composable UI5 display control (Phase 1).** Author `ui5.misc.util.barcode.Barcode` in TypeScript following `ui5-lib-misc-util` conventions (`@ui5/ts-interface-generator`, `DataType` registration, `sap/base/Log`, component-safe lifecycle, zero module-level mutable state).
- **Design for real-world scannability and predictable states.** Default to a high-contrast light quiet-zone surface across all SAP themes (including dark/HCB) and define an explicit 4-state rendering contract (`Empty`, `Loading`, `Ready`, `Error`).
- **Leave room for a richer composite control (Phase 2).** Keep the atomic `Barcode` control focused so an optional companion control (`BarcodeCard` / `BarcodeViewer`) can compose it with title, value readout, copy/download actions, and a tap-to-enlarge scan dialog.

## Non-goals

- Re-implementing barcode symbology encoding algorithms from scratch (use one established dependency, `bwip-js`, as the default encoder).
- Barcode _scanning_ or camera decoding (hardware scan input is owned by `ui5.misc.util.scanner`).
- Backend print spooling or ZPL printer transport (though a consumer may plug in a custom encoder).
- Cross-module runtime imports between `barcode` and `scanner` (modules must remain independently extractable).

---

## Architecture Overview

The module is organized into three thin layers so neither the headless API nor the UI5 control is coupled to a specific third-party library:

```mermaid
flowchart LR
    Consumer["UI5 XMLView / Controller / Print Helper"]
    Control["Barcode (sap.ui.core.Control)"]
    Card["BarcodeCard (Phase 2, optional)"]
    Generator["BarcodeGenerator (instance-scoped)"]
    Adapters["Output Adapters: toSVG / toDataURL / toCanvas / toBlob"]
    DefaultEnc["BwipJsEncoder (default)"]
    CustomEnc["Custom BarcodeEncoder (e.g. Zebra / specialized)"]

    Card --> Control
    Control --> Generator
    Consumer --> Control
    Consumer --> Generator
    Generator --> Adapters
    Generator --> DefaultEnc
    Generator --> CustomEnc
```

### Module Placement

```text
packages/lib/src/barcode/
  BarcodeSymbology.ts        # Canonical symbology string-literal union + preset constants (type-only module)
  BarcodeEmptyBehavior.ts    # Empty-state behavior enum (type-only module)
  BarcodeRotation.ts         # Rotation enum / DataType (0 | 90 | 180 | 270)
  BarcodeEncoder.ts          # Provider adapter interface + normalized request/option types
  BwipJsEncoder.ts           # Default encoder backed by bwip-js
  BarcodeGenerator.ts        # Instance-scoped encoder registry + SVG/DataURL/Canvas/Blob output API
  Barcode.ts                 # Atomic sap.ui.core.Control
  BarcodeRenderer.ts         # Dedicated renderer (Renderer.extend)
  Barcode.gen.d.ts           # Generated by @ui5/ts-interface-generator
```

Fully-qualified control name: `ui5.misc.util.barcode.Barcode`.

---

## Layer 1: Symbology Contract & Provider Adapter (`BarcodeEncoder`)

### Canonical Symbologies

Symbology identifiers are owned by `ui5.misc.util.barcode` so consumers write type-checked, parsable code that survives underlying library upgrades or encoder swaps.

Built-in logistics and general-purpose presets (covering 1D, GS1, and 2D matrices):

| Canonical ID     | Family     | Typical EWM / Logistics Use                   | Default `bwip-js` mapping |
| ---------------- | ---------- | --------------------------------------------- | ------------------------- |
| `QR`             | 2D         | General URLs, bin labels, mobile handoff      | `qrcode`                  |
| `GS1_QR`         | 2D / GS1   | Structured GS1 data in 2D                     | `gs1qrcode`               |
| `DataMatrix`     | 2D         | Compact part/serial labels                    | `datamatrix`              |
| `GS1_DataMatrix` | 2D / GS1   | Pharma, automotive, EWM serial/batch          | `gs1datamatrix`           |
| `GS1_128`        | 1D / GS1   | Handling units, pallets, EAN-128 / AI strings | `gs1-128`                 |
| `SSCC18`         | 1D / GS1   | 18-digit Serial Shipping Container Code       | `sscc18`                  |
| `Code128`        | 1D         | General warehouse bins, internal IDs          | `code128`                 |
| `Code39`         | 1D         | Legacy alphanumeric industrial labels         | `code39`                  |
| `EAN13`          | 1D         | Retail / GTIN-13                              | `ean13`                   |
| `EAN8`           | 1D         | Compact retail / GTIN-8                       | `ean8`                    |
| `UPCA`           | 1D         | North American retail / GTIN-12               | `upca`                    |
| `ITF14`          | 1D         | Outer cartons / trade units                   | `itf14`                   |
| `PDF417`         | 2D stacked | Shipping manifests, transport labels          | `pdf417`                  |
| `Aztec`          | 2D         | High-density transport / ticket codes         | `azteccode`               |

**UI5 `DataType` registration:**

- Follow the `StackShape` pattern in `packages/lib/src/library.ts`: export preset constants on `thisLib.BarcodeSymbology` and register a `DataType` (`ui5.misc.util.barcode.BarcodeSymbology`) that validates non-empty trimmed identifiers.
- TypeScript types expose a union of the canonical presets plus a branded/open string extension (e.g., `BarcodeSymbologyPreset | (string & {})`) so IDE autocomplete and strict type-checking work for built-in symbologies while allowing custom-registered encoders to introduce new symbology IDs without modifying the library.

### `BarcodeEncoder` Interface

```ts
export interface BarcodeRenderRequest {
	readonly value: string;
	readonly symbology: BarcodeSymbology;
	readonly showText?: boolean;
	readonly scale?: number;
	readonly quietZone?: number;
	readonly rotation?: 0 | 90 | 180 | 270;
	readonly errorCorrectionLevel?: "L" | "M" | "Q" | "H";
	readonly foregroundColor?: string;
	readonly backgroundColor?: string;
	/** Escape hatch for encoder-specific options (namespaced by encoder id). */
	readonly encoderOptions?: Readonly<Record<string, unknown>>;
}

export interface BarcodeEncoder {
	readonly id: string;
	/** Return true if this encoder can handle the requested symbology. */
	supports(symbology: BarcodeSymbology): boolean;
	/** Render crisp vector SVG markup. */
	toSVG(request: BarcodeRenderRequest): Promise<string>;
	/** Render onto a new or caller-supplied HTMLCanvasElement. */
	toCanvas(request: BarcodeRenderRequest, canvas?: HTMLCanvasElement): Promise<HTMLCanvasElement>;
}
```

- All encoding methods are `async` (`Promise`) so lazy-loaded dependencies (e.g., `bwip-js` loaded on first use), Web Workers, or WASM encoders work identically to synchronous encoders.
- Routing order: `BarcodeGenerator` checks registered encoders in registration priority order (custom encoders registered ahead of the default `BwipJsEncoder`, or explicit per-symbology overrides) so a consumer can route e.g. 3 symbologies to `BwipJsEncoder` and 2 to a custom/Zebra encoder.

---

## Layer 2: Headless Generator & Output Adapters (`BarcodeGenerator`)

`BarcodeGenerator` is **instance-scoped** (no mutable module-level singleton, per `CLAUDE.md` FLP lifecycle rules). Consumers can instantiate it in `Component.init()` (exposed via `getOwnerComponent().getBarcodeGenerator()`) or let `Barcode` use a default generator instance when none is supplied.

### Output API

All four output formats are first-class in v1:

| Method                         | Return type                  | Primary use case                                                                                                                      |
| ------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `toSVG(request)`               | `Promise<string>`            | Crisp vector markup for `Barcode` control rendering and scalable layouts                                                              |
| `toDataURL(request, options?)` | `Promise<string>`            | Base64 `data:image/png;base64,...` (default) or `data:image/svg+xml;base64,...` for `<Image src="...">`, native `<img>`, emails, PDFs |
| `toCanvas(request, canvas?)`   | `Promise<HTMLCanvasElement>` | Direct canvas manipulation, print previews, custom overlays                                                                           |
| `toBlob(request, options?)`    | `Promise<Blob>`              | File downloads, `navigator.clipboard.write`, form uploads                                                                             |

- `toDataURL` and `toBlob` derive from `toCanvas` (for raster `image/png` / `image/webp`) or `toSVG` (for `image/svg+xml`) via a small internal output-adapter map, avoiding duplicate encoding logic.
- Invalid inputs or unsupported symbologies throw a typed `BarcodeError` (with `code`: `"EMPTY_VALUE" | "UNSUPPORTED_SYMBOLOGY" | "ENCODING_FAILED" | "ENCODER_LOAD_FAILED"`, `symbology`, and `cause`) and log via `sap/base/Log`.

---

## Layer 3: UI5 Display Controls

### Phase 1: Atomic Control (`ui5.misc.util.barcode.Barcode`)

A `sap.ui.core.Control` designed to sit naturally inside `FlexBox`, `HBox`, `VBox`, `Grid`, `Table` cells, `SimpleForm`, or `Dialog`.

#### Metadata (Proposed)

- **Properties**
  - `value: string` (default `""`) — Value to encode; fully data-bindable.
  - `symbology: ui5.misc.util.barcode.BarcodeSymbology` (default `"Code128"`) — Canonical symbology ID.
  - `width: sap.ui.core.CSSSize` (default `"auto"`) — Outer container width.
  - `height: sap.ui.core.CSSSize` (default `"auto"`) — Outer container height.
  - `showText: boolean` (default `true`) — Display human-readable text below 1D barcodes.
  - `quietZone: int` (default `10`) — Quiet-zone padding (in module units / px) around the symbol.
  - `rotation: ui5.misc.util.barcode.BarcodeRotation` (default `0`) — `0 | 90 | 180 | 270`.
  - `errorCorrectionLevel: string` (default `""`) — Optional 2D EC level (`"L" | "M" | "Q" | "H"`).
  - `emptyBehavior: ui5.misc.util.barcode.BarcodeEmptyBehavior` (default `"Placeholder"`) — Controls visual rendering when `value` is empty/unbound (`"Placeholder" | "Collapse"`).
  - `preserveLightSurface: boolean` (default `true`) — Guarantees dark bars on a light quiet-zone surface even in `sap_horizon_dark` / High Contrast Black so optical and laser scanners can read the screen reliably.
  - `foregroundColor: sap.ui.core.CSSColor` (default `""`) — Optional explicit bar color override.
  - `backgroundColor: sap.ui.core.CSSColor` (default `""`) — Optional explicit background override.
  - `alt: string` (default `""`) — Accessible label (`aria-label`); falls back to `"<symbology>: <value>"`.
- **Events**
  - `rendered` — Fired after successful barcode generation (`{ symbology, value, width, height }`).
  - `error` — Fired when a non-empty `value` fails encoding or the encoder fails to load (`{ code, message, symbology, value }`).
  - `press` — Optional interaction event (e.g., to open a fullscreen scan dialog).
- **Programmatic helpers on the control**
  - `setGenerator(generator: BarcodeGenerator)` / `getGenerator()` — Injects a component-scoped generator with custom encoders.
  - `exportDataURL(mimeType?)` / `exportBlob(mimeType?)` / `exportSVG()` — Convenience delegates to the control's active generator using the control's current properties.

#### Explicit 4-State Rendering Contract

1. **`Empty`** (`value` trimmed is `""` / `undefined` / `null`):
   - Common during initial OData model binding before data arrives.
   - Logged at `Log.debug` (never `Log.error`); does **not** fire `error`.
   - Renders according to `emptyBehavior`: either a subtle, clearly recognizable empty placeholder frame (`"Placeholder"`, default) so missing data is visually obvious without looking broken, or zero-height hidden (`"Collapse"`).
2. **`Loading`** (first render while an async/lazy encoder loads):
   - Preserves `width` / `height` to prevent layout shift and displays a subtle busy/placeholder state.
   - Uses a monotonic render token (`_renderEpoch`) so stale async completions from superseded property updates or torn-down controls (`exit()`) are discarded cleanly.
3. **`Ready`**:
   - Renders crisp inline SVG (with `viewBox` + `preserveAspectRatio="xMidYMid meet"`) inside a scannable quiet-zone frame.
   - Accessible semantics: `role="img"` and `aria-label`.
4. **`Error`** (non-empty `value` rejected by symbology rules or encoder failure):
   - Renders a visible error frame with an accessible message (using SAP Fiori error tokens, `var(--sapErrorBorderColor)`, etc.).
   - Logs via `sap/base/Log.error` and fires the `error` event so host controllers can react if needed.

#### Scannability & SAP Theming

- By default (`preserveLightSurface: true`), the barcode surface uses a crisp light background (`#ffffff`) and high-contrast dark modules (`#000000`) with a subtle theme-aware outer border (`var(--sapField_BorderColor)`), matching smartphone boarding passes and cinema tickets in dark mode.
- Consumers who intentionally want theme-colored or inverted codes can set `preserveLightSurface="false"` and/or explicit `foregroundColor` / `backgroundColor`.
- Respects `onThemeChanged()` without stale computed-style caches.

### Phase 2 (Optional Companion): Composite Control (`BarcodeCard` / `BarcodeViewer`)

Once Phase 1 (`BarcodeGenerator` + `Barcode`) is proven, a higher-level composite control can wrap `Barcode` for richer EWM/operator scenarios:

- Header/title, human-readable value readout, and status badge.
- Built-in action toolbar (copy value, download PNG/SVG, tap-to-enlarge full-contrast scan dialog).
- Custom header/footer aggregations so it stays composable in Fiori views.

---

## Open Research Spikes (Before Implementation)

Two areas require targeted investigation before finalizing this spec to `status: approved`:

### Spike 1: Dependency & UI5 Bundling Strategy (`bwip-js`)

`packages/lib` currently has zero runtime npm dependencies and ships as a single `library-preload.js` built with `@ui5/cli` + `ui5-tooling-transpile`. Full `bwip-js` is ~1.1 MB minified.

Questions to answer:

1. **Peer dependency vs. lazy-loaded library resource:** Can `bwip-js` be declared as a peer dependency (resolved via `ui5-tooling-modules` in consumer apps) and/or shipped as a lazy-loaded resource excluded from `library-preload.js` via `ui5.yaml` / `manifest.json`, with zero manual `<script>` hacks?
2. **Custom builder & consumption impact:** How does each option behave across all supported consumption modes in `docs/getting-started/installation.md` (npm + UI5 CLI, standalone, FLP, `demo-app`, VitePress demo pages)?
3. **Extraction guide impact:** What concrete steps belong in `docs/getting-started/extraction-guide.md` for consumers extracting only `packages/lib/src/barcode/`?

### Spike 2: GS1 AI Ergonomics & `scanner` Overlap

`bwip-js` natively supports parenthesized GS1 Application Identifier notation (e.g. `(00)123456789012345675(10)LOT42` with automatic FNC1 insertion). Meanwhile, `ui5.misc.util.scanner` and its demo showcase already deal with GS1 barcode strings.

Questions to answer:

1. Should `Barcode` / `BarcodeGenerator` expose a first-class GS1 helper or mode (e.g., accepting parenthesized AI strings or a typed AI map `{ "00": "...", "10": "..." }`), or rely on canonical GS1 symbologies (`GS1_128`, `GS1_DataMatrix`, `GS1_QR`) with documented AI formatting?
2. Is there any GS1 parsing/formatting duplication with `scanner` (or the `demo-app` GS1 scanner demo) that should be reconciled, while strictly honoring the library's zero-cross-module-imports rule for individual extractability?

---

## Testing & Verification Plan (When Implemented)

- **Headless unit tests (`packages/lib/test/qunit/barcode/`):**
  - `BarcodeGenerator`: routing across multiple registered encoders, priority/override behavior, all 4 output formats (`toSVG`, `toDataURL`, `toCanvas`, `toBlob`), error codes (`EMPTY_VALUE`, `UNSUPPORTED_SYMBOLOGY`, `ENCODING_FAILED`).
  - `BwipJsEncoder`: canonical symbology mapping and representative logistics symbologies (`QR`, `DataMatrix`, `GS1_128`, `Code128`, `EAN13`, `SSCC18`).
- **Control QUnit tests:**
  - Data binding updates, all 4 visual states (`Empty` placeholder vs. collapse, `Loading` epoch cancellation, `Ready` SVG + ARIA, `Error` state + `error` event), `preserveLightSurface` under dark theme, and clean teardown in `exit()`.
- **Demo-app & Docs:**
  - Interactive demo page in `packages/demo-app` (symbology switcher, live value binding, size/rotation/dark-surface toggles, headless Base64/download preview).
  - Full documentation sync per `CLAUDE.md` (`docs/controls/barcode.md`, `docs/recipes/barcode.md`, `docs/getting-started/installation.md`, `docs/getting-started/extraction-guide.md`, README hubs, VitePress config).
