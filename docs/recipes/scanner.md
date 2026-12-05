> [Docs](../README.md) › [Recipes](README.md) › `scanner`

# scanner

**Demo view:** [`view/Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) · [`controller/Scanner.controller.ts`](../../packages/demo-app/webapp/controller/Scanner.controller.ts)

**Lib reference:** [scanner](../modules/scanner.md)

> [!TIP]
> Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first. It is the SAP-standard go-to control for barcode scanning and is the right default for most apps. `ScannerInput` is _not_ a barcode detector: it does no camera, image, or hardware decoding. It is a plain input field for HID-keyboard scanners (e.g. Zebra USB/Bluetooth devices) that emit the scanned value followed by <kbd>Enter</kbd>. Reach for it only when the standard control does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.

## Recipe: minimal pass-through ScannerInput

The simplest form. Any scanned or typed value followed by <kbd>Enter</kbd> fires a `submit` event with `{ value, rawValue }`:

```xml
<scanner:ScannerInput id="passThroughInput" width="100%" placeholder="Scan or type, then Enter" submit=".onSubmit" />
```

Controller side:

<<< ../../packages/demo-app/webapp/controller/Scanner.controller.ts#doc:scanner-submit

`rawValue` equals `value` when no parser is configured.

See: [`Scanner.controller.ts`](../../packages/demo-app/webapp/controller/Scanner.controller.ts).

## Recipe: parser callback for value normalization

Attach a `parser` function; its return value replaces the control's value before `submit` fires. The scanner exposes the original scan as `rawValue` in the event payload:

```xml
<scanner:ScannerInput id="digitsOnlyInput" width="100%" placeholder="e.g. abc123def -&gt; 123" parser=".onParseDigits" submit=".onSubmit" />
```

<<< ../../packages/demo-app/webapp/controller/Scanner.controller.ts#doc:scanner-parse-digits

See: [`Scanner.controller.ts`](../../packages/demo-app/webapp/controller/Scanner.controller.ts).

## Recipe: clearOnSubmit for rapid repeat-scan workflows

Set `clearOnSubmit="true"` so the field empties after each submit. The attached listener observes the submitted value via `event.getParameter("value")`:

```xml
<scanner:ScannerInput id="clearInput" width="100%" placeholder="Scan, submit, repeat" clearOnSubmit="true" submit=".onSubmit" />
```

See: [`Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml).

## Recipe: subclass override for a domain-named control

When the same transformation is applied across many views, subclass once instead of wiring the property every time. The demo-app ships a minimal `TrimmedInput` that overrides `parse()` to strip surrounding whitespace:

<<< ../../packages/demo-app/webapp/control/TrimmedInput.ts#doc:scanner-subclass

Use it in XML views through a custom namespace pointing at your control folder, just like any library control.

See: [`TrimmedInput.ts`](../../packages/demo-app/webapp/control/TrimmedInput.ts). Usage in the view: [`Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) (TrimmedInput panel).

## Recipe: pipe library helpers

The library ships `stripLeadingZeros`, `alphaInput`, and `pipe` for common scanner pre-processing (for unconditional leading-zero padding on arbitrary strings, use built-in `(raw) => raw.padStart(width, "0")`). Combine them with inline consumer functions; execution is left-to-right. The demo-app uses this pattern to strip non-digits and then strip leading zeros in one parser:

<<< ../../packages/demo-app/webapp/controller/Scanner.controller.ts#doc:scanner-compose

Wired in the view as `parser=".onParseDigitsThenStrip"`. Library helpers carry no domain policy; customer-specific transformations stay in consumer code and compose with the shipped primitives as needed.

See: [`Scanner.controller.ts`](../../packages/demo-app/webapp/controller/Scanner.controller.ts). Usage in the view: [`Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) (Parser utilities panel).

## Recipe: scanner workflow (scan, OData read, dialog, refocus)

Focused warehouse-order scan-to-confirm loop (not a full EWM packstation layout): `ScannerInput` captures the scan, `ODataV2ModelPromisifier` runs the lookup as an awaitable Promise, `DialogManager` opens the detail overlay on the success path, `MessageHandler.handleHttpError` categorizes the failure path, and `FocusHandler` puts focus back on the scanner so the next scan starts clean.

