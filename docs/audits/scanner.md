---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `scanner`

**Status:** done
**Module:** `packages/lib/src/scanner/ScannerInput.ts`, `packages/lib/src/scanner/ScannerInputRenderer.ts`, `packages/lib/src/scanner/parsers.ts`
**Lenses applied:** 1 (JSONModel) · 4 (FLP) · 5 (XML DX)
**Lenses skipped:** 2 (OData V2+V4: control consumes a single `string` value via the inherited `value` property; no entity shape, no navigation expansion, no V2/V4 affordances) · 3 (WS-PCP: N/A)

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                                                                                                               |
| ------------- | ------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 JSONModel   | yes     | 0        | Inherited `value` two-way binds cleanly; `setValue("")` on `clearOnSubmit` writes through bindings as documented; parser API is `(string) => string`, no consumer-shape coupling.   |
| 2 OData V2+V4 | no      | -        | Single `string` value; no entity surface.                                                                                                                                           |
| 3 WS-PCP      | no      | -        | N/A.                                                                                                                                                                                |
| 4 FLP         | yes     | 0        | Stateless `sap.m.InputBase` subclass; only module-level symbol is the `LOG_COMPONENT` string constant. No page-globals, no timers, no caches.                                       |
| 5 XML DX      | yes     | 0        | `*.gen.d.ts` accurate; declarative `parser=".methodName"` resolves via UI5's standard handler-resolution; no module-owned enums; renderer mirrors `sap.m.InputRenderer` faithfully. |

## Findings

No real findings. The candidates considered during lens review and rejected are recorded below for traceability.

### F1: `parser` property forces consumers into a specific transformation shape (rejected on review)

- **Symptom (initial):** Lens 1 anchor: does the parser API force a specific consumer-side shape? `parser` is a property of UI5 `type: "function"` with the call signature `(raw: string) => string`. Any consumer who wants async work, multi-output, or context (e.g. event metadata, the source control) inside the parser is locked out.
- **Where:** `packages/lib/src/scanner/ScannerInput.ts:67` (metadata) and `:121-142` (`_resolveParsed`).
- **Lens:** 1.
- **Review:** The design spec (`docs/specs/2026-04-21-scanner-input-design.md` § Non-goals) explicitly excludes async parsers and `allowPreventDefault`-style flow control. The pluggable `parser` is the single extension point _by design_; consumers who need async or contextual logic listen to `submit` and run their work there, with the raw value in `event.getParameter("rawValue")`. The string-in/string-out shape keeps `parsers.ts` (`padLeadingZeros`, `stripLeadingZeros`, `compose`) trivially composable, and the subclass hook (`parse(rawValue: string): string`) gives consumers a typed second extension point without policy creep into the library. Not a finding.
- **Status:** rejected (false-positive).

### F2: `setValue("")` on `clearOnSubmit` mutates consumer JSONModel through a two-way binding (rejected on review)

- **Symptom (initial):** Lens 1 anchor: does the module mutate consumer JSONModel data in a way that hits the `setData` merge gotcha or surprises consumers? When `clearOnSubmit=true`, the control calls `setValue("")` after `fireSubmit`. With the inherited `value` property bound two-way to a JSONModel path, the empty string is written into the consumer's model.
- **Where:** `packages/lib/src/scanner/ScannerInput.ts:116-118`.
- **Lens:** 1.
- **Review:** Both the property JSDoc (`Cleared via setValue(""), so two-way bindings are notified.`) and the design spec's contract notes call this out explicitly. The `setData` merge / `setProperty` array gotcha (project memory `feedback_setdata_merge.md`) does not apply: the path is a string scalar, not an array. Two-way binding write-through on the inherited `value` is the standard UI5 contract a consumer expects from any `sap.m.InputBase` subclass; suppressing it would be a worse surprise. Not a finding.
- **Status:** rejected (false-positive).

### F3: `parser` and event-payload property names leak domain meaning (rejected on review)

- **Symptom (initial):** Lens 1 anchor: are property names generic with domain meaning living in bindings and JSDoc? `parser`, `clearOnSubmit`, `enableBrowserAutoComplete`, `submit`, `value`, `rawValue`: surface review.
- **Where:** `packages/lib/src/scanner/ScannerInput.ts:17-83`.
- **Lens:** 1.
- **Review:** All names are generic / mechanism-oriented (`parser` is not "huParser" / "materialParser"; `submit` is not "scanned" / "barcodeRead"; `value`/`rawValue` are not domain shapes). Domain meaning lives in consumer code and JSDoc, matching project memory `feedback_generic_property_names.md`. The library deliberately ships zero domain-specific parsers in `parsers.ts` (only `padLeadingZeros`, `stripLeadingZeros`, `compose`) for the same reason. Not a finding.
- **Status:** rejected (false-positive).

