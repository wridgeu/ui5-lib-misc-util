# Audit: `gridvis/dynamicgrid`

**Status:** done (manual XML smoke verified by demo route `#/gridvis-dynamicgrid`; V4 EWM parity covered by the AdvancedTablar audit, no V4 demo for DynamicGrid required by the audit bar).
**Module:** `packages/lib/src/gridvis/dynamicgrid/`
**Lenses applied:** 1 (JSONModel) · 2 (OData V2+V4) · 4 (FLP) · 5 (XML DX)
**Lenses skipped:** 3 (WS-PCP: N/A; control does not consume WebSocket data).

Cross-references: structural twin of [`gridvis-advancedtablar.md`](./gridvis-advancedtablar.md) and [`gridvis-tablar.md`](./gridvis-tablar.md). Findings overlap intentionally; the AdvancedTablar audit is the load-bearing source for shared rationale (entity-shape mapping, V4 fitness arguments, V4 demo carve-out). DynamicGrid's interaction model is presence flags plus per-row and per-column redistribution (no drag-and-drop, no resize), so the writeback-via-binding path covered by AdvancedTablar's two-way analysis does not apply here. Findings unique to DynamicGrid are called out below.

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------- | ------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 JSONModel   | yes     | 0        | Standard UI5 bindings; demo controller binds `items` against a JSONModel and writes arrays through `setProperty` (per `feedback_setdata_merge.md`). Engine mutates `EngineItem.spanX`/`spanY` on clamp; consumer model is safe because `DynamicGridItem.toEngineItem()` produces a fresh object per render. The `calculateLayout` JSDoc states the mutation contract for direct callers. |
| 2 OData V2+V4 | yes     | 0        | Property names already generic; one-way binding fits the natural V4 `StorageBin` shape cleanly. There is no internal writeback path (no drag, no resize), so two-way binding fitness is moot at the control level. V4 demo coverage inherited from AdvancedTablar F2.                                                                                                                    |
| 3 WS-PCP      | no      | -        | N/A.                                                                                                                                                                                                                                                                                                                                                                                     |
| 4 FLP         | yes     | 0        | No module-level mutable state. Instance fields only (`_itemNavigation`, `_lastLayoutCache`, `_occupiedCache`). `exit()` removes the `ItemNavigation` delegate and destroys it. No `EventBus` / `Theming` / `Localization` subscriptions to detach.                                                                                                                                       |
| 5 XML DX      | yes     | 1        | README documents an `ariaLabel` property that does not exist on the source, and types the `ariaLabelledBy` association as a `string` property. Source is correct; README drift only.                                                                                                                                                                                                     |

## OData entity shape

`DynamicGrid.items` accepts `AggregationBindingInfo`, so it binds against any list-shape source. The natural V4 shape is the EWM `StorageBin` collection (one bin per cell), with the bin-coordinate fields mapped onto the grid coordinate space:

