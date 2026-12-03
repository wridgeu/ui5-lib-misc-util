> [Docs](../README.md) › Modules › `websocket`

# websocket

> Narrative guide below. Full generated API reference: [`WebSocketService`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/websocket/WebSocketService) · [`WebSocketActionRouter`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/websocket/WebSocketActionRouter) · [`RetryStrategy`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/websocket/RetryStrategy). For consumer recipes (component-scoped lifecycle, PCP opt-in, raw transport vs action router, retry-strategy events, server-initiated disconnect scenarios, failing-endpoint simulator, and the sibling UI5 custom middleware that mocks the server end for local development) see [Recipes: websocket](../recipes/websocket.md).

Two-layer API: a transport-only `WebSocketService` and an opt-in `WebSocketActionRouter` that composes it.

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

A handler registered without a parser receives the payload as `unknown`. Pass a parser between the name and the handler to check every payload before the handler sees it; the handler's parameter type is inferred from the parser. The parser is either a [Standard Schema](../getting-started/boundaries-and-scope.md#schema-validation-at-boundaries) (Zod, Valibot, ArkType, ...) or a function that returns the value or throws. A payload the parser rejects is logged as an error and the handler is skipped. Dispatch is synchronous and in frame order, so a schema that validates asynchronously is refused the same way rather than awaited.

`WebSocketService` extends `EventProvider` and ships hand-written typed `attachX` / `detachX` wrappers per event in `WebSocketServiceEventMap` (`open`, `error`, `close`, `message`, `retryScheduled`, `retryReset`, `retryMaxAttemptsReached`, `heartbeatProbe`). The matching `fireX` wrappers exist as `protected` for subclasses; consumers should never fire transport events on a service they do not own. For once-semantics use the inherited `attachEventOnce("open", handler)`; the inherited `attachEvent` / `detachEvent` remain as untyped escape hatches. See the generated [`WebSocketService` API reference](https://wridgeu.github.io/ui5-lib-misc-util/next/api/websocket/WebSocketService) for `WebSocketServiceOptions` defaults and full method documentation.

## Heartbeat / stall detection

A network drop without a TCP `close` (radio out of range, NAT translation expiring, sleeping handheld device) leaves the socket in OPEN state forever; the retry path never fires because no close event arrives. The heartbeat is the opt-in cure: setting `heartbeatInterval` arms an inbound-message-driven watchdog and a periodic probe event. Default 0 disables it.

- `heartbeatInterval` (ms): probe cadence.
- `heartbeatTimeout` (ms): watchdog deadline, separate from the probe interval. Useful when network latency is variable. Defaults to `2 * heartbeatInterval`. Counted from the last inbound frame, not from the probe, so it must exceed `heartbeatInterval` plus the probe round-trip time.
- `heartbeatProbe` event: fires every `heartbeatInterval` while a socket is OPEN. The library sends nothing on its own; the listener decides the payload (a PCP `ping` action, a `{ "op": "ping" }` JSON envelope, or whatever the peer expects).

When no inbound frame arrives within `heartbeatTimeout`, the service immediately detaches from the stalled socket, requests `socket.close()` best-effort, fires `close({ code: undefined })`, and schedules a reconnect right away without waiting for a blackholed TCP connection to time out in `CLOSING`. The watchdog re-arms automatically against each new socket.

For warehouse Wi-Fi dead-zones and sleeping handheld terminals, pass `reconnectOnOnline: true` (resumes on `window` `"online"`), `reconnectOnVisible: true` (resumes when `document.visibilityState === "visible"`), and/or an async `beforeReconnect` hook to refresh an expired SAP ICM/SSO session or CSRF token before opening the next socket. Global listeners are removed automatically in `destroy()`. `send()` returns `true` when the frame was handed to an `OPEN` socket and `false` when dropped.

The service intentionally does not ship a default payload. Like `ws` for Node, it sits at the transport layer, not the protocol layer. Libraries that bake in a default heartbeat (Socket.IO, Phoenix Channels, SignalR) own both ends of the wire format and can ship one shape. This service wraps UI5's `WebSocket` / `SapPcpWebSocket` against whatever backend the consumer brings, so any default would be wrong for half of them. For first-time consumers without an opinion, comparable libraries land at: Phoenix 30 s, Socket.IO 25 s / 20 s, SignalR 15 s / 30 s. Match the latency tolerance of your backend.

The watchdog is inbound-driven, so consumers whose server already sends periodic frames (push notifications, server-side keep-alive, telemetry) do not need to attach `heartbeatProbe` at all. The watchdog resets on any inbound message; the probe event is only required for an otherwise idle channel.

```ts
const svc = new WebSocketService({ heartbeatInterval: 30_000 });
const router = new WebSocketActionRouter(svc);
svc.attachHeartbeatProbe(() => router.sendAction("ping"));
svc.setupConnection("/ws/notifications", true);
```

`WebSocketActionRouter` extends `BaseObject` and takes a `WebSocketService` plus an optional `WebSocketActionRouterOptions` bag (`actionHeader`, `pcpBodyDecoding`, `onUnhandledAction`, `onError`). PCP frames carry the routing key in `actionHeader` (default `"action"`), pass all PCP header fields as the second argument to handlers, and accept extra outbound `pcpFields` on `sendAction(action, data?, pcpFields?)`. Plain frames carry a `{ action, data }` JSON envelope as the body. If a peer uses a different envelope shape, drop the router and subscribe to `service.attachMessage` directly.

By default (`pcpBodyDecoding: "auto"`), non-empty PCP bodies are JSON-decoded when valid JSON (including scalars) and passed through as raw strings otherwise. **Caveat:** bare numeric text bodies such as 18-digit EWM SSCCs (`"340123450000000017"`) are parsed as JS `number` and lose precision beyond `Number.MAX_SAFE_INTEGER`. Pass `pcpBodyDecoding: "structured"` (only JSON objects/arrays decoded) or `"raw"` (never `JSON.parse`) for ABAP APC/PCP peers sending bare numeric/text bodies.

Action names are matched verbatim. Empty string is legal (PCP v1.0 spec permits empty `field-value`). Multiple handlers may subscribe to the same action name (e.g. sibling views in a FlexibleColumnLayout) and are isolated from each other's errors; `registerAction` returns an unsubscribe function, and `unregisterAction(actionName, handler?)` removes either a specific handler or all handlers for that action. `sendAction` returns `boolean` (`false` when destroyed, not open, or `JSON.stringify` fails) and catches `JSON.stringify` failures rather than propagating.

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

`requestSideEffects` throws synchronously if the root binding is suspended, the metadata is not loaded, or the binding is unresolved. OData V2 has no `requestSideEffects`; call `refresh()` on the model or the list binding.

Without the router, put the same body in a `service.attachMessage` listener and read the routing key from `pcpFields` or the payload. Why this is not a library class: [spec](../archive/specs/2026-04-30-websocket-to-odata-bridge.md).
