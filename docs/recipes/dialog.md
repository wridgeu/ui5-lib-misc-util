> [Docs](../README.md) › [Recipes](README.md) › `dialog`

# dialog

`DialogManager` is a component-scoped overlay-lifecycle helper: you configure fragment dialogs once (by fragment name and optional controller name) and open them by key, or pass inline `content` ([content mode](#content-mode)), with a fluent `.on(event, handler)` API for close-event wiring. The demo exercises both cache modes (`destroy` and `reuse`) and a stacked-dialog flow where Escape closes the inner dialog before the outer.

**Demo view:** [`view/Dialog.view.xml`](../../packages/demo-app/webapp/view/Dialog.view.xml) · [`controller/Dialog.controller.ts`](../../packages/demo-app/webapp/controller/Dialog.controller.ts)

**Lib reference:** [dialog](../modules/dialog.md)

## Recipe: declare dialogs once, open by key

Keep configuration out of your open call sites. A plain typed object holds the fragment name, optional controller name, and the event names the dialog will fire on close.

```typescript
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
};
```

See: [`Dialog.controller.ts` lines 14-26](../../packages/demo-app/webapp/controller/Dialog.controller.ts#L14-L26).

## Recipe: open a dialog with data and fluent event handlers

Pass runtime state through `data`, receive close events through `.on(eventName, handler)`. The `cacheMode` on the per-open props picks `destroy` (fresh dialog each open; state starts clean) or `reuse` (dialog instance is cached; state persists across opens).

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id,
		owner: this.getView() as View,
		data: { message: dataToPass, cacheMode, openCount: this.openCount },
		...DIALOGS.SAMPLE,
		cacheMode,
	})
	.on("SAVE", () => {
		this.report(`SAVE (${cacheMode})`, `SAVE event received (${cacheMode} mode)`);
	})
	.on("CANCEL", () => {
		this.report(`CANCEL (${cacheMode})`, `CANCEL event received (${cacheMode} mode)`);
	});
```

See: [`Dialog.controller.ts` lines 95-109](../../packages/demo-app/webapp/controller/Dialog.controller.ts#L95-L109).

## Recipe: stack dialogs and close LIFO on Escape

Opening a second dialog while the first is open stacks them. UI5 closes them LIFO on Escape (inner first, then outer). The demo opens an outer dialog, hooks its `OPEN_INNER` event with `.onPersistent()`, and opens the inner from that hook, so the inner dialog can be reopened as often as needed while the outer dialog is open.

```typescript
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
			});
	});
```

See: [`Dialog.controller.ts` lines 199-218](../../packages/demo-app/webapp/controller/Dialog.controller.ts#L199-L218).

## Recipe: fragment-owned controller subclassing `AbstractDialogController`

When a fragment declares its own `controllerName`, that controller must subclass `AbstractDialogController` from the library. The base enforces the lifecycle hooks DialogManager invokes (`onData`, `onInit`, `onBeforeRendering`, `onAfterRendering`, `onExit`) and provides `getRootControl()` / `fragmentById()` / `fireDialogEvent()` helpers. Fragments without a declared controller run against the owner view's controller.

The [dispatcher recipe in odata](./odata.md) opens a fragment whose controller looks like this:

```typescript
export default class DispatchedMessagesDialogController extends AbstractDialogController {
	public onData(data: object | Context | BaseObject | null): void {
		const dialog = this.getRootControl(Dialog);
		if (!dialog) return;
		dialog.setModel(data as JSONModel, "dispatched");
	}

	public onClose(): void {
		this.getRootControl(Dialog)?.close();
	}
}
```

See: [`controller/dialogs/DispatchedMessagesDialogController.controller.ts`](../../packages/demo-app/webapp/controller/dialogs/DispatchedMessagesDialogController.controller.ts).

## Content mode

When a fragment file plus an `AbstractDialogController` is overkill, pass `content` to `DialogManager.open()` instead of `fragmentName`: a string or a factory returning the controls, which the library wraps in a `sap.m.Dialog` shell (`sap.m.Popover` or `sap.m.ResponsivePopover` via `overlayType`). API reference: [`packages/lib/README.md` § Content mode](../modules/dialog.md#content-mode).

**Demo view:** [`view/DialogProgrammatic.view.xml`](../../packages/demo-app/webapp/view/DialogProgrammatic.view.xml) · [`controller/DialogProgrammatic.controller.ts`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts)

The demo binds its strings as `{i18n>dlgprog.*}` keys; the snippets below show the literal text instead.

### Recipe: trivial confirm with shell buttons

`beginButton` and `endButton` accept a shorthand object; the press handler receives the press event and a `close` helper that calls `provider.close()`, so the caller never needs to capture the provider reference.

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "confirmDelete",
		owner: this.getView() as View,
		content: "Delete this row?",
		title: "Confirm",
		beginButton: {
			text: "Delete",
			type: ButtonType.Reject,
			press: (_event, close) => close(),
		},
		endButton: { text: "Cancel", press: (_event, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onConfirm`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: reuse-mode form with `onData` reset

