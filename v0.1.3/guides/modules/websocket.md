# websocket

Two-layer API: a transport-only `WebSocketService` and an opt-in `WebSocketActionRouter` that composes it.

API: [`WebSocketService`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/websocket/WebSocketService.md) · [`WebSocketActionRouter`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/websocket/WebSocketActionRouter.md) · Recipes: [websocket](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/websocket.md)

```ts
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

// Layer 1: transport. Open, send, close, retry, lifecycle events. No
// routing opinion. Constructor accepts optional WebSocketServiceOptions.
const svc = new WebSocketService();
svc.attachOpen(() => console.log("connected"));
svc.attachMessage((event) => {
	const data = event.getParameter("data");
	const pcpFields = event.getParameter("pcpFields");
	// Every inbound frame, raw. No parsing, no filtering.
});
svc.setupConnection("/ws/notifications", true);
svc.send("payload", { action: "X" }); // raw send with optional PCP custom header

// Layer 2 (opt-in): action router built on top of the same service.
const router = new WebSocketActionRouter(svc);
router.registerAction("NOTIFICATION", (data) => showNotification(data)); // data: unknown
router.registerAction("ORDER_UPDATE", OrderUpdate, (update) => applyUpdate(update)); // validated, typed
router.sendAction("ORDER_UPDATE", { orderId: "1000001" });

// Both observers fire on every NOTIFICATION frame: the router invokes the
// registered handler, and any service.attachMessage listener also
// receives the raw frame. They are independent.
```

A handler registered without a parser receives the payload as `unknown`. Pass a parser between the name and the handler to validate every payload before the handler sees it. The handler's parameter type is inferred from the parser. The parser is either a [Standard Schema](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/getting-started/boundaries-and-scope.md#schema-validation-at-boundaries) (Zod, Valibot, ArkType, ...) or a function that returns the value or throws. A payload rejected by the parser is logged as an error (raising `SchemaValidationError` for schemas) and the handler is skipped. `SchemaValidationError` is module-scoped per the library's extractability design (`websocket` and `odata` each define their own class so modules have no cross-module imports). Dispatch is synchronous and in frame order, so an async schema or function is refused the same way rather than awaited.

`WebSocketService` extends `EventProvider` and ships typed `attachX` / `detachX` wrappers for every event in `WebSocketServiceEventMap` (`open`, `error`, `close`, `message`, `retryScheduled`, `retryReset`, `retryMaxAttemptsReached`, `heartbeatProbe`). Matching `fireX` wrappers are `protected` for subclasses. Consumers should never fire transport events on a service they do not own. For once-semantics, use the inherited `attachEventOnce("open", handler)`. Inherited `attachEvent` and `detachEvent` remain as untyped escape hatches. Use `isConnected()` (`OPEN`) and `isConnecting()` (`CONNECTING`) to inspect ready state. See the generated [`WebSocketService` API reference](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/websocket/WebSocketService.md) for `WebSocketServiceOptions` defaults and full method documentation.

## Reconnection & retry behavior

Abnormal closes automatically schedule exponential-backoff reconnects via `WebSocketServiceOptions` (`initialDelay`, `maxDelay`, `maxAttempts`, `maxJitter`, `stabilityThreshold`):

