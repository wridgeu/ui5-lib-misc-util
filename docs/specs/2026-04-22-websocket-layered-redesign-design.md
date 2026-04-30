---
status: implemented
date: 2026-04-22
shipped_in: "#75"
issue: 74
note: WebSocket layered redesign shipped. Several spec details landed differently from the design (no WebSocketActionRouterOptions, hardcoded "action" PCP header, 21 typed wrappers instead of 28, stabilityThreshold default added, no defaultPlainDecode export). Spec captures original design intent.
---

# WebSocket layered redesign: transport + action router

**Author:** Marco Beier
**Target release:** 0.1.0

## Problem

`WebSocketService` currently mixes two concerns in one class:

1. **Transport.** Open, send, close, retry, lifecycle events. Mode-agnostic.
2. **Action routing.** A dispatch layer that assumes (a) frames carry a routing identifier called `action`, (b) the identifier lives in a PCP custom header field named `action` in PCP mode or in an `{ action, data }` JSON envelope body in plain mode, (c) payloads are JSON.

The escape hatches exist (`send(payload, pcpFields?)` for raw sends, `setMessageParser` for custom receive parsing), but the class's defaults and method naming (`registerAction`, `sendAction`, `_defaultMessageParser`) shout "this library assumes action routing." For a central WebSocket wrapper that consuming apps drop into many contexts (FIX over WS, binary protocols, plain-text protocols, PCP with different header conventions, non-JSON payloads), those defaults are the wrong assumption.

Neither RFC 6455 nor PCP v1.0 prescribes an `action` field, an envelope shape, or JSON encoding. The library should not either.

## Goals

- Split `WebSocketService` into two surfaces: a transport-only Layer 1 with no routing opinion, and an opt-in Layer 2 facade that does action dispatch on top of it.
- Reshape Layer 1's `message` event to fire for every inbound frame (currently fires only for unmatched frames), with a payload that exposes raw body and PCP custom header fields.
- Replace `WebSocketEventFacade` with hand-written typed `attachX` / `detachX` / `attachXOnce` / `fireX` wrappers on `WebSocketService` itself, matching the UI5 control eventing idiom while preserving full type safety.
- Make `RetryStrategySettings` configurable via the `WebSocketService` constructor.
- Demo: single-view, layered layout. Raw-transport panel above the action-router panel. Add two new affordances driven by the issue's follow-up comment: a "Connect to failing endpoint" button that drives the retry strategy to exhaustion, and a "Reconnect" button enabled in the exhausted state to restart fresh.
- Mock middleware: add a deliberately failing route that terminates immediately on connect, used by the simulator button.
- Documentation: rewrite the websocket sections of both READMEs around the layered model.

## Non-goals

- Binary frame handling conventions. Layer 1 stays byte-agnostic.
- Prescribing a codec beyond the optional Layer 2 defaults.
- Forcing consumers onto any single envelope shape.
- Pluggable retry strategies (exponential backoff stays the only built-in). The constructor-options shape stays forward-compatible with a future `RetryStrategySettings | RetryStrategy` union without breaking the call site, but pluggability itself is out of scope.
- Backwards-compatibility shims, deprecation period, or runtime warnings for the removed APIs. Pre-1.0, no public consumers, hard cut.
- Renaming the existing PCP header convention (`action`) or plain-mode envelope (`{ action, data }`). Both stay as the defaults; the new options just make them swappable.
- Per-connection or mid-connection retry reconfiguration. Settings are constructor-time and frozen for the lifetime of the service.

## Architecture

Two component-scoped objects. `WebSocketService` extends `EventProvider` (it fires events). `WebSocketActionRouter` extends `BaseObject` (it has no events of its own; dispatch happens through the registered handler callbacks). The router holds a reference to the service; the service knows nothing about the router.

