---
status: completed
date: 2026-04-29
shipped_in: PR#86
---

# Audit: `messaging`

**Status:** done
**Module:** `packages/lib/src/messaging/MessageHandler.ts`
**Lenses applied:** 1 (JSONModel) · 4 (FLP)
**Lenses skipped:** 2 (OData V2+V4: module wraps `sap/ui/core/Messaging`; OData consumption is via the consumer-supplied `MessageProcessor`, not OData bindings) · 3 (WS-PCP: N/A) · 5 (XML DX: imperatively-instantiated helper, no `*.gen.d.ts`, no XML surface)

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                         |
| ------------- | ------- | -------- | --------------------------------------------------------------------------------------------- |
| 1 JSONModel   | yes     | 0        | Applied with no real handle: module exposes plain-string options, never reads or writes JSON. |
| 2 OData V2+V4 | no      | -        | Module is OData-agnostic; the V2 / V4 model is consumed only as a `MessageProcessor`.         |
| 3 WS-PCP      | no      | -        | N/A.                                                                                          |
| 4 FLP         | yes     | 1        | Component-scoped instance. Page-globals reduced to `Messaging` mutations; all reversible.     |
| 5 XML DX      | no      | -        | No declarative surface.                                                                       |

## Findings

### F1: `oldMessages` dedupe cleanup re-ran a consumer-supplied `transform`

- **Symptom:** When `attachToModel` is configured with `dedupe: true` (default) and a `transform` callback, the `_onMessageChange` cleanup branch released dedupe keys by feeding each removed message back through `transform` and rebuilding the key from the result. This silently required the consumer's `transform` to be a pure deterministic function over the message's `{type, text, target}`. A non-deterministic `transform` (random suffix, counter, time stamp) would derive a different key on cleanup, leak the original key, and suppress a legitimate re-error the next time the same raw message arrived. A side-effecting `transform` (telemetry counter, `Messaging.removeMessages` call) would run its side effects twice per message, once on insert and once on remove.
- **Where:** `packages/lib/src/messaging/MessageHandler.ts` (the `_onMessageChange` `oldMessages` branch).
- **Lens:** 4 (silent, lifetime-scoped state desync).
- **Severity:** dx-paper-cut.
- **Recommendation:** Track the dedupe key against the original `Message` instance at insertion via a `WeakMap<Message, string>` and look it up on cleanup. The cleanup path no longer touches `transform` at all; consumer purity is irrelevant.
- **Effort:** XS.
- **Status:** shipped (this branch). Regression test `MessageHandler.qunit.ts` "oldMessages cleanup releases dedupe keys without re-invoking transform" asserts `transform` is not invoked during cleanup and the key is released.

### F2: Lens 1 has no handle on this module's API surface (rejected on review)