### F4: `parse()` runs against a raw value type wider than the contract (rejected on review)

- **Symptom (initial):** `_resolveParsed` calls `getValue() ?? ""` to feed the parser. If `InputBase.getValue()` ever returned a non-string under unusual inheritance (e.g. a subclass overrides the property type), the parser would receive a non-string value and the `typeof result !== "string"` guard would reject the parser's pass-through return.
- **Where:** `packages/lib/src/scanner/ScannerInput.ts:108`.
- **Lens:** 1.
- **Review:** `InputBase.value` is declared `type: "string"` with default `""`; UI5's ManagedObject coerces values through the registered DataType on every `setValue`, so `getValue()` is statically `string` (or `null`/`undefined` only as a transitional value for unset properties, which the `?? ""` guard handles). A subclass cannot redefine the inherited property type without breaking `sap.m.InputBase`'s own renderer contract. The defensive nullish-coalesce is correct. Not a finding.
- **Status:** rejected (false-positive).

### F5: Module-level `LOG_COMPONENT` const survives FLP app-restart (rejected on review)

- **Symptom (initial):** `const LOG_COMPONENT = "ui5.misc.util.scanner.ScannerInput"` at module scope. SAPUI5 caches `sap.ui.define` factory results for the page lifetime, so the reference survives FLP app close/reopen. Lens 4 anchor: any module-level `let`/`const` is suspect.
- **Where:** `packages/lib/src/scanner/ScannerInput.ts:5`.
- **Lens:** 4.
- **Review:** Same ruling as `focus`, `messaging`, `dialog`, `messageBoxSequencer`, `websocket`. The constant is an immutable string used only as the third argument to `Log.warning` / `Log.error`. No mutable state, no per-instance keying needed. Not a finding.
- **Status:** rejected (false-positive).

### F6: Pending parser invocation at `destroy` fires against a torn-down control (rejected on review)

- **Symptom (initial):** Lens 4 anchor: does an in-flight async parser fire against a torn-down control? If `parser` returns a Promise (the consumer ignored the `(string) => string` contract) and the control is destroyed mid-flight, the Promise resolution lands on a destroyed instance.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** Parsers are synchronous by contract (`(rawValue: string) => string`). The design spec (§ Non-goals) explicitly excludes async parsers. `_resolveParsed` runs synchronously inside `onsapenter`; `fireSubmit` runs synchronously after; `setValue("")` runs synchronously after that. There is no awaitable boundary inside the handler, so destruction cannot interleave. A consumer who returns a Promise from a sync-typed callback hits the existing non-string guard: the Promise object is rejected with a "non-string value" warning and the raw value is used, with no cross-tick state to leak. Not a finding.
- **Status:** rejected (false-positive).

### F7: Multi-instance safety in FLP (rejected on review)

