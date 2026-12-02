> [Docs](../README.md) › Modules › `scanner`

# scanner

> Narrative guide below. Full generated API reference (properties, events, methods, parser utilities): [`ScannerInput`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/scanner/ScannerInput) · [`parsers`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/scanner/parsers). For consumer recipes (pass-through, parser callback, clear-on-submit, subclass override, composing the shipped parser utilities) see [Recipes: scanner](../recipes/scanner.md).

> [!TIP]
> Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first. It is the SAP-standard go-to control for barcode scanning and is the right default for most apps. `ScannerInput` is _not_ a barcode detector: it does no camera, image, or hardware decoding work. It is a plain input field for HID-keyboard scanners (e.g. Zebra USB/Bluetooth devices) that emit the scanned value followed by <kbd>Enter</kbd>. Reach for it only when the standard control does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.

A `sap.m.InputBase` subclass tailored for barcode-scanner workflows. Scanners typically emit the scanned content followed by an <kbd>Enter</kbd> keypress; `ScannerInput` converts that gesture into a `submit` event, exposes a pluggable parser for normalizing the scanned value, disables the browser's native autocomplete dropdown by default, and optionally clears the field after submit for rapid repeat scans.

Inherited properties (`value`, `placeholder`, `enabled`, `editable`, `valueState`, `valueStateText`, `width`, `textAlign`, `textDirection`, `required`, `name`), the inherited `change` event, and the `ariaLabelledBy` association come from [`sap.m.InputBase`](https://sdk.openui5.org/api/sap.m.InputBase) and behave unchanged.

## Extension points

Two ways to customize the Enter-time transformation:

1. **`parser` property** (view-level): assign a function with signature `(rawValue: string) => string`. Primary path for app code and for parsers that vary per usage site.
2. **`parse()` method override** (subclass): override the protected `parse(rawValue: string): string` method in a TypeScript subclass for domain-named controls that ship a fixed transformation.

Precedence: when `parser` is a function, it runs and the method is skipped. When `parser` is `null` (default), the method runs. Both paths share the same error handling: a non-string return logs a warning and fires `parserError`; a thrown error logs an error and fires `parserError`. By default (`cancelOnParseError="false"`), `submit` still fires with `rawValue`; set `cancelOnParseError="true"` to suppress `submit` and `clearOnSubmit` on invalid scans.

## Shopfloor HID ergonomics

- **Virtual keyboard suppression:** set `inputMode="none"` on Zebra/Honeywell handhelds and rugged tablets using HID or DataWedge keystroke output so focusing `ScannerInput` does not pop up the soft keyboard. `ScannerInputRenderer` also writes `spellcheck="false"` onto the inner `<input>`.
- **Debounce modes (`debounceMs` + `debounceMode`):**
  - `Trailing` (default): collapses <kbd>Enter</kbd> presses within `debounceMs` into one trailing `submit` and defers `clearOnSubmit`.
  - `Leading`: submits (and clears) immediately on the first <kbd>Enter</kbd>, then ignores all <kbd>Enter</kbd> presses for `debounceMs` (still clearing on suppressed <kbd>Enter</kbd> presses when `clearOnSubmit="true"` so subsequent HID scans never concatenate). Use `Leading` when a scanner profile emits a hardware double-<kbd>Enter</kbd> (`\r\r`).
  - `Dedupe`: submits (and clears) immediately on <kbd>Enter</kbd>, suppressing only repeat scans with the same `rawValue` within `debounceMs` (and clearing on suppressed repeats when `clearOnSubmit="true"`) while letting distinct rapid scans through immediately. Use `Dedupe` for accidental double-scans of the same barcode (a trailing empty `\r` after `clearOnSubmit` has a different `rawValue` and is not suppressed by `Dedupe`).

## Renderer

`ScannerInputRenderer` extends `sap.m.InputBaseRenderer` and overrides only `writeInnerAttributes` to mirror `sap.m.InputRenderer`'s pattern for `type` (lowercased), conditional `autocomplete="off"`, `spellcheck="false"`, and optional `inputmode`. It ships as a standalone module (`ui5/misc/util/scanner/ScannerInputRenderer`) so subclasses can reuse it via `static readonly renderer = ScannerInputRenderer;`. Accessibility output is inherited unchanged from the base renderer (`aria-invalid` / `aria-errormessage`, `aria-labelledby`, `aria-describedby`; disabled and read-only are conveyed by the native `disabled` / `readonly` attributes).

## Parser utilities

Small helpers for composing common scanner parsers (`stripLeadingZeros`, `padLeadingZeros`, `alphaInput`, `compose`). Import from `ui5/misc/util/scanner/parsers`; see the generated [`parsers` API reference](https://wridgeu.github.io/ui5-lib-misc-util/next/api/scanner/parsers) for full signatures.

Examples:

```typescript
import {
	alphaInput,
	compose,
	stripLeadingZeros,
	padLeadingZeros,
} from "ui5/misc/util/scanner/parsers";

// Strip leading zeros from inbound scans ("00000012" -> "12").
parser: stripLeadingZeros;

// SAP ALPHA conversion: zero-pad purely numeric scans ("123" -> "000000000000000123", "MAT-01" -> "MAT-01").
parser: (raw) => alphaInput(raw, 18);

// Left-pad scans to 20 characters unconditionally before firing submit.
parser: (raw) => padLeadingZeros(raw, 20);

// Extract digits and strip zeros via composition.
parser: compose((v) => v.replace(/\D/g, ""), stripLeadingZeros);
```

The library deliberately ships no domain-specific parsers (material numbers, handling units, EAN validators, etc.). Consumers encode their own policy in `parser` / `parse()` and compose the shipped primitives as needed.
