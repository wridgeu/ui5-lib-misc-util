# dialog

`DialogManager` is a component-scoped helper for overlay lifecycles. Configure fragment dialogs once by fragment name and optional controller name, then open them by key. You can also pass inline `content` ([content mode](#content-mode)) and wire close events with a fluent `.on(event, handler)` API. The demo exercises both cache modes (`destroy` and `reuse`). It also shows a stacked-dialog flow where Escape closes the inner dialog before the outer one.

**Demo view:** [`view/Dialog.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/Dialog.view.xml) · [`controller/Dialog.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Dialog.controller.ts)

**Lib reference:** [dialog](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/dialog.md)

## Recipe: declare dialogs once, open by key

Keep configuration out of your open call sites. A plain typed object holds the fragment name, optional controller name, and the event names the dialog will fire on close.

```ts
const DIALOGS = {
	SAMPLE: {
		fragmentName: "SampleDialog",
		controllerName: "SampleDialogController",
		closeEvents: ["CANCEL", "SAVE"],
	},
	STACKED_OUTER: {
		fragmentName: "StackedDialogOuter",
		controllerName: "StackedDialogOuterController",
	},
	STACKED_INNER: {
		fragmentName: "StackedDialogInner",
		controllerName: "StackedDialogInnerController",
	},
	// No controllerName: the fragment's handlers run against this view's controller.
	SIMPLE_CONFIRM: { fragmentName: "SimpleConfirm" },
};
```

See: [`Dialog.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Dialog.controller.ts).

## Recipe: open a dialog with data and fluent event handlers

Pass runtime state through `data`, and receive close events through `.on(eventName, handler)`. Set `cacheMode` on the per-open props to `destroy` or `reuse`. `destroy` creates a fresh dialog with clean state on each open. `reuse` caches the dialog instance so state persists across opens. A reuse reopen without `data` keeps the current data, so an earlier `provider.updateData()` call still reaches `onData`. The demo's Reopen Without Data button uses that path.

```ts
const provider: DialogHandle = this.getOwnerComponent()
	.getDialogManager()
	.open({
		id,
		owner: this.getView() as View,
		// Without data, a reuse reopen keeps what provider.updateData() set.
		data: reopenMode
			? undefined
			: { message: dataToPass, cacheMode, openCount: this.openCount },
		...DIALOGS.SAMPLE,
		cacheMode,
	})
	.on("SAVE", () => {
		this.report(
			`SAVE (${cacheMode})`,
			this.t("dialog.log.eventReceived", "SAVE", cacheMode),
		);
	})
	.on("CANCEL", () => {
		this.report(
			`CANCEL (${cacheMode})`,
			this.t("dialog.log.eventReceived", "CANCEL", cacheMode),
		);
	})
	// Escape is not in closeEvents, so afterClose is the only event it reports.
	.on("afterClose", () => {
		this.logEvent(this.t("dialog.log.afterClose", cacheMode));
		if (this.sampleProvider === provider) this.cancelTimedClose();
		// A destroy-mode provider is dead once closed.
		if (cacheMode === "destroy" && this.sampleProvider === provider) {
			this.sampleProvider = undefined;
		}
	});
```

See: [`Dialog.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Dialog.controller.ts).

## Recipe: stack dialogs and close LIFO on Escape

Opening a second dialog while the first is open stacks them. UI5 closes them in LIFO order on Escape (inner first, then outer). The demo opens an outer dialog and hooks its `OPEN_INNER` event with `.onPersistent()`. That hook opens the inner dialog, so users can reopen it repeatedly while the outer dialog stays open. The inner dialog's `closeLatest()` button fires `CLOSE_LATEST`, which the page handles with `DialogManager.closeLatest()`. The button sits in the inner dialog because a modal inner dialog blocks the outer dialog's footer.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "stackedOuter",
		owner: this.getView() as View,
		...DIALOGS.STACKED_OUTER,
	})
	.onPersistent("OPEN_INNER", () => {
		this.getOwnerComponent()
			.getDialogManager()
			.open({
				id: "stackedInner",
				owner: this.getView() as View,
				...DIALOGS.STACKED_INNER,
			})
			.on("CLOSE_LATEST", () => this.closeLatest())
			.on("afterClose", () => this.logEvent(this.t("dialog.log.innerClosed")));
		this.logEvent(this.t("dialog.log.innerOpened"));
	})
	.on("afterClose", () => this.logEvent(this.t("dialog.log.outerClosed")));