- **Symptom (initial):** Lens 4 anchor: two FLP tabs running the same app, two different apps both rendering `ScannerInput` in the same FLP session. Could module-level state collide across instances?
- **Where:** N/A.
- **Lens:** 4.
- **Review:** `ScannerInput` is a UI5 control class; every instance is independent (UI5's standard `ManagedObject` invariants). The only module-level symbol is the `LOG_COMPONENT` string constant (F5), which is immutable and shared by design. Two FLP apps each instantiate their own `ScannerInput` controls under their own component-scoped views; nothing crosses the boundary. Multi-instance safe by construction. Not a finding.
- **Status:** rejected (false-positive).

### F8: Lifecycle hooks return non-`void` (rejected on review)

- **Symptom (initial):** Lens 4 anchor: since 1.120 returning anything from a UI5 lifecycle hook (including a Promise from `async onInit`) logs an error.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The control has no `init`/`exit`/`onBeforeRendering`/`onAfterRendering` override; `sap.m.InputBase`'s defaults run unmodified. The only handler in this module is `onsapenter`, declared `(event: jQuery.Event): void` with no return. The demo `Scanner.controller.ts`'s `onInit` is declared `: void` and ends in a `setModel` call without a return. Clean across the module surface and the demo. Not a finding.
- **Status:** rejected (false-positive).

### F9: Theme re-application reaction (rejected on review)

- **Symptom (initial):** Lens 4 anchor: theme re-application after init.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The control inherits `sap.m.InputBaseRenderer` styling verbatim and ships no LESS file (design spec § Non-goals). All theme-token consumption is in `sap.m`'s own CSS, which `sap.m` re-applies on `Theming.attachApplied`. The control owns no DOM that reads theme tokens directly. Subscribing in this module would be dead code. Not a finding.
- **Status:** rejected (false-positive).

### F10: Renderer pins `apiVersion: 2` while gridvis renderers run on `apiVersion: 4` (rejected on review)

- **Symptom (initial):** Lens 5 anchor: `apiVersion` consistency. `ScannerInputRenderer` declares `apiVersion: 2`; the gridvis family (`AdvancedTablarRenderer`, `TablarRenderer`, `DynamicGridRenderer`, `ToteRenderer`) declare `apiVersion: 4`. Mixing apiVersions across the library could fragment the contract.
- **Where:** `packages/lib/src/scanner/ScannerInputRenderer.ts:23`.
- **Lens:** 5.
- **Review:** The design spec (§ Renderer) calls this out explicitly: the renderer delegates to `InputBaseRenderer.render` and `InputBaseRenderer.writeInnerAttributes`, both of which are themselves `apiVersion: 2`. Declaring `apiVersion: 4` on a renderer that reuses a v2 render path is inconsistent with how the framework drives the RenderManager in v4 mode (v4 expects a fully patched render tree built top-down through the apiVersion-4 RenderManager, not delegating into a v2 base renderer). The gridvis renderers reach v4 because they implement the full render tree inline; reaching v4 here would require re-implementing the entire `InputBase` render tree (label, value-state surface, value-help icon slot, embedded controls aggregation, A11Y wiring), which is a non-goal. Not a finding.
- **Status:** rejected (false-positive); deviation captured in the design spec.

### F11: `parser` property has typing `Function | null` in `*.gen.d.ts` (rejected on review)

- **Symptom (initial):** Lens 5 anchor: typed properties resolvable in XML; gen.d.ts accuracy. The generated interface declares `getParser(): Function | null` / `setParser(parser: Function | null)` rather than the more precise `((raw: string) => string) | null`.
- **Where:** `packages/lib/src/scanner/ScannerInput.gen.d.ts:149-166`.
- **Lens:** 5.
- **Review:** `@ui5/ts-interface-generator` widens `type: "function"` to `Function` because UI5's `DataType` system has no signature-aware function type; the call shape lives only in JSDoc. The same widening exists in every UI5 control with a `function`-typed property (e.g. `sap.m.UploadCollection`). Project memory `feedback_jsdoc_ignore_generator.md` is the explicit ruling: write proper JSDoc on the source, accept the generator's widening, do not condense source to fix the .gen.d.ts. The source JSDoc on `parser` documents the call shape thoroughly. Not a finding.
- **Status:** rejected (false-positive).

### F12: Composition as a dependent of an XML parent (rejected on review)

- **Symptom (initial):** Lens 5 anchor: model-name inheritance from the XML parent, binding-context propagation, parent re-render survival, lifecycle ordering.
- **Where:** N/A.
- **Lens:** 5.
- **Review:** The control inherits from `sap.m.InputBase`, which is itself a regular `sap.ui.core.Control` and follows the standard composition contract: parent-declared models propagate via `propagateProperties`, an `objectBinding` on the parent reaches the inherited `value` property via the standard binding-context propagation, and the control survives parent re-render through UI5's standard apiVersion-4 patching (the parent's renderer determines this; for the demo `<Page>` host, `sap.m.PageRenderer` is apiVersion 4). The control declares no `init`/`exit` overrides, so lifecycle ordering reduces to `InputBase`'s standard order, which the framework already guarantees for any consumer view. Verified end-to-end via the demo `Scanner.view.xml` (six instances under `<Panel>` / `<VBox>` / `<Page>`) plus the QUnit "subclass renders via inherited renderer" test. Not a finding.
- **Status:** rejected (false-positive).

## Lens 1 anchors checklist

