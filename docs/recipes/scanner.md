> [Docs](../README.md) › [Recipes](README.md) › `scanner`

# scanner

**Demo view:** [`view/Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) · [`controller/Scanner.controller.ts`](../../packages/demo-app/webapp/controller/Scanner.controller.ts)

**Lib reference:** [scanner](../modules/scanner.md)

> **Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first.** It is the SAP-standard go-to control for barcode scanning and is the right default for most apps. `ScannerInput` is _not_ a barcode detector: it does no camera, image, or hardware decoding. It is a plain input field for HID-keyboard scanners (e.g. Zebra USB/Bluetooth devices) that emit the scanned value followed by Enter. Reach for it only when the standard control does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.

## Recipe: minimal pass-through ScannerInput

The simplest form. Any scanned or typed value followed by Enter fires a `submit` event with `{ value, rawValue }`:

```xml
<scanner:ScannerInput id="passThroughInput" width="100%" placeholder="Scan or type, then Enter" submit=".onSubmit" />
```

Controller side:

```typescript
public onSubmit(event: ScannerInput$SubmitEvent): void {
	const source = event.getSource() as ScannerInput;
	const entry: SubmitLogEntry = {
		timestamp: new Date().toLocaleTimeString(),
		controlId: source.getId().split("--").pop() ?? source.getId(),
		rawValue: event.getParameter("rawValue") ?? "",
		value: event.getParameter("value") ?? "",
	};
	const model = this.getView()!.getModel("scannerLog") as JSONModel;
	const current = (model.getProperty("/entries") as SubmitLogEntry[]) ?? [];
	// Arrays go through setProperty: setData(..., true) cannot shrink them.
	model.setProperty("/entries", [entry, ...current]);
}
```

`rawValue` equals `value` when no parser is configured.

See: [`Scanner.controller.ts` lines 79-91](../../packages/demo-app/webapp/controller/Scanner.controller.ts#L79-L91).

## Recipe: parser callback for value normalization

Attach a `parser` function; its return value replaces the control's value before `submit` fires. The scanner exposes the original scan as `rawValue` in the event payload:

```xml
<scanner:ScannerInput id="digitsOnlyInput" width="100%" placeholder="e.g. abc123def -&gt; 123" parser=".onParseDigits" submit=".onSubmit" />
```

```typescript
const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

public onParseDigits(rawValue: string): string {
    return digitsOnly(rawValue);
}
```

See: [`Scanner.controller.ts` lines 16, 43-45](../../packages/demo-app/webapp/controller/Scanner.controller.ts#L16).

## Recipe: clearOnSubmit for rapid repeat-scan workflows

Set `clearOnSubmit="true"` so the field empties after each submit. The attached listener observes the submitted value via `event.getParameter("value")`:

```xml
<scanner:ScannerInput id="clearInput" width="100%" placeholder="Scan, submit, repeat" clearOnSubmit="true" submit=".onSubmit" />
```

See: [`Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml).

## Recipe: subclass override for a domain-named control

When the same transformation is applied across many views, subclass once instead of wiring the property every time. The demo-app ships a minimal `TrimmedInput` that overrides `parse()` to strip surrounding whitespace:

```typescript
import ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import ScannerInputRenderer from "ui5/misc/util/scanner/ScannerInputRenderer";

export default class TrimmedInput extends ScannerInput {
	static readonly renderer = ScannerInputRenderer;

	override parse(rawValue: string): string {
		return rawValue.trim();
	}
}
```

Use it in XML views through a custom namespace pointing at your control folder, just like any library control.

