---
status: draft
date: 2026-04-29
issues: [7]
---

# Cross-module ecosystem audit: framework alignment, binding fitness, EWM V4 reference

**Author:** Marco Beier
**Target release:** 0.1.0
**Branch:** `audit/ecosystem-dx`

## Summary

Audit every module under `packages/lib/src/` against the four ecosystem realities the library actually runs inside (JSONModel, OData V2 + V4, WebSocket-as-PCP for ABAP push channels, and the Fiori Launchpad lifecycle), plus a fifth lens for declarative XML DX covering typed surface and behavior as a dependent of an XML-declared parent. Every real finding gets fixed on this branch. The deliverable is the _code state_ of the modules, not the audit prose.

The pilot modules are `odata` and `gridvis/advancedtablar`. The OData V4 reference shape used to test binding fitness is a typical EWM OData model (warehouse → storage type → storage section → storage bin → handling unit → HU item → product/material), with realistic EWM keying and navigation idioms. Existing demo-app mockserver (currently V2-only) gets extended to serve V4. At minimum `gridvis/advancedtablar` ships a V4-bound demo view against this EWM service, exercised end-to-end.

The control APIs bend to the EWM/OData shape, not the other way around. If the only way to bind a control today is a consumer-side reshape, that's a finding.

## Motivation

Issue #7 captures the gap: each module assumes _something_ about the data shape, the model binding mode, the surrounding UI5 context, and none of those assumptions are written down. A consumer adapting a module to their own back end reverse-engineers it from source and tests.

Beyond documentation, the bigger problem is that today's APIs were shaped under no specific binding pressure, so it's not currently established that they bind cleanly against realistic backend models, particularly OData. If a consumer has to flatten or reshape an EWM model in JS to feed `AdvancedTablar`, the control's API is wrong, not the consumer's model. This branch finds those mismatches and fixes them.

The five lenses give cross-module finding comparability and prevent the audit from collapsing into per-module micro-fixes that miss systemic issues (e.g. the same JSONModel array-vs-scalar reset pattern wrong in three modules).

## Scope decisions

