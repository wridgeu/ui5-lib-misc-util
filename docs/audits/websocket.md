# Audit: `websocket`

**Status:** done
**Module:** `packages/lib/src/websocket/WebSocketService.ts`, `packages/lib/src/websocket/WebSocketActionRouter.ts`, `packages/lib/src/websocket/RetryStrategy.ts`
**Lenses applied:** 3 (WebSocket-as-PCP) · 4 (FLP)
**Lenses skipped:** 1 (JSONModel: transport-only API, no JSON path bindings, no formatters, no consumer model writes) · 2 (OData V2+V4: not bound to any OData service) · 5 (XML DX: imperatively-instantiated services, no `*.gen.d.ts`, no library fragment, no XML surface)

## Coverage table

| Lens          | Applied | Findings | Notes                                                                                                                          |
| ------------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1 JSONModel   | no      | -        | Transport-only API; `WebSocketActionRouter.sendAction` takes `unknown` and `JSON.stringify`s it, no path bindings.             |
| 2 OData V2+V4 | no      | -        | N/A.                                                                                                                           |
| 3 WS-PCP      | yes     | 0        | PCP framing, plain framing, retry posture, multi-subscriber dispatch, reactive endpoint switch all clean. Heartbeats deferred. |
| 4 FLP         | yes     | 1        | Component-scoped service. Real finding around `close()` not detaching the abandoned socket's listeners; everything else clean. |
| 5 XML DX      | no      | -        | No declarative surface.                                                                                                        |

## Findings

### F1: `close()` left the abandoned socket's listeners attached, corrupting state on close-then-reconnect

- **Symptom:** `close()` called `socket.close()`, nulled `_socket`, and returned, expecting the underlying socket's eventual close event to drive `_onClose` (which synthesised a `close({ code: undefined })` because `_closed` was now `true`). If a consumer called `setupConnection(newUrl)` synchronously after `close()` (the common close-then-switch-endpoint pattern), the new socket landed in `_socket` before the old socket's async close event reached the service. When the abandoned socket finally reported closed, our `_onClose` ran with `_closed === false` again (because `setupConnection` had reset it), nulled `_socket` (now pointing at the new socket), fired `close({ code: <old socket's code> })` against the new endpoint's consumer subscriptions, and scheduled a stray retry against the new URL. Net effect: the new socket reference was leaked, the consumer saw a spurious close event with an old code, and the retry strategy burned an attempt against the wrong endpoint.
- **Where:** `packages/lib/src/websocket/WebSocketService.ts` `close()` (the live-socket branch).
- **Lens:** 4 (FLP `Component.exit` race surface; same shape as the dialog F1 race, generalised to "abandon resource without unsubscribing from it").
- **Severity:** dx-paper-cut on a normal close-then-reconnect; data-corruption-shaped on retry attempt accounting.
- **Recommendation:** Capture the socket reference, null `_socket` immediately, detach the four service-owned listeners (`detachOpen`, `detachError`, `detachClose`, `detachMessage`) from the abandoned socket, then call `socket.close()`. Move the synthetic `close({ code: undefined })` emission out of `_onClose` and into `close()` so the consumer always sees exactly one close event per `close()` call regardless of whether a socket was bound. `_onClose` reduces to "drop frames after `_closed`" + the existing abnormal-close + reactive-endpoint-switch logic.
- **Effort:** XS.
- **Status:** shipped (this branch). Regression tests `close() then setupConnection: late close from abandoned socket does not corrupt new socket` and the updated `close() with live socket fires synthetic close once and only once` lock the invariant. The expanded `close() sets closed flag, resets retry, and closes socket` test also asserts the four `detachX` calls run on the abandoned socket.

### F2: `_onError` lacks a `_closed` guard (rejected on review)

- **Symptom (initial):** `_onOpen`, `_onMessage`, and `_onClose` all early-return when `_closed` is true, so post-close events from the underlying socket are dropped before they reach the consumer. `_onError` had no such guard, so a stray error event from a closing-but-not-yet-closed socket could fire `error` against a consumer who already signalled close intent.
- **Where:** `packages/lib/src/websocket/WebSocketService.ts` `_onError`.
- **Lens:** 4 (post-close event hygiene).
- **Review:** Subsumed by F1's fix. Once `close()` detaches all four listeners synchronously, the underlying socket cannot reach `_onError` (or any other handler) after `close()` returns. The `_closed` guards in the other handlers are belt-and-braces for the test-only path that drives the handlers directly; adding a fourth guard in `_onError` is dead code at runtime.
- **Status:** rejected (false-positive after F1 ships).

### F3: Hardcoded `ACTION_HEADER = "action"` in router (rejected on review)

