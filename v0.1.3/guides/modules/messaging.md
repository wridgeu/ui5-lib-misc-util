# messaging

Centralized, component-scoped message handling with display mode control, HTTP error categorization, and integration with UI5's global `MessageModel`. `MessageHandler` is a `sap.ui.core.message.MessageProcessor`. It registers with `sap/ui/core/Messaging` on construction and tags every message it produces with `processor: this`, matching UI5's own producers (`ControlMessageProcessor`, V2 / V4 `ODataModel`). Destroying the handler unregisters that scope automatically and drops every message scoped to it.

API: [`MessageHandler`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/messaging/MessageHandler.md) · Recipes: [messaging](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/messaging.md) · [odata](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md) · Architecture: [Messaging Pipeline](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/messaging-pipeline.md)

```ts
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";

export default class Component extends UIComponent {
	private messageHandler!: MessageHandler;

	public init(): void {
		super.init();
		this.messageHandler = new MessageHandler();
		this.setModel(this.messageHandler.getMessageModel(), "message");
	}

	public getMessageHandler(): MessageHandler {
		return this.messageHandler;
	}
	public exit(): void {
		this.messageHandler.destroy();
	}
}
```

`MessageHandler` takes plain strings. Every `text`, `title`, `description`, `closeLabel`, and `actions` entry is passed verbatim to the underlying UI5 surface (`MessageToast.show`, `MessageBox.*`, `new Message({ message })`). The handler never resolves i18n keys for the caller. When translation is needed, resolve it explicitly against your own `ResourceBundle`:

```ts
const bundle = await this.getOwnerComponent().getModel("i18n").getResourceBundle();
handler.showSuccess(bundle.getText("success.saved") ?? "");
```

For frequent parameterized lookups, a `BaseController` helper keeps call sites short:

```ts
// BaseController.ts
public async showI18n(
	type: "success" | "error" | "warning" | "info",
	key: string,
	args?: string[],
	options?: ShowMethodOptions,
): Promise<void> {
	const bundle = await this.getResourceBundle();
	const text = bundle.getText(key, args) ?? key;
	const handler = this.getOwnerComponent().getMessageHandler();
	switch (type) {
		case "success": handler.showSuccess(text, options); break;
		case "error":   handler.showError(text, options);   break;
		case "warning": handler.showWarning(text, options); break;
		case "info":    handler.showInfo(text, options);    break;
	}
}

// usage
await this.showI18n("success", "msg.orderLoaded", [orderId]);
```

Same shape works for `addMessage`, `confirm`, and `showMessageView`.

The library does not ship a built-in version because the resource bundle's access path is app-specific. Each app decides the manifest model name, sync or async loading, and where on the controller chain the helper sits. A built-in helper would have to pick one pattern for everyone.

Display modes: `Toast` (transient), `Box` (modal), `Popover` (non-intrusive via MessageModel).

```ts
// Convenience methods with default display modes (all accept optional onClose)
handler.showError("Loading failed", {
	error,
	onClose: () => this.focusHandler.set("scanInput"),
}); // default: Box
handler.showSuccess("Saved"); // default: Toast
handler.showWarning("Unsaved changes"); // default: Box
handler.showInfo("Hint text"); // default: Toast

// HTTP error handling with auto-categorization
handler.handleHttpError(error, "Request failed", {
	onClose: () => this.focusHandler.set("scanInput"),
});

// Confirmation dialogs
handler.confirm({
	text: "Delete this entry?",
	title: "Confirmation",
	actions: ["Delete", "Cancel"],
	onClose: (selectedIndex) => {
		if (selectedIndex === 0) performDelete();
	},
});
```

`confirm()` returns a `Promise<number>` resolving with the index of the chosen action, or `-1` when dismissed or destroyed. `onClose` is optional and receives the same index. Calls made after `destroy()` resolve to `-1` immediately without invoking `onClose`. `MessageBox` stacks boxes, and each call is tracked independently. Every box delivers its own click when the user answers it, so one shared `onClose` passed to several `confirm()` calls receives one result per call. `destroy()` closes every box still on screen and settles each one with the already-pressed action (if destroyed while it was closing) or `-1`. The consumer callback never runs a second time.

## Display surfaces: bound popover vs. imperative dialog

The handler supports two independent ways to surface messages. Pick one per application, or combine them for different scopes.