- **Outcome bar is code state, not audit-file content.** Audit files (`docs/audits/<module>.md`) are working scratch trackers. They record what was looked at and the punch list, and they stay in the repo for traceability, but they are not load-bearing artifacts.
- **Both binding modes.** Modules that bind data must work under one-way bindings, _and_ under two-way bindings where two-way makes sense (resize/sort/selection write-back, draft-row edits in tablar cells, draft-quantity in `Tote`/`DynamicGrid`, status updates on EWM entities). Two-way fitness is part of the bar, not a follow-up.
- **OData V2 + V4.** Demo-app mockserver gets extended to serve both. At least one gridvis V4-bound demo view ships on this branch (proposal: `gridvis/advancedtablar`). V4 specifics in scope for binding tests where the natural EWM consumption uses them: `requestSideEffects` after HU-move / quantity-adjust / pack / unpack, draft posture on edits, `$apply` on stock-aggregation views.
- **EWM as the V4 reference model.** Not a synthetic schema. Standard EWM entities, standard keying (warehouse number, storage-type/section/bin codes), standard navigations. See [§ EWM V4 reference model](#ewm-v4-reference-model).
- **All real findings fix on this branch.** No severity gate. Only false-positives are filtered. Findings deferred to follow-up issues require a stated reason (e.g. needs a V4 mockserver capability outside this branch's scope).
- **One branch, one PR, continuous development.** Branch `audit/ecosystem-dx`. PR opened after framework spec lands; description is the live cross-module punch list. Stages are review checkpoints, not commit boundaries; commit granularity is whatever's natural.
- **No artificial pause between stages.** PR is the review surface; the user reviews async and comes back with findings/changes. Rolling forward through pilots and remaining modules without checking back at each stage boundary.

## The bar (definition of done per module)

A module is done on this branch when its code state satisfies all of:

1. **Binds cleanly under both modes without a consumer adapter.** One-way bindings work for the data the module is meant to consume. Two-way bindings work where two-way makes sense: the module writes through bindings rather than imperative setters that get stomped on the next refresh, and the property's binding-mode default supports the round-trip.
2. **OData-conformant entity shape is written down per module that takes external data.** The natural OData entity (or entity-set + navigations) is recorded in the module's audit file. V4 specifics (draft, side-effects, `$expand` cost, `$apply`) are noted even where V4 isn't wired, so the API doesn't lock to V2-only semantics.
3. **Framework lifecycle is correct under FLP.** Component-scoped state torn down in `exit`. No module-closure caches that survive FLP app-restart. Globals (`EventBus`, `Theming.attachApplied`, `Localization.attachChange`, `Messaging`) have matched detach/unsubscribe. Two FLP tabs running the same app don't collide. `IAsyncContentCreation` compatible. Lifecycle hooks return `void` (1.120+).
4. **Declarative XML is a peer to JS** (modules with declarative surface). Typed properties resolvable in XML, enum imports follow the project pattern (string-literal union + `library.ts` registration; no pseudo-module imports), `*.gen.d.ts` accurate, `ui5-mcp run_manifest_validation` clean, formatters tolerate `undefined`. The control composes correctly _as a dependent_ of an XML-declared parent (model-name inheritance, binding-context propagation, parent re-render survival, lifecycle ordering).
5. **Verification gate passes.** `npm run check` clean. For control modules: the demo-app view that hosts the control renders without console noise; manual XML smoke for declarative surface. For service modules (`odata`, `messaging`, `messageBoxSequencer`, `websocket`): the demo-app exercises the service through a controller (existing or added on this branch) against a representative model and the round-trip works without console noise. For `odata` + the gridvis family: a V2 path stays green, and at least one gridvis V4 demo view passes against the new EWM mockserver service.

## The five lenses

Each lens has ~15 questions per module (full lists in the audit-file template below). Below are the _anchors_ defining each lens's scope.

### Lens 1: JSONModel fitness

Does the module bind cleanly against a JSONModel for the data it's meant to consume? Specific anchors:

- Does it tolerate `setData(merge=true)` for scalars/objects vs `setProperty` for arrays (per project memory: arrays must go through `setProperty` because `setData` merge cannot shrink them)?
- Are formatters undefined-tolerant? Every formatter parameter must accept `undefined`/`null`.
- Are properties named generically with domain meaning living in bindings and JSDoc, not the schema (per project memory)?
- Two-way: does the module write through bindings, or through imperative setters that get reverted by the next refresh?
- Does the module mutate JSONModel data behind the consumer's back? If yes, is that documented and does it survive a `setData` reset?

### Lens 2: OData fitness (V2 + V4)

What entity shape does the module naturally bind against? Does today's API bind it without a consumer adapter? Anchors:

- Entity-set vs single entity vs entity-set with navigation expansion. For aggregate controls (`AdvancedTablar`, `Tablar`, `DynamicGrid`, `Tote`): which entity is the aggregation bound to, and what nav expansion does the natural shape require?
- V2 specifics: callback contract, batch grouping (`setDeferredGroup` / `submitChanges`), `$metadata` caching across FLP restart, function-import error mapping, `getEntityType` / metadata-loaded gating.
- V4 specifics: draft posture, `requestSideEffects` after mutations, `$expand` cost on deep navigations, `$apply` for aggregations, `$count` separation, `$select` discipline, list-binding vs context-binding distinction.
- API leakage: do property/aggregation/event names or types lock to V2-only semantics that would break under V4 (e.g. assuming `__metadata`, assuming synchronous metadata, assuming non-draft semantics)?
- Does the module accept the OData binding directly, or does it require a JSONModel-shaped intermediate?

### Lens 3: WebSocket-as-PCP fitness

Frame shape, lifecycle, ABAP integration. Anchors:

- Does the module's WS contract accommodate **PCP framing** (key/value framing on top of WS) as well as raw JSON over native WS? Or is the wire format hardcoded?
- Reconnect/backoff posture: exponential, jittered, capped? Does the consumer control it or override it?
- Server-pushed heartbeat: does the module respond, or rely on the WS layer? Behavior under missed heartbeat?
- ABAP push channel URL conventions (`/sap/bc/apc/...`): does the URL contract surface in the API in a way that a consumer can plug in their channel without rewriting the module?
- CSRF/XSRF token handling on connect (the SAP gateway requires it for non-GET; APC inherits the same shape).
- Multi-subscription multiplexing: can the module fan out one channel to multiple subscribers, or does it open one socket per subscription?
- Teardown ordering relative to `Component.exit`: does the WS close cleanly, or does an in-flight handler fire against a torn-down context?
- FLP-hidden behavior: when the FLP app is hidden (not destroyed), does the module pause/resume cleanly? Browser visibility-API integration?
- Re-init in same FLP tab after app close+reopen: clean reconnect, or does the previous socket leak?

### Lens 4: FLP lifecycle fitness

Page-global side-effects, multi-instance safety, restart semantics. Anchors:

- Component-scoped state vs module-closure state. The project memory rule: SAPUI5 caches factory results for the page lifetime; a `let cache = null` at factory scope survives across app restarts. Any `let`/`const` at module top-level holding mutable state is suspect.
- Matched detach/unsubscribe for every page-global subscribe (`EventBus`, `Theming.attachApplied`, `Localization.attachChange`, `Messaging.registerObject`, etc.) in `exit`/`destroy`.
- Multi-instance safety: two FLP tabs running the same app, two different apps both consuming this module in the same FLP. Is module-level state keyed by component identity, or are tabs sharing state they shouldn't?
- Cross-app navigation via cross-app intent (`#SemanticObject-action?...`): does state survive or not, as expected?
- `IAsyncContentCreation` propagation through nested components; the demo-app Component declares it, but nested components loaded via `ComponentContainer` are not async by default.
- Lifecycle hooks return `void`. Since 1.120, returning anything (including a Promise from `async onInit`) logs an error and is scheduled to fail. Audit every `onInit`/`onExit`/`onBeforeRendering`/`onAfterRendering` for return-value leakage.
- Clean re-init after FLP app close+reopen in same shell session.
- Theme re-application (`Theming.attachApplied`) on theme change after init: does the module react, or is its first paint frozen?

### Lens 5: Declarative XML DX (modules with declarative surface)

Applicability rule: lens 5 runs against a module if and only if it ships a `*.gen.d.ts` (i.e. is a UI5 control declared in `library.ts`) or ships a renderable XML fragment. By that rule, lens 5 applies to `gridvis/advancedtablar`, `gridvis/tablar`, `gridvis/dynamicgrid`, `gridvis/tote`, `dialog`, and `scanner`. It does not apply to `odata`, `messaging`, `messageBoxSequencer`, `websocket`, `focus` (controller-scoped helper, no XML surface).

Two halves: surface, and composition as a dependent.

**Surface anchors:**

- Typed properties resolvable in XML; aggregation cardinality matches intent; event arg shapes accurate.
- Enum imports follow project pattern: string-literal union in `.ts`, plain object value in `library.ts`, `DataType.registerEnum` in `Lib.init({ types: [...] })`. Compare with string literals (`=== "warning"`). Never `import X from "./X"` at runtime; UI5 treats it as a pseudo-module and resolves to `undefined`.
- `core:require` paths resolvable from a representative consumer manifest.
- `*.gen.d.ts` accurate (regenerated via `npm run generate-interfaces` in `packages/lib`); JSDoc on source informative even if generator mangles it (project memory: don't condense source to fix generator output).
- `ui5-mcp run_manifest_validation` clean on the demo-app manifest where the module's XML view lives.
- Formatters tolerate `undefined`/`null`; every parameter is null-safe.

**Composition-as-dependent anchors:**

- Model-name inheritance from XML parent: does a model declared on the parent reach the child without explicit re-binding?
- Binding-context propagation: does an `objectBinding`/`elementBinding` on the parent reach the child's aggregations?
- Parent re-render survival: when the XML parent re-renders, does the child preserve user-driven state (selection, focus, scroll position, editing state)?
- Lifecycle ordering: child `init` vs parent `onBeforeRendering`/`onAfterRendering`; child `onAfterRendering` runs after the child has DOM in the parent's tree.
- Aggregation alteration through bindings vs imperative `addX`/`removeX`: when consumer code mixes both, the imperative writes shouldn't get reverted on the next binding refresh.
- `IAsyncContentCreation`: nested-component fragments load async without race conditions.

## EWM V4 reference model

The OData V4 service used by the demo-app mockserver to test binding fitness. Standard EWM entities, standard keying, standard navigations: what an EWM developer would expect.

### Entities (canonical names + key fields)

| Entity                     | Key                                  | Notes                                                                                                                  |
| -------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `Warehouse`                | `LgnumKey` (warehouse number)        | Root of warehouse-scoped model. Description, time zone, default storage type, plant/storage-location reference.        |
| `StorageType`              | `LgnumKey` + `Lgtyp`                 | 1:N child of `Warehouse`. Type code, description, putaway/removal strategy fields where realistic.                     |
| `StorageSection`           | `LgnumKey` + `Lgtyp` + `Lgber`       | 1:N child of `StorageType`. Optional layer (some demos can skip, then bins are direct children of type).               |
| `StorageBin`               | `LgnumKey` + `Lgpla`                 | Addressable by warehouse + bin coordinate. Back-nav to current HUs (`StorageBin/HUs`) for bin-centric views.           |
| `HandlingUnit`             | `Lenum` (HU number)                  | HU type, packaging material, gross/net weight, volume, status, reference to current `StorageBin`. Inner-HU nesting.    |
| `HUItem`                   | `Lenum` + `Veposnr` (HU item number) | Quantity + UoM + batch + stock type. Either a `Product` reference or a nested `HandlingUnit` (HU-in-HU).               |
| `Product`                  | `Matnr` (product/material number)    | Modern EWM uses `Product`; classic material master fields are referenced via nav. Description, base UoM, product type. |
| `Batch`                    | `Matnr` + `Charg`                    | Optional. Referenced from `HUItem` when stock is batch-managed.                                                        |
| `StockType` / `StockUsage` | code                                 | Reference data. Referenced from `HUItem` for stock posture (`F1` available, `F2` quality, etc.).                       |

### Navigations

```
Warehouse
  ├── StorageTypes (1:N)
  │     └── StorageSections (1:N, optional)
  │           └── StorageBins (1:N)
  │                 └── HUs (0:N, HUs currently parked in this bin)
  └── HandlingUnits (1:N, convenience root for warehouse-wide HU views)

HandlingUnit
  ├── HUItems (1:N)
  │     ├── Product (N:1)
  │     ├── Batch (N:1, optional)
  │     ├── StockType (N:1)
  │     └── InnerHandlingUnit (N:1, optional, HU-in-HU)
  ├── StorageBin (N:1)
  └── PackagingMaterial → Product (N:1)
```

### V4 specifics in scope on this branch

- **Draft** on edit flows where realistic (HU split/merge, quantity adjustments, status changes). Tested through `gridvis/advancedtablar` two-way binding scenarios.
- **`requestSideEffects`** after HU move/pack/unpack/quantity-adjust. The mockserver implements representative side-effect groups so side-effect-driven refresh paths get exercised.
- **`$expand` cost** on deep navigations (`Warehouse/StorageTypes/StorageBins/HUs/HUItems`). Demo views should not fetch the full tree by default; binding patterns that lazy-load via paged contexts are the test.
- **`$apply`** for stock-aggregation views (HU count per bin, total weight per storage type) where a gridvis demo view exercises it.
- **`$count`** separation from item fetch, including `$count=true` on list bindings.

### Consumption patterns the demo views must cover

- `AdvancedTablar` bound to **`HandlingUnit`** filtered/grouped by `StorageBin` (warehouse-floor view).
- `AdvancedTablar` bound to **`StorageBin`** with `$expand=HUs` (bin-centric view).
- `AdvancedTablar` bound to **`StorageType`** listing its bins (drill-down view).
- HU-move scenarios round-trip through V4 `requestSideEffects` against `StorageBin/HUs`. Two-way binding propagates the move without consumer JS in the middle.
- HU-in-HU nesting renders as a tablar-of-tablars (or equivalent) without flattening on the consumer side.

If today's `AdvancedTablar` API can't follow these navigations cleanly with one-way _and_ two-way bindings, the API gets reshaped. The EWM model is the fixed reference.

## Per-module audit-file shape

Each module audit lives at `docs/audits/<module>.md`. Working scratch tracker; not load-bearing. Shape:

```markdown
# Audit: <module>

**Status:** in-progress | done
**Lenses applied:** 1 (JSONModel) · 2 (OData V2+V4) · 3 (WS-PCP) · 4 (FLP) · 5 (XML DX) [tick those that apply]

## Coverage table

| Lens          | Applied | Findings | No-concerns on |
| ------------- | ------- | -------- | -------------- |
| 1 JSONModel   | yes/no  | N        | Q3, Q7, Q12    |
| 2 OData V2+V4 | yes/no  | N        | …              |
| 3 WS-PCP      | yes/no  | N        | …              |
| 4 FLP         | yes/no  | N        | …              |
| 5 XML DX      | yes/no  | N        | …              |

## OData entity shape (modules where applicable)

<one paragraph: which entities, which navigations, V4 specifics that affect API decisions>

## Findings

### F1: <one-line title>

- **Symptom:** <what the consumer sees / what's wrong>
- **Where:** <file:line or API surface>
- **Lens:** <1 | 2 | 3 | 4 | 5>
- **Severity:** blocker | dx-paper-cut | nice-to-have
- **Recommendation:** <concrete fix>
- **Effort:** XS | S | M | L
- **Status:** open | shipped (`<commit-sha>`) | deferred (`<follow-up issue>`)

[…F2, F3…]

## Punch list (ordered)

1. <F-id>: <one-line>
2. …

## Verification

- [ ] `npm run check` clean
- [ ] Demo view renders without console noise
- [ ] Manual XML smoke (modules with XML surface)
- [ ] V2 demo view green (modules with V2 binding)
- [ ] V4 demo view green against EWM mockserver (modules where V4 is wired)
```

When a finding ships, it's struck-through in place and its `Status` flipped to `shipped (<sha>)`. Files stay in the repo so the PR's history of what was looked at survives merge.

## Stages (review checkpoints, not commit boundaries)

1. **Framework + EWM model written down.** This spec. Single commit.
2. **Pilots: `odata` + `gridvis/advancedtablar`.** All five lenses on advancedtablar; lenses 1, 2, 4 on odata. Includes V2+V4 mockserver scaffolding and at least one V4-bound `AdvancedTablar` demo view. Framework spec gets amended in this stage if the lenses crack on real use. Commit granularity natural; could be one commit or many.
3. **Remaining nine modules.** `messaging`, `messageBoxSequencer`, `dialog`, `websocket`, `focus`, `scanner`, `gridvis/tablar`, `gridvis/dynamicgrid`, `gridvis/tote`. Order driven by shared scaffolding: gridvis siblings after `advancedtablar` (they reuse the EWM model and V4 mockserver). After all 11, a `docs/audits/_cross-cutting.md` summary captures findings that recurred across modules.

After stage 3, the spec frontmatter flips from `draft` to `implemented` and `shipped_in` records the merge commit / PR.

## Verification (branch-level)

Before the PR is merged:

- All 11 module audits marked `done` (or every remaining open finding has a linked follow-up issue with a stated reason).
- `npm run check` clean on the branch tip.
- Demo-app boots cleanly. Every demo view that existed before the branch still renders without console noise (regression bar). New V4 demo views render against the mockserver.
- V2 + V4 mockserver in demo-app serves the EWM model. `gridvis/advancedtablar` V4 demo view exercises HU/bin/storage-type consumption patterns end-to-end including at least one two-way write-back path.
- `_cross-cutting.md` summary written.

## Non-goals

- Designing a universal plugin/delegate architecture across modules. Per-issue-#7 the delegate decision is _local_ to each module. Some modules will get a delegate; most won't.
- Changing the public API of any module _gratuitously_. API reshapes happen only where a finding shows the current shape doesn't bind cleanly to the EWM/OData reference, or breaks under FLP/XML composition realities.
- Wiring V4 bindings for every module. Minimum is one gridvis control (proposal: `advancedtablar`). Remaining gridvis controls follow if the V4 service generalizes; otherwise a follow-up issue with reason.
- Migrating any consumer code outside `packages/demo-app/`.
- Moving the audit files to a permanent home. They're scratch and stay in `docs/audits/` for traceability; cleanup-or-keep decision deferred.

## Open questions

- Does the demo-app mockserver extension implement V4 from scratch, or use an existing helper library? Settled in stage 2 when the work is touched.
- For modules where today's API _almost_ fits the EWM shape with one rename, is the rename a breaking change worth taking on a 0.1.0 pre-release library? Project memory says `@since` stays at `0.1.0` for everything, so additive renames are cheap; breaking removals get flagged in the audit file's recommendation and called out in the PR description.
- Whether `gridvis/tote` and `gridvis/dynamicgrid` get their own V4 demo views or share `advancedtablar`'s service. Decided per-module in stage 3.
