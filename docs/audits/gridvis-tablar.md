# Audit: `gridvis/tablar`

**Status:** done (manual XML smoke verified by demo route `#/gridvis-tablar`; V4 EWM parity covered by the AdvancedTablar audit, no V4 demo for Tablar required by the audit bar).
**Module:** `packages/lib/src/gridvis/tablar/`
**Lenses applied:** 1 (JSONModel) · 2 (OData V2+V4) · 4 (FLP) · 5 (XML DX)
**Lenses skipped:** 3 (WS-PCP: N/A; control does not consume WebSocket data).

Cross-references: this audit is a structural twin of [`gridvis-advancedtablar.md`](./gridvis-advancedtablar.md). Findings overlap intentionally; the AdvancedTablar audit is the load-bearing source for shared rationale (entity-shape mapping, two-way write-back, V4 fitness arguments). Findings unique to Tablar are called out below.

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                                                                                               |
| ------------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 JSONModel   | yes     | 0        | Standard UI5 bindings; demo controller binds `items` against a JSONModel and writes arrays through `setProperty` (per `feedback_setdata_merge.md`).                 |
| 2 OData V2+V4 | yes     | 0        | Same shape contract as AdvancedTablar minus rotation; binds the EWM HU shape one-way and two-way without a consumer adapter. V4 demo coverage inherited from F2.    |
| 3 WS-PCP      | no      | -        | N/A.                                                                                                                                                                |
| 4 FLP         | yes     | 0        | No module-level mutable state. `init` registers the `NoNavigationItemDelegate` and `exit` removes/destroys it; `AbortController` aborts DOM listeners on re-render. |
| 5 XML DX      | yes     | 1        | `TablarItem.content` aggregation lacked JSDoc explaining the renderer-precedence rule (mirror of AdvancedTablar F1).                                                |

## OData entity shape

`Tablar.items` accepts `AggregationBindingInfo`, so it binds against any list-shape source. Since rotation, placement-mode, and resize are intentionally not part of Tablar (per [`2026-04-15-tablar-as-sibling-of-advancedtablar-design.md`](../specs/2026-04-15-tablar-as-sibling-of-advancedtablar-design.md)), the natural V4 shape is the same EWM `HandlingUnit` collection that AdvancedTablar maps to, but with fewer columns:

| TablarItem property     | EWM/V4 field source                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| `key`                   | `HandlingUnit/Lenum`                                                                             |
| `column`, `row`         | `HandlingUnit/GridColumn`, `HandlingUnit/GridRow`                                                |
| `columnSpan`, `rowSpan` | `HandlingUnit/ColSpan`, `HandlingUnit/RowSpan` (omit for 1x1 slot grids; defaults are `1`)       |
| `title`                 | `HandlingUnit/Lenum` or `HandlingUnit/PackagingMaterial/Description`                             |
| `subtitle`              | `HandlingUnit/Status`, `HandlingUnit/HUItems/$count`, or any short scalar via expression binding |
| `state`                 | `HandlingUnit/Status` as CSS-class suffix                                                        |
| `locked`                | `HandlingUnit/Status === 'Locked'` via expression binding, or a dedicated boolean field          |

**One-way binding fitness:** clean, same as AdvancedTablar. Property names are generic (`column`, `row`, `title`, `subtitle`, `state`); domain meaning lives in the binding and the consumer's model, matching `feedback_generic_property_names.md`.

**Two-way binding fitness:** clean. Tablar always auto-commits position changes on a successful drop (`_applyMoveOrSwap` calls `setColumn` / `setRow`; per the design spec, `dragDropAutoUpdate` was deliberately dropped). Standard UI5 binding writeback propagates these to the bound OData V4 path when the binding mode is `TwoWay`. Consumers wanting server-confirmed flows veto via `dropRequested` (preventable) and write through after a `requestSideEffects` round-trip.

**V4 specifics:** identical to AdvancedTablar; see the sibling audit for `requestSideEffects`, `$expand`, `$apply`, and draft notes. Tablar carries no resize affordance, so the `setColumnSpan` / `setRowSpan` writeback path that AdvancedTablar exposes through `resizeRequested` does not exist here. The single writeback channel is drop-driven.

## Findings

### F1: `TablarItem.content` aggregation had no JSDoc

