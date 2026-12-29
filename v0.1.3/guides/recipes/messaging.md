# messaging

`MessageHandler` is a component-scoped facade over UI5's `MessageBox`, `MessageToast`, global `MessageModel`, and `MessageView`. It accepts plain strings, so consumers resolve i18n keys first (see the `BaseController.showI18n` recipe in [messaging](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/messaging.md)). The sync-API demo covers the three display modes, four severity helpers, and `confirm()`.

**Demo view:** [`view/Messaging.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Messaging.view.xml) · [`controller/Messaging.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Messaging.controller.ts)

**Lib reference:** [messaging](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/messaging.md)

For the `attachToModel` pipeline, custom dispatchers, custom response headers, and Layer C synthesis, see [odata](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md). Those demos exercise the model-driven path.

## Recipe: route a message through `show()` with an explicit display mode

`show()` is the unified entry point. Pass `type` (`MessageType`) and `displayMode` (`MessageDisplayMode`). The handler routes `Toast` to `MessageToast`, `Box` to `MessageBox`, and `Popover` as a `Message` in `MessageModel`.

```ts
const { type, ...options } = this.builderOptions();
this.getOwnerComponent()
	.getMessageHandler()
	.show({ type, text, ...options });
```

See: [`Messaging.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Messaging.controller.ts).

## Recipe: convenience methods per severity

Each severity has a helper with a default display mode. `showSuccess` and `showInfo` default to `Toast`, while `showError` and `showWarning` default to `Box`. Pass `{ error }` to `showError` to log the stack trace via `Log.error` before display.

```ts
this.getOwnerComponent().getMessageHandler().showSuccess(text);
this.getOwnerComponent()
	.getMessageHandler()
	.showError(text, { error: new Error("Demo error") });
this.getOwnerComponent().getMessageHandler().showWarning(text);
this.getOwnerComponent().getMessageHandler().showInfo(text);
```

See: [`Messaging.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Messaging.controller.ts).

## Recipe: persistent messages via `addMessage` / `clearMessages`

`addMessage` pushes a `Message` into the global `MessageModel` with this handler as its `MessageProcessor`. `clearMessages` removes only messages owned by this handler. Messages from other processors (direct `Messaging.addMessages` calls, OData V2/V4 Layer A model messages, or sibling `MessageHandler` instances) stay in the model. Call `Messaging.removeMessages(specific)` for targeted removal, or `Messaging.removeAllMessages()` to clear everything. Destroying the handler also removes its messages via UI5's processor-destroy hook. Bind a `MessagePopover` to `getMessageModel()` to display them, following the standard Fiori footer-indicator pattern.

```ts
this.getOwnerComponent().getMessageHandler().addMessage({
	type: MessageType.Warning,
	text,
});
// ...later
this.getOwnerComponent().getMessageHandler().clearMessages();
```

See: [`Messaging.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Messaging.controller.ts).

## Recipe: confirm with an index-based `onClose`

`confirm()` takes an `actions` array of plain labels, an `emphasizedAction` index, and an `onClose` callback. `onClose` receives the _index_ of the pressed action, not its label. Closing the dialog without pressing an action (Esc, `InstanceManager.closeAllDialogs`, or navigation) passes `-1`.

```ts
this.getOwnerComponent()
	.getMessageHandler()
	.confirm({
		text,
		title,
		actions: [proceed, cancel],
		emphasizedAction: 0,
		onClose: async (index) => {
			const label = await this.text(
				`messaging.confirm.${Messaging.describeConfirmResult(index)}`,
			);
			MessageToast.show(label);
			this.logEvent(`confirm onClose(index=${index}) - ${label}`);
		},
	});
```

See: [`Messaging.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Messaging.controller.ts).

## Known gotchas

- **Map display-mode strings to `MessageDisplayMode`.** The XML control binds string keys (`"Toast"`, `"Box"`, `"Popover"`), and the controller maps them before calling `show()`. Because `MessageDisplayMode` values are runtime strings, a plain `Record<string, MessageDisplayMode>` works.
- **`showError(text, { error })` logs before displaying.** It calls ``Log.error(`MessageHandler.showError: ${text}`, details, "ui5.misc.util.messaging.MessageHandler")`` first. `Error` instances and strings pass through as-is so the console shows source-mapped stacks. Other payloads (such as OData rejection objects) are JSON-serialized instead of logging `[object Object]`, falling back to `String(err)`. Omit `error` when the message does not come from an exception.
- **Resolve i18n strings before calling `MessageHandler`.** The handler never reads an i18n bundle. See the `BaseController.showI18n` wrapper recipe in the [messaging module guide](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/messaging.md).
- **Scope `setCategorize` to the active route.** Because `MessageHandler` is component-scoped, a categorizer affects every page. The demo installs its custom categorizer only when the `messaging` route matches, and clears it on other routes and in `onExit`. Follow the router rather than `onExit` alone because the router keeps views alive.