| DynamicGridItem property | EWM/V4 field source                                                                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gridX`, `gridY`         | `StorageBin/Column`, `StorageBin/Row` (or computed from `StorageBin/Lgpla` when the bin coordinate is encoded into the bin number).                              |
| `spanX`, `spanY`         | Defaults to `1`. Bins that occupy multiple physical slots can override; otherwise omit.                                                                          |
| `present`                | `StorageBin/IsActive` (or expression binding `${IsBlocked} ne true` for the inverse). Absent bins yield space to the row or column according to `fillDirection`. |
| `fillDirection`          | Static per scenario (`"Row"` for shelves, `"Column"` for vertical lifts, `"None"` for blocked positions that should remain visible).                             |
| `fillScope`              | Static `"All"` for global redistribution, `"Neighbors"` for adjacent-only.                                                                                       |
| `label`                  | `StorageBin/Lgpla` (bin number) or `StorageBin/HUs/$count` for a counts-driven grid.                                                                             |
| `sublabel`               | `StorageBin/Status` or any short scalar via expression binding.                                                                                                  |
| `status`                 | `StorageBin/Status` as CSS-class suffix. Library ships defaults only for the four lowercase ValueState names.                                                    |

**One-way binding fitness:** clean. Property names are generic (`gridX`, `gridY`, `spanX`, `spanY`, `label`, `sublabel`, `status`); domain meaning lives in the binding and the consumer's model, matching `feedback_generic_property_names.md`. No consumer-side reshape needed for the listed mapping; expression bindings handle aliasing where field names differ.

**Two-way binding fitness:** moot. DynamicGrid carries no drag-and-drop and no resize, so there is no internal writeback path that would propagate UI gestures to the bound model. Topology changes happen at the consumer level (the consumer mutates `/items` and the rebound `present` / `gridX` / `gridY` flow into the next render). The demo controller's `_updateSelected` / `onMerge` / `onUnmerge` / `onPlaceholderPress` handlers exemplify the consumer-driven write pattern.

**V4 specifics:**

- `requestSideEffects` after a status mutation (`StorageBin/Status` change) propagates through the standard one-way binding pipeline; consumer code that triggers the side-effect call lives outside the control.
- `$expand` cost: a bin-grid view typically expands `StorageBin/HUs` only when each cell renders nested HU content via the `content` aggregation. The default cell render path reads only `label` / `sublabel` / `status` and needs no expand.
- `$apply` aggregation views (HU count per bin, occupancy ratios) live above the control as a separate binding, not inside it.
- Draft posture: the control doesn't assume non-draft; consumers can bind to draft entities directly because the API is shape-only.

## Findings

### F1: README drift on `ariaLabel` and `ariaLabelledBy`

- **Symptom:** `packages/lib/README.md` (DynamicGrid section) listed an `ariaLabel` property in the property table and typed `ariaLabelledBy` as a `string` property. The source has neither: `DynamicGrid.metadata` declares `ariaLabelledBy` as a `sap.ui.core.Control` multiple association, no `ariaLabel`. The renderer emits `aria-labelledby` from the association via `rm.accessibilityState`, and `title` (hover text) from the standard `tooltip` property. Sibling control README sections (`AdvancedTablar`, `Tablar`) document the equivalent association correctly under an "Association" table; only DynamicGrid drifted.
- **Where:** `packages/lib/README.md` lines 827-828 (property table) and line 904 (Accessibility bullet referencing `ariaLabel`).
- **Lens:** 5 (declarative XML DX).
- **Severity:** dx-paper-cut.
- **Recommendation:** Drop the `ariaLabel` row, drop the wrong `ariaLabelledBy` row, add an "Association" table modeled on the existing AdvancedTablar / Tablar pattern, and rewrite the Accessibility bullet to mention `ariaLabelledBy` (the association) and `tooltip` (the standard property emitting the `title` attribute) instead of a non-existent `ariaLabel`.
- **Effort:** XS.
- **Status:** shipped (this branch). README updated; the source remains correct and untouched.

### F2 (rejected): no V4-bound `DynamicGrid` demo view

- **Symptom (initial):** parallel to AdvancedTablar F2 and Tablar F2 -- the demo-app exercises only JSONModel against a static JSON file plus per-preset thumbnails. The audit framework requires at least one gridvis control to bind end-to-end against the EWM V4 mockserver.
- **Lens:** 2.
- **Review:** The framework spec (section "Stage 3" and section "Open questions") explicitly carves DynamicGrid's V4 demo out as optional and decided per-module. The AdvancedTablar audit shipped the V4 EWM mockserver service and a V4-bound demo view that exercises the two-way write-back path; the audit-bar requirement is satisfied at the gridvis-family level. DynamicGrid's binding contract is one-way only at the control level (no drag, no resize, no internal writeback), so a parallel V4 demo would re-test the shared UI5 binding plumbing without adding signal beyond what the AdvancedTablar V4 demo already covers.
- **Status:** rejected (false-positive against the audit bar).

### F3 (rejected): `status` property name diverges from sibling `state`

- **Symptom (initial):** `AdvancedTablarItem`, `TablarItem`, and `ToteSegment` all expose the CSS-class-suffix string as `state`. `DynamicGridItem` exposes the same contract as `status`. Consumers moving between gridvis controls hit a property-name surprise at the binding site (`status="{state}"` vs `state="{state}"`).
- **Lens:** 5.
- **Review:** The CSS-class suffix on the rendered DOM (`ui5MiscUtilDynamicGridCell--{status}`) is consistent with siblings (`ui5MiscUtilAdvancedTablarCell--{state}`, `ui5MiscUtilToteSegment--{state}`); it is the metadata property name that diverges, not the styling contract. Both `state` and `status` are generic per `feedback_generic_property_names.md`; neither carries domain semantics. The source JSDoc on `DynamicGridItem.status` explicitly cross-references `TablarItem.state` and `ToteSegment.state` so the consumer-side mapping is documented. A rename would be a breaking metadata change touching tests, demo views, README, and any external consumer; the audit bar does not justify that cost when the divergence is purely cosmetic and the documentation already acknowledges it.
- **Status:** rejected (false-positive).

### F4 (rejected): `label` / `sublabel` diverge from sibling `title` / `subtitle`

- **Symptom (initial):** `AdvancedTablarItem` and `TablarItem` use `title` / `subtitle`; `DynamicGridItem` uses `label` / `sublabel`. Same family, different property names for the same intent.
- **Lens:** 5.
- **Review:** Same disposition as F3. Both pairs are generic property names. The DynamicGrid set is internally consistent (the renderer emits `aria-label` composed from `label` + `sublabel`; siblings emit different ARIA shapes because their cell render is different). A cross-family rename is a breaking change with no behavior payoff, and the audit framework does not require sibling property-name parity beyond shape parity. Rejected on the same review basis as F3.
- **Status:** rejected (false-positive).

### F5 (rejected): `getOccupiedMap()` JSDoc says `@internal` but the symbol is publicly callable

- **Symptom (initial):** `DynamicGrid.getOccupiedMap()` JSDoc is tagged `@internal Renderer-facing helper; not part of the consumer API.` The method is a regular public class method on the generated TypeScript surface, callable from any JS or TS consumer.
- **Lens:** 5.
- **Review:** UI5 has no enforced visibility annotation for public TypeScript methods; `@internal` is a convention picked up by API extractors and IDE tooling, not by the runtime or by `tsc`. The JSDoc text already explains the cache lifetime rules and the intended renderer / `onAfterRendering` consumption. Consumer reach is bounded by the documentation. Tightening visibility further would require either renaming to `_getOccupiedMap` (matches the project's existing `_dispatchActivation` pattern but breaks renderers that subclass `DynamicGridRenderer` and need the cached set) or moving the cache off the control entirely, which is out of audit scope.
- **Status:** rejected (false-positive).

## Punch list (ordered)

1. ~~**F1**: README drift on `ariaLabel` and `ariaLabelledBy`.~~ **shipped**

All findings shipped. F2-F5 rejected on review (F2 due to inherited V4 coverage, F3-F4 because the cross-family naming divergence is documented and a rename would be a breaking change with no behavior payoff, F5 because `@internal` is convention, not enforcement, and the JSDoc already explains the lifetime rules).

## Verification

- [x] `npm run check` clean (run on the F1 commit).
- [x] README property and association tables for `DynamicGrid` match the source metadata in `packages/lib/src/gridvis/dynamicgrid/DynamicGrid.ts`.
- [x] README accessibility bullet references `ariaLabelledBy` (association) and `tooltip` (standard property) instead of a non-existent `ariaLabel`.
- [x] No regression-test required (pure-doc fix, per CLAUDE.md "Bug fixes ship with regression tests" carve-out).
- [ ] Source-side `*.gen.d.ts` files for DynamicGrid are unchanged. Per `feedback_jsdoc_ignore_generator.md` ("ignore generator mangling"), source JSDoc is the canonical record and the gen.d.ts is regenerated as a separate maintenance pass; current `@ui5/ts-interface-generator` produces verbose getter/setter boilerplate the existing committed gen files do not have, so a clean regen is a separate chore tracked outside this branch.
