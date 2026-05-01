---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `dialog`

**Status:** done
**Module:** `packages/lib/src/dialog/DialogManager.ts`, `packages/lib/src/dialog/DialogProvider.ts`, `packages/lib/src/dialog/AbstractDialogController.ts`
**Lenses applied:** 1 (JSONModel) · 4 (FLP)
**Lenses skipped:** 2 (OData V2+V4: module is OData-agnostic, fragments and bindings are entirely consumer-supplied) · 3 (WS-PCP: N/A) · 5 (XML DX: imperatively-driven manager, ships no `*.gen.d.ts`, no library fragment, the XML surface lives in consumer apps)

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                                                                                  |
| ------------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 JSONModel   | yes     | 0        | Applied with no real handle: `data` is opaque (`object \| Context \| BaseObject \| null`), property names are generic, no formatters, no model writes. |
| 2 OData V2+V4 | no      | -        | N/A.                                                                                                                                                   |
| 3 WS-PCP      | no      | -        | N/A.                                                                                                                                                   |
| 4 FLP         | yes     | 1        | Component-scoped manager. Real finding around the `Component.exit` race against in-flight `Fragment.load`; everything else clean.                      |
| 5 XML DX      | no      | -        | No declarative surface shipped by the module.                                                                                                          |

## Findings

### F1: `destroy()` during in-flight `Fragment.load` opens an orphaned overlay

- **Symptom:** `DialogProvider.open()` awaits `Fragment.load` (and optionally `Lib.load`, `Controller.create`, `controller.onData`) in a single async function. `destroy()` did not signal cancellation to the in-flight `open()`. Under the FLP `Component.exit` race (`getOwnerComponent().getDialogManager()` is destroyed first, then UI5 destroys the view tree), a pending `Fragment.load` could resolve after `destroy()` had already fired CLOSE and torn down the EventProvider bus. The resumed continuation then ran `this._dialog = loadedFragment`, called `addDependent` on the (still-live) view, attached close listeners, called controller hooks, and finally invoked `_openOverlay()`, opening a fresh overlay against a destroyed manager. The overlay was detached from the manager's registry, so `closeLatest()` and the manager's destroy loop could not see it. In the FLP teardown order the orphaned overlay typically destroyed itself when the view tree finally went down (because `addDependent` hooked it into the rootView), but only after a visible flash of the dialog being opened on a torn-down app.
- **Where:** `packages/lib/src/dialog/DialogProvider.ts` `open()` (the resumption points after each `await`) and `destroy()` (no cancellation flag).
- **Lens:** 4 (pending-open lifecycle, FLP `Component.exit` race).
- **Severity:** dx-paper-cut.
- **Recommendation:** Add a synchronous `_destroyed` flag set by `destroy()` and checked at the top of `open()` plus immediately after every `await` (`Lib.load`, `Controller.create`, `Fragment.load`, both `controller.onData` calls). When the post-`Fragment.load` guard trips with a freshly loaded fragment in hand, destroy that fragment so it does not leak. When the post-`controller.onData` guard trips, destroy the dialog assigned just above. Set the flag synchronously before any other work in `destroy()` so re-entrancy from `fireEvent("CLOSE")` cannot win the race.
- **Effort:** XS.
- **Status:** shipped (this branch). Regression test `resumed open() destroys the loaded fragment and never opens it` in `DialogProvider.qunit.ts` queues a pending `Fragment.load`, calls `provider.destroy()`, then resolves the load and asserts the loaded fragment is destroyed, never opened, never added as a dependent of the view, and never assigned to `_dialog`.

### F2: Lens 1 has no handle on this module's API surface (rejected on review)