```

See: [`Dialog.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/Dialog.controller.ts).

## Recipe: fragment-owned controller subclassing `AbstractDialogController`

When a fragment declares its own `controllerName`, subclass `AbstractDialogController` from the library. This base class enforces the lifecycle hooks that `DialogManager` invokes (`onData`, `onInit`, `onBeforeRendering`, `onAfterRendering`, `onExit`). It also provides `getRootControl()`, `fragmentById()`, and `fireDialogEvent()` helpers. Fragments without a declared controller run against the owner view's controller.

The [dispatcher recipe in odata](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/recipes/odata.md) opens a fragment whose controller looks like this:

```ts
export default class DispatchedMessagesDialogController extends AbstractDialogController {
	public onData(data: object | Context | BaseObject | null): void {
		const dialog = this.getRootControl(Dialog);
		if (!dialog) return;
		dialog.setModel(data as JSONModel, "dispatched");
		dialog.setStretch(Device.system.phone);
	}

	public onClose(): void {
		this.getRootControl(Dialog)?.close();
	}
}
```

See: [`controller/dialogs/DispatchedMessagesDialogController.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/dialogs/DispatchedMessagesDialogController.controller.ts).

## Content mode

When a fragment file and an `AbstractDialogController` are unnecessary, pass `content` to `DialogManager.open()` instead of `fragmentName`. Pass a string or a factory returning controls. The library wraps them in a `sap.m.Dialog` shell, or a `sap.m.Popover` or `sap.m.ResponsivePopover` via `overlayType`. See the API reference: [dialog § Content mode](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/dialog.md#content-mode).

**Demo view:** [`view/DialogProgrammatic.view.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/DialogProgrammatic.view.xml) · [`controller/DialogProgrammatic.controller.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts)

The demo binds its strings as `{i18n>dlgprog.*}` keys. The snippets below show literal text instead.

### Recipe: trivial confirm with shell buttons

`beginButton` and `endButton` accept a shorthand object. The press handler receives the press event and a `close` helper that calls `provider.close()`. Because of this helper, the caller never needs to capture the provider reference. `sap.m.Dialog` focuses the begin button by default. For a destructive action, use `configure` to move initial focus to Cancel.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "confirmDelete",
		owner: this.getView() as View,
		content: "Delete this row?",
		title: "Delete Row",
		beginButton: {
			text: "Delete",
			type: ButtonType.Reject,
			press: (_event, close) => close(),
		},
		endButton: { text: "Cancel", press: (_event, close) => close() },
		// Focus the safe action, so Enter does not delete.
		configure: (overlay) => {
			const cancel = overlay.getEndButton();
			if (cancel) overlay.setInitialFocus(cancel);
		},
	});
```

See: [`DialogProgrammatic.controller.ts` `onConfirm`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: reuse-mode form with `onData` reset

The factory binds the `Input` to a JSON model held on the controller, so `onData`, which runs on every open, can reset it.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "editOrder",
		owner: this.getView() as View,
		data: { orderId: "4711" },
		// Runs on the first open only: reuse mode keeps the overlay, and
		// with it this Input, alive between cycles.
		content: () => {
			const input = new Input({ value: "{/orderId}" });
			const label = new Label({ text: "Order ID", labelFor: input });
			input.setModel(this._orderModel);
			return [label, input];
		},
		title: "Edit Order",
		cacheMode: "reuse",
		onData: (data) => {
			this._orderModel.setProperty("/orderId", (data as { orderId: string }).orderId);
		},
		beginButton: {
			text: "Save",
			type: ButtonType.Emphasized,
			press: (_event, close) => close(),
		},
		endButton: { text: "Cancel", press: (_event, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onReuseOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: anchored popover via `dockingControl`

`overlayType: "Popover"` swaps the shell to `sap.m.Popover` and requires `dockingControl`, typically the trigger button. Always set a `title`. The popover's `role="dialog"` takes its accessible name from the header title. Without a title, screen readers announce an unnamed dialog above an empty header bar.

```ts
public onPopoverOpen(event: Button$PressEvent): void {
	this.getOwnerComponent()
		.getDialogManager()
		.open({
			id: "rowDetails",
			owner: this.getView() as View,
			dockingControl: event.getSource(),
			content: "Quick info.",
			title: "Row Details",
			overlayType: "Popover",
			placement: PlacementType.VerticalPreferredBottom,
		});
}
```

See: [`DialogProgrammatic.controller.ts` `onPopoverOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: async (Promise) content awaited before the dialog opens

`open()` awaits the content Promise, so nothing appears until it resolves. The dialog opens complete, with no placeholder swap or internal busy state to dismiss. The caller handles the wait between the click and the dialog opening. This demo sets the trigger button busy and clears it in `finally` on `once("afterOpen")`, which rejects when a failed open destroys the provider. Set `busyIndicatorDelay="0"` on the button in the view. With the 1 s default on `sap.ui.core.Control`, an 800 ms load finishes before the busy indicator renders.

A rejected Promise shows no dialog. `open()` rejects, and `DialogManager` logs the error and destroys the provider. Catch errors inside the factory if you want to render a fallback instead.

```ts
const button = event.getSource();
button.setBusy(true);
const provider = this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "asyncDeepDive",
		owner: this.getView() as View,
		title: "Deep Dive (Async)",
		content: () =>
			new Promise<FormattedText>((resolve) => {
				setTimeout(() => {
					resolve(
						new FormattedText({
							htmlText:
								"<h4>Summary</h4><p>Loaded after a simulated delay. " +
								"The dialog stayed closed until this text was ready.</p>",
						}),
					);
				}, 800);
			}),
		endButton: { text: "Close", press: (_event, close) => close() },
	});
void provider
	.once("afterOpen")
	.catch(() => undefined)
	.finally(() => button.setBusy(false));
```

See: [`DialogProgrammatic.controller.ts` `onPromiseOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: `configure(overlay)` plus `onAfterOpen` / `onDestroy`

`configure(overlay)` reaches shell properties the option set does not expose, here `draggable` and `resizable`. `onDestroy` runs after every close because this dialog uses the default destroy mode.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "configurable",
		owner: this.getView() as View,
		title: "Resizable and Draggable",
		content: "configure(overlay) made this dialog draggable and resizable.",
		contentWidth: "30rem",
		configure: (overlay) => {
			overlay.setDraggable(true);
			overlay.setResizable(true);
		},
		onAfterOpen: (overlay) => {
			Log.info(`Dialog opened: ${overlay.getId()}`, undefined, "DialogProgrammatic");
		},
		onDestroy: () => {
			Log.info("Dialog destroyed", undefined, "DialogProgrammatic");
		},
		endButton: { text: "Close", press: (_event, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onConfigureOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: severity-styled Dialog via `state`

`state` colors the dialog header by severity. It is Dialog-only: the type rejects it on `Popover` and `ResponsivePopover`.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "warningState",
		owner: this.getView() as View,
		title: "Disk usage near limit",
		content: "You are at 92% of your quota. Consider archiving old logs.",
		state: ValueState.Warning,
		endButton: { text: "Acknowledge", press: (_event, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onStateOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: complex form (multi-field) with required-field validation

The factory builds the `SimpleForm` on the first open, and `reuse` mode keeps it. `onData` resets the values and `valueState` on every open. Submit calls `close()` only when both required fields have values. No focus or ID wiring is needed: `sap.m.Dialog` focuses the first focusable content element (the Name input) on every open, and the form links each `Label` to the field after it without `labelFor`. Note one catch: `SimpleForm` loads `sap/ui/layout/form/ResponsiveGridLayout` lazily. If the dialog opens before that layout loads, no inputs exist yet and focus falls back to Submit. Import the layout module eagerly (`import "sap/ui/layout/form/ResponsiveGridLayout";`) to prevent that race.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "complexForm",
		owner: this.getView() as View,
		data: {
			name: "Ada Lovelace",
			email: "ada@example.com",
			department: "eng",
			startDate: "",
			notify: true,
		},
		title: "Onboard New Hire",
		content: () => {
			const form = new SimpleForm({
				editable: true,
				labelSpanM: 4,
				content: [
					new Label({ text: "Name", required: true }),
					new Input({ value: "{/name}", valueState: "{/nameState}" }),
					new Label({ text: "Email", required: true }),
					new Input({
						type: "Email",
						value: "{/email}",
						valueState: "{/emailState}",
					}),
					// Department (Select), Start date (DatePicker) and
					// Notifications (CheckBox) follow the same pattern.
				],
			});
			form.setModel(this._complexFormModel);
			return form;
		},
		cacheMode: "reuse",
		contentWidth: "30rem",
		onData: (data) => {
			this._complexFormModel.setData({
				...data,
				nameState: ValueState.None,
				emailState: ValueState.None,
			});
		},
		beginButton: {
			text: "Submit",
			type: ButtonType.Emphasized,
			press: (_event, close) => {
				const model = this._complexFormModel;
				const name = (model.getProperty("/name") as string).trim();
				const email = (model.getProperty("/email") as string).trim();
				const nameState = name ? ValueState.None : ValueState.Error;
				const emailState = email ? ValueState.None : ValueState.Error;
				model.setProperty("/nameState", nameState);
				model.setProperty("/emailState", emailState);

				if (name && email) {
					close();
				}
			},
		},
		endButton: { text: "Cancel", press: (_event, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onComplexFormOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: supply a model through `configure` instead of the content factory

`configure(overlay)` runs after the overlay is added as a dependent and before it opens. A model set in `configure` propagates to content controls whose bindings are still pending. The content factory does not need a `setModel` call.

```ts
const model = new JSONModel({ label: "Widget A", stock: 42 });
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "inheritedModel",
		owner: this.getView() as View,
		title: "Model from Configure",
		content: () =>
			new Text({
				text: "{product>/label}, stock: {product>/stock}",
			}),
		configure: (overlay) => {
			overlay.setModel(model, "product");
		},
		endButton: { text: "Close", press: (_e, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onInheritedModelOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: an XML fragment as content-mode content

The content factory receives a `scope` object. `scope.createId` scopes fragment control IDs to the owner view. `scope.controller` wires fragment XML handlers (`liveChange=".onXmlContentLiveChange"`) back to the view's controller without a closure. `Fragment.load` returns a Promise that the provider awaits before building the shell, matching a top-level fragment load.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "xmlFragmentContent",
		owner: this.getView() as View,
		title: "XML Fragment as Content",
		cacheMode: "reuse",
		data: { name: "Ada Lovelace" },
		content: ({ createId, controller }) =>
			(
				Fragment.load({
					id: createId("xmlForm"),
					name: "demo.util.app.view.dialogs.XmlContentForm",
					controller,
				}) as Promise<Control>
			).then((root) => {
				root.setModel(this._xmlFormModel);
				return root;
			}),
		onData: (data) => {
			this._xmlFormModel.setData({ name: (data as { name: string }).name });
		},
		beginButton: {
			text: "Submit",
			type: ButtonType.Emphasized,
			press: (_e, close) => {
				Log.info(
					`Submitted: ${String(this._xmlFormModel.getProperty("/name"))}`,
					undefined,
					"DialogProgrammatic",
				);
				close();
			},
		},
		endButton: { text: "Cancel", press: (_e, close) => close() },
	});
```

Note that `scope.controller` is `undefined` when the owner view has no controller. Pass an explicit controller to `Fragment.load` if fragment handlers must resolve in that case.

See: [`DialogProgrammatic.controller.ts` `onXmlFragmentOpen`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts) and [`XmlContentForm.fragment.xml`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/demo-app/webapp/view/dialogs/XmlContentForm.fragment.xml).

### Recipe: `openPopover` sugar for an anchored popover

`openPopover(dockingControl, content, options?)` is shorthand for `open({ overlayType: "Popover", dockingControl, ... })`. It walks the docking control's parent chain to find the owner view. It also derives the id from the control's local id (`localId--popover`), so you do not need to pass either.

```ts
this.getOwnerComponent()
	.getDialogManager()
	.openPopover(event.getSource(), "Stock is replenished every Monday.", {
		title: "Availability",
		placement: PlacementType.VerticalPreferredBottom,
	});
```

Pass `options.owner` when the control is not yet attached to a view, and `options.id` to override the derived key. See the API reference's [`openPopover`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/dialog.md#openpopoverdockingcontrol-content-options) for the full option list.

## Known gotchas

- **Spacing is nobody's default.** Bare `sap.m.Dialog` and `Popover` shells have zero padding. Fragments solve this with `<VBox class="sapUiSmallMargin">`, while content mode applies `sapUiContentPadding` to the shell. Avoid doubling margins on top of it. For edge-to-edge controls (`List`, `Table`, `IconTabBar`), call `overlay.addStyleClass("sapUiNoContentPadding")` in `configure`. (`sapUiResponsivePadding--content` is not used because `sap.m.Popover` ignores it.)
- **Fragment paths are relative to `fragmentBasePath`.** Configure `fragmentBasePath` on the Component's `DialogManager` constructor (`view/dialogs` in this demo). Set `fragmentName` on per-open props relative to that base, not to the view.
- **`cacheMode: "reuse"` keeps state across opens.** Inputs, scroll positions, and validation markers persist by design. `onInit()` runs only on the first open. `onData(data)` runs on every open and serves as the explicit reset point. Switch to `"destroy"` when recreating controls is simpler than resetting every field.
- **Three handler methods cover three lifetimes.** `.on()` fires once and detaches on close. `.once()` fires once, returns `Promise<Event>`, and rejects if the dialog closes without firing (which ends chaining). It also rejects when `DialogManager.destroy()` tears down the provider during component or view exit, so guard `this.getView()` in rejection handlers before updating view state. `.onPersistent()` survives reuse-mode close cycles and fires repeatedly within a single open (such as `OPEN_INNER` in the stacked-dialog demo). In destroy mode, closing the dialog ends it.
- **`.once()` has no built-in timeout.** If a dialog never closes and never fires the awaited event, the promise stays pending. Combine `Promise.race` with a timer when your UX requires a deadline. The library omits a default because timeouts depend on the dialog (seconds for confirm, minutes for a worklist).
- **Re-registering the same event on the same open layers handlers.** The library does not deduplicate handlers.
- **In-flight `destroy` opens return the active provider.** If `open()` is called again for the same dialog `id` during a slow `Fragment.load`, it returns the in-flight provider without starting a new load. Disable the trigger until the dialog opens, or debounce the click handler.
- **`onClose` is not a lifecycle hook.** In the demo's `AbstractDialogController` subclasses, `onClose` is a button-press handler bound in fragment XML. The manager invokes exactly five hooks: `onData`, `onInit`, `onBeforeRendering`, `onAfterRendering`, and `onExit`. Put close-path teardown in `onExit`.
- **Set initial focus via `initialFocus` or `afterOpen`.** Prefer the `initialFocus` association (on `<Dialog>` in a fragment, or `setInitialFocus` in `configure`) or the default first-focusable fallback. Do not set focus in `onAfterRendering`. It runs synchronously after `dialog.open()` and before UI5 assigns focus, so UI5 overwrites your focus. When the target depends on data, use `provider.on("afterOpen", ...)` instead.
- **Calling `DialogManager.open()` after destruction throws an `Error`.** This guards against late callbacks (delayed promises or queued events) that fire after `Component.exit()` destroys the manager. Guard with a `_destroyed` flag on the controller if a code path can race the exit hook.
- **`dependentTarget` controls model propagation and overlay lifetime:**
    - `"owner"` _(default)_: Attaches to the owner view and inherits its models (`i18n`, OData/JSON).
    - `"control"`: Requires `dockingControl` and inherits its models. Destroying that control (for example, via a list refresh) silently destroys the overlay and leaves a dead provider registered (see [API reference § Content mode](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/guides/modules/dialog.md#content-mode)). If `dockingControl` is omitted, it behaves like `"none"`.
    - `"none"`: Skips `addDependent()` entirely. Call `setModel()` explicitly on the dialog for every model it binds (including `i18n`).
