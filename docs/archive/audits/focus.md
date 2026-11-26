---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `focus`

**Status:** done
**Module:** `packages/lib/src/focus/FocusHandler.ts`
**Lenses applied:** 4 (FLP)
**Lenses skipped:** 1 (JSONModel: helper does not consume model data) · 2 (OData V2+V4: not bound to any OData service) · 3 (WS-PCP: N/A) · 5 (XML DX: imperatively-instantiated helper, no `*.gen.d.ts`, no XML surface)

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                 |
| ------------- | ------- | -------- | ------------------------------------------------------------------------------------- |
| 1 JSONModel   | no      | -        | Helper does not consume JSONModel data.                                               |
| 2 OData V2+V4 | no      | -        | N/A.                                                                                  |
| 3 WS-PCP      | no      | -        | N/A.                                                                                  |
| 4 FLP         | yes     | 0        | Controller-scoped instance, all state on `this`, deterministic teardown in `destroy`. |
| 5 XML DX      | no      | -        | No declarative surface.                                                               |

## Findings

No real findings. The candidates considered during lens 4 review and rejected are recorded below for traceability.

### F1: Module-level `logger` const survives FLP app-restart (rejected on review)

- **Symptom (initial):** `const logger = Log.getLogger("ui5.misc.util.focus.FocusHandler")` at module scope. SAPUI5 caches `sap.ui.define` factory results for the page lifetime, so the logger reference survives FLP app close/reopen. Lens 4 anchor: any module-level `let`/`const` is suspect.
- **Where:** `packages/lib/src/focus/FocusHandler.ts:6`.
- **Lens:** 4.
- **Review:** The lens 4 anchor calls out module-level state holding **mutable data**. `Log.getLogger(name)` is the documented UI5 idiom for module-level logger acquisition; the returned object is a stable handle keyed by name in UI5's logger registry. Holding the reference at module scope is correct, not a leak: a per-instance logger would be wasteful and would still resolve to the same registry entry. No mutable state, no per-instance state to key on. Not a finding.
- **Status:** rejected (false-positive).

### F2: `_view` reference held forever once captured (rejected on review)

- **Symptom (initial):** Constructor stashes `view` in `this._view` and never releases it. If the consuming controller forgets to call `destroy()` and the view is destroyed first, the FocusHandler retains a reference to a dead view.
- **Where:** `packages/lib/src/focus/FocusHandler.ts:74,86-89`.
- **Lens:** 4.
- **Review:** The contract is documented (controller-scoped, destroyed in `onExit`); the demo controller respects it (`Focus.controller.ts:112-114`). UI5 controls' `destroy` clears delegate arrays and releases child references, so even if the view dies first the FocusHandler's view reference becomes a single dead-object pointer that is freed when the FocusHandler itself is GC'd. The leak surface is bounded to the lifetime of one controller instance. Adding a `setView(null)` ritual in `destroy` would not change observable behavior under the documented contract. Not a finding.
- **Status:** rejected (false-positive).

### F3: Pending render delegate captures the target element across view destruction (rejected on review)

- **Symptom (initial):** `_attachRenderDelegate` stores `{ element, delegate }` on `this._pendingRenderDelegate`. If the render delegate is attached against an element from a different view (resolved via the `Element.getElementById` global fallback) and that other view is destroyed before the delegate fires, the FocusHandler keeps a pointer to a destroyed element.
- **Where:** `packages/lib/src/focus/FocusHandler.ts:250-263`.
- **Lens:** 4.
- **Review:** The "destroy after element was destroyed" regression test (`FocusHandler.qunit.ts:627-662`) covers exactly this: UI5's `Element.destroy` clears the delegate array, so the delegate cannot fire post-destroy and `removeEventDelegate` is a harmless no-op on the dead handle. The pointer is freed at the next `set()`/`force()`/`destroy()` boundary. Cross-view focus targets via the global fallback are an explicit feature of `_resolveElement`; restricting the global fallback to dodge a non-issue would regress the contract. Not a finding.
- **Status:** rejected (false-positive).

### F4: `setTimeout` callback fires after `destroy` if scheduled in a different turn (rejected on review)

- **Symptom (initial):** If `destroy` is called between `setTimeout` scheduling and the callback firing, in some edge case the queued `_flush` could run against torn-down state.
- **Where:** `packages/lib/src/focus/FocusHandler.ts:298-306`.
- **Lens:** 4.
- **Review:** `destroy` calls `clearTimeout(this._timeoutId)` and resets it to `null` before `super.destroy()`. JS is single-threaded; once `clearTimeout` returns the timer cannot fire in the same tick, and there is no awaitable boundary between scheduling and clearing in a single `destroy` call. The "destroy clears timeout and stack" test (`FocusHandler.qunit.ts:164-173`) confirms no flush occurs after destroy. Not a finding.
- **Status:** rejected (false-positive).

### F5: No reaction to `Theming.attachApplied` after init (rejected on review)

- **Symptom (initial):** Lens 4 anchor: theme re-application after init. The handler does not subscribe to `Theming.attachApplied`.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The handler is a focus-management helper; it does not paint anything, does not read theme tokens, and does not own any DOM. There is nothing to re-apply on theme change. Subscribing would be dead code. Not a finding.
- **Status:** rejected (false-positive).

## Lens 4 anchors checklist

| Anchor                                                       | Status                                                                                                                                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module-level mutable state (`let`/`const` at top scope)      | Clean. Only the immutable `logger` const + two pure functions (`readInputValue`, `isFocusable`).                                                                                       |
| Matched detach for every page-global subscribe               | N/A. Module subscribes to no `EventBus` / `Theming` / `Localization` / `Messaging` / `attachFocusFail` channels.                                                                       |
| Per-instance render delegate cleanup                         | Clean. Every `addEventDelegate` is paired with `removeEventDelegate` on supersede / `destroy`. No-accumulation invariant covered by regression test (`FocusHandler.qunit.ts:552-625`). |
| Multi-instance safety (two FLP tabs, two apps in same shell) | Clean. State is per-instance (`this._stack`, `this._timeoutId`, `this._pendingRenderDelegate`, `this._view`); no shared keying.                                                        |
| Cross-app navigation state survival                          | Clean. Controller-scoped instance, destroyed on controller exit, recreated on re-init.                                                                                                 |
| `IAsyncContentCreation` propagation                          | N/A. No nested components.                                                                                                                                                             |
| Lifecycle hooks return `void` (1.120+)                       | N/A in this module (no controller hooks). Demo controller's `onInit` / `onExit` are sync-void (`Focus.controller.ts:16-32, 112-114`).                                                  |
| Clean re-init after FLP app close+reopen                     | Clean. No module-closure cache; each Component reincarnation gets a fresh handler.                                                                                                     |
| Theme re-application                                         | N/A. Module does not paint or read theme tokens.                                                                                                                                       |
| Timer teardown                                               | Clean. `destroy` clears the pending `setTimeout` and the pending render delegate before `super.destroy()`. Regression test covers (`FocusHandler.qunit.ts:164-173`).                   |

## Punch list (ordered)

No items. Module passes lens 4 with zero real findings.

## Verification

- [x] `npm run check` clean (run on the audit-file commit; module unchanged).
- [x] Existing FocusHandler regression tests cover destroy-time cleanup, no-accumulation invariant for the render delegate, and destroy-after-element-destroyed.
- [ ] Manual smoke: demo `Focus` view renders without console noise (deferred to branch-level verification gate before merge; module unchanged on this commit).
