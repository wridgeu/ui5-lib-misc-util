> [Docs](../README.md) › Modules › `messaging`

# messaging

> Narrative guide below. Full generated API reference: [`MessageHandler`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/messaging/MessageHandler). For consumer recipes (display-mode routing, convenience methods, i18n-aware call sites, `addMessage` / `clearMessages` persistence, `confirm` with index-based `onClose`) see [Recipes: messaging](../recipes/messaging.md). The `attachToModel` / dispatcher / Layer C flows pair with the [odata](../recipes/odata.md) demo. For the V2/V4 pipeline overview, see [Messaging Pipeline](../architecture/messaging-pipeline.md).

Centralized, component-scoped message handling with display mode control, HTTP error categorization, and integration with UI5's global `MessageModel`. `MessageHandler` is itself a `sap.ui.core.message.MessageProcessor`: it registers with `sap/ui/core/Messaging` on construction and tags every message it produces with `processor: this`, the same pattern UI5's own producers (`ControlMessageProcessor`, V2 / V4 `ODataModel`) follow. Destroying the handler unregisters that scope automatically and drops every message scoped to it.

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

`MessageHandler` takes plain strings: every `text`, `title`, `description`, `closeLabel`, and `actions` entry is a verbatim string passed to the underlying UI5 surface (`MessageToast.show`, `MessageBox.*`, `new Message({ message })`). The handler never resolves i18n keys on behalf of the caller. When translation is needed, resolve it explicitly against your own `ResourceBundle`:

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

The library doesn't ship a built-in version because the resource bundle's access path is app-specific: which model name holds it in the manifest, whether it loads sync or async, and where on the controller chain the lookup helper sits. A built-in would have to pick one of those for everyone.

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

`confirm()` returns a `Promise<number>` resolving with the index of the chosen action, or `-1` when dismissed or destroyed (`onClose` is optional and receives the same index — except for calls made after `destroy()`, which resolve to `-1` immediately without invoking `onClose`). `MessageBox` stacks boxes, and each call is tracked on its own: every box delivers its own click when the user answers it, so one shared `onClose` passed to several `confirm()` calls receives exactly one result per call. `destroy()` closes every box still on screen and settles each one: with the action the user had already pressed while it was closing, else `-1`. The consumer callback never runs a second time.

## Display surfaces: bound popover vs. imperative dialog

The handler supports two independent ways to surface messages. Pick one per application, or combine them for different scopes.