- **`stabilityThreshold` (default `1000` ms):** A connection must stay open for at least `stabilityThreshold` ms before the retry counter resets to zero (`retryReset`). Connections that drop before the threshold count toward `maxAttempts`, preventing an infinite fast-drop loop. Set `0` to reset immediately on `open`.
- **Normal close (`code === 1000`) exemption:** A server-initiated clean close with status code `1000` does not schedule a reconnect. It also suppresses automatic `reconnectOnOnline` and `reconnectOnVisible` resume until the consumer calls `setupConnection()` again.
- **Delay clamping & jitter:** If `initialDelay > maxDelay`, the starting delay clamps to `maxDelay`. Random jitter in `[0, maxJitter)` is added to the current backoff delay, so total wait time before a retry can reach `maxDelay + maxJitter`.
- **`maxAttempts: 0`:** Disables automatic retries. The first abnormal close fires `retryMaxAttemptsReached` with `{ attempts: 0 }` and suppresses online and visibility auto-resume.
- **`setupConnection()` & synchronous throws:** An external `setupConnection()` call resets retry backoff and sticky exhaustion, and invalidates any in-flight `beforeReconnect` hook. If constructing the underlying socket throws synchronously (for example, on a malformed URL), the service fires `error` and schedules the retry path automatically.
- **`close()` & `destroy()`:** Both fire a synthetic `close({ code: undefined, reason: "manual" })` event. `destroy()` removes global network and visibility listeners and delegates to `close()` before tearing down `EventProvider` listeners. Socket-initiated closes report `reason: "socket"`, and heartbeat watchdog expiry reports `{ code: undefined, reason: "watchdog" }`.
- **`reconnect()`:** Closes any bound socket, resets the retry budget and any in-flight `beforeReconnect` hook, and opens a fresh connection with the last configured URL and `usePCP` mode.

## Heartbeat / stall detection

A network drop without a TCP `close` (radio out of range, NAT translation expiring, sleeping handheld device) leaves the socket in OPEN state forever. The retry path never fires because no close event arrives. The heartbeat is the opt-in cure: setting `heartbeatInterval` arms an inbound-message-driven watchdog and a periodic probe event. Setting `heartbeatTimeout > 0` without `heartbeatInterval` arms a server-push-only watchdog. Default `0` disables it.

- `heartbeatInterval` (ms): Probe cadence.
- `heartbeatTimeout` (ms): Watchdog deadline, separate from the probe interval. Defaults to `2 * heartbeatInterval`. Counted from the last inbound frame, not from the probe, so when probing it must exceed `heartbeatInterval` plus the probe round-trip time.
- `heartbeatProbe` event: Fires every `heartbeatInterval` while a socket is OPEN. The library sends nothing on its own. The listener decides the payload (a PCP `ping` action, a `{ "op": "ping" }` JSON envelope, or whatever the peer expects).

When no inbound frame arrives within `heartbeatTimeout`, the service detaches from the stalled socket and requests `socket.close()` best-effort. It then fires `close({ code: undefined, reason: "watchdog" })` and schedules a reconnect right away without waiting for a blackholed TCP connection to time out in `CLOSING`. The watchdog re-arms automatically against each new socket.

For warehouse Wi-Fi dead-zones and sleeping handheld terminals, pass `reconnectOnOnline: true` (resumes on `window` `"online"`) and/or `reconnectOnVisible: true` (resumes when `document.visibilityState === "visible"`). You can also pass an async `beforeReconnect` hook to refresh an expired SAP ICM/SSO session or CSRF token before opening the next socket. Global listeners are removed automatically in `destroy()`. `send()` returns `true` when the frame was handed to an `OPEN` socket and `false` when dropped.

The service intentionally does not ship a default payload. Like `ws` for Node, it sits at the transport layer, not the protocol layer. Libraries that bake in a default heartbeat (Socket.IO, Phoenix Channels, SignalR) own both ends of the wire format and can ship one shape. This service wraps UI5's `WebSocket` / `SapPcpWebSocket` against whatever backend the consumer brings, so any default would be wrong for half of them. For first-time consumers without an opinion, comparable libraries land at: Phoenix 30 s, Socket.IO 25 s / 20 s, SignalR 15 s / 30 s. Match the latency tolerance of your backend.

The watchdog is inbound-driven. If your server already sends periodic frames (push notifications, server-side keep-alive, telemetry), set `heartbeatTimeout > 0` with `heartbeatInterval: 0` (or omitted) to arm a **server-push-only watchdog** without firing or attaching `heartbeatProbe`. The watchdog resets on any inbound message. The probe event is required only for an otherwise idle channel.

```ts
const svc = new WebSocketService({ heartbeatInterval: 30_000 });
const router = new WebSocketActionRouter(svc);
svc.attachHeartbeatProbe(() => router.sendAction("ping"));
svc.setupConnection("/ws/notifications", true);
```

## `WebSocketActionRouter`

