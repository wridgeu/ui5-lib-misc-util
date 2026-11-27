> [Docs](../README.md) › Modules › `scanner`

# scanner

> API reference below. For consumer recipes (pass-through, parser callback, clear-on-submit, subclass override, composing the shipped parser utilities) see [Recipes: scanner](../recipes/scanner.md).

> **Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first.** It is the SAP-standard go-to control for barcode scanning and is the right default for most apps. `ScannerInput` is _not_ a barcode detector: it does no camera, image, or hardware decoding work. It is a plain input field for HID-keyboard scanners (e.g. Zebra USB/Bluetooth devices) that emit the scanned value followed by Enter. Reach for it only when the standard control does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.

A `sap.m.InputBase` subclass tailored for barcode-scanner workflows. Scanners typically emit the scanned content followed by an Enter keypress; `ScannerInput` converts that gesture into a `submit` event, exposes a pluggable parser for normalizing the scanned value, disables the browser's native autocomplete dropdown by default, and optionally clears the field after submit for rapid repeat scans.

## Properties

| Property                    | Type               | Default  | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------- | ------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                      | `sap.m.InputType`  | `"Text"` | HTML input type. Non-`Text` modes (`Number`, `Email`, `Tel`, `Url`) impose DOM-level filtering that can reject valid barcode content before the `parser` runs. Use the `parser` for normalization instead of narrowing here.                                                                                                                                                                                                                                                                                                                                                                                        |
| `enableBrowserAutoComplete` | `boolean`          | `false`  | When `true`, the browser's native autocomplete / history dropdown is allowed on the underlying input. Default `false` keeps the dropdown out of scanner workflows.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `clearOnSubmit`             | `boolean`          | `false`  | When `true`, the control's value is cleared after the `submit` event fires so the next scan starts empty. Cleared via `setValue("")`; two-way bindings are notified.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `parser`                    | `function \| null` | `null`   | `(rawValue: string) => string`. Optional parser invoked on Enter. Returns the string to set on the control before the `submit` event fires. `null` is pass-through. Non-string return or thrown error falls back to the raw value with a log line.                                                                                                                                                                                                                                                                                                                                                                  |
| `debounceMs`                | `int`              | `0`      | Debounce window in milliseconds. When `> 0`, consecutive Enter gestures inside the window collapse into a single trailing `submit` (last value wins). `0` disables the feature; every Enter fires synchronously. With `debounceMs > 0` the `parser` runs once, on the last Enter's value, together with the trailing `submit`, so the field keeps the unparsed value inside the window. Because `clearOnSubmit` also waits for the trailing `submit`, only combine `debounceMs > 0` with `clearOnSubmit="true"` for duplicate-Enter / key-bounce suppression — not rapid distinct scans arriving within the window. |

Inherited properties (`value`, `placeholder`, `enabled`, `editable`, `valueState`, `valueStateText`, `width`, `textAlign`, `textDirection`, `required`, `name`), the inherited `change` event, and the `ariaLabelledBy` association come from [`sap.m.InputBase`](https://sdk.openui5.org/api/sap.m.InputBase) and behave unchanged.

## Events

| Event    | Parameters                          | Description                                                                                                                                                                   |
| -------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `submit` | `value: string`, `rawValue: string` | Fired on Enter when the control is enabled and editable. `value` is the post-parse string; `rawValue` is the pre-parse input content (useful for audit logs and diagnostics). |

## Extension points

Two ways to customize the Enter-time transformation:

1. **`parser` property** (view-level): assign a function with signature `(rawValue: string) => string`. Primary path for app code and for parsers that vary per usage site.
2. **`parse()` method override** (subclass): override the protected `parse(rawValue: string): string` method in a TypeScript subclass for domain-named controls that ship a fixed transformation.

Precedence: when `parser` is a function, it runs and the method is skipped. When `parser` is `null` (default), the method runs. Both paths share the same error handling: a non-string return logs a warning and uses the raw value; a thrown error logs an error and uses the raw value.

## Renderer

`ScannerInputRenderer` extends `sap.m.InputBaseRenderer` and overrides only `writeInnerAttributes` to mirror `sap.m.InputRenderer`'s pattern for `type` (lowercased) and conditional `autocomplete="off"`. It ships as a standalone module (`ui5/misc/util/scanner/ScannerInputRenderer`) so subclasses can reuse it via `static readonly renderer = ScannerInputRenderer;`. Accessibility output is inherited unchanged from the base renderer (`aria-invalid` / `aria-errormessage`, `aria-labelledby`, `aria-describedby`; disabled and read-only are conveyed by the native `disabled` / `readonly` attributes).

## Parser utilities

Small helpers for composing common scanner parsers. Import from `ui5/misc/util/scanner/parsers`.

| Utility             | Signature                                                                     | Description                                                                                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stripLeadingZeros` | `(raw: string) => string`                                                     | Strips leading `0` characters. `""` stays `""`; `"0"` and `"0000"` collapse to `"0"`; `"00012"` becomes `"12"`.                                                                                    |
| `padLeadingZeros`   | `(raw: string, width: number) => string`                                      | Left-pads with `0` to the given width. Never truncates: an input already at or above `width` is returned unchanged. Negative, zero, or non-integer `width` is treated as misuse and returns `raw`. |
| `compose`           | `(...parsers: ReadonlyArray<(v: string) => string>) => (v: string) => string` | Composes parsers left-to-right into a single parser. Empty `compose()` returns an identity function.                                                                                               |

Examples:

```typescript
import { compose, stripLeadingZeros, padLeadingZeros } from "ui5/misc/util/scanner/parsers";

// Strip leading zeros from inbound scans ("00000012" -> "12").
parser: stripLeadingZeros;

// Left-pad scans to 20 characters before firing submit.
parser: (raw) => padLeadingZeros(raw, 20);

// Extract digits and strip zeros via composition.
parser: compose((v) => v.replace(/\D/g, ""), stripLeadingZeros);
```

The library deliberately ships no domain-specific parsers (material numbers, handling units, EAN validators, etc.). Consumers encode their own policy in `parser` / `parse()` and compose the shipped primitives as needed.
