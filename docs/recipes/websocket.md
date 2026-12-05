> [Docs](../README.md) › [Recipes](README.md) › `websocket`

# websocket

`WebSocketService` is Layer 1, the transport (open, send, close, retry, lifecycle events). `WebSocketActionRouter` is Layer 2, opt-in action dispatch on top of a service. The demo runs both against a local [mock server](#mock-server).

**Demo view:** [`view/WebSocketDemo.view.xml`](../../packages/demo-app/webapp/view/WebSocketDemo.view.xml) · [`controller/WebSocketDemo.controller.ts`](../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts)

The view exposes both layers in a single page: raw-transport panel on top (foundational API), divider, action-router panel below (opt-in convenience). A Connect to Dropping Endpoint button drives the retry strategy to exhaustion in a few seconds; a Reconnect button calls `reconnect()` after exhaustion. A retry-status row shows `idle`, `stopped` (closed, no retry pending), the scheduled attempt, or `exhausted`.

**Lib reference:** [websocket](../modules/websocket.md). The demo view does not exercise heartbeat / stall detection; see [API reference § Heartbeat / stall detection](../modules/websocket.md#heartbeat--stall-detection).

## Recipe: register both layers at component scope (recommended pattern for typical apps)

```ts
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

export default class Component extends UIComponent {
	private webSocketService!: WebSocketService;
	private webSocketActionRouter!: WebSocketActionRouter;

	public init(): void {
		super.init();
		// The demo Component passes short retry settings; real apps pass none.
		this.webSocketService = new WebSocketService();
		this.webSocketActionRouter = new WebSocketActionRouter(this.webSocketService);
	}

	public getWebSocketService(): WebSocketService {
		return this.webSocketService;
	}
	public getWebSocketActionRouter(): WebSocketActionRouter {
		return this.webSocketActionRouter;
	}

	public exit(): void {
		// The router detaches from the service, so it goes first.
		this.webSocketActionRouter.destroy();
		this.webSocketService.destroy();
	}
}
```

The library does not dictate this pattern. Alternative shapes that work just as well: instantiate the router per-controller (multiple routers on one connection, each with its own action set), or have a single router dispatch to controls via your own message bus. Pick what fits the app's structure.

## Recipe: action router (typical case)

<<< ../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts#doc:ws-router-register

<<< ../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts#doc:ws-router-send

`HELLO` registers with a Zod schema between the name and the handler, so its frames are validated and the handler is typed from the schema. `PONG` and `ORDER_UPDATE_ACK` echo whatever the user sent, so they register without one and receive `unknown`. Loading Zod in the app is covered under [Recipe: validating responses with Zod](./odata.md#recipe-validating-responses-with-zod).

See: [`WebSocketDemo.controller.ts`](../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts).

`registerAction` supports multiple handlers per action name and returns an unsubscribe function (`unregisterAction(name, handler)` removes a specific handler; `unregisterAllActions(name?)` removes all handlers for `name` or clears the registry). In PCP mode, handlers receive `(data, pcpFields)` and `sendAction(action, data?, pcpFields?)` forwards extra PCP headers. `sendAction` writes the same call site whether the underlying socket is PCP or plain; the router translates per mode.

## Recipe: bridging push events to OData bindings

In EWM, the state changes that should refresh the screen (an HU locked, a bin status changed, a putaway task assigned) arrive as PCP push frames. The demo view does not wire this yet; the recipe is in [API reference § Bridging push events to OData bindings](../modules/websocket.md#bridging-push-events-to-odata-bindings).

## Recipe: raw transport (no router)

<<< ../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts#doc:ws-raw-message

<<< ../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts#doc:ws-raw-send

See: [`WebSocketDemo.controller.ts`](../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts). `pcpFields` are dropped on plain WebSockets with a warning.

Both observers can coexist on the same connection: a router-handled `PONG` frame also fires `attachMessage` listeners with the raw body. The router does not interpose on the transport.

## Recipe: failing-endpoint simulator

The wsmock middleware exposes `/ws/notifications-broken`, a route whose handler `terminate()`s immediately on connect. The handshake succeeds first (the mock middleware cannot refuse it), so every attempt fires `open` before the 1006 close. With the demo's reduced retry settings (`{ initialDelay: 300, maxDelay: 1500, maxAttempts: 3, maxJitter: 200 }` passed to `new WebSocketService(...)`), connecting to that endpoint exhausts the retry strategy in ~3-5 seconds and surfaces `retryMaxAttemptsReached`. The Reconnect button in the demo view is enabled in the exhausted state and calls `WebSocketService#reconnect()`, which resets the retry budget and reopens the last URL and `usePCP` mode. Connect calls `setupConnection()` directly: an external call resets the retry strategy too, so `close()` is needed first only while a socket is still bound (open or opening).

```ts
// Demo Component instantiates the service with reduced settings so the
// simulator finishes in a few seconds. Real apps pass no arguments and
// get the production defaults (1s/16s/10/3s).
this.webSocketService = new WebSocketService({
	initialDelay: 300,
	maxDelay: 1500,
	maxAttempts: 3,
	maxJitter: 200,
});
```

## Server-initiated disconnect scenarios

The demo's `notifications` handler exposes two server-initiated disconnect actions so `WebSocketService`'s retry behavior can be observed end-to-end:

- **DISCONNECT** sends from the client; the server closes with code 1001. `WebSocketService` schedules a reconnect.
- **TERMINATE** hard-kills the socket; the client observes 1006. `WebSocketService` schedules a reconnect.

A manual `Disconnect` button on the client calls `close()`, which fires `close` with no code and bypasses retry.

## Mock server

The mock server is [`ui5-middleware-ws-mock`](https://github.com/wridgeu/ui5-middleware-ws-mock), a standalone UI5 custom middleware that mounts WebSocket routes alongside `sap-fe-mockserver`. The middleware is transport-only beyond the wire layer: it loads one handler module per `mountPath`, negotiates optional SAP PCP v1.0 (`v10.pcp.sap.com`) framing, delivers decoded `{ fields, body }` frames in PCP mode (or raw strings in plain mode) to `onMessage`, and offers a mode-narrowed `ctx.send()` (accepting `EncodeOptions` directly in PCP mode). Handler modules under `wsmock/wsdata/` implement the demo's named-action dispatch map on top of `onMessage`.

## Notes

- **PCP frames route via the `action` custom header field (configurable per router via `actionHeader`), plain frames via a flat `{ action, data }` JSON envelope.** This matches the PCP v1.0 spec's intent that applications carry routing metadata in header fields while the body holds the payload. The router's `sendAction` picks the right shape per mode; the demo handler (`wsmock/wsdata/notifications.ts`) mirrors that contract by reading `message.fields[actionHeader]` in PCP mode (and replying via `ctx.send({ fields, body })`) and JSON-parsing the body as `{ action, data }` in plain mode. Handlers do not see the distinction. The plain-mode envelope shape is fixed; if a peer uses a different envelope, drop the router and subscribe to `service.attachMessage` directly.
- **Action names are matched verbatim.** Case, whitespace, and Unicode are all significant. `attachMessage` listeners on `WebSocketService` always fire on every inbound frame regardless of router matching; if a peer emits `"ORDER_UPDATE"` and you registered `"order_update"`, the router does not dispatch the handler and instead invokes `onUnhandledAction` if configured. Normalization, if you need it, is your responsibility on both register and decode sides.
- **Multiple handlers per action.** Registering `PING` twice invokes both handlers in registration order; save the returned unsubscribe function (or pass `(name, handler)` to `unregisterAction`) to clean up only your view's subscription in `onExit`. For explicit bulk removal, call `unregisterAllActions(name)` (or `unregisterAllActions()` to clear the entire registry).
- **PCP body decoding.** By default (`pcpBodyDecoding: "auto"`), any valid JSON PCP body (including bare numbers) is JSON-parsed. If your ABAP APC/PCP peer sends bare numeric strings such as 18-digit EWM SSCCs in the body, configure `pcpBodyDecoding: "structured"` (only `{...}` / `[...]` parsed) or `"raw"` to prevent precision loss.
- **Destruction order.** Destroying `router.destroy()` before `service.destroy()` (as in `Component.exit()` above) is clean practice, though `router.destroy()` checks `service.isDestroyed()` and is safe either way.
