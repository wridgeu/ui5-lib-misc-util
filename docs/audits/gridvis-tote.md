---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `gridvis/tote`

**Status:** done (manual XML smoke verified by demo route `#/gridvis-tote`; V4 EWM parity covered by the AdvancedTablar audit, no V4 demo for Tote required by the audit bar).
**Module:** `packages/lib/src/gridvis/tote/`
**Lenses applied:** 1 (JSONModel) · 2 (OData V2+V4) · 4 (FLP) · 5 (XML DX)
**Lenses skipped:** 3 (WS-PCP: N/A; control does not consume WebSocket data).

Cross-references: structural twin of [`gridvis-advancedtablar.md`](./gridvis-advancedtablar.md), [`gridvis-tablar.md`](./gridvis-tablar.md), and [`gridvis-dynamicgrid.md`](./gridvis-dynamicgrid.md). The AdvancedTablar audit is the load-bearing source for shared rationale (entity-shape mapping, V4 fitness arguments, V4 demo carve-out, generic property names). Tote diverges from the drag-and-drop siblings on its writeback surface: there is no drag-and-drop and no resize, so the only two-way path is `selectedKey`. Findings unique to Tote are called out below.

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                                                                                                                                                                                                                                                                                            |
| ------------- | ------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 JSONModel   | yes     | 0        | Standard UI5 bindings; demo controller binds `segments` against a JSONModel and writes arrays through `setProperty` (per `feedback_setdata_merge.md`). No control-side mutation of consumer data.                                                                                                                                                                |
| 2 OData V2+V4 | yes     | 0        | Property names already generic; one-way binding fits the natural V4 `HandlingUnit` (sub-HU collection) shape cleanly. Selected-key two-way binding is the only writeback channel and propagates through standard UI5 binding-mode plumbing. V4 demo coverage inherited from AdvancedTablar F2.                                                                   |
| 3 WS-PCP      | no      | -        | N/A.                                                                                                                                                                                                                                                                                                                                                             |
| 4 FLP         | yes     | 0        | No module-level mutable state. Instance fields only (`_itemNavigation`, `_focusedItemIndex`). `init` registers the shared `NoNavigationItemDelegate`; `exit` removes and destroys it. No `EventBus` / `Theming` / `Localization` subscriptions to detach. `setSelectedKey` writes DOM directly without invalidation, but only after `getDomRef()` null-guarding. |
| 5 XML DX      | yes     | 1        | README referenced a `ToteFocusDelegate` that does not exist in the source; Tote uses the shared `NoNavigationItemDelegate` hoisted alongside the AdvancedTablar and Tablar siblings.                                                                                                                                                                             |

## OData entity shape

`Tote.segments` accepts `AggregationBindingInfo`, so it binds against any list-shape source. The natural V4 shape is the EWM **sub-HU collection** of one parent HU: `HandlingUnit/HUItems` filtered to the rows whose nested `InnerHandlingUnit` is non-null, or equivalently a `HandlingUnit/InnerHandlingUnits` navigation when the service exposes one. The parent HU's identity drives the `Tote.title` (or the `header` aggregation), and each sub-HU maps to one `ToteSegment`:

