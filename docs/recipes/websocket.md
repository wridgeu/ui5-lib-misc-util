> [Docs](../README.md) › [Recipes](README.md) › `websocket`

# websocket

`WebSocketService` is the transport-only Layer 1 (open, send, close, retry, lifecycle events). `WebSocketActionRouter` is the opt-in Layer 2 facade that composes a service and adds action dispatch on top. The demo exercises both against a local mock server provided by [`ui5-middleware-ws-mock`](https://github.com/wridgeu/ui5-middleware-ws-mock), a standalone UI5 custom middleware that mounts WebSocket routes alongside `sap-fe-mockserver`. The middleware provides handler-discovery for WebSocket mocks: per-route handler modules with lifecycle hooks and an action dispatch map. PCP subprotocol negotiation is transparent to handlers. Handler modules under `wsmock/wsdata/` are loaded by the published middleware.

> Demo view: [`webapp/view/WebSocketDemo.view.xml`](../../packages/demo-app/webapp/view/WebSocketDemo.view.xml). The view exposes both layers in a single page: raw-transport panel on top (foundational API), divider, action-router panel below (opt-in convenience). A failing-endpoint button drives the retry strategy to exhaustion in a few seconds; a Reconnect button re-attempts the current URL after exhaustion. A retry-status row shows `idle`, `stopped` (closed, no retry pending), the scheduled attempt, or `exhausted`.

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

```ts
/** The mock server's greeting frame (see wsmock/wsdata/notifications.ts). */
const Hello = z.object({ greeting: z.string(), mode: z.string(), at: z.string() });

private _onHello = (hello: z.infer<typeof Hello>): void =>
	this._recordAction("recv", "HELLO", hello);
private _onPong = (data: unknown): void => this._recordAction("recv", "PONG", data);
private _onOrderUpdateAck = (data: unknown): void =>
	this._recordAction("recv", "ORDER_UPDATE_ACK", data);

public onInit(): void {
	this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();
	this.wsRouter.registerAction("HELLO", Hello, this._onHello);
	this.wsRouter.registerAction("PONG", this._onPong);
	this.wsRouter.registerAction("ORDER_UPDATE_ACK", this._onOrderUpdateAck);
}

public onPing(): void {
	this._sendAction("PING", { t: Date.now() });
}

public onOrderUpdate(): void {
	this._sendAction("ORDER_UPDATE", { orderId: "1000001", status: "CONF" });
}

private _sendAction(action: string, data?: unknown): void {
	this.wsRouter.sendAction(action, data);
	this._recordAction("send", action, data);
}
```

`HELLO` registers with a Zod schema between the name and the handler, so its frames are validated and the handler is typed from the schema. `PONG` and `ORDER_UPDATE_ACK` echo whatever the user sent, so they register without one and receive `unknown`. Loading Zod in the app is covered under [Recipe: validating responses with Zod](./odata.md#recipe-validating-responses-with-zod).

See: [`WebSocketDemo.controller.ts` lines 14-15, 89-106, 290-296, 345-348](../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts#L89-L106).

`registerAction` stores one callback per action name in a Map (re-registering overwrites). `sendAction(action, data?)` writes the same call site whether the underlying socket is PCP or plain; the router translates per mode.

## Recipe: bridging push events to OData bindings

In EWM, the state changes that should refresh the screen (an HU locked, a bin status changed, a putaway task assigned) arrive as PCP push frames. The demo view does not wire this yet; the recipe is in [API reference § Bridging push events to OData bindings](../modules/websocket.md#bridging-push-events-to-odata-bindings).

## Recipe: raw transport (no router)

```ts
private _onMessage = this._handleMessage.bind(this);

// onInit: every inbound frame, raw. Router dispatch and this listener fire
// independently on the same frame.
this.wsService.attachMessage(this._onMessage);

private _handleMessage(event: WebSocketService$MessageEvent): void {
	const data = event.getParameter("data");
	const pcpFields = event.getParameter("pcpFields");
	this._recordRaw("recv", data, pcpFields);
}

public onSendRaw(): void {
	// ...read payload and pcpFields from the playground model
	try {
		this.wsService.send(payload, pcpFields);
		this._recordRaw("send", payload, pcpFields);
	} catch (err) {
		this.logEvent(`raw send failed: ${(err as Error).message}`);
	}
}
```

See: [`WebSocketDemo.controller.ts` lines 80, 108-111, 136-140, 325-342](../../packages/demo-app/webapp/controller/WebSocketDemo.controller.ts#L325-L342). `pcpFields` are dropped on plain WebSockets with a warning.

Both observers can coexist on the same connection: a router-handled `PONG` frame also fires `attachMessage` listeners with the raw body. The router does not interpose on the transport.

## Recipe: failing-endpoint simulator

The wsmock middleware exposes `/ws/notifications-broken`, a route whose handler `terminate()`s immediately on connect. With the demo's reduced retry settings (`{ initialDelay: 300, maxDelay: 1500, maxAttempts: 3, maxJitter: 200 }` passed to `new WebSocketService(...)`), connecting to that endpoint exhausts the retry strategy in ~3-5 seconds and surfaces `retryMaxAttemptsReached`. The Reconnect button in the demo view is enabled in the exhausted state and calls `_connect()` (`close()` followed by `setupConnection()`), which re-arms the retry strategy and starts a fresh retry cycle against the current URL. (External `setupConnection()` calls also reset the retry strategy.)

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

The demo's `notifications` handler exposes two server-initiated disconnect actions so the `WebSocketService.RetryStrategy` can be observed end-to-end:

- **DISCONNECT** sends from the client; the server closes with code 1001. RetryStrategy schedules a reconnect.
- **TERMINATE** hard-kills the socket; the client observes 1006. RetryStrategy schedules a reconnect.

A manual `Disconnect` button on the client closes with code 1000 and bypasses retry.

## Notes

- **PCP frames route via the `action` custom header field (configurable per router via `actionHeader`), plain frames via a flat `{ action, data }` JSON envelope.** This matches the PCP v1.0 spec's intent that applications carry routing metadata in header fields while the body holds the payload. The router's `sendAction` picks the right shape per mode; the middleware's decoder reads `pcpFields[actionHeader]` in PCP mode and JSON-parses the body as `{ action, data }` in plain mode. Handlers do not see the distinction. The plain-mode envelope shape is fixed; if a peer uses a different envelope, drop the router and subscribe to `service.attachMessage` directly.
- **Action names are matched verbatim.** Case, whitespace, and Unicode are all significant. If a peer emits `"ORDER_UPDATE"` and you registered `"order_update"`, the frame falls through to `attachMessage` listeners and is not dispatched. Normalization, if you need it, is your responsibility on both register and decode sides.
- **`registerAction` overwrites by name.** Registering `PING` twice replaces the first handler. `unregisterAction(name)` is the explicit removal path.
- **Destruction order matters.** `router.destroy()` before `service.destroy()`. The router's `destroy` detaches its `message` listener; if the service is destroyed first, the EventProvider tear-down runs while the listener is attached.