1. **Bound `MessagePopover` (canonical Fiori pattern).** Bind a `sap.m.MessagePopover` in your app shell to `handler.getMessageModel()`. Messages accumulate in the model, and the popover updates live through binding. You do not need imperative `messageChange` handling, and a new message arriving while the popover is open appears in the list. This works best when the app has a persistent footer indicator with a message count. The library does not auto-wire this. Consumers compose the button and popover themselves. See the [Fiori Message Popover design guideline](https://www.sap.com/design-system/fiori-design-web/ui-elements/message-popover/) for recommended composition and interaction patterns.

2. **Imperative `showMessageView` dialog.** Each call opens a one-shot `sap.m.Dialog` containing a `sap.m.MessageView` for the given batch, titled and colored by the hardest severity. The dialog is destroyed on close. Calling `showMessageView` while a dialog is open replaces it. It does not queue or accumulate messages across calls. Use this for freestyle apps that need a forced-to-front modal instead of a popover.

`attachToModel`'s routing is batch-scoped. A batch of 2+ messages opens `showMessageView`, unless `displayMode` is `MessageDisplayMode.Popover` (which skips the modal dialog so messages stay in `MessageModel` for a bound `MessagePopover`). A single surviving message goes through the convenience flow (`MessageBox`, `MessageToast`, or `Popover`). A single message arriving during an open `showMessageView` dialog therefore pops a separate `MessageBox` on top of the dialog. For live accumulation, wire pattern 1 instead, or provide a `dispatcher` that manages its own surface (see scenario 4 below).

## Attaching to a MessageProcessor

`attachToModel(processor, options?)` subscribes to a `MessageProcessor`'s `messageChange` event and routes incoming messages through the handler's display pipeline. Every UI5 model extends `sap.ui.model.Model`, which extends `sap.ui.core.message.MessageProcessor`. Both V2 and V4 `ODataModel` write through `sap/ui/core/Messaging`, which fires `messageChange` on every affected processor. A single listener therefore works uniformly across V2 and V4.

```ts
handler.attachToModel(this.getModel() as ODataModel, {
	// Suppress display of specific messages without removing them
	// from the global MessageModel (a MessagePopover sees them).
	filter: (msg) => msg.getCode() !== "INFORMATIONAL_TRACE",

	// Reshape or drop. Returning null also removes the message
	// from the global MessageModel. Under Popover a single rewritten
	// message is not written back; the popover shows the original.
	transform: (msg) => (msg.getType() === "Success" ? null : msg),

	// Default display mode for a single surviving message.
	displayMode: MessageDisplayMode.Box,

	// Drop duplicates by {type, text, target} while an identical message
	// is still in the global MessageModel. Enabled by default.
	dedupe: true,
	normalizePunctuation: true, // treats "Foo" and "Foo." as equal
});
```

Batches of 2+ surviving messages dispatch through `showMessageView`, opening a single `sap.m.Dialog` (full screen on a phone) with an `sap.m.MessageView`. When `displayMode` is `MessageDisplayMode.Popover`, `attachToModel` skips the modal dialog so messages stay in `MessageModel` for a bound `MessagePopover`. The dialog's state and title follow the hardest severity in the batch (`Error > Warning > Information > Success > None`). Consumers can also invoke `showMessageView` directly:

```ts
handler.showMessageView(someMessages, {
	title: "Errors",
	groupName: "Batch", // groups the items under this header; omit for an ungrouped list
	onClose: (closedByUser) => {
		if (closedByUser) refresh();
	},
});
```

`onClose(closedByUser, replaced)` runs once per dialog. Pressing the dialog's Close button reports `(true)`. Any other dismissal (such as Escape) reports `(false)`. When a later `showMessageView` replaces the dialog, or `destroy()` runs while it is open or still closing, it reports `(false, true)`. If the user already pressed Close (`closedByUser === true`) before `destroy()` lands during the close animation, `onClose(true)` is reported instead.

Calling `attachToModel` twice with the same processor replaces the prior subscription (detach and re-attach with the new options). Different processors keep independent subscriptions. `detachFromModel(processor)` removes one subscription (no-op when not attached). All subscriptions are detached in `destroy()`.

In scan loops with `dedupe: true`, call `handler.clearModelMessages(model)` (or `handler.clearModelMessages()` for all attached models) at the start of each scan. This drops prior OData model messages and resets dedupe tracking so rescanning the same blocked HU surfaces the error again.

## V2 vs V4 message pipelines

`attachToModel` routes whatever the model's built-in message parser produces. Neither V2 (`ODataModel#setMessageParser` is internal) nor V4 exposes a public parser-replacement hook:

- **OData V2:** List non-standard response headers in `bindableResponseHeaders` so UI5 stores them at `__metadata/headers`, then lift them into `Messaging` at Layer C.
- **OData V4:** `sap-messages` headers and `@Common.Messages` are parsed natively. For non-standard headers or envelopes, lift them via a side-channel `fetch()` or thin wrapper at Layer C.

For the full V2 vs V4 comparison and three-layer pipeline diagram, see [Architecture: Messaging V2/V4 Pipeline](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/messaging-pipeline.md).

## HTTP error categorization

`handleHttpError(error, text, options?)` extracts the HTTP status from `error.status` or `error.statusCode`, runs it through a categorizer, logs with the resolved category, and shows the result via `show()`. The default status-to-category mapping uses `ErrorCategory`: `Network` (status 0 or undefined), `Authentication` (401), `Authorization` (403), `NotFound` (404), `Validation` (422), `BusinessLogic` (other 4xx), `Technical` (5xx), and `Unknown` (anything else).

The status is normalized to a number before reaching the categorizer. V2 ODataModel batched-response errors carry `statusCode` as a string (`"404"`), and `Number()` coercion lets the same `===` checks match both shapes. A non-numeric source (such as `status: "abc"`) coerces to `NaN`. The default categorizer falls through to `Unknown` because every comparison against `NaN` is false. A custom categorizer that combines `===` and `>=` checks should handle `NaN` (typically by returning `ErrorCategory.Unknown` in the final `else`).

The default routes every category as `MessageType.Error` + `MessageDisplayMode.Box`. To change that app-wide, pass a `categorize` callback to the constructor. The callback receives the error and the extracted status, and returns the routing decision:

```ts
import MessageType from "sap/ui/core/message/MessageType";
import MessageHandler, {
	ErrorCategory,
	MessageDisplayMode,
} from "ui5/misc/util/messaging/MessageHandler";

this.messageHandler = new MessageHandler({
	categorize: (_error, status) => {
		if (status === 422) {
			return {
				category: ErrorCategory.Validation,
				type: MessageType.Warning,
				displayMode: MessageDisplayMode.Popover,
			};
		}
		// Fall through to default-ish routing for everything else.
		return {
			category: ErrorCategory.Technical,
			type: MessageType.Error,
			displayMode: MessageDisplayMode.Box,
		};
	},
});
```

Use `messageHandler.setCategorize(fn)` to swap the callback at runtime, and `messageHandler.getCategorize()` to read the active callback (custom or default). Per-call options on `handleHttpError(error, text, options)` (`type`, `displayMode`, `title`) win over the categorizer's result. One call can override the app-wide routing without replacing the categorizer.

## Integration scenarios

### Scenario 1: backend messages only (V2 or V4 ODataModel)

Backend-parsed messages have the `ODataModel` as their processor. Attach to the model and everything returned by the service (validation errors in the payload, `sap-message` headers, `__metadata.messages`) flows through the pipeline:

```ts
handler.attachToModel(this.getModel() as ODataModel);
```

### Scenario 2: client-side control validation (Input / type constraints)

UI5 registers control validation failures on a separate processor: the `sap.ui.core.message.ControlMessageProcessor` singleton. When a `sap.m.Input` fails its attached `sap.ui.model.type.*` validation, UI5 emits a `Message` with that singleton as the processor, _not_ the bound model. To route client-side validation errors through the same pipeline, attach the singleton:

```ts
import ControlMessageProcessor from "sap/ui/core/message/ControlMessageProcessor";

// ControlMessageProcessor's constructor is a singleton, so `new` always
// returns the same shared instance UI5 uses internally.
handler.attachToModel(new ControlMessageProcessor(), {
	displayMode: MessageDisplayMode.Toast,
});
```

### Scenario 3: both at once, routed differently

Backend messages and validation messages have different ergonomics. Backend errors often deserve a modal, while validation errors are usually inline-plus-toast. Two attachments with different options keep the flows independent:

```ts
handler.attachToModel(odataModel, { displayMode: MessageDisplayMode.Box });
handler.attachToModel(new ControlMessageProcessor(), { displayMode: MessageDisplayMode.Toast });
```

### Scenario 4: custom dispatch (own dialog, MessagePopover, queue)

Set `dispatcher` on the options to take full control of rendering. When a dispatcher is provided, both the single-message `MessageBox` / `MessageToast` path and the batch `showMessageView` path are bypassed. The handler calls the dispatcher with one or more messages that passed `filter`, `transform`, and `dedupe`:

```ts
handler.attachToModel(odataModel, {
	dispatcher: (messages) => {
		// Route through whatever display mechanism fits your app. Common
		// patterns: open a DialogManager-owned dialog bound to the batch,
		// push into a MessagePopover model, enqueue for later display.
		this.displayMessagesInAppOwnedDialog(messages);
	},
});
```

`dispatcher` pairs well with an app-wide dialog look-and-feel owned outside this library (for instance via `dialog/DialogManager`). The two modules stay decoupled: the library exposes the hook, the consumer wires it.

### Async callbacks

The fire-and-forget callbacks `dispatcher`, `ShowOptions.onClose` (exported as `ShowOnClose`), `showMessageView`'s `onClose`, and `confirm`'s `onClose` accept `void | Promise<void>`. Returning a Promise is supported. Rejections are captured and logged via `Log.error` under the `ui5.misc.util.messaging.MessageHandler` component. The library does not `await` these callbacks. They remain fire-and-forget by design.

The pipeline-shaping callbacks `filter` and `transform` stay strictly synchronous because they run inside the synchronous `messageChange` event handler. Returning a Promise from them is a type error in TypeScript. In untyped JS, a returned Promise is a truthy non-boolean, so `filter` always passes and `transform` returns the Promise object instead of a `Message`.

If a consumer's `onClose` Promise rejects after the `MessageHandler` is destroyed, the rejection is suppressed (no log) so the rejection cannot trigger application logic against a torn-down component. Use `isDestroyed()` to check whether `destroy()` has already been called on the handler.

## Scope: what this library does, and what it does not

| In scope                                                                                                                             | Out of scope (by design)                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Display pipeline: filter, transform, dedupe, single / batch dispatch, custom dispatcher                                              | Replacing UI5's validation framework or `Messaging` service                                  |
| `MessageBox` / `MessageToast` / `MessageView` integration (plain-string API, with `sap.m`-localized fallback titles and close label) | Automatic `MessagePopover` wiring (consumers bind it themselves against `getMessageModel()`) |
| Component-scoped lifecycle and cleanup                                                                                               | Fiori Elements' `SAP__Messages` side-effects annotation handling                             |
| HTTP error categorization helper                                                                                                     | Draft vs. transition message semantics, 412/503 retry logic                                  |
| Hardest-severity aggregation for batch dialogs                                                                                       | Automatic inline field-highlighting (UI5 does this via the binding's DataState)              |

Fiori Elements apps get much of this behavior automatically (MessagePopover in edit mode, MessageView for unbound messages, toast for single-success transitions, and side-effects-driven refresh). This library targets consumers who are _not_ building on Fiori Elements, or who need to augment it (freestyle apps, custom list/detail flows, WebSocket-driven screens). Consumers who need Fiori Elements semantics should use Fiori Elements directly. This library complements, rather than replaces, UI5's `Messaging` primitive and Fiori Elements.

### Layers A / B / C: where to customize, and how each feeds the pipeline

`attachToModel` runs at **Layer B**, observing `messageChange` on messages parsed by UI5 at **Layer A**. When a backend hides errors in an HTTP 200 envelope or non-standard header (**Layer C**), synthesize a `Message` with `processor` set to the attached model and push it via `Messaging.updateMessages([], [msg])`:

```ts
import Message from "sap/ui/core/message/Message";
import Messaging from "sap/ui/core/Messaging";
import MessageType from "sap/ui/core/message/MessageType";

odataModel.read("/Orders", {
	success: (data) => {
		if (data?.status === "ERROR") {
			Messaging.updateMessages(
				[],
				[
					new Message({
						message: data.errorMessage,
						type: MessageType.Error,
						processor: odataModel, // matches the attached model so attachToModel picks it up
					}),
				],
			);
		}
	},
});
```

Call-site methods (`show*()`, `addMessage()`, `handleHttpError()`) tag messages with `processor: handler` via `Messaging.addMessages`, so they never re-enter `attachToModel`. See [Architecture: Messaging V2/V4 Pipeline](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/architecture/messaging-pipeline.md#odata-v2-vs-v4-three-layer-pipeline) for the full pipeline diagram and teardown semantics.