- **Symptom (initial):** `WebSocketActionRouter` hardcodes the PCP custom header field name to `"action"`. A peer using a different convention (e.g. `pcp-action-name`, `topic`, `route`) cannot use the router; consumers fall back to subscribing to the service's `message` event directly and rolling their own dispatch. Lens 3 anchor: PCP framing should accommodate consumer-side conventions.
- **Where:** `packages/lib/src/websocket/WebSocketActionRouter.ts` (top-level `const ACTION_HEADER`).
- **Lens:** 3.
- **Review:** Documented as a deliberate spec deviation in `docs/specs/2026-04-22-websocket-layered-redesign-design.md` frontmatter `note:` and `## Architecture` rationale. The router is opt-in; consumers with a different header convention drop the router and subscribe to the service's `message` event directly (Layer 1 exposes `pcpFields` verbatim). The escape hatch is the design, not a workaround. Adding `WebSocketActionRouterOptions { pcpHeaderName? }` was on the original spec but cut during implementation; the option can come back without breaking the existing call site if a third call site appears (matches CLAUDE.md "Sharing has a cost: hoist on third call site"). Not a finding against the current codebase.
- **Status:** rejected (false-positive); the spec explicitly captures the trade-off.

### F4: No application-level heartbeat / dead-peer detection (rejected on review)

- **Symptom (initial):** Lens 3 anchor: server-pushed heartbeat handling, behaviour under missed heartbeat. The service implements neither side of an application-level keepalive. ABAP APC implementations often layer one on top of PCP for early dead-peer detection.
- **Where:** N/A.
- **Lens:** 3.
- **Review:** RFC 6455 PING/PONG control frames are handled at the browser/UI5 level, so transport-level liveness already works. PCP v1.0 does not mandate an application-level heartbeat; the layered redesign spec's non-goals list explicitly excludes "binary frame handling conventions" and similar protocol-extension scope. A consumer who needs application-level keepalives subscribes to the service's `message` event and uses `send()` to round-trip a `PING`/`PONG` action; the demo's `notifications` handler shows the pattern. Wiring keepalives into the library would force a policy on consumers who don't want one. Not a finding.
- **Status:** rejected (false-positive); deferred under "Open follow-ups" in the redesign spec if a concrete need emerges.

### F5: No `document.visibilitychange` integration (rejected on review)

- **Symptom (initial):** Lens 3 anchor: when the FLP app is hidden but not destroyed, does the module pause/resume? The service does not subscribe to `document.visibilitychange` and keeps the socket open across hide/show cycles.
- **Where:** N/A.
- **Lens:** 3 / 4.
- **Review:** This is the right default for a push channel: the consumer wants notifications even when the FLP shows another shell tab on top. A consumer who needs pause-on-hide behaviour wires it themselves on top of the public API (`addEventListener("visibilitychange", ...)` → `service.close()` / `service.setupConnection()`). Subscribing to `document.visibilitychange` inside the library would impose a policy and would also require matched `removeEventListener` cleanup in `destroy()`, adding a page-global subscription we currently avoid (matches the lens 4 "matched detach for every page-global subscribe" anchor; best avoided). Not a finding.
- **Status:** rejected (false-positive).

### F6: Module-level `logger` const survives FLP app-restart (rejected on review)

- **Symptom (initial):** Both source files declare `const logger = Log.getLogger(...)` at module scope. SAPUI5 caches `sap.ui.define` factory results for the page lifetime, so the references survive FLP app close/reopen. Lens 4 anchor: any module-level `let`/`const` is suspect.
- **Where:** `packages/lib/src/websocket/WebSocketService.ts` `logger`, `packages/lib/src/websocket/WebSocketActionRouter.ts` `logger` and `ACTION_HEADER`.
- **Lens:** 4.
- **Review:** Same ruling as `focus`, `messaging`, `dialog`, `messageBoxSequencer`. `Log.getLogger(name)` returns a stable handle from the UI5 logger registry; module-scope is the documented idiom. `ACTION_HEADER` is an immutable string constant. No mutable state, no per-instance keying needed. Not a finding.
- **Status:** rejected (false-positive).

### F7: Multi-instance / multi-app safety (rejected on review)

- **Symptom (initial):** Two FLP apps both instantiate `WebSocketService`. Could they collide on a shared module-closure cache, a shared retry timer, or a shared event registry?
- **Where:** N/A.
- **Lens:** 4.
- **Review:** All state is per-instance: `_socket`, `_closed`, `_destroyed`, `_connectionUrl`, `_usePCP`, `_retryStrategy`, `_stabilityThreshold`, `_stableTimer` on `WebSocketService`; `_initialDelay`, `_maxDelay`, `_maxAttempts`, `_maxJitter`, `_attempts`, `_currentDelay`, `_timeoutHandle`, `_destroyed` on `RetryStrategy`; `_service`, `_registry`, `_onMessageBound` on `WebSocketActionRouter`. No module-closure cache, no shared registry. Two FLP apps each get fresh services and routers per `Component.init()`. Multi-instance safe by construction.
- **Status:** rejected (false-positive).