- **Symptom (initial):** Lens 1 anchor checklist (`setData(merge=true)` for scalars vs `setProperty` for arrays, formatter null-tolerance, generic property names, JSONModel-shaped intermediate, JSONModel mutation behind the consumer's back) does not match the manager's API. The manager exposes `open(props: DialogOpenProperties)` with `data: object | Context | BaseObject | null`; the payload is forwarded opaquely to `AbstractDialogController.onData(data)`. No JSON property paths, no formatters, no consumer model writes from inside the module.
- **Where:** N/A.
- **Lens:** 1.
- **Review:** Property names on `DialogOpenProperties` (`id`, `data`, `configuration`, `dockingControl`, `rootView`) and on `TDialogConfiguration` (`fragmentName`, `controllerName`, `closeEvents`, `cacheMode`, `dependentTarget`, `lazyLibraries`) are generic; domain meaning lives in the consumer's strings and the JSDoc, matching the project's "prefer generic property names" rule. The `data` payload is opaque: the consumer's `onData` decides whether to treat it as a plain object, a `Context`, or a `JSONModel`. The demo's `DispatchedMessagesDialogController.onData` receives a `JSONModel` and calls `dialog.setModel(data, "dispatched")` on the dialog itself, which is a per-dialog scoped binding (the consumer's choice, not a library mandate). The library never writes to a consumer JSONModel and never reads through one. Lens 1 applies but nothing to report; documenting the absence makes lens 1 a deliberate skip rather than a silent omission.
- **Status:** rejected (false-positive).

### F3: Module-level state survives FLP app-restart (rejected on review)

- **Symptom (initial):** Lens 4 anchor: any module-level `let`/`const` is suspect because SAPUI5 caches `sap.ui.define` factory results for the page lifetime.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The three module files declare classes, interfaces, and one local `type DeferredEventHandler` / `type OverlayControl` alias. No module-level mutable state, no caches, no closures. Same ruling as `focus`, `messaging`, `messageBoxSequencer`.
- **Status:** rejected (false-positive).

### F4: Multi-instance / multi-app collision via the `_dialogs` registry (rejected on review)

- **Symptom (initial):** Two FLP apps each instantiate a `DialogManager`. Both managers store entries in `_dialogs` keyed by string IDs derived from `rootView.createId(id)`. Could two apps collide on the same key?
- **Where:** N/A.
- **Lens:** 4.
- **Review:** `DialogProvider.createDialogId({id, rootView})` calls `rootView.createId(id)`, which prepends the view's UI5-scoped ID. UI5 scopes view IDs by component, so two FLP apps cannot produce the same `createId` output for the same logical id. Each `DialogManager` is instantiated in `Component.init()` and stored on the component, so the `_dialogs` Map is per-component and two apps cannot share one. Multi-instance safe by construction.
- **Status:** rejected (false-positive).

### F5: `closeLatest()` `_openOrder` desync under reuse-mode re-open (rejected on review)

- **Symptom (initial):** Lens 4 anchor: the LIFO stack underlying `closeLatest()`. In reuse mode a provider can receive a second `open()` while still tracked on the stack; the manager's `_trackOpen` skips the duplicate push. If the close fires later, the splice-by-id removes only one entry, but if a desync ever crept in, `closeLatest()` could close a non-topmost dialog or an already-closed provider.
- **Where:** `packages/lib/src/dialog/DialogManager.ts` `_trackOpen`, `_onDialogClose`, `closeLatest`.
- **Lens:** 4.
- **Review:** `_trackOpen` deliberately uses `if (!this._openOrder.includes(dialogId))` to keep one entry per "is open" state. `_onDialogClose` splices by id, never pops. `closeLatest()` reads `at(-1)` and falls back gracefully to a stale-id no-op when the provider is already gone. Two existing regression tests (`reuse-mode: opening the same id twice (with close in between) pushes and removes correctly` and `explicit close of a middle dialog removes it via splice (not pop)`) lock the invariant. Verified against the source: no path can push a duplicate, and no path can leave the stack desynced after a normal close cycle.
- **Status:** rejected (false-positive).

### F6: Lifecycle hooks return non-`void` (rejected on review)

- **Symptom (initial):** Lens 4 anchor: since 1.120 returning anything from a lifecycle hook (including a Promise from `async onInit`) logs an error.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** `AbstractDialogController.onInit/onBeforeRendering/onAfterRendering/onExit` are all declared `(): void` with empty bodies. The abstract `onData` is allowed to return `void | Promise<void>` because it is **not** a UI5 lifecycle hook; it is the manager's own contract for awaiting consumer data preparation, and `DialogProvider.open` explicitly `await`s it (lines 273, 337 of `DialogProvider.ts`). The 1.120 rule applies to UI5-invoked hooks; `onData` is library-invoked and the await is intentional. Demo controllers (`SampleDialogController`, `StackedDialogOuterController`, `StackedDialogInnerController`, `DispatchedMessagesDialogController`) declare `onData` as sync-`void`; nothing in the demo returns from a UI5 lifecycle hook.
- **Status:** rejected (false-positive).

### F7: Cross-app navigation closing the dialog implicitly (rejected on review)

- **Symptom (initial):** `sap.m.Dialog`'s `closeOnNavigation` (since 1.72, default true) closes the dialog when the router navigates. Lens 4 anchor: does the consumer's awaited `provider.once(...)` resolve or reject when this happens, and does `DialogManager._dialogs` get cleaned up?
- **Where:** `packages/lib/src/dialog/DialogProvider.ts` `open` (the close-event wiring loop) and `once`.
- **Lens:** 4.
- **Review:** `closeOnNavigation` calls `Dialog.close()` internally, which fires `afterClose` (the default member of `_closeEvents`). The unified close listener wired in `open()` runs `onClose()` and fires the provider's `CLOSE` event. `once()` attaches `attachEventOnce("CLOSE", ...)` to the provider's own bus and rejects the pending promise with the standard "dialog closed before event was fired" message. `DialogManager._onDialogClose` listens to that same `CLOSE` event and removes the destroy-mode provider from `_dialogs`. Existing regression test `rejects when the dialog closes before the event fires` covers the rejection path. The `closeLatest` `_openOrder` is also kept in sync because `_onDialogClose` runs splice-by-id. CLAUDE.md rule "Close dialogs via the dialog's close event" is honoured: result propagation hangs off `afterClose`, not off button presses, so any close path (ESC, router, button, programmatic `close()`) flows through the same listener. No finding.
- **Status:** rejected (false-positive).

### F8: Theme re-application reaction (rejected on review)

- **Symptom (initial):** Lens 4 anchor: theme re-application after init.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The manager paints nothing itself; `sap.m.Dialog`/`Popover`/`ResponsivePopover` subscribe to `Theming` themselves and re-render on theme change. Subscribing in the manager would be dead code. Same ruling as `focus`, `messaging`, `messageBoxSequencer`.
- **Status:** rejected (false-positive).

### F9: `addDependent` on a destroyed view leaks an orphaned dialog (rejected on review)

- **Symptom (initial):** If `_dependentTarget === "rootView"` and the view is destroyed before `open()` resumes, `addDependent` on the destroyed view would noop and leave the dialog unparented.
- **Where:** `packages/lib/src/dialog/DialogProvider.ts` `open` post-Fragment.load block.
- **Lens:** 4.
- **Review:** This is the same race surface as F1; the F1 fix (`_destroyed` flag set by `destroy()`, checked after every `await`) guards the resumption point so `addDependent` is only reached when the provider has not been disposed. The view itself surviving but the manager being torn down was the live problem; F1 covers it. The "view destroyed but manager not destroyed" sub-case requires the consumer to break the contract (managers are component-scoped and components own their views), and even then UI5's `addDependent` on a destroyed control throws synchronously, surfacing the consumer error rather than silently leaking. Not a new finding once F1 ships.
- **Status:** rejected (false-positive).

## Lens 4 anchors checklist

| Anchor                                                       | Status                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module-level mutable state (`let`/`const` at top scope)      | Clean. Three files, only classes/interfaces/local type aliases.                                                                                                                                                                                                                                                                                                |
| Matched detach for every page-global subscribe               | N/A. Module subscribes to no `EventBus` / `Theming` / `Localization` / `Messaging.registerObject` channels.                                                                                                                                                                                                                                                    |
| Component-scoped state, no module closures                   | Clean. `_dialogs`, `_openOrder`, `_componentNamespace`, `_fragmentBasePath`, `_controllerBasePath`, `_ownerComponent` all per-instance on `DialogManager`. All `DialogProvider` state per-instance.                                                                                                                                                            |
| Multi-instance safety (two FLP tabs, two apps in same shell) | Clean. `_dialogs` keyed by `rootView.createId(id)`; UI5 scopes view IDs per component, so two FLP apps cannot collide on the same key. Each manager is owned by one component.                                                                                                                                                                                 |
| Pending-open lifecycle on destroy                            | Clean after F1. `_destroyed` set synchronously by `destroy()`; checked after every `await` in `open()` so an in-flight `Fragment.load` resumption tears down the loaded fragment and never opens it.                                                                                                                                                           |
| Dialog teardown across cache modes                           | Clean. Destroy mode: `onClose` removes dependent, destroys dialog, drops controller. Reuse mode: dialog and controller survive across cycles, non-persistent handlers detached on close. Manager's `destroy()` loops every tracked provider.                                                                                                                   |
| `closeLatest()` stack maintenance                            | Clean. Splice-by-id (never pop). Out-of-order closes (consumer dismissing a non-topmost dialog directly) keep the stack in sync. Reuse-mode duplicate `open()` calls are dedup'd by `_trackOpen`. Five regression tests cover the invariants.                                                                                                                  |
| Close paths funnel through dialog's close event              | Clean. `afterClose` (or the equivalent custom `closeEvents` entry) is the single source of truth: ESC, router `closeOnNavigation`, button-driven `dialog.close()`, and programmatic `provider.close()` all flow through the unified listener.                                                                                                                  |
| Pending `once()` settlement on teardown                      | Clean. `destroy()` fires CLOSE before `super.destroy()` so `attachEventOnce("CLOSE", ...)` rejects the pending `once()` promise. Existing regression test covers.                                                                                                                                                                                              |
| `IAsyncContentCreation` propagation                          | N/A. Module has no nested components.                                                                                                                                                                                                                                                                                                                          |
| Lifecycle hooks return `void` (1.120+)                       | Clean. `AbstractDialogController` declares all four UI5 hooks as `(): void`. `onData` returns `void \| Promise<void>` by design (library-invoked, awaited by `DialogProvider.open`, not a UI5 hook).                                                                                                                                                           |
| Clean re-init after FLP app close+reopen                     | Clean. No module-closure cache; each Component reincarnation gets a fresh manager with empty `_dialogs` and empty `_openOrder`.                                                                                                                                                                                                                                |
| Theme re-application                                         | N/A. Module owns no DOM and reads no theme tokens; the overlays it spawns are owned by `sap.m`.                                                                                                                                                                                                                                                                |
| Reuse-mode handler hygiene                                   | Clean. Both pre-open (deferred) and post-open `.on()` / `.once()` registrations route through `_attachDeferredHandler`, so non-persistent handlers land in `_pendingOnceRegistrations` and are detached on close (and again defensively on the next open) via `_detachPendingOnceHandlers`. Regression tests cover the deferred path and both post-open paths. |
| `Lib.load` failure path                                      | Clean. `try/finally` resets `_isOpening`, the rejection propagates to the caller, `Fragment.load` is not invoked. Existing regression test covers.                                                                                                                                                                                                             |

## Lens 1 anchors checklist

| Anchor                                                        | Status                                                                                                                                                                                     |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `setData(merge=true)` scalars/objects vs `setProperty` arrays | N/A. Module never calls `setData` or `setProperty`; the `data` payload is forwarded opaquely to `onData(data)`.                                                                            |
| Formatters undefined-tolerant                                 | N/A. Module exposes no formatters.                                                                                                                                                         |
| Generic property names                                        | Clean. `id`, `data`, `configuration`, `fragmentName`, `controllerName`, `closeEvents`, `cacheMode`, `dependentTarget`, `lazyLibraries`. Domain meaning lives in consumer strings + JSDoc.  |
| Accepts arbitrary `data` payload shapes                       | Clean. Type is `object \| Context \| BaseObject \| null`; consumer's `onData` decides interpretation.                                                                                      |
| Mutates consumer JSONModel behind their back                  | N/A. Module never writes to a consumer JSONModel. The demo `DispatchedMessagesDialogController.onData` calls `dialog.setModel(data, "dispatched")` on the dialog scope, by its own choice. |

## Punch list (ordered)

1. ~~**F1**: `destroy()` during in-flight `Fragment.load` opens an orphaned overlay. Fix: `_destroyed` flag, checked after every `await` in `open()`; tear down the loaded fragment on the trip path.~~ **shipped**

F2 to F9 rejected as false-positives on review.

## Verification

- [x] `npm run check` clean.
- [x] Regression test `resumed open() destroys the loaded fragment and never opens it` covers F1.
- [x] Existing 1024-test QUnit suite remains green.
- [ ] Manual smoke: demo `Dialog` view (Sample + Stacked dialogs) renders without console noise (deferred to branch-level verification gate before merge).
