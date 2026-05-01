---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `messageBoxSequencer`

**Status:** done
**Module:** `packages/lib/src/messageBoxSequencer/MessageBoxSequencer.ts`
**Lenses applied:** 1 (JSONModel) · 4 (FLP)
**Lenses skipped:** 2 (OData V2+V4: module wraps `sap.m.MessageBox`; never reads OData) · 3 (WS-PCP: N/A) · 5 (XML DX: imperatively-instantiated helper, no `*.gen.d.ts`, no XML surface)

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                                                              |
| ------------- | ------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1 JSONModel   | yes     | 0        | Applied with no real handle: API surface is `(message: string, options?: object)` forwarding to `MessageBox.show`; no model touch. |
| 2 OData V2+V4 | no      | -        | N/A.                                                                                                                               |
| 3 WS-PCP      | no      | -        | N/A.                                                                                                                               |
| 4 FLP         | yes     | 2        | Component-scoped instance. Two real findings around teardown of an in-flight dialog and post-destroy `handleMessage` calls.        |
| 5 XML DX      | no      | -        | No declarative surface.                                                                                                            |

## Findings

### F1: `handleMessage` after `destroy` still pops a `MessageBox`

- **Symptom:** `handleMessage` did not check `_destroyed` before showing. A late caller (a resolved promise, a delayed timer, an FLP cross-app intent firing after `Component.exit`) could call `handleMessage` on the destroyed sequencer, and because `_currentDialog` was nulled in `destroy`, the call fell through to `_showAndAttach` and popped a `MessageBox` from a torn-down sequencer. The existing `handleMessage after destroy is safe and does not call MessageBox.show` test had a comment explicitly acknowledging the gap (`Current implementation would still forward to MessageBox.show`).
- **Where:** `packages/lib/src/messageBoxSequencer/MessageBoxSequencer.ts` `handleMessage`.
- **Lens:** 4.
- **Severity:** dx-paper-cut.
- **Recommendation:** Guard `handleMessage` with `if (this._destroyed) return;` so the no-op invariant matches `_afterCloseHandler` and the contract a consumer would expect from a `BaseObject.destroy`-style teardown.
- **Effort:** XS.
- **Status:** shipped (this branch). The existing post-destroy test now invokes `handleMessage` directly and asserts `MessageBox.show` is not called and the queue stays empty.

### F2: `destroy` strands the in-flight dialog on screen

- **Symptom:** When `destroy` ran with an active sequencer dialog, it detached the afterClose listener and nulled `_currentDialog` but never called `close()` on the dialog. The dialog stayed on screen, decoupled from the sequencer that owned it. In an FLP app close (`Component.exit` calls `destroy`), the user was left with a dialog from a torn-down component; the next app reopening into the same shell could inherit a stale dialog floating in front of its UI. Sibling teardown convention in this library (`DialogManager.destroy` closes every managed dialog before `super.destroy`) treats this as a leak, not a feature.
- **Where:** `packages/lib/src/messageBoxSequencer/MessageBoxSequencer.ts` `destroy`.
- **Lens:** 4.
- **Severity:** dx-paper-cut.
- **Recommendation:** Detach the listener first, then call `_currentDialog.close()`, then null the reference. Closing (not destroying) lets `sap.m.MessageBox`'s own onclose handler destroy the dialog naturally; the prior detach guarantees the sequencer's handler does not fire afterwards into a destroyed instance.
- **Effort:** XS.
- **Status:** shipped (this branch). New regression test `destroy closes the in-flight dialog and detaches the afterClose listener` asserts the detach-before-close ordering and that the queue is cleared.

### F3: Lens 1 has no handle on this module's API surface (rejected on review)

