> [Docs](../README.md) › [Recipes](README.md) › `scanner`

# scanner

**Demo view:** [`view/Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) · [`controller/Scanner.controller.ts`](../../packages/demo-app/webapp/controller/Scanner.controller.ts)

**Lib reference:** [scanner](../modules/scanner.md)

> [!TIP]
> Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first. It is the standard SAP control for barcode scanning and fits most apps. `ScannerInput` is _not_ a barcode detector and performs no camera, image, or hardware decoding. It is an input field for HID-keyboard scanners (such as Zebra USB or Bluetooth devices) that send the scanned value followed by <kbd>Enter</kbd>. Use it only when the standard control does not fit, such as desktop or kiosk workflows with a handheld scanner.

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

Attach a `parser` function. Its return value replaces the control value before `submit` fires. The event payload still provides the original scan as `rawValue`:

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

The library provides `stripLeadingZeros`, `alphaInput`, and `pipe` for common scanner pre-processing. For unconditional leading-zero padding, use JavaScript's `(raw) => raw.padStart(width, "0")`. Combine these helpers with inline consumer functions in left-to-right order. The demo uses this pattern to strip non-digits and then strip leading zeros in one parser:

<<< ../../packages/demo-app/webapp/controller/Scanner.controller.ts#doc:scanner-compose

Wire it in XML as `parser=".onParseDigitsThenStrip"`. Library helpers carry no domain policy. Keep customer-specific transformations in app code and compose them with the shipped primitives.

See: [`Scanner.controller.ts`](../../packages/demo-app/webapp/controller/Scanner.controller.ts). Usage in the view: [`Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) (Parser utilities panel).

## Recipe: scanner workflow (scan, OData read, dialog, refocus)

This recipe shows a focused scan-to-confirm loop for warehouse orders (not a full EWM packstation layout). `ScannerInput` captures the scan, and `ODataV2ModelPromisifier` runs the lookup as a Promise. `DialogManager` opens the detail overlay on success, while `MessageHandler.handleHttpError` categorizes errors on failure. `FocusHandler` then returns focus to the scanner for the next scan.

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

`ActionState` owns every entry point: scan, Complete, and Reload all run through `execute()`. During a lookup, the enclosing `Panel` binds `busy="{= ${actions>/running} === 'lookup' }"`. `ScannerInput` suppresses <kbd>Enter</kbd> whenever it or an ancestor wrapping its DOM is busy. `dropWhileBusy` ignores concurrent triggers, and `explainWhenDisabled` keeps Complete pressable so a locked order explains why it cannot run:

<<< ../../packages/demo-app/webapp/controller/Packstation.controller.ts#doc:packstation-lifecycle

The submit handler reads the order with a function parser, opens the detail dialog, and refocuses the scanner in `afterClose`. On failure, `handleHttpError` categorizes the status, and the error `MessageBox`'s `onClose` restores focus:

<<< ../../packages/demo-app/webapp/controller/Packstation.controller.ts#doc:packstation-scan

The parser preserves the ETag from the V2 entity's `__metadata` so the write can be guarded:

<<< ../../packages/demo-app/webapp/model/packstation.ts#doc:packstation-parse

Complete sends that ETag as `If-Match`. If another user modified the order after the read, the server returns 412. The rule then blocks Complete until Reload fetches a fresh ETag. `showHttpError` passes `type: MessageType.Warning` to `handleHttpError` (overriding the default Error severity) because Reload can recover from it:

<<< ../../packages/demo-app/webapp/controller/Packstation.controller.ts#doc:packstation-complete

In the demo, the mockserver derives the ETag from the order's mutable fields. **Demo: Simulate Another User** modifies one of those fields so the next **Confirm Order** fails with 412. When the warning box closes, `onClose` moves focus to **Reload**. Without that step, focus would land on the page because the busy Confirm button lost focus during the request.

### Workflow pitfalls

