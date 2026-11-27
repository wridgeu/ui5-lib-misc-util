> [Docs](../README.md) › Modules › `dialog`

# dialog

> API reference below. For consumer recipes (declaring dialogs by key, fluent `.on()` event wiring, stacked-dialog LIFO close, fragment-owned controllers, content-mode overlays) see [Recipes: dialog](../recipes/dialog.md).

Overlay lifecycle management for fragment-based and inline-content (content mode) overlays. Handles dynamic loading of fragments and controllers, deferred event attachment, overlay type detection (Dialog, Popover, ResponsivePopover), dependency ownership, and caching.

> **Credit**: The `DialogManager` / `DialogProvider` / `AbstractDialogController` pattern is based on the dialog management approach presented by the UI5 Team at SAP during [UI5ers Live](https://youtu.be/bTzFt96yYzk?t=560). This implementation adapts and extends the original with promise-based lifecycle, explicit cache modes, dependency target selection, and a focus-restoration fix for popovers.

`DialogManager` is component-scoped. Initialize it in your `Component.init()`:

```typescript
import DialogManager from "ui5/misc/util/dialog/DialogManager";

export default class Component extends UIComponent {
	private dialogManager!: DialogManager;

	public init(): void {
		super.init();
		this.dialogManager = new DialogManager(this, {
			fragmentBasePath: "view/dialogs",
			controllerBasePath: "controller/dialogs",
		});
	}

	public getDialogManager(): DialogManager {
		return this.dialogManager;
	}
	public exit(): void {
		this.dialogManager.destroy();
	}
}
```

Define your dialog configurations as plain typed objects:

```typescript
const MY_DIALOGS = {
	CREATE_ITEM: {
		fragmentName: "CreateItem",
		controllerName: "CreateItemController",
		closeEvents: ["CANCEL", "CREATE"],
	},
	DETAILS_POPOVER: {
		fragmentName: "ItemDetails",
		controllerName: "DetailsController",
		closeEvents: ["EDIT", "DELETE"],
		dependentTarget: "control",
	},
} as const;
```

Open a dialog from any controller:

```typescript
this.getOwnerComponent()
	.getDialogManager()
	.open({
		id: "createDlg",
		owner: this.getView(),
		data: someData,
		...MY_DIALOGS.CREATE_ITEM,
	})
	.on("CREATE", (event) => {
		/* handle create */
	})
	.on("CANCEL", () => {
		/* handle cancel */
	});
```

For a `Popover` or `ResponsivePopover` root, also pass `dockingControl` (the control handed to `openBy()`). Without it the open fails: `DialogManager` logs the error and destroys the provider, so pending `once()` promises reject.

Three handler-registration methods cover three different consumer needs:

- **`.on(eventType, callback)`**: single-fire callback, detached on close. Returns `this` (chainable). Use for fire-and-forget handlers.
- **`.once(eventType): Promise<Event>`**: single-fire promise. Resolves with the event when it fires, or rejects when the dialog closes via any route (`afterClose`, custom `closeEvents`, `close()`, `destroy()`) without firing it. On a provider that is already destroyed it rejects immediately. Returns a promise (terminates chaining). Use with `await` when "fired or aborted" are two distinct outcomes:

```typescript
const provider = this.getOwnerComponent().getDialogManager().open({ ... });
try {
	const event = await provider.once("CONFIRM");
	processConfirmation(event.getParameter("reason"));
} catch {
	// dialog closed without firing CONFIRM
}
```

`.once()` does not impose a timeout. If neither the awaited event nor any close path fires, the promise stays pending. The library has no basis for picking a default (a confirm dialog wants seconds, a worklist could need minutes); consumers that need a deadline wrap the call in `Promise.race`:

```typescript
const event = await Promise.race([
	provider.once("CONFIRM"),
	new Promise<never>((_, reject) => setTimeout(() => reject(new Error("dialog timeout")), 30_000)),
]);
```

- **`.onPersistent(eventType, callback)`**: survives reuse-mode close cycles. In `cacheMode: "destroy"` its lifetime is a single open cycle (`DialogManager.open()` builds a new provider each time), but it still fires on every occurrence within that cycle, and a direct `provider.open()` re-open re-attaches it to the rebuilt overlay; in `cacheMode: "reuse"` it stays attached across cycles until the provider itself is destroyed. Use for cycle-spanning concerns like audit logging or telemetry.

These methods compose on one dialog: `.on("AUDIT", ...).on("WARN", ...).once("CONFIRM")` is a normal pattern.

The rest of `IDialogProvider`:

| Method             | Behavior                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getId()`          | The scoped dialog ID, unique per owner.                                                                                                                 |
| `open()`           | Opens the overlay. A call while opening is a no-op; in reuse mode a later call re-opens the cached overlay.                                             |
| `close()`          | Closes the overlay. A call while opening cancels that open, so the overlay is never shown.                                                              |
| `getController()`  | The fragment's `AbstractDialogController`, or `undefined` when no `controllerName` was configured or loaded.                                            |
| `getCacheMode()`   | `"reuse"` or `"destroy"`.                                                                                                                               |
| `updateData(data)` | Replaces the payload the next open passes to `onData()`.                                                                                                |
| `destroy()`        | Fires `CLOSE`, runs `onExit`, destroys the overlay and releases the controller. The next `DialogManager.open()` with the same id builds a new provider. |
| `isDestroyed()`    | `true` once `destroy()` has been called, from its first line. `DialogManager.open()` replaces a cached provider that reports `true`.                    |

`cacheMode: "reuse"` preserves form state across opens by design: two-way bound model values, input contents, scroll positions, and DOM-only state (validation markers, expanded sections, selected items) all survive a close/reopen cycle. The library does not snapshot or reset bindings; it cannot tell which fields are "persist this" (a chosen tab, a partial entry the user paused on) from "reset this" (a previously-saved order id). `onInit()` runs only on the first open; `onData(data)` runs on every open and is the explicit reset point. Clear in `onData()` exactly the state that should not survive into the next open. Switch to `cacheMode: "destroy"` when recreate-everything semantics fit better than per-field reset discipline.

Fragments that ship their own dedicated controller (configured via `controllerName`) must extend `AbstractDialogController`. The abstract base enforces the lifecycle contract the manager invokes (`onData`, `onInit`, `onBeforeRendering`, `onAfterRendering`, `onExit`) and provides fragment-scoped control lookup plus a `fireDialogEvent` helper for firing custom dialog events:

```typescript
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";
import Dialog from "sap/m/Dialog";

export default class CreateItemController extends AbstractDialogController {
	private formData: { name: string } = { name: "" };

	public onData(data: { name: string }): void {
		this.formData = { ...data };
	}

	public onSave(): void {
		const dialog = this.fragmentById("dialog", Dialog);
		if (dialog) {
			this.fireDialogEvent(dialog, {
				eventId: "CREATE",
				parameters: { data: this.formData },
			});
		}
	}

	public onCancel(): void {
		const dialog = this.fragmentById("dialog", Dialog);
		if (dialog) {
			this.fireDialogEvent(dialog, { eventId: "CANCEL" });
		}
	}
}
```

UI5 names button-press handlers with the same `on…` prefix as the lifecycle hooks, so a button handler like `onSave` and a hook like `onInit` look superficially alike. Only the five names enumerated above are hooks the manager invokes; everything else is a regular method wired by name from the fragment XML (`<Button press=".onSave"/>`).

`getRootControl(type?)` returns the fragment's root control, `undefined` before the fragment has loaded and after the provider is destroyed. `fragmentById(id, type?)` returns a control inside the fragment by its local ID, or `undefined` when none matches. With a `type` (`getRootControl(Dialog)`) the result is typed from it, and a control of another class throws a `TypeError`.

Fragments that do not declare a `controllerName` run against the owner view's controller. In that case, do not extend `AbstractDialogController`: the manager will not call its lifecycle hooks, and the owning controller already has access to the dialog via `this.byId("<id>--<dialogLocalId>")` (fragment controls are prefixed with the fragment id).

```typescript
// In the owner view's controller (e.g. Main.controller.ts):
public openSimpleConfirmDialog(): void {
	this.getOwnerComponent()
		.getDialogManager()
		.open({
			id: "simpleConfirm",
			owner: this.getView(),
			fragmentName: "SimpleConfirm",
		});
}

public onSimpleConfirmAccept(): void {
	this.commitPendingChanges();
	(this.byId("simpleConfirm--dialog") as Dialog | undefined)?.close();
}

public onSimpleConfirmCancel(): void {
	(this.byId("simpleConfirm--dialog") as Dialog | undefined)?.close();
}
```

The fragment gives its root a local id (`<Dialog id="dialog">`) and binds its buttons to those handlers (`<Button press=".onSimpleConfirmAccept"/>`). No subclass, no separate controller file, no event wiring through the provider; useful for trivial dialogs whose logic naturally lives in the opener.

## Initial focus on open

Use UI5's native paths first; the provider does not add a layer for this:

1. **Declarative `initialFocus`.** Set the association on the overlay control in the XML fragment, e.g. `<Dialog initialFocus="scannerInput"> ... </Dialog>`. UI5 runs `_setInitialFocus()` after the open animation completes, so timing is correct without any controller code. In content mode, set it in `configure`, e.g. `configure: (dialog) => dialog.setInitialFocus(nameInput)`, where `nameInput` is created by the `content` factory (which runs, and is awaited, before `configure`).
2. **Auto-fallback.** If `initialFocus` is omitted, the dialog focuses the first focusable element in its content area, then `beginButton`, then `endButton`. Sufficient for most form dialogs with a single primary input.
3. **Dynamic target.** When the focus target depends on data (e.g. focus the scanner input only when the order has zero items, otherwise focus the first list row), wire `provider.on("afterOpen", ...)` after the `open()` call. `afterOpen` fires after the open animation completes and after UI5's own focus assignment, so a `focus()` call there sticks.
4. **Do not use `onAfterRendering`.** It runs synchronously after `dialog.open()` is called, _before_ the animation completes and _before_ UI5's `_setInitialFocus()`. Anything you focus there gets overwritten by UI5 moments later.

## Content mode

For trivial popups and dynamic content where a fragment file plus an `AbstractDialogController` is disproportionate, pass `content` to `DialogManager.open()` instead of `fragmentName`. The lib builds the overlay shell (`sap.m.Dialog` by default; `sap.m.Popover` or `sap.m.ResponsivePopover` via `overlayType`) and reuses the same cache, dependent-target, focus-restoration, and close-event machinery as the fragment path. Demo recipes: [Recipes: Content mode](../recipes/dialog.md#content-mode).

`content` is a string or a factory returning a control, an array of controls, a string, or a Promise of any of those. The provider calls the factory as the owner component each time it builds the overlay: on every open in `cacheMode: "destroy"`, on the first open only in `cacheMode: "reuse"`. The factory optionally receives a `scope` argument; `scope.createId(localId)` returns the owner-view-scoped equivalent of `localId`, matching the ID prefix `Fragment.load` applies (see [_Content factory scope_](#content-factory-scope) below).

Enum-typed fields (`type`, `placement`, `state`) accept the enum value or its string literal: `ButtonType.Reject` and `"Reject"` are equivalent. The enums are named exports of `sap/m/library` and `sap/ui/core/library` (`import { ButtonType, PlacementType } from "sap/m/library";`).

`CacheMode` (`"destroy" | "reuse"`) and `DependentTarget` (`"owner" | "control" | "none"`) are exported string-literal types from both `ui5/misc/util/dialog/DialogManager` and `ui5/misc/util/dialog/DialogProvider`. String literals are assignable directly; import the types only when you need to type a local variable or function parameter explicitly.

Trivial confirm:

```ts
this.dialogManager.open({
	id: "confirmDelete",
	owner: this.getView(),
	content: () => new Text({ text: "Delete this row?" }),
	title: "Confirm",
	beginButton: {
		text: "Delete",
		type: ButtonType.Reject,
		press: (_, close) => {
			/* delete */ close();
		},
	},
	endButton: { text: "Cancel", press: (_, close) => close() },
});
```

`"Popover"` and `"ResponsivePopover"` require `dockingControl`: the type rejects a popover without one, and `open()` rejects at runtime. Pass `dependentTarget: "control"` to inherit the docking control's models and binding context instead of the owner's; the overlay then shares that control's lifetime, so destroying the control destroys the overlay without `afterClose`. The provider is not notified: `onDestroy` does not run, pending `once()` promises do not settle, and `DialogManager` keeps the id registered until the manager is destroyed. In destroy mode, later `open()` calls with that id return the dead provider and show nothing, and `closeLatest()` throws when it reaches that id; in reuse mode, the next `open()` fails and evicts the provider. Close the overlay before the docking control can be destroyed, or keep the default `"owner"`.

When the factory returns a Promise, `open()` awaits it before building the shell, exactly as it awaits a fragment load: nothing is on screen until the content resolves, and the resolved controls are the overlay's content from the first frame, so `configure`, `initialFocus` and UI5's auto-focus fallback all see them. A rejection rejects `open()` and no overlay is built; through `DialogManager` that means a logged error, the id evicted, the provider destroyed, and pending `once()` promises rejected. Catch inside the factory to render a fallback instead of failing the open.

```ts
this.dialogManager.open({
	id: "deepDive",
	owner: this.getView(),
	title: "Deep dive",
	content: () => this._fetchSummary(orderId), // returns a Promise<string>
	endButton: { text: "Close", press: (_, close) => close() },
});
```

For per-open async refresh in `cacheMode: "reuse"`, use `onData`: the factory, and with it the Promise, runs on the first open only.

Because the dialog does not exist while the content loads, it cannot show progress for you: put that on the call site's own trigger, e.g. `button.setBusy(true)` before `open()` and clear it from `await provider.once("afterOpen")`, which settles either way (it rejects when a failed open destroys the provider). Give the trigger `busyIndicatorDelay="0"`, or `sap.ui.core.Control`'s 1s default outlives a shorter load and nothing ever shows.

If you need the shell on screen first instead, do not return a Promise. Return a container synchronously (a `VBox`, or a `FormattedText` you later re-`setHtmlText`) and fill it from `onAfterOpen(overlay)`, guarding the late write with `isDestroyed()` since the provider destroys the container with the overlay; set `contentHeight` so the dialog does not resize when the content lands. Do not reach for `overlay.setBusy(true)` on the shell as a shortcut: its block layer covers the footer buttons too, it is focusable (`tabindex="0"`) and swallows every keydown except Tab, Escape included, so the dialog becomes undismissable while busy. Busy belongs on an inner container whose subtree focus never lands in, not on the shell.

Constraints:

- A string, passed as `content` or produced by the factory, is wrapped in `new Text({ text })`. Return a control when you need something else (e.g. `FormattedText` for HTML, `Label` for a label role).
- `title`, button `text`, and string content are constructor settings, so UI5's binding parser processes them like any other: `{i18n>foo}` resolves against the dialog's inherited model context, and a literal `{` starts a binding (an unbalanced one makes `open()` fail). Wrap literal or user-supplied text in `ManagedObject.escapeSettingsValue()` (`sap/ui/base/ManagedObject`), e.g. `title: ManagedObject.escapeSettingsValue(order.name)`.
- The provider owns the controls the factory returns and destroys them with the overlay. Build fresh controls in the factory instead of handing back instances cached from an earlier call.
- The provider does not prefix content control IDs. Fixed IDs collide as soon as two overlays built with them are alive at once (two dialog `id`s sharing a content builder, or two instances of the owner view); rely on generated IDs. If you need owner-scoped fixed IDs, use `scope.createId(localId)` inside the content factory (see [_Content factory scope_](#content-factory-scope) below).
- `open()` with an `id` the manager still has cached (a destroy-mode dialog until it closes, a reuse-mode dialog until the manager is destroyed) applies at most the new `data`; `content`, `title`, callbacks and every other property come from the call that created the provider.
- `sap.m.Popover` renders `beginButton` / `endButton` in its header, not a footer, so content mode does not accept them for `overlayType: "Popover"`. For header buttons call `setBeginButton` / `setEndButton` in `configure(overlay)`; for footer buttons set a `footer` there, or switch to `overlayType: "ResponsivePopover"`, which renders them in a footer.
- `state` (`sap.ui.core.ValueState`), which `sap.m.Dialog` renders as a severity color band in the header, is Dialog-only: the type rejects it for `Popover` / `ResponsivePopover`.
- The provider applies UI5's `sapUiContentPadding` (1rem) to every shell it builds. A bare `sap.m.Dialog` / `Popover` has no content padding by design, so programmatic content would otherwise sit flush against the overlay edges; in a fragment the author supplies the same thing by hand, either on the root control or with a margin class on the content. Change it in `configure`: `addStyleClass("sapUiNoContentPadding")` (or `removeStyleClass("sapUiContentPadding")`) for full-bleed content such as a `sap.m.List` whose items should reach the edges, or `sapUiResponsiveContentPadding` for screen-width-dependent padding; that one drops to 0 below 600px, which is why it is not the default for an overlay. The class sets `box-sizing: border-box`, so `contentWidth` / `contentHeight` still describe the whole content area.
- Reuse mode without `onData` works (for example for a static help dialog) but logs a one-time warning, since nothing then resets the content between cycles.

## Lifecycle hooks beyond `onData`

In addition to `onData` (per-open data load / reset, awaited before the overlay opens), content mode exposes two more callbacks:

- `onAfterOpen(overlay)`: fires after the open animation completes, once per real open. A reuse-mode reopen after a close fires it again; calling `open()` while the overlay is already open or opening does not. Use for post-open instrumentation or to focus a control dynamically when `initialFocus` set in `configure` is not enough.
- `onDestroy()`: runs whenever the provider destroys the overlay: after every close in `cacheMode: "destroy"`, and on `provider.destroy()` while an overlay is alive, which in `cacheMode: "reuse"` is the only time (through `DialogManager`, at manager teardown). Cleanup hook for caller-owned state tied to the overlay (held references, timers, listeners). For per-close cleanup in either cache mode, listen to the overlay's native `afterClose`: `provider.on("afterClose", ...)` for the current cycle, `provider.onPersistent("afterClose", ...)` for every cycle. `provider.on("CLOSE", ...)` does not work here: `on()` attaches to the overlay, and the overlay never fires `CLOSE`.

## Content factory scope

The content factory receives an optional `scope` argument:

```ts
this.dialogManager.open({
	id: "details",
	owner: this.getView(),
	content: ({ createId }) => {
		const nameInput = new Input({ id: createId("nameInput") });
		return new VBox({ items: [nameInput] });
	},
});
```

`scope.createId(localId)` returns `owner.createId(localId)`, so the resulting ID is prefixed the same way `Fragment.load` would prefix it. This ensures the control is findable via `view.byId("nameInput")` and avoids collisions when the same factory runs for different owner views. The `scope` argument is optional; zero-parameter factories work as-is.

`scope.controller` is the owner view's controller. Pass it as `Fragment.load`'s `controller` when the factory loads an XML fragment as content, so handlers such as `press=".onSave"` resolve against it. It is `undefined` when the owner view declares no `controllerName`.

## `configure(overlay)` escape hatch

```ts
this.dialogManager.open({
	id: "x",
	owner: this.getView(),
	content: ...,
	configure: (overlay) => {
		overlay.setDraggable(true);
		overlay.addStyleClass("myAppCustomDialog");
	},
});
```

`overlay` is typed for the selected `overlayType` (`Dialog`, `Popover` or `ResponsivePopover`), so no cast is needed. Runs once per built overlay, after it is attached to its dependent target and before `open()`. Do not call `open` / `close` from inside `configure`.

## `openPopover(dockingControl, content, options?)`

Sugar for opening a `sap.m.Popover` in content mode without spelling out `overlayType`, `id`, and `owner` every time:

```ts
this.dialogManager.openPopover(
	this.byId("infoBtn") as Control,
	({ createId }) => new VBox({ id: createId("body"), items: [new Text({ text: "Info" })] }),
	{ placement: PlacementType.Bottom },
);
```

`openPopover` walks the docking control's parent chain to find the owner view automatically. Pass `options.owner` to override when the control is not yet attached to a view. The `id` is derived from the docking control's local ID (`localId--popover`) and owner-scoped via `createId`; pass `options.id` to override. All other `open()` content-mode properties (`data`, `dependentTarget`, `placement`, `title`, `contentWidth`, `contentHeight`, `cacheMode`, `configure`, `onAfterOpen`, `onData`, `onDestroy`, `closeEvents`, `lazyLibraries`) are forwarded unchanged.

Throws if `owner` cannot be derived and is not provided.

> For the demo-app walkthrough see [Recipes: Recipe: `openPopover` sugar for an anchored popover](../recipes/dialog.md#recipe-openpopover-sugar-for-an-anchored-popover).