| Anchor                                                        | Status                                                                                                                                                                                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setData(merge=true)` scalars/objects vs `setProperty` arrays | N/A. The control writes through UI5's standard property setters (`setValue`); the consumer is responsible for choosing `setData` vs `setProperty` on their model. Demo `Scanner.controller.ts:57` correctly uses `setProperty` for the log array. |
| Formatters undefined-tolerant                                 | N/A. The control exposes no formatters.                                                                                                                                                                                                           |
| Generic property names                                        | Clean. `value` (inherited), `type`, `enableBrowserAutoComplete`, `clearOnSubmit`, `parser`, `submit { value, rawValue }`. No domain vocabulary in any property or event-parameter name.                                                           |
| Two-way write-through                                         | Clean. `setValue(parsedValue)` (when parser changed the value) and `setValue("")` (when `clearOnSubmit=true`) both go through UI5's setter, propagating to two-way bindings. Documented in JSDoc.                                                 |
| Mutates consumer JSONModel behind their back                  | Clean. The two `setValue` calls are documented in the property JSDoc; both happen on Enter, the contract gesture. No silent writes outside the submit cycle.                                                                                      |
| Parser API forces a consumer-side shape                       | Clean. `(raw: string) => string`. Plain string in/out, no model/context coupling.                                                                                                                                                                 |

## Lens 4 anchors checklist

| Anchor                                                       | Status                                                                                                                                                                                                            |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module-level mutable state (`let`/`const` at top scope)      | Clean. Three files; only the immutable `LOG_COMPONENT` string and `ScannerInputRenderer` (a renderer object built once at module load) at top scope. `parsers.ts` exports three pure functions, no closure state. |
| Matched detach for every page-global subscribe               | N/A. Module subscribes to no `EventBus` / `Theming` / `Localization` / `Messaging` channels.                                                                                                                      |
| Multi-instance safety (two FLP tabs, two apps in same shell) | Clean. Per-instance UI5 control; no shared keying.                                                                                                                                                                |
| Pending parser invocation on destroy                         | N/A. Parsers are synchronous by contract; no awaitable boundary inside `onsapenter`.                                                                                                                              |
| `IAsyncContentCreation` propagation                          | N/A. Control is a leaf; no nested components.                                                                                                                                                                     |
| Lifecycle hooks return `void` (1.120+)                       | Clean. No `init`/`exit`/`onBeforeRendering`/`onAfterRendering` override; `onsapenter` declared `: void`. Demo `Scanner.controller.ts` `onInit` declared `: void` and returns implicitly.                          |
| Clean re-init after FLP app close+reopen                     | Clean. No module-closure cache; each Component reincarnation gets fresh `ScannerInput` instances under fresh views.                                                                                               |
| Theme re-application                                         | N/A. Inherits `sap.m.InputBaseRenderer` styling; no module-owned LESS, no theme-token reads.                                                                                                                      |
| Renderer apiVersion consistency with delegate                | Clean. `apiVersion: 2` matches the `sap.m.InputBaseRenderer` it delegates to; raising to 4 would require re-implementing the full InputBase render tree (non-goal).                                               |

## Lens 5 anchors checklist

| Anchor                                                            | Status                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Typed properties resolvable in XML                                | Clean. `type` (`sap.m.InputType`), `enableBrowserAutoComplete` (`boolean`), `clearOnSubmit` (`boolean`), `parser` (`function`) all resolve via UI5's standard XMLTemplateProcessor pipeline.                                                     |
| Aggregation cardinality / event arg shapes                        | N/A aggregation (none declared). Event arg shape (`submit { value: string, rawValue: string }`) accurate in source and gen.d.ts; verified by the "submit payload" QUnit test.                                                                    |
| Enum imports follow project pattern                               | N/A. Module declares no enums; `type` reuses `sap.m.InputType` from `sap.m`.                                                                                                                                                                     |
| `core:require` paths resolvable                                   | N/A. Demo XML does not use `core:require` for this control.                                                                                                                                                                                      |
| `*.gen.d.ts` accurate                                             | Clean. Properties (`type`, `enableBrowserAutoComplete`, `clearOnSubmit`, `parser`) and the `submit` event match the source `metadata` block. `Function` widening on `parser` is the generator's UI5 mapping for `type: "function"`, not a drift. |
| Formatters tolerate `undefined`                                   | N/A. Module exposes no formatters.                                                                                                                                                                                                               |
| Composition as dependent (model inheritance, context propagation) | Clean. Inherits from `sap.m.InputBase`; standard `propagateProperties` reaches the control unchanged. Verified via the six-instance demo view.                                                                                                   |
| Parent re-render survival                                         | Clean. Renderer delegates to `InputBaseRenderer.render`; UI5's standard patch loop preserves DOM identity, focus, and selection across parent re-render.                                                                                         |
| Lifecycle ordering as a dependent                                 | Clean. No `init`/`exit` override means standard `InputBase` ordering applies; `onAfterRendering` runs after the control has DOM in the parent's tree.                                                                                            |

## Punch list (ordered)

No items. Module passes all three applied lenses with zero real findings.

## Verification

- [x] `npm run check` clean (run on the audit-file commit; module unchanged).
- [x] Existing `ScannerInput.qunit.ts` (16 tests) and `parsers.qunit.ts` (16 tests) cover pass-through, parser property, parser precedence, subclass override, non-string return, throw, enabled/editable guards, `clearOnSubmit` true/false, renderer autocomplete defaults and opt-in, type default and override, subclass renders via inherited renderer, submit payload shape, `padLeadingZeros`, `stripLeadingZeros`, `compose`.
- [ ] Manual smoke: demo `Scanner` view (six `ScannerInput` instances + log table) renders without console noise (deferred to branch-level verification gate before merge; module unchanged on this commit).
