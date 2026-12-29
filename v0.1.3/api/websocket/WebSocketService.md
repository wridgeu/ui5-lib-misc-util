# `ui5/misc/util/websocket/WebSocketService`

Source: [`packages/lib/src/websocket/WebSocketService.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/websocket/WebSocketService.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/websocket/WebSocketService)

```ts
import WebSocketService, {
	type WebSocketService$CloseEvent,
	type WebSocketService$CloseEventParameters,
	type WebSocketService$ErrorEvent,
	type WebSocketService$HeartbeatProbeEvent,
	type WebSocketService$MessageEvent,
	type WebSocketService$MessageEventParameters,
	/* ... */
} from "ui5/misc/util/websocket/WebSocketService";
```

#### `WebSocketService` (class, default export, @since 0.1.0)

Transport-only WebSocket service: open, send, close, retry, lifecycle events. No action routing, no JSON parsing, no envelope assumptions.

Extends: `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Constructor: `new WebSocketService(settings?: WebSocketServiceOptions | undefined): WebSocketService`

- `settings`: - Optional overrides for the WebSocket service and its internal retry strategy. Retry-algorithm fields are forwarded to the strategy's constructor; defaults are `initialDelay 1000`, `maxDelay 16000`, `maxAttempts 10`, `maxJitter 3000`, `stabilityThreshold 1000`. Settings are constructor-time only and are not reconfigurable mid-connection.

Methods:

- `setupConnection(url: string, usePCP?: boolean | undefined): void` — Establishes a WebSocket connection to the given URL.
  - `url`: - The WebSocket server URL
  - `usePCP`: - When true, creates a SapPcpWebSocket instead of a plain WebSocket
- `isConnected(): boolean` — Returns whether a socket connection is currently established (OPEN state).
- `isConnecting(): boolean` — Returns whether a socket connection is currently being established (CONNECTING state).
- `isPCP(): boolean` — Returns whether the active socket is a SapPcpWebSocket. Used by `WebSocketActionRouter` to pick the wire format for action-routed sends; consumers can also use it to branch behavior. Returns `false` when no socket is bound (after construction or after `close()`).
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this service.
- `send(payload: string, pcpFields?: Record<string, string> | undefined): boolean` — Sends a raw payload over the WebSocket connection.
  - Returns: `true` if the frame was handed to the open socket, `false` if dropped
- `close(): void` — Cancels any pending reconnect, closes the socket, and releases the reference. Resets the internal retry state so consumers wired to `retryReset` observe the transition from active-retry to idle; calling `close()` while already idle fires no `retryReset`.
- `reconnect(): void` — Re-establishes the connection using the last URL and PCP mode passed to `setupConnection`. Closes any existing socket (if bound), resets the retry budget and any in-flight `beforeReconnect` hook, and opens a fresh socket.
- `destroy(): void` — Marks the service as destroyed so later `setupConnection()` calls short-circuit, removes global network/visibility listeners, closes the connection (firing a synthetic `close({ code: undefined, reason: "manual" })` event), destroys the internal retry strategy, and tears down the EventProvider.
- `attachOpen(handler: (event: WebSocketService$OpenEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `open` event.
- `detachOpen(handler: (event: WebSocketService$OpenEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `open` event.
- `protected fireOpen(params?: object | undefined): this` — Fires the `open` event. Subclass extension point.
- `attachError(handler: (event: WebSocketService$ErrorEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `error` event.
- `detachError(handler: (event: WebSocketService$ErrorEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `error` event.
- `protected fireError(params?: object | undefined): this` — Fires the `error` event. Subclass extension point.
- `attachClose(handler: (event: WebSocketService$CloseEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `close` event.
- `detachClose(handler: (event: WebSocketService$CloseEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `close` event.
- `protected fireClose(params: WebSocketService$CloseEventParameters): this` — Fires the `close` event. Subclass extension point.
- `attachMessage(handler: (event: WebSocketService$MessageEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `message` event. Fires for every inbound frame.
- `detachMessage(handler: (event: WebSocketService$MessageEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `message` event.
- `protected fireMessage(params: WebSocketService$MessageEventParameters): this` — Fires the `message` event. Subclass extension point.
- `attachRetryScheduled(handler: (event: WebSocketService$RetryScheduledEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `retryScheduled` event.
- `detachRetryScheduled(handler: (event: WebSocketService$RetryScheduledEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `retryScheduled` event.
- `protected fireRetryScheduled(params: WebSocketService$RetryScheduledEventParameters): this` — Fires the `retryScheduled` event. Subclass extension point.
- `attachRetryReset(handler: (event: WebSocketService$RetryResetEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `retryReset` event.
- `detachRetryReset(handler: (event: WebSocketService$RetryResetEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `retryReset` event.
- `protected fireRetryReset(params?: object | undefined): this` — Fires the `retryReset` event. Subclass extension point.
- `attachRetryMaxAttemptsReached(handler: (event: WebSocketService$RetryMaxAttemptsReachedEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `retryMaxAttemptsReached` event.
- `detachRetryMaxAttemptsReached(handler: (event: WebSocketService$RetryMaxAttemptsReachedEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `retryMaxAttemptsReached` event.
- `protected fireRetryMaxAttemptsReached(params: WebSocketService$RetryMaxAttemptsReachedEventParameters): this` — Fires the `retryMaxAttemptsReached` event. Subclass extension point.
- `attachHeartbeatProbe(handler: (event: WebSocketService$HeartbeatProbeEvent) => void, listener?: object | undefined): this` — Attaches a handler to the `heartbeatProbe` event.
- `detachHeartbeatProbe(handler: (event: WebSocketService$HeartbeatProbeEvent) => void, listener?: object | undefined): this` — Detaches a handler from the `heartbeatProbe` event.
- `protected fireHeartbeatProbe(params?: object | undefined): this` — Fires the `heartbeatProbe` event. Subclass extension point.

#### `WebSocketService$CloseEvent` (type, named export, type-only import, @since 0.1.0)

The `close` event fired when the connection closes (any reason).

```ts
type WebSocketService$CloseEvent = Event<WebSocketService$CloseEventParameters>;
```

#### `WebSocketService$CloseEventParameters` (interface, named export, type-only import, @since 0.1.0)

Parameters of the `close` event fired by WebSocketService.

Members: `code: number | undefined`, `reason?: "manual" | "socket" | "watchdog" | undefined`

#### `WebSocketService$ErrorEvent` (type, named export, type-only import, @since 0.1.0)

The `error` event fired when the underlying socket reports an error.

```ts
type WebSocketService$ErrorEvent = Event<WebSocketServiceEventMap["error"]>;
```

#### `WebSocketService$HeartbeatProbeEvent` (type, named export, type-only import, @since 0.1.0)

The `heartbeatProbe` event fired every `heartbeatInterval` while OPEN.

```ts
type WebSocketService$HeartbeatProbeEvent = Event<
	WebSocketServiceEventMap["heartbeatProbe"]
>;
```

#### `WebSocketService$MessageEvent` (type, named export, type-only import, @since 0.1.0)

The `message` event fired for every inbound frame (raw, no parsing).

```ts
type WebSocketService$MessageEvent = Event<WebSocketService$MessageEventParameters>;
```

#### `WebSocketService$MessageEventParameters` (interface, named export, type-only import, @since 0.1.0)

Parameters of the `message` event fired by WebSocketService for every inbound frame. The transport layer does not parse the body or inspect any routing identifier; consumers wanting action dispatch should compose a `WebSocketActionRouter` on top.

Members: `data: string`, `pcpFields?: Record<string, string> | undefined`

#### `WebSocketService$OpenEvent` (type, named export, type-only import, @since 0.1.0)

The `open` event fired when a WebSocket connection is established.

```ts
type WebSocketService$OpenEvent = Event<WebSocketServiceEventMap["open"]>;
```

#### `WebSocketService$RetryMaxAttemptsReachedEvent` (type, named export, type-only import, @since 0.1.0)

The `retryMaxAttemptsReached` event fired once the retry strategy gives up.

```ts
type WebSocketService$RetryMaxAttemptsReachedEvent = Event<WebSocketService$RetryMaxAttemptsReachedEventParameters>;
```

#### `WebSocketService$RetryMaxAttemptsReachedEventParameters` (interface, named export, type-only import, @since 0.1.0)

Parameters of the `retryMaxAttemptsReached` event fired when retry attempts are exhausted.

Members: `attempts: number`

#### `WebSocketService$RetryResetEvent` (type, named export, type-only import, @since 0.1.0)

The `retryReset` event fired when the retry counter returns to zero.

```ts
type WebSocketService$RetryResetEvent = Event<WebSocketServiceEventMap["retryReset"]>;
```

#### `WebSocketService$RetryScheduledEvent` (type, named export, type-only import, @since 0.1.0)

The `retryScheduled` event fired when a reconnect attempt is queued.

```ts
type WebSocketService$RetryScheduledEvent = Event<WebSocketService$RetryScheduledEventParameters>;
```

#### `WebSocketService$RetryScheduledEventParameters` (interface, named export, type-only import, @since 0.1.0)

Parameters of the `retryScheduled` event fired when a reconnect attempt is queued.

Members: `attempt: number`, `delay: number`

#### `WebSocketServiceEventMap` (interface, named export, type-only import, @since 0.1.0)

Event map for WebSocketService. Keys are event names, values are the parameter shapes. Single source of truth for the typed eventing surface used by the hand-written `attachX` / `detachX` / `fireX` wrappers below.

Members: `open: object`, `error: object`, `close: WebSocketService$CloseEventParameters`, `message: WebSocketService$MessageEventParameters`, `retryScheduled: WebSocketService$RetryScheduledEventParameters`, `retryMaxAttemptsReached: WebSocketService$RetryMaxAttemptsReachedEventParameters`, `retryReset: object`, `heartbeatProbe: object`

#### `WebSocketServiceOptions` (interface, named export, type-only import, @since 0.1.0)

Configuration for `WebSocketService`. Extends `RetryStrategyOptions` with WebSocket-service-specific orchestration knobs; retry-algorithm fields are forwarded to the internal retry strategy.

Extends: [`RetryStrategyOptions`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/websocket/RetryStrategy.md)

Members: `stabilityThreshold?: number | undefined`, `heartbeatInterval?: number | undefined`, `heartbeatTimeout?: number | undefined`, `reconnectOnOnline?: boolean | undefined`, `reconnectOnVisible?: boolean | undefined`, `beforeReconnect?: (() => void | boolean | Promise<void | boolean>) | undefined`