1. **Bound `MessagePopover` (canonical Fiori pattern).** Bind a `sap.m.MessagePopover` in your app shell to `handler.getMessageModel()`. Messages accumulate in the model and the popover updates live through binding. No imperative `messageChange` handling, and a new message arriving while the popover is open simply appears in the list. Best when the app has a persistent footer indicator with a message count. The library does not auto-wire this; consumers compose the button and popover themselves. See the [Fiori Message Popover design guideline](https://www.sap.com/design-system/fiori-design-web/ui-elements/message-popover/) for the recommended composition and interaction patterns.

2. **Imperative `showMessageView` dialog.** Each call opens a one-shot `sap.m.Dialog` containing a `sap.m.MessageView` for the given batch, titled and colored by the hardest severity. The dialog is destroyed on close. Calling `showMessageView` during an open dialog replaces it: this is not a queue and it does not accumulate messages across calls. Best for freestyle apps that want a forced-to-front modal instead of a popover.

`attachToModel`'s routing is batch-scoped: a batch of 2+ goes through `showMessageView`—unless `displayMode` is `MessageDisplayMode.Popover`, which skips the modal `showMessageView` so messages stay in the `MessageModel` for a bound `MessagePopover`—while a single surviving message goes through the convenience flow (`MessageBox` / `MessageToast` / `Popover`). A single message arriving during an open `showMessageView` dialog therefore pops a separate `MessageBox` on top of the dialog; consumers who want live accumulation should wire pattern 1 instead, or provide a `dispatcher` that manages its own surface (see scenario 4 below).

## Attaching to a MessageProcessor

`attachToModel(processor, options?)` subscribes to a `MessageProcessor`'s `messageChange` event and routes incoming messages through the handler's display pipeline. Every UI5 model extends `sap.ui.model.Model`, which extends `sap.ui.core.message.MessageProcessor`, and both V2 and V4 `ODataModel` write through `sap/ui/core/Messaging`, which fires `messageChange` on every affected processor. A single listener therefore works uniformly across V2 and V4.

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

Batches of 2+ surviving messages dispatch through `showMessageView` (unless `displayMode` is `MessageDisplayMode.Popover`, which skips the modal dialog so messages stay in the `MessageModel` for a bound `MessagePopover`), which opens a single `sap.m.Dialog` (full screen on a phone) containing an `sap.m.MessageView`. The dialog's state and title follow the hardest severity in the batch (`Error > Warning > Information > Success > None`). Consumers can also invoke it directly:

```ts
handler.showMessageView(someMessages, {
	title: "Errors",
	groupName: "Batch", // groups the items under this header; omit for an ungrouped list
	onClose: (closedByUser) => {
		if (closedByUser) refresh();
	},
});
```

`onClose(closedByUser, replaced)` runs once per dialog. Pressing the dialog's Close button reports `(true)`; any other dismissal (e.g. Escape) reports `(false)`. When a later `showMessageView` replaces the dialog, or `destroy()` runs while it is open or still closing, it reports `(false, true)`—unless the user already pressed Close (`closedByUser === true`) before `destroy()` lands during the close animation, in which case `onClose(true)` is reported.

Calling `attachToModel` twice with the same processor replaces the prior subscription (detach + re-attach with the new options). Different processors keep independent subscriptions. `detachFromModel(processor)` removes one subscription (no-op when not attached); all subscriptions are detached in `destroy()`.

In scan loops with `dedupe: true`, call `handler.clearModelMessages(model)` (or `handler.clearModelMessages()` for all attached models) at the start of each scan to drop prior OData model messages and reset dedupe tracking so rescanning the same blocked HU surfaces the error again.

## V2 vs V4 message pipelines

`attachToModel` routes whatever the model's internal message parser produces.

V2 exposes non-standard response headers through the public `bindableResponseHeaders` model setting: listed headers land at the entity's `__metadata/headers`, from where app code can turn them into messages (Layer C below). `ODataModel#setMessageParser` exists at runtime but is not public API in 1.127 or 1.140 (no `@public` tag, absent from `@openui5/types`), and constructing an `ODataMessageParser` needs the model's internal `ODataMetadata` instance, so a parser subclass is not a supported extension point.

V4 has no equivalent. The model handles `sap-messages` headers and `@Common.Messages` annotations natively, behind private internals. For non-standard custom messages in V4, the practical paths are: a side-channel `fetch()` after the binding resolves (see the demo's Layer C handler below), a `fetch` interceptor at the global level, or a thin model wrapper.

## HTTP error categorization

`handleHttpError(error, text, options?)` extracts the HTTP status from `error.status` / `error.statusCode`, runs it through a categorizer, logs with the resolved category, and shows the result through `show()`. The default status-to-category mapping uses `ErrorCategory`: `Network` (status 0 / undefined), `Authentication` (401), `Authorization` (403), `NotFound` (404), `Validation` (422), `BusinessLogic` (other 4xx), `Technical` (5xx), `Unknown` (anything else).

The status is normalised to a number before reaching the categorizer: V2 ODataModel batched-response errors carry `statusCode` as a string (`"404"`), and `Number()` coercion lets the same `===` checks fire for both shapes. A non-numeric source (e.g. `status: "abc"`) coerces to `NaN`; the default categorizer falls through to `Unknown` because every comparison against `NaN` is false. A custom categorizer that combines `===` and `>=` checks should account for `NaN` (typically by returning `ErrorCategory.Unknown` in the final `else`).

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

Use `messageHandler.setCategorize(fn)` to swap the callback at runtime and `messageHandler.getCategorize()` to read the active callback (either the custom callback or the built-in default). Per-call options on `handleHttpError(error, text, options)` (`type`, `displayMode`, `title`) win over the categorizer's result, so one call can override the app-wide routing without replacing the categorizer.

## Integration scenarios

### Scenario 1: backend messages only (V2 or V4 ODataModel)

Backend-parsed messages have the `ODataModel` as their processor. Attach to the model and everything returned by the service (validation errors in the payload, `sap-message` headers, `__metadata.messages`) flows through the pipeline:

```ts
handler.attachToModel(this.getModel() as ODataModel);
```

### Scenario 2: client-side control validation (Input / type constraints)

UI5 registers control validation failures on a separate processor: the `sap.ui.core.message.ControlMessageProcessor` singleton. When a `sap.m.Input` fails its attached `sap.ui.model.type.*` validation, UI5 emits a `Message` with that singleton as the processor, _not_ the model the input is bound to. To route client-side validation errors through the same pipeline, attach the singleton:

```ts
import ControlMessageProcessor from "sap/ui/core/message/ControlMessageProcessor";

// ControlMessageProcessor's constructor is a singleton, so `new` always
// returns the same shared instance UI5 uses internally.
handler.attachToModel(new ControlMessageProcessor(), {
	displayMode: MessageDisplayMode.Toast,
});
```

### Scenario 3: both at once, routed differently

Backend messages and validation messages have different ergonomics (backend errors often deserve a modal; validation errors are usually inline-plus-toast). Two attachments with different options keep the flows independent:

```ts
handler.attachToModel(odataModel, { displayMode: MessageDisplayMode.Box });
handler.attachToModel(new ControlMessageProcessor(), { displayMode: MessageDisplayMode.Toast });
```

### Scenario 4: custom dispatch (own dialog, MessagePopover, queue)

Set `dispatcher` on the options to take full control of rendering. When a dispatcher is provided, the default single-message `MessageBox` / `MessageToast` path _and_ the batch `showMessageView` path are bypassed. The dispatcher is called with one or more messages that passed `filter` / `transform` / `dedupe`:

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

The fire-and-forget callbacks `dispatcher`, `ShowOptions.onClose` (exported as the `ShowOnClose` type), `showMessageView`'s `onClose`, and `confirm`'s `onClose` accept `void | Promise<void>`. Returning a Promise is supported; rejections are captured and logged via `Log.error` under the `ui5.misc.util.messaging.MessageHandler` component. The library does not `await` these callbacks; they remain fire-and-forget by design.

The pipeline-shaping callbacks `filter` and `transform` stay strictly synchronous because they run inside the synchronous `messageChange` event handler. Returning a Promise from them is a type error in TypeScript; in untyped JS the returned Promise is a truthy non-boolean, so `filter` always passes and `transform` returns the Promise object itself instead of a `Message`, neither of which is what a consumer would intend.

If a consumer's `onClose` Promise rejects after the `MessageHandler` is destroyed, the rejection is suppressed (no log) so the rejection cannot trigger application logic against a torn-down component. Use `isDestroyed()` to check whether `destroy()` has already been called on the handler.

## Scope: what this library does, and what it doesn't

| In scope                                                                                                                        | Out of scope (by design)                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Display pipeline: filter, transform, dedupe, single / batch dispatch, custom dispatcher                                         | Replacing UI5's validation framework or `Messaging` service                                  |
| `MessageBox` / `MessageToast` / `MessageView` integration (plain-string API; `sap.m`-localized fallback titles and close label) | Automatic `MessagePopover` wiring (consumers bind it themselves against `getMessageModel()`) |
| Component-scoped lifecycle and cleanup                                                                                          | Fiori Elements' `SAP__Messages` side-effects annotation handling                             |
| HTTP error categorization helper                                                                                                | Draft vs. transition message semantics, 412/503 retry logic                                  |
| Hardest-severity aggregation for batch dialogs                                                                                  | Automatic inline field-highlighting (UI5 does this via the binding's DataState)              |

Fiori Elements apps get much of the above automatically (MessagePopover in edit mode, MessageView for unbound messages, toast for single-success transitions, side-effects-driven refresh). This library targets consumers who are _not_ building on Fiori Elements, or who need to augment its behavior: freestyle apps, custom list/detail flows, WebSocket-driven screens. Consumers who need Fiori-Elements semantics should use Fiori Elements directly; this library complements, not replaces, either UI5's `Messaging` primitive or Fiori Elements' opinionated layer on top.

### Layers A / B / C: where to customize, and how each feeds the pipeline

`attachToModel` operates at **Layer B**: it filters and transforms messages that have already been parsed into `sap.ui.core.message.Message` instances and added to UI5's MessageModel. Two other layers compose with it.

**Layer A: UI5's own `ODataMessageParser`.** The model's built-in parser turns `sap-message` headers and error bodies into `Message` instances, the default dispatch path puts them in the MessageModel, `messageChange` fires on the model, and `attachToModel`'s `filter` / `transform` / `dispatcher` then decide how to display them. Neither V2 nor V4 offers a public hook to replace the parser (see [V2 vs V4 message pipelines](#v2-vs-v4-message-pipelines)), so backend shapes it does not understand (non-standard headers, custom severity encoding) are handled at Layer C.

**Layer C: runtime message synthesis.** When the transport itself hides the error from UI5 (e.g. HTTP 200 with an embedded error envelope such as `{status: "ERROR", errorMessage: "..."}`, a non-standard response header, or a non-OData response shape the parser cannot read), the parser does not report it. Detect the condition in a per-request success callback or a thin service wrapper, then synthesize a `Message` manually and push it into `Messaging`. The critical field is `processor`: set it to the attached model so `Messaging.updateMessages` has a processor to fire `messageChange` on.

```ts
import Message from "sap/ui/core/message/Message";
import Messaging from "sap/ui/core/Messaging";
import MessageType from "sap/ui/core/message/MessageType";

// Wrap the V2 read in a service helper that inspects the payload and
// synthesizes a Message when the backend hides errors in a 200 response.
// Pairs nicely with `ODataV2ModelPromisifier` from this library.
odataModel.read("/Orders", {
	success: (data) => {
		if (data?.status === "ERROR") {
			Messaging.updateMessages(
				[],
				[
					new Message({
						message: data.errorMessage,
						type: MessageType.Error,
						processor: odataModel, // matches the attached model
					}),
				],
			);
			// messageChange fires on odataModel; attachToModel picks it up.
		}
	},
});
```

**How the layers compose.**

| Layer | Where it runs                            | Produces                                                | Reaches `attachToModel`?                                           |
| ----- | ---------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------ |
| A     | Inside UI5's `ODataMessageParser`        | `Message` with `processor = model`                      | Yes                                                                |
| B     | Inside this library's `_onMessageChange` | Filtered / transformed / dispatched `Message` instances | it _is_ the subscriber                                             |
| C     | App code on any response                 | `Message` with `processor = model`                      | Yes, if pushed via `Messaging.updateMessages` with `processor` set |

**Call-site display stays separate from the pipeline.** `handler.show*()`, `handler.addMessage()`, and `handler.handleHttpError()` display or persist messages at the call site and do not fire `messageChange`: messages they persist go through `Messaging.addMessages` (which never fires the event) and carry `processor: handler`, not an attached model, so they cannot re-enter an `attachToModel` subscription. This is deliberate. If they did trigger `attachToModel`, every `handler.showError("foo")` call would double-dispatch. Pick the entry point to match intent: call-site methods for app-controlled messages, `attachToModel` for anything that arrives through a model (Layer A or C).