`WebSocketActionRouter` extends `BaseObject` and takes a `WebSocketService` plus an optional `WebSocketActionRouterOptions` bag (`actionHeader`, `pcpBodyDecoding`, `onUnhandledAction`, `onError`). PCP frames carry the routing key in `actionHeader` (default `"action"`) and pass all PCP header fields as the second argument to handlers. Outbound `sendAction(action, data?, pcpFields?)` also accepts extra `pcpFields`. Plain frames carry a `{ action, data }` JSON envelope as the body. If a peer uses a different envelope shape, drop the router and subscribe to `service.attachMessage` directly.

By default (`pcpBodyDecoding: "auto"`), non-empty PCP bodies are JSON-decoded when valid JSON (including scalars) and passed through as raw strings otherwise. **Caveat:** Bare numeric text bodies such as 18-digit EWM SSCCs (`"340123450000000017"`) parse as JS `number` and lose precision beyond `Number.MAX_SAFE_INTEGER`. Pass `pcpBodyDecoding: "structured"` (only JSON objects and arrays decoded) or `"raw"` (never `JSON.parse`) for ABAP APC/PCP peers sending bare numeric or text bodies. `pcpBodyDecoding` applies to **inbound** frames only. Outbound `sendAction` in PCP mode always `JSON.stringify`-encodes non-`undefined` payloads (and sends an empty body for `undefined`).

- **Exact matching:** Action names are matched verbatim; empty string is legal (PCP v1.0 permits empty `field-value`).
- **Multiple & duplicate registrations:** Multiple handlers may subscribe to the same action name (for example, sibling views in a FlexibleColumnLayout) and are isolated from each other's errors. Registering the same handler function twice creates two distinct registrations, invoking it twice per frame.
- **Unregistering:** The returned unsubscribe function removes only its own registration. `unregisterAction(actionName, handler)` removes all registrations matching that handler, and `unregisterAllActions(actionName?)` clears one action or the entire registry. `unregisterAction`'s `handler` parameter is required and typed `ActionHandler<never>` so typed handlers registered with a `parse` step can be passed without a cast (function parameters are contravariant).
- **`sendAction` return value:** Returns `boolean` (`false` when destroyed, not open, or `JSON.stringify` fails) and catches `JSON.stringify` failures rather than propagating.

Lifecycle: `destroy()` detaches the router's message listener from the service (skipping the detach if the service is already destroyed), clears the registry, and is idempotent. Post-destroy calls to `registerAction` and `sendAction` are no-ops.

## Bridging push events to OData bindings

Register the handler in the controller that owns the binding, and unregister it in `onExit` because the router outlives the view:

```ts
public onInit(): void {
	this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();
	this.wsRouter.registerAction("HU_LOCK", this._onHuLock);
}

public onExit(): void {
	this.wsRouter.unregisterAction("HU_LOCK", this._onHuLock);
}

// V4: refresh one list binding. Look the binding up when the action fires;
// it can be recreated on navigation or not be resolved yet.
private _onHuLock = (): void => {
	const binding = this.byId("huList")?.getBinding("items") as ODataListBinding | undefined;
	// The model logs failures; catch only to avoid an unhandled rejection.
	binding?.getHeaderContext()?.requestSideEffects([""]).catch(() => {});
};
```

Pick the V4 path by what the event changes:

- `requestSideEffects([""])` on the header context reloads the whole list, including rows the server added or removed. Use it for "the set changed" events, such as a new putaway task.
- `requestSideEffects(["*"])` on the header context re-reads the properties of the rows currently loaded, by key. It is cheaper, but it never adds or drops a row. Use it for "these rows' fields changed" events, such as a lock flag.
- `model.refresh()` refreshes every binding on the model. Use it when the event does not say which binding it touches.

`requestSideEffects` throws synchronously if the root binding is suspended, the metadata is not loaded, or the binding is unresolved. OData V2 has no `requestSideEffects`. Call `refresh()` on the model or the list binding instead.

Without the router, put the same body in a `service.attachMessage` listener and read the routing key from `pcpFields` or the payload. Why this is not a library class: [spec](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/docs/archive/specs/2026-04-30-websocket-to-odata-bridge.md).