- **Double error display.** `MessageHandler.attachToModel` already shows the server message for every failed request on that model. Calling `handleHttpError` for the same failure shows two boxes. Pick one approach: the demo declares a separate `v2Packstation` model in `manifest.json` without attaching `MessageHandler`, so only `handleHttpError` messages appear.
- **Initial focus inside the dialog.** A scanner's trailing <kbd>Enter</kbd> (or an accidental double scan) activates the focused button. Do not set `initialFocus` on the primary action, or the order confirms before the worker reviews it. Point `initialFocus` at a safe button such as `Close` (rightmost per Fiori button order) so confirming requires a deliberate press.
- **Duplicate scans firing twice.** `ScannerInput` does not deduplicate <kbd>Enter</kbd> by default. For hardware double-<kbd>Enter</kbd> (`\r\r`), set `debounceMs` with `debounceMode="Leading"`. For accidental operator double-scans of the same barcode, use `debounceMode="Dedupe"`. See [Debounce modes](../modules/scanner.md#debounce-modes).
- **Refocus from inside a dialog button press.** `focusHandler.set()` queues to the end of the tick. Calling it from a button handler that closes the dialog hits the modal `.sapUiBLy` block layer or races UI5's focus restoration on `afterClose`. Trigger refocus from `afterClose` instead. See [Busy and modal blocking](../modules/focus.md#how-ui5-busy-and-modal-blocking-interacts-with-focushandler) and [API reference § Initial focus on open](../modules/dialog.md#initial-focus-on-open).
- **`statusCode` can be `number | string`.** V2 batched errors supply `statusCode` as a string parsed from the multipart boundary (such as `"412"` or `"404"`), while non-batched and abort errors supply a number. Compare using `Number(err.statusCode)` (like `errorKey` in [`model/packstation.ts`](../../packages/demo-app/webapp/model/packstation.ts)). `handleHttpError` already coerces internally, so this applies to consumer-side checks.

## Recipe: GS1 application-identifier parsing

**Demo view:** [`view/ScannerGs1.view.xml`](../../packages/demo-app/webapp/view/ScannerGs1.view.xml) · [`controller/ScannerGs1.controller.ts`](../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts)

GS1 application identifiers (AIs) pack multiple fields (such as SSCC, GTIN, batch, expiry, and serial) into one barcode. Decode GS1 payloads in the `ScannerInput` `submit` handler and render the structured fields. The library does not ship a parser. Install one from npm and wire it in with a few lines.

### What the demo does

The demo uses [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2), a fork of [Peter Brockfeld's reference parser](https://github.com/PeterBrockfeld/BarcodeParser). It is plain JavaScript, ~5 KB, MIT-licensed, and synchronous. Import it directly from npm without vendoring or custom tooling, following the same pattern [spreadsheet-importer](https://github.com/spreadsheetimporter/ui5-cc-spreadsheetimporter) uses for `xlsx`. At build time, `ui5-tooling-modules-task` bundles it into the component-namespaced `thirdparty/` folder as an FLP-deployable AMD module.

<<< ../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts#doc:scanner-gs1-decode

`parsed.codeName` is the symbology identifier (for example, `"GS1-128"`). `parsed.parsedCodeItems` is `[{ ai, dataTitle, data }, ...]`, where `data` is `string | number | Date` depending on the AI type.

See: [`ScannerGs1.controller.ts`](../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts).

End users see only the structured fields from `parsedCodeItems`. For inspection, the demo also displays the raw input (with FNC1 bytes shown as `<GS>`) below the field, plus the parsed `value` and symbology identifier in a collapsed "Technical view" panel.

### Why not the official GS1 Barcode Syntax Engine?

[`gs1encoder`](https://www.npmjs.com/package/gs1encoder) is GS1's [reference implementation](https://github.com/gs1/gs1-syntax-engine) with full check-digit, AI-association, and character-set validation. However, it does not work cleanly with the UI5 build pipeline. It is an Emscripten ESM that loads a WASM glue module and locates its `.wasm` file via `import.meta.url`. Three failure modes affect any Emscripten ESM bundled by `ui5-tooling-modules`:

- **Node polyfill mismatch:** `ui5-tooling-modules` always injects [`rollup-plugin-polyfill-node`](https://github.com/FredKSchott/rollup-plugin-polyfill-node). Its `process` shim makes Emscripten take the Node code path, call `createRequire`, and crash with `TypeError: createRequire is not a function`. No opt-out flag exists.
- **`unsafe-eval` / strict CSP:** Bypassing bundling with `(0, eval)("u => import(u)")` requires `'unsafe-eval'`. Strict-CSP launchpads (especially SAP Build Work Zone) block this. UI5 tooling 4.0 removed `eval` specifically to support strict CSP.
- **ABAP `SDOKMIME` MIME types:** `.mjs` and `.wasm` MIME registrations in ABAP `SDOKMIME` vary per system. Browsers reject `.mjs` without `application/javascript` and WASM streaming without `application/wasm`, and the app cannot verify this at runtime.

For production use, `mod2` handles the spec-compliant wire format and bundles cleanly through the standard pipeline. When WASM is required, [`webasm-ui5-loader`](https://github.com/gladimdim/webasm-ui5-loader) shows how to load a vendored `.wasm` via `fetch(...).arrayBuffer().then(WebAssembly.instantiate)` with consumer-owned C-ABI bindings.

### Wire format: a quick refresher

The GS1 General Specifications define how AIs are concatenated in a single barcode:

> Fixed-length AIs may be placed adjacent to one another because their length is known. Variable-length AIs **must** be terminated with the FNC1 character, except when the variable-length AI is the last element in the symbol.

(Paraphrased from GS1 General Specifications § 7.8.)

Concrete example for SSCC + GTIN + production date + batch + use-by:

```
00<18 digits>01<14 digits>11<6 digits>10<batch><FNC1>17<6 digits>
```

Only one FNC1 appears, between the variable-length batch and the fixed-length use-by date. No FNC1 appears between SSCC, GTIN, production date, and batch, or after use-by (the last element).

Real-world scanner output sometimes diverges:

- **Spec-compliant** wire format emits FNC1 only after variable-length AIs and omits it at the end. Most modern handheld scanners default to this in "GS1 mode".
- **Over-emitting** configurations insert FNC1 after every AI, including fixed-length ones. AI-table-aware decoders still parse this, though it does not follow the spec.
- **FNC1-suppressed** configurations strip FNC1 entirely. No parser can separate variable-length AIs from following elements in this case. Fix this on the scanner device.

`mod2` handles the first two configurations. The third cannot be recovered in JavaScript by any parser.

### Alternative parsers

The wiring contract stays the same for any parser. Swap the import and adapt the result mapping.

| Package                                                                                                                                                                                                                | Spec-compliant GS1 wire format | Notes                                                                                                   |
| :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------- | :------------------------------------------------------------------------------------------------------ |
| [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2) _(demo)_                                                                                                                            | Yes                            | Plain JS, ~5 KB, MIT; bundles cleanly with `ui5-tooling-modules`.                                       |
| [`@aidc-toolkit/gs1`](https://www.npmjs.com/package/@aidc-toolkit/gs1)                                                                                                                                                 | N/A (generation/validation)    | TypeScript-typed; pair with `mod2` if you need check-digit or AI-character-set validation.              |
| [`@valentynb/gs1-parser`](https://www.npmjs.com/package/@valentynb/gs1-parser)                                                                                                                                         | **No** (verified v2.0.0)       | Drops AIs after fixed-length AIs without FNC1; only usable when the scanner over-emits FNC1 everywhere. |
| [`gs1-barcode-parser-mod`](https://www.npmjs.com/package/gs1-barcode-parser-mod) / [`gs1-parser`](https://www.npmjs.com/package/gs1-parser) / [`gs1-barcode-parser`](https://www.npmjs.com/package/gs1-barcode-parser) | Legacy                         | Older forks of the Brockfeld lineage; prefer `mod2`.                                                    |

### GS1 pitfalls

- **Control bytes round-trip through `setValue` cleanly.** Verified on UI5 1.127 and 1.140, `InputBase.setValue` writes to `<input>.value` via `updateDomValue` without stripping characters beyond HTML5's newline strip for `type=text`. FNC1 (`\x1D`) and other GS1 separators survive end-to-end. The demo's preset buttons call `setValue` and run the same submit path as real scans. A regression test in `packages/lib/test/qunit/scanner/ScannerInput.qunit.ts` pins this behavior.
- **End users never see FNC1 or `<GS>`.** The demo displays FNC1 bytes as `<GS>` in the raw readout and "Technical view" panel for inspection only. Production apps should render structured fields and discard raw delimiters.
- **Configure FNC1 emission on the scanner device.** Set the hardware to emit GS (ASCII 29) for FNC1. If FNC1 is suppressed, variable-length AIs consume the rest of the string under every parser. This common production issue fails silently in JavaScript.
- **`mod2` returns `Date` for date AIs; format using local time.** `parsed.parsedCodeItems[i].data` is a JavaScript `Date` for AIs `11`, `13`, `15`, and `17`. Calling `toISOString()` converts to UTC and can shift the calendar day. Use `DateFormat.getDateInstance({ pattern: 'yyyy-MM-dd', UTC: false })` (or another local-time formatter). The demo formats values through `gs1FieldValue` in [`webapp/model/formatter.ts`](../../packages/demo-app/webapp/model/formatter.ts) because `data` is heterogeneous (`string | number | Date`), which rules out `sap.ui.model.type.Date`.
- **`mod2` ships no TypeScript types.** Add an inline `@ts-expect-error` on the import instead of maintaining `declare module` shims that can drift.

## Known gotchas

- **Non-`Text` `type` imposes DOM-level filtering.** Setting `type="Number"` strips non-digit characters _before_ `parser` runs. Keep `type="Text"` and normalize inside `parser`.
- **XML `parser=".onParse"` has unbound `this`.** UI5 passes `.onParse` as a plain function property rather than a bound event handler, so `this` is `undefined`. Keep parsers pure, or define them as arrow-function class properties (`public onParse = (raw: string): string => ...`) when controller state is needed.
- **Subclassing `parse()` requires `static readonly renderer = ScannerInputRenderer;`.** ES and TypeScript subclasses do not inherit static renderer lookups automatically. Without that line, UI5 tries to load `<SubclassName>Renderer` and fails to render.
- **Import `DebounceMode` from `ui5/misc/util/library` at runtime.** `ui5/misc/util/scanner/DebounceMode` is type-only and resolves to `undefined` at runtime. Use `import { DebounceMode } from "ui5/misc/util/library"` or string literals (`"Trailing"`, `"Leading"`, `"Dedupe"`).
- **Inherited `change` is un-debounced and carries `rawValue`.** `InputBase.onsapenter` fires `change` before parsing and debouncing, so `change` fires with `rawValue` even when `cancelOnParseError="true"` suppresses `submit`.
- **`clearOnSubmit="true"` overwrites `setValue(...)` inside a `submit` listener.** `setValue("")` runs right after `fireSubmit()`. If a listener must leave a normalized or fallback value in the field, keep `clearOnSubmit="false"` and clear manually.
- **Empty input, `required="true"`, and `valueState="Error"` do not block `submit`.** Validate inside `parser` (with `cancelOnParseError="true"` or `event.preventDefault()` on `parserError`) or inside your `submit` handler. Under `Leading` or `Dedupe`, a cancelled parse does not start the debounce suppression window.
- **The parser is synchronous.** Put server-side validation in the `submit` handler, then update `valueState` or roll back the value as needed. Async parsing is out of scope for this control.
- **Scanner device configuration matters.** Some devices default to <kbd>Tab</kbd> or another suffix depending on firmware. Configure the scanner to emit <kbd>Enter</kbd> (CR / `\r`) because the control listens for `onsapenter`.