The factory binds the `Input` to a JSON model held on the controller, so `onData`, which runs on every open, can reset it.

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "editOrder",
		owner: this.getView() as View,
		data: { orderId: "4711" },
		// Runs on the first open only: reuse mode keeps the overlay, and
		// with it this Input, alive between cycles.
		content: () => {
			const input = new Input({ placeholder: "Order id", value: "{/orderId}" });
			const label = new Label({ text: "Order id", labelFor: input });
			input.setModel(this._orderModel);
			return [label, input];
		},
		title: "Edit order",
		cacheMode: "reuse",
		onData: (data) => {
			this._orderModel.setProperty("/orderId", (data as { orderId: string }).orderId);
		},
		beginButton: { text: "Save", press: (_event, close) => close() },
		endButton: { text: "Cancel", press: (_event, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onReuseOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: anchored popover via `dockingControl`

`overlayType: "Popover"` swaps the shell to `sap.m.Popover` and requires `dockingControl`, typically the trigger button. Give it a `title`: the popover's `role="dialog"` takes its accessible name from the header title, and without one screen readers announce an unnamed dialog above an empty header bar.

```typescript
public onPopoverOpen(event: Button$PressEvent): void {
	this.getOwnerComponent()
		.getDialogManager()
		.open({
			id: "rowDetails",
			owner: this.getView() as View,
			dockingControl: event.getSource(),
			content: "Quick info.",
			title: "Row details",
			overlayType: "Popover",
			placement: PlacementType.Bottom,
		});
}
```

See: [`DialogProgrammatic.controller.ts` `onPopoverOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: async (Promise) content awaited before the dialog opens

`open()` awaits the content Promise, so nothing appears until it resolves and the dialog arrives complete: no placeholder swap, no busy state inside the overlay to dismiss. The dead time between click and dialog is the caller's to cover: this demo makes the trigger busy and clears it from `once("afterOpen")`, which settles either way (it rejects when a failed open destroys the provider). The button carries `busyIndicatorDelay="0"` in the view; with `sap.ui.core.Control`'s 1s default, the 800 ms load would finish before the busy state ever rendered.

A rejection shows no dialog at all: `open()` rejects, `DialogManager` logs it and destroys the provider. Catch inside the factory to render a fallback instead.

```typescript
const button = event.getSource();
button.setBusy(true);
const provider = this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "asyncDeepDive",
		owner: this.getView() as View,
		title: "Deep dive (async)",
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

See: [`DialogProgrammatic.controller.ts` `onPromiseOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: `configure(overlay)` plus `onAfterOpen` / `onDestroy`

`configure(overlay)` reaches shell properties the option set does not expose, here `draggable` and `resizable`. `onDestroy` runs after every close because this dialog uses the default destroy mode.

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "configurable",
		owner: this.getView() as View,
		title: "Resizable + draggable",
		content: "configure(overlay) made this dialog draggable and resizable.",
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

See: [`DialogProgrammatic.controller.ts` `onConfigureOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: severity-styled Dialog via `state`

`state` colors the dialog header by severity. It is Dialog-only: the type rejects it on `Popover` and `ResponsivePopover`.

```typescript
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

See: [`DialogProgrammatic.controller.ts` `onStateOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: complex form (multi-field) with required-field validation

The factory builds the `SimpleForm` on the first open and reuse mode keeps it; `onData` resets the values and `valueState` on every open; Submit calls `close()` only when both required fields are filled. No focus or ID wiring is needed: `sap.m.Dialog` focuses the first focusable content element (the Name input) on every open, and the form links each `Label` to the field after it without `labelFor`.

```typescript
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
		title: "Onboard new hire",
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

See: [`DialogProgrammatic.controller.ts` `onComplexFormOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: supply a model through `configure` instead of the content factory

`configure(overlay)` runs after the overlay is added as a dependent but before it opens, so a model set there propagates to content controls whose bindings are still pending. The content factory itself does not need a `setModel` call.

```typescript
const model = new JSONModel({ label: "Widget A", stock: 42 });
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "inheritedModel",
		owner: this.getView() as View,
		title: "Inherited model via configure",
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

See: [`DialogProgrammatic.controller.ts` `onInheritedModelOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts).

### Recipe: an XML fragment as content-mode content

The content factory receives a `scope`. `scope.createId` scopes the fragment's control IDs to the owner view, and `scope.controller` wires the fragment's XML handler expressions (`liveChange=".onXmlContentLiveChange"`) back to the view's controller without a closure. `Fragment.load` returns a Promise, which the provider awaits before building the shell, exactly like a top-level fragment load.

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "xmlFragmentContent",
		owner: this.getView() as View,
		title: "XML fragment as content",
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

Note that `scope.controller` is `undefined` when the owner view has no controller; pass an explicit controller to `Fragment.load` if the fragment's handlers must resolve in that case.

See: [`DialogProgrammatic.controller.ts` `onXmlFragmentOpen`](../../packages/demo-app/webapp/controller/DialogProgrammatic.controller.ts) and [`XmlContentForm.fragment.xml`](../../packages/demo-app/webapp/view/dialogs/XmlContentForm.fragment.xml).

### Recipe: `openPopover` sugar for an anchored popover

`openPopover(dockingControl, content, options?)` is shorthand for `open({ overlayType: "Popover", dockingControl, ... })`. It walks the docking control's parent chain for the owner view and derives the id from the control's local id (`localId--popover`), so neither has to be passed.

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.openPopover(event.getSource(), "Stock is replenished every Monday.", {
		title: "Availability",
		placement: PlacementType.Bottom,
	});
```

Pass `options.owner` when the control is not yet attached to a view, and `options.id` to override the derived key. See the API reference's [`openPopover`](../modules/dialog.md#openpopoverdockingcontrol-content-options) for the full option list.

## Known gotchas

- **Spacing is nobody's default.** A bare `sap.m.Dialog` or `Popover` has zero content padding, so content built in a controller renders flush against the overlay edges and the header/footer separators. Fragments in this demo solve it the usual XML way, by wrapping content in `<VBox class="sapUiSmallMargin">` (see `SampleDialog.fragment.xml`); content mode has no such wrapper, so the library applies `sapUiContentPadding` to the shell instead. Consequences: do not add a margin class to the content on top of it, or the spacing doubles, and for content that should reach the edges (a `List`, a `Table`, an `IconTabBar`) drop the padding in `configure`: `overlay.addStyleClass("sapUiNoContentPadding")`. The `sapUiResponsivePadding--content` class is not an alternative here: `sap.m.Dialog` wires it up but `sap.m.Popover` does not, so it would behave differently per `overlayType`.
- Fragment path is configured via `fragmentBasePath` on the Component's `DialogManager` constructor (`view/dialogs` in this demo). The `fragmentName` on the per-open props is relative to that base, not to the view.
- `cacheMode: "reuse"` keeps state across opens (inputs, scroll, validation markers) by design. `onInit()` runs only on the first open; `onData(data)` runs on every open and is the explicit reset point. Switch to `"destroy"` when recreate-everything semantics fit better than per-field reset discipline.
- Three handler methods cover three lifetimes: `.on()` is single-fire, detached on close. `.once()` is single-fire, returns `Promise<Event>` and rejects on close-without-fire (terminates chaining). `.onPersistent()` survives reuse-mode close cycles and also keeps firing within a single open when an event fires more than once (the stacked-dialog demo's `OPEN_INNER`); in destroy mode the close ends it.
- `.once()` has no built-in timeout. If a dialog never closes and never fires the awaited event the promise stays pending; layer `Promise.race` with a timer when your UX needs a deadline. The library declines to pick a default because the right value is dialog-specific (seconds for confirm, minutes for a worklist).
- Re-registering the same event on the same open layers handlers; the library does not dedupe.
- In `cacheMode: "destroy"`, a second `open()` call against the same dialog `id` while the first open is still in flight (user double-clicks during a slow `Fragment.load`) silently returns the in-flight provider without starting a new load. Disable the trigger until the dialog actually opens, or debounce the click handler if the trigger can fire repeatedly.
- `onClose` on the demo's `AbstractDialogController` subclasses is a UI5-conventional button-press handler bound in the fragment XML, not a lifecycle hook. The manager invokes exactly five hooks: `onData`, `onInit`, `onBeforeRendering`, `onAfterRendering`, `onExit`. Close-path teardown belongs in `onExit`.
- For initial focus, prefer the `initialFocus` association (on `<Dialog>` in a fragment, or `setInitialFocus` in `configure` in content mode) or the auto-fallback to the first focusable element. Do not use `onAfterRendering` for focus calls: it runs synchronously after `dialog.open()` and before UI5's own focus assignment, so the focus you set there gets overwritten. When the target depends on data, wire `provider.on("afterOpen", ...)` instead.
- `DialogManager.open()` after the manager is destroyed throws an `Error`. This protects against late-arriving callbacks (delayed promise resolutions, queued events) that try to open a dialog after `Component.exit()` has already torn the manager down. Guard with an `_destroyed` flag on the controller if your code path can race the exit hook.
- `dependentTarget` controls the dialog's parent in the control hierarchy and therefore which models propagate. The default `"owner"` inherits the owner view's models (`i18n`, OData/JSON, etc.). `"control"` requires `dockingControl` to be passed and inherits its models, but the overlay then shares the control's lifetime: destroying the control (for example a list row rebuilt by a binding refresh) destroys the overlay without notifying the provider and leaves a dead provider registered under that `id` (consequences: [API reference § Content mode](../modules/dialog.md#content-mode)). Close the overlay before a refresh can rebuild the row, or keep the default `"owner"`. If `dockingControl` is omitted the option silently behaves like `"none"`. `"none"` skips `addDependent()` entirely, so view-level models do not propagate and the consumer must `setModel()` explicitly on the dialog for every model the bindings reach for, including `i18n`.
