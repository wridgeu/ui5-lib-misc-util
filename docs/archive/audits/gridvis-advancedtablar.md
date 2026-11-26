---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `gridvis/advancedtablar`

**Status:** done (manual XML smoke + V4 round-trip verification deferred to branch-level merge gate)
**Module:** `packages/lib/src/gridvis/advancedtablar/`
**Lenses applied:** 1 (JSONModel) · 2 (OData V2+V4) · 4 (FLP) · 5 (XML DX)
**Lenses skipped:** 3 (WS-PCP: N/A; control does not consume WebSocket data).

## Coverage table

| Lens          | Applied | Findings | Notes                                                                          |
| ------------- | ------- | -------- | ------------------------------------------------------------------------------ |
| 1 JSONModel   | yes     | 0        | Standard UI5 bindings; expression bindings handle defensible defaults.         |
| 2 OData V2+V4 | yes     | 1        | Property names already generic; one-way binding fits cleanly. V4 demo missing. |
| 3 WS-PCP      | no      | -        | N/A.                                                                           |
| 4 FLP         | yes     | 0        | Module-level state is read-only. Teardown covers all listeners.                |
| 5 XML DX      | yes     | 1        | `content` aggregation lacked JSDoc explaining renderer precedence.             |

## OData entity shape

Aggregation `items` accepts `AggregationBindingInfo`, so it binds against any list-shape source. The natural V4 shape is a `HandlingUnit` collection (one HU per cell) with item-level properties mapped from EWM fields:

| AdvancedTablarItem property | EWM/V4 field source                                                                                                                                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `key`                       | `HandlingUnit/Lenum`                                                                                                                                                                                                                                                           |
| `column`, `row`             | A consumer-modelled spatial source: a CDS extension on the HU item, decoded `LogPos` against HU-type dimensions, a fixed grid implied by packaging material type, or a separate layout-extension entity (the V4 mockserver demonstrates the last shape via `_LayoutPosition`). |
| `columnSpan`, `rowSpan`     | Same source as `column`/`row`. For a slot-grid view (1x1 cells) consumers can omit these and use the defaults.                                                                                                                                                                 |
| `title`                     | `HandlingUnit/Lenum` (HU number) or `HandlingUnit/PackagingMaterial/Description` depending on the use case.                                                                                                                                                                    |
| `subtitle`                  | `HandlingUnit/Status`, `HandlingUnit/HUItems/$count`, or any short scalar via expression binding.                                                                                                                                                                              |
| `state`                     | `HandlingUnit/Status` (string), used as CSS-class suffix. Consumer themes the suffixes; library ships defaults only for the four ValueState lowercase names.                                                                                                                   |
| `locked`                    | `HandlingUnit/Status === 'Locked'` via expression binding, or a direct boolean field if the service exposes one.                                                                                                                                                               |
| `rotation`                  | `HandlingUnit/Rotation` (Edm.Int32). Native int binds directly to the int-typed UI5 enum.                                                                                                                                                                                      |
| `resizable`                 | `HandlingUnit/Resizable` if the service models it; otherwise leave default `true`.                                                                                                                                                                                             |

**One-way binding fitness:** clean. Property names are generic (`column`, `row`, `title`, `subtitle`, `state`); domain meaning lives in the binding and the consumer's model, matching the project's "generic property names" memory rule. No consumer-side reshape needed for the listed mapping; expression bindings handle aliasing where field names differ.

**Two-way binding fitness:** clean. With `dragDropAutoUpdate: true` (default), drop commits invoke `item.setColumn()` / `setRow()`, and resize commits invoke `setColumnSpan()` / `setRowSpan()`. Standard UI5 binding writeback propagates these to the bound OData V4 path when the binding mode is `TwoWay`. Consumers wanting server-confirmed flows set `dragDropAutoUpdate: false` and write through `dropRequested` / `resizeRequested` events after a `requestSideEffects` round-trip.

**V4 specifics:**

