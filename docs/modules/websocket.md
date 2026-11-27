> [Docs](../README.md) › Modules › `websocket`

# websocket

> API reference below. For consumer recipes (component-scoped lifecycle, PCP opt-in, raw transport vs action router, retry-strategy events, server-initiated disconnect scenarios, failing-endpoint simulator, and the sibling UI5 custom middleware that mocks the server end for local development) see [Recipes: websocket](../recipes/websocket.md).

Two-layer API: a transport-only `WebSocketService` and an opt-in `WebSocketActionRouter` that composes it.

```ts
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

// Layer 1: transport. Open, send, close, retry, lifecycle events. No
// routing opinion. Constructor accepts optional WebSocketServiceSettings.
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

`WebSocketService` extends `EventProvider` and ships hand-written typed `attachX` / `detachX` wrappers per event in `WebSocketServiceEventMap` (`open`, `error`, `close`, `message`, `retryScheduled`, `retryReset`, `retryMaxAttemptsReached`, `heartbeatProbe`). The matching `fireX` wrappers exist as `protected` for subclasses; consumers should never fire transport events on a service they do not own. For once-semantics use the inherited `attachEventOnce("open", handler)`; the inherited `attachEvent` / `detachEvent` remain as untyped escape hatches.

`WebSocketServiceSettings` (all optional, in ms):

| Setting              | Default                 | Effect                                                                                                     |
| -------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| `initialDelay`       | `1000`                  | Delay before the first reconnect attempt.                                                                  |
| `maxDelay`           | `16000`                 | Upper bound for the exponentially growing delay.                                                           |
| `maxAttempts`        | `10`                    | Reconnect attempts before `retryMaxAttemptsReached` fires and retrying stops.                              |
| `maxJitter`          | `3000`                  | Maximum random jitter added to each delay.                                                                 |
| `stabilityThreshold` | `1000`                  | Time a connection must stay open before the retry counter resets. `0` resets on every open.                |
| `heartbeatInterval`  | `0`                     | Probe cadence; `0` disables the heartbeat. See [Heartbeat / stall detection](#heartbeat--stall-detection). |
| `heartbeatTimeout`   | `2 * heartbeatInterval` | Watchdog deadline counted from the last inbound frame. Ignored when `heartbeatInterval` is `0`.            |

| Method                          | Behavior                                                                                                                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setupConnection(url, usePCP?)` | Opens a plain `WebSocket`, or a `SapPcpWebSocket` when `usePCP` is `true`. Logs a warning and keeps the bound socket if one exists; call `close()` first to switch endpoints.                               |
| `send(payload, pcpFields?)`     | Sends a raw frame when the socket is `OPEN`; no-ops with a warning otherwise. `pcpFields` become PCP custom header fields; on a plain socket they are dropped with a warning and the payload is still sent. |
| `isConnected()`                 | `true` while the bound socket is OPEN.                                                                                                                                                                      |
| `isPCP()`                       | `true` when the bound socket is a `SapPcpWebSocket`; `false` when none is bound.                                                                                                                            |
| `isDestroyed()`                 | `true` after `destroy()` has been called.                                                                                                                                                                   |
| `close()`                       | Cancels a pending reconnect, closes the socket and fires `close` with `code: undefined`.                                                                                                                    |
| `destroy()`                     | Closes, destroys the retry strategy and refuses later `setupConnection()` calls.                                                                                                                            |

## Heartbeat / stall detection

A network drop without a TCP `close` (radio out of range, NAT translation expiring, sleeping handheld device) leaves the socket in OPEN state forever; the retry path never fires because no close event arrives. The heartbeat is the opt-in cure: setting `heartbeatInterval` arms an inbound-message-driven watchdog and a periodic probe event. Default 0 disables it.

- `heartbeatInterval` (ms): probe cadence.
- `heartbeatTimeout` (ms): watchdog deadline, separate from the probe interval. Useful when network latency is variable. Defaults to `2 * heartbeatInterval`. Counted from the last inbound frame, not from the probe, so it must exceed `heartbeatInterval` plus the probe round-trip time.
- `heartbeatProbe` event: fires every `heartbeatInterval` while a socket is OPEN. The library sends nothing on its own; the listener decides the payload (a PCP `ping` action, a `{ "op": "ping" }` JSON envelope, or whatever the peer expects).

When no inbound frame arrives within `heartbeatTimeout`, the service closes the underlying socket; `_onClose` runs as for any peer-initiated close, and the retry strategy schedules a reconnect against the same URL, whatever close code the peer echoes. The watchdog re-arms automatically against each new socket.

The service intentionally does not ship a default payload. Like `ws` for Node, it sits at the transport layer, not the protocol layer. Libraries that bake in a default heartbeat (Socket.IO, Phoenix Channels, SignalR) own both ends of the wire format and can ship one shape. This service wraps UI5's `WebSocket` / `SapPcpWebSocket` against whatever backend the consumer brings, so any default would be wrong for half of them. For first-time consumers without an opinion, comparable libraries land at: Phoenix 30 s, Socket.IO 25 s / 20 s, SignalR 15 s / 30 s. Match the latency tolerance of your backend.

The watchdog is inbound-driven, so consumers whose server already sends periodic frames (push notifications, server-side keep-alive, telemetry) do not need to attach `heartbeatProbe` at all. The watchdog resets on any inbound message; the probe event is only required for an otherwise idle channel.

```ts
const svc = new WebSocketService({ heartbeatInterval: 30_000 });
const router = new WebSocketActionRouter(svc);
svc.attachHeartbeatProbe(() => router.sendAction("ping"));
svc.setupConnection("/ws/notifications", true);
```

`WebSocketActionRouter` extends `BaseObject` and takes a `WebSocketService` plus an optional `WebSocketActionRouterOptions` bag. PCP frames carry the routing key in a configurable PCP custom header field (`actionHeader`, default `"action"`) with the payload as the body; plain frames carry a `{ action, data }` JSON envelope as the body. If a peer uses a different envelope shape, drop the router and subscribe to `service.attachMessage` directly.

Action names are matched verbatim. Empty string is legal (PCP v1.0 spec permits empty `field-value`). Re-registering the same name silently replaces. `sendAction` catches `JSON.stringify` failures (e.g. circular payloads) and logs them rather than propagating.

Lifecycle: `destroy()` detaches the router's message listener from the service (skipping the detach if the service is already destroyed), clears the registry, and is idempotent. Post-destroy calls to `registerAction` and `sendAction` are no-ops.

## Bridging push events to OData bindings

Register the handler in the controller that owns the binding, and unregister it in `onExit` because the router outlives the view:

```ts
public onInit(): void {
	this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();
	this.wsRouter.registerAction("HU_LOCK", this._onHuLock);
}

public onExit(): void {
	this.wsRouter.unregisterAction("HU_LOCK");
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