### F8: Theme re-application reaction (rejected on review)

- **Symptom (initial):** Lens 4 anchor: theme re-application after init.
- **Where:** N/A.
- **Lens:** 4.
- **Review:** The module owns no DOM and reads no theme tokens. Subscribing to `Theming.attachApplied` would be dead code. Same ruling as `focus`, `messaging`, `dialog`, `messageBoxSequencer`.
- **Status:** rejected (false-positive).

### F9: Router destroyed after service teardown (rejected on review)

- **Symptom (initial):** If the consumer destroys the service before the router, the router's `destroy()` later calls `service.detachMessage(this._onMessageBound)` against a torn-down EventProvider. Lens 4 anchor: teardown ordering.
- **Where:** `packages/lib/src/websocket/WebSocketActionRouter.ts` `destroy()`.
- **Lens:** 4.
- **Review:** The redesign spec documents the rule: "Whoever owns the router must destroy the router _before_ destroying the service." The demo `Component.exit` follows it (`packages/demo-app/webapp/Component.ts`). UI5's `EventProvider.detachEvent` after `destroy()` is a no-op (the registry is cleared but the method does not throw). The router's `destroy()` is also idempotent (second call is a no-op via `BaseObject` semantics). Existing test `destroy is idempotent` covers. The contract is documented; violation surfaces as a no-op detach, not a crash. Not a finding.
- **Status:** rejected (false-positive).

## Lens 3 anchors checklist

| Anchor                                                         | Status                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PCP framing accommodation (vs hardcoded JSON-over-WS)          | Clean. `setupConnection(url, usePCP)` picks `SapPcpWebSocket` for PCP and the plain `WebSocket` otherwise. `send(payload, pcpFields?)` forwards `pcpFields` only on PCP sockets and warns-and-drops on plain. `message` event exposes `pcpFields` verbatim from the underlying socket; the router reads `pcpFields["action"]`. |
| Reconnect/backoff: exponential, jittered, capped, controllable | Clean. `RetryStrategy` implements `delay = currentDelay + random(0, maxJitter)`, doubles each attempt up to `maxDelay`, caps at `maxAttempts` and fires `maxAttemptsReached` on exhaustion. All four parameters reconfigurable via `WebSocketService(retrySettings?)`.                                                         |
| Server-pushed heartbeat handling                               | N/A. Module is heartbeat-agnostic; consumers layer their own keepalive on top using `send` + `attachMessage`. Browser-level WS PING/PONG handled by the browser. (See F4 for rejection rationale.)                                                                                                                             |
| Pluggable URL contract for `/sap/bc/apc/...`                   | Clean. URL is a string passed to `setupConnection`; no path conventions baked into the library. The redesign spec's PCP toggle keeps the consumer in charge.                                                                                                                                                                   |
| CSRF/XSRF token handling                                       | N/A. WebSocket upgrade is GET; SAP gateway requires the CSRF token only on non-GET, so the upgrade itself does not need it. Cookie-based session is established by prior HTTP traffic; out of the module's scope.                                                                                                              |
| Multi-subscription multiplexing                                | Clean. One service = one socket, but `attachMessage` supports any number of consumer subscribers and the router subscribes alongside them; both fire on every frame. The router multiplexes by action name within its own registry.                                                                                            |
| Teardown ordering vs `Component.exit`                          | Clean after F1. `close()` detaches the four service listeners from the abandoned socket synchronously, so a delayed close event from the old socket cannot corrupt a freshly bound new socket. `destroy()` calls `close()` before tearing down `RetryStrategy` and `EventProvider`.                                            |
| FLP-hidden visibility integration                              | N/A by design. The service stays open across hide/show; consumers who need pause-on-hide wire it on top. (See F5 for rejection rationale.)                                                                                                                                                                                     |
| Re-init in same FLP tab after app close+reopen                 | Clean. No module-closure cache; each Component reincarnation gets a fresh service with `_socket = null`, `_closed = false`, `_destroyed = false`, retry counter at zero. The abandoned-socket listener leak (F1) is the only path that could have polluted a fresh component's state, and that is now closed.                  |

## Lens 4 anchors checklist

