# `ui5/misc/util/websocket/WebSocketActionRouter`

Source: [`packages/lib/src/websocket/WebSocketActionRouter.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/websocket/WebSocketActionRouter.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/websocket/WebSocketActionRouter)

```ts
import WebSocketActionRouter, {
	type ActionHandler,
	type Parser,
	type ParserOutput,
	type PcpBodyDecoding,
	SchemaValidationError,
	type WebSocketActionRouterErrorContext,
	/* ... */
} from "ui5/misc/util/websocket/WebSocketActionRouter";
```

#### `WebSocketActionRouter` (class, default export, @since 0.1.0)

Opt-in action-routing facade composed on top of a `WebSocketService`.

Extends: `sap.ui.base.Object`

Constructor: `new WebSocketActionRouter(service: WebSocketService, options?: WebSocketActionRouterOptions | undefined): WebSocketActionRouter`

Composes the router with the given transport. Attaches the internal `message` listener immediately. Call `destroy` to detach it when done.

- `service`: - the underlying transport.
- `options`: - optional router configuration.

Methods:

- `registerAction<P extends Parser>(actionName: string, parse: P, handler: ActionHandler<ParserOutput<P>>): () => void` · `registerAction(actionName: string, handler: ActionHandler): () => void` — Registers a handler for the given action name, with `parse` checking every payload before the handler sees it. The handler's parameter type is inferred from `parse`, and in PCP mode the full `pcpFields` map is passed as the second argument. When `parse` rejects a payload (a Standard Schema reports issues, or the function throws) the frame is logged as an error (and reported to `onError` if configured) and the handler is skipped. Both Standard Schemas and parser functions must run synchronously; an asynchronous schema or function returning a thenable is refused with a `TypeError`, logged, reported to `onError`, and skipped the same way.
  - Returns: An idempotent unsubscribe function that removes this registration.
- `unregisterAction(actionName: string, handler: ActionHandler<never>): void` — Removes all registrations matching `handler` for `actionName`. No-op if not registered.
- `unregisterAllActions(actionName?: string | undefined): void` — Removes all handlers registered for `actionName`, or clears the entire action registry when `actionName` is omitted. No-op if nothing matches.
  - `actionName`: - Optional action name to clear; omit to clear all actions
- `sendAction(action: string, data?: unknown, pcpFields?: Record<string, string> | undefined): boolean` — Sends an action-routed frame. Picks the wire format based on the underlying socket type:
  - Returns: `true` if the frame was sent on an open socket, `false` otherwise.
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this router.
  - Returns: `true` once `destroy()` was called
- `destroy(): void` — Detaches the internal `message` listener from the composed service (when it has not already been destroyed), clears the action registry, and tears down the BaseObject. Does not close or destroy the underlying `WebSocketService`. Idempotent.

#### `ActionHandler<T = unknown>` (type, named export, type-only import, @since 0.1.0)

Action handler signature registered on `WebSocketActionRouter`.

```ts
type ActionHandler<T = unknown> = (data: T, pcpFields?: Record<string, string>) => void;
```

#### `Parser` (type, named export, type-only import, @since 0.1.0)

Turns an untyped payload into a typed value. Either a synchronous Standard Schema, or a synchronous function that returns the value or throws. Both must run synchronously (asynchronous schemas or functions returning a thenable are refused with a `TypeError`, logged, reported to `onError`, and skipped). A function can also be an explicit unchecked cast, `(data) => data as Order`, which keeps the assertion visible at the call site.

```ts
type Parser = StandardSchemaV1 | ((data: unknown) => unknown);
```

#### `ParserOutput<P>` (type, named export, type-only import, @since 0.1.0)

The type a `Parser` produces. The Standard Schema branch is checked first because some schemas (ArkType) are also callable.

```ts
type ParserOutput<P> = P extends StandardSchemaV1<unknown, infer O>
		? O
		: P extends (data: unknown) => infer O
			? O
			: never;
```

#### `PcpBodyDecoding` (type, named export, type-only import, @since 0.1.0)

Controls how inbound PCP message bodies are decoded before reaching action handlers or parsers.

Values: `auto`, `structured`, `raw`

#### `SchemaValidationError` (class, named export, @since 0.1.0)

Thrown, and logged by the router, when a Standard Schema reports issues.

Extends: `Error`

Constructor: `new SchemaValidationError(label: string, issues: readonly Issue[]): SchemaValidationError`

Members: `issues: readonly Issue[]`

#### `WebSocketActionRouterErrorContext` (interface, named export, type-only import, @since 0.1.0)

Context passed to `WebSocketActionRouterOptions.onError`.

Members: `action?: string | undefined`, `rawData: string`, `pcpFields?: Record<string, string> | undefined`

#### `WebSocketActionRouterOptions` (interface, named export, type-only import, @since 0.1.0)

Configuration options for `WebSocketActionRouter`.

Members: `actionHeader?: string | undefined`, `pcpBodyDecoding?: PcpBodyDecoding | undefined`, `onUnhandledAction?: ((action: string, data: unknown, pcpFields?: Record<string, string> | undefined) => void) | undefined`, `onError?: ((error: unknown, context: WebSocketActionRouterErrorContext) => void) | undefined`
