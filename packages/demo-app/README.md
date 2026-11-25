# ui5.misc.util demo-app

Consumer-notes hub for `ui5.misc.util`. Each section pairs with a module in [`packages/lib/README.md`](../lib/README.md): the lib README carries API reference, installation modes, and design rationale; this README carries named recipes with snippets from the demo views and a link to the file each snippet comes from.

## Table of contents

- [Running the demo](#running-the-demo)
- [Tests](#tests)
- [dialog](#dialog)
- [messaging](#messaging)
- [messageBoxSequencer](#messageboxsequencer)
- [websocket](#websocket)
- [odata](#odata)
- [focus](#focus)
- [actions](#actions)
- [scanner](#scanner)
- [gridvis/dynamicgrid](#gridvisdynamicgrid)
- [gridvis/cellgrid](#gridviscellgrid)
- [gridvis/cellgrid (EWM V4)](#gridviscellgrid-ewm-v4)
- [cellgrid > nesting](#cellgrid--nesting)
- [gridvis/basiccellgrid](#gridvisbasiccellgrid)
- [gridvis/compartmentgrid](#gridviscompartmentgrid)

## Running the demo

Two run modes:

```bash
npm install                   # from the repo root, once
npm run start                 # standalone:  http://localhost:8080/index.html                (OpenUI5)
npm run start:flp --workspace=packages/demo-app   # FLP sandbox: http://localhost:8081/test/flp.html#app-preview  (SAPUI5)
```

The mockserver-backed scenarios (OData V2 and V4 EWM handling-unit services), websocket mocks, and the `ui5-tooling-modules` npm-bundling pipeline are wired into both modes. No external backend needed. For library development against a separately-served demo, see `npm run start:lib` in the root README.

**Standalone** (`npm run start`) uses the project's primary [`ui5.yaml`](ui5.yaml) on OpenUI5 1.140 and serves a vanilla `index.html` that bootstraps the demo Component directly. Fast feedback loop, no shell chrome.

**FLP sandbox** (`npm run start:flp --workspace=packages/demo-app`) uses a sibling [`ui5-flp.yaml`](ui5-flp.yaml) on SAPUI5 1.140 (because OpenUI5 does not ship `sap.ushell`, the Fiori Launchpad runtime) and routes through [`@sap-ux/preview-middleware`](https://www.npmjs.com/package/@sap-ux/preview-middleware), which generates the FLP HTML on the fly. The demo Component runs as a sandbox app under the intent `#app-preview`. This mode validates that the npm-consumed third-party dependencies (`gs1-barcode-parser-mod2`), the OData mock services, and the controls all compose correctly under the FLP routing model that ABAP-deployed apps run in.

Demo view and controller texts live in [`webapp/i18n/i18n.properties`](webapp/i18n/i18n.properties) and are bound as `{i18n>...}` keys or read through the bundle. The snippets below show the literal text where that reads better.

Pages show the native busy indicator, after a 200 ms delay, while a route loads (see `controller/App.controller.ts`), and the Dialog, ODataPromisifier, WebSocketDemo and GridvisCellGridV4 pages announce results that appear outside the user's focus to screen readers through `InvisibleMessage` (`BaseController.announce`). Navigation: the `Overview` landing page tiles route to each demo view. The three OData views (`MessagingOData`, `ODataPromisifier`, `GridvisCellGridV4`) are backed by the fe-mockserver services under `webapp/mockdata/{v2,v4,v4-hu}/`.

---

## Tests

```bash
npm run test:demo             # from the repo root; serves the app on :8082 and runs its QUnit suite
```

The suite lives in [`webapp/test-resources/demo/util/app/`](webapp/test-resources/demo/util/app) and runs through the UI5 Test Starter, the same runner the library uses. It is browsable at `http://localhost:8082/test-resources/demo/util/app/testsuite.qunit.html` once `npm run start:test --workspace=packages/demo-app` is up. The `test-resources/` prefix is required: the Test Starter refuses any suite whose resource name does not start with it, and an application project serves `webapp/` at the server root, so the namespace is spelled out in the folder path.

The suite has one module per controller (`Dialog`, `DialogProgrammatic`, `Messaging`, `MessagingOData`, `MessageBoxSequencer`, `WebSocketDemo`, `ODataPromisifier`, `Focus`, `Scanner`, `ScannerGs1`, `Actions` and the six `Gridvis*` pages), plus `formatter`, `packingActions`, `App` and `Component`. `App` covers the busy indicator that follows route changes, and `Component` covers `exit` (service teardown and the content-density class); both drive the class without launching it.

Scope is deliberately narrow. Controller handlers and formatters are covered here; the `gridvis` controls themselves are covered by the library's own suite, which can render them. There is no OPA5 layer and no component launch, so a test needing a rendered grid belongs in `packages/lib` instead.

A demo-app bug fix ships with a test here. Where a behaviour genuinely cannot be reached without a browser (pointer drag-and-drop against a live mock server, say), the commit message says so explicitly rather than leaving it implied.

Adding a test: drop `<name>.qunit.ts` in `unit/`, register it in `testsuite.qunit.ts`, and mirror the name into the `tests` array in [`test/wdio-qunit.conf.ts`](test/wdio-qunit.conf.ts). Both lists are manual; there is no CLI filter flag.

---

## dialog

`DialogManager` is a component-scoped overlay-lifecycle helper: you configure fragment dialogs once (by fragment name and optional controller name) and open them by key, or pass inline `content` ([content mode](#content-mode)), with a fluent `.on(event, handler)` API for close-event wiring. The demo exercises both cache modes (`destroy` and `reuse`) and a stacked-dialog flow where Escape closes the inner dialog before the outer.

**Demo view:** [`view/Dialog.view.xml`](webapp/view/Dialog.view.xml) · [`controller/Dialog.controller.ts`](webapp/controller/Dialog.controller.ts)

**Lib reference:** [dialog](../lib/README.md#dialog)

### Recipe: declare dialogs once, open by key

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

See: [`Dialog.controller.ts` lines 14-26](webapp/controller/Dialog.controller.ts#L14-L26).

### Recipe: open a dialog with data and fluent event handlers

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

See: [`Dialog.controller.ts` lines 95-109](webapp/controller/Dialog.controller.ts#L95-L109).

### Recipe: stack dialogs and close LIFO on Escape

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

See: [`Dialog.controller.ts` lines 199-218](webapp/controller/Dialog.controller.ts#L199-L218).

### Recipe: fragment-owned controller subclassing `AbstractDialogController`

When a fragment declares its own `controllerName`, that controller must subclass `AbstractDialogController` from the library. The base enforces the lifecycle hooks DialogManager invokes (`onData`, `onInit`, `onBeforeRendering`, `onAfterRendering`, `onExit`) and provides `getRootControl()` / `fragmentById()` / `fireDialogEvent()` helpers. Fragments without a declared controller run against the owner view's controller.

The [dispatcher recipe in odata](#odata) opens a fragment whose controller looks like this:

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

See: [`controller/dialogs/DispatchedMessagesDialogController.controller.ts`](webapp/controller/dialogs/DispatchedMessagesDialogController.controller.ts).

### Content mode

When a fragment file plus an `AbstractDialogController` is overkill, pass `content` to `DialogManager.open()` instead of `fragmentName`: a string or a factory returning the controls, which the library wraps in a `sap.m.Dialog` shell (`sap.m.Popover` or `sap.m.ResponsivePopover` via `overlayType`). API reference: [`packages/lib/README.md` § Content mode](../lib/README.md#content-mode).

**Demo view:** [`view/DialogProgrammatic.view.xml`](webapp/view/DialogProgrammatic.view.xml) · [`controller/DialogProgrammatic.controller.ts`](webapp/controller/DialogProgrammatic.controller.ts)

The demo binds its strings as `{i18n>dlgprog.*}` keys; the snippets below show the literal text instead.

#### Recipe: trivial confirm with shell buttons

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

See: [`DialogProgrammatic.controller.ts` `onConfirm`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: reuse-mode form with `onData` reset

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
			input.setModel(this._orderModel);
			return input;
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

See: [`DialogProgrammatic.controller.ts` `onReuseOpen`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: anchored popover via `dockingControl`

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

See: [`DialogProgrammatic.controller.ts` `onPopoverOpen`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: async (Promise) content awaited before the dialog opens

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

See: [`DialogProgrammatic.controller.ts` `onPromiseOpen`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: `configure(overlay)` plus `onAfterOpen` / `onDestroy`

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

See: [`DialogProgrammatic.controller.ts` `onConfigureOpen`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: severity-styled Dialog via `state`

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

See: [`DialogProgrammatic.controller.ts` `onStateOpen`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: complex form (multi-field) with required-field validation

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

See: [`DialogProgrammatic.controller.ts` `onComplexFormOpen`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: supply a model through `configure` instead of the content factory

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
				text: "{product>label}, stock: {product>stock}",
			}),
		configure: (overlay) => {
			overlay.setModel(model, "product");
		},
		endButton: { text: "Close", press: (_e, close) => close() },
	});
```

See: [`DialogProgrammatic.controller.ts` `onInheritedModelOpen`](webapp/controller/DialogProgrammatic.controller.ts).

#### Recipe: an XML fragment as content-mode content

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

See: [`DialogProgrammatic.controller.ts` `onXmlFragmentOpen`](webapp/controller/DialogProgrammatic.controller.ts) and [`XmlContentForm.fragment.xml`](webapp/view/dialogs/XmlContentForm.fragment.xml).

#### Recipe: `openPopover` sugar for an anchored popover

`openPopover(dockingControl, content, options?)` is shorthand for `open({ overlayType: "Popover", dockingControl, ... })`. It walks the docking control's parent chain for the owner view and derives the id from the control's local id (`localId--popover`), so neither has to be passed.

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.openPopover(event.getSource(), "Stock is replenished every Monday.", {
		title: "Availability",
		placement: PlacementType.Bottom,
	});
```

Pass `options.owner` when the control is not yet attached to a view, and `options.id` to override the derived key. See the lib README's [`openPopover`](../lib/README.md#openpopoverdockingcontrol-content-options) for the full option list.

### Known gotchas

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
- `dependentTarget` controls the dialog's parent in the control hierarchy and therefore which models propagate. The default `"owner"` inherits the owner view's models (`i18n`, OData/JSON, etc.). `"control"` requires `dockingControl` to be passed and inherits its models, but the overlay then shares the control's lifetime: destroying the control (for example a list row rebuilt by a binding refresh) destroys the overlay without notifying the provider and leaves a dead provider registered under that `id` (consequences: [lib README § Content mode](../lib/README.md#content-mode)). Close the overlay before a refresh can rebuild the row, or keep the default `"owner"`. If `dockingControl` is omitted the option silently behaves like `"none"`. `"none"` skips `addDependent()` entirely, so view-level models do not propagate and the consumer must `setModel()` explicitly on the dialog for every model the bindings reach for, including `i18n`.

---

## messaging

`MessageHandler` is a component-scoped facade over UI5's `MessageBox`, `MessageToast`, global `MessageModel`, and `MessageView`. It takes plain strings throughout: consumers resolve i18n themselves (see the `BaseController.showI18n` wrapper recipe in [`packages/lib/README.md` § messaging](../lib/README.md#messaging)). The sync-API demo focuses on the three display modes, the four convenience methods, and the `confirm()` flow.

**Demo view:** [`view/Messaging.view.xml`](webapp/view/Messaging.view.xml) · [`controller/Messaging.controller.ts`](webapp/controller/Messaging.controller.ts)

For the `attachToModel` pipeline, custom dispatchers, custom response headers, and Layer C synthesis see [odata](#odata); those demos exercise the model-driven path.

### Recipe: route a message through `show()` with an explicit display mode

`show()` is the unified entry point. Pass `type` (the `MessageType` enum) and `displayMode` (the library's `MessageDisplayMode` enum) and the handler routes accordingly: `TOAST` through `MessageToast`, `BOX` through `MessageBox`, `POPOVER` as a non-intrusive `Message` in the `MessageModel`.

```typescript
// builderOptions(): { type, displayMode, title? } from the playground model
const { type, ...options } = this.builderOptions();
this.getOwnerComponent()
	.getMessageHandler()
	.show({ type, text, ...options });
```

See: [`Messaging.controller.ts` lines 104-125](webapp/controller/Messaging.controller.ts#L104-L125).

### Recipe: convenience methods per severity

Each severity has a one-liner with a sensible default display mode (`showSuccess`/`showInfo` default to `TOAST`; `showError`/`showWarning` default to `BOX`). Attach the original error to `showError` to get the stack traced to `Log.error` before display.

```typescript
this.getOwnerComponent().getMessageHandler().showSuccess(text);
this.getOwnerComponent()
	.getMessageHandler()
	.showError(text, { error: new Error("Demo error") });
this.getOwnerComponent().getMessageHandler().showWarning(text);
this.getOwnerComponent().getMessageHandler().showInfo(text);
```

See: [`Messaging.controller.ts` lines 127-161](webapp/controller/Messaging.controller.ts#L127-L161).

### Recipe: persistent messages via `addMessage` / `clearMessages`

`addMessage` pushes a `Message` into the global `MessageModel` and tags it with this handler as its `MessageProcessor`. `clearMessages` removes only messages whose processor is this handler; messages produced by other processors (direct `Messaging.addMessages` calls without a processor, OData V2/V4 parsers writing Layer C messages with the model as their processor, other `MessageHandler` instances on sibling components) stay in the model. For surgical removal call `Messaging.removeMessages(specific)`, or `Messaging.removeAllMessages()` for the blunt clear-everything path. Destroying the handler also drops every message scoped to it via UI5's processor-destroy hook. Wire a `MessagePopover` to `getMessageModel()` to surface them; the Fiori footer-indicator pattern is the canonical consumption.

```typescript
this.getOwnerComponent().getMessageHandler().addMessage({
	type: MessageType.Warning,
	text,
});
// ...later
this.getOwnerComponent().getMessageHandler().clearMessages();
```

See: [`Messaging.controller.ts` lines 163-174](webapp/controller/Messaging.controller.ts#L163-L174).

### Recipe: confirm with an index-based `onClose`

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

See: [`Messaging.controller.ts` lines 205-230](webapp/controller/Messaging.controller.ts#L205-L230).

### Known gotchas

- The display-mode XML control binds string keys (`"TOAST"`, `"BOX"`, `"POPOVER"`); the controller maps those to the `MessageDisplayMode` enum before calling `show()`. UI5 enums are runtime strings, so the mapping is a plain `Record<string, MessageDisplayMode>`.
- `showError(text, { error })` writes ``Log.error(`MessageHandler.showError: ${text}`, details, "ui5.misc.util.messaging.MessageHandler")`` _before_ displaying. `Error` instances and strings are forwarded as-is, so the browser console renders an `Error`'s source-mapped stack; other payloads (e.g. an OData rejection object) are JSON-serialized so the log entry shows the structured detail rather than `[object Object]`, falling back to `String(err)`. Drop the `error` property when the text is not derived from an exception.
- For i18n, resolve plain strings yourself and pass them in. The handler never reads an i18n bundle; see the `BaseController.showI18n` wrapper recipe in the lib README.
- The `MessageHandler` is component-scoped, so a categorizer set with `setCategorize` applies to every page. The demo's "custom categorizer" toggle therefore installs it only while the `messaging` route is matched and clears it on any other route and on `onExit`; otherwise it would leak into the OData demos. Views are kept alive by the router, so follow the route, not `onExit`.

---

## messageBoxSequencer

`MessageBoxSequencer` serializes `MessageBox` calls so a second call arriving while a box is open gets queued and shown after the first closes. The demo exercises batched queuing with a template (`Message #index`) and a hardcoded three-message queue.

**Demo view:** [`view/MessageBoxSequencer.view.xml`](webapp/view/MessageBoxSequencer.view.xml) · [`controller/MessageBoxSequencer.controller.ts`](webapp/controller/MessageBoxSequencer.controller.ts)

**Lib reference:** [messageBoxSequencer](../lib/README.md#messageboxsequencer)

### Recipe: queue N messages with a template

`handleMessage(text, options?)` is the only call you need. `getQueueDepth()` returns the number of messages waiting behind the open box; the controller copies it into a `/queueDepth` model field after enqueuing and again from a deferred `onClose` (`buildOptions()`), because `MessageBox` runs `onClose` before the sequencer's `afterClose` dequeues the next message.

```typescript
for (let i = 1; i <= count; i++) {
	seq.handleMessage(template.replaceAll("#index", String(i)), this.buildOptions());
}

this.refreshQueueDepth();
```

See: [`MessageBoxSequencer.controller.ts` lines 94-105](webapp/controller/MessageBoxSequencer.controller.ts#L94-L105).

### Recipe: queue a single templated message

Same API, one call. Useful when the queue is driven by events arriving over time (save-flow warnings, notifications) rather than a batch.

```typescript
const message = template.replaceAll("#index", "1");
const seq = this.getOwnerComponent().getMessageBoxSequencer();

seq.handleMessage(message, this.buildOptions());
this.refreshQueueDepth();
```

See: [`MessageBoxSequencer.controller.ts` lines 112-116](webapp/controller/MessageBoxSequencer.controller.ts#L112-L116).

### Known gotchas

- `handleMessage(text, options?)` accepts the second `MessageBox` options argument, so you can set `icon: MessageBox.Icon.WARNING` and other per-box overrides. Defaults match `MessageBox.show`.
- The sequencer takes plain strings, not i18n keys. Resolve first, pass the resolved string.

---

## websocket

`WebSocketService` is the transport-only Layer 1 (open, send, close, retry, lifecycle events). `WebSocketActionRouter` is the opt-in Layer 2 facade that composes a service and adds action dispatch on top. The demo exercises both against a local mock server provided by [`ui5-middleware-ws-mock`](https://github.com/wridgeu/ui5-middleware-ws-mock), a standalone UI5 custom middleware that mounts WebSocket routes alongside `sap-fe-mockserver`. The middleware provides handler-discovery for WebSocket mocks: per-route handler modules with lifecycle hooks and an action dispatch map. PCP subprotocol negotiation is transparent to handlers. Handler modules under `wsmock/wsdata/` are loaded by the published middleware.

> Demo view: [`webapp/view/WebSocketDemo.view.xml`](webapp/view/WebSocketDemo.view.xml). The view exposes both layers in a single page: raw-transport panel on top (foundational API), divider, action-router panel below (opt-in convenience). A failing-endpoint button drives the retry strategy to exhaustion in a few seconds; a Reconnect button re-attempts the current URL after exhaustion. A retry-status row shows `idle`, `stopped` (closed, no retry pending), the scheduled attempt, or `exhausted`.

**Lib reference:** [websocket](../lib/README.md#websocket). The demo view does not exercise heartbeat / stall detection; see [lib README § Heartbeat / stall detection](../lib/README.md#heartbeat--stall-detection).

### Recipe: register both layers at component scope (recommended pattern for typical apps)

```ts
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

export default class Component extends UIComponent {
	private webSocketService!: WebSocketService;
	private webSocketActionRouter!: WebSocketActionRouter;

	public init(): void {
		super.init();
		// The demo Component passes short retry settings; real apps pass none.
		this.webSocketService = new WebSocketService();
		this.webSocketActionRouter = new WebSocketActionRouter(this.webSocketService);
	}

	public getWebSocketService(): WebSocketService {
		return this.webSocketService;
	}
	public getWebSocketActionRouter(): WebSocketActionRouter {
		return this.webSocketActionRouter;
	}

	public exit(): void {
		// The router detaches from the service, so it goes first.
		this.webSocketActionRouter.destroy();
		this.webSocketService.destroy();
	}
}
```

The library does not dictate this pattern. Alternative shapes that work just as well: instantiate the router per-controller (multiple routers on one connection, each with its own action set), or have a single router dispatch to controls via your own message bus. Pick what fits the app's structure.

### Recipe: action router (typical case)

```ts
/** The mock server's greeting frame (see wsmock/wsdata/notifications.ts). */
const Hello = z.object({ greeting: z.string(), mode: z.string(), at: z.string() });

private _onHello = (hello: z.infer<typeof Hello>): void =>
	this._recordAction("recv", "HELLO", hello);
private _onPong = (data: unknown): void => this._recordAction("recv", "PONG", data);
private _onOrderUpdateAck = (data: unknown): void =>
	this._recordAction("recv", "ORDER_UPDATE_ACK", data);

public onInit(): void {
	this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();
	this.wsRouter.registerAction("HELLO", Hello, this._onHello);
	this.wsRouter.registerAction("PONG", this._onPong);
	this.wsRouter.registerAction("ORDER_UPDATE_ACK", this._onOrderUpdateAck);
}

public onPing(): void {
	this._sendAction("PING", { t: Date.now() });
}

public onOrderUpdate(): void {
	this._sendAction("ORDER_UPDATE", { orderId: "1000001", status: "CONF" });
}

private _sendAction(action: string, data?: unknown): void {
	this.wsRouter.sendAction(action, data);
	this._recordAction("send", action, data);
}
```

`HELLO` registers with a Zod schema between the name and the handler, so its frames are validated and the handler is typed from the schema. `PONG` and `ORDER_UPDATE_ACK` echo whatever the user sent, so they register without one and receive `unknown`. Loading Zod in the app is covered under [Recipe: validating responses with Zod](#recipe-validating-responses-with-zod).

See: [`WebSocketDemo.controller.ts` lines 14-15, 89-106, 290-296, 345-348](webapp/controller/WebSocketDemo.controller.ts#L89-L106).

`registerAction` stores one callback per action name in a Map (re-registering overwrites). `sendAction(action, data?)` writes the same call site whether the underlying socket is PCP or plain; the router translates per mode.

### Recipe: bridging push events to OData bindings

In EWM, the state changes that should refresh the screen (an HU locked, a bin status changed, a putaway task assigned) arrive as PCP push frames. The demo view does not wire this yet; the recipe is in [lib README § Bridging push events to OData bindings](../lib/README.md#bridging-push-events-to-odata-bindings).

### Recipe: raw transport (no router)

```ts
private _onMessage = this._handleMessage.bind(this);

// onInit: every inbound frame, raw. Router dispatch and this listener fire
// independently on the same frame.
this.wsService.attachMessage(this._onMessage);

private _handleMessage(event: WebSocketService$MessageEvent): void {
	const data = event.getParameter("data");
	const pcpFields = event.getParameter("pcpFields");
	this._recordRaw("recv", data, pcpFields);
}

public onSendRaw(): void {
	// ...read payload and pcpFields from the playground model
	try {
		this.wsService.send(payload, pcpFields);
		this._recordRaw("send", payload, pcpFields);
	} catch (err) {
		this.logEvent(`raw send failed: ${(err as Error).message}`);
	}
}
```

See: [`WebSocketDemo.controller.ts` lines 80, 108-111, 136-140, 325-342](webapp/controller/WebSocketDemo.controller.ts#L325-L342). `pcpFields` are dropped on plain WebSockets with a warning.

Both observers can coexist on the same connection: a router-handled `PONG` frame also fires `attachMessage` listeners with the raw body. The router does not interpose on the transport.

### Recipe: failing-endpoint simulator

The wsmock middleware exposes `/ws/notifications-broken`, a route whose handler `terminate()`s immediately on connect. With the demo's reduced retry settings (`{ initialDelay: 300, maxDelay: 1500, maxAttempts: 3, maxJitter: 200 }` passed to `new WebSocketService(...)`), connecting to that endpoint exhausts the retry strategy in ~3-5 seconds and surfaces `retryMaxAttemptsReached`. The Reconnect button in the demo view is enabled in the exhausted state and calls `setupConnection()` on the current URL once more. Exhaustion is sticky: `RetryStrategy` does not reset itself when it fires `maxAttemptsReached`, and the counter re-arms only through `close()` or a connection that stays open for `stabilityThreshold` ms. Against the broken endpoint the Reconnect attempt therefore closes again without scheduling a retry.

```ts
// Demo Component instantiates the service with reduced settings so the
// simulator finishes in a few seconds. Real apps pass no arguments and
// get the production defaults (1s/16s/10/3s).
this.webSocketService = new WebSocketService({
	initialDelay: 300,
	maxDelay: 1500,
	maxAttempts: 3,
	maxJitter: 200,
});
```

### Server-initiated disconnect scenarios

The demo's `notifications` handler exposes two server-initiated disconnect actions so the `WebSocketService.RetryStrategy` can be observed end-to-end:

- **DISCONNECT** sends from the client; the server closes with code 1001. RetryStrategy schedules a reconnect.
- **TERMINATE** hard-kills the socket; the client observes 1006. RetryStrategy schedules a reconnect.

A manual `Disconnect` button on the client closes with code 1000 and bypasses retry.

### Notes

- **PCP frames route via the `action` custom header field (configurable per router via `actionHeader`), plain frames via a flat `{ action, data }` JSON envelope.** This matches the PCP v1.0 spec's intent that applications carry routing metadata in header fields while the body holds the payload. The router's `sendAction` picks the right shape per mode; the middleware's decoder reads `pcpFields[actionHeader]` in PCP mode and JSON-parses the body as `{ action, data }` in plain mode. Handlers do not see the distinction. The plain-mode envelope shape is fixed; if a peer uses a different envelope, drop the router and subscribe to `service.attachMessage` directly.
- **Action names are matched verbatim.** Case, whitespace, and Unicode are all significant. If a peer emits `"ORDER_UPDATE"` and you registered `"order_update"`, the frame falls through to `attachMessage` listeners and is not dispatched. Normalization, if you need it, is your responsibility on both register and decode sides.
- **`registerAction` overwrites by name.** Registering `PING` twice replaces the first handler. `unregisterAction(name)` is the explicit removal path.
- **Destruction order matters.** `router.destroy()` before `service.destroy()`. The router's `destroy` detaches its `message` listener; if the service is destroyed first, the EventProvider tear-down runs while the listener is attached.

---

## odata

Two demo views cover the OData surface. `MessagingOData` exercises `MessageHandler.attachToModel` against V2 and V4 models backed by the fe-mockserver EWM service, plus a custom response header lifted into Messaging, Layer C synthesis, a dispatcher routing into a `DialogManager`-owned fragment, and `ControlMessageProcessor` client-side validation. `ODataPromisifier` exercises the V2 promise-wrapper (`ODataV2ModelPromisifier`) and the V4 helper (`ODataV4ModelHelper`) against the same mock.

**Demo views:** [`view/MessagingOData.view.xml`](webapp/view/MessagingOData.view.xml) · [`controller/MessagingOData.controller.ts`](webapp/controller/MessagingOData.controller.ts) · [`view/ODataPromisifier.view.xml`](webapp/view/ODataPromisifier.view.xml) · [`controller/ODataPromisifier.controller.ts`](webapp/controller/ODataPromisifier.controller.ts)

**Lib reference:** [odata](../lib/README.md#odata) · [`ODataV4ModelHelper`](../lib/README.md#odatav4modelhelper)

### Recipe: attach to a V2 or V4 model with a custom dispatcher

Both V2 and V4 `ODataModel` inherit `MessageProcessor`, so a single `attachToModel` call covers either. The `dispatcher` option replaces the handler's default display path and receives the filtered / deduped `Message[]` for the caller to route freely.

The demo sets `dedupe: false`: a repeated failed PATCH returns the same messages, and with dedupe on they would be suppressed while the previous press's copies are still in the `MessageModel`.

```typescript
const handler = this.getOwnerComponent().getMessageHandler();
handler.attachToModel(this._v2Dispatch, {
	dedupe: false,
	dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
});
handler.attachToModel(this._v4Dispatch, {
	dedupe: false,
	dispatcher: (messages: Message[]) => this._dispatchToDialog(messages),
});

// onExit: the dispatch models are controller-owned, so detach, then destroy.
handler.detachFromModel(this._v4Dispatch);
handler.detachFromModel(this._v2Dispatch);
this._v4Dispatch.destroy();
this._v2Dispatch.destroy();
```

See: [`MessagingOData.controller.ts` lines 125-133, 137-141](webapp/controller/MessagingOData.controller.ts#L125-L133).

### Recipe: lifting a non-standard response header into Messaging

The stock `ODataMessageParser` reads only `sap-message`. To surface a custom header, list it in the V2 model's public `bindableResponseHeaders` setting: the model then stores it at the entity's `__metadata/headers`, readable with `getProperty` after the read succeeds. The demo pushes the entries via `Messaging.updateMessages([], messages)` with `processor` set to the model: that fires `messageChange` on the processor, so `attachToModel`'s display pipeline sees them. (`Messaging.addMessages` would only put them in the `MessageModel`, where the view's `MessagePopover` shows them.) No parser is replaced, so the model's own message handling stays as UI5 ships it. See [lib README § Layers A / B / C](../lib/README.md#layers-a--b--c-where-to-customize-and-how-each-feeds-the-pipeline).

```json
"v2": {
	"dataSource": "ewmV2",
	"type": "sap.ui.model.odata.v2.ODataModel",
	"settings": {
		"useBatch": true,
		"bindableResponseHeaders": ["x-demo-messages"]
	}
}
```

See: [`manifest.json` lines 109-116](webapp/manifest.json#L109-L116).

```typescript
public onV2CustomHeader(): void {
	const v2 = this.getView()!.getModel("v2") as V2ODataModel;
	v2.read(CUSTOM_HEADER_KEY_V2, {
		success: () => {
			const raw = v2.getProperty(
				`${CUSTOM_HEADER_KEY_V2}/__metadata/headers/${CUSTOM_HEADER}`,
			) as string | undefined;
			const messages = headerMessages(raw, v2);
			if (messages.length > 0) Messaging.updateMessages([], messages);
		},
	});
}

/** The `x-demo-messages` header value (a JSON list) as Messages owned by `processor`. */
function headerMessages(raw: string | undefined, processor: V2ODataModel): Message[] {
	if (!raw) return [];
	let entries: unknown;
	try {
		entries = JSON.parse(raw);
	} catch {
		return [];
	}
	if (!Array.isArray(entries)) return [];
	return (entries as IDemoHeaderMessage[]).map(
		(entry) =>
			new Message({
				type: mapSeverity(entry.severity),
				message: entry.text,
				code: entry.code,
				processor,
				persistent: false,
			}),
	);
}
```

See: [`MessagingOData.controller.ts` lines 253-265, 439-459](webapp/controller/MessagingOData.controller.ts#L253-L265).

### Recipe: Layer C synthesis for V2 (200 with embedded error)

V2's `read` `success` callback delivers the parsed payload in `data` (unknown fields stripped) and the raw JSON body in `response.body`. For 200-responses that carry a custom `_customError` sibling, parse the raw body and push a synthesized `Message` with `processor: v2`. The demo pushes with `Messaging.updateMessages([], [message])`, which fires `messageChange` on the model so the entry reaches `attachToModel`'s display pipeline as well as the `MessagePopover`.

```typescript
public onV2LayerC(): void {
    const v2 = this.getView()!.getModel("v2") as V2ODataModel;
    v2.read(LAYER_C_KEY_V2, {
        success: (_oData: unknown, response: { body: string }) => {
            try {
                const parsed = JSON.parse(response.body) as { d?: ILayerCPayload };
                const custom = parsed.d?._customError;
                if (!custom) return;
                Messaging.updateMessages(
                    [],
                    [
                        new Message({
                            type: mapSeverity(custom.severity),
                            message: custom.text,
                            code: custom.code,
                            processor: v2,
                            persistent: false,
                        }),
                    ],
                );
            } catch {
                // Ignore JSON parse failures; only Layer C responses carry
                // the synthesized sibling and the mock wire format is stable.
            }
        },
    });
}
```

See: [`MessagingOData.controller.ts` lines 217-243](webapp/controller/MessagingOData.controller.ts#L217-L243).

### Recipe: Layer C synthesis for V4 (side-channel fetch)

V4's `bindContext().requestObject()` strips the `_customError` sibling before the model surfaces it. A side-channel `fetch()` against the same URL preserves it. The entry is pushed as in the V2 recipe, via `Messaging.updateMessages`.

```typescript
public async onV4LayerC(): Promise<void> {
    const v4 = this.getView()!.getModel("v4") as V4ODataModel;
    const handler = this.getOwnerComponent().getMessageHandler();
    try {
        const url = v4.getServiceUrl() + LAYER_C_URL_V4;
        const response = await fetch(url, { headers: { Accept: "application/json" } });
        const body = (await response.json()) as ILayerCPayload;
        const custom = body?._customError;
        if (!custom) return;
        Messaging.updateMessages(
            [],
            [
                new Message({
                    type: mapSeverity(custom.severity),
                    message: custom.text,
                    code: custom.code,
                    processor: v4,
                    persistent: false,
                }),
            ],
        );
    } catch (err) {
        const bundle = await this.getResourceBundle();
        handler.showError(bundle.getText("messagingOData.layerCFailed") ?? "", { error: err });
    }
}
```

See: [`MessagingOData.controller.ts` lines 312-337](webapp/controller/MessagingOData.controller.ts#L312-L337).

### Recipe: dispatcher into a `DialogManager`-owned fragment

The `dispatcher` callback batches messages into a local `JSONModel` and opens a DialogManager-backed fragment. The synchronous `_dispatchedDialogOpen` guard plus the live-bound `JSONModel` collapse bursts of calls into one dialog open: later batches append rows to the dialog that is already showing.

```typescript
private _dispatchToDialog(messages: Message[]): void {
    const current = this._dispatchedModel.getProperty("/messages") as IDispatchedEntry[];
    const entries = messages.map((m) => ({
        message: m.getMessage(),
        code: m.getCode(),
        severity: m.getType(),
    }));
    this._dispatchedModel.setProperty("/messages", [...current, ...entries]);
    this._openDispatchedDialog();
}

private _openDispatchedDialog(): void {
    if (this._dispatchedDialogOpen) return;
    this._dispatchedDialogOpen = true;
    this.getOwnerComponent()
        .getDialogManager()
        .open({
            id: "dispatchedMessages",
            owner: this.getView() as View,
            data: this._dispatchedModel,
            fragmentName: "DispatchedMessagesDialog",
            controllerName: "DispatchedMessagesDialogController",
            cacheMode: "destroy",
        })
        .on("afterClose", () => {
            this._dispatchedDialogOpen = false;
            this._dispatchedModel.setProperty("/messages", []);
        });
}
```

See: [`MessagingOData.controller.ts` lines 376-404](webapp/controller/MessagingOData.controller.ts#L376-L404). Fragment: [`view/dialogs/DispatchedMessagesDialog.fragment.xml`](webapp/view/dialogs/DispatchedMessagesDialog.fragment.xml).

### Recipe: promisified V2 CRUD

`ODataV2ModelPromisifier` wraps the callback-based V2 model into Promise-returning methods. The component owns the service; the controller caches a reference at `onInit` and runs each operation through a shared `_run(label, invoke)` helper that times and logs the result.

```typescript
private _odata!: ODataV2ModelPromisifier;

public onInit(): void {
    this._odata = this.getOwnerComponent().getODataService();
}

/** The V2 key path of a demo order, built by the model's `createKey`. */
private _orderKey(order: string): string {
    return this._odata.createKey("/WarehouseOrderSet", { Warehouse: "1710", WarehouseOrder: order });
}

public async onV2Read(): Promise<void> {
    await this._run("read", () =>
        this._odata.read(this._orderKey(DEMO_ORDER), { parse: WarehouseOrder }));
}
public async onV2ReadExpand(): Promise<void> {
    await this._run("read+expand", () =>
        this._odata.read(this._orderKey(DEMO_ORDER), { urlParameters: { $expand: "to_WarehouseTask" } }));
}
public async onV2Create(): Promise<void> {
    await this._run("create", () => this._odata.create("/WarehouseOrderSet", { /* ... */ }));
}
public async onV2Update(): Promise<void> {
    await this._run("update", () => this._odata.update(this._orderKey(DEMO_CREATED_ORDER), { TotalWeight: "2.000" }));
}
public async onV2Remove(): Promise<void> {
    await this._run("remove", () => this._odata.remove(this._orderKey(DEMO_CREATED_ORDER)));
}
```

See: [`ODataPromisifier.controller.ts` lines 71-75, 86-92, 94-107, 109-113, 125-127, 278-284](webapp/controller/ODataPromisifier.controller.ts#L71-L75).

### Recipe: validating responses with Zod

The plain read passes a Zod schema as `parse`. The promisifier validates the response before resolving and infers the result type from the schema; a mismatch rejects with `SchemaValidationError` and lands in the same `_run` error path as a backend failure. `z.looseObject` keeps the properties the schema does not name, so the result pane still shows the whole entity.

```typescript
import { z } from "zod";

/** The V2 and V4 order fields the demo relies on; other properties pass through. */
const WarehouseOrder = z.looseObject({
	Warehouse: z.string(),
	WarehouseOrder: z.string(),
	WarehouseOrderStatus: z.string(),
});
```

The library itself takes no validator dependency; it depends only on the types-only `@standard-schema/spec`. Zod is the app's dependency (`packages/demo-app/package.json`), and UI5 can only load an npm package once it is turned into a UI5 module: [`ui5-tooling-modules`](https://www.npmjs.com/package/ui5-tooling-modules) does that, as middleware for `ui5 serve` and as a task for `ui5 build`. The demo's [`ui5.yaml`](ui5.yaml) already configures both for `gs1-barcode-parser-mod2`, so `import { z } from "zod"` works with no further setup. Valibot, ArkType, and any other Standard Schema validator load the same way.

See: [`ODataPromisifier.controller.ts` lines 23-28](webapp/controller/ODataPromisifier.controller.ts#L23-L28).

### Recipe: promisified V2 `callFunction` with a parent-LOCK rejection

The demo chains Lock, Unlock, and Confirm function imports. The "locked" variant calls `ConfirmWarehouseTaskProduct` against a task under a LOCK'ed order and expects the rejection to carry the SAP error envelope.

```typescript
public async onV2Lock(): Promise<void> {
    await this._run("LockWarehouseOrder", () =>
        this._odata.callFunction("/LockWarehouseOrder", {
            httpMethod: HTTPMethod.POST,
            urlParameters: { Warehouse: "1710", WarehouseOrder: "1000001" },
        }),
    );
}
public async onV2ConfirmLocked(): Promise<void> {
    await this._run("ConfirmWarehouseTaskProduct (locked)", () =>
        this._odata.callFunction("/ConfirmWarehouseTaskProduct", {
            httpMethod: HTTPMethod.POST,
            urlParameters: {
                Warehouse: "1710",
                WarehouseTask: "2000010",
                ActualQuantity: "1.000",
                UnitOfMeasure: "PC",
            },
        }),
    );
}
```

See: [`ODataPromisifier.controller.ts` lines 135-143, 167-179](webapp/controller/ODataPromisifier.controller.ts#L135-L143).

### Recipe: V4 read with a composite key and `parse`

`ODataV4ModelHelper` is component-scoped like the V2 promisifier: `Component.init()` creates it from the `v4` model and `exit()` destroys it, and the controller caches it at `onInit` (`this._odataV4 = this.getOwnerComponent().getODataV4Helper()`). The V4 handlers reuse the same `_run(label, invoke)` helper as the V2 ones.

`requestObject` takes the entity set and its complete key as an `EntityTarget`; the helper builds the key predicate from `$metadata`, so nothing is quoted by hand. `parameters` are binding parameters, here a `$select`. `parse` reuses the `WarehouseOrder` schema from the V2 read; both services name the fields the same. The parse-failure variant extends the schema to demand `LOCK`, so the read itself succeeds and the result is rejected with `SchemaValidationError`.

```typescript
/** Schema namespace of the V4 service, for the qualified name in _confirmTask. */
const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";
const V4_ORDER = {
	entitySet: "WarehouseOrder",
	key: { Warehouse: "1710", WarehouseOrder: "1000001" },
};
const V4_ORDER_SELECT = { $select: "Warehouse,WarehouseOrder,WarehouseOrderStatus" };

public async onV4Read(): Promise<void> {
	await this._run("V4 requestObject", () =>
		this._odataV4.requestObject(V4_ORDER, { parameters: V4_ORDER_SELECT, parse: WarehouseOrder }),
	);
}

public async onV4ReadMissing(): Promise<void> {
	await this._run("V4 requestObject (missing)", () =>
		this._odataV4.requestObject(
			{ entitySet: "WarehouseOrder", key: { Warehouse: "1710", WarehouseOrder: "1000999" } },
			{ parameters: V4_ORDER_SELECT, parse: WarehouseOrder },
		),
	);
}

public async onV4ParseFailure(): Promise<void> {
	await this._run("V4 requestObject (parse failure)", () =>
		this._odataV4.requestObject(V4_ORDER, {
			parameters: V4_ORDER_SELECT,
			parse: WarehouseOrder.extend({ WarehouseOrderStatus: z.literal("LOCK") }),
		}),
	);
}
```

In the browser, "Read order" resolves with the three selected properties plus `@odata.context` and `@odata.metadataEtag`. "Read order 1000999" rejects with "Warehouse order 1000999 not found", and the V4 model has already put `EWM/404/001` into Messaging. The parse-failure button rejects with `requestObject WarehouseOrder: response failed schema validation: Invalid input: expected "LOCK"`.

See: [`ODataPromisifier.controller.ts` lines 15-21, 181-203](webapp/controller/ODataPromisifier.controller.ts#L15-L21).

### Recipe: V4 list with a filter

`requestList` reads a collection once and resolves plain row objects. `parse` receives the whole array, so a schema would be `z.array(Row)`; the demo uses a function parser, which returns the value or throws. Filters and sorters need `operationMode: "Server"`, which the demo's `v4` model sets in `manifest.json`; without it UI5 throws "Unsupported operation mode". Without `length` the read is unbounded, not capped at the model's size limit of 100; this demo passes `length: 2`.

```typescript
/** A function parser: returns the value or throws, here to demand a collection. */
function requireArray(value: unknown): unknown[] {
	if (!Array.isArray(value)) throw new Error("Expected a list of tasks");
	return value;
}

public async onV4ListTasks(): Promise<void> {
	await this._run("V4 requestList", () =>
		this._odataV4.requestList("/WarehouseTask", {
			filters: new Filter("WarehouseOrder", FilterOperator.EQ, "1000002"),
			sorters: new Sorter("WarehouseTask", true),
			length: 2,
			parameters: { $select: "Warehouse,WarehouseTask,WarehouseOrder,WarehouseTaskStatus" },
			parse: requireArray,
		}),
	);
}
```

See: [`ODataPromisifier.controller.ts` lines 38-42, 215-225](webapp/controller/ODataPromisifier.controller.ts#L38-L42).

### Recipe: V4 bound action with key and parameters

This recipe passes the namespace-qualified name (`NS + "." + Name`, from the `<Schema Namespace>` in `$metadata`); the plain name works too, as the Lock/Unlock recipe shows. `entity` addresses the bound entity, and `parameters` carries the action parameters, kept apart from the key. The helper builds the key predicate, appends `(...)` and binds `/WarehouseTask(<key>)/` + the qualified name. The same `_confirmTask` helper serves the batch recipe below, which is why it takes an optional `groupId`.

```typescript
/** The V4 `WarehouseTask` fields the demo relies on; other properties pass through. */
const V4Task = z.looseObject({
	Warehouse: z.string(),
	WarehouseTask: z.string(),
	WarehouseOrder: z.string(),
	WarehouseTaskStatus: z.string(),
});

public async onV4Confirm(): Promise<void> {
	await this._run("V4 ConfirmWarehouseTaskProduct", () => this._confirmTask("2000001"));
}

private _confirmTask(task: string, groupId?: string): Promise<z.infer<typeof V4Task>> {
	return this._odataV4.invoke(NS + ".ConfirmWarehouseTaskProduct", {
		entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: task } },
		parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" },
		groupId,
		parse: V4Task,
	});
}
```

The action returns the task, so the result is the task object itself, with `WarehouseTaskStatus: "CONF"`. How to read the qualified name from `$metadata` is in the [lib README § Reading `$metadata` for operation names](../lib/README.md#reading-metadata-for-operation-names).

See: [`ODataPromisifier.controller.ts` lines 30-36, 253-255, 269-276](webapp/controller/ODataPromisifier.controller.ts#L269-L276).

### Recipe: V4 Lock/Unlock chain

Lock and Unlock are bound actions on `WarehouseOrder` that return the order, so `parse: WarehouseOrder` applies to their result directly. They pass plain names: the helper finds the one operation of that name bound to `WarehouseOrder` in the loaded `$metadata`, and a typo rejects before any request.

```typescript
public async onV4Lock(): Promise<void> {
	await this._run("V4 LockWarehouseOrder", () =>
		this._odataV4.invoke("LockWarehouseOrder", { entity: V4_ORDER, parse: WarehouseOrder }),
	);
}

public async onV4Unlock(): Promise<void> {
	await this._run("V4 UnlockWarehouseOrder", () =>
		this._odataV4.invoke("UnlockWarehouseOrder", { entity: V4_ORDER, parse: WarehouseOrder }),
	);
}
```

Run Lock, then "Confirm task 2000001": the task belongs to order 1000001, so the confirm rejects with "Cannot confirm tasks of locked order 1000001". Messaging then holds `EWM/LOCK/001` (Error) plus its two details, `EWM/LOCK/002` (Error) and `EWM/LOCK/003` (Warning). Unlock sets the order back to `OPEN`.

See: [`ODataPromisifier.controller.ts` lines 241-251](webapp/controller/ODataPromisifier.controller.ts#L241-L251).

### Recipe: V4 batch with `AggregateError`

Start the `invoke` calls on an application group (`confirmBatch`), then `await submitBatch` of that group. `submitBatch` waits until each pending helper invoke has queued its request, sends one `$batch`, and rejects with an `AggregateError` of the failed calls. The calls are not awaited before the submit: a call on an application group settles only after the group is submitted.

```typescript
public async onV4ConfirmBatch(): Promise<void> {
	await this._run("V4 submitBatch confirmBatch", async () => {
		// 2000011 belongs to the locked order 1000091, so the changeset fails.
		const calls = [
			this._confirmTask("2000003", "confirmBatch"),
			this._confirmTask("2000011", "confirmBatch"),
		];
		await this._odataV4.submitBatch("confirmBatch");
		return Promise.all(calls);
	});
}
```

On the first click after a reload, the network tab shows the V4 `$metadata` GET and then a single `$batch` whose one changeset holds both POSTs. Task 2000011 belongs to the locked order 1000091, so the mock fails the whole changeset with one 400 `EWM/LOCK/001`: both calls reject with "Cannot confirm tasks of locked order 1000091", and `submitBatch` rejects with `ODataV4ModelHelper.submitBatch: 2 of 2 calls in group confirmBatch failed`, whose `.errors` holds both errors. `Promise.all(calls)` never runs; `submitBatch` has already attached handlers to the call promises, so there is no unhandled rejection. The mock does not roll back: a later "List tasks" shows 2000003 as `CONF`.

The batch semantics (who is aggregated, inherited groups, the deadlock to avoid) are in the [lib README § Batch pattern](../lib/README.md#batch-pattern).

See: [`ODataPromisifier.controller.ts` lines 257-267](webapp/controller/ODataPromisifier.controller.ts#L257-L267).

### Known gotchas

- **The V4 mock does not roll back a failed changeset.** In the batch recipe both calls reject, yet task 2000003 stays `CONF`. A real backend rolls back the whole changeset.
- **The V4 mock ignores action parameters.** `ActualQuantity` and `UnitOfMeasure` do not change the mock's answer. To check them, look at the POST body in the network tab (`{"ActualQuantity":"1.000","UnitOfMeasure":"PC"}`).
- **Mock state persists until the server restarts.** Lock, Confirm and the batch change the mock's data on the server; reloading the page does not reset it. Restart `npm start` (or `npm run start:test`) to start over.
- **Backend errors show one dialog.** The component attaches `MessageHandler` to the `v2` and `v4` models, so a backend failure is already shown from Messaging; `_run` skips its own `showError` for it (V4: an HTTP `status`; V2: a non-zero `statusCode`; a batch whose failed calls are all backend errors). The [lib README § Which errors are already in Messaging](../lib/README.md#which-errors-are-already-in-messaging) lists the V4 cases.
- V4 has no equivalent of the V2 model's `bindableResponseHeaders`. Custom messages in V4 use the side-channel fetch pattern (Layer C recipe above).
- **`Messaging.addMessages` does not fire `messageChange`; `Messaging.updateMessages` does.** Entries pushed with `addMessages` reach the `MessageModel` and a bound `MessagePopover`, but `attachToModel`'s `filter` / `transform` / `dispatcher` never see them. The demo's custom-header handler and both Layer C handlers push with `updateMessages([], messages)` for that reason.
- `bindableResponseHeaders` matches header names in lowercase, and the model stores them lowercased under `__metadata/headers`.
- `ControlMessageProcessor` client-side validation needs `sap.ui5.handleValidation: true` in `manifest.json` (registers the component's views with UI5's Messaging service so bound-input type failures produce `Message` entries in the global `MessageModel`). That alone is enough for a `MessagePopover` bound to `message>/` to show them (the demo's pattern). To instead route validation messages through `MessageHandler`'s display pipeline (BOX / TOAST / dispatcher), also call `handler.attachToModel(new ControlMessageProcessor(), { ... })`.

---

## focus

`FocusHandler` is controller-scoped, like `ActionState` (every other module is component-scoped). It solves the "focus target doesn't exist yet" timing gap with two mechanisms: render deferral via an `onAfterRendering` one-shot, and an explicit `{ delay: ms }` for environment-level timing (virtual keyboards, HID warm-up, CSS transitions).

**Demo view:** [`view/Focus.view.xml`](webapp/view/Focus.view.xml) · [`controller/Focus.controller.ts`](webapp/controller/Focus.controller.ts)

**Lib reference:** [focus](../lib/README.md#focus)

### Recipe: controller-scoped lifecycle

Instantiate in `onInit`, destroy in `onExit`. This module does not live on the Component because focus state belongs to the owning view's lifecycle, not the app's.

```typescript
public onInit(): void {
    this.focusHandler = new FocusHandler(this.getView() as View);
    // ...
}

public onExit(): void {
    this.timers.forEach((id) => window.clearTimeout(id));
    this.focusHandler.destroy();
}
```

See: [`Focus.controller.ts` lines 34-35, 212-215](webapp/controller/Focus.controller.ts#L34-L35).

### Recipe: queued focus with last-wins semantics

`set(target, options?)` queues focus to the end of the current tick. Two `set()` calls in the same tick collapse to the last one. `{ delay: ms }` shifts the flush by N milliseconds for environment-timing scenarios.

```typescript
this.focusHandler.set(target, { delay: delayMs });
```

See: [`Focus.controller.ts` lines 107-117](webapp/controller/Focus.controller.ts#L107-L117).

### Recipe: force immediate focus, preempting pending queue

`force(target)` bypasses the queue and applies focus synchronously. A pending `set()` timer is cleared before `force()` runs.

```typescript
this.focusHandler.set("input1", { delay: 1000 });
this.focusHandler.force("input2"); // wins; input1 timer is cleared
```

See: [`Focus.controller.ts` lines 133-139](webapp/controller/Focus.controller.ts#L133-L139).

### Recipe: observe focus via `onfocusin` delegate

The demo captures every focus change via an `addEventDelegate` with `onfocusin` and reports the current focus via `Element.getActiveElement()` (UI5 1.119+), which avoids touching the `jQuery.Event`-typed `srcControl` augmentation the UI5 types do not model.

```typescript
this.getView()!.addEventDelegate({
    onfocusin: () => { this.onFocusChange(); },
});

private onFocusChange(): void {
    const model = this.playground();
    const active = Element.getActiveElement();
    if (active) {
        const label = Focus.describeFocus(
            active.getId(),
            active instanceof Button ? active.getText() : undefined,
            this.text("focus.otherControl"),
        );
        model.setProperty("/currentlyFocused", label);
        // ...
    }
}
```

See: [`Focus.controller.ts` lines 52-56, 89-105](webapp/controller/Focus.controller.ts#L52-L56).

### Known gotchas

- `FocusHandler` is **controller-scoped** (constructed with `this.getView()`), not component-scoped. Each view that wants queued focus instantiates its own. This is intentional: focus state is view-local.
- `set(target, { delay: 0 })` is equivalent to `set(target)`; both schedule `setTimeout(fn, 0)` and flush at end of tick. The delay option exists to shift the flush, not to enable/disable the queue.
- Use `Element.getActiveElement()` (available since UI5 1.119) to read the current focused element. The `srcControl` augmentation on pseudo-events is runtime-only and not in the types.

---

## actions

`ActionState` computes button availability from the screen's state and runs every trigger through one entry point, `execute()`. The demo is a packing station: open a handling unit (HU), pack items, weigh crates, close the HU, print a label. Its buttons follow the packaging type, the delivery type and whether the station has a printer, and nothing in the controller sets `enabled`. The full pattern (diagrams, anti-patterns) is in [Derived Action State](../../docs/patterns/derived-action-state.md). New to the terms (state, rule, availability, step, `execute()`)? Start with its [Glossary](../../docs/patterns/derived-action-state.md#glossary).

**Demo view:** [`view/Actions.view.xml`](webapp/view/Actions.view.xml) · [`controller/Actions.controller.ts`](webapp/controller/Actions.controller.ts) · [`model/packingActions.ts`](webapp/model/packingActions.ts)

**Lib reference:** [actions](../lib/README.md#actions)

### Recipe: rules and state updates in a file without UI5 controls

Keep the state type, the step table, the rules and the state updates in one module that imports nothing from UI5 except the library. The controller wires it up, and a unit test checks it as decision tables. `inStep(action, reason)` turns the step table into a rule: enabled when the current step accepts the action, otherwise disabled with `reason`.

```typescript
export const packingMachine: StateMachine<PackingStep, PackingAction> = {
	noHu: { openHu: "packing" },
	packing: { packItem: "packing", weighHu: "packing", closeHu: "closed" },
	closed: { openHu: "packing", printLabel: "closed" },
};

function inStep(action: PackingAction, reason: string): Rule<PackingState> {
	return (s) => (can(packingMachine, s.step, action) ? enabled() : disabled(reason));
}
```

See: [`packingActions.ts` lines 37-45](webapp/model/packingActions.ts#L37-L45).

### Recipe: controller-scoped lifecycle, one `onAction` for every button

Create the `ActionState` in `onInit`, set its model as `actions`, and destroy it in `onExit`. Every button and shortcut ends in `onAction` with its id (see the shortcut recipe below).

```typescript
public onInit(): void {
	this.packing = new JSONModel({ ...initialPackingState });
	this.actions = new ActionState({
		state: this.state(),
		rules: packingRules,
		explainWhenDisabled,
		handlers: {
			openHu: () => this.run("openHu"),
			// ...
		},
		getText: (key) => this.text(key),
	});
	const view = this.getView()!;
	view.setModel(this.packing, "packing");
	view.setModel(this.actions.getModel(), "actions");
	void this.getResourceBundle().then((bundle) => {
		this.bundle = bundle;
		this.actions.refresh();
	});
}

public onExit(): void {
	this.timers.forEach((id) => window.clearTimeout(id));
	this.actions.destroy();
}

public async onAction(action: PackingAction): Promise<void> {
	const result = await this.actions.execute(action);
	// Read right after the await: the next queued action starts only after this line.
	const message = this.actions.getModel().getProperty("/message") as string;
	if (!message) return;
	this.announce(
		message,
		result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
	);
}
```

See: [`Actions.controller.ts` lines 30-72](webapp/controller/Actions.controller.ts#L30-L72).

### Recipe: handlers change data, availability follows

A handler never touches availability. It changes the domain data and passes the new state to `setState`. Here the state is simply the `packing` model's data, so passing it on is one line.

```typescript
private async run(action: PackingAction): Promise<void> {
	await this.wait(LATENCY_MS);
	const state = this.state();
	this.packing.setData({ ...state, ...applyPackingAction(action, state) });
	this.sync();
	if (action === "printLabel")
		this.actions.setMessage(this.text("actions.labelPrinted"), "Success");
}

private sync(): void {
	this.actions.setState(this.state());
}
```

See: [`Actions.controller.ts` lines 93-105](webapp/controller/Actions.controller.ts#L93-L105).

### Recipe: bind enabled, visible, busy and the reason

`/messageType` gives the strip its colour: `Warning` for a disabled reason, `Error` for a failed handler, or whatever `setMessage(text, type)` passed (the demo reports the printed label as `Success`).

```xml
<MessageStrip
	text="{actions>/message}"
	visible="{= !!${actions>/message} }"
	type="{actions>/messageType}"
	showIcon="true"
	class="sapUiSmallMarginBottom" />

<Button text="{i18n>actions.printLabel}" press="cmd:PrintLabel"
	enabled="{actions>/printLabel/enabled}" visible="{actions>/printLabel/visible}"
	tooltip="{actions>/printLabel/reason}"
	busy="{= ${actions>/running} === 'printLabel' }" busyIndicatorDelay="0" />
<Button text="{i18n>actions.closeHu}" type="Emphasized" press="cmd:CloseHu"
	enabled="{actions>/closeHu/enabled}" tooltip="{actions>/closeHu/reason}"
	busy="{= ${actions>/running} === 'closeHu' }" busyIndicatorDelay="0" />
```

See: [`Actions.view.xml` lines 27-32](webapp/view/Actions.view.xml#L27-L32) and [111-117](webapp/view/Actions.view.xml#L111-L117).

### Recipe: buttons and shortcuts through one `CommandExecution`

`CommandExecution` maps a command to an event, and the manifest gives each command a shortcut. A button with `press="cmd:CloseHu"` fires the same command, so a button and its key share one wiring, and hovering an enabled button shows its key ("Ctrl+Enter", after the reason when there is one). The `CommandExecution` stays enabled while the action is disabled, so a blocked shortcut reaches `execute()` and shows the reason. Only Print label binds `visible`: a hidden action's shortcut must not exist, so Ctrl+P falls through to the browser on a station without a printer. Close HU and Print label disable their `CommandExecution` while their own action runs, the keyboard counterpart of `busy` on their buttons: `busy` blocks only presses on the button itself, so without it a second Ctrl+P would queue and print a second label. A disabled `CommandExecution` still swallows its key, so the browser's print dialog stays closed.

```json
"commands": {
	"OpenHu": { "shortcut": "Shift+F7" },
	"PackItem": { "shortcut": "F8" },
	"WeighHu": { "shortcut": "F9" },
	"CloseHu": { "shortcut": "Ctrl+Enter" },
	"PrintLabel": { "shortcut": "Ctrl+P" }
},
```

```xml
<dependents>
	<core:CommandExecution command="OpenHu" execute=".onAction('openHu')" />
	<core:CommandExecution command="PackItem" execute=".onAction('packItem')" />
	<core:CommandExecution command="WeighHu" execute=".onAction('weighHu')" />
	<core:CommandExecution command="CloseHu" execute=".onAction('closeHu')"
		enabled="{= ${actions>/running} !== 'closeHu' }" />
	<core:CommandExecution command="PrintLabel" execute=".onAction('printLabel')"
		enabled="{= ${actions>/running} !== 'printLabel' }"
		visible="{actions>/printLabel/visible}" />
</dependents>
```

See: [`manifest.json` `sap.ui5/commands`](webapp/manifest.json) and [`Actions.view.xml` lines 5-15](webapp/view/Actions.view.xml#L5-L15).

### Known gotchas

- **Close HU never goes grey.** It is listed in `explainWhenDisabled`, so it stays pressable, and a press writes the missing precondition to the MessageStrip. That is intended for finalizing actions. The Availability panel shows the reason before you press.
- **A second Pack item press while one runs is queued.** It is decided on the state the first one left. A second "Pack item" on the last open item reports "All items of this delivery are packed." instead of packing an item that does not exist.
- **Busy is only on Close HU and Print label.** It blocks taps on that button, and keys while the button has focus; a shortcut pressed elsewhere still queues. Pack item queues on purpose. A repeated Close HU (a second tap queued behind Pack item, or Ctrl+Enter twice) is decided on the closed step and reports "Open an HU first.": the rule stops the repeat, not busy ([why](../../docs/patterns/derived-action-state.md#quick-start)).
- **Unticking the printer hides Print label**; temporary conditions disable with a reason instead.
- **Every reason is an i18n key** under `actions.reason.*`.

---

## scanner

**Demo view:** [`view/Scanner.view.xml`](webapp/view/Scanner.view.xml) · [`controller/Scanner.controller.ts`](webapp/controller/Scanner.controller.ts)

**Lib reference:** [scanner](../lib/README.md#scanner)

> **Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first.** It is the SAP-standard go-to control for barcode scanning and is the right default for most apps. `ScannerInput` is _not_ a barcode detector: it does no camera, image, or hardware decoding. It is a plain input field for HID-keyboard scanners (e.g. Zebra USB/Bluetooth devices) that emit the scanned value followed by Enter. Reach for it only when the standard control does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.

### Recipe: minimal pass-through ScannerInput

The simplest form. Any scanned or typed value followed by Enter fires a `submit` event with `{ value, rawValue }`:

```xml
<scanner:ScannerInput id="passThroughInput" width="100%" placeholder="Scan or type, then Enter" submit=".onSubmit" />
```

Controller side:

```typescript
public onSubmit(event: ScannerInput$SubmitEvent): void {
	const source = event.getSource() as ScannerInput;
	const entry: SubmitLogEntry = {
		timestamp: new Date().toLocaleTimeString(),
		controlId: source.getId().split("--").pop() ?? source.getId(),
		rawValue: event.getParameter("rawValue") ?? "",
		value: event.getParameter("value") ?? "",
	};
	const model = this.getView()!.getModel("scannerLog") as JSONModel;
	const current = (model.getProperty("/entries") as SubmitLogEntry[]) ?? [];
	// Arrays go through setProperty: setData(..., true) cannot shrink them.
	model.setProperty("/entries", [entry, ...current]);
}
```

`rawValue` equals `value` when no parser is configured.

See: [`Scanner.controller.ts` lines 79-91](webapp/controller/Scanner.controller.ts#L79-L91).

### Recipe: parser callback for value normalization

Attach a `parser` function; its return value replaces the control's value before `submit` fires. The scanner exposes the original scan as `rawValue` in the event payload:

```xml
<scanner:ScannerInput id="digitsOnlyInput" width="100%" placeholder="e.g. abc123def -&gt; 123" parser=".onParseDigits" submit=".onSubmit" />
```

```typescript
const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

public onParseDigits(rawValue: string): string {
    return digitsOnly(rawValue);
}
```

See: [`Scanner.controller.ts` lines 16, 43-45](webapp/controller/Scanner.controller.ts#L16).

### Recipe: clearOnSubmit for rapid repeat-scan workflows

Set `clearOnSubmit="true"` so the field empties after each submit. The attached listener observes the submitted value via `event.getParameter("value")`:

```xml
<scanner:ScannerInput id="clearInput" width="100%" placeholder="Scan, submit, repeat" clearOnSubmit="true" submit=".onSubmit" />
```

See: [`Scanner.view.xml`](webapp/view/Scanner.view.xml).

### Recipe: subclass override for a domain-named control

When the same transformation is applied across many views, subclass once instead of wiring the property every time. The demo-app ships a minimal `TrimmedInput` that overrides `parse()` to strip surrounding whitespace:

```typescript
import ScannerInput from "ui5/misc/util/scanner/ScannerInput";
import ScannerInputRenderer from "ui5/misc/util/scanner/ScannerInputRenderer";

export default class TrimmedInput extends ScannerInput {
	static readonly renderer = ScannerInputRenderer;

	override parse(rawValue: string): string {
		return rawValue.trim();
	}
}
```

Use it in XML views through a custom namespace pointing at your control folder, just like any library control.

See: [`TrimmedInput.ts`](webapp/control/TrimmedInput.ts). Usage in the view: [`Scanner.view.xml`](webapp/view/Scanner.view.xml) (TrimmedInput panel).

### Recipe: compose library helpers

The library ships `stripLeadingZeros`, `padLeadingZeros`, and `compose` for common scanner pre-processing. Combine them with inline consumer functions; composition is left-to-right. The demo-app uses this pattern to strip non-digits and then strip leading zeros in one parser:

```typescript
import { compose, stripLeadingZeros } from "ui5/misc/util/scanner/parsers";

const digitsOnly = (raw: string) => raw.replace(/\D/g, "");

public onParseDigitsThenStrip = compose(digitsOnly, stripLeadingZeros);
```

Wired in the view as `parser=".onParseDigitsThenStrip"`. Library helpers carry no domain policy; customer-specific transformations stay in consumer code and compose with the shipped primitives as needed.

See: [`Scanner.controller.ts` lines 16, 77](webapp/controller/Scanner.controller.ts#L77). Usage in the view: [`Scanner.view.xml`](webapp/view/Scanner.view.xml) (Parser utilities panel).

### Recipe: scanner workflow (scan, OData read, dialog, refocus)

End-to-end shape of a scanner-driven Fiori screen. `ScannerInput` captures the scan, `ODataV2ModelPromisifier` runs the lookup as an awaitable Promise, `DialogManager` opens the detail overlay on the success path, `MessageHandler.handleHttpError` categorizes the failure path, and `FocusHandler` puts focus back on the scanner so the next scan starts clean.

Wire the handler from XML with `submit` on the `ScannerInput`, plus `clearOnSubmit="true"` for rapid repeat scans (see [Recipe: clearOnSubmit for rapid repeat-scan workflows](#recipe-clearonsubmit-for-rapid-repeat-scan-workflows)).

#### Pitfalls

- **Duplicate scans firing twice.** `ScannerInput` does not de-duplicate Enter by default. If the device profile injects redundant Enter suffixes, set `debounceMs` on the control instead of guarding in the handler. See [lib README § scanner](../lib/README.md#scanner).
- **Refocus from inside a dialog button press.** `focusHandler.set()` queues to end-of-tick; calling it from a button handler that synchronously closes the dialog can race with UI5's own focus restoration on the dialog's `afterClose`. Hang the refocus off `afterClose`, not off the button press. See [lib README § focus](../lib/README.md#focus) and [lib README § Initial focus on open](../lib/README.md#initial-focus-on-open).
- **`statusCode` is `number | string`.** V2 batched-response errors arrive with `statusCode` as a string parsed from the multipart boundary; non-batched and abort errors arrive as a number. Compare with `Number(err.statusCode) === 404` so both shapes match. `handleHttpError` itself already coerces internally; the gotcha is consumer-side comparisons.

### Known gotchas

- **Non-`Text` `type` imposes DOM-level filtering.** Setting `type="Number"` strips non-digit input _before_ the parser callback sees it. For scanner input, stick with `Text` and normalize in the `parser`.
- **The parser is synchronous.** Server-side validation belongs in the submit handler (issue the request, then update `valueState` or roll back the value as needed). Async parsing is out of scope for this control.
- **Scanner device configuration matters.** Some devices inject the terminating key as Tab or Return depending on firmware. Configure the device to emit Enter; the control listens for `onsapenter`.

### Recipe: GS1 application-identifier parsing

**Demo view:** [`view/ScannerGs1.view.xml`](webapp/view/ScannerGs1.view.xml) · [`controller/ScannerGs1.controller.ts`](webapp/controller/ScannerGs1.controller.ts)

GS1 application identifiers (AIs) frame multiple fields inside a single barcode (SSCC, GTIN, batch, expiry, serial, ...). The `ScannerInput`'s `submit` handler is the right hook for a GS1 parser: receive the raw value, decode it, render the structured fields. The library deliberately does not ship a parser; pick one from npm and wire it in with a few lines.

#### What the demo does

The demo uses [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2), a fork of [Peter Brockfeld's reference parser](https://github.com/PeterBrockfeld/BarcodeParser). Plain JavaScript, ~5 KB, MIT-licensed, synchronous. Consumed via the canonical UI5 pattern: imported from npm, no vendoring, no special tooling configuration. Same flow [spreadsheet-importer](https://github.com/spreadsheetimporter/ui5-cc-spreadsheetimporter) uses for `xlsx`. `ui5-tooling-modules-task` bundles the package into the component-namespaced `thirdparty/` folder at build time, AMD-wrapped and FLP-deployable.

```typescript
// @ts-expect-error: no types shipped by gs1-barcode-parser-mod2
import { parseBarcode } from "gs1-barcode-parser-mod2";

public onSubmit(event: ScannerInput$SubmitEvent): void {
    // `rawValue`, never `value`: a parser rewrites `value` and would hide the FNC1 bytes.
    this._decode(event.getParameter("rawValue") ?? "", event.getParameter("value") ?? "");
}

private _decode(rawValue: string, value = rawValue): void {
    const model = this.getView()!.getModel("result") as TypedJSONModel<ResultState>;
    if (rawValue === "") {
        model.setData({ ...EMPTY_RESULT });
        return;
    }
    const state: ResultState = {
        ...EMPTY_RESULT,
        value,
        rawValue,
        rawValueDisplay: rawValue.replaceAll(FNC1, "<GS>"),
    };
    try {
        const parsed = parseBarcode(rawValue);
        state.isValid = true;
        state.codeName = parsed.codeName ?? "";
        state.fields = parsed.parsedCodeItems as ParsedItem[];
    } catch (err: unknown) {
        // mod2 throws short string codes ("invalid year in date", ...).
        state.isValid = false;
        state.errorMessage = err instanceof Error ? err.message : String(err);
        state.valueState = "Error";
        state.valueStateText = state.errorMessage;
    }
    model.setData(state);
}
```

`parsed.codeName` is the symbology identifier (e.g. `"GS1-128"`); `parsed.parsedCodeItems` is `[{ ai, dataTitle, data }, ...]`, where `data` is `string | number | Date` depending on the AI's type spec.

See: [`ScannerGs1.controller.ts`](webapp/controller/ScannerGs1.controller.ts).

End users see only the structured fields rendered from `parsedCodeItems`. The raw FNC1 bytes are shown separately in a collapsible "Technical view" panel (expanded in the demo for inspection).

#### Why not the official GS1 Barcode Syntax Engine?

[`gs1encoder`](https://www.npmjs.com/package/gs1encoder) is GS1's own [reference implementation](https://github.com/gs1/gs1-syntax-engine) (full check-digit validation, AI-association rules, character-set checks). It would be the natural choice if it composed cleanly with the UI5 pipeline; it does not. The package is an Emscripten-built ESM that chains into a WASM glue module and uses `import.meta.url` to locate its sibling `.wasm`. Three failure modes apply to any Emscripten ESM consumed under `ui5-tooling-modules`:

- `ui5-tooling-modules` unconditionally injects [`rollup-plugin-polyfill-node`](https://github.com/FredKSchott/rollup-plugin-polyfill-node), which substitutes a `process` shim that fools Emscripten's runtime environment detection into taking the Node code path. The bundle calls `createRequire` and crashes (`TypeError: createRequire is not a function`). No opt-out flag exists.
- A workaround that bypasses the bundling with `(0, eval)("u => import(u)")` requires `'unsafe-eval'`. Strict-CSP launchpads (SAP Build Work Zone in particular) block this; UI5 tooling 4.0 was specifically rebuilt to eliminate `eval` so customers can run strict-CSP.
- `.mjs` and `.wasm` MIME-type registration in the ABAP `SDOKMIME` table is per-system. Browsers refuse `.mjs` without `application/javascript` and refuse WASM streaming compilation without `application/wasm`. Not something the app can verify from inside.

For production use, `mod2` covers the spec-compliant wire format and runs cleanly through the standard pipeline. Where WASM is needed, [`webasm-ui5-loader`](https://github.com/gladimdim/webasm-ui5-loader) shows the manual `fetch(...).arrayBuffer().then(WebAssembly.instantiate)` approach against a vendored `.wasm`, with the consumer owning the C-ABI bindings.

#### Wire format: a quick refresher

The GS1 General Specifications define how AIs are concatenated in a single barcode:

> Fixed-length AIs may be placed adjacent to one another because their length is known. Variable-length AIs **must** be terminated with the FNC1 character, except when the variable-length AI is the last element in the symbol.

(Paraphrased from GS1 General Specifications § 7.8.)

Concrete example for SSCC + GTIN + production date + batch + use-by:

```
00<18 digits>01<14 digits>11<6 digits>10<batch><FNC1>17<6 digits>
```

Only one FNC1, between the variable-length batch and the fixed use-by date. None between SSCC and GTIN, none between GTIN and production date, none between production date and the batch, none after use-by (it's the last element).

Real-world scanner output sometimes diverges:

- **Spec-compliant** wire format (FNC1 only after variable, terminal element omitted) is what GS1-conformant readers emit. Most modern handheld scanners default to this when configured for "GS1 mode".
- **Over-emitting** configurations insert FNC1 after every AI, including fixed-length ones. Defensible (it parses with any AI-table-aware decoder) but not what the spec calls for.
- **FNC1-suppressed** configurations strip FNC1 entirely. No parser can disambiguate variable-length AIs from their successors in this case; the only fix is at the device.

`mod2` handles the first two configurations correctly. The third is unrecoverable at the JS layer regardless of parser choice.

#### Alternative parsers

The wiring contract stays the same regardless of parser choice; swap the import and adapt the result mapping. Some other options, with their trade-offs:

- **[`@aidc-toolkit/gs1`](https://www.npmjs.com/package/@aidc-toolkit/gs1)**: AIDC toolkit family, TypeScript-typed. Targets GS1 ID generation, identifier-key validation, and check-digit / character-set verification rather than wire-format scan decoding. Pair it with `mod2` if you need the validation features alongside scan decoding.
- **[`@valentynb/gs1-parser`](https://www.npmjs.com/package/@valentynb/gs1-parser)**: TypeScript-native, modern API, ESM + CJS. Verified in v2.0.0: silently drops the AI following a fixed-length AI when no FNC1 separates them, which is the canonical wire format. Use only if your scanner is configured to over-emit FNC1 between every AI.
- **[`gs1-barcode-parser-mod`](https://www.npmjs.com/package/gs1-barcode-parser-mod)** (the older predecessor of `mod2`, last published 2018) and **[`gs1-parser`](https://www.npmjs.com/package/gs1-parser)** / **[`gs1-barcode-parser`](https://www.npmjs.com/package/gs1-barcode-parser)**: older forks of the Brockfeld lineage. Prefer `mod2`.

#### Pitfalls

- **Control bytes round-trip through `setValue` cleanly.** Verified at UI5 1.127 and 1.140: `InputBase.setValue` writes via `updateDomValue` to `<input>.value` without character sanitisation beyond HTML5's spec-mandated newline strip for `type=text`, so FNC1 (`\x1D`) and the rest of the GS1 separator family survive end-to-end. The demo's preset buttons populate the field via `setValue` and then run the same submit-driven decode path a real keystroke triggers; no two-track wiring needed. A regression test pins this contract in `packages/lib/test/qunit/scanner/ScannerInput.qunit.ts`.
- **End users never see FNC1 or `<GS>`.** The "Technical view" panel in the demo visualises FNC1 bytes as `<GS>` for inspection. That is for the demo reader, not for end users; production apps render the structured fields and discard the raw delimiter representation.
- **Scanner FNC1 emission must be configured on the device.** The hardware must be set to emit GS (ASCII 29) for FNC1; with FNC1 suppressed, variable-length AIs absorb everything to end-of-string regardless of which parser you pick. This is the most common production failure mode and is silent at the JS layer.
- **mod2 returns `Date` for date AIs; format with local fields.** `parsed.parsedCodeItems[i].data` is a JS `Date` for AIs `11`, `13`, `15`, `17`. `toISOString()` converts to UTC and can shift the displayed day. Use `DateFormat.getDateInstance({ pattern: 'yyyy-MM-dd', UTC: false })` (or any formatter reading local fields) to keep the symbol's local-time semantics intact; the demo binds the value cell through `gs1FieldValue` in [`webapp/model/formatter.ts`](webapp/model/formatter.ts), which routes `Date` instances through `DateFormat`. The parsed `data` field is heterogeneous (`string | number | Date`), which rules out `sap.ui.model.type.Date` as a binding type on that single path.
- **mod2 ships no TypeScript types.** Use an inline `@ts-expect-error` on the import (the demo does this); avoid `declare module` shims that drift from the runtime shape.

---

## gridvis/dynamicgrid

`DynamicGrid` renders a row/column-positioned grid where absent cells (`present=false`) yield their space to remaining cells in the same column (vertical pass) and then the same row (horizontal pass). The library calls this Adaptive Track Redistribution; each item's `fillDirection` / `fillScope` control propagation. Designed for backend-emitted shapes: warehouse bins, server racks, parking maps, shelving.

**Demo view:** [`view/GridvisDynamicGrid.view.xml`](webapp/view/GridvisDynamicGrid.view.xml) · [`controller/GridvisDynamicGrid.controller.ts`](webapp/controller/GridvisDynamicGrid.controller.ts)

**Lib reference:** [gridvis/dynamicgrid](../lib/README.md#gridvisdynamicgrid)

### Recipe: minimal grid bound to a JSONModel

Items are bound with `gridX`/`gridY` (1-based coordinates), `spanX`/`spanY`, and `present`. Placeholders appear for uncovered positions when `showPlaceholders="true"`; turn them off for display-only grids. An `InvisibleText` referenced through `ariaLabelledBy` gives the grid an accessible name, and `customClass` binds the playground's selection highlight. The demo also binds `gap`, `placeholderClass` and `tooltip` on the grid; they are left out below.

```xml
<core:InvisibleText id="mainGridLabel" text="Dynamic grid playground" />
<gridvis:DynamicGrid id="mainGrid" width="100%" height="100%"
    ariaLabelledBy="mainGridLabel"
    maxCols="{/columns}" maxRows="{/rows}"
    showPlaceholders="{/showPlaceholders}"
    itemPress=".onItemPress"
    placeholderPress=".onPlaceholderPress"
    items="{/items}">
    <gridvis:DynamicGridItem gridX="{gridX}" gridY="{gridY}"
        spanX="{spanX}" spanY="{spanY}" present="{present}"
        fillDirection="{fillDirection}" fillScope="{fillScope}"
        title="{title}" subtitle="{subtitle}" state="{state}"
        customClass="{= ${/selectedKeys}.indexOf(${gridX} + '-' + ${gridY}) !== -1 ? 'ui5MiscUtilDynamicGridCell--playgroundSelected' : '' }" />
</gridvis:DynamicGrid>
```

See: [`GridvisDynamicGrid.view.xml` lines 47-64](webapp/view/GridvisDynamicGrid.view.xml#L47-L64).

### Recipe: merge selected cells into one anchor

A merge requires the selection to form a **filled rectangle**: every present cell inside the selection's bounding rectangle must itself be in the selection. An L-shape (for example `a1`, `b1`, `b2` with `a2` unselected) would otherwise absorb `a2` into the anchor's footprint, so the controller stores the offending cell's label in `/mergeError`, which an inline `MessageStrip` formats with the i18n text `dynamicgrid.mergeError`, and leaves `/items` untouched. On a valid selection the top-left anchor grows to cover the rectangle and every other item inside it is marked `present=false`. Absorbed items are reset to 1x1, so a previously merged anchor does not leave overlapping absent spans. The redistribution pass takes over and reclaims the vacated rows and columns into the anchor.

```typescript
public onMerge(): void {
    const model = this._model();
    const selected = (model.getProperty("/selectedKeys") as string[]) ?? [];
    const items = this._items();
    const selectedItems = items.filter((it) => selected.includes(GridvisDynamicGrid._keyOf(it)));
    // Compute minX, minY, maxX, maxY from selectedItems

    // Reject non-rectangular selections before mutating /items.
    const selectedKeys = new Set(selected);
    const offending = items.find(
        (it) =>
            it.present &&
            !selectedKeys.has(GridvisDynamicGrid._keyOf(it)) &&
            it.gridX >= minX &&
            it.gridX <= maxX &&
            it.gridY >= minY &&
            it.gridY <= maxY,
    );
    if (offending) {
        model.setProperty("/mergeError", GridvisDynamicGrid._labelOf(offending));
        return;
    }
    model.setProperty("/mergeError", "");

    const anchor = items.find((it) => it.gridX === minX && it.gridY === minY);
    if (!anchor) return;
    const anchorKey = GridvisDynamicGrid._keyOf(anchor);

    const next = items.map((it): PlaygroundItem => {
        const key = GridvisDynamicGrid._keyOf(it);
        if (key === anchorKey) {
            return {
                ...it,
                spanX: maxX - minX + 1,
                spanY: maxY - minY + 1,
                present: true,
            };
        }
        if (it.gridX >= minX && it.gridX <= maxX && it.gridY >= minY && it.gridY <= maxY) {
            // "None" so the absorbed cell does not redistribute its row
            // space against the anchor's footprint.
            return { ...it, present: false, spanX: 1, spanY: 1, fillDirection: "None" };
        }
        return it;
    });

    model.setProperty("/selectedKeys", [anchorKey]);
    this._setItems(next);
    // ...then syncs /editor to the anchor
}
```

The `MessageStrip` is bound with `visible="{= !!${/mergeError} }"` so the rejection surfaces next to the Merge button. `onItemPress`, `onUnmerge`, and `onReset` clear `/mergeError` again as soon as the user adjusts the selection.

Toggling the **Present** switch off resets the cell's `fillDirection` to `"None"` so the grey-hatched placeholder appears at that position; set the Fill Direction dropdown back to `"Row"` or `"Column"` afterwards to have the cleared cell redistribute its space into the neighbors instead. Cells absorbed by a merge take `fillDirection: "None"` for the same reason: leftover row fill would distort the anchor's footprint.

See: [`GridvisDynamicGrid.controller.ts`](webapp/controller/GridvisDynamicGrid.controller.ts) (`onMerge`) and [`GridvisDynamicGrid.view.xml`](webapp/view/GridvisDynamicGrid.view.xml) for the `MessageStrip` binding.

### Recipe: custom CSS for domain states

`state` is written as a CSS class suffix on every cell. The library ships defaults only for the four standard `sap.ui.core.ValueState` values. For domain states (`occupied`, `reserved`, `picked`, etc.) provide CSS via `manifest.json > sap.ui5.resources.css`.

The demo's state stylesheet lives at [`webapp/css/gridvis-dynamicgrid-states.css`](webapp/css/gridvis-dynamicgrid-states.css) and demonstrates the rule pattern (`.ui5MiscUtilDynamicGridCell--occupied { ... }`).

### Known gotchas

- **Arrays through `setProperty`, not `setData` merge.** `setData(nextData, true)` merges index-by-index and cannot shrink an array. For topology changes (merge, unmerge, placeholder insertion, preset load) call `model.setProperty("/items", next)`.
- Placeholder insertion uses the bound coordinates of the pressed placeholder (`event.getParameter("gridX" / "gridY")`) and creates a new item with default spans and `present: true`. Any existing (absent) item at the same `gridX`/`gridY` is removed first, so the cell never holds two items.
- The selection highlight is bound declaratively through `DynamicGridItem.customClass` (see the minimal-grid snippet above), so it survives grid-only re-renders.
- The Shift-based multi-select also works from the keyboard: Shift+Enter and Shift+Space fire `itemPress` with `browserEvent.shiftKey === true`.

---

## gridvis/cellgrid

`CellGrid` is the feature-rich CSS-Grid control: rotation, placement modes (Strict / NearestFit), swap modes (Single / Multi), indicator overlays, `dropFilter` for position-based drop rules. The demo is a playground: scenario presets toggle the full property surface side by side, and a content-preset mode showcases rotation-aware custom content. For the warehouse names it goes by (tray, shelf board, rack level) see [lib README § Vocabulary](../lib/README.md#vocabulary).

**Demo view:** [`view/GridvisCellGrid.view.xml`](webapp/view/GridvisCellGrid.view.xml) · [`controller/GridvisCellGrid.controller.ts`](webapp/controller/GridvisCellGrid.controller.ts)

**Lib reference:** [gridvis/cellgrid](../lib/README.md#gridviscellgrid)

### Recipe: standard bound `CellGrid`

Items bind column/row coordinates, spans, state, `movable`, and `displaceable`. Container props (`columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, `rotation`, `cornerShape`, `accent`, and the DnD toggles) all bind to a playground model so the demo's scenario presets can mutate them at runtime; a production app typically hard-codes most of these. The snippet leaves out `visible`, `ariaLabelledBy`, `headerTextAlign`, `showDebugGrid`, `resizeEnabled` and the drag and resize event hookups (see [Resize](#resize)), and the per-item `resizable`, `rotation` and `visible` bindings.

```xml
<cellgrid:CellGrid id="demoCellGrid"
    columns="{playground>/columns}" rows="{playground>/rows}"
    cellWidth="{playground>/cellWidth}" cellHeight="{playground>/cellHeight}"
    width="{playground>/width}" height="{playground>/height}"
    gap="{playground>/gap}"
    rotation="{= parseInt(${playground>/rotation}) }"
    cornerShape="{playground>/cornerShape}"
    accent="{playground>/accent}"
    title="{playground>/title}"
    subtitle="{playground>/subtitle}"
    dragDropEnabled="{playground>/dragDropEnabled}" dropSwapEnabled="{playground>/dropSwapEnabled}"
    swapMode="{playground>/swapMode}"
    dragDropAutoUpdate="{playground>/dragDropAutoUpdate}"
    showSwapDestination="{playground>/showSwapDestination}"
    placementMode="{playground>/placementMode}"
    press=".onCellPress"
    dropRequested=".onDropRequested"
    drop=".onCellDrop"
    rotateRequested=".onRotateRequested"
    items="{cellgrid>/items}">
    <cellgrid:CellGridItem
        key="{cellgrid>key}"
        column="{cellgrid>column}" row="{cellgrid>row}"
        columnSpan="{cellgrid>columnSpan}" rowSpan="{cellgrid>rowSpan}"
        title="{cellgrid>title}" subtitle="{cellgrid>subtitle}"
        state="{cellgrid>state}"
        movable="{cellgrid>movable}"
        displaceable="{cellgrid>displaceable}" />
</cellgrid:CellGrid>
```

See: [`GridvisCellGrid.view.xml` lines 113-156](webapp/view/GridvisCellGrid.view.xml#L113-L156).

### Recipe: outer shell header via properties or aggregation

The playground's "Row 4" exposes `title` and `subtitle` as live inputs bound to the playground model, so you can watch the outer shell react without redrawing the grid. An empty `title` suppresses the header element entirely; any non-empty value surfaces the bold title line with the subtitle below it.

```xml
<cellgrid:CellGrid
    title="{playground>/title}"
    subtitle="{playground>/subtitle}"
    ... >
  ...
</cellgrid:CellGrid>
```

For richer header content (a status badge next to the title, icons, a custom layout), skip the properties and fill the `header` aggregation. This mirrors the pattern the `CompartmentGrid` EWM panel uses: when the aggregation is non-empty, the renderer ignores the property-driven path entirely. An `ObjectStatus` in the header is the idiomatic way to communicate HU-level status; there is no shell-level `state` property because the aggregation path already covers it with proper text and a11y.

```xml
<cellgrid:CellGrid ...>
  <cellgrid:header>
    <Title text="HU-001" level="H4" />
    <ObjectStatus state="Success" text="Ready to ship" />
  </cellgrid:header>
  ...
</cellgrid:CellGrid>
```

Accessibility contract: [lib README § Outer shell header](../lib/README.md#outer-shell-header).

### Recipe: rotation-aware custom content

When custom content via the `content` aggregation needs to react to the item's rotation (counter-rotate, swap layouts, adjust typography), bind `CustomData[key="rotation-aware"]` to the grid's rotation value and write a CSS rule against the resulting `data-rotation-aware` attribute. The library does not reflow content on rotation; this is the consumer-side pattern.

```xml
<cellgrid:CellGridItem key="dash-1" column="1" row="1" columnSpan="2" rowSpan="1" state="success">
    <VBox>
        <customData>
            <core:CustomData key="rotation-aware"
                value="{= ${playground>/rotationAwareContent} ? ${playground>/rotation} : 'none' }"
                writeToDom="true" />
        </customData>
        <Title text="Dashboard" level="H6" />
        <ProgressIndicator percentValue="72" displayValue="72%" state="Success" />
    </VBox>
</cellgrid:CellGridItem>
```

See: [`GridvisCellGrid.view.xml` lines 199-209](webapp/view/GridvisCellGrid.view.xml#L199-L209).

### Recipe: `dropFilter` for position-based drop rules

`dropFilter` is a function-typed property: set it in XML (`dropFilter=".isDropAllowed"`) or at runtime via `setDropFilter(fn)`, and pass `null` to clear it. The demo uses the setter because it switches modes at runtime. Returning `false` paints the drop indicator `Blocked` during the drag and prevents the drop. For finer control that lets the user see a full swap preview before rejection, use `dropRequested.preventDefault()` instead.

The demo's "No-drop: dropFilter (non-visual)" mode installs a filter that vetoes any target inside a static set of cells:

```typescript
const filter = (_draggedItem: CellGridItem, col: number, row: number) =>
	!GridvisCellGrid.NO_DROP_CELLS.some((c) => c.col === col && c.row === row);
(this.byId("demoCellGrid") as CellGrid).setDropFilter(filter);
(this.byId("demoCellGridCustom") as CellGrid).setDropFilter(filter);
```

See: [`GridvisCellGrid.controller.ts` lines 575-578](webapp/controller/GridvisCellGrid.controller.ts#L575-L578). The enclosing `applyNoDropMode` method at line 560 strips prior placeholders and handles the alternative "pinned placeholder" mode.

### Recipe: mute focus and hover

Warehouse and handheld scenarios often want the compartment / cell selection state to be the only "active" signal, with no browser focus ring or sticky `:hover` shadow competing for attention. Each gridvis control exposes per-state CSS variables; setting them to `none` from consumer CSS stops the indicator from painting. Library CSS loads first, so consumer rules win on cascade order alone, no `!important` needed. Behavior (focus moves, selection updates) is unchanged; only the visual is suppressed.

Both CellGrid instances bind a `CustomData` with `writeToDom` to the toggle, so the rule follows the model with no controller code:

```xml
<cellgrid:customData>
    <core:CustomData key="mute-focus-hover" value="{= ${playground>/muteFocusHover} ? 'true' : 'false' }" writeToDom="true" />
</cellgrid:customData>
```

See: [`GridvisCellGrid.view.xml` lines 142-144](webapp/view/GridvisCellGrid.view.xml#L142-L144).

`packages/demo-app/webapp/css/gridvis-states.css`:

```css
[data-mute-focus-hover="true"] {
	--ui5MiscUtilCellGridCell-focusOutline: none;
	--ui5MiscUtilCellGridCell-restingShadow: none;
	--ui5MiscUtilCellGridCell-hoverShadow: none;
}
```

`CellGrid` and `BasicCellGrid` cells carry an always-on baseline drop-shadow that the `:hover` rule replaces (CSS `box-shadow` is single-valued; `:hover` overrides rather than adds). Setting **only** `-hoverShadow: none` would leave the resting shadow visible at rest but make it disappear on hover, which is the inverse of "mute hover". Set `-restingShadow` and `-hoverShadow` together to flatten the cell at all times. To preserve the baseline lift but mask hover changes instead, set `-hoverShadow` to the same shadow stack as `-restingShadow`.

The mute is input-source-agnostic. While the attribute is set, keyboard Tab and arrow-key navigation also stop showing the focus ring; only use this when the deployment context (handheld, kiosk) justifies dropping the keyboard a11y indicator. Combi-device sticky-hover (where a touch tap leaves a stale mouse cursor on the cell and the `:hover` shadow keeps painting) is the canonical hover-side use case.

The same per-control variable pattern applies to `CompartmentGrid`, `BasicCellGrid`, and `DynamicGrid`. Each gridvis section in the lib README documents the relevant variable name(s). `CompartmentGrid` and `DynamicGrid` only ship a focus variable (no hover styles).

Demo view: [`GridvisCellGrid.view.xml`](webapp/view/GridvisCellGrid.view.xml) (toolbar Row 3, "Mute focus / hover" CheckBox).

### Resize

Demo view: [`view/GridvisCellGrid.view.xml`](webapp/view/GridvisCellGrid.view.xml). Toggle the toolbar's "Resize" checkbox to enable corner-grip dragging on every cell, or pick the **Resize** entry in the **Item layout** dropdown to load a layout that exercises the corner cases (pinned-neighbour blocking, item rotation, per-item opt-out).

Cross-reference: [Lib README § gridvis/cellgrid > Resize](../lib/README.md#resize).

The control-level toggle is a single boolean property, `resizeEnabled`. The per-item opt-out lives on `CellGridItem.resizable` (default `true`) and is independent of `movable`: an item that cannot be picked up can still be resized. The Resize layout preset combines all three: a primary drag target, a pinned neighbour that blocks growth, an item rotated 90, and an opt-out item.

```xml
<cellgrid:CellGrid id="demoCellGrid"
    resizeEnabled="{playground>/resizeEnabled}"
    resizeRequested=".onResizeRequestedLog"
    resize=".onResizeLog"
    items="{cellgrid>/items}">
    <cellgrid:CellGridItem
        key="{cellgrid>key}"
        column="{cellgrid>column}" row="{cellgrid>row}"
        columnSpan="{cellgrid>columnSpan}" rowSpan="{cellgrid>rowSpan}"
        title="{cellgrid>title}" subtitle="{cellgrid>subtitle}"
        state="{cellgrid>state}"
        movable="{cellgrid>movable}"
        displaceable="{cellgrid>displaceable}"
        resizable="{cellgrid>resizable}"
        rotation="{cellgrid>rotation}" />
</cellgrid:CellGrid>
```

Plain TwoWay bindings map an undefined model value to the property defaults (`true` / `0`). Expression bindings are one-way, so toolbar or `R`-key writes would stick on reused item clones when the layout preset changes.

The selected-item controls below the toolbar include a `Resizable` checkbox so any item can be flipped between resizable and not-resizable at runtime to confirm the gating cascade. Movable=false + Resizable=true still produces a grip.

Resize never displaces neighbours. An attempt to grow into another item, pinned or not, or off the grid paints the indicator red and no event fires.

Pointer gestures and keyboard arrows both name the visual axis: visually-right grows the rightmost-visible span, whichever logical span that happens to be. Item rotation 90 / 270 is supported transparently, so on a rotated item Right grows `rowSpan`, because that is the span the cell renders as its width.

Control rotation additionally moves the corner a cell grows away from. The grip follows it, and so do the arrow keys: at `rotation="90"` the grip sits bottom-left and Left is the key that grows. Step the toolbar's **Rot.** dropdown through 90 / 180 / 270 to watch the grip jump corners.

Keyboard cheat sheet:

| Key                  | Action                              |
| -------------------- | ----------------------------------- |
| `Shift+Space`        | Toggle resize mode on focused cell  |
| Arrow toward grip    | Grow span (the grip's edges travel) |
| Arrow away from grip | Shrink span (clamped to 1)          |
| `Space`              | Commit and exit resize mode         |
| `Escape`             | Cancel without committing           |
| `R`                  | Ignored in resize mode              |

Outside resize mode `R` rotates only without Ctrl/Cmd/Alt, so Ctrl/Cmd+R still reloads the page. Keys typed into controls placed in the `header` aggregation or in item `content` (Space, arrows, Home/End, `R`, Shift+Space) stay with those controls; the grid does not handle them.

### Known gotchas

- `cellWidth="auto"` combined with drag-and-drop fights UI5's DnD framework: UI5 adds `overflow: hidden` to `<html>` during drag (`sapUiDnDNoScrolling`), which hides the scrollbar and causes auto tracks to redistribute visibly. Prefer `1fr` (the default) or wrap the control in a fixed-width container.
- Grid geometry (`columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, `rotation`) must be **stable during an active drag**. All six setters are guarded: changing any of them cancels an active keyboard drag or resize and discards any pending FLIP capture before applying the change. For mouse drags, release before mutating geometry.
- Rotation swaps the item's `columnSpan`/`rowSpan` footprint but does not transform content. For rotation-aware UI use the `core:CustomData[key="rotation-aware"]` pattern above.
- `dragDropAutoUpdate="false"` puts you in charge of committing moves. Without it `drop` fires but items do not move until your handler updates the model.
- `CellGrid` ships a swap-destination indicator overlay (enable via `showSwapDestination`) that labels displaced items' projected landing cells. Most useful under `swapMode="Multi"`.

---

## gridvis/cellgrid (EWM V4)

CellGrid bound to an OData V4 EWM handling-unit service. The demo models the pattern where one parent HU is the grid container and its `_HandlingUnitItem` navigation provides the cell items. Items are a heterogeneous mix: nested-HU lines (`HandlingUnitTypeOfContent="2"`) that expand a `_NestedHandlingUnit` sub-entity, and material lines (`HandlingUnitTypeOfContent="1"`) that carry stock data directly. A single `CellGridItem` template handles both shapes through composite bindings and formatters; no second item template is needed.

**Demo view:** [`view/GridvisCellGridV4.view.xml`](webapp/view/GridvisCellGridV4.view.xml) · [`controller/GridvisCellGridV4.controller.ts`](webapp/controller/GridvisCellGridV4.controller.ts)

**Lib reference:** [gridvis/cellgrid](../lib/README.md#gridviscellgrid)

### Recipe: panel context binding and item aggregation

The parent HU is bound as the Panel's context. The CellGrid's `items` binding follows `_HandlingUnitItem` from that context, keeping the HU key in one place and letting the Panel header and the grid items resolve against the same OData entity.

```xml
<Panel
    headerText="Top HU HU-T-1710-001: sub-handling units"
    class="sapUiSmallMarginBottom"
    binding="{
        path: 'v4hu>/HandlingUnit(HandlingUnitExternalID=\'HU-T-1710-001\',Warehouse=\'1710\')',
        events: { patchCompleted: '.onPatchCompleted' }
    }">
    <cellgrid:CellGrid
        id="huGrid"
        width="100%"
        columns="4"
        rows="2"
        cellWidth="9rem"
        cellHeight="6.5rem"
        gap="0.4rem"
        accent="{viewState>/options/accent}"
        dragDropEnabled="true"
        dragDropAutoUpdate="true"
        title="Tray layout"
        subtitle="Sub-HUs and material lines packed in HU-T-1710-001"
        items="{
            path: 'v4hu>_HandlingUnitItem',
            parameters: {
                '$expand': '_NestedHandlingUnit,_LayoutPosition',
                '$orderby': '_LayoutPosition/Row,_LayoutPosition/Column'
            }
        }"
        drop=".onHuDrop"
        dropRequested=".onHuDropRequested">
        <cellgrid:items>
            <cellgrid:CellGridItem
                key="{v4hu>StockItemUUID}"
                column="{ path: 'v4hu>_LayoutPosition/Column', mode: 'TwoWay' }"
                row="{ path: 'v4hu>_LayoutPosition/Row', mode: 'TwoWay' }"
                columnSpan="{ path: 'v4hu>_LayoutPosition/ColumnSpan', mode: 'TwoWay' }"
                rowSpan="{ path: 'v4hu>_LayoutPosition/RowSpan', mode: 'TwoWay' }"
                title="{
                    parts: [
                        'v4hu>HandlingUnitTypeOfContent',
                        'v4hu>HandlingUnitNestedExternalID',
                        'v4hu>Material'
                    ],
                    formatter: '.formatter.huItem.title'
                }"
                state="{
                    parts: [
                        { path: 'v4hu>HandlingUnitTypeOfContent' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUContentChangeIsBlocked', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/HandlingUnitIsClosed', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHandlingUnitIsInStock', targetType: 'any' }
                    ],
                    formatter: '.formatter.huState'
                }"
                movable="{
                    parts: [
                        { path: 'v4hu>HandlingUnitTypeOfContent', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' }
                    ],
                    formatter: '.formatter.huItem.movable'
                }"
                displaceable="{
                    parts: [
                        { path: 'v4hu>HandlingUnitTypeOfContent', targetType: 'any' },
                        { path: 'v4hu>_NestedHandlingUnit/EWMHUMovementChangeIsBlocked', targetType: 'any' }
                    ],
                    formatter: '.formatter.huItem.movable'
                }" />
        </cellgrid:items>
    </cellgrid:CellGrid>
</Panel>
```

Lifted from [`view/GridvisCellGridV4.view.xml`](webapp/view/GridvisCellGridV4.view.xml) (the `cornerShape`, swap, placement and resize option bindings, the `press` / `dragStart` / `dragEnd` / `rotateRequested` / `resize` handlers and the `subtitle` binding are omitted for brevity, see file).

### `targetType: 'any'` on composite binding parts over `Edm.Boolean` and `Edm.Decimal`

The OData V4 model auto-coerces `Edm.Boolean` fields through its default type formatter. When such fields participate in a composite binding, each part arrives at the formatter as the string `"Yes"` or `"No"` rather than a boolean, because the composite binding uses `String` as its internal transport type. Formatters that branch on truthiness silently fail: `if (movementBlocked)` is always truthy for the string `"Yes"`.

Fix: add `targetType: 'any'` to each boolean part. The V4 model then skips type formatting and hands the raw value to the composite binding as a boolean. The error that surfaces without the fix is `FormatException: EnumType sap.ui.model.odata.type.Boolean: 1 is not a valid boolean value`.

`Edm.Decimal` parts need the override too. The subtitle's `_NestedHandlingUnit/GrossWeight` and `HandlingUnitQuantity` parts carry `targetType: 'any'`: without it the V4 Decimal type hands the formatter a grouped, locale-formatted string (de-DE `85,500`), which `quantityWithUnit`'s `parseFloat` truncates to `85`. String parts like `HandlingUnitTypeOfContent` can omit `targetType`; the default formatter leaves strings as-is.

### `dragDropAutoUpdate: true` for V4 TwoWay binding

`dragDropAutoUpdate="true"` tells `CellGrid` to call `setColumn` and `setRow` (and the span counterparts) on the `CellGridItem` immediately when a drop is committed. Because the coordinates are bound `TwoWay` through the `_LayoutPosition` navigation, each setter triggers a V4 PATCH against the sibling `HandlingUnitItemLayoutPosition` entity, sent through the model's default `$auto` update group, so the column/row setters of one drop go out in a single `$batch`. An application group such as `'huGroup'` has `SubmitMode.API` and needs an explicit `submitBatch`, which is why the demo does not declare one.

The `drop` event only means the PATCH is queued. The back end's answer arrives as a `patchCompleted` event (`success` parameter) on the binding that owns the data service request. With `autoExpandSelect`, the relative `items` binding sends no request of its own (its `$expand` merges into the Panel's request), so the event is attached to the Panel's context binding through its binding info's `events`; the demo logs each queued drop as `OK` or `ERR` from there.

The `result.success` guard in the `drop` handler is the complement: when a `dropRequested` handler calls `event.preventDefault()`, the control records the veto, fires `drop` with `result.success = false`, and skips the setter calls. The handler logs a `REJECTED` row (unless its own `dropRequested` veto already logged one) instead of a misleading success entry. `announce` is the demo `BaseController`'s wrapper around `InvisibleMessage`.

```typescript
/** What users read in messages: the tile's title, the consumer key only as fallback. */
function name(item: Pick<CellGridItem, "getTitle" | "getKey">): string {
    return item.getTitle() || item.getKey();
}

public onHuDropRequested(event: CellGrid$DropRequestedEvent): void {
    const draggedItem = event.getParameter("draggedItem");
    const occupyingItems = event.getParameter("occupyingItems") ?? [];
    const targetColumn = event.getParameter("targetColumn");
    const targetRow = event.getParameter("targetRow");

    const blockingItem = occupyingItems.find((item) => !item.getDisplaceable());
    if (blockingItem) {
        event.preventDefault();
        this._log({
            label: `Drop ${draggedItem ? name(draggedItem) : "?"} → (${targetColumn},${targetRow})`,
            detail: `Blocked by movement-blocked sub-HU ${name(blockingItem)}`,
            status: "BLOCKED",
        });
        this._vetoLogged = true;
    }
}

public onHuDrop(event: CellGrid$DropEvent): void {
    const draggedItem = event.getParameter("draggedItem");
    const targetColumn = event.getParameter("targetColumn");
    const targetRow = event.getParameter("targetRow");
    const displacedPlacements = event.getParameter("displacedPlacements") ?? [];
    const result = event.getParameter("result");

    const vetoLogged = this._vetoLogged;
    this._vetoLogged = false;
    const dragged = draggedItem ? name(draggedItem) : "?";
    if (!result?.success) {
        if (!vetoLogged) {
            this._log({
                label: `Drop ${dragged} → (${targetColumn},${targetRow})`,
                detail: "Rejected: target occupied without swap, or vetoed by the drop filter",
                status: "REJECTED",
            });
        }
        return;
    }

    const detail =
        displacedPlacements.length > 0
            ? `Swap with ${displacedPlacements.map((p) => name(p.item)).join(", ")}`
            : "Plain move";
    const label = `PATCH ${dragged} → _LayoutPosition Column=${targetColumn}, Row=${targetRow}`;
    this._pendingPatches.push({ label, detail });
}

/** Panel binding `patchCompleted`: the back end answered the queued PATCHes. */
public onPatchCompleted(event: ODataContextBinding$PatchCompletedEvent): void {
    const success = event.getParameter("success") === true;
    const pending = this._pendingPatches;
    this._pendingPatches = [];
    for (const entry of pending) {
        this._log({ ...entry, status: success ? "OK" : "ERR" });
    }
    const label = pending.at(-1)?.label ?? "PATCH";
    const text = success ? `${label} committed.` : `${label} failed.`;
    this._setStrip(text, success ? MessageType.Success : MessageType.Error);
    // The answer arrives after the drop gesture; the strip is no live region.
    this.announce(text, success ? InvisibleMessageMode.Polite : InvisibleMessageMode.Assertive);
}
```

Lifted from [`controller/GridvisCellGridV4.controller.ts`](webapp/controller/GridvisCellGridV4.controller.ts) (MessageStrip wiring trimmed).

### Recipe: EWM-status CSS for non-ValueState states

The library ships default cell styles only for the four lowercase `ValueState` names (`success`, `error`, `warning`, `information`). EWM lock codes are domain states, not `ValueState` values, so the consumer defines the modifier classes the `state` binding writes onto each cell.

```css
.ui5MiscUtilCellGridCell--MovementBlocked {
	border-color: var(--sapErrorBorderColor);
	background: var(--sapErrorBackground);
}
.ui5MiscUtilCellGridCell--ContentBlocked {
	border-color: var(--sapWarningBorderColor);
	background: var(--sapWarningBackground);
}
.ui5MiscUtilCellGridCell--Closed {
	border-color: var(--sapNeutralBorderColor);
	background: var(--sapNeutralBackground);
	opacity: 0.85;
}
.ui5MiscUtilCellGridCell--InStock {
	border-color: var(--sapSuccessBorderColor);
	background: var(--sapSuccessBackground);
}
.ui5MiscUtilCellGridCell--Material {
	border-color: var(--sapInformationBorderColor);
	background: var(--sapInformationBackground);
}
```

Lifted from [`webapp/css/gridvis-ewm-status.css`](webapp/css/gridvis-ewm-status.css) and registered via `manifest.json` `sap.ui5.resources.css`. Theme variables (`var(--sap*)`) flow through light/dark/high-contrast switches automatically.

### Recipe: single template for heterogeneous content

`HandlingUnitTypeOfContent` distinguishes nested-HU lines (`"2"`) from material lines (`"1"`). Branching inside each formatter keeps the binding fully declarative without two `CellGridItem` templates or an `items` factory function.

```typescript
export function huState(
	typeOfContent: string | null | undefined,
	movementBlocked: boolean | null | undefined,
	contentBlocked: boolean | null | undefined,
	isClosed: boolean | null | undefined,
	inStock: boolean | null | undefined,
): string {
	if (typeOfContent === "1") return "Material";
	if (movementBlocked) return "MovementBlocked";
	if (contentBlocked) return "ContentBlocked";
	if (isClosed) return "Closed";
	if (inStock) return "InStock";
	return "";
}

export const huItem = {
	title(
		typeOfContent: string | null | undefined,
		nestedExternalID: string | null | undefined,
		material: string | null | undefined,
	): string {
		if (typeOfContent === "2") return nestedExternalID ?? "";
		if (typeOfContent === "1") return material ?? "";
		return "";
	},
	// subtitle(...) and movable(...) follow the same branching
};
```

Lifted from [`webapp/model/formatter.ts`](webapp/model/formatter.ts).

### `_LayoutPosition` is a demo-only side-store

`HandlingUnitItemLayoutPosition` is a sibling entity the demo carves alongside `HandlingUnitItem`, joined 1:1 via the `_LayoutPosition` navigation. It is not part of real `OP_HANDLINGUNIT_0001`. Real EWM does not expose a layout extension; consumers wanting a spatial UI choose their own model.

The shape demonstrated here is one of many. Other shapes that come to mind: a CDS extension on the HU item itself, deriving coordinates from `LogPos` against HU-type dimensions, or fixed grids implied by packaging-material-type metadata. Plenty more besides. The point is that the control's `column` / `row` / `columnSpan` / `rowSpan` accept any source; the demo wires one of them.

The remaining mapping (`HandlingUnitTypeOfContent`, `HandlingUnitNestedExternalID`, `Material`, `_NestedHandlingUnit/EWMHUMovementChangeIsBlocked`, and the other boolean flags) mirrors the real `OP_HANDLINGUNIT_0001` shape and requires no extension.

### Wrapping and sizing

`width="38rem"` fits the demo's four-column layout: four cells at `cellWidth="9rem"` plus three inter-cell gaps at `gap="0.4rem"` plus minor outer padding. Adjust proportionally when changing `columns` or `cellWidth`.

`cellHeight="6.5rem"` fits two lines of text (HU ID or material number, weight or quantity). Shorter cells clip the subtitle; taller cells add whitespace.

For responsive layouts where the grid must fit a variable-width container, set `width="100%"` and use a `columns`-relative `cellWidth` such as `1fr` or `minmax(7rem, 1fr)`. The fixed width in the demo is intentional: physical-grid representations of warehouse layouts are typically rendered at a fixed scale so operators can map screen positions to real rack positions.

---

## cellgrid > nesting

EWM-shaped pack and unpack with nested coordinate frames, bound against a read-only handling-unit service. A pallet declares an inner grid that holds cartons; a carton declares its own inner grid that holds totes. Each frame is the same control recursing: `CellGridItem` with `innerColumns > 1` or `innerRows > 1` becomes a container, and items whose `parentKey` names its `key` land in its inner frame. Drag-and-drop crosses frames: dragging a tote from one carton into a sibling carton, or out onto the pallet itself, fires `drop` with `action: "Nest"`; only a drop onto the tray's root grid fires `action: "Unnest"`. Atomic items are rejected as nest targets, and a drop that would pack a container into one of its own descendants is blocked. See [lib README § Nesting (HU-in-HU)](../lib/README.md#nesting-hu-in-hu) for the API contract.

**Demo view:** [`view/GridvisCellGridNesting.view.xml`](webapp/view/GridvisCellGridNesting.view.xml) · [`controller/GridvisCellGridNesting.controller.ts`](webapp/controller/GridvisCellGridNesting.controller.ts)

**Mock service:** [`mockdata/v2-hu/`](webapp/mockdata/v2-hu/) (`TraySet`, `BoxSet`, `PackOnTray`)

Keyboard gestures work inside a container: Tab to the pallet, ArrowDown to enter its inner frame, then Space to pick a carton up and arrows to walk it around inside the pallet. Shift+Space resizes it there and `R` turns it, both bounded by the inner grid. The frame highlight covers the whole pallet cell while the gesture runs; the carton still lands on the inner cell you aimed at. Moving a carton out of its pallet is a pointer drag, since arrow keys stay in the frame the item was picked up in.

### Recipe: nesting from a flat collection

The whole tree comes from one `BoxSet` read. Nesting is a self-referential foreign key on that flat collection, which is how the reviewed service models it, and `parentKey` consumes it directly. No post-create pass walks or seeds anything:

```xml
<cellgrid:CellGrid id="nestingCellGrid"
	key="{v2hu>HandlingUnitUUID}"
	columns="{v2hu>SizeX}"
	rows="{v2hu>SizeY}"
	rotation="{ path: 'v2hu>HandlingUnitOrientation', formatter: '.formatter.trayRotation' }"
	cellWidth="6rem"
	cellHeight="5rem"
	gap="0.25rem"
	dragDropEnabled="true"
	dropSwapEnabled="true"
	dragDropAutoUpdate="false"
	placementMode="NearestFit"
	dropRequested=".onDropRequested"
	drop=".onDrop"
	items="{v2hu>/BoxSet}">
	<cellgrid:CellGridItem
		key="{v2hu>HandlingUnitUUID}"
		parentKey="{v2hu>EWMHghstLvlHandlingUnitUUID}"
		column="{v2hu>StartPositionX}"
		row="{v2hu>StartPositionY}"
		columnSpan="{v2hu>SizeX}"
		rowSpan="{v2hu>SizeY}"
		innerColumns="{v2hu>InnerSizeX}"
		innerRows="{v2hu>InnerSizeY}"
		visible="{= ${v2hu>StartPositionX} !== null }"
		title="{v2hu>HandlingUnitExternalID}"
		subtitle="{v2hu>Product}"
		tooltip="{v2hu>HandlingUnitExternalID} {v2hu>Product}" />
</cellgrid:CellGrid>
```

Nested frames split their parent's footprint, so a carton or tote gets a fraction of a cell and its labels hit the ellipsis quickly, or show no text at all. The `tooltip` binding gives every cell the full label on hover at any depth. It doubles as the cell's accessible name, which a `listitem` does not take from its content.

The surrounding `VBox` binds the tray element (`{v2hu>/TraySet(guid'...')}`), which is where `key`, `columns`, `rows` and the orientation come from. The items bind the flat `/BoxSet` rather than the tray's `to_Box` navigation on purpose: that navigation only returns boxes whose foreign key is the tray, so nested boxes would be missing and nothing would nest.

Root-level boxes carry the tray's UUID in `EWMHghstLvlHandlingUnitUUID`, not an empty value. That resolves to the root frame because an unmatched key means root, and because the grid's own `key` is that same tray UUID. Both routes land in the same place, which is why a service that always populates its parent column needs no client-side normalization.

### Recipe: keep unplaced units off the grid

`HU-4001` exists in `BoxSet` with `StartPositionX` and `StartPositionY` null. Binding `column="{v2hu>StartPositionX}"` alone would silently place it at column 1, row 1, because `ManagedObject#validateProperty` turns a bound null into the property default. Every unplaced unit would pile onto that one cell and the collision engine would then reason about a layout that does not match the data.

```xml
visible="{= ${v2hu>StartPositionX} !== null }"
```

An invisible item is not rendered, is not a collision occupant, is not a drop target, and is not reachable by keyboard navigation.

### Recipe: commit through a function import

Every entity set on this service is `sap:updatable="false"`, so the documented `TwoWay` + `dragDropAutoUpdate="true"` write-back is unavailable: the PATCH it queues would be rejected. Positions move only through the `PackOnTray` function import.

With `dragDropAutoUpdate="false"` the control writes nothing. The handler reads the destination as a domain key, calls the function import, and refreshes the binding:

```typescript
public onDrop(event: CellGrid$DropEvent): void {
	const result = event.getParameter("result");
	const draggedItem = event.getParameter("draggedItem");
	const targetColumn = event.getParameter("targetColumn")!;
	const targetRow = event.getParameter("targetRow")!;
	const targetParentKey = event.getParameter("targetParentKey")!;
	// Every displaced unit lands in the frame the dragged one left: the
	// same frame for a swap, the vacated one for a cross-frame exchange.
	const sourceParentKey = event.getParameter("sourceParentKey")!;

	if (!result?.success || !draggedItem) return;

	// One write per moved unit, displaced ones included. Read keys now: the
	// closing refresh recreates the item clones `displacedPlacements` points at.
	const moves: PackMove[] = [
		{
			key: draggedItem.getKey(),
			parentKey: targetParentKey,
			column: targetColumn,
			row: targetRow,
		},
		...(event.getParameter("displacedPlacements") ?? []).map(
			(placement) => ({
				key: placement.item.getKey(),
				parentKey: sourceParentKey,
				column: placement.column,
				row: placement.row,
			}),
		),
	];
	void this._packOnTray(moves);
}

private async _packOnTray(moves: PackMove[]): Promise<void> {
	try {
		await Promise.all(
			moves.map((move) =>
				this._getService().callFunction("/PackOnTray", {
					httpMethod: HTTPMethod.POST,
					urlParameters: {
						HandlingUnitUUID: move.key,
						EWMWarehouse: "1710",
						Workstation: "WS-01",
						TrayUUID: move.parentKey,
						StartPositionX: String(move.column),
						StartPositionY: String(move.row),
					},
				}),
			),
		);
		this._getService().getModel().refresh(true);
	} catch (error) {
		// A later call failing leaves the earlier ones written. The refresh
		// still runs so the grid shows what the service actually holds.
		this._getService().getModel().refresh(true);
		this._log("PackOnTray failed", (error as Error).message);
	}
}
```

One `PackOnTray` call per moved unit: a swap is not expressible as two single-unit writes in either order without a transaction, so a real service enforcing occupancy would need a bulk operation here. The refresh runs once at the end rather than per call, so a swap does not repaint the grid in a half-moved state between its two writes.

`targetParentKey` is what makes this work asynchronously. It is the container HU's UUID for a nested frame and the tray's own for the root frame, and unlike the `targetParent` control reference it survives the refresh, which destroys and recreates every item clone. Reading the keys before the call rather than inside the callback keeps the commit independent of whether those instances are still alive when the response lands.

Because nothing is written client-side, the grid between the drop and the refresh still shows the pre-drop state, and whatever it shows afterwards came back from the service. A failed call needs no rollback for the same reason.

### Recipe: veto synchronously on `dropRequested`

`dropRequested` is the synchronous channel: `preventDefault()` blocks the gesture before any resolution is reported. The demo refuses the sealed unit as both an occupant and a destination:

```typescript
public onDropRequested(event: CellGrid$DropRequestedEvent): void {
	const occupyingItems = event.getParameter("occupyingItems") ?? [];
	const targetParent = event.getParameter("targetParent");

	const sealed =
		occupyingItems.some((it) => this._label(it) === SEALED_EXTERNAL_ID) ||
		this._label(targetParent) === SEALED_EXTERNAL_ID;
	if (sealed) {
		event.preventDefault();
		this._log("veto", `${SEALED_EXTERNAL_ID} is sealed; drop rejected`);
	}
}
```

`preventDefault()` must be called synchronously. UI5 evaluates the flag the moment the handler returns, so an `await` before it commits the drop regardless. Asynchronous permission checks belong in the `drop` handler's commit instead.

### What the mock reproduces and what it invents

The mock is shaped after the reviewed service, including the parts that are inconvenient:

- Every entity set is `sap:creatable="false" sap:updatable="false" sap:deletable="false"`, so the read-only constraint is reproduced rather than papered over.
- Nesting is a foreign key on a flat collection, with `Box/to_Tray` backed by a `ReferentialConstraint` whose dependent is `EWMHghstLvlHandlingUnitUUID`.
- `PackOnTray` is the only write, and it rejects packing a unit into itself or into one of its own contents.

Two deliberate departures, both because the real service returns no boxes packed inside other boxes:

- **Boxes nested under boxes.** The reviewed service has none. The route models what an HU-in-HU service would look like given this service's own conventions.
- **`InnerSizeX` / `InnerSizeY`.** Not in the real service. A box's `SizeX` / `SizeY` is the footprint it occupies on its parent, and footprint and inner capacity are independent: a box covering two cells may hold a four by four grid of vials. An HU-in-HU service has to project capacity separately, so the mock does.

Two values are assumptions pending confirmation against live data:

- **Coordinate origin.** `StartPositionX` / `StartPositionY` carry no `sap:label` and no annotation saying whether they are 0-based or 1-based. The mock is built 1-based, consistent with the domain's own `LogPos`, and the view binds with no offset. A 0-based service would bind `column="{= ${StartPositionX} + 1 }"` instead.
- **Orientation domain.** `HandlingUnitOrientation` is `Edm.String(40)` whose `sap:label` and `sap:quickinfo` both describe an HU identifier rather than an orientation, so the field looks overloaded and its values are unknown. The mock uses an explicit set (`ROT000` / `ROT090` / `ROT180` / `ROT270`) and the formatter is a single lookup table, so pointing it at the real domain is a one-line change:

```typescript
const TRAY_ORIENTATIONS: Record<string, number> = {
	ROT000: 0,
	ROT090: 90,
	ROT180: 180,
	ROT270: 270,
};

export function trayRotation(orientation: string | null | undefined): number {
	// Own keys only. The field is backend-supplied `Edm.String(40)`, so a
	// value like "toString" would otherwise resolve to the inherited
	// prototype member and reach a numeric property as a function.
	const key = orientation ?? "";
	return Object.hasOwn(TRAY_ORIENTATIONS, key) ? TRAY_ORIENTATIONS[key] : 0;
}
```

An unknown value reads as unrotated rather than throwing, because a formatter runs with undefined inputs during binding setup and a bad orientation should not cost the whole grid. The own-key check is not decoration: a plain-object lookup indexed by a backend string resolves `"toString"` and `"constructor"` to inherited members, and those are not nullish, so a `?? 0` fallback never fires for them.

`TRAY-1` ships as `ROT090` so the binding is visible rather than notional. The root frame renders a quarter turn, while the pallets' inner frames stay upright, which is the contract: control rotation transforms the root grid's positions, not the grids nested inside its cells. The control carries no `width`, so its fixed `cellWidth` / `cellHeight` tracks size it to whichever extent the orientation produces.

For the API contract, the `action` value table, and the rationale behind nested frames over set-semantic nesting, see [lib README § Nesting (HU-in-HU)](../lib/README.md#nesting-hu-in-hu).

---

## gridvis/basiccellgrid

`BasicCellGrid` is the simpler sibling of `CellGrid`: no rotation, no `NearestFit` placement, no multi-item swap, no rotation-aware content. Drag-and-drop is available but single-item only. Reach for BasicCellGrid when you want CSS Grid + optional DnD without the feature surface (and cost) of CellGrid. For the warehouse names it goes by see [lib README § Vocabulary](../lib/README.md#vocabulary).

**Demo view:** [`view/GridvisBasicCellGrid.view.xml`](webapp/view/GridvisBasicCellGrid.view.xml) · [`controller/GridvisBasicCellGrid.controller.ts`](webapp/controller/GridvisBasicCellGrid.controller.ts)

**Lib reference:** [gridvis/basiccellgrid](../lib/README.md#gridvisbasiccellgrid)

### Recipe: state-styled cells, property-driven

Bind `state` to a model path and let the library's four default states (`success`, `error`, `warning`, `information`) handle the visuals; add CSS only for custom domain states.

```xml
<basiccellgrid:BasicCellGrid id="demoBasicCellGrid"
    columns="{playground>/columns}" rows="{playground>/rows}"
    cellWidth="{playground>/cellWidth}" cellHeight="{playground>/cellHeight}"
    width="{playground>/width}" height="{playground>/height}"
    gap="{playground>/gap}"
    cornerShape="{playground>/cornerShape}"
    accent="{playground>/accent}"
    title="{playground>/title}"
    subtitle="{playground>/subtitle}"
    dragDropEnabled="{playground>/dragDropEnabled}" dropSwapEnabled="{playground>/dropSwapEnabled}"
    press=".onCellPress"
    dropRequested=".onDropRequested"
    drop=".onCellDrop"
    items="{basiccellgrid>/items}">
    <basiccellgrid:BasicCellGridItem
        key="{basiccellgrid>key}"
        column="{basiccellgrid>column}" row="{basiccellgrid>row}"
        columnSpan="{basiccellgrid>columnSpan}" rowSpan="{basiccellgrid>rowSpan}"
        title="{basiccellgrid>title}" subtitle="{basiccellgrid>subtitle}"
        state="{basiccellgrid>state}"
        movable="{basiccellgrid>movable}"
        displaceable="{basiccellgrid>displaceable}" />
</basiccellgrid:BasicCellGrid>
```

See: [`GridvisBasicCellGrid.view.xml` lines 241-271](webapp/view/GridvisBasicCellGrid.view.xml#L241-L271). The snippet leaves out `key`, `ariaLabelledBy`, `visible`, `showDebugGrid`, the `dragStart` / `dragEnd` handlers and the item `visible` binding.

### Recipe: outer shell header via properties or aggregation

`BasicCellGrid` exposes the same outer-shell contract as `CellGrid`: property-driven (`title` / `subtitle` / `headerTextAlign`) or aggregation-driven via `header`. See [`gridvis/cellgrid` § Recipe: outer shell header](#recipe-outer-shell-header-via-properties-or-aggregation) for the shape; the only difference is the CSS prefix (`ui5MiscUtilBasicCellGrid__shell--...`).

### Recipe: arbitrary SAPUI5 content inside `BasicCellGridItem`

`BasicCellGridItem` has a default `content` aggregation. When non-empty, it replaces the built-in `title`/`subtitle` rendering. Useful for dashboard-style cells, progress indicators, or inline actions without needing CellGrid's rotation machinery.

```xml
<basiccellgrid:BasicCellGridItem key="dash-1" column="1" row="1" columnSpan="2" rowSpan="1" state="success">
    <VBox>
        <Title text="Dashboard" level="H6" />
        <ProgressIndicator percentValue="72" displayValue="72%" state="Success" />
    </VBox>
</basiccellgrid:BasicCellGridItem>
<basiccellgrid:BasicCellGridItem key="action-1" column="3" row="1" columnSpan="1" rowSpan="1">
    <VBox>
        <Title text="Zone A" level="H6" />
        <Button text="Inspect" press=".onItemAction('action-1')" type="Transparent" />
    </VBox>
</basiccellgrid:BasicCellGridItem>
```

See: [`GridvisBasicCellGrid.view.xml` lines 302-313](webapp/view/GridvisBasicCellGrid.view.xml#L302-L313).

### When to prefer BasicCellGrid over CellGrid

- No rotation needed; items render in a fixed orientation.
- Single-item swaps only (or no swaps at all).
- No `NearestFit` placement needed; positions are always explicit.
- You want a simpler event contract: BasicCellGrid has no `rotateRequested`, no `displacedPlacements` on `dropRequested` / `drop`, no swap destination indicator.

If any of the above are needed, reach for `CellGrid`. If you also need compartmentalized-container semantics (no rearrangement, visible dividers), reach for `CompartmentGrid`.

### Known gotchas

- `BasicCellGrid` auto-commits position changes on drop while `dragDropAutoUpdate` is `true` (the default). Observe via the `drop` event or two-way binding propagation.
- `dropFilter` signature differs from `CellGrid`: `(draggedItem, col, row, occupyingItems) => boolean`. BasicCellGrid has no cascade, so no `displacedPlacements` parameter.
- CSS variable namespace is `--ui5MiscUtilBasicCellGrid-*` / `--ui5MiscUtilBasicCellGridCell-*`, distinct from CellGrid's `--ui5MiscUtilCellGrid-*`.

---

## gridvis/compartmentgrid

`CompartmentGrid` visualizes a handling unit as a divided grid of compartments. Each compartment renders as a `CompartmentGridItem` placed by its `logPos` (2-digit SAP EWM coordinate; tens digit is the row, ones digit is the column). Selection is tracked in `selectedKey`; pressing an already-selected compartment toggles it off. The demo has two playgrounds side by side: a generic one driven by property bindings and an EWM-flavoured one with a custom header and a four-corner fragment for compartment content. See [lib README § Vocabulary](../lib/README.md#vocabulary) for the warehouse names it goes by.

**Demo view:** [`view/GridvisCompartmentGrid.view.xml`](webapp/view/GridvisCompartmentGrid.view.xml) · [`controller/GridvisCompartmentGrid.controller.ts`](webapp/controller/GridvisCompartmentGrid.controller.ts) · [`fragment/CompartmentGridItemMaterialContent.fragment.xml`](webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml)

**Lib reference:** [gridvis/compartmentgrid](../lib/README.md#gridviscompartmentgrid)

### Recipe: four-corner fragment layout inside a compartment

Use a column `FlexBox` with `justifyContent="SpaceBetween"` and `height="100%"` to pin the identity group (material + description) to the top of the cell and the meta group (batch, SLED, quantity) to the bottom. The meta row is an `HBox` with `alignItems="End"` so the `ObjectNumber` sits on the baseline of the last line in the left meta stack. `renderType="Bare"` on both flex containers prevents UI5 from inserting the `.sapMFlexItem` wrappers that otherwise break the percentage-height chain.

```xml
<FlexBox direction="Column" justifyContent="SpaceBetween" height="100%" renderType="Bare" class="sapUiTinyMargin">
    <VBox renderType="Bare">
        <Label text="{ewm>matnr}" design="Bold" />
        <Text text="{ewm>description}" maxLines="1" />
    </VBox>
    <HBox justifyContent="SpaceBetween" alignItems="End" renderType="Bare">
        <VBox renderType="Bare">
            <Text text="{ewm>batch}" maxLines="1" />
            <Text text="SLED {ewm>sled}" maxLines="1" />
        </VBox>
        <ObjectNumber number="{ewm>quantity}" unit="{ewm>uom}" />
    </HBox>
</FlexBox>
```

See: [`CompartmentGridItemMaterialContent.fragment.xml` lines 7-19](webapp/fragment/CompartmentGridItemMaterialContent.fragment.xml#L7-L19).

### Recipe: header aggregation override

Setting `title` / `subtitle` on `CompartmentGrid` gets you the default property-based header. When you need richer header content (a status badge alongside the title, an icon, a custom layout), fill the `header` aggregation and the renderer skips the property-based path entirely. The consumer's controls manage their own alignment.

```xml
<compartmentgrid:CompartmentGrid id="demo-compartmentgrid-ewm"
    columns="{ewm>/columns}"
    rows="{ewm>/rows}"
    items="{ewm>/items}">
    <compartmentgrid:header>
        <Title text="{ewm>/huident}" level="H4" />
        <ObjectStatus state="Success" text="{i18n>compartmentgrid.readyToShip}" />
    </compartmentgrid:header>
    <compartmentgrid:CompartmentGridItem
        key="{ewm>huident}" logPos="{ewm>logPos}"
        columnSpan="{ewm>columnSpan}" rowSpan="{ewm>rowSpan}" />
</compartmentgrid:CompartmentGrid>
```

See: [`GridvisCompartmentGrid.view.xml` lines 196-222](webapp/view/GridvisCompartmentGrid.view.xml#L196-L222). The demo grid also binds `cornerShape`, `height`, `width`, `startCorner`, `selectedKey` and `itemPress`, and its item binds `state` and fills `content`; they are trimmed here.

### Recipe: toggle-off selection feedback

`itemPress` fires on both select and deselect. Compare `key` against `previousSelectedKey` to detect the toggle-off path and surface appropriate feedback.

```typescript
public onItemPress(event: CompartmentGrid$ItemPressEvent): void {
    const key = event.getParameter("key");
    const item = event.getParameter("item");
    const previousSelectedKey = event.getParameter("previousSelectedKey");
    const label = item?.getTitle() || key;
    const isToggleOff = key === previousSelectedKey;
    MessageToast.show(isToggleOff ? `Deselected ${label}` : `Selected ${label}`);
}
```

See: [`GridvisCompartmentGrid.controller.ts` lines 433-446](webapp/controller/GridvisCompartmentGrid.controller.ts#L433-L446).

### Known gotchas

- **Responsive sizing prefers `renderType="Bare"` on wrapping FlexBoxes.** A default-renderType FlexBox wrapper around a `CompartmentGrid` injects a `.sapMFlexItem` div sized to content, which breaks the `max-width: 100%` chain and the CompartmentGrid stops shrinking with the viewport. `Bare` skips the wrapper and the chain holds.
- Pressing an already-selected compartment toggles the selection off: `selectedKey` returns to the empty string. `selectionChanged` is `true`; the handler sees `key === previousSelectedKey`.
- Setting `selectedKey` to a value that no current compartment matches is silent: the stored value is kept and no compartment receives the selected class. This supports late-binding scenarios where the target key is known before the compartment data arrives.
- `CompartmentGrid`'s `header` aggregation is sized for identity content (titles, status badges, icons). For toolbars (action buttons, search inputs, multi-control layouts), wrap the CompartmentGrid in `sap.m.Panel` and use its `headerToolbar` aggregation.
- `columns` and `rows` hard-cap at 9: values above 9 are clamped with a console warning. `logPos` outside the 11..99 range (or with a 0 in the ones place) is rejected, not clamped: the compartment is not placed.