See: [`TrimmedInput.ts`](../../packages/demo-app/webapp/control/TrimmedInput.ts). Usage in the view: [`Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) (TrimmedInput panel).

## Recipe: compose library helpers

The library ships `stripLeadingZeros`, `padLeadingZeros`, and `compose` for common scanner pre-processing. Combine them with inline consumer functions; composition is left-to-right. The demo-app uses this pattern to strip non-digits and then strip leading zeros in one parser:

```typescript
import { compose, stripLeadingZeros } from "ui5/misc/util/scanner/parsers";

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

public onParseDigitsThenStrip = compose(digitsOnly, stripLeadingZeros);
```

Wired in the view as `parser=".onParseDigitsThenStrip"`. Library helpers carry no domain policy; customer-specific transformations stay in consumer code and compose with the shipped primitives as needed.

See: [`Scanner.controller.ts` lines 16, 77](../../packages/demo-app/webapp/controller/Scanner.controller.ts#L77). Usage in the view: [`Scanner.view.xml`](../../packages/demo-app/webapp/view/Scanner.view.xml) (Parser utilities panel).

## Recipe: scanner workflow (scan, OData read, dialog, refocus)

End-to-end shape of a scanner-driven Fiori screen. `ScannerInput` captures the scan, `ODataV2ModelPromisifier` runs the lookup as an awaitable Promise, `DialogManager` opens the detail overlay on the success path, `MessageHandler.handleHttpError` categorizes the failure path, and `FocusHandler` puts focus back on the scanner so the next scan starts clean.

Wire the handler from XML with `submit` on the `ScannerInput`, plus `clearOnSubmit="true"` for rapid repeat scans (see [Recipe: clearOnSubmit for rapid repeat-scan workflows](#recipe-clearonsubmit-for-rapid-repeat-scan-workflows)).

### Pitfalls

- **Duplicate scans firing twice.** `ScannerInput` does not de-duplicate Enter by default. If the device profile injects redundant Enter suffixes, set `debounceMs` on the control instead of guarding in the handler. See [API reference § scanner](../modules/scanner.md).
- **Refocus from inside a dialog button press.** `focusHandler.set()` queues to end-of-tick; calling it from a button handler that synchronously closes the dialog can race with UI5's own focus restoration on the dialog's `afterClose`. Hang the refocus off `afterClose`, not off the button press. See [API reference § focus](../modules/focus.md) and [API reference § Initial focus on open](../modules/dialog.md#initial-focus-on-open).
- **`statusCode` is `number | string`.** V2 batched-response errors arrive with `statusCode` as a string parsed from the multipart boundary; non-batched and abort errors arrive as a number. Compare with `Number(err.statusCode) === 404` so both shapes match. `handleHttpError` itself already coerces internally; the gotcha is consumer-side comparisons.

## Known gotchas

- **Non-`Text` `type` imposes DOM-level filtering.** Setting `type="Number"` strips non-digit input _before_ the parser callback sees it. For scanner input, stick with `Text` and normalize in the `parser`.
- **The parser is synchronous.** Server-side validation belongs in the submit handler (issue the request, then update `valueState` or roll back the value as needed). Async parsing is out of scope for this control.
- **Scanner device configuration matters.** Some devices inject the terminating key as Tab or Return depending on firmware. Configure the device to emit Enter; the control listens for `onsapenter`.

## Recipe: GS1 application-identifier parsing

**Demo view:** [`view/ScannerGs1.view.xml`](../../packages/demo-app/webapp/view/ScannerGs1.view.xml) · [`controller/ScannerGs1.controller.ts`](../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts)

GS1 application identifiers (AIs) frame multiple fields inside a single barcode (SSCC, GTIN, batch, expiry, serial, ...). The `ScannerInput`'s `submit` handler is the right hook for a GS1 parser: receive the raw value, decode it, render the structured fields. The library deliberately does not ship a parser; pick one from npm and wire it in with a few lines.

### What the demo does

The demo uses [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2), a fork of [Peter Brockfeld's reference parser](https://github.com/PeterBrockfeld/BarcodeParser). Plain JavaScript, ~5 KB, MIT-licensed, synchronous. Consumed via the canonical UI5 pattern: imported from npm, no vendoring, no special tooling configuration. Same flow [spreadsheet-importer](https://github.com/spreadsheetimporter/ui5-cc-spreadsheetimporter) uses for `xlsx`. `ui5-tooling-modules-task` bundles the package into the component-namespaced `thirdparty/` folder at build time, AMD-wrapped and FLP-deployable.

```typescript
// @ts-expect-error: no types shipped by gs1-barcode-parser-mod2
import { parseBarcode } from "gs1-barcode-parser-mod2";

public onSubmit(event: ScannerInput$SubmitEvent): void {
    // `rawValue`, never `value`: a parser rewrites `value` and would hide the FNC1 bytes.
    this._decode(event.getParameter("rawValue") ?? "", event.getParameter("value") ?? "");
}

private _decode(rawValue: string, value = rawValue): void {
    const model = this.getView()!.getModel("result") as TypedJSONModel<ResultState>;
    if (rawValue === "") {
        model.setData({ ...EMPTY_RESULT });
        return;
    }
    const state: ResultState = {
        ...EMPTY_RESULT,
        value,
        rawValue,
        rawValueDisplay: rawValue.replaceAll(FNC1, "<GS>"),
    };
    try {
        const parsed = parseBarcode(rawValue);
        state.isValid = true;
        state.codeName = parsed.codeName ?? "";
        state.fields = parsed.parsedCodeItems as ParsedItem[];
    } catch (err: unknown) {
        // mod2 throws short string codes ("invalid year in date", ...).
        state.isValid = false;
        state.errorMessage = err instanceof Error ? err.message : String(err);
        state.valueState = "Error";
        state.valueStateText = state.errorMessage;
    }
    model.setData(state);
}
```

`parsed.codeName` is the symbology identifier (e.g. `"GS1-128"`); `parsed.parsedCodeItems` is `[{ ai, dataTitle, data }, ...]`, where `data` is `string | number | Date` depending on the AI's type spec.

See: [`ScannerGs1.controller.ts`](../../packages/demo-app/webapp/controller/ScannerGs1.controller.ts).

End users see only the structured fields rendered from `parsedCodeItems`. The raw FNC1 bytes are shown separately in a collapsible "Technical view" panel (expanded in the demo for inspection).

### Why not the official GS1 Barcode Syntax Engine?

[`gs1encoder`](https://www.npmjs.com/package/gs1encoder) is GS1's own [reference implementation](https://github.com/gs1/gs1-syntax-engine) (full check-digit validation, AI-association rules, character-set checks). It would be the natural choice if it composed cleanly with the UI5 pipeline; it does not. The package is an Emscripten-built ESM that chains into a WASM glue module and uses `import.meta.url` to locate its sibling `.wasm`. Three failure modes apply to any Emscripten ESM consumed under `ui5-tooling-modules`:

- `ui5-tooling-modules` unconditionally injects [`rollup-plugin-polyfill-node`](https://github.com/FredKSchott/rollup-plugin-polyfill-node), which substitutes a `process` shim that fools Emscripten's runtime environment detection into taking the Node code path. The bundle calls `createRequire` and crashes (`TypeError: createRequire is not a function`). No opt-out flag exists.
- A workaround that bypasses the bundling with `(0, eval)("u => import(u)")` requires `'unsafe-eval'`. Strict-CSP launchpads (SAP Build Work Zone in particular) block this; UI5 tooling 4.0 was specifically rebuilt to eliminate `eval` so customers can run strict-CSP.
- `.mjs` and `.wasm` MIME-type registration in the ABAP `SDOKMIME` table is per-system. Browsers refuse `.mjs` without `application/javascript` and refuse WASM streaming compilation without `application/wasm`. Not something the app can verify from inside.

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

The wiring contract stays the same regardless of parser choice; swap the import and adapt the result mapping. Some other options, with their trade-offs:

- **[`@aidc-toolkit/gs1`](https://www.npmjs.com/package/@aidc-toolkit/gs1)**: AIDC toolkit family, TypeScript-typed. Targets GS1 ID generation, identifier-key validation, and check-digit / character-set verification rather than wire-format scan decoding. Pair it with `mod2` if you need the validation features alongside scan decoding.
- **[`@valentynb/gs1-parser`](https://www.npmjs.com/package/@valentynb/gs1-parser)**: TypeScript-native, modern API, ESM + CJS. Verified in v2.0.0: silently drops the AI following a fixed-length AI when no FNC1 separates them, which is the canonical wire format. Use only if your scanner is configured to over-emit FNC1 between every AI.
- **[`gs1-barcode-parser-mod`](https://www.npmjs.com/package/gs1-barcode-parser-mod)** (the older predecessor of `mod2`, last published 2018) and **[`gs1-parser`](https://www.npmjs.com/package/gs1-parser)** / **[`gs1-barcode-parser`](https://www.npmjs.com/package/gs1-barcode-parser)**: older forks of the Brockfeld lineage. Prefer `mod2`.

### Pitfalls

- **Control bytes round-trip through `setValue` cleanly.** Verified at UI5 1.127 and 1.140: `InputBase.setValue` writes via `updateDomValue` to `<input>.value` without character sanitisation beyond HTML5's spec-mandated newline strip for `type=text`, so FNC1 (`\x1D`) and the rest of the GS1 separator family survive end-to-end. The demo's preset buttons populate the field via `setValue` and then run the same submit-driven decode path a real keystroke triggers; no two-track wiring needed. A regression test pins this contract in `packages/lib/test/qunit/scanner/ScannerInput.qunit.ts`.
- **End users never see FNC1 or `<GS>`.** The "Technical view" panel in the demo visualises FNC1 bytes as `<GS>` for inspection. That is for the demo reader, not for end users; production apps render the structured fields and discard the raw delimiter representation.
- **Scanner FNC1 emission must be configured on the device.** The hardware must be set to emit GS (ASCII 29) for FNC1; with FNC1 suppressed, variable-length AIs absorb everything to end-of-string regardless of which parser you pick. This is the most common production failure mode and is silent at the JS layer.
- **mod2 returns `Date` for date AIs; format with local fields.** `parsed.parsedCodeItems[i].data` is a JS `Date` for AIs `11`, `13`, `15`, `17`. `toISOString()` converts to UTC and can shift the displayed day. Use `DateFormat.getDateInstance({ pattern: 'yyyy-MM-dd', UTC: false })` (or any formatter reading local fields) to keep the symbol's local-time semantics intact; the demo binds the value cell through `gs1FieldValue` in [`webapp/model/formatter.ts`](../../packages/demo-app/webapp/model/formatter.ts), which routes `Date` instances through `DateFormat`. The parsed `data` field is heterogeneous (`string | number | Date`), which rules out `sap.ui.model.type.Date` as a binding type on that single path.
- **mod2 ships no TypeScript types.** Use an inline `@ts-expect-error` on the import (the demo does this); avoid `declare module` shims that drift from the runtime shape.