- `requestSideEffects` after an HU-move (`StorageBin/HUs` collection) is the natural way to surface server-side cascades (status changes, weight rollups). The control's event-driven mode supports it; the `dragDropAutoUpdate: false` recipe is the hook.
- `$expand` cost: a HU-by-bin view typically expands `StorageBin/HUs` and possibly `HUs/HUItems/Product`. The control reads only the items collection bound to its `items` aggregation; deeper expansions are consumer-driven through additional bindings on the cell content (e.g. a `<core:require>`-loaded sub-control inside the cell's `content` aggregation).
- `$apply` aggregation views (HU count per bin, total weight) live above the control, not inside it.
- Draft posture: the control doesn't assume non-draft; consumers can bind to draft entities directly because the API is shape-only.

## Findings

### F1: `AdvancedTablarItem.content` aggregation had no JSDoc

- **Symptom:** The renderer renders `content[]` in place of the default `title` / `subtitle` when the aggregation is non-empty (`AdvancedTablarRenderer.ts:292-313`). The metadata declared `content` with no JSDoc, leaving consumers to read the renderer to discover the precedence rule. A consumer adding a `<core:Icon>` inside an item with `title="..."` set sees the icon and not the title without explanation.
- **Where:** `packages/lib/src/gridvis/advancedtablar/AdvancedTablarItem.ts:71-74`.
- **Lens:** 5.
- **Severity:** dx-paper-cut.
- **Recommendation:** Add JSDoc on the aggregation explaining: (a) content takes precedence over `title` / `subtitle`; (b) the cell does not size custom content automatically; (c) consumers manage overflow/padding/inner layout themselves.
- **Effort:** XS.
- **Status:** shipped (this branch).

### F2: No V4-bound demo view; OData V4 binding fitness is asserted but not verified

- **Symptom:** The control's API is OData-shape-friendly (property names generic, two-way writeback through standard UI5 binding), but the demo-app exercises only JSONModel against a static JSON file (`webapp/controller/GridvisAdvancedTablar.controller.ts:43-46`). The audit's bar (Section 1, bullet 1 of the framework spec) requires at least one gridvis control to bind end-to-end against the EWM V4 mockserver, including a two-way write-back path.
- **Where:** `packages/demo-app/webapp/...` (no V4-bound advancedtablar view exists).
- **Lens:** 2.
- **Severity:** blocker (audit bar).
- **Recommendation:** Extend the demo-app V4 mockserver with the EWM hierarchy needed to feed the control: `Warehouse` → `StorageBin` → `HandlingUnit` (and `HandlingUnit/HUItems` → `Product` for richer cell content). Add a demo view that binds `AdvancedTablar.items` to a `HandlingUnit` list grouped by `StorageBin`, exercises a two-way drag-and-drop write-back through `setColumn`/`setRow`, and rejects an invalid drop via `dropFilter` (so the V4 service round-trip is exercised, not just read).
- **Effort:** M (mockserver entities + demo view + manual smoke).
- **Status:** shipped (this branch). New V4 service `/sap/opu/odata4/sap/api_handlingunit/srvd_a2x/sap/api_handlingunit/0001/` exposes `Warehouse`, `StorageBin`, `HandlingUnit`, `HUItem`, `Product` with the EWM-conventional navigation graph. Demo view `GridvisAdvancedTablarV4` binds `AdvancedTablar.items` to `/HandlingUnit` with TwoWay bindings on `column` / `row` / `columnSpan` / `rowSpan`; drag commits PATCH back through V4. `dropRequested` veto path blocks drops onto locked HUs. Manual round-trip verification deferred to the branch-level merge gate (start the demo app and exercise drag-drop on the new tile from `Overview`).

### F3: `dropFilter` is a function property and not XML-bindable (rejected on review)

- **Symptom (initial):** `dropFilter: { type: "function", … }` cannot be set via XML attribute; consumers must wire it from JS in `onInit`. The JSDoc does not explicitly call this out.
- **Lens:** 5.
- **Review:** UI5 function-typed properties are inherently JS-only by framework convention. Most consumers know this. The JSDoc describes the predicate's signature and intent; documenting "must be set in JS" would be UI5 boilerplate, not module-specific guidance. The signature itself implies a JS context.
- **Status:** rejected (false-positive).

### F4: `state` enum-vs-string mismatch with EWM domain values (rejected on review)

- **Symptom (initial):** Library ships CSS defaults only for the four ValueState lowercase names (`error`/`warning`/`success`/`information`); EWM domain status codes (`Open`/`Started`/`Locked`/`Confirmed`) hit no default and require consumer CSS.
- **Lens:** 2 + 5.
- **Review:** This is the documented styling contract (per CLAUDE.md "State styling contract"). Consumer-defined states without library CSS is the explicit design. Not a finding.
- **Status:** rejected (false-positive).

## Punch list (ordered)

1. ~~**F1**: `AdvancedTablarItem.content` aggregation JSDoc.~~ **shipped**
2. ~~**F2**: V4 EWM mockserver entities (`Warehouse`, `StorageBin`, `HandlingUnit`, `HUItem`, `Product`) + V4-bound `AdvancedTablar` demo view binding HUs with two-way write-back.~~ **shipped (manual round-trip smoke deferred to merge gate)**

All findings shipped. F3 and F4 rejected as false-positives on review.

## Verification

- [x] `npm run check` clean (run on the F1+F2 commits).
- [x] V4 EWM mockserver service serves `Warehouse`, `StorageBin`, `HandlingUnit`, `HUItem`, `Product` (`mockdata/v4-hu/metadata.xml` + per-entity JSON seeds).
- [x] Demo view `GridvisAdvancedTablarV4` declares the V4 binding contract (one-way reads + TwoWay writes on position properties + `dropRequested` veto).
- [ ] Manual: start `npm start`, navigate to "AdvancedTablar (OData V4 / EWM)" tile, drag a non-locked HU, observe PATCH against `/HandlingUnit('1710','HU-1000001')` etc. and the round-trip log entry. (Deferred to branch-level merge gate.)
- [ ] Manual: try dropping over the locked HU's slot; observe the `dropRequested` veto and the BLOCKED log entry. (Deferred.)
- [ ] V2 demo views remain green (regression bar). (Deferred to branch-level merge gate.)
