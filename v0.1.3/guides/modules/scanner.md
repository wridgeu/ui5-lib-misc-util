# scanner

> [!TIP]
> Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first. It is the SAP-standard control for barcode scanning and the right default for most apps. `ScannerInput` is _not_ a barcode detector: it performs no camera, image, or hardware decoding. It is a plain input field for HID-keyboard scanners (such as Zebra USB/Bluetooth devices) that emit the scanned value followed by <kbd>Enter</kbd>. Use it only when the standard control does not fit, such as desktop or kiosk scenarios with a hand scanner.

A `sap.m.InputBase` subclass built for barcode-scanner workflows. Scanners typically emit the scanned content followed by an <kbd>Enter</kbd> keypress. `ScannerInput` converts that gesture into a `submit` event and exposes a pluggable parser to normalize the scanned value. It also disables the browser's native autocomplete dropdown by default and optionally clears the field after submit for rapid repeat scans.

API: [`ScannerInput`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/scanner/ScannerInput.md) · [`parsers`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/scanner/parsers.md) · Recipes: [scanner](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/scanner.md)

Inherited properties (`value`, `placeholder`, `enabled`, `editable`, `valueState`, `valueStateText`, `width`, `textAlign`, `textDirection`, `required`, `name`), the inherited `change` event (blur-triggered, with Enter-triggered `change` respecting the [busy guard](#busy-guard)), and the `ariaLabelledBy` association come from [`sap.m.InputBase`](https://sdk.openui5.org/api/sap.m.InputBase).

- **Text composition:** Enter accepts an input method editor (IME) candidate without submitting a scan or replacing a pending trailing submission.
- **Submit payload:** Read `value` and `rawValue` from the event. A delayed submission reports the parsed and original scan while preserving newer input in the field.
- **Inherited `change` event:** Fires synchronously inside `InputBase.onsapenter` before parsing and debouncing. It is un-debounced, carries `rawValue`, and still fires when `cancelOnParseError="true"` cancels `submit`.
- **Empty & validation state:** Submitting an empty string (`""`), `required="true"`, or `valueState="Error"` does **not** block `submit`. Handle business validation in `parser` (with `cancelOnParseError="true"`) or in the `submit` listener.
- **`clearOnSubmit="true"`** clears the field with `setValue("")` after `submit` if it still contains the submitted value. A different value entered during the debounce window or set by a `submit` listener stays in the field.
- **Input `type`:** Defaults to `Text`. Non-`Text` modes (`Number`, `Email`, `Tel`, `Url`) impose browser DOM-level filtering that can strip or reject valid barcode characters before `parser` runs. Keep `type="Text"` and normalize in `parser`.

## Extension points

Two ways to customize the Enter-time transformation:

1. **`parser` property** (view-level): Assign a function with signature `(rawValue: string) => string`. Use this primary path for app code and for parsers that vary per usage site.
    - **XML `parser=".onParse"` unbound `this` caveat:** UI5 resolves a dot-prefixed property value as a plain function reference, not a bound event handler, so `this` is `undefined`. Use a pure function (no `this` access) or an arrow-function class property (`public onParse = (raw: string): string => ...`) when controller state is needed.
2. **`parse()` method override** (subclass): Override the protected `parse(rawValue: string): string` method in a TypeScript subclass for domain-named controls with a fixed transformation. Subclasses **must** re-declare `static readonly renderer = ScannerInputRenderer;` so UI5 reuses `ScannerInputRenderer` instead of looking up a non-existent subclass renderer.

- **Precedence:** When `parser` is a function, it runs and `parse()` is skipped. When `parser` is `null` (default), `parse()` runs.
- **Parse errors:** Non-string returns log a warning, and thrown errors log an error. Both fire `parserError` (named `parserError` rather than `parseError` to avoid colliding with `ManagedObject`'s built-in binding `parseError` event). By default (`cancelOnParseError="false"`), `submit` still fires with `rawValue` unless a `parserError` listener calls `event.preventDefault()`. Set `cancelOnParseError="true"` to suppress `submit` and `clearOnSubmit` unconditionally on invalid scans. The inherited `change` event still fires with `rawValue`. Under `Leading` and `Dedupe` debounce modes, a cancelled parse does **not** start the suppression window so an immediate retry is not blocked.

## Shopfloor HID ergonomics

### Virtual keyboard suppression

Set `inputMode="none"` on Zebra/Honeywell handhelds and rugged tablets using HID or DataWedge keystroke output so focusing `ScannerInput` does not pop up the soft keyboard. `ScannerInputRenderer` also writes `spellcheck="false"` onto the inner `<input>`.

### Busy guard

`ScannerInput` suppresses `submit` (plus Enter-triggered `change` via `onsapenter` and pending `Trailing` commits) whenever any of these apply:

- **Control state:** `enabled="false"` or `editable="false"`.
- **DOM / modal blockers:** inside an `inert` subtree (including through a Web Component slot), covered by a modal block layer (`.sapUiBLy`, such as an open modal popup or global `BusyIndicator`), or wrapped by a UI5 control that is `busy` / `blocked` over the section containing the input.

Key details:

- **Rendered-DOM walk:** The check walks the rendered DOM rather than `getParent()`. A `ScannerInput` in a dependent `Dialog`/`Popover` (`#sap-ui-static`), a `Page` subheader under `contentOnlyBusy`, or a list header toolbar while items load still submits. One inside a busy `ComponentContainer` does not.
- **Standard busy delay:** Because UI5's `busyIndicatorDelay` defaults to `1000 ms`, the DOM block layer is not mounted immediately on `setBusy(true)`. Guarding at the control level lets you keep UI5's default delay on enclosing panels/pages instead of forcing `busyIndicatorDelay="0"`.
- **Held Enter:** Holding <kbd>Enter</kbd> submits once. Browser key repeats leave a pending `Trailing` submission and its timer untouched.
- **New scans:** A fresh <kbd>Enter</kbd> cancels the previous pending submission even when a busy or read-only input blocks the new scan.

### Debounce modes

Configure `debounceMs` together with `debounceMode`. At runtime, import the enum object from the library module (`import { DebounceMode } from "ui5/misc/util/library"`), not from `ui5/misc/util/scanner/DebounceMode` (which is type-only).

| Mode                  | When `submit` fires        | Suppressed during `debounceMs`                                          | Best for                                                                  |
| :-------------------- | :------------------------- | :---------------------------------------------------------------------- | :------------------------------------------------------------------------ |
| `Leading` _(default)_ | Immediately on first Enter | All subsequent <kbd>Enter</kbd> presses                                 | Hardware double-<kbd>Enter</kbd> (`\r\r`) scanner profiles                |
| `Trailing`            | Once, after quiet window   | Earlier <kbd>Enter</kbd> presses (defers clear)                         | Burst keystrokes that should coalesce into one submit                     |
| `Dedupe`              | Immediately on Enter       | Only repeats matching the previous `rawValue` or committed parsed value | Accidental double-scans of the same barcode (distinct scans pass at once) |

When `clearOnSubmit="true"`, `Leading` and `Dedupe` still clear the input on suppressed <kbd>Enter</kbd> presses so subsequent HID scans never concatenate. Under `Leading` and `Dedupe`, a parse failure cancelled by `cancelOnParseError="true"` or `event.preventDefault()` does not start the suppression window, so an immediate retry is accepted. A trailing empty `\r` after `clearOnSubmit` has a different `rawValue` (`""`) and is **not** suppressed by `Dedupe`. Use `Leading` for hardware `\r\r`.

## Renderer

`ScannerInputRenderer` extends `sap.m.InputBaseRenderer` and overrides only `writeInnerAttributes`. It mirrors `sap.m.InputRenderer`'s pattern for `type` (lowercased), `step="any"` (when `type === InputType.Number`), conditional `autocomplete="off"`, `spellcheck="false"`, and optional `inputmode`. It ships as a standalone module (`ui5/misc/util/scanner/ScannerInputRenderer`) so subclasses can reuse it via `static readonly renderer = ScannerInputRenderer;`. Accessibility output is inherited unchanged from the base renderer (`aria-invalid` / `aria-errormessage`, `aria-labelledby`, `aria-describedby`). Native `disabled` and `readonly` attributes convey disabled and read-only states.

## Parser utilities

Small helpers for composing common scanner parsers (`stripLeadingZeros`, `alphaInput`, `pipe`). Import them from `ui5/misc/util/scanner/parsers`. See the generated [`parsers` API reference](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/scanner/parsers.md) for full signatures.

```ts
import ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import { alphaInput, pipe, stripLeadingZeros } from "ui5/misc/util/scanner/parsers";

// Strip leading zeros from inbound scans ("00000012" -> "12").
new ScannerInput({ parser: stripLeadingZeros });

// SAP ALPHA conversion: zero-pad purely numeric scans ("123" -> "000000000000000123", "MAT-01" -> "MAT-01").
new ScannerInput({ parser: (raw) => alphaInput(raw, 18) });

// Unconditional fixed-width leading-zero padding: use built-in String.prototype.padStart.
new ScannerInput({ parser: (raw) => raw.padStart(20, "0") });

// Extract digits and strip leading zeros via left-to-right piping.
new ScannerInput({ parser: pipe((v) => v.replace(/\D/g, ""), stripLeadingZeros) });
```

`alphaInput` mirrors SAP `CONVERSION_EXIT_ALPHA_INPUT`. It left-pads purely numeric inputs (`/^\d+$/`) to the target width while leaving alphanumeric IDs (`"MAT-01"`) and empty strings (`""`) untouched. For unconditional zero-padding on every input regardless of characters, use standard `(raw) => raw.padStart(width, "0")` directly.

The library deliberately ships no domain-specific parsers (material numbers, handling units, EAN validators, etc.). Consumers encode their own policy in `parser` / `parse()` and compose the shipped primitives as needed.
