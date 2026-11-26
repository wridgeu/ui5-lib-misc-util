> [Docs](../README.md) › [Recipes](README.md) › `messaging`

# messaging

`MessageHandler` is a component-scoped facade over UI5's `MessageBox`, `MessageToast`, global `MessageModel`, and `MessageView`. It takes plain strings throughout: consumers resolve i18n themselves (see the `BaseController.showI18n` wrapper recipe in [`packages/lib/README.md` § messaging](../modules/messaging.md)). The sync-API demo focuses on the three display modes, the four convenience methods, and the `confirm()` flow.

**Demo view:** [`view/Messaging.view.xml`](../../packages/demo-app/webapp/view/Messaging.view.xml) · [`controller/Messaging.controller.ts`](../../packages/demo-app/webapp/controller/Messaging.controller.ts)

For the `attachToModel` pipeline, custom dispatchers, custom response headers, and Layer C synthesis see [odata](./odata.md); those demos exercise the model-driven path.

## Recipe: route a message through `show()` with an explicit display mode

`show()` is the unified entry point. Pass `type` (the `MessageType` enum) and `displayMode` (the library's `MessageDisplayMode` enum) and the handler routes accordingly: `TOAST` through `MessageToast`, `BOX` through `MessageBox`, `POPOVER` as a non-intrusive `Message` in the `MessageModel`.

```typescript
// builderOptions(): { type, displayMode, title? } from the playground model
const { type, ...options } = this.builderOptions();
this.getOwnerComponent()
	.getMessageHandler()
	.show({ type, text, ...options });
```

See: [`Messaging.controller.ts` lines 104-125](../../packages/demo-app/webapp/controller/Messaging.controller.ts#L104-L125).

## Recipe: convenience methods per severity

Each severity has a one-liner with a sensible default display mode (`showSuccess`/`showInfo` default to `TOAST`; `showError`/`showWarning` default to `BOX`). Attach the original error to `showError` to get the stack traced to `Log.error` before display.

```typescript
this.getOwnerComponent().getMessageHandler().showSuccess(text);
this.getOwnerComponent()
	.getMessageHandler()
	.showError(text, { error: new Error("Demo error") });
this.getOwnerComponent().getMessageHandler().showWarning(text);
this.getOwnerComponent().getMessageHandler().showInfo(text);
```

See: [`Messaging.controller.ts` lines 127-161](../../packages/demo-app/webapp/controller/Messaging.controller.ts#L127-L161).

## Recipe: persistent messages via `addMessage` / `clearMessages`

`addMessage` pushes a `Message` into the global `MessageModel` and tags it with this handler as its `MessageProcessor`. `clearMessages` removes only messages whose processor is this handler; messages produced by other processors (direct `Messaging.addMessages` calls without a processor, OData V2/V4 parsers writing Layer C messages with the model as their processor, other `MessageHandler` instances on sibling components) stay in the model. For surgical removal call `Messaging.removeMessages(specific)`, or `Messaging.removeAllMessages()` for the blunt clear-everything path. Destroying the handler also drops every message scoped to it via UI5's processor-destroy hook. Wire a `MessagePopover` to `getMessageModel()` to surface them; the Fiori footer-indicator pattern is the canonical consumption.

```typescript
this.getOwnerComponent().getMessageHandler().addMessage({
	type: MessageType.Warning,
	text,
});
// ...later
this.getOwnerComponent().getMessageHandler().clearMessages();
```

See: [`Messaging.controller.ts` lines 163-174](../../packages/demo-app/webapp/controller/Messaging.controller.ts#L163-L174).

## Recipe: confirm with an index-based `onClose`

`confirm()` takes an `actions` array of plain labels, an `emphasizedAction` index, and an `onClose` that receives the _index_ of the pressed action (not the label). Closing the dialog without pressing an action button (Esc, `InstanceManager.closeAllDialogs`, navigation) passes `-1`.

```typescript
this.getOwnerComponent()
	.getMessageHandler()
	.confirm({
		text,
		title,
		actions: [proceed, cancel],
		emphasizedAction: 0,
		onClose: async (index) => {
			const label = await this.text(`messaging.confirm.${Messaging.describeConfirmResult(index)}`);
			MessageToast.show(label);
		},
	});
```

See: [`Messaging.controller.ts` lines 205-230](../../packages/demo-app/webapp/controller/Messaging.controller.ts#L205-L230).

## Known gotchas

- The display-mode XML control binds string keys (`"TOAST"`, `"BOX"`, `"POPOVER"`); the controller maps those to the `MessageDisplayMode` enum before calling `show()`. UI5 enums are runtime strings, so the mapping is a plain `Record<string, MessageDisplayMode>`.
- `showError(text, { error })` writes ``Log.error(`MessageHandler.showError: ${text}`, details, "ui5.misc.util.messaging.MessageHandler")`` _before_ displaying. `Error` instances and strings are forwarded as-is, so the browser console renders an `Error`'s source-mapped stack; other payloads (e.g. an OData rejection object) are JSON-serialized so the log entry shows the structured detail rather than `[object Object]`, falling back to `String(err)`. Drop the `error` property when the text is not derived from an exception.
- For i18n, resolve plain strings yourself and pass them in. The handler never reads an i18n bundle; see the `BaseController.showI18n` wrapper recipe in the API reference.
- The `MessageHandler` is component-scoped, so a categorizer set with `setCategorize` applies to every page. The demo's "custom categorizer" toggle therefore installs it only while the `messaging` route is matched and clears it on any other route and on `onExit`; otherwise it would leak into the OData demos. Views are kept alive by the router, so follow the route, not `onExit`.