| Anchor                                                       | Status                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Module-level mutable state (`let`/`const` at top scope)      | Clean. Only `logger` consts (immutable handles into UI5's logger registry) and `ACTION_HEADER` (immutable string).                                                                                                                                                                   |
| Matched detach for every page-global subscribe               | N/A. Module subscribes to no `EventBus` / `Theming` / `Localization` / `Messaging.registerObject` / `document.visibilitychange` channels.                                                                                                                                            |
| Component-scoped state, no module closures                   | Clean. All mutable state lives on `WebSocketService` / `RetryStrategy` / `WebSocketActionRouter` instances. No module-level caches or factory closures.                                                                                                                              |
| Multi-instance safety (two FLP tabs, two apps in same shell) | Clean. Per-instance `_socket`, `_retryStrategy`, `_registry`. No shared registry, no shared timers. Each component instantiates its own service.                                                                                                                                     |
| Pending-resource lifecycle on destroy                        | Clean after F1. `close()` detaches the four service listeners from the abandoned socket synchronously and fires `close({ code: undefined })` itself. A delayed underlying-socket close cannot reach `_onClose` and corrupt new state. `destroy()` calls `close()` first.             |
| `IAsyncContentCreation` propagation                          | N/A. Module has no nested components.                                                                                                                                                                                                                                                |
| Lifecycle hooks return `void` (1.120+)                       | N/A in this module (no controller). `destroy` returns `void`. Demo controller's `onInit` / `onExit` are sync-`void` (`WebSocketDemo.controller.ts`).                                                                                                                                 |
| Clean re-init after FLP app close+reopen                     | Clean. No module-closure cache; each Component reincarnation gets a fresh service / router pair. F1's fix removes the only path through which an abandoned socket could have outlived a service instance.                                                                            |
| Theme re-application                                         | N/A. Module owns no DOM and reads no theme tokens.                                                                                                                                                                                                                                   |
| Retry timer teardown                                         | Clean. `RetryStrategy.cancel()` clears the pending `setTimeout`; `RetryStrategy.destroy()` calls `cancel()` and flips `_destroyed` so post-destroy `schedule()` and `reset()` short-circuit. Existing regression tests `schedule() after destroy` and `reset() after destroy` cover. |
| Stability timer teardown                                     | Clean. `_onClose` and `close()` both clear `_stableTimer` before any other work; `destroy()` calls `close()`, so the timer is torn down deterministically.                                                                                                                           |
| Reactive endpoint switch from a `close` listener             | Clean. `_onClose` checks `_socket !== null` after firing close before scheduling a retry, and the retry callback re-checks the same flag before invoking `setupConnection`. Two existing regression tests cover.                                                                     |
| Router lifecycle ordering vs service                         | Clean by contract. Router destroyed before service per the layered redesign spec; demo `Component.exit` follows it. UI5's `detachEvent` after `EventProvider.destroy` is a no-op, so contract violation does not crash.                                                              |

## Lens 1 anchors checklist

| Anchor                                                        | Status                                                                                                                                                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `setData(merge=true)` scalars/objects vs `setProperty` arrays | N/A. Module never touches a JSONModel; demo controller's `playground` model is consumer-owned.                                                                                                         |
| Formatters undefined-tolerant                                 | N/A. Library exposes no formatters; demo controller's `formatActionWire` / `formatWirePreview` tolerate empty inputs and JSON-parse failures with explicit fallback (mirrors `onSendCustom`).          |
| Generic property names                                        | Clean. Event params are generic (`code`, `data`, `pcpFields`, `attempt`, `delay`, `attempts`); domain meaning lives in the consumer's action names and JSDoc, not the schema.                          |
| Accepts arbitrary payload shapes                              | Clean. Layer 1 `send` and `message.data` are both `string`; Layer 2 `sendAction(action, data?: unknown)` and registered handlers receive `unknown` (with optional generic narrowing at the call site). |
| Mutates consumer JSONModel behind their back                  | N/A. Module never writes to a consumer JSONModel.                                                                                                                                                      |

## Punch list (ordered)

1. ~~**F1**: `close()` left abandoned socket's listeners attached, corrupting state on close-then-reconnect. Fix: detach listeners synchronously, fire synthetic `close({ code: undefined })` from `close()` itself, drop the now-redundant synthesis in `_onClose`.~~ **shipped**

F2 to F9 rejected as false-positives on review.

## Verification

- [x] `npm run check` clean.
- [x] Regression test `close() then setupConnection: late close from abandoned socket does not corrupt new socket` covers F1.
- [x] Updated `close() with live socket fires synthetic close once and only once` and `close() sets closed flag, resets retry, and closes socket` lock the synchronous-detach contract.
- [ ] Manual smoke: demo `WebSocket` view connect / disconnect / failing-endpoint / reconnect transitions render without console noise (deferred to branch-level verification gate before merge).
