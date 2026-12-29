# websocket

`WebSocketService` is Layer 1, the transport (open, send, close, retry, lifecycle events). `WebSocketActionRouter` is Layer 2, opt-in action dispatch on top of a service. The demo runs both against a local [mock server](#mock-server).

**Demo view:** [`view/WebSocketDemo.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/WebSocketDemo.view.xml) · [`controller/WebSocketDemo.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/WebSocketDemo.controller.ts)

The view shows both layers on one page: a raw-transport panel on top, a divider, and an action-router panel below. Click **Connect to Dropping Endpoint** to drive the retry strategy to exhaustion in a few seconds. Click **Reconnect** to call `reconnect()` after exhaustion. A retry-status row shows `idle`, `stopped` (closed with no retry pending), the scheduled attempt, or `exhausted`.

**Lib reference:** [websocket](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/websocket.md). The demo view does not cover heartbeat or stall detection. See [API reference § Heartbeat / stall detection](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/websocket.md#heartbeat--stall-detection).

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

The library does not enforce this layout. You can also instantiate a router per controller (multiple routers on one connection with separate action sets) or dispatch from one router through your own message bus. Choose the layout that fits your app.

## Recipe: action router (typical case)

```ts
// Bound action handlers for the router.
private _onHello = (hello: z.infer<typeof Hello>): void =>
	this._recordAction("recv", "HELLO", hello);
private _onPong = (data: unknown): void => this._recordAction("recv", "PONG", data);
private _onOrderUpdateAck = (data: unknown): void =>
	this._recordAction("recv", "ORDER_UPDATE_ACK", data);

public onInit(): void {
	const model = new TypedJSONModel(initialState());
	this.getView()!.setModel(model, "playground");

	this.wsService = this.getOwnerComponent().getWebSocketService();
	this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();

	// Layer-2: action handlers register on the router. Each callback
	// pushes an entry into the action feed.
	this.wsRouter.registerAction("HELLO", Hello, this._onHello);
	this.wsRouter.registerAction("PONG", this._onPong);
	this.wsRouter.registerAction("ORDER_UPDATE_ACK", this._onOrderUpdateAck);
```

```ts
public onPing(): void {
	this._sendAction("PING", { t: Date.now() });
}

public onOrderUpdate(): void {
	this._sendAction("ORDER_UPDATE", { orderId: "1000001", status: "CONF" });
}
```

`HELLO` registers a Zod schema between the action name and handler, which validates frames and types the handler. `PONG` and `ORDER_UPDATE_ACK` echo arbitrary user input, so they omit a schema and receive `unknown`. See [Recipe: validating responses with Zod](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md#recipe-validating-responses-with-zod) for loading Zod in UI5.

See: [`WebSocketDemo.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/WebSocketDemo.controller.ts).

`registerAction` supports multiple handlers per action and returns an unsubscribe function. Call `unregisterAction(name, handler)` to remove one handler, or `unregisterAllActions(name?)` to clear one action or the whole registry. In PCP mode, handlers receive `(data, pcpFields)` and `sendAction(action, data?, pcpFields?)` forwards extra PCP headers. Call `sendAction` the same way for PCP and plain sockets, and the router translates per mode.

## Recipe: bridging push events to OData bindings

In EWM, state changes that should refresh the screen (such as a locked HU, changed bin status, or assigned putaway task) arrive as PCP push frames. The demo view does not wire this yet. See [API reference § Bridging push events to OData bindings](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/websocket.md#bridging-push-events-to-odata-bindings).

## Recipe: raw transport (no router)

```ts
private _handleMessage(event: WebSocketService$MessageEvent): void {
	const data = event.getParameter("data");
	const pcpFields = event.getParameter("pcpFields");
	this._recordRaw("recv", data, pcpFields);
}
```

```ts
public onSendRaw(): void {
	const model = this.playground();
	const payload = model.getProperty("/rawPayload") ?? "";
	const pcpFieldsRaw = model.getProperty("/rawPcpFields") ?? "";
	const usePcp = this.wsService.isPCP();
	const force = model.getProperty("/forcePcpFields");
	const pcpFields = usePcp || force ? this._parsePcpFields(pcpFieldsRaw) : undefined;
	try {
		this.wsService.send(payload, pcpFields);
		this._recordRaw("send", payload, pcpFields);
		if (force && !usePcp && pcpFields) {
			this.logEvent(
				"raw send with PCP fields on a plain socket: the library warned and dropped them",
			);
		}
	} catch (err) {
		this.logEvent(`raw send failed: ${(err as Error).message}`);
	}
}
```

See: [`WebSocketDemo.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/WebSocketDemo.controller.ts). `pcpFields` are dropped on plain WebSockets with a warning.

Both observers can coexist on the same connection: a router-handled `PONG` frame also fires `attachMessage` listeners with the raw body. The router does not interpose on the transport.

## Recipe: failing-endpoint simulator

The `wsmock` middleware exposes `/ws/notifications-broken`, whose handler calls `terminate()` immediately on connect. Because the handshake succeeds first, every attempt fires `open` before closing with code 1006. With the demo's short retry settings (`{ initialDelay: 300, maxDelay: 1500, maxAttempts: 3, maxJitter: 200 }`), connecting exhausts retries in 3–5 seconds and fires `retryMaxAttemptsReached`. In the exhausted state, **Reconnect** calls `WebSocketService#reconnect()`, which resets the retry budget and reopens the last URL and `usePCP` mode. **Connect** calls `setupConnection()` directly, which also resets retries. You only need `close()` first while a socket is still open or opening.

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

- **DISCONNECT:** Sent from the client. The server closes with code 1001, and `WebSocketService` schedules a reconnect.
- **TERMINATE:** Hard-kills the socket. The client receives code 1006, and `WebSocketService` schedules a reconnect.

A manual `Disconnect` button on the client calls `close()`, which fires `close` with no code and bypasses retry.

## Mock server

The mock server uses [`ui5-middleware-ws-mock`](https://github.com/wridgeu/ui5-middleware-ws-mock), a standalone UI5 middleware that mounts WebSocket routes alongside `sap-fe-mockserver`. It loads one handler module per `mountPath` and negotiates optional SAP PCP v1.0 (`v10.pcp.sap.com`) framing. It delivers decoded `{ fields, body }` frames in PCP mode (or raw strings in plain mode) to `onMessage`, and provides a mode-narrowed `ctx.send()` that accepts `EncodeOptions` in PCP mode. Handler modules under `wsmock/wsdata/` implement the demo's action dispatch map on top of `onMessage`.

## Notes

- **PCP frames route via the `action` header field (`actionHeader`), while plain frames use a flat `{ action, data }` JSON envelope.** This follows PCP v1.0, where routing metadata belongs in headers and the payload belongs in the body. `sendAction` selects the right format per mode. The demo handler (`wsmock/wsdata/notifications.ts`) mirrors this by reading `message.fields[actionHeader]` in PCP mode (replying with `ctx.send({ fields, body })`) and parsing `{ action, data }` in plain mode. Handlers do not see this difference. The plain-mode envelope is fixed: if a peer uses another format, skip the router and use `service.attachMessage` directly.
- **Action names match verbatim.** Case, whitespace, and Unicode all matter. `WebSocketService` `attachMessage` listeners still fire on every inbound frame regardless of router matching. If a peer sends `"ORDER_UPDATE"` and you registered `"order_update"`, the router skips the handler and calls `onUnhandledAction` if configured. Normalize names on both sides if needed.
- **Multiple handlers per action run in registration order.** Save the returned unsubscribe function (or call `unregisterAction(name, handler)`) to remove only your view's subscription in `onExit`. For bulk cleanup, call `unregisterAllActions(name)` or `unregisterAllActions()`.
- **PCP body decoding defaults to `"auto"`.** Any valid JSON body (including bare numbers) is parsed as JSON. If your ABAP APC/PCP peer sends bare numeric strings such as 18-digit EWM SSCCs, set `pcpBodyDecoding: "structured"` (parses only `{...}` and `[...]`) or `"raw"` to avoid precision loss.
- **Destruction order.** Calling `router.destroy()` before `service.destroy()` (as in `Component.exit()` above) is clean practice. `router.destroy()` checks `service.isDestroyed()` and remains safe in either order.