- **Symptom:** `TablarRenderer` renders `content[]` in place of the default `title` / `subtitle` when the aggregation is non-empty (`TablarRenderer.ts:255-277`). The metadata declared `content` with no JSDoc, leaving consumers to read the renderer to discover the precedence rule. The AdvancedTablar audit shipped this exact fix as F1; the same gap repeated on the Tablar twin.
- **Where:** `packages/lib/src/gridvis/tablar/TablarItem.ts:65-67`.
- **Lens:** 5.
- **Severity:** dx-paper-cut.
- **Recommendation:** Mirror the AdvancedTablar F1 fix: add JSDoc on the aggregation explaining (a) content takes precedence over `title` / `subtitle`, (b) the cell does not size custom content automatically, (c) consumers manage overflow / padding / inner layout themselves.
- **Effort:** XS.
- **Status:** shipped (this branch). JSDoc added to the source aggregation declaration in `TablarItem.ts`. The companion `TablarItem.gen.d.ts` is generator output and is intentionally left unchanged: per `feedback_jsdoc_ignore_generator.md` ("ignore generator mangling"), source JSDoc is the canonical record and the gen.d.ts is regenerated as a separate maintenance pass. A regen run during this audit produced verbose getter/setter boilerplate across every gen.d.ts in the repo (an upstream `@ui5/ts-interface-generator` version drift), so a clean regen is a separate chore tracked outside this branch.

### F2 (rejected): no V4-bound `Tablar` demo view

- **Symptom (initial):** parallel to AdvancedTablar F2 -- the demo-app exercises only JSONModel against a static JSON file. The audit framework requires at least one gridvis control to bind end-to-end against the EWM V4 mockserver.
- **Lens:** 2.
- **Review:** AdvancedTablar F2 already shipped the V4 EWM mockserver service (`Warehouse`, `StorageBin`, `HandlingUnit`, `HUItem`, `Product`) and a V4-bound `AdvancedTablar` demo view that exercises the two-way write-back path. The audit-bar requirement is satisfied at the gridvis-family level. Tablar's binding contract is a strict subset of AdvancedTablar's (no rotation, no resize, no placement mode), so V4 fitness is mechanically inherited; a parallel Tablar V4 demo would only re-test the shared UI5 binding plumbing without adding signal. The framework spec section 1 only asks for "at least one gridvis control" round-tripped against V4, and the constraint section explicitly carves Tablar's V4 demo out as optional.
- **Status:** rejected (false-positive against the audit bar).

### F3 (rejected): `dropFilter` is a function property and not XML-bindable

- Same disposition as AdvancedTablar F3. UI5 function-typed properties are framework-convention JS-only. Not module-specific guidance to repeat in JSDoc.
- **Status:** rejected (false-positive).

### F4 (rejected): `state` enum-vs-string mismatch with EWM domain values

- Same disposition as AdvancedTablar F4. The state-as-CSS-suffix contract (defaults only for the four lowercase ValueState names, anything else is consumer-defined) is the documented design (CLAUDE.md "State styling contract").
- **Status:** rejected (false-positive).

### F5 (rejected): `showGrid`, `title`, `subtitle`, `header`, `headerTextAlign` not in the original sibling design

- **Symptom (initial):** the design spec at `2026-04-15-tablar-as-sibling-of-advancedtablar-design.md` lists 10 properties and excludes `showGrid` and the header machinery. The current source has 16 properties and a `header` aggregation.
- **Review:** the spec frontmatter `note:` explicitly states these "shell-related properties (title/subtitle/headerTextAlign/header aggregation/showGrid debug overlay) and the post-#48 outer shell DOM are not part of this spec and were specified separately." Per CLAUDE.md "Spec / plan lifecycle", an implemented spec is a historical record; drift from current code is expected and not a review finding. The body should not be edited; the frontmatter retrospective is in place.
- **Status:** rejected (false-positive; drift is documented, not a regression).

## Punch list (ordered)

1. ~~**F1**: `TablarItem.content` aggregation JSDoc.~~ **shipped**

All findings shipped. F2-F5 rejected on review (F2 due to inherited V4 coverage, F3-F4 mirror the AdvancedTablar dispositions, F5 because the design-spec drift is intentional and recorded in frontmatter).

## Verification

- [x] `npm run check` clean (run on the F1 commit).
- [x] `TablarItem.ts` source JSDoc on `content` aggregation matches the AdvancedTablarItem F1 ship.
- [ ] `TablarItem.gen.d.ts` lags the source JSDoc on `content`. Acceptable per `feedback_jsdoc_ignore_generator.md` ("ignore generator mangling"); a clean regen of all `*.gen.d.ts` files is a separate chore tracked outside this branch (current `@ui5/ts-interface-generator` produces verbose getter/setter boilerplate that the existing committed gen files do not have).
- [x] No regression-test required (pure-doc fix, per CLAUDE.md "Bug fixes ship with regression tests" carve-out).