```
┌──────────────────────────────────────────────────────────────┐
│  Application code (controllers, base controller, etc.)       │
└──────────────────────────────────────────────────────────────┘
            │                                   │
            │ raw / lifecycle                   │ action dispatch
            ▼                                   ▼
┌──────────────────────────┐        ┌──────────────────────────────┐
│  WebSocketService        │◄───────│  WebSocketActionRouter       │
│  (Layer 1, transport)    │subscr. │  (Layer 2, opt-in facade)    │
│                          │        │                              │
│  setupConnection         │        │  registerAction              │
│  send(payload, pcpFields)│        │  unregisterAction            │
│  close / destroy         │        │  sendAction(action, data?)   │
│  isConnected             │        │                              │
│                          │        │  composes WebSocketService;  │
│  events: open · error ·  │        │  no events of its own        │
│    close · message ·     │        │                              │
│    retryScheduled ·      │        │                              │
│    retryReset ·          │        │                              │
│    retryMaxAttemptsReach │        │                              │
└──────────────────────────┘        └──────────────────────────────┘
            │
            │ owns
            ▼
┌──────────────────────────┐
│  RetryStrategy           │
│  (exponential backoff)   │
└──────────────────────────┘
```

**Boundary contract.** Layer 1 fires `message` for every inbound frame with `{ data: string, pcpFields?: Record<string, string> }`. Layer 2 subscribes to that event in its constructor and runs its dispatch logic; it never reaches into the underlying socket and never bypasses Layer 1's events. Consumers can attach their own `message` listener on Layer 1 in addition to using the router; both fire on every frame.

**Lifecycle rule.** Whoever owns the router must destroy the router _before_ destroying the service. The component pattern makes this explicit: `Component.exit()` calls `router.destroy()` then `service.destroy()`. Tests cover both orders to confirm no dangling listener crashes when the service is torn down with a live router still attached.

**Why compose, not extend.** Router has `registerAction` / `sendAction` only. Lifecycle and frame events stay on the service. A consumer that needs both holds two references; the demo Component exposes both via `getWebSocketService()` and `getActionRouter()`. Composition was chosen over an EventProvider-extending router that re-exposes `action:<name>` events because the second surface duplicates the handler-registry path and forces consumers to choose between two equivalent ways to subscribe to the same dispatch.

## Layer 1 API: `WebSocketService`

### Class shape

```ts
class WebSocketService extends EventProvider {
	constructor(retrySettings?: RetryStrategySettings);

	setupConnection(url: string, usePCP?: boolean): void;
	send(payload: string, pcpFields?: Record<string, string>): void;
	close(): void;
	destroy(): void;

	isConnected(): boolean;

	// Typed event wrappers: one set per event in WebSocketServiceEventMap.
	attachOpen(handler, listener?): this;
	detachOpen(handler, listener?): this;
	attachOpenOnce(handler, listener?): this;
	fireOpen(params?): boolean;
	// ... attachError / attachClose / attachMessage / attachRetryScheduled
	//     / attachRetryReset / attachRetryMaxAttemptsReached and their
	//     detach / once / fire counterparts.
}
```

### Removed surfaces

- `registerAction` / `unregisterAction`: moved to router.
- `sendAction`: moved to router.
- `setMessageParser`: replaced by Layer 1's raw `message` event plus router's `plainEncode` / `plainDecode` options.
- `_defaultMessageParser`: moved to router (becomes the exported `defaultPlainDecode` and the inline scaffolding for the default options).
- Private `_actionRegistry` Map and `_messageParser` field.
- `getEventingFacade()` and `WebSocketEventFacade.ts`: replaced by typed wrappers on the service itself.

### Added surfaces

- Constructor accepts `retrySettings?: RetryStrategySettings`. Forwarded to the internal `RetryStrategy(settings)` constructor. Defaults unchanged: `initialDelay 1000`, `maxDelay 16000`, `maxAttempts 10`, `maxJitter 3000`.
- 28 typed event wrappers (7 events × 4 methods: `attachX`, `detachX`, `attachXOnce`, `fireX`). Each is a thin typed delegate to the inherited `EventProvider` method, with the handler parameter typed as `Event<WebSocketServiceEventMap[K]>`. `fireX(params)` returns `boolean` matching `EventProvider.fireEvent`.

### Reshaped event map

```ts
interface WebSocketServiceEventMap {
	open: object;
	error: object;
	close: { code: number | undefined };
	message: { data: string; pcpFields?: Record<string, string> };
	retryScheduled: { attempt: number; delay: number };
	retryReset: object;
	retryMaxAttemptsReached: { attempts: number };
}
```

`message` loses `parsed` and gains `pcpFields`. `pcpFields` is sourced from the underlying `WebSocket$MessageEvent` parameters in `_onMessage` (the same field the current code already reads for native PCP routing), passed through verbatim. On a plain `WebSocket` it is `undefined`.