- **Symptom (initial):** Lens 1 anchor checklist (`setData(merge=true)` for scalars vs `setProperty` for arrays, formatter null-tolerance, generic property names, JSONModel-shaped intermediate, JSONModel mutation behind the consumer's back) does not match the module's API. The sequencer exposes `handleMessage(message: string, options?: object)` and forwards `options` straight to `MessageBox.show`. No JSON property paths, no formatters, no consumer model writes.
- **Where:** N/A.
- **Lens:** 1.
- **Review:** The lens applies but has nothing to report. Documenting the absence makes lens 1 a deliberate skip rather than a silent omission. Property names are generic (`message`, `options`); domain meaning lives in the consumer's strings, not in the schema.
- **Status:** rejected (false-positive).

### F4: Module-level state survives FLP app-restart (rejected on review)

- **Symptom (initial):** Lens 4 anchor: any module-level `let`/`const` is suspect because SAPUI5 caches `sap.ui.define` factory results for the page lifetime.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The module file has no module-level mutable state. Only the class definition (`MessageBoxSequencer`) and a small per-call `interface QueuedMessage`. Every mutable field is on `this`. Same ruling as `focus` and `messaging`.
- **Status:** rejected (false-positive).

### F5: Multi-instance / multi-app collision via shared `InstanceManager` (rejected on review)

- **Symptom (initial):** Two FLP apps each instantiate a `MessageBoxSequencer`. Both rely on `InstanceManager.getOpenDialogs()` to cache `_currentDialog`. The shared global registry could surface the wrong app's dialog to the wrong sequencer.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** Each sequencer constructs a unique `_dialogId` via `uid()` and `_getDialogInstance` filters `getOpenDialogs()` by exact id match. Two sequencers cannot resolve to the same dialog. The `__MessageBoxSequencer-` prefix makes registry entries traceable in a debugger; `uid()` collisions are vanishingly improbable. The unique-id-per-instance test already locks this in.
- **Status:** rejected (false-positive).

### F6: `attachAfterClose` listener leaks if the dialog closes outside the sequencer (rejected on review)

- **Symptom (initial):** If the user closes the dialog through a path the sequencer does not anticipate (e.g. ESC, router close-on-navigation), `_afterCloseHandler` fires and dequeues, but `attachAfterClose` was never paired with a `detachAfterClose` outside `destroy`.
- **Where:** `packages/lib/src/messageBoxSequencer/MessageBoxSequencer.ts` `_afterCloseHandler`.
- **Lens:** 4.
- **Review:** `MessageBox.show` constructs a fresh `Dialog` per call and `sap.m.MessageBox`'s onclose destroys that dialog after afterClose runs. Once the dialog is destroyed the listener registry is freed with it; there is no detach to do because the event provider is gone. The `_currentDialog` reference is nulled in `_afterCloseHandler` so the sequencer does not retain a pointer to a destroyed dialog. Verified against the integration test against real `sap.m`.
- **Status:** rejected (false-positive).

### F7: Theme re-application reaction (rejected on review)

- **Symptom (initial):** Lens 4 anchor: theme re-application after init. The sequencer does not subscribe to `Theming.attachApplied`.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The sequencer paints nothing itself; the dialogs it spawns are owned by `sap.m.MessageBox`, which subscribes to `Theming` and re-renders on theme change. Subscribing in the sequencer would be dead code. Same ruling as `messaging` and `focus`.
- **Status:** rejected (false-positive).

## Lens 4 anchors checklist

| Anchor                                                       | Status                                                                                                                                                                                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Module-level mutable state (`let`/`const` at top scope)      | Clean. Only the class and an interface; no module-level fields.                                                                                                                                  |
| Matched detach for every page-global subscribe               | Clean. `attachAfterClose` is per-dialog, detached in `destroy` while the dialog still lives; otherwise the dialog (and its event provider) is destroyed naturally by `sap.m.MessageBox.onclose`. |
| Multi-instance safety (two FLP tabs, two apps in same shell) | Clean. Per-instance `_dialogId` via `uid()`; `_getDialogInstance` filters `InstanceManager.getOpenDialogs()` by exact id.                                                                        |
| `IAsyncContentCreation` propagation                          | N/A. Module has no nested components.                                                                                                                                                            |
| Lifecycle hooks return `void` (1.120+)                       | N/A in this module (not a controller). `destroy`, `handleMessage`, `_afterCloseHandler` all return `void`.                                                                                       |
| Pending-queue lifecycle on destroy                           | Clean after F2. In-flight dialog is closed; queue is cleared; `_destroyed` blocks late `handleMessage` calls (F1).                                                                               |
| Clean re-init after FLP app close+reopen                     | Clean. No module-closure cache; each Component reincarnation gets a fresh sequencer.                                                                                                             |
| Theme re-application                                         | N/A. Module owns no DOM and reads no theme tokens.                                                                                                                                               |
| Late callbacks against destroyed sequencer                   | Clean after F1. Both `handleMessage` and `_afterCloseHandler` short-circuit on `_destroyed`.                                                                                                     |

## Lens 1 anchors checklist

| Anchor                                                        | Status                                                                                              |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `setData(merge=true)` scalars/objects vs `setProperty` arrays | N/A. Module never touches a JSONModel; consumer-side bindings are unrelated to the sequencer's API. |
| Formatters undefined-tolerant                                 | N/A. Module exposes no formatters.                                                                  |
| Generic property names                                        | Clean. `message`, `options`. Domain meaning lives in the consumer's strings, not the schema.        |
| Accepts arbitrary message-payload shapes                      | Clean. The pipeline takes any `string` plus an opaque `MessageBox.show` options object.             |
| Mutates consumer JSONModel behind their back                  | N/A. Module never writes to a consumer JSONModel.                                                   |

## Punch list (ordered)

1. ~~**F1**: `handleMessage` after `destroy` still pops a `MessageBox`. Fix: guard with `if (this._destroyed) return;`.~~ **shipped**
2. ~~**F2**: `destroy` strands the in-flight dialog on screen. Fix: detach the afterClose listener, then `close()` the dialog, then null the reference.~~ **shipped**

F3 to F7 rejected as false-positives on review.

## Verification

- [x] `npm run check` clean.
- [x] Regression test `handleMessage after destroy is a no-op and does not call MessageBox.show` covers F1.
- [x] Regression test `destroy closes the in-flight dialog and detaches the afterClose listener` covers F2.
- [x] Existing integration test against real `sap.m` still passes (the in-flight close path is exercised by the safety-net loop and by the new destroy semantics).
- [ ] Manual smoke: demo `MessageBoxSequencer` view renders without console noise (deferred to branch-level verification gate before merge).
