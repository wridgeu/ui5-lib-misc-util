> [Docs](../README.md) › [Recipes](README.md) › `messaging`

# messaging

`MessageHandler` is a component-scoped facade over UI5's `MessageBox`, `MessageToast`, global `MessageModel`, and `MessageView`. It takes plain strings throughout: consumers resolve i18n themselves (see the `BaseController.showI18n` wrapper recipe in [messaging](../modules/messaging.md)). The sync-API demo focuses on the three display modes, the four convenience methods, and the `confirm()` flow.

**Demo view:** [`view/Messaging.view.xml`](../../packages/demo-app/webapp/view/Messaging.view.xml) · [`controller/Messaging.controller.ts`](../../packages/demo-app/webapp/controller/Messaging.controller.ts)

**Lib reference:** [messaging](../modules/messaging.md)

For the `attachToModel` pipeline, custom dispatchers, custom response headers, and Layer C synthesis see [odata](./odata.md); those demos exercise the model-driven path.

## Recipe: route a message through `show()` with an explicit display mode

`show()` is the unified entry point. Pass `type` (the `MessageType` enum) and `displayMode` (the library's `MessageDisplayMode`) and the handler routes accordingly: `Toast` through `MessageToast`, `Box` through `MessageBox`, `Popover` as a non-intrusive `Message` in the `MessageModel`.

<<< ../../packages/demo-app/webapp/controller/Messaging.controller.ts#doc:messaging-show

See: [`Messaging.controller.ts`](../../packages/demo-app/webapp/controller/Messaging.controller.ts).

## Recipe: convenience methods per severity

Each severity has a one-liner with a sensible default display mode (`showSuccess`/`showInfo` default to `Toast`; `showError`/`showWarning` default to `Box`). Attach the original error to `showError` to get the stack traced to `Log.error` before display.

```ts
this.getOwnerComponent().getMessageHandler().showSuccess(text);
this.getOwnerComponent()
	.getMessageHandler()
	.showError(text, { error: new Error("Demo error") });
this.getOwnerComponent().getMessageHandler().showWarning(text);
this.getOwnerComponent().getMessageHandler().showInfo(text);
```

See: [`Messaging.controller.ts`](../../packages/demo-app/webapp/controller/Messaging.controller.ts).

## Recipe: persistent messages via `addMessage` / `clearMessages`

`addMessage` pushes a `Message` into the global `MessageModel` and tags it with this handler as its `MessageProcessor`. `clearMessages` removes only messages whose processor is this handler; messages produced by other processors (direct `Messaging.addMessages` calls without a processor, OData V2/V4 parsers writing Layer A messages with the model as their processor, other `MessageHandler` instances on sibling components) stay in the model. For surgical removal call `Messaging.removeMessages(specific)`, or `Messaging.removeAllMessages()` for the blunt clear-everything path. Destroying the handler also drops every message scoped to it via UI5's processor-destroy hook. Wire a `MessagePopover` to `getMessageModel()` to surface them; the Fiori footer-indicator pattern is the canonical consumption.

```ts
this.getOwnerComponent().getMessageHandler().addMessage({
	type: MessageType.Warning,
	text,
});
// ...later
this.getOwnerComponent().getMessageHandler().clearMessages();
```

See: [`Messaging.controller.ts`](../../packages/demo-app/webapp/controller/Messaging.controller.ts).

## Recipe: confirm with an index-based `onClose`

`confirm()` takes an `actions` array of plain labels, an `emphasizedAction` index, and an `onClose` that receives the _index_ of the pressed action (not the label). Closing the dialog without pressing an action button (Esc, `InstanceManager.closeAllDialogs`, navigation) passes `-1`.

<<< ../../packages/demo-app/webapp/controller/Messaging.controller.ts#doc:messaging-confirm

See: [`Messaging.controller.ts`](../../packages/demo-app/webapp/controller/Messaging.controller.ts).

## Known gotchas

- The display-mode XML control binds string keys (`"Toast"`, `"Box"`, `"Popover"`); the controller maps those to `MessageDisplayMode` before calling `show()`. `MessageDisplayMode` values are runtime strings, so the mapping is a plain `Record<string, MessageDisplayMode>`.
- `showError(text, { error })` writes ``Log.error(`MessageHandler.showError: ${text}`, details, "ui5.misc.util.messaging.MessageHandler")`` _before_ displaying. `Error` instances and strings are forwarded as-is, so the browser console renders an `Error`'s source-mapped stack; other payloads (e.g. an OData rejection object) are JSON-serialized so the log entry shows the structured detail rather than `[object Object]`, falling back to `String(err)`. Drop the `error` property when the text is not derived from an exception.
- For i18n, resolve plain strings yourself and pass them in. The handler never reads an i18n bundle; see the `BaseController.showI18n` wrapper recipe in the [messaging module guide](../modules/messaging.md).
- The `MessageHandler` is component-scoped, so a categorizer set with `setCategorize` applies to every page. The demo's "custom categorizer" toggle therefore installs it only while the `messaging` route is matched and clears it on any other route and on `onExit`; otherwise it would leak into the OData demos. Views are kept alive by the router, so follow the route, not `onExit`.
