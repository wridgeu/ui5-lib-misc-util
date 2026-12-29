# `ui5/misc/util/messaging/MessageHandler`

Source: [`packages/lib/src/messaging/MessageHandler.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/messaging/MessageHandler.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/messaging/MessageHandler)

```ts
import MessageHandler, {
	type AddMessageOptions,
	type AttachOptions,
	type ConfirmOptions,
	ErrorCategory,
	type HttpError,
	type HttpErrorCategorizer,
	/* ... */
} from "ui5/misc/util/messaging/MessageHandler";
```

#### `MessageHandler` (class, default export, @since 0.1.0)

Component-scoped centralized message handling utility.

Extends: `sap.ui.core.message.MessageProcessor` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Constructor: `new MessageHandler(options?: MessageHandlerOptions | undefined): MessageHandler`

Creates a new MessageHandler with an optional HTTP-error categorizer.

- `options`: - Optional overrides for the message pipeline.

Methods:

- `setMessages(_messages: Record<string, Message[]>): void` — `MessageProcessor` contract: `Messaging._pushMessages` calls this whenever it pushes the per-processor message map back to the processor (currently on add/remove/update flows that touch this scope, and on register if pre-existing messages are pending).
- `destroy(): void` — Detaches every model subscription, settles any still-on-screen showMessageView / confirm / `Box` `onClose` callbacks so awaited Promises resolve instead of hanging (`replaced=true` for showMessageView, unless the user already pressed Close (`closedByUser === true`) before `destroy()` lands during the close animation, in which case `destroy()` invokes `onClose(true)`; for confirm, the already-pressed button index if the user clicked while closing, otherwise `-1`; `null` for `Box` `ShowOptions.onClose`), destroys the backing dialogs, and tears down the MessageProcessor base. UI5's `MessageProcessor` destroy hook calls `Messaging.unregisterMessageProcessor(this)`, which auto-removes every message scoped to this processor from the global `MessageModel`. No explicit `clearMessages()` call needed.
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this handler.
  - Returns: `true` once `destroy()` was called
- `show(options: ShowOptions): void` — Unified message display. Routes to Toast, MessageBox, or MessageModel based on the displayMode option. Persists to the MessageModel when persist=true. In `Box` mode, `MessageType.None` renders with the info icon (`MessageBox.information`). No-op after `destroy`.
  - `options`: - Display options including type, message text, and display mode
- `showError(text: string, options?: ShowErrorOptions | undefined): void` — Shows an error message. Defaults to Box display mode. When `options.error` is provided, logs it via `Log.error` before displaying. `Error` instances are forwarded to `Log.error` directly so the browser console renders the stack trace; strings pass through as-is; any other payload is JSON-serialized (with a `String(err)` fallback if serialization throws, e.g. on circular references). No-op after `destroy`.
  - `text`: - The plain message text (already translated if needed)
  - `options`: - Optional display mode, title, persistence, and error object
- `showWarning(text: string, options?: Partial<Omit<ShowOptions, "text" | "type">> | undefined): void` — Shows a warning message. Defaults to Box display mode. No-op after `destroy`.
  - `text`: - The plain message text (already translated if needed)
  - `options`: - Optional display mode, title, and persistence
- `showSuccess(text: string, options?: Partial<Omit<ShowOptions, "text" | "type">> | undefined): void` — Shows a success message. Defaults to Toast display mode. No-op after `destroy`.
  - `text`: - The plain message text (already translated if needed)
  - `options`: - Optional display mode, title, and persistence
- `showInfo(text: string, options?: Partial<Omit<ShowOptions, "text" | "type">> | undefined): void` — Shows an informational message. Defaults to Toast display mode. No-op after `destroy`.
  - `text`: - The plain message text (already translated if needed)
  - `options`: - Optional display mode, title, and persistence
- `addMessage(options: AddMessageOptions): Message` — Adds a message to the global UI5 `MessageModel` and tags it with this handler as its `MessageProcessor`. The resulting `Message` is scoped to this handler in `Messaging`'s per-processor store and is removed by `clearMessages` or automatically when the handler is destroyed. For surgical removal of a specific `Message` instance, call `Messaging.removeMessages(...)` directly.
  - `options`: - Message type, text, optional description, target, and `persistent` flag. The flag is forwarded onto the `Message` for downstream consumers that filter on it; the handler itself does not run model requests, so the OData state-message auto-clear path does not apply.
  - Returns: The created Message instance
- `clearMessages(): void` — Removes only messages this `MessageHandler` instance produced from the global UI5 `MessageModel`. Filtering is done via the standard UI5 mechanism: every message the handler creates carries `processor: this`, so the model is queried for entries whose `getMessageProcessor()` matches this instance.
- `clearModelMessages(model?: MessageProcessor | undefined): void` — Removes messages owned by the given `MessageProcessor` (typically an OData V2/V4 model) from the global UI5 `MessageModel` and resets dedupe tracking for that processor so an identical follow-up message displays again immediately (e.g. rescanning the same blocked HU in an EWM scan loop).
  - `model`: - Optional specific `MessageProcessor` to clear; defaults to all attached models
- `getMessageModel(): MessageModel` — Returns the global MessageModel from the Messaging service.
  - Returns: The global message model
- `handleHttpError(error: unknown, text: string, options?: HttpErrorOptions | undefined): void` — Handles HTTP errors by categorizing by status code, logging, and displaying the result through the unified `show` pipeline.
  - `error`: - The HTTP error. Cast internally; safe to pass an unknown.
  - `text`: - The plain user-facing message text (already translated if needed).
  - `options`: - Optional display mode, severity, logging, persistence.
- `setCategorize(fn: HttpErrorCategorizer | undefined): void` — Replaces the HTTP error categorizer at runtime. Useful for tests that want to stub a specific categorization without re-constructing the handler. Pass `undefined` to restore the default.
  - `fn`: - The replacement categorizer, or `undefined` to reset.
- `getCategorize(): HttpErrorCategorizer` — Returns the currently active HTTP error categorizer (either the custom callback set via the constructor / `setCategorize`, or the built-in default).
  - Returns: The active HTTP error categorizer
- `confirm(options: ConfirmOptions): Promise<number>` — Shows a confirmation dialog and resolves with the selected action index (or `-1` when dismissed without selecting an action, destroyed while open, or called after `destroy()`). An optional `options.onClose` callback is also invoked with the same index — except for calls made after `destroy`, which resolve to `-1` immediately without invoking `options.onClose`.
  - `options`: - Confirmation options including message, title, actions, and optional callback
  - Returns: Promise resolving to the selected action index, or `-1` on dismiss/destroy
- `attachToModel(model: MessageProcessor, options?: AttachOptions | undefined): void` — Subscribes to the given processor's `messageChange` event and routes incoming messages through this handler's display pipeline. Works uniformly for `sap.ui.model.odata.v2.ODataModel` and `sap.ui.model.odata.v4.ODataModel` because both models inherit from `sap.ui.model.Model` which extends `MessageProcessor`, and both write through `sap/ui/core/Messaging` which fires `messageChange` on every affected processor.
  - `model`: - The message-emitting model (typically a V2 or V4 ODataModel)
  - `options`: - Filter, transform, dedupe, and display-mode options
  - Throws: When `model === this` (attaching a handler to itself would loop)
- `detachFromModel(model: MessageProcessor): void` — Removes a previous `attachToModel` subscription. No-op when the model was not attached.
  - `model`: - The model to detach
- `showMessageView(messages: Message[], options?: MessageViewOptions | undefined): void` — Opens a single `sap.m.Dialog` with an embedded `sap.m.MessageView` that lists the given messages. The dialog's state and title are derived from the hardest severity in the batch (`Error > Warning > Information > Success > None`). The dialog is destroyed on close.
  - `messages`: - The messages to display
  - `options`: - Optional title / close-label / group-name / onClose overrides

#### `AddMessageOptions` (interface, named export, type-only import, @since 0.1.0)

Options for adding a message to the MessageModel without displaying it.

Members: `type: MessageType`, `text: string`, `description?: string | undefined`, `target?: string | undefined`, `persistent?: boolean | undefined`

#### `AttachOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `MessageHandler.attachToModel()` subscriptions.

Members: `filter?: ((message: Message) => boolean) | undefined`, `transform?: ((message: Message) => Message | null) | undefined`, `displayMode?: MessageDisplayMode | undefined`, `dedupe?: boolean | undefined`, `normalizePunctuation?: boolean | undefined`, `dispatcher?: ((messages: Message[]) => void | Promise<void>) | undefined`

#### `ConfirmOptions` (interface, named export, type-only import, @since 0.1.0)

Options for the confirmation dialog.

Members: `text: string`, `title?: string | undefined`, `actions: string[]`, `emphasizedAction?: number | undefined`, `onClose?: ((selectedIndex: number) => void | Promise<void>) | undefined`

#### `ErrorCategory` (const, named export, @since 0.1.0)

HTTP error categories derived from status codes.

```ts
declare const ErrorCategory: { readonly Network: "Network"; readonly Validation: "Validation"; readonly Authentication: "Authentication"; readonly Authorization: "Authorization"; readonly NotFound: "NotFound"; readonly BusinessLogic: "BusinessLogic"; readonly Technical: "Technical"; readonly Unknown: "Unknown"; };
```

#### `HttpError` (interface, named export, type-only import, @since 0.1.0)

Error object with HTTP status information.

Extends: `Error`

Members: `status?: string | number | undefined`, `statusCode?: string | number | undefined`, `statusText?: string | undefined`

#### `HttpErrorCategorizer` (type, named export, type-only import, @since 0.1.0)

Function signature for customizing how HTTP errors are categorized and displayed. Receives the error and the HTTP status (already extracted from `status` or `statusCode` and normalized to a number; `NaN` if the source was a non-numeric string), returns the routing decision.

```ts
type HttpErrorCategorizer = (
	error: HttpError,
	status: number | undefined,
) => HttpErrorCategory;
```

#### `HttpErrorCategory` (interface, named export, type-only import, @since 0.1.0)

Result of categorizing an HTTP error. Drives both the log category and the display routing for `MessageHandler.handleHttpError`.

Members: `category: ErrorCategory`, `type: MessageType`, `displayMode?: MessageDisplayMode | undefined`, `displayTitle?: string | undefined`

#### `HttpErrorOptions` (interface, named export, type-only import, @since 0.1.0)

Options for handleHttpError, extending show method options with logging control.

Extends: [`ShowMethodOptions`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/messaging/MessageHandler.md)

Members: `logToConsole?: boolean | undefined`, `type?: MessageType | undefined`

#### `MessageDisplayMode` (const, named export, @since 0.1.0)

Controls how a message is displayed to the user.

```ts
declare const MessageDisplayMode: { readonly Popover: "Popover"; readonly Box: "Box"; readonly Toast: "Toast"; };
```

#### `MessageHandlerOptions` (interface, named export, type-only import, @since 0.1.0)

Constructor options for `MessageHandler`.

Members: `categorize?: HttpErrorCategorizer | undefined`

#### `MessageType` (enum, named export, @since 0.1.0)

Specifies possible message types.

Re-exported from `sap/ui/core/message/MessageType`.

Values: `Error = "Error"`, `Information = "Information"`, `None = "None"`, `Success = "Success"`, `Warning = "Warning"`

#### `MessageViewOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `MessageHandler.showMessageView()`.

Members: `title?: string | undefined`, `closeLabel?: string | undefined`, `groupName?: string | undefined`, `onClose?: ((closedByUser: boolean, replaced?: boolean | undefined) => void | Promise<void>) | undefined`

#### `ShowErrorOptions` (interface, named export, type-only import, @since 0.1.0)

Options for `showError`, adding an optional error object for logging.

Extends: [`ShowMethodOptions`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/messaging/MessageHandler.md)

Members: `error?: unknown`

#### `ShowMethodOptions` (type, named export, type-only import, @since 0.1.0)

Options for the convenience show* methods (showError, showWarning, etc.).

```ts
type ShowMethodOptions = Partial<Omit<ShowOptions, "type" | "text">>;
```

#### `ShowOnClose` (type, named export, type-only import, @since 0.1.0)

Close callback for `ShowOptions.onClose`.

```ts
type ShowOnClose = (action?: string | null) => void | Promise<void>;
```

#### `ShowOptions` (interface, named export, type-only import, @since 0.1.0)

Options for the unified MessageHandler.show() method.

Members: `type: MessageType`, `text: string`, `title?: string | undefined`, `displayMode?: MessageDisplayMode | undefined`, `persist?: boolean | undefined`, `description?: string | undefined`, `onClose?: ShowOnClose | undefined`