**Demo view:** [`view/Packstation.view.xml`](../../packages/demo-app/webapp/view/Packstation.view.xml) · [`controller/Packstation.controller.ts`](../../packages/demo-app/webapp/controller/Packstation.controller.ts) · [`model/packstation.ts`](../../packages/demo-app/webapp/model/packstation.ts) · [`view/dialogs/PackstationOrder.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/PackstationOrder.fragment.xml)

```mermaid
flowchart LR
  Scan["ScannerInput submit"] --> Lookup["ActionState: lookup<br/>(Panel busy + OData V2 read)"]
  Lookup -- "200 OK" --> Dialog["DialogManager.open<br/>(Complete with If-Match ETag)"]
  Dialog -- "412 Precondition Failed" --> Reload["ActionState blocks Complete<br/>until Reload fetches fresh ETag"]
  Dialog -- "afterClose" --> Refocus["FocusHandler.set('scanInput')"]
  Lookup -- "404 / error" --> ErrBox["MessageHandler.handleHttpError"]
  ErrBox -- "onClose" --> Refocus
```

Wire the handler from XML with `submit` on the `ScannerInput`, plus `clearOnSubmit="true"` for rapid repeat scans (see [Recipe: clearOnSubmit for rapid repeat-scan workflows](#recipe-clearonsubmit-for-rapid-repeat-scan-workflows)):

<<< ../../packages/demo-app/webapp/view/Packstation.view.xml#doc:packstation-scanner

`ActionState` owns every entry point: scan, Complete, and Reload all run through `execute()`. While a lookup is in flight, the enclosing `Panel` binds `busy="{= ${actions>/running} === 'lookup' }"` and `ScannerInput` suppresses <kbd>Enter</kbd> whenever it or an ancestor wrapping its DOM is busy. At the action layer, `dropWhileBusy` ignores concurrent triggers, and `explainWhenDisabled` keeps Complete pressable so a locked order explains why it cannot run:

<<< ../../packages/demo-app/webapp/controller/Packstation.controller.ts#doc:packstation-lifecycle

The submit handler reads the order through a function parser, opens the detail dialog, and refocuses the scanner from `afterClose`. On failure, `handleHttpError` categorizes the status and the error `MessageBox`'s `onClose` brings focus back:

<<< ../../packages/demo-app/webapp/controller/Packstation.controller.ts#doc:packstation-scan

The parser keeps the ETag from the V2 entity's `__metadata`, so the write can be guarded:

<<< ../../packages/demo-app/webapp/model/packstation.ts#doc:packstation-parse

Complete sends that ETag as `If-Match`. If another user changed the order since the read, the server answers 412. The rule then blocks Complete until Reload fetches a fresh ETag, and `showHttpError` passes `type: MessageType.Warning` to `handleHttpError` (overriding its default Error severity) because Reload recovers from it:

<<< ../../packages/demo-app/webapp/controller/Packstation.controller.ts#doc:packstation-complete

In the demo, the mockserver derives the ETag from the order's mutable fields, and **Demo: Simulate Another User** changes one of them, so the next **Confirm Order** fails with 412. When the warning box closes, its `onClose` moves focus to **Reload**: the busy Confirm button lost focus while the request ran, so without it focus would land on the page.

### Workflow pitfalls

- **Double error display.** `MessageHandler.attachToModel` already shows the server's own message for every failed request on that model. If you also call `handleHttpError` for the same failure, the user sees two boxes. Pick one: the demo declares a separate `v2Packstation` model in `manifest.json` (unattached to `MessageHandler`), so only the scanner-oriented `handleHttpError` texts appear.
- **Initial focus inside the dialog.** A scanner's trailing <kbd>Enter</kbd> (or an accidental double scan) presses whatever has focus. Do not put `initialFocus` on the primary action: the order would be confirmed before the worker has looked at it. Point `initialFocus` at a harmless button such as `Close` (the demo does), so confirming takes a deliberate press, and keep `Close` rightmost per Fiori button ordering.
- **Duplicate scans firing twice.** `ScannerInput` does not de-duplicate <kbd>Enter</kbd> by default. For hardware double-<kbd>Enter</kbd> (`\r\r`), set `debounceMs` with `debounceMode="Leading"`; for accidental operator double-scans of the same barcode, use `debounceMode="Dedupe"`. See [Debounce modes](../modules/scanner.md#debounce-modes).
- **Refocus from inside a dialog button press.** `focusHandler.set()` queues to end-of-tick; calling it from a button handler that synchronously closes the dialog hits the modal `.sapUiBLy` block layer or races UI5's own focus restoration on `afterClose`. Hang the refocus off `afterClose`, not off the button press. See [Busy and modal blocking](../modules/focus.md#how-ui5-busy-and-modal-blocking-interacts-with-focushandler) and [API reference § Initial focus on open](../modules/dialog.md#initial-focus-on-open).
- **`statusCode` is `number | string`.** V2 batched-response errors arrive with `statusCode` as a string parsed from the multipart boundary (e.g. `"412"` or `"404"`); non-batched and abort errors arrive as a number. Compare with `Number(err.statusCode)` (as `errorKey` in [`model/packstation.ts`](../../packages/demo-app/webapp/model/packstation.ts) does) so both shapes match. `handleHttpError` itself already coerces internally; the gotcha is consumer-side comparisons.

## Recipe: GS1 application-identifier parsing

**Demo view:** [`view/ScannerGs1.view.xml`](../../packages/demo-app/webapp/view/ScannerGs1.view.xml) · [`controller/ScannerGs1.controller.ts`](../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts)

GS1 application identifiers (AIs) frame multiple fields inside a single barcode (SSCC, GTIN, batch, expiry, serial, ...). The `ScannerInput`'s `submit` handler is the right hook for a GS1 parser: receive the raw value, decode it, render the structured fields. The library deliberately does not ship a parser; pick one from npm and wire it in with a few lines.

### What the demo does

The demo uses [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2), a fork of [Peter Brockfeld's reference parser](https://github.com/PeterBrockfeld/BarcodeParser). Plain JavaScript, ~5 KB, MIT-licensed, synchronous. Consumed via the canonical UI5 pattern: imported from npm, no vendoring, no special tooling configuration. Same flow [spreadsheet-importer](https://github.com/spreadsheetimporter/ui5-cc-spreadsheetimporter) uses for `xlsx`. `ui5-tooling-modules-task` bundles the package into the component-namespaced `thirdparty/` folder at build time, AMD-wrapped and FLP-deployable.

<<< ../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts#doc:scanner-gs1-decode

`parsed.codeName` is the symbology identifier (e.g. `"GS1-128"`); `parsed.parsedCodeItems` is `[{ ai, dataTitle, data }, ...]`, where `data` is `string | number | Date` depending on the AI's type spec.

See: [`ScannerGs1.controller.ts`](../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts).

End users see only the structured fields rendered from `parsedCodeItems`. The demo also shows the raw input, with FNC1 bytes as `<GS>`, under the scanner field, and the post-parser `value` plus the symbology identifier in a collapsible "Technical view" panel (collapsed by default).

### Why not the official GS1 Barcode Syntax Engine?

[`gs1encoder`](https://www.npmjs.com/package/gs1encoder) is GS1's own [reference implementation](https://github.com/gs1/gs1-syntax-engine) (full check-digit validation, AI-association rules, character-set checks). It would be the natural choice if it composed cleanly with the UI5 pipeline; it does not. The package is an Emscripten-built ESM that chains into a WASM glue module and uses `import.meta.url` to locate its sibling `.wasm`. Three failure modes apply to any Emscripten ESM consumed under `ui5-tooling-modules`:

- **Node polyfill mismatch:** `ui5-tooling-modules` unconditionally injects [`rollup-plugin-polyfill-node`](https://github.com/FredKSchott/rollup-plugin-polyfill-node), which substitutes a `process` shim that fools Emscripten's runtime environment detection into taking the Node code path. The bundle calls `createRequire` and crashes (`TypeError: createRequire is not a function`). No opt-out flag exists.
- **`unsafe-eval` / strict CSP:** A workaround that bypasses the bundling with `(0, eval)("u => import(u)")` requires `'unsafe-eval'`. Strict-CSP launchpads (SAP Build Work Zone in particular) block this; UI5 tooling 4.0 was specifically rebuilt to eliminate `eval` so customers can run strict-CSP.
- **ABAP `SDOKMIME` MIME types:** `.mjs` and `.wasm` MIME-type registration in the ABAP `SDOKMIME` table is per-system. Browsers refuse `.mjs` without `application/javascript` and refuse WASM streaming compilation without `application/wasm`. Not something the app can verify from inside.

For production use, `mod2` covers the spec-compliant wire format and runs cleanly through the standard pipeline. Where WASM is needed, [`webasm-ui5-loader`](https://github.com/gladimdim/webasm-ui5-loader) shows the manual `fetch(...).arrayBuffer().then(WebAssembly.instantiate)` approach against a vendored `.wasm`, with the consumer owning the C-ABI bindings.

### Wire format: a quick refresher

The GS1 General Specifications define how AIs are concatenated in a single barcode:

> Fixed-length AIs may be placed adjacent to one another because their length is known. Variable-length AIs **must** be terminated with the FNC1 character, except when the variable-length AI is the last element in the symbol.

(Paraphrased from GS1 General Specifications § 7.8.)

Concrete example for SSCC + GTIN + production date + batch + use-by:

```
00<18 digits>01<14 digits>11<6 digits>10<batch><FNC1>17<6 digits>
```

Only one FNC1, between the variable-length batch and the fixed use-by date. None between SSCC and GTIN, none between GTIN and production date, none between production date and the batch, none after use-by (it's the last element).

Real-world scanner output sometimes diverges:

- **Spec-compliant** wire format (FNC1 only after variable, terminal element omitted) is what GS1-conformant readers emit. Most modern handheld scanners default to this when configured for "GS1 mode".
- **Over-emitting** configurations insert FNC1 after every AI, including fixed-length ones. Defensible (it parses with any AI-table-aware decoder) but not what the spec calls for.
- **FNC1-suppressed** configurations strip FNC1 entirely. No parser can disambiguate variable-length AIs from their successors in this case; the only fix is at the device.

`mod2` handles the first two configurations correctly. The third is unrecoverable at the JS layer regardless of parser choice.

### Alternative parsers

The wiring contract stays the same regardless of parser choice; swap the import and adapt the result mapping.

| Package                                                                                                                                                                                                                | Spec-compliant GS1 wire format | Notes                                                                                                   |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------ |
| [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2) _(demo)_                                                                                                                            | Yes                            | Plain JS, ~5 KB, MIT; bundles cleanly with `ui5-tooling-modules`.                                       |
| [`@aidc-toolkit/gs1`](https://www.npmjs.com/package/@aidc-toolkit/gs1)                                                                                                                                                 | N/A (generation/validation)    | TypeScript-typed; pair with `mod2` if you need check-digit or AI-character-set validation.              |
| [`@valentynb/gs1-parser`](https://www.npmjs.com/package/@valentynb/gs1-parser)                                                                                                                                         | **No** (verified v2.0.0)       | Drops AIs after fixed-length AIs without FNC1; only usable when the scanner over-emits FNC1 everywhere. |
| [`gs1-barcode-parser-mod`](https://www.npmjs.com/package/gs1-barcode-parser-mod) / [`gs1-parser`](https://www.npmjs.com/package/gs1-parser) / [`gs1-barcode-parser`](https://www.npmjs.com/package/gs1-barcode-parser) | Legacy                         | Older forks of the Brockfeld lineage; prefer `mod2`.                                                    |

### GS1 pitfalls

- **Control bytes round-trip through `setValue` cleanly.** Verified at UI5 1.127 and 1.140: `InputBase.setValue` writes via `updateDomValue` to `<input>.value` without character sanitisation beyond HTML5's spec-mandated newline strip for `type=text`, so FNC1 (`\x1D`) and the rest of the GS1 separator family survive end-to-end. The demo's preset buttons populate the field via `setValue` and then run the same submit-driven decode path a real keystroke triggers; no two-track wiring needed. A regression test pins this contract in `packages/lib/test/qunit/scanner/ScannerInput.qunit.ts`.
- **End users never see FNC1 or `<GS>`.** The demo visualises FNC1 bytes as `<GS>` (raw input readout and "Technical view" panel) for inspection. That is for the demo reader, not for end users; production apps render the structured fields and discard the raw delimiter representation.
- **Scanner FNC1 emission must be configured on the device.** The hardware must be set to emit GS (ASCII 29) for FNC1; with FNC1 suppressed, variable-length AIs absorb everything to end-of-string regardless of which parser you pick. This is the most common production failure mode and is silent at the JS layer.
- **mod2 returns `Date` for date AIs; format with local fields.** `parsed.parsedCodeItems[i].data` is a JS `Date` for AIs `11`, `13`, `15`, `17`. `toISOString()` converts to UTC and can shift the displayed day. Use `DateFormat.getDateInstance({ pattern: 'yyyy-MM-dd', UTC: false })` (or any formatter reading local fields) to keep the symbol's local-time semantics intact; the demo binds the value cell through `gs1FieldValue` in [`webapp/model/formatter.ts`](../../packages/demo-app/webapp/model/formatter.ts), which routes `Date` instances through `DateFormat`. The parsed `data` field is heterogeneous (`string | number | Date`), which rules out `sap.ui.model.type.Date` as a binding type on that single path.
- **mod2 ships no TypeScript types.** Use an inline `@ts-expect-error` on the import (the demo does this); avoid `declare module` shims that drift from the runtime shape.

## Known gotchas

- **Non-`Text` `type` imposes DOM-level filtering.** Setting `type="Number"` strips non-digit input _before_ the parser callback sees it. For scanner input, stick with `Text` and normalize in the `parser`.
- **XML `parser=".onParse"` has unbound `this`.** UI5 passes `.onParse` as a plain function property value rather than a bound event handler, so `this` is `undefined` when it runs. Keep parsers pure (no `this` access) or define them as arrow-function class properties (`public onParse = (raw: string): string => ...`) when controller state is required.
- **Subclassing `parse()` requires `static readonly renderer = ScannerInputRenderer;`.** ES/TS subclasses do not inherit the static renderer lookup automatically; without that line UI5 tries to load `<SubclassName>Renderer` and fails to render.
- **Import `DebounceMode` from `ui5/misc/util/library` at runtime.** `ui5/misc/util/scanner/DebounceMode` is a type-only UI5 string-enum module; importing it as a value at runtime resolves to `undefined`. Use `import { DebounceMode } from "ui5/misc/util/library"` (or string literals `"Trailing"` / `"Leading"` / `"Dedupe"`).
- **Inherited `change` event is un-debounced and carries `rawValue`.** `InputBase.onsapenter` fires `change` before parsing and debouncing, so `change` still fires with `rawValue` even when `cancelOnParseError="true"` suppresses `submit`.
- **`clearOnSubmit="true"` overwrites `setValue(...)` inside a `submit` listener.** `setValue("")` runs immediately after `fireSubmit()`; if a listener needs to leave a normalized or fallback value in the field, leave `clearOnSubmit="false"` and clear manually.
- **Empty input, `required="true"`, and `valueState="Error"` do not block `submit`.** Validate in `parser` (with `cancelOnParseError="true"` or by calling `event.preventDefault()` on `parserError`) or inside your `submit` handler. Under `Leading` / `Dedupe`, a parse cancelled by `cancelOnParseError="true"` or `event.preventDefault()` on `parserError` does not start the debounce suppression window.
- **The parser is synchronous.** Server-side validation belongs in the submit handler (issue the request, then update `valueState` or roll back the value as needed). Async parsing is out of scope for this control.
- **Scanner device configuration matters.** Some devices default to <kbd>Tab</kbd> or another suffix depending on firmware. Configure the device to emit <kbd>Enter</kbd> (CR / `\r`); the control listens for `onsapenter`.