- **Symptom (initial):** Lens 1 anchor checklist (`setData(merge=true)` for scalars vs `setProperty` for arrays, formatter null-tolerance, generic property names, JSONModel-shaped intermediate, JSONModel mutation behind the consumer's back) does not match the module's API. The handler exposes plain-string options (`text`, `title`, `description`, `closeLabel`, `actions`), takes a `MessageProcessor` instance for `attachToModel`, and tracks state internally via `Set` / `Map` / `WeakMap`. No JSON property paths, no formatters, no consumer model writes.
- **Where:** N/A.
- **Lens:** 1.
- **Review:** The lens applies but has nothing to report. Documenting the absence makes lens 1 a deliberate skip rather than a silent omission. Property names are already generic (`text`, `title`, `description`, `actions`, `state`, `type`); the only near-collision is `IShowOptions.persist` (a flow flag: also call `addMessage`) versus `IAddMessageOptions.persistent` (the `Message.persistent` field forwarded to UI5). Different semantics, both documented in JSDoc, no fix.
- **Status:** rejected (false-positive).

### F3: `Messaging.addMessages` mutations leak across instance lifetime (rejected on review)

- **Symptom (initial):** `addMessage` / `show({ persist: true })` push entries into the global `Messaging` model. If the handler is garbage-collected without a matching `clearMessages` / `destroy`, the entries stay live in `Messaging`.
- **Where:** `packages/lib/src/messaging/MessageHandler.ts` `addMessage`, `show` (persist branch), `clearMessages`, `destroy`.
- **Lens:** 4.
- **Review:** Every pushed entry is tracked in `_ownMessages`, and `destroy()` calls `clearMessages()` which removes the tracked entries via `Messaging.removeMessages`. The Component-scoped `exit` hook in the demo (`Component.ts`) calls `destroy`, so the leak only materializes if the consumer skips both `destroy` and `clearMessages`, which is outside the contract. `transform` returning `null` removes the original raw message from `Messaging` directly; that message was created by the consumer's parser, not this handler, and removal is the documented behavior of `transform: null`. Reversibility is per-instance and complete.
- **Status:** rejected (false-positive).

### F4: Module-level `SEVERITY_ORDER` survives FLP app-restart (rejected on review)

- **Symptom (initial):** `const SEVERITY_ORDER: MessageType[]` at module scope. SAPUI5 caches `sap.ui.define` factory results for the page lifetime, so the array reference survives FLP app close/reopen. Lens 4 anchor: any module-level `let`/`const` is suspect.
- **Where:** `packages/lib/src/messaging/MessageHandler.ts` `SEVERITY_ORDER`.
- **Lens:** 4.
- **Review:** The array is treated as immutable (used only via `indexOf`); no instance writes to it. Sharing one read-only constant across handler instances is correct, identical in spirit to the `logger` const accepted in the `focus` audit. No mutable state, no per-instance keying needed. Same ruling for `LOG_COMPONENT`.
- **Status:** rejected (false-positive).

### F5: Multi-instance / multi-app safety on the global `Messaging` registry (rejected on review)

- **Symptom (initial):** Two FLP apps both using `MessageHandler` push into the same `Messaging` model and both attach `messageChange` listeners on their respective OData models. Cross-app messages could surface in the wrong app's popover binding.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** `attachToModel` keys subscriptions by the `MessageProcessor` (i.e. the OData model) instance, and FLP apps each own their `ODataModel` instances by Component scope; two apps do not share a model. The MessageModel itself is shared across the page by UI5 design. Each handler tracks only its own `_ownMessages`, so `clearMessages` and `destroy` cannot delete another handler's entries. The shared MessageModel surfacing all entries through any bound popover is intentional UI5 behavior, not a leak from this module.
- **Status:** rejected (false-positive).

### F6: `_destroyed` ordering during `destroy` (rejected on review)

- **Symptom (initial):** `destroy` flips `_destroyed = true` first, then iterates `_modelSubscriptions` to detach listeners, then destroys the active dialog (which may fire `afterClose` synchronously), then `clearMessages`, then `super.destroy`. If `messageChange` were to fire mid-loop, `_onMessageChange` would still process for not-yet-detached subscriptions.
- **Where:** `packages/lib/src/messaging/MessageHandler.ts` `destroy`.
- **Lens:** 4.
- **Review:** JS is single-threaded; UI5's `EventProvider.fireEvent` is synchronous. No event can fire between `detachMessageChange` calls within the same call stack. The `afterClose` race during `dialog.destroy()` is defended explicitly by the `if (!this._destroyed)` guard that suppresses the consumer `onClose`, and the `afterClose` re-entrancy into `dialog.destroy()` is harmless because UI5 marks the dialog as destroyed on first call.
- **Status:** rejected (false-positive).

### F7: Theme re-application reaction (rejected on review)

- **Symptom (initial):** Lens 4 anchor: theme re-application after init. The handler does not subscribe to `Theming.attachApplied`.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The handler does not paint anything itself; all UI surfaces it opens (`MessageBox`, `MessageToast`, `MessageView` inside a `Dialog`) are owned by `sap.m`, which subscribes to `Theming` itself and re-renders on theme change. Subscribing in the handler would be dead code.
- **Status:** rejected (false-positive).

## Lens 4 anchors checklist

| Anchor                                                       | Status                                                                                                                                                                                               |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Module-level mutable state (`let`/`const` at top scope)      | Clean. `LOG_COMPONENT` (string) and `SEVERITY_ORDER` (read-only array) only. No `let`, no caches.                                                                                                    |
| Matched detach for every page-global subscribe               | Clean. Per-model `attachMessageChange` subscriptions detached in both `detachFromModel` and `destroy`. No `EventBus` / `Theming` / `Localization` / `Messaging.registerObject` channels are touched. |
| Reversible mutations on the global `Messaging` registry      | Clean. `addMessage` / `show({ persist: true })` track every pushed entry in `_ownMessages`; `clearMessages` (called from `destroy`) removes them. `transform: null` removes raw entries by contract. |
| Multi-instance safety (two FLP tabs, two apps in same shell) | Clean. Per-instance `_ownMessages`, `_modelSubscriptions`, `_activeMessageViewDialog`. FLP apps own their `ODataModel` instances; subscription map keys do not collide across apps.                  |
| `IAsyncContentCreation` propagation                          | N/A. Demo Component already declares the marker; this module has no nested components.                                                                                                               |
| Lifecycle hooks return `void` (1.120+)                       | N/A in this module (not a controller). `destroy` returns `void`.                                                                                                                                     |
| Clean re-init after FLP app close+reopen                     | Clean. No module-closure cache; each Component reincarnation gets a fresh handler with empty internal state.                                                                                         |
| Theme re-application                                         | N/A. Module owns no DOM and reads no theme tokens.                                                                                                                                                   |
| Dialog teardown                                              | Clean. `_activeMessageViewDialog` destroyed in `destroy`; `afterClose` guards the consumer callback against post-destroy invocation.                                                                 |
| Async callback rejections                                    | Clean. `_onCallbackRejection` routes `dispatcher`, `showMessageView` `onClose`, and `confirm` `onClose` rejections to `Log.error` and short-circuits when the handler was destroyed pre-microtask.   |
| Dedupe-key cleanup on message removal                        | Clean after F1. `keyByOriginal` `WeakMap` keys dedupe entries by the original `Message` instance, so removal releases the key without re-invoking `transform`.                                       |

## Lens 1 anchors checklist

| Anchor                                                        | Status                                                                                                                                                           |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setData(merge=true)` scalars/objects vs `setProperty` arrays | N/A. Module never calls `setData` or `setProperty`; it consumes `Message` instances and emits to the global `MessageModel` (read-only from the consumer's view). |
| Formatters undefined-tolerant                                 | N/A. Module exposes no formatters.                                                                                                                               |
| Generic property names                                        | Clean. Options use `text`, `title`, `description`, `actions`, `type`, `state`. Domain meaning lives in the consumer's strings and the JSDoc, not the schema.     |
| Accepts arbitrary message-payload shapes                      | Clean. The pipeline takes any `sap.ui.core.message.Message`; no JSONModel intermediate is required.                                                              |
| Mutates consumer JSONModel behind their back                  | N/A. Module never writes to a consumer JSONModel. Global `Messaging` mutations are documented and tracked.                                                       |

## Punch list (ordered)

1. ~~**F1**: `oldMessages` dedupe cleanup re-ran consumer `transform`. Fix: track keys by original `Message` instance via `WeakMap`.~~ **shipped**

F2 to F7 rejected as false-positives on review.

## Verification

- [x] `npm run check` clean (run on the F1 commit).
- [x] Regression test `oldMessages cleanup releases dedupe keys without re-invoking transform` covers the fix.
- [ ] Manual smoke: demo `Messaging` and `MessagingOData` views render without console noise (deferred to branch-level verification gate before merge).