### Internal `_onMessage` after the rewrite

```ts
private _onMessage(event: WebSocket$MessageEvent): void {
    if (this._closed) return;
    const params = event.getParameters() as {
        data?: string;
        pcpFields?: Record<string, string>;
    };
    this.fireMessage({ data: params.data ?? "", pcpFields: params.pcpFields });
}
```

No parser, no registry lookup, no dispatch isolation try/catch (no handlers here anymore). The `_closed` early-return stays so frames arriving after `close()` are dropped.

### Direct `attachEvent` access

`WebSocketService` extends `EventProvider`, so `attachEvent` / `detachEvent` / `attachEventOnce` remain inherited and public. The typed wrappers are the recommended path; the raw `attachEvent` stays available as the always-on escape hatch for code that operates on string event names.

## Layer 2 API: `WebSocketActionRouter`

### Class shape

```ts
interface WebSocketActionRouterOptions {
	/**
	 * Custom PCP header field that carries the routing key when the underlying
	 * socket is a SapPcpWebSocket. Default: "action".
	 */
	pcpHeaderName?: string;

	/**
	 * Plain-mode body encoder. Receives the routing action plus the payload
	 * and returns the wire string. Default: JSON.stringify({ action, data }).
	 */
	plainEncode?: (action: string, data: unknown) => string;

	/**
	 * Plain-mode body decoder. Receives the raw frame body and returns the
	 * decoded routing key + payload, or null when the frame is not a routable
	 * envelope. Default: parses { action, data } JSON envelope, returns null
	 * on parse failure or missing/non-string action.
	 */
	plainDecode?: (rawData: string) => { action: string; data: unknown } | null;
}

class WebSocketActionRouter extends BaseObject {
	constructor(service: WebSocketService, options?: WebSocketActionRouterOptions);

	registerAction<T = unknown>(actionName: string, handler: (data: T) => void): void;
	unregisterAction(actionName: string): void;
	sendAction(action: string, data?: unknown): void;

	destroy(): void;
}
```

### Internals

- Constructor stores the service reference, header name, encode/decode functions (defaults for absent options), and a bound `_onMessage` reference. Calls `service.attachMessage(this._onMessage, this)`.
- `_onMessage(event)` extracts `data` and `pcpFields` from the typed event. Routing key extraction:
    - PCP mode (`pcpFields !== undefined` and `this._headerName` is a key in it): action = `pcpFields[this._headerName]`, payload = `tryParseJsonBody(data)`.
    - Plain mode: `decoded = this._plainDecode(data)`. `null` means no dispatch.
- Handler invocation wrapped in `try/catch`. Errors logged via `Log.getLogger("ui5.misc.util.websocket.WebSocketActionRouter")`; never propagated.
- `destroy()` calls `service.detachMessage(this._onMessage, this)` and clears the registry.

### Wire format produced by `sendAction`

- PCP mode: `service.send(JSON.stringify(data) ?? "", { [this._headerName]: action })`. `data === undefined` produces an empty body.
- Plain mode: `service.send(this._plainEncode(action, data))`.

`JSON.stringify` failures (PCP body, default plain encoder, or any custom encoder that throws) are caught at this boundary, logged, and the frame is dropped rather than thrown at the caller. Same defensive pattern the current `sendAction` uses.

### Default `plainDecode` and shared body decoder

```ts
function defaultPlainDecode(rawData: string): { action: string; data: unknown } | null {
	if (rawData.length === 0 || rawData.charAt(0) !== "{") return null;
	try {
		const envelope = JSON.parse(rawData) as { action?: unknown; data?: unknown };
		if (typeof envelope.action !== "string") return null;
		return { action: envelope.action, data: envelope.data };
	} catch {
		return null;
	}
}
```

Identical body to the current `_defaultMessageParser`. Exported from `WebSocketActionRouter.ts` so consumers writing a custom decoder can import + delegate to it for the common case.

`tryParseJsonBody` and `startsWithJsonValue` (currently in `WebSocketService.ts`, used for PCP body decoding) move to `WebSocketActionRouter.ts` as module-local helpers. PCP-mode dispatch uses `tryParseJsonBody` to decode body payloads symmetrically with plain mode (scalars round-trip: `null`, numbers, booleans, strings).

### Action name handling

No normalization. Action names are matched verbatim:

- Case sensitive
- Whitespace sensitive
- Empty string is a legal action name (PCP v1.0 spec permits empty `field-value`)
- Re-registering the same name silently replaces the previous handler (matches `Map<string, Handler>` semantics)

Documented in router JSDoc and the demo-app README recipe. Normalization, if a consumer needs it, is their responsibility on both register and decode sides.

## Eventing idiom

### Why hand-written typed wrappers, not metadata-generated ones

Auto-generated `attachX` / `detachX` / `fireX` accessors are a `ManagedObject` metadata feature, not an `EventProvider` feature. Switching `WebSocketService` to extend `ManagedObject` would pull in property/aggregation/association machinery the service does not use, require a string ID per instance, and register the instance in the ManagedObject registry. Heavy hammer for a naming convenience.

Hand-writing the wrappers (28 methods, ~5 lines each) is mechanical and self-documenting. The trade-off vs. keeping the facade: the facade is a separate object with its own type parameter; the wrappers are direct methods on the service. Consumer ergonomics match every other UI5 control (`btn.attachPress(h)`), and the previous facade indirection (`svc.getEventingFacade().on(...)`) goes away.

### Three subscription paths preserved

All three valid, all forwarding to the same EventProvider dispatch:

1. `svc.attachMessage(h)`: typed, idiomatic, recommended for application code.
2. `svc.attachEvent("message", h)`: untyped, mirrors UI5 idioms, escape hatch for string-keyed code.
3. `svc.attachEventOnce("message", h)` / `svc.attachMessageOnce(h)`: both forms available for one-shot subscriptions.

## Demo redesign

### View structure

Single view at `#/websocket`. Layered layout: raw transport panel above the router panel. Visual hierarchy mirrors code hierarchy.

```
WebSocketDemo.view.xml
├─ Connection panel
│  ├─ Status (text + ObjectStatus)
│  ├─ PCP toggle (CheckBox; disabled while connected)
│  ├─ Connect / Disconnect buttons
│  ├─ Connect-to-failing-endpoint button
│  ├─ Reconnect button (enabled when retry exhausted)
│  └─ Retry status strip (busy spinner + ObjectStatus + state-based color)
│
├─ Raw transport panel (TOP, foundational)
│  ├─ Send raw payload
│  │  ├─ Body input
│  │  ├─ PCP fields input (key:value pairs, only effective when PCP toggle is on)
│  │  └─ Send button (calls service.send directly)
│  └─ Raw frame log (every inbound frame: data + pcpFields)
│
├─ Visual divider with header: "Action router (built on the transport above)"
│
└─ Action router panel (BELOW, opt-in convenience)
   ├─ Send action
   │  ├─ Action input
   │  ├─ Payload input
   │  ├─ Wire-format preview (live formatter, mode-aware)
   │  └─ Send button (calls router.sendAction)
   ├─ Quick-action buttons: PING, ORDER_UPDATE, DISCONNECT, TERMINATE
   └─ Action feed (per-row mode badge, action name, summary, wire repr)
```

The current view's connection + retry strip + send + feed + event-log layout becomes the **router half**, lightly trimmed (event log moves under the connection panel as a collapsible aside or stays in its current position; UI exact placement is implementation discretion). The new raw-transport half mirrors it on a smaller scale: one Send control that calls `service.send(payload, pcpFields?)`, one log of raw `message` events.

### Two new buttons

**Connect to failing endpoint.** Calls `service.setupConnection("/ws/notifications-broken", usePcp)`. The mock route terminates immediately on connect (`ctx.terminate()` from the handler), so the client observes 1006, the retry strategy schedules a reconnect, and the cycle repeats until `maxAttempts` is reached. With the demo's reduced retry settings (see below), the full cycle completes in roughly 3-5 seconds and the user observes:

1. `retryScheduled #1 + delay`
2. `retryScheduled #2 + delay`
3. `retryScheduled #3 + delay`
4. `retryMaxAttemptsReached attempts=3`

The retry status strip transitions through Warning then Error states.

**Reconnect.** Enabled when the retry status strip indicates the exhausted state. Clicks back to `service.setupConnection(currentUrl, usePcp)` to re-attempt fresh. `RetryStrategy` is already reset internally (it calls `_reset()` before firing `maxAttemptsReached`), so the next reconnect starts from `attempt #1`. No new public API on the service for the reset; the existing `setupConnection` is the entry point.

