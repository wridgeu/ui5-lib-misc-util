> [Docs](../README.md) › Modules › `scanner`

# scanner

> Narrative guide below. Full generated API reference (properties, events, methods, parser utilities): [`ScannerInput`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/scanner/ScannerInput) · [`parsers`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/scanner/parsers). For consumer recipes (pass-through, parser callback, clear-on-submit, subclass override, composing the shipped parser utilities) see [Recipes: scanner](../recipes/scanner.md).

> [!TIP]
> Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first. It is the SAP-standard go-to control for barcode scanning and is the right default for most apps. `ScannerInput` is _not_ a barcode detector: it does no camera, image, or hardware decoding work. It is a plain input field for HID-keyboard scanners (e.g. Zebra USB/Bluetooth devices) that emit the scanned value followed by <kbd>Enter</kbd>. Reach for it only when the standard control does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.

A `sap.m.InputBase` subclass tailored for barcode-scanner workflows. Scanners typically emit the scanned content followed by an <kbd>Enter</kbd> keypress; `ScannerInput` converts that gesture into a `submit` event, exposes a pluggable parser for normalizing the scanned value, disables the browser's native autocomplete dropdown by default, and optionally clears the field after submit for rapid repeat scans.

Inherited properties (`value`, `placeholder`, `enabled`, `editable`, `valueState`, `valueStateText`, `width`, `textAlign`, `textDirection`, `required`, `name`), the inherited `change` event (blur-triggered; Enter-triggered `change` respects the [busy guard](#busy-guard)), and the `ariaLabelledBy` association come from [`sap.m.InputBase`](https://sdk.openui5.org/api/sap.m.InputBase).

- **Inherited `change` event:** fires synchronously inside `InputBase.onsapenter` before parsing and debouncing, so it is un-debounced, carries `rawValue`, and still fires when `cancelOnParseError="true"` cancels `submit`.
- **Empty & validation state:** submitting an empty string (`""`), `required="true"`, or `valueState="Error"` does **not** block `submit`. Handle business validation in `parser` (with `cancelOnParseError="true"`) or in the `submit` listener.
- **`clearOnSubmit="true"`:** clears the control via `setValue("")` right after `submit` fires, unconditionally overwriting any `setValue(...)` call made inside a `submit` listener.
- **Input `type`:** defaults to `Text`. Non-`Text` modes (`Number`, `Email`, `Tel`, `Url`) impose browser DOM-level filtering that can strip or reject valid barcode characters before `parser` runs; keep `type="Text"` and normalize in `parser`.

## Extension points

Two ways to customize the Enter-time transformation:

1. **`parser` property** (view-level): assign a function with signature `(rawValue: string) => string`. Primary path for app code and for parsers that vary per usage site.
   - **XML `parser=".onParse"` unbound `this` caveat:** UI5 resolves a dot-prefixed property value as a plain function reference, not a bound event handler, so `this` is `undefined` when invoked. Use a pure function (no `this` access) or an arrow-function class property (`public onParse = (raw: string): string => ...`) when controller state is needed.
2. **`parse()` method override** (subclass): override the protected `parse(rawValue: string): string` method in a TypeScript subclass for domain-named controls that ship a fixed transformation. Subclasses **must** re-declare `static readonly renderer = ScannerInputRenderer;` so UI5 reuses `ScannerInputRenderer` instead of looking up a non-existent subclass renderer.

- **Precedence:** when `parser` is a function, it runs and `parse()` is skipped. When `parser` is `null` (default), `parse()` runs.
- **Parse errors:** non-string returns log a warning and thrown errors log an error; both fire `parserError` (named `parserError` rather than `parseError` to avoid colliding with `ManagedObject`'s built-in binding `parseError` event). By default (`cancelOnParseError="false"`), `submit` still fires with `rawValue` unless a `parserError` listener calls `event.preventDefault()`. Set `cancelOnParseError="true"` to suppress `submit` and `clearOnSubmit` unconditionally on invalid scans (the inherited `change` event still fires with `rawValue`, and under `Leading` / `Dedupe` debounce modes a cancelled parse does **not** start the suppression window so an immediate retry is not blocked).

## Shopfloor HID ergonomics

### Virtual keyboard suppression

Set `inputMode="none"` on Zebra/Honeywell handhelds and rugged tablets using HID or DataWedge keystroke output so focusing `ScannerInput` does not pop up the soft keyboard. `ScannerInputRenderer` also writes `spellcheck="false"` onto the inner `<input>`.

### Busy guard

`ScannerInput` suppresses `submit` (and Enter-triggered `change` via `onsapenter`, plus pending `Trailing` debounce commits) whenever it is disabled or not editable, sits inside an `inert` subtree (including through a Web Component slot), a modal block layer (`.sapUiBLy`: an open modal popup or the global `BusyIndicator`) covers it, or a UI5 control whose rendered DOM wraps it is `busy` or `blocked` over the section that contains it. The check walks the rendered DOM, not `getParent()`, so a `ScannerInput` inside a dependent `Dialog`/`Popover` rendered in `#sap-ui-static` still submits when the owning `View`/`Panel` is `busy`, one in a `Page` subheader still submits under `contentOnlyBusy`, one in a list's header toolbar still submits while the items load, and one inside a busy `ComponentContainer` does not. Because UI5's `busyIndicatorDelay` defaults to 1000 ms, the DOM block layer is not mounted immediately on `setBusy(true)`; guarding at the control level lets consumers put `busy` on the enclosing `Panel` or `Page` with UI5's standard delay instead of forcing `busyIndicatorDelay="0"`. A suppressed <kbd>Enter</kbd> still cancels an older armed `Trailing` commit, so a superseded scan never submits once the guard lifts.

### Debounce modes

Configure `debounceMs` together with `debounceMode`. At runtime, import the enum object from the library module (`import { DebounceMode } from "ui5/misc/util/library"`), not from `ui5/misc/util/scanner/DebounceMode` (which is type-only).

| Mode                  | When `submit` fires        | Suppressed during `debounceMs`                                          | Best for                                                                  |
| :-------------------- | :------------------------- | :---------------------------------------------------------------------- | :------------------------------------------------------------------------ |
| `Leading` _(default)_ | Immediately on first Enter | All subsequent <kbd>Enter</kbd> presses                                 | Hardware double-<kbd>Enter</kbd> (`\r\r`) scanner profiles                |
| `Trailing`            | Once, after quiet window   | Earlier <kbd>Enter</kbd> presses (defers clear)                         | Burst keystrokes that should coalesce into one submit                     |
| `Dedupe`              | Immediately on Enter       | Only repeats matching the previous `rawValue` or committed parsed value | Accidental double-scans of the same barcode (distinct scans pass at once) |

When `clearOnSubmit="true"`, `Leading` and `Dedupe` still clear the input on suppressed <kbd>Enter</kbd> presses so subsequent HID scans never concatenate. Under `Leading` and `Dedupe`, a parse failure cancelled by `cancelOnParseError="true"` or `event.preventDefault()` does not start the suppression window so an immediate retry is accepted. A trailing empty `\r` after `clearOnSubmit` has a different `rawValue` (`""`) and is **not** suppressed by `Dedupe`; use `Leading` for hardware `\r\r`.

## Renderer

`ScannerInputRenderer` extends `sap.m.InputBaseRenderer` and overrides only `writeInnerAttributes` to mirror `sap.m.InputRenderer`'s pattern for `type` (lowercased), `step="any"` (when `type === InputType.Number`), conditional `autocomplete="off"`, `spellcheck="false"`, and optional `inputmode`. It ships as a standalone module (`ui5/misc/util/scanner/ScannerInputRenderer`) so subclasses can reuse it via `static readonly renderer = ScannerInputRenderer;`. Accessibility output is inherited unchanged from the base renderer (`aria-invalid` / `aria-errormessage`, `aria-labelledby`, `aria-describedby`; disabled and read-only are conveyed by the native `disabled` / `readonly` attributes).

## Parser utilities

Small helpers for composing common scanner parsers (`stripLeadingZeros`, `alphaInput`, `pipe`). Import from `ui5/misc/util/scanner/parsers`; see the generated [`parsers` API reference](https://wridgeu.github.io/ui5-lib-misc-util/next/api/scanner/parsers) for full signatures.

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

`alphaInput` mirrors SAP `CONVERSION_EXIT_ALPHA_INPUT`: it left-pads purely numeric inputs (`/^\d+$/`) to the target width while leaving alphanumeric IDs (`"MAT-01"`) and empty strings (`""`) untouched. If you instead want unconditional zero-padding on every input regardless of characters, use standard `(raw) => raw.padStart(width, "0")` directly rather than a wrapper helper.

The library deliberately ships no domain-specific parsers (material numbers, handling units, EAN validators, etc.). Consumers encode their own policy in `parser` / `parse()` and compose the shipped primitives as needed.