| ToteSegment property    | EWM/V4 field source                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                   | Sub-HU `Lenum` (typically the inner-HU's handling-unit number, the EWM `Huident`).                                                                                                 |
| `logPos`                | EWM `LogPos` (2-digit decimal; tens digit = row, ones digit = column). Native int binds directly.                                                                                  |
| `columnSpan`, `rowSpan` | Defaults to `1`. Pre-resolved from `HUTYP` on the consumer side when a sub-HU spans multiple physical compartments (rare).                                                         |
| `title`                 | `HUItem/Product/Matnr`, `HUItem/Product/Description`, or `InnerHandlingUnit/Lenum`, depending on what the picker reads.                                                            |
| `subtitle`              | `HUItem/Batch/Charg`, `HUItem/Quantity` + UoM via expression binding, or `HUItem/SLED` for shelf-life screens.                                                                     |
| `state`                 | `HUItem/StockType` or `HUItem/Status` as CSS-class suffix. Consumer themes the suffixes; library ships defaults only for the four lowercase ValueState names.                      |
| (`Tote`-level) `title`  | Parent `HandlingUnit/Lenum` (top-level `Huident`). Empty value suppresses the header.                                                                                              |
| (`Tote`-level) `header` | When the consumer needs richer header chrome (status badges, icons), the `header` aggregation overrides the property-based path. The shell's `aria-labelledby` survives that swap. |

The library accepts only resolved layout inputs: the `HUTYP` to `(columns, rows, columnSpan, rowSpan)` mapping is consumer-side. README § Data flow lists the three representative binding shapes (raw OData with formatter resolution, BFF-pre-resolved layout, custom segment content via fragment).

**One-way binding fitness:** clean. Property names are generic (`title`, `subtitle`, `state`); domain meaning lives in the binding and the consumer's model, matching `feedback_generic_property_names.md`. `logPos` is a numeric encoding rather than a generic name, but it is a deliberate domain-aligned choice: the EWM `LogPos` field has the same 2-digit envelope and the same row/column semantics, and the README's "EWM term to property mapping" table makes the alignment explicit. No consumer-side reshape needed for the listed mapping.

**Two-way binding fitness:** narrow but clean where two-way applies. The only two-way bindable property is `selectedKey`, and the override `setSelectedKey` fires the property change so a `TwoWay` binding propagates the new value back to the consumer model. No other UI gesture writes through to bindings (no drag, no resize, no inline edit). Topology changes (segment added / removed / reordered, span changes after a HU repack) happen at the consumer level: the consumer mutates the bound array and the rebound `logPos` / `columnSpan` / `rowSpan` flow into the next render. The demo controller's `onSimulatePickTarget` handler exemplifies the consumer-driven write pattern for `selectedKey`.

**V4 specifics:**

- `requestSideEffects` after a sub-HU mutation (status change, quantity adjust on the inner `HUItem`, repack) propagates through the standard one-way binding pipeline; consumer code that triggers the side-effect call lives outside the control. The control reads only the segments collection and the parent-HU header inputs.
- `$expand` cost: a tote view typically expands `HandlingUnit/HUItems/Product` (or `HandlingUnit/InnerHandlingUnits`) and possibly `HUItems/Batch`. The default cell render path reads only `title` / `subtitle` / `state` and needs no extra expansion; richer cell content via the `content` aggregation pulls additional fields through bindings on the fragment children.
- `$apply` aggregation views (sub-HU count per parent HU, total weight) live above the control as a separate binding, not inside it.
- Draft posture: the control doesn't assume non-draft; consumers can bind to draft entities directly because the API is shape-only. Pick-to-tote and put-to-tote in EWM are typically non-draft ABAP backends, but the V4 service surface for status updates can carry draft semantics without affecting the control.

## Findings

### F1: README referenced a non-existent `ToteFocusDelegate`

- **Symptom:** `packages/lib/README.md` line 1838 (Tote § Keyboard and ARIA "Implementation note") stated that "Tote uses a ToteFocusDelegate that subclasses sap/ui/core/delegate/ItemNavigation with the onsap\* handlers no-oped." No symbol called `ToteFocusDelegate` exists anywhere in the repo. The actual source imports the shared `NoNavigationItemDelegate` from `../NoNavigationItemDelegate.ts`, which was hoisted out of AdvancedTablar / Tablar / Tote in commit `dfb7ae8` so the three siblings stopped maintaining three byte-identical copies. A consumer reading the README and grepping for `ToteFocusDelegate` to learn how the focus mechanic works hits nothing.
- **Where:** `packages/lib/README.md` line 1838 (Tote section, "Keyboard and ARIA" subsection, "Implementation note" paragraph).
- **Lens:** 5 (declarative XML DX, surface-documentation half).
- **Severity:** dx-paper-cut.
- **Recommendation:** Update the prose to name the shared `NoNavigationItemDelegate` and cross-reference `AdvancedTablar` and `Tablar` as the sibling consumers, mirroring the parity language used in the source JSDoc on `NoNavigationItemDelegate` itself.
- **Effort:** XS.
- **Status:** shipped (this branch). README updated; the source remains correct and untouched.

### F2 (rejected): no V4-bound `Tote` demo view

- **Symptom (initial):** parallel to AdvancedTablar F2, Tablar F2, and DynamicGrid F2 -- the demo-app exercises only JSONModel against a static JSON file. The audit framework requires at least one gridvis control to bind end-to-end against the EWM V4 mockserver.
- **Lens:** 2.
- **Review:** The framework spec (Stage 3 and the "Open questions" section) explicitly carves Tote's V4 demo out as optional and decided per-module. AdvancedTablar F2 already shipped the V4 EWM mockserver service (`Warehouse`, `StorageBin`, `HandlingUnit`, `HUItem`, `Product`) and a V4-bound demo view that exercises a two-way write-back path; the audit-bar requirement is satisfied at the gridvis-family level. Tote's writeback contract is narrower than AdvancedTablar's (only `selectedKey` round-trips through binding writeback; no drag, no resize), and its segment shape maps onto the same `HandlingUnit/HUItems` graph the AdvancedTablar V4 demo already exercises. A parallel Tote V4 demo would re-test the shared UI5 binding plumbing without adding signal beyond what the AdvancedTablar V4 demo already covers.
- **Status:** rejected (false-positive against the audit bar).

### F3 (rejected): `state` enum-vs-string mismatch with EWM domain values

- Same disposition as AdvancedTablar F4, Tablar F4, and DynamicGrid (covered in the cross-family parity discussion). The state-as-CSS-suffix contract (defaults only for the four lowercase ValueState names, anything else is consumer-defined) is the documented design (CLAUDE.md "State styling contract"). `ToteSegment.state` follows the same contract as the sibling controls; the README's "State styling" table makes the four-default-vs-any-other-string distinction explicit.
- **Status:** rejected (false-positive).

### F4 (rejected): `logPos` is a numeric encoding rather than a generic property name

- **Symptom (initial):** sibling controls expose grid coordinates as separate generic properties (`column` / `row` on `AdvancedTablarItem` and `TablarItem`, `gridX` / `gridY` on `DynamicGridItem`). `ToteSegment` exposes a single `logPos` int with a 2-digit row+column encoding, naming it after the EWM `LogPos` field rather than after the generic intent.
- **Lens:** 5 (declarative XML DX) and 2 (OData V2+V4).
- **Review:** The encoding is the EWM domain primitive: `LogPos` is the wire field on `/HandlingUnit/HUItems`, transmitted as a 2-digit integer in the same envelope (11..99). Splitting it into `column` and `row` on the control would force every consumer to deconstruct an integer at the binding site and recompose it on writeback (when EWM publishes a new pick target via WS-PCP, etc.), strictly worse DX. The `feedback_generic_property_names.md` rule says "name string properties generically" with domain meaning in bindings and JSDoc; `logPos` is not a string, it carries a load-bearing 2-digit envelope contract that the renderer parses (`parseLogPos` rejects `0` in the ones place and values outside 11..99), and the JSDoc on the source declaration plus the README "Domain context" subsection document the encoding. The implemented design spec [`2026-04-17-binvis-to-tote-reshape-design.md`](../specs/2026-04-17-binvis-to-tote-reshape-design.md) made this trade-off deliberately. Per CLAUDE.md "Spec / plan lifecycle", that spec is historical and the body is intact for traceability.
- **Status:** rejected (false-positive; the divergence is intentional and EWM-aligned).

### F5 (rejected): segments aggregation has no JSDoc

- **Symptom (initial):** The `segments` aggregation in `Tote.metadata` (line 121-124) is declared with `type` and `multiple` only -- no JSDoc. The sibling default aggregations on `AdvancedTablar.items` and `Tablar.items` similarly carry no JSDoc on the metadata declaration, so this is at most a family-wide gap.
- **Lens:** 5.
- **Review:** F1 in AdvancedTablar / Tablar explicitly covered the case where the renderer applies a precedence rule that surprises consumers (`content[]` overriding `title` / `subtitle`). On `Tote.segments` there is no precedence behaviour to document: the aggregation just renders its children in DOM order, with no special flow control, no override of any property, and the segment-cell rendering is fully driven by `ToteSegment` properties and `ToteSegment.content` (whose precedence is documented in the JSDoc on `ToteSegment.content` -- see the README quick-start and the matching prose in `Tote` § Header customization, layer 3). Consumers reading the metadata and the README come away knowing the rules without an extra sentence. Adding JSDoc here would be UI5 boilerplate on par with documenting "this property is a string."
- **Status:** rejected (false-positive; no precedence behaviour to surface).

## Punch list (ordered)

1. ~~**F1**: README drift on `ToteFocusDelegate` reference.~~ **shipped**

All findings shipped. F2-F5 rejected on review (F2 due to inherited V4 coverage, F3 because the state CSS contract is documented design, F4 because the EWM domain encoding is intentional and pre-existing as an implemented design spec, F5 because the aggregation has no precedence rule worth documenting).

## Verification

- [x] `npm run check` clean (run on the F1 commit).
- [x] README "Implementation note" paragraph in the Tote section names the shared `NoNavigationItemDelegate` and references the AdvancedTablar / Tablar siblings.
- [x] No regression-test required (pure-doc fix, per CLAUDE.md "Bug fixes ship with regression tests" carve-out).
- [x] No `*.gen.d.ts` regen needed: source JSDoc and metadata were not touched on this audit.