### Demo retry config

Component instantiates the service with reduced settings so simulations stay observable:

```ts
this._wsService = new WebSocketService({
	initialDelay: 300,
	maxDelay: 1500,
	maxAttempts: 3,
	maxJitter: 200,
});
this._wsRouter = new WebSocketActionRouter(this._wsService);
```

Production defaults stay in `RetryStrategy`'s defaults (1s / 16s / 10 / 3s). The demo-app README recipe documents the trade-off: short for demo legibility, defaults for real applications.

### Component exposure

```ts
public getWebSocketService(): WebSocketService { return this._wsService; }
public getActionRouter(): WebSocketActionRouter { return this._wsRouter; }

public exit(): void {
    this._wsRouter.destroy(); // before service.destroy() to detach the message listener cleanly
    this._wsService.destroy();
    super.exit();
}
```

The library does not dictate this pattern. The demo-app README documents alternative patterns (router instantiated per-controller, central router dispatching to controls via a message bus, etc.) so consumers see that "expose both" is one option among several.

## Mock middleware addition

New file `packages/demo-app/wsmock/wsdata/notifications-broken.ts`:

```ts
import type { WSHandler } from "../types.ts";

const handler: WSHandler = {
	onConnect: (ctx) => {
		ctx.log.info("notifications-broken: terminating immediately to drive retry exhaustion");
		ctx.terminate();
	},
};

export default handler;
```

`packages/demo-app/ui5.yaml` gets one additional route entry under the existing `wsmock` middleware configuration, mounting the handler at `/ws/notifications-broken`.

PCP/plain handshake works the same way (subprotocol negotiation is shared at the `WebSocketServer` level), so the failing endpoint exhausts retry on both modes without per-mode branches in the handler.

## Testing plan

### Files

- `packages/lib/test/qunit/websocket/WebSocketService.qunit.ts`: restructure, drop tests for moved/removed APIs.
- `packages/lib/test/qunit/websocket/WebSocketActionRouter.qunit.ts`: new file, action-related test coverage.
- `packages/lib/test/qunit/websocket/RetryStrategy.qunit.ts`: unchanged.
- `packages/lib/test/qunit/testsuite.qunit.ts`: register the new router test module.

### Service test coverage (after rewrite)

- Lifecycle: `setupConnection` is a no-op when a socket already exists; `close` cancels pending retries and nulls the socket; `destroy` calls `close` and tears down `RetryStrategy`.
- `send(payload)` and `send(payload, pcpFields)`: PCP fields are forwarded on `SapPcpWebSocket`, dropped with a warning on plain `WebSocket`.
- Retry-event forwarding: `retryScheduled`, `retryReset`, `retryMaxAttemptsReached` carry the right parameters.
- Constructor `retrySettings` argument is forwarded to `RetryStrategy` and changes its observable behavior (e.g. `maxAttempts: 1` exhausts after one schedule).
- Typed wrappers: one assertion per event proving `attachX` registers and `detachX` removes via the inherited `EventProvider` dispatch.
- Reshaped `message` event: fires for every frame, including frames whose body would have been parseable as an envelope. Carries `pcpFields` when on a `SapPcpWebSocket`, omits it on a plain socket.

### Router test coverage (new)

- Constructor attaches a `message` listener on the given service; `destroy` detaches it (verified by firing a frame post-destroy and asserting no handler ran).
- `registerAction` / `unregisterAction` registry semantics, including silent replacement on re-register.
- `sendAction` wire format in PCP mode (custom header, body) and plain mode (envelope in body).
- Incoming dispatch in PCP mode (header field, body parsed by `tryParseJsonBody`) and plain mode (envelope parsed by `defaultPlainDecode`).
- Scalar-payload symmetry: `null`, numbers, booleans, strings round-trip in both modes.
- `pcpHeaderName` option: custom header name routes correctly.
- Custom `plainEncode` / `plainDecode` options: alternate envelope shape encoded and decoded round-trip.
- Handler isolation: a throwing handler logs but does not propagate; subsequent frames still dispatch.
- Empty action name: a frame with action `""` dispatches to a handler registered for `""`.
- Frame with no decodable action: falls through (no handler runs, `message` event still fires on the service for a separately-attached listener).

### Demo-side verification

Manual checks documented in the PR description:

- PCP and plain round-trips for PING/PONG and ORDER_UPDATE.
- Scalar payload round-trips for `null`, `42`, `true`, `"hello"` in both modes.
- Disconnect (1001) and Terminate (1006) both trigger retry; manual `Disconnect` button does not.
- Connect to failing endpoint drives retry to exhaustion; status strip transitions through Warning then Error.
- Reconnect button re-attempts fresh after exhaustion.
- Raw transport panel sends raw bytes and shows raw incoming frames; behaviour independent of router state.

## Files touched

### Library

- `packages/lib/src/websocket/WebSocketService.ts`: major rewrite (remove action surface, add typed wrappers, reshape `message` event, accept `retrySettings` in constructor).
- `packages/lib/src/websocket/WebSocketActionRouter.ts`: **new**.
- `packages/lib/src/websocket/WebSocketEventFacade.ts`: **delete**.
- `packages/lib/src/websocket/types.ts`: reshape `WebSocketServiceEventMap`, add `WebSocketActionRouterOptions`, drop `ParsedMessage` and `MessageParser`, move `ActionHandler` next to the router definition.
- `packages/lib/test/qunit/websocket/WebSocketService.qunit.ts`: restructure.
- `packages/lib/test/qunit/websocket/WebSocketActionRouter.qunit.ts`: **new**.
- `packages/lib/test/qunit/testsuite.qunit.ts`: register the new test module.

### Demo

- `packages/demo-app/webapp/Component.ts`: instantiate both objects with the demo retry settings, expose both via accessors, destroy in correct order in `exit`.
- `packages/demo-app/webapp/controller/WebSocketDemo.controller.ts`: overhaul: split into raw + router sections, new `onConnectFailing` and `onReconnect` handlers, separate raw frame log from action feed, retry status state transitions for the new buttons.
- `packages/demo-app/webapp/view/WebSocketDemo.view.xml`: overhaul to layered layout described above.
- `packages/demo-app/webapp/i18n/i18n.properties` (and per-locale variants if present): new strings for the raw panel header, divider header, raw send button, failing-endpoint button, reconnect button, raw frame log header.
- `packages/demo-app/wsmock/wsdata/notifications-broken.ts`: **new** handler.
- `packages/demo-app/ui5.yaml`: add the new route entry.

### Docs

- `packages/lib/README.md § websocket`: rewrite as a two-layer model with both class signatures and recipe pointers; replace `registerAction` / `sendAction` examples with the layered version.
- `packages/demo-app/README.md § websocket`: split current recipe into "Recipe: raw transport (no router)" and "Recipe: action router (typical case)"; add "Recipe: failing-endpoint simulator" under the layered overview.

### JSDoc convention

All new symbols and reshaped existing symbols use `@since 0.1.0`. The library is pre-release; no `@since` value advances beyond `0.1.0`.

## Migration and release

- Pre-1.0, no public consumers, no deprecation period, no shim. Hard cut.
- The PR following this spec is a single, breaking-change PR layered on top of `feat/websocket-spec-alignment-and-ux` (PR #75). PR #75 should land first so this work isn't competing for review on the same files.
- New branch cut from PR #75's branch (or from `main` after PR #75 merges); implementation discretion based on PR #75's review velocity.
- Version bump consideration (0.1.0 → 0.2.0 in `packages/lib/package.json`) is a release-management decision noted here but deferred until release time. The architectural shape change argues for a minor bump; the lack of public consumers argues against the ceremony. Decide at release.

## Open follow-ups (out of scope for this spec)

- Pluggable retry strategies (custom strategy class injection). The constructor option shape is forward-compatible with a `RetryStrategySettings | RetryStrategy` union; design itself is deferred until a concrete need exists.
- Binary frame handling. Layer 1 stays string-typed in `send` and `message.data`; binary support is a separate redesign.
- Shipping additional default codecs (e.g. `JsonRpcCodec`, `TopicPayloadCodec`). The plain function options on the router make this easy to add later without breaking the existing call sites.
- A `MessageBus` aggregate (one event bus across multiple WebSocket connections) is a separate composition layer above the router; not addressed here.
- WS-to-OData bridge (when a push frame should trigger an OData cache refresh or `requestSideEffects`): decided as a consumer concern in [docs/specs/2026-04-30-websocket-to-odata-bridge.md](2026-04-30-websocket-to-odata-bridge.md).
