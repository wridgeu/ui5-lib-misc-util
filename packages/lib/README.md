<p align="center">
  <a href="https://www.npmjs.com/package/ui5-lib-misc-util"><img src="https://img.shields.io/npm/v/ui5-lib-misc-util.svg" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License"></a>
  <a href="https://openui5.org/"><img src="https://img.shields.io/badge/OpenUI5-1.127.0-green.svg" alt="UI5"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-strict-blue.svg" alt="TypeScript"></a>
</p>

<h1 align="center">ui5-lib-misc-util</h1>

> Part of the [ui5-lib-misc-util](https://github.com/wridgeu/ui5-lib-misc-util#readme) monorepo.

Reusable UI5 utility patterns for OpenUI5 1.127+ applications, packaged as a single library (`ui5.misc.util`).

This README is the API reference. For working recipes see the [demo-app README](../demo-app/README.md); to lift one module into your own project, see the [Extraction Guide](../../docs/extraction-guide.md).

> [!IMPORTANT]
> **UI5 compatibility**
> Supported package baseline: OpenUI5 1.127.0.
> The library's `gridvis` controls reference SAP theme CSS custom properties (`var(--sap*)`). At 1.127+ the SAP themes ship these as first-class CSS variables on `:root`, so no bootstrap flag or manifest setting is needed.
> The library ships theme CSS for the Horizon family only (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`). Under other themes such as Quartz (`sap_fiori_3*`), UI5 does not fall back to the library's `base` CSS, so the `gridvis` controls render unstyled.
> To use the library on OpenUI5 1.120-1.126, see [Using the library on OpenUI5 1.120-1.126](#using-the-library-on-openui5-1120-1126).

## Table of Contents

- [Installation](#installation): [installed package](#1-installed-package--ui5-tooling-default) · [source package](#2-source-package--ui5-tooling-transpilation) · [static middleware](#3-static-middleware-escape-hatch) · [OpenUI5 1.120-1.126](#using-the-library-on-openui5-1120-1126)
- [TypeScript](#typescript)
- [Modules](#modules): [dialog](#dialog) · [messaging](#messaging) · [messageBoxSequencer](#messageboxsequencer) · [websocket](#websocket) · [odata](#odata) · [focus](#focus) · [actions](#actions) · [scanner](#scanner)
- [gridvis controls](#gridvis-controls)
  - [Choosing a gridvis control](#gridvis-chooser)
  - Controls: [cellgrid](#gridviscellgrid) · [basiccellgrid](#gridvisbasiccellgrid) · [compartmentgrid](#gridviscompartmentgrid) · [dynamicgrid](#gridvisdynamicgrid)
  - Shared: [types](#shared-types) · [placement contract](#placement-contract-cellgrid-and-basiccellgrid) · [state styling contract](#state-styling-contract) · [data validation policy](#data-validation-policy) · [data binding hazards](#data-binding-hazards) · [binding to a production OData service](#binding-to-a-production-odata-service)
- [Validation and typing at boundaries](#validation-and-typing-at-boundaries)
- [Out-of-scope features](#out-of-scope-features)
- [Extraction and compatibility](#extraction-and-compatibility)
- [License](#license)

## Installation

Install from npm:

```bash
npm install ui5-lib-misc-util
```

The package ships:

- the UI5 source project (`src/`, `ui5.yaml`) for source-first development
- the prebuilt distributable under `dist/resources/ui5/misc/util/`
- build metadata under `dist/.ui5/build-manifest.json`

That gives you 3 supported consumption modes. No project shim is required.

Before choosing a mode, declare the library in your app `manifest.json`:

```json
{
	"sap.ui5": {
		"dependencies": {
			"libs": {
				"ui5.misc.util": {}
			}
		}
	}
}
```

### 1. Installed package + UI5 Tooling (default)

Recommended for published/runtime usage.

Keep the library in `manifest.json` and let UI5 Tooling resolve it from `node_modules`.

If your app build should copy the library resources into the app `dist/`, add the UI5 project name to `builder.settings.includeDependency`:

```yaml
builder:
  settings:
    includeDependency:
      - ui5.misc.util
```

Notes:

- Use the UI5 project name `ui5.misc.util` here, not the npm package name `ui5-lib-misc-util`.
- `includeDependency` is a build concern. `ui5 serve` can resolve the installed UI5 dependency without it.
- The packaged build manifest exists so the distributable can be reused as a build result in dist-based setups instead of always rebuilding from source.

If you deploy the built app to a plain static server while bootstrapping UI5 from CDN, also map the library namespace to the copied `resources/` folder:

```html
<script
	id="sap-ui-bootstrap"
	src="https://sdk.openui5.org/resources/sap-ui-core.js"
	data-sap-ui-resource-roots='{
    "my.app": "./",
    "ui5.misc.util": "./resources/ui5/misc/util/"
  }'
	data-sap-ui-on-init="module:sap/ui/core/ComponentSupport"
	data-sap-ui-async="true"
></script>
```

### 2. Source package + UI5 Tooling transpilation

Recommended for monorepos and local development when you want to work against the library source instead of the prebuilt distributable.

Enable dependency transpilation in the dev server middleware (the build task ignores `transpileDependencies`):

```yaml
builder:
  customTasks:
    - name: ui5-tooling-transpile-task
      afterTask: replaceVersion
      configuration:
        transformTypeScript:
          allowDeclareFields: true
server:
  customMiddleware:
    - name: ui5-tooling-transpile-middleware
      afterMiddleware: compression
      configuration:
        transpileDependencies: true
        transformTypeScript:
          allowDeclareFields: true
```

Notes:

- No `framework.libraries` entry is required for `ui5.misc.util`; this is a custom UI5 dependency, not a framework library.
- Keep using the `manifest.json` dependency shown above.
- If your app build should include the library resources in its own `dist/`, keep `builder.settings.includeDependency: [ui5.misc.util]` in addition to the transpile setup.

### 3. Static middleware escape hatch

Use this when you want explicit runtime serving from the dependency's distributable and do not want the dependency to participate in your app's UI5 dependency resolution.

```bash
npm install -D ui5-middleware-servestatic
```

```yaml
server:
  customMiddleware:
    - name: ui5-middleware-servestatic
      afterMiddleware: compression
      mountPath: /resources/ui5/misc/util/
      configuration:
        npmPackagePath: ui5-lib-misc-util/dist/resources/ui5/misc/util
```

Notes:

- This is mainly a dev-server/runtime option.
- If you need the library resources inside the app build output as well, prefer mode 1 with `includeDependency`, or copy the resources explicitly as part of your deployment process.

### Using the library on OpenUI5 1.120-1.126

Pre-1.127, the SAP theme tokens are not declared on `:root` by default, so the `var(--sap*)` references in the library defaults fall back to `initial` (transparent backgrounds, missing borders). Three options:

1. **Upgrade to OpenUI5/SAPUI5 1.127+.** Cleanest path; nothing else to configure.
2. **Opt into CSS variables via the bootstrap flag.** Add `data-sap-ui-xx-css-variables="true"` to the `<script id="sap-ui-bootstrap">` tag in `index.html`. The flag instructs the theme loader to additionally load `css_variables.css`, which declares the `--sap*` properties. There is no `manifest.json` equivalent: the flag is consumed before any component is instantiated. The flag was removed in 1.127; it only exists on 1.120-1.126.
3. **Ship literal-color override CSS for the state classes** (not `var(--sap*)`). Declare via `manifest.json > sap.ui5.resources.css`. Because the defaults fall back to transparent on pre-1.127, the override replaces them entirely.

## TypeScript

Add the package to your `tsconfig.json` types:

```json
{
	"compilerOptions": {
		"types": ["@openui5/types", "ui5-lib-misc-util"]
	}
}
```

`@sapui5/types` works as well.

## Modules

Each module is independent: no module imports another, so any one can be [extracted](#extraction-and-compatibility) on its own. The `gridvis` controls have [their own section](#gridvis-controls).

### dialog

> API reference below. For consumer recipes (declaring dialogs by key, fluent `.on()` event wiring, stacked-dialog LIFO close, fragment-owned controllers, content-mode overlays) see [demo-app README § dialog](../demo-app/README.md#dialog).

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

#### Initial focus on open

Use UI5's native paths first; the provider does not add a layer for this:

1. **Declarative `initialFocus`.** Set the association on the overlay control in the XML fragment, e.g. `<Dialog initialFocus="scannerInput"> ... </Dialog>`. UI5 runs `_setInitialFocus()` after the open animation completes, so timing is correct without any controller code. In content mode, set it in `configure`, e.g. `configure: (dialog) => dialog.setInitialFocus(nameInput)`, where `nameInput` is created by the `content` factory (which runs, and is awaited, before `configure`).
2. **Auto-fallback.** If `initialFocus` is omitted, the dialog focuses the first focusable element in its content area, then `beginButton`, then `endButton`. Sufficient for most form dialogs with a single primary input.
3. **Dynamic target.** When the focus target depends on data (e.g. focus the scanner input only when the order has zero items, otherwise focus the first list row), wire `provider.on("afterOpen", ...)` after the `open()` call. `afterOpen` fires after the open animation completes and after UI5's own focus assignment, so a `focus()` call there sticks.
4. **Do not use `onAfterRendering`.** It runs synchronously after `dialog.open()` is called, _before_ the animation completes and _before_ UI5's `_setInitialFocus()`. Anything you focus there gets overwritten by UI5 moments later.

#### Content mode

For trivial popups and dynamic content where a fragment file plus an `AbstractDialogController` is disproportionate, pass `content` to `DialogManager.open()` instead of `fragmentName`. The lib builds the overlay shell (`sap.m.Dialog` by default; `sap.m.Popover` or `sap.m.ResponsivePopover` via `overlayType`) and reuses the same cache, dependent-target, focus-restoration, and close-event machinery as the fragment path. Demo recipes: [demo-app README § Content mode](../demo-app/README.md#content-mode).

`content` is a string or a factory returning a control, an array of controls, a string, or a Promise of any of those. The provider calls the factory as the owner component each time it builds the overlay: on every open in `cacheMode: "destroy"`, on the first open only in `cacheMode: "reuse"`. The factory optionally receives a `scope` argument; `scope.createId(localId)` returns the owner-view-scoped equivalent of `localId`, matching the ID prefix `Fragment.load` applies (see [_Content factory scope_](#content-factory-scope) below).

Enum-typed fields (`type`, `placement`, `state`) accept the enum value or its string literal: `ButtonType.Reject` and `"Reject"` are equivalent. The enums are named exports of `sap/m/library` and `sap/ui/core/library` (`import { ButtonType, PlacementType } from "sap/m/library";`).

`CacheMode` (`"destroy" | "reuse"`) and `DependentTarget` (`"owner" | "control" | "none"`) are exported string-literal types from `ui5/misc/util/dialog/DialogProvider`. String literals are assignable directly; import the types only when you need to type a local variable or function parameter explicitly.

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

#### Lifecycle hooks beyond `onData`

In addition to `onData` (per-open data load / reset, awaited before the overlay opens), content mode exposes two more callbacks:

- `onAfterOpen(overlay)`: fires after the open animation completes, once per real open. A reuse-mode reopen after a close fires it again; calling `open()` while the overlay is already open or opening does not. Use for post-open instrumentation or to focus a control dynamically when `initialFocus` set in `configure` is not enough.
- `onDestroy()`: runs whenever the provider destroys the overlay: after every close in `cacheMode: "destroy"`, and on `provider.destroy()` while an overlay is alive, which in `cacheMode: "reuse"` is the only time (through `DialogManager`, at manager teardown). Cleanup hook for caller-owned state tied to the overlay (held references, timers, listeners). For per-close cleanup in either cache mode, listen to the overlay's native `afterClose`: `provider.on("afterClose", ...)` for the current cycle, `provider.onPersistent("afterClose", ...)` for every cycle. `provider.on("CLOSE", ...)` does not work here: `on()` attaches to the overlay, and the overlay never fires `CLOSE`.

#### Content factory scope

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

#### `configure(overlay)` escape hatch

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

#### `openPopover(dockingControl, content, options?)`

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

> For the demo-app walkthrough see [demo-app README § Recipe: `openPopover` sugar for an anchored popover](../demo-app/README.md#recipe-openpopover-sugar-for-an-anchored-popover).

### messaging

> API reference below. For consumer recipes (display-mode routing, convenience methods, i18n-aware call sites, `addMessage` / `clearMessages` persistence, `confirm` with index-based `onClose`) see [demo-app README § messaging](../demo-app/README.md#messaging). The `attachToModel` / dispatcher / Layer C flows pair with the [odata](../demo-app/README.md#odata) demo.

Centralized, component-scoped message handling with display mode control, HTTP error categorization, and integration with UI5's global `MessageModel`. `MessageHandler` is itself a `sap.ui.core.message.MessageProcessor`: it registers with `sap/ui/core/Messaging` on construction and tags every message it produces with `processor: this`, the same pattern UI5's own producers (`ControlMessageProcessor`, V2 / V4 `ODataModel`) follow. Destroying the handler unregisters that scope automatically and drops every message scoped to it.

```typescript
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

```typescript
const bundle = await this.getOwnerComponent().getModel("i18n").getResourceBundle();
handler.showSuccess(bundle.getText("success.saved") ?? "");
```

For frequent parameterized lookups, a `BaseController` helper keeps call sites short:

```typescript
// BaseController.ts
public async showI18n(
	type: "success" | "error" | "warning" | "info",
	key: string,
	args?: string[],
	options?: IShowMethodOptions,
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

Display modes: `TOAST` (transient), `BOX` (modal), `POPOVER` (non-intrusive via MessageModel).

```typescript
// Convenience methods with default display modes
handler.showError("Loading failed", { error }); // default: BOX
handler.showSuccess("Saved"); // default: TOAST
handler.showWarning("Unsaved changes"); // default: BOX
handler.showInfo("Hint text"); // default: TOAST

// HTTP error handling with auto-categorization
handler.handleHttpError(error, "Request failed");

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

`onClose` receives the index of the chosen action, or `-1` when the box is dismissed. `MessageBox` stacks boxes, and each call is tracked on its own: every box delivers its own click when the user answers it, so one shared `onClose` passed to several `confirm()` calls receives exactly one result per call. `destroy()` closes every box still on screen and settles each one: with the action the user had already pressed while it was closing, else `-1`. The consumer callback never runs a second time.

#### Display surfaces: bound popover vs. imperative dialog

The handler supports two independent ways to surface messages. Pick one per application, or combine them for different scopes.

1. **Bound `MessagePopover` (canonical Fiori pattern).** Bind a `sap.m.MessagePopover` in your app shell to `handler.getMessageModel()`. Messages accumulate in the model and the popover updates live through binding. No imperative `messageChange` handling, and a new message arriving while the popover is open simply appears in the list. Best when the app has a persistent footer indicator with a message count. The library does not auto-wire this; consumers compose the button and popover themselves. See the [Fiori Message Popover design guideline](https://www.sap.com/design-system/fiori-design-web/ui-elements/message-popover/) for the recommended composition and interaction patterns.

2. **Imperative `showMessageView` dialog.** Each call opens a one-shot `sap.m.Dialog` containing a `sap.m.MessageView` for the given batch, titled and colored by the hardest severity. The dialog is destroyed on close. Calling `showMessageView` during an open dialog replaces it: this is not a queue and it does not accumulate messages across calls. Best for freestyle apps that want a forced-to-front modal instead of a popover.

`attachToModel`'s routing is batch-scoped: a batch of 2+ goes through `showMessageView`, a single surviving message goes through the convenience flow (`MessageBox` / `MessageToast`). A single message arriving during an open `showMessageView` dialog therefore pops a separate `MessageBox` on top of the dialog; consumers who want live accumulation should wire pattern 1 instead, or provide a `dispatcher` that manages its own surface (see scenario 4 below).

#### Attaching to a MessageProcessor

`attachToModel(processor, options?)` subscribes to a `MessageProcessor`'s `messageChange` event and routes incoming messages through the handler's display pipeline. Every UI5 model extends `sap.ui.model.Model`, which extends `sap.ui.core.message.MessageProcessor`, and both V2 and V4 `ODataModel` write through `sap/ui/core/Messaging`, which fires `messageChange` on every affected processor. A single listener therefore works uniformly across V2 and V4.

```typescript
handler.attachToModel(this.getModel() as ODataModel, {
	// Suppress display of specific messages without removing them
	// from the global MessageModel (a MessagePopover sees them).
	filter: (msg) => msg.getCode() !== "INFORMATIONAL_TRACE",

	// Reshape or drop. Returning null also removes the message
	// from the global MessageModel. Under POPOVER a single rewritten
	// message is not written back; the popover shows the original.
	transform: (msg) => (msg.getType() === "Success" ? null : msg),

	// Default display mode for a single surviving message.
	displayMode: MessageDisplayMode.BOX,

	// Drop duplicates by {type, text, target} while an identical message
	// is still in the global MessageModel. Enabled by default.
	dedupe: true,
	normalizePunctuation: true, // treats "Foo" and "Foo." as equal
});
```

Batches of 2+ surviving messages dispatch through `showMessageView`, which opens a single `sap.m.Dialog` containing an `sap.m.MessageView`. The dialog's state and title follow the hardest severity in the batch (`Error > Warning > Information > Success > None`). Consumers can also invoke it directly:

```typescript
handler.showMessageView(someMessages, {
	title: "Errors",
	groupName: "Batch", // groups the items under this header; omit for an ungrouped list
	onClose: (closedByUser) => {
		if (closedByUser) refresh();
	},
});
```

`onClose(closedByUser, replaced)` runs once per dialog. A user dismissal reports `(true)`. When a later `showMessageView` replaces the dialog, or `destroy()` runs while it is open or still closing, it reports `(false, true)`.

Calling `attachToModel` twice with the same processor replaces the prior subscription (detach + re-attach with the new options). Different processors keep independent subscriptions. `detachFromModel(processor)` removes one subscription (no-op when not attached); all subscriptions are detached in `destroy()`.

#### V2 vs V4 message pipelines

`attachToModel` routes whatever the model's internal message parser produces.

V2 exposes non-standard response headers through the public `bindableResponseHeaders` model setting: listed headers land at the entity's `__metadata/headers`, from where app code can turn them into messages (Layer C below). `ODataModel#setMessageParser` exists at runtime but is not public API in 1.127 or 1.140 (no `@public` tag, absent from `@openui5/types`), and constructing an `ODataMessageParser` needs the model's internal `ODataMetadata` instance, so a parser subclass is not a supported extension point.

V4 has no equivalent. The model handles `sap-messages` headers and `@Common.Messages` annotations natively, behind private internals. For non-standard custom messages in V4, the practical paths are: a side-channel `fetch()` after the binding resolves (see the demo's Layer C handler below), a `fetch` interceptor at the global level, or a thin model wrapper.

#### HTTP error categorization

`handleHttpError(error, text, options?)` extracts the HTTP status from `error.status` / `error.statusCode`, runs it through a categorizer, logs with the resolved category, and shows the result through `show()`. The default status-to-category mapping lives on the `ErrorCategory` enum: `NETWORK` (status 0 / undefined), `AUTHENTICATION` (401), `AUTHORIZATION` (403), `NOT_FOUND` (404), `VALIDATION` (422), `BUSINESS_LOGIC` (other 4xx), `TECHNICAL` (5xx), `UNKNOWN` (anything else).

The status is normalised to a number before reaching the categorizer: V2 ODataModel batched-response errors carry `statusCode` as a string (`"404"`), and `Number()` coercion lets the same `===` checks fire for both shapes. A non-numeric source (e.g. `status: "abc"`) coerces to `NaN`; the default categorizer falls through to `UNKNOWN` because every comparison against `NaN` is false. A custom categorizer that combines `===` and `>=` checks should account for `NaN` (typically by returning UNKNOWN in the final `else`).

The default routes every category as `MessageType.Error` + `MessageDisplayMode.BOX`. To change that app-wide, pass a `categorize` callback to the constructor. The callback receives the error and the extracted status, and returns the routing decision:

```typescript
import MessageType from "sap/ui/core/message/MessageType";
import MessageHandler, {
	ErrorCategory,
	MessageDisplayMode,
} from "ui5/misc/util/messaging/MessageHandler";

this.messageHandler = new MessageHandler({
	categorize: (_error, status) => {
		if (status === 422) {
			return {
				category: ErrorCategory.VALIDATION,
				type: MessageType.Warning,
				displayMode: MessageDisplayMode.POPOVER,
			};
		}
		// Fall through to default-ish routing for everything else.
		return {
			category: ErrorCategory.TECHNICAL,
			type: MessageType.Error,
			displayMode: MessageDisplayMode.BOX,
		};
	},
});
```

Use `messageHandler.setCategorize(fn)` to swap the callback at runtime. Per-call options on `handleHttpError(error, text, options)` (`type`, `displayMode`, `title`) win over the categorizer's result, so one call can override the app-wide routing without replacing the categorizer.

#### Integration scenarios

##### Scenario 1: backend messages only (V2 or V4 ODataModel)

Backend-parsed messages have the `ODataModel` as their processor. Attach to the model and everything returned by the service (validation errors in the payload, `sap-message` headers, `__metadata.messages`) flows through the pipeline:

```typescript
handler.attachToModel(this.getModel() as ODataModel);
```

##### Scenario 2: client-side control validation (Input / type constraints)

UI5 registers control validation failures on a separate processor: the `sap.ui.core.message.ControlMessageProcessor` singleton. When a `sap.m.Input` fails its attached `sap.ui.model.type.*` validation, UI5 emits a `Message` with that singleton as the processor, _not_ the model the input is bound to. To route client-side validation errors through the same pipeline, attach the singleton:

```typescript
import ControlMessageProcessor from "sap/ui/core/message/ControlMessageProcessor";

// ControlMessageProcessor's constructor is a singleton, so `new` always
// returns the same shared instance UI5 uses internally.
handler.attachToModel(new ControlMessageProcessor(), {
	displayMode: MessageDisplayMode.TOAST,
});
```

##### Scenario 3: both at once, routed differently

Backend messages and validation messages have different ergonomics (backend errors often deserve a modal; validation errors are usually inline-plus-toast). Two attachments with different options keep the flows independent:

```typescript
handler.attachToModel(odataModel, { displayMode: MessageDisplayMode.BOX });
handler.attachToModel(new ControlMessageProcessor(), { displayMode: MessageDisplayMode.TOAST });
```

##### Scenario 4: custom dispatch (own dialog, MessagePopover, queue)

Set `dispatcher` on the options to take full control of rendering. When a dispatcher is provided, the default single-message `_showMessageBox` / `MessageToast` path _and_ the batch `showMessageView` path are bypassed. The dispatcher is called with one or more messages that passed `filter` / `transform` / `dedupe`:

```typescript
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

##### Async callbacks

The fire-and-forget callbacks `dispatcher`, `showMessageView`'s `onClose`, and `confirm`'s `onClose` accept `void | Promise<void>`. Returning a Promise is supported; rejections are captured and logged via `Log.error` under the `ui5.misc.util.messaging.MessageHandler` component. The library does not `await` these callbacks; they remain fire-and-forget by design.

The pipeline-shaping callbacks `filter` and `transform` stay strictly synchronous because they run inside the synchronous `messageChange` event handler. Returning a Promise from them is a type error in TypeScript; in untyped JS the returned Promise is a truthy non-boolean, so `filter` always passes and `transform` returns the Promise object itself instead of a `Message`, neither of which is what a consumer would intend.

If a consumer's `onClose` Promise rejects after the `MessageHandler` is destroyed, the rejection is suppressed (no log) so the rejection cannot trigger application logic against a torn-down component.

#### Scope: what this library does, and what it doesn't

| In scope                                                                                                                        | Out of scope (by design)                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Display pipeline: filter, transform, dedupe, single / batch dispatch, custom dispatcher                                         | Replacing UI5's validation framework or `Messaging` service                                  |
| `MessageBox` / `MessageToast` / `MessageView` integration (plain-string API; `sap.m`-localized fallback titles and close label) | Automatic `MessagePopover` wiring (consumers bind it themselves against `getMessageModel()`) |
| Component-scoped lifecycle and cleanup                                                                                          | Fiori Elements' `SAP__Messages` side-effects annotation handling                             |
| HTTP error categorization helper                                                                                                | Draft vs. transition message semantics, 412/503 retry logic                                  |
| Hardest-severity aggregation for batch dialogs                                                                                  | Automatic inline field-highlighting (UI5 does this via the binding's DataState)              |

Fiori Elements apps get much of the above automatically (MessagePopover in edit mode, MessageView for unbound messages, toast for single-success transitions, side-effects-driven refresh). This library targets consumers who are _not_ building on Fiori Elements, or who need to augment its behavior: freestyle apps, custom list/detail flows, WebSocket-driven screens. Consumers who need Fiori-Elements semantics should use Fiori Elements directly; this library complements, not replaces, either UI5's `Messaging` primitive or Fiori Elements' opinionated layer on top.

##### Layers A / B / C: where to customize, and how each feeds the pipeline

`attachToModel` operates at **Layer B**: it filters and transforms messages that have already been parsed into `sap.ui.core.message.Message` instances and added to UI5's MessageModel. Two other layers compose with it.

**Layer A: UI5's own `ODataMessageParser`.** The model's built-in parser turns `sap-message` headers and error bodies into `Message` instances, the default dispatch path puts them in the MessageModel, `messageChange` fires on the model, and `attachToModel`'s `filter` / `transform` / `dispatcher` then decide how to display them. Neither V2 nor V4 offers a public hook to replace the parser (see [V2 vs V4 message pipelines](#v2-vs-v4-message-pipelines)), so backend shapes it does not understand (non-standard headers, custom severity encoding) are handled at Layer C.

**Layer C: runtime message synthesis.** When the transport itself hides the error from UI5 (e.g. HTTP 200 with an embedded error envelope such as `{status: "ERROR", errorMessage: "..."}`, a non-standard response header, or a non-OData response shape the parser cannot read), the parser does not report it. Detect the condition in a per-request success callback or a thin service wrapper, then synthesize a `Message` manually and push it into `Messaging`. The critical field is `processor`: set it to the attached model so `Messaging.updateMessages` has a processor to fire `messageChange` on.

```typescript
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

### messageBoxSequencer

> API reference below. For consumer recipes (batched queueing with a template, single-message queueing, per-box `MessageBox` options override) see [demo-app README § messageBoxSequencer](../demo-app/README.md#messageboxsequencer).

Ensures `MessageBox` dialogs are shown one at a time in FIFO order. While a MessageBox opened through this sequencer is still open, subsequent `handleMessage` calls are queued and shown one by one as each box closes. MessageBoxes opened elsewhere (`MessageBox.*` directly, `MessageHandler`) are not tracked.

```typescript
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

// In Component.init()
this.messageBoxSequencer = new MessageBoxSequencer();

// Usage: calls arriving while a box is open get queued
this.messageBoxSequencer.handleMessage("First message");
this.messageBoxSequencer.handleMessage("Second message"); // shown after first is closed
this.messageBoxSequencer.handleMessage("Third message", { icon: MessageBox.Icon.WARNING });
```

Results are per call: pass `onClose(action)` in each call's options. `getQueueDepth()` returns the number of waiting messages (excluding the one on screen), and `clear()` drops the queue while leaving the open box alone. `destroy()` closes the open box and discards the queue; `handleMessage` calls after it are no-ops.

### websocket

> API reference below. For consumer recipes (component-scoped lifecycle, PCP opt-in, raw transport vs action router, retry-strategy events, server-initiated disconnect scenarios, failing-endpoint simulator, and the sibling UI5 custom middleware that mocks the server end for local development) see [demo-app README § websocket](../demo-app/README.md#websocket).

Two-layer API: a transport-only `WebSocketService` and an opt-in `WebSocketActionRouter` that composes it.

```ts
import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

// Layer 1: transport. Open, send, close, retry, lifecycle events. No
// routing opinion. Constructor accepts optional WebSocketServiceSettings.
const svc = new WebSocketService();
svc.attachOpen(() => console.log("connected"));
svc.attachMessage((event) => {
	const data = event.getParameter("data");
	const pcpFields = event.getParameter("pcpFields");
	// Every inbound frame, raw. No parsing, no filtering.
});
svc.setupConnection("/ws/notifications", true);
svc.send("payload", { action: "X" }); // raw send with optional PCP custom header

// Layer 2 (opt-in): action router built on top of the same service.
const router = new WebSocketActionRouter(svc);
router.registerAction("NOTIFICATION", (data) => showNotification(data)); // data: unknown
router.registerAction("ORDER_UPDATE", OrderUpdate, (update) => applyUpdate(update)); // validated, typed
router.sendAction("ORDER_UPDATE", { orderId: "1000001" });

// Both observers fire on every NOTIFICATION frame: the router invokes the
// registered handler, and any service.attachMessage listener also
// receives the raw frame. They are independent.
```

A handler registered without a parser receives the payload as `unknown`. Pass a parser between the name and the handler to check every payload before the handler sees it; the handler's parameter type is inferred from the parser. The parser is either a [Standard Schema](#schema-validation-at-boundaries) (Zod, Valibot, ArkType, ...) or a function that returns the value or throws. A payload the parser rejects is logged as an error and the handler is skipped. Dispatch is synchronous and in frame order, so a schema that validates asynchronously is refused the same way rather than awaited.

`WebSocketService` extends `EventProvider` and ships hand-written typed `attachX` / `detachX` wrappers per event in `WebSocketServiceEventMap` (`open`, `error`, `close`, `message`, `retryScheduled`, `retryReset`, `retryMaxAttemptsReached`, `heartbeatProbe`). The matching `fireX` wrappers exist as `protected` for subclasses; consumers should never fire transport events on a service they do not own. For once-semantics use the inherited `attachEventOnce("open", handler)`; the inherited `attachEvent` / `detachEvent` remain as untyped escape hatches.

`WebSocketServiceSettings` (all optional, in ms):

| Setting              | Default                 | Effect                                                                                                     |
| -------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| `initialDelay`       | `1000`                  | Delay before the first reconnect attempt.                                                                  |
| `maxDelay`           | `16000`                 | Upper bound for the exponentially growing delay.                                                           |
| `maxAttempts`        | `10`                    | Reconnect attempts before `retryMaxAttemptsReached` fires and retrying stops.                              |
| `maxJitter`          | `3000`                  | Maximum random jitter added to each delay.                                                                 |
| `stabilityThreshold` | `1000`                  | Time a connection must stay open before the retry counter resets. `0` resets on every open.                |
| `heartbeatInterval`  | `0`                     | Probe cadence; `0` disables the heartbeat. See [Heartbeat / stall detection](#heartbeat--stall-detection). |
| `heartbeatTimeout`   | `2 * heartbeatInterval` | Watchdog deadline counted from the last inbound frame. Ignored when `heartbeatInterval` is `0`.            |

| Method                          | Behavior                                                                                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setupConnection(url, usePCP?)` | Opens a plain `WebSocket`, or a `SapPcpWebSocket` when `usePCP` is `true`. Logs a warning and keeps the bound socket if one exists; call `close()` first to switch endpoints. |
| `send(payload, pcpFields?)`     | Sends a raw frame. `pcpFields` become PCP custom header fields; on a plain socket they are dropped with a warning and the payload is still sent.                              |
| `isConnected()`                 | `true` while the bound socket is OPEN.                                                                                                                                        |
| `isPCP()`                       | `true` when the bound socket is a `SapPcpWebSocket`; `false` when none is bound.                                                                                              |
| `close()`                       | Cancels a pending reconnect, closes the socket and fires `close` with `code: undefined`.                                                                                      |
| `destroy()`                     | Closes, destroys the retry strategy and refuses later `setupConnection()` calls.                                                                                              |

#### Heartbeat / stall detection

A network drop without a TCP `close` (radio out of range, NAT translation expiring, sleeping handheld device) leaves the socket in OPEN state forever; the retry path never fires because no close event arrives. The heartbeat is the opt-in cure: setting `heartbeatInterval` arms an inbound-message-driven watchdog and a periodic probe event. Default 0 disables it.

- `heartbeatInterval` (ms): probe cadence.
- `heartbeatTimeout` (ms): watchdog deadline, separate from the probe interval. Useful when network latency is variable. Defaults to `2 * heartbeatInterval`. Counted from the last inbound frame, not from the probe, so it must exceed `heartbeatInterval` plus the probe round-trip time.
- `heartbeatProbe` event: fires every `heartbeatInterval` while a socket is OPEN. The library sends nothing on its own; the listener decides the payload (a PCP `ping` action, a `{ "op": "ping" }` JSON envelope, or whatever the peer expects).

When no inbound frame arrives within `heartbeatTimeout`, the service closes the underlying socket; `_onClose` runs as for any peer-initiated close, and the retry strategy schedules a reconnect against the same URL, whatever close code the peer echoes. The watchdog re-arms automatically against each new socket.

The service intentionally does not ship a default payload. Like `ws` for Node, it sits at the transport layer, not the protocol layer. Libraries that bake in a default heartbeat (Socket.IO, Phoenix Channels, SignalR) own both ends of the wire format and can ship one shape. This service wraps UI5's `WebSocket` / `SapPcpWebSocket` against whatever backend the consumer brings, so any default would be wrong for half of them. For first-time consumers without an opinion, comparable libraries land at: Phoenix 30 s, Socket.IO 25 s / 20 s, SignalR 15 s / 30 s. Match the latency tolerance of your backend.

The watchdog is inbound-driven, so consumers whose server already sends periodic frames (push notifications, server-side keep-alive, telemetry) do not need to attach `heartbeatProbe` at all. The watchdog resets on any inbound message; the probe event is only required for an otherwise idle channel.

```ts
const svc = new WebSocketService({ heartbeatInterval: 30_000 });
const router = new WebSocketActionRouter(svc);
svc.attachHeartbeatProbe(() => router.sendAction("ping"));
svc.setupConnection("/ws/notifications", true);
```

`WebSocketActionRouter` extends `BaseObject` and takes a `WebSocketService` plus an optional `WebSocketActionRouterOptions` bag. PCP frames carry the routing key in a configurable PCP custom header field (`actionHeader`, default `"action"`) with the payload as the body; plain frames carry a `{ action, data }` JSON envelope as the body. If a peer uses a different envelope shape, drop the router and subscribe to `service.attachMessage` directly.

Action names are matched verbatim. Empty string is legal (PCP v1.0 spec permits empty `field-value`). Re-registering the same name silently replaces. `sendAction` catches `JSON.stringify` failures (e.g. circular payloads) and logs them rather than propagating.

Lifecycle: destroy the router before the service. The router's `destroy()` detaches its message listener from the service, and UI5 does not allow an `EventProvider` to be used after its `destroy()`.

#### Bridging push events to OData bindings

Register the handler in the controller that owns the binding, and unregister it in `onExit` because the router outlives the view:

```ts
public onInit(): void {
	this.wsRouter = this.getOwnerComponent().getWebSocketActionRouter();
	this.wsRouter.registerAction("HU_LOCK", this._onHuLock);
}

public onExit(): void {
	this.wsRouter.unregisterAction("HU_LOCK");
}

// V4: refresh one list binding. Look the binding up when the action fires;
// it can be recreated on navigation or not be resolved yet.
private _onHuLock = (): void => {
	const binding = this.byId("huList")?.getBinding("items") as ODataListBinding | undefined;
	// The model logs failures; catch only to avoid an unhandled rejection.
	binding?.getHeaderContext()?.requestSideEffects([""]).catch(() => {});
};
```

Pick the V4 path by what the event changes:

- `requestSideEffects([""])` on the header context reloads the whole list, including rows the server added or removed. Use it for "the set changed" events, such as a new putaway task.
- `requestSideEffects(["*"])` on the header context re-reads the properties of the rows currently loaded, by key. It is cheaper, but it never adds or drops a row. Use it for "these rows' fields changed" events, such as a lock flag.
- `model.refresh()` refreshes every binding on the model. Use it when the event does not say which binding it touches.

`requestSideEffects` throws synchronously if the root binding is suspended, the metadata is not loaded, or the binding is unresolved. OData V2 has no `requestSideEffects`; call `refresh()` on the model or the list binding.

Without the router, put the same body in a `service.attachMessage` listener and read the routing key from `pcpFields` or the payload. Why this is not a library class: [spec](../../docs/specs/2026-04-30-websocket-to-odata-bridge.md).

### odata

> API reference below. For consumer recipes (promisified V2 CRUD against a mockserver, `callFunction` with a parent-LOCK rejection path, V4 reads with a composite key, a V4 list with a filter, V4 bound actions with key and parameters, a V4 batch with `AggregateError`, dispatcher-into-DialogManager, V2 `bindableResponseHeaders`, V2/V4 Layer C synthesis, `ControlMessageProcessor` client-side validation) see [demo-app README § odata](../demo-app/README.md#odata).

`ODataV2ModelPromisifier` is a Promise-based wrapper for the OData V2 model's callback-based API. For OData V4 models, use [`ODataV4ModelHelper`](#odatav4modelhelper) from the same module. To refresh bindings from WebSocket push events, see [websocket § Bridging push events to OData bindings](#bridging-push-events-to-odata-bindings).

```typescript
import ODataV2ModelPromisifier, { HTTPMethod } from "ui5/misc/util/odata/ODataV2ModelPromisifier";
import { z } from "zod";

// Declare the entity shape once, as a schema; the TypeScript type follows from it.
const Product = z.object({
	ProductId: z.string(),
	Name: z.string(),
	Status: z.enum(["active", "inactive"]),
	Price: z.number(),
});

// In Component.init()
this.odataService = new ODataV2ModelPromisifier(this.getModel() as ODataModel);

// In Component.exit()
this.odataService.destroy();

// `parse` validates the response and types the result. V2 entity-set reads
// resolve with `{ results: T[] }`; shape the schema accordingly.
const { results: products } = await this.getOwnerComponent()
	.getODataService()
	.read("/Products", {
		filters: [new Filter("Status", FilterOperator.EQ, "active")],
		parse: z.object({ results: z.array(Product) }),
	});

// Single-entity reads resolve with the entity directly.
const product = await this.getOwnerComponent()
	.getODataService()
	.read("/Products('P-123')", { parse: Product });

// A function parser keeps an unchecked cast visible at the call site, e.g.
// against an odata2ts-generated interface. Without `parse` the result is `unknown`.
const unchecked = await this.getOwnerComponent()
	.getODataService()
	.read("/Products('P-123')", { parse: (data) => data as IProduct });

await this.getOwnerComponent()
	.getODataService()
	.create("/Products", newProduct, { parse: Product });
await this.getOwnerComponent().getODataService().update("/Products('P-123')", updatedProduct);
await this.getOwnerComponent().getODataService().remove("/Products('P-123')");

// Function imports with deferred group support
const orderResult = await this.getOwnerComponent()
	.getODataService()
	.callFunction("/ProcessOrder", {
		httpMethod: HTTPMethod.POST,
		urlParameters: { OrderId: "456" },
	});
```

`read`, `create`, `update`, `callFunction`, and `callFunctionWithContext` take an optional `parse` in their parameter bag, and their result type is inferred from it. A [Standard Schema](#schema-validation-at-boundaries) is validated (asynchronous ones are awaited) and rejects with `SchemaValidationError`, whose `issues` array carries the validator's findings. A function's return value is used as is, and whatever it throws becomes the rejection. The library takes no validator dependency. It types `parse` against [`@standard-schema/spec`](https://www.npmjs.com/package/@standard-schema/spec), a types-only package that loads nothing at runtime, so any conformant validator works.

| Method                                                                                                                      | Resolves with                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read(path, { urlParameters?, filters?, sorters?, headers?, groupId?, context?, updateAggregatedMessages?, parse? })`       | The entity, or `{ results }` for an entity set.                                                                                                           |
| `create(path, data, { urlParameters?, groupId?, headers?, refreshAfterChange?, changeSetId?, context?, parse? })`           | The created entity.                                                                                                                                       |
| `update(path, data, { ...create options, eTag?, parse? })`                                                                  | The response data. `eTag` is sent as `If-Match`.                                                                                                          |
| `remove(path, { ...create options, eTag? })`                                                                                | `void`. `eTag` is sent as `If-Match`.                                                                                                                     |
| `callFunction(name, { httpMethod?, urlParameters?, groupId?, headers?, eTag?, refreshAfterChange?, changeSetId?, parse? })` | The function import result. `httpMethod` defaults to `GET`.                                                                                               |
| `callFunctionWithContext(name, { ...callFunction options })`                                                                | `{ result, context }`: the result plus the function-import `Context`, whose returned entity binds at `context.getPath() + "/$result"`.                    |
| `createKey(...)`                                                                                                            | Synchronous. Forwards to the model's `createKey`.                                                                                                         |
| `getModel()`                                                                                                                | Synchronous. The wrapped V2 model.                                                                                                                        |
| `destroy()`                                                                                                                 | Idempotent. Rejects in-flight calls with an `Error` naming the destroy, aborts their requests and removes the out-of-order batching group from the model. |

Rejections carry the `V2ODataError` envelope (`message`, `statusCode`, `statusText`, `responseText`, `headers`); V2 delivers `statusCode` as a string inside a `$batch` and as a number otherwise, so compare with `Number(statusCode)`. Every call waits for `metadataLoaded(true)` and rejects if `$metadata` fails to load. A function name must start with `/`; without it both function calls reject before any request, naming the missing slash, as they do when no function import in `$metadata` matches the name and HTTP method.

A `groupId` of `ODataV2ModelPromisifier.GROUP_ID_OUT_OF_ORDER_BATCHING` puts a function call on a deferred group the constructor registers on the model, and the helper submits that group right after queuing the call, so the call runs immediately and outside the default batch order.

Its tests run a real V2 `ODataModel` against the published V2 `$metadata` of [Northwind](https://services.odata.org/V2/Northwind/Northwind.svc/$metadata) and [OData.svc](https://services.odata.org/V2/OData/OData.svc/$metadata), kept unchanged in [`test/qunit/odata/fixtures`](test/qunit/odata/fixtures), so key building and function-import lookup run through UI5's own metadata handling.

#### `ODataV4ModelHelper`

> Consumer recipes (read with a composite key, list with a filter, bound actions, Lock/Unlock, batch with `AggregateError`): [demo-app README § odata](../demo-app/README.md#recipe-v4-read-with-a-composite-key-and-parse).

Promise-first helper around a `sap.ui.model.odata.v4.ODataModel` for freestyle controllers. The V4 model has no model-level read (`ODataModel#getObject` throws), so every read goes through a binding, and a binding must be destroyed or it lives as long as the model. It must also not be destroyed before its request settles, because that cancels the read. The helper does this for you: each data call creates its own binding, awaits UI5, reads plain data, destroys the binding in `finally` once UI5 has settled, and passes the result through an optional `parse` step.

The helper wraps the model by composition and never destroys it. It is component-scoped, like `ODataV2ModelPromisifier`:

```typescript
import ODataV4ModelHelper from "ui5/misc/util/odata/ODataV4ModelHelper";
import type V4ODataModel from "sap/ui/model/odata/v4/ODataModel";

// In Component.init()
this.odataV4Helper = new ODataV4ModelHelper(this.getModel("v4") as V4ODataModel);

// In Component.exit()
this.odataV4Helper.destroy();
```

| Method                                                                            | Resolves with                                                                                                                                                             |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `requestObject(target, { parameters?, parse? })`                                  | One entity, read once. `target` is an absolute path (`"/Set(...)"`) or an `EntityTarget`.                                                                                 |
| `requestList(path, { parameters?, filters?, sorters?, start?, length?, parse? })` | The rows of a collection, read once, as plain objects. `parse` receives the whole array (`z.array(Row)`).                                                                 |
| `invoke(operation, { entity?, parameters?, groupId?, parse? })`                   | The result of a bound (with `entity`) or unbound (without) action or function, looked up in `$metadata`; primitive and collection results are unwrapped from `{ value }`. |
| `submitBatch(groupId)`                                                            | `void` once every helper `invoke` pending in that group succeeded. Rejects with an `AggregateError` otherwise.                                                            |
| `destroy()`                                                                       | Idempotent. Rejects in-flight helper calls. Never destroys the model.                                                                                                     |

`parameters` on the reads are the binding parameters (`$select`, `$expand`, `$orderby`, `$filter`, `$$operationMode`, custom query options); `$$groupId` is not supported. On `invoke`, `parameters` are the operation parameters. The module also exports `EntityTarget` (`{ entitySet, key }`, with `entitySet` written without a leading `/`), `EntityKey`, the option types `RequestObjectOptions`, `RequestListOptions` and `InvokeOptions`, `SchemaValidationError`, `Parser` and `ParserOutput`. Import `StandardSchemaV1` from `@standard-schema/spec`.

An `EntityTarget` gives the entity set and its complete key, in OData JSON format (`Edm.Int64`, `Edm.Decimal` and `Edm.Guid` as strings). The helper builds the key predicate with `ODataModel#requestKeyPredicate`, which reads the key types from `$metadata` and formats and encodes each value, so keys are never quoted by hand. An incomplete key rejects with `ODataV4ModelHelper.<method>: incomplete key for <entitySet>`.

##### Reading `$metadata` for operation names

Before every call the helper looks the operation up in the loaded `$metadata` (`ODataMetaModel#requestData` / `#requestObject`; the metadata is cached, so only the first call fetches it).

- **Bound** operations (`IsBound="true"`) take the `Name` of the `<Action>` or `<Function>`, plain (`"ConfirmWarehouseTaskProduct"`) or namespace-qualified (the `Namespace` of the `<Schema>`, then `.`, then the `Name`). A plain name is matched against the operations whose binding parameter, the first `<Parameter>`, has the entity's type; exactly one must match, else the call rejects and names the candidates. The other `<Parameter>`s go into `parameters`.
- **The qualified name is the escape hatch.** It skips the search by name entirely, so pass it when the plain name is ambiguous, when the search does not find the operation, or when the operation comes from a referenced service (`requestData` lists only the documents loaded so far, while a qualified name is loaded on demand).
- Either way, the overload must be bound to exactly the entity's type. That is the rule UI5 applies itself (`ODataMetaModel`, unchanged from 1.71 to 1.152): an operation bound to a base type does not match a derived type, so relaxing the check would only defer the failure to UI5.
- A plain name, once resolved, is cached per helper instance by entity type and name, so the search runs once. Failed lookups are not cached.
- **Unbound** operations take the `Name` of the `<ActionImport>` or `<FunctionImport>` in the `<EntityContainer>`, not the qualified name of the action it points to.
- A qualified name uses the full `Namespace`, not the schema's `Alias`.

Worked example, from the demo's mock service ([`mockdata/v4/metadata.xml`](../demo-app/webapp/mockdata/v4/metadata.xml), trimmed):

```xml
<Schema Namespace="com.sap.gateway.srvd_a2x.api_warehouseorder.v0001" Alias="SAP__self">
	<Action Name="ConfirmWarehouseTaskProduct" IsBound="true">
		<Parameter Name="_it" Type="SAP__self.WarehouseTask"/>
		<Parameter Name="ActualQuantity" Type="Edm.Decimal" Precision="13" Scale="3"/>
		<Parameter Name="UnitOfMeasure" Type="Edm.String"/>
		<ReturnType Type="SAP__self.WarehouseTask"/>
	</Action>
</Schema>
```

The action is bound to `WarehouseTask` (`_it`), so the call is (`"ConfirmWarehouseTaskProduct"` alone works too):

```typescript
const NS = "com.sap.gateway.srvd_a2x.api_warehouseorder.v0001";

const task = await helper.invoke(NS + ".ConfirmWarehouseTaskProduct", {
	entity: { entitySet: "WarehouseTask", key: { Warehouse: "1710", WarehouseTask: "2000001" } },
	parameters: { ActualQuantity: "1.000", UnitOfMeasure: "PC" },
	parse: Task,
});
```

`<ReturnType>` is an entity, so the result is the task object itself (see [result shapes](#result-shapes)).

The helper rejects before any request: an unbound name with `.`, an empty name or one containing `/` or `(`, a name with no match (or several) for the entity's type, a qualified name without an overload bound to that type, and an unknown import.

##### OData versions and the reference services

The lookup reads the JSON that UI5's metamodel builds from `$metadata`, so it does not depend on the protocol version. Its tests run a real V4 `ODataModel` against the published `$metadata` of the OData.org reference services [TripPin](https://services.odata.org/TripPinRESTierService/$metadata), [Northwind](https://services.odata.org/V4/Northwind/Northwind.svc/$metadata) and [OData.svc](https://services.odata.org/V4/OData/OData.svc/$metadata), kept unchanged in [`test/qunit/odata/fixtures`](test/qunit/odata/fixtures). They cover bound and unbound actions and functions, primitive, entity, collection and missing return types, an operation reached through a navigation path, and typed and composite keys.

- **OData 4.0:** supported on the 1.127 baseline.
- **OData 4.01:** UI5 loads 4.01 `$metadata` only from 1.142 on, with `odataVersion: "4.01"` on the model; 1.127 rejects it ("Unsupported OData version"). The helper always sends qualified operation names. OData 4.01 lets a service _additionally_ accept unqualified names through `Core.DefaultNamespace` ([URL Conventions §4.5](https://docs.oasis-open.org/odata/odata/v4.01/odata-v4.01-part2-url-conventions.html)), so qualified names work against every 4.0 and 4.01 service.

##### Path rules

- The helper appends `(...)`. Passing a trailing `(...)` yourself is tolerated.
- Bound with an `EntityTarget`: `/Set(key)/Namespace.Name(...)`, an absolute binding.
- Bound with a V4 `Context`: `Namespace.Name(...)`, relative to that Context.
- Unbound: `/ImportName(...)`.
- The entity key and the operation parameters are kept apart: the key goes into `entity`, the operation parameters into `parameters`. `undefined` parameter values are skipped; `null` is sent.
- Each call gets a fresh binding, so parallel invokes of the same operation do not collide.

##### `EntityTarget` vs `Context`

`entity` is either an `EntityTarget` or a V4 `Context` that has already been read.

- An **`EntityTarget`** binds absolutely. There is no extra GET, and no `If-Match` header is sent.
- A **`Context`** binds relatively. UI5 sends its ETag as `If-Match`, and an action that returns the same entity may yield a return value context, which the helper reads the result from. Pass one when the backend requires ETags (for example a RAP service answering 428 Precondition Required). UI5 may patch that Context in place with the action result. The helper never destroys it.

##### Result shapes

`requestObject` and `requestList` resolve with clones of the entity data. For `invoke`, UI5 wraps primitive and collection results in `{ value }`; the helper reads the operation's `<ReturnType>` from `$metadata` and unwraps them:

| Operation return type          | Result                                |
| ------------------------------ | ------------------------------------- |
| Entity or complex type         | The object itself                     |
| Primitive                      | The value (`42`, not `{ value: 42 }`) |
| Collection                     | The array                             |
| None (the backend answers 204) | `{}`                                  |

`parse` receives the unwrapped result, for example `parse: z.number()` for a primitive.

##### Parse contract

`parse` works exactly as on `ODataV2ModelPromisifier` (see above and [Validation and typing at boundaries](#validation-and-typing-at-boundaries)): a Standard Schema is validated and rejects with `SchemaValidationError`, a function's return value is used and its throw becomes the rejection, and without `parse` the result is `unknown` (`unknown[]` for `requestList`). Both helpers take `Parser`, `ParserOutput` and `SchemaValidationError` from the module's shared `odata/Parse` file and re-export them, so one `instanceof` check covers both, and a V4-only app never loads the V2 promisifier.

##### Batch pattern

Only `invoke` takes a `groupId`. To send several operations in one `$batch`, start the calls on an application group, then submit that group through the helper:

```typescript
const calls = [
	helper.invoke(NS + ".ConfirmWarehouseTaskProduct", {
		entity: taskA,
		parameters,
		groupId: "confirmBatch",
	}),
	helper.invoke(NS + ".ConfirmWarehouseTaskProduct", {
		entity: taskB,
		parameters,
		groupId: "confirmBatch",
	}),
];
try {
	await helper.submitBatch("confirmBatch");
	const results = await Promise.all(calls);
} catch (err) {
	if (err instanceof AggregateError) {
		// err.errors holds the original rejection of each failed call, in call order.
	}
}
```

- `submitBatch` waits until every helper `invoke` still pending in that group has enqueued its request, so it is safe to call right after starting the invokes, even before `$metadata` has loaded. It then calls `model.submitBatch` and resolves when all those calls succeed.
- It rejects with the UI5 error if the whole `$batch` fails, or with an `AggregateError` of the failed calls. `submitBatch` attaches handlers to those calls' promises, so after it rejects, leaving them unawaited raises no unhandled rejection. Each call's own promise still rejects with the same error object.
- Only calls still pending when `submitBatch` is called are in the `AggregateError`. A call that already failed before (for example with an incomplete key) is not; if your code does other work between starting calls and submitting, handle each call's own promise too. A call that a previous submit left unsettled is aggregated again.
- An `invoke` without `groupId` runs on the parent Context's group (for a `Context` `entity`) or the model's group. The helper records that effective group, so `submitBatch` of that group covers the call.
- Do not `await` a call on an application group before submitting the group: it settles only after the submit, so the code deadlocks.
- Reads are not batched. They take no `groupId` and use the model's default group.
- Other requests in the group (control PATCHes, `create`) are submitted too, but report only through their own promises and Messaging.

##### Which errors are already in Messaging

The helper passes UI5 errors through unchanged; there is no V2-style error envelope. The V4 model reports backend errors to `sap.ui.core.Messaging` itself, before the caller's promise rejects.

| Rejection                                                                                                          | In Messaging?                |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| Backend or HTTP failure of a read or an invoke, `canceled` falsy                                                   | **Yes**                      |
| A whole failed `$batch` from `submitBatch`                                                                         | **Yes**                      |
| `AggregateError` from `submitBatch`                                                                                | Per member, as in this table |
| `err.canceled` truthy                                                                                              | No (debug log only)          |
| `SchemaValidationError`, or the throw of a function parser                                                         | No                           |
| Input-contract and operation-lookup errors (`ODataV4ModelHelper.<method>: …`), including truncated list reads      | No                           |
| Destroyed errors (message includes `destroyed`)                                                                    | No                           |
| Metadata failures of `requestKeyPredicate` or the operation lookup (metadata not loadable, unknown entity set)     | No                           |
| UI5 synchronous throws (suspended binding, invalid group, transient parent, `$direct`, unsupported operation mode) | No                           |

With [`MessageHandler.attachToModel`](#attaching-to-a-messageprocessor) on the V4 model, the rows marked **Yes** are already shown, so do not show a second MessageBox for them. Show one for the rest.

##### `destroy()`

`destroy()` rejects every in-flight helper call with an error whose message includes `destroyed`, and rejects calls made afterwards immediately. It does not cancel queued or sent requests: UI5 has no public API for that, and an invoke parked on an application group is still sent by any later `model.submitBatch` of that group. So do not read the rejection as "did not run", and do not retry a non-idempotent action because of it. Each call's binding is destroyed by that call once UI5 settles. This only matters when the model outlives the helper; in the component case both go in the same teardown.

##### Ceilings

- `@odata.nextLink` is not followed. A `requestList` with the default `length` that the server pages rejects with `server-driven paging truncated …` instead of resolving a short result; pass `start` and `length` to page explicitly.
- The default `length` is `Infinity`, not the model's size limit of 100. `length` must be `> 0`: UI5 would silently turn `0` into the size limit.
- `filters` and `sorters` need `operationMode: Server` on the model or `$$operationMode` in `parameters`; otherwise UI5 throws `Unsupported operation mode`.
- Reads use the model's default group. On a model whose default group is an application group, they wait for someone else's submit; use a `$auto` or `$direct` model for helper reads.
- UI5 silently drops operation parameters the operation does not declare. Check the request body in the network tab.
- With `autoExpandSelect`, pass an explicit `$select`.
- An invoke on an application group that is never submitted keeps its binding (and its queued request) until the model is destroyed.

##### Not included, and why

| Not included                       | Why                                                                                                                                                                                       |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `groupId` on reads (batched reads) | UI5 reads take their group lock only after an await, so `submitBatch` cannot wait for them: the batch could go out without the read, which would then wait for a submit that never comes. |
| Loading the ETag internally        | It needs an extra read first, and on an application group that read waits for the very submit the caller is about to make. Pass an already-read V4 `Context` as `entity` instead.         |
| `$stream` group on `invoke`        | UI5 resolves a raw response there, not an OData value. `invoke` rejects it whether passed as `groupId` or inherited from a Context `entity`.                                              |

### focus

> API reference below. For consumer recipes (controller-scoped lifecycle, queued `set()` with last-wins semantics, `force()` preemption, observing focus via `onfocusin`) see [demo-app README § focus](../demo-app/README.md#focus).

Focus management for timing gaps where UI5's built-in `FocusHandler` cannot yet target the control. Typical scenarios: async fragment loading (the focus target does not exist at the time `focus()` is called), view navigation with cached views (the focus target's DOM is discarded and re-instantiated, so the cached control reference points at detached DOM), and dialog content that is rendered after the dialog attaches to its parent. The helper queues focus until the end of the current tick; the last call in a tick wins.

Two complementary deferral mechanisms cover the realistic failure modes:

- **Render deferral (automatic).** When the resolved target is not yet focusable (`Element.isFocusable()` returns false), focus is deferred to the target's next `onAfterRendering` via a one-shot delegate. Mirrors the upstream `sap/ui/core/FocusHandler` patching pattern. Deferral only helps when the target's DOM is not rendered yet. Removing a busy, blocked or modal-covered state (`setBusy(false)`, `setBlocked(false)`, closing a popup) does not re-render the target, so the delegate would move focus on a later, unrelated render. Call `set()` after removing the blocker (e.g. in the popup's `afterClose`), or `clear()` to drop the delegate.
- **Explicit delay (opt-in, `{ delay: ms }`).** Shifts the flush itself by N milliseconds. Required for scenarios where the DOM is ready but the _environment_ is not: iOS / Android virtual keyboard sliding in, barcode scanner or USB HID keyboard initialising, CSS transitions on an opening dialog or panel, initial-page-load layout that has not settled. These happen _after_ `onAfterRendering` fires, so render deferral alone cannot cover them; real-world Fiori apps reach for an explicit `setTimeout` here. See for example Holger Schäfer's UI5Con 2025 talk "UI5 & Fiori Enhancement" ([timestamped segment](https://youtu.be/0D0_M4RDiZY?t=11373)) where exactly this pattern is used for a scan input on a Fiori initial-page floorplan. The two mechanisms stack: the delay elapses first, and if the element is still not focusable the render delegate takes over.

```typescript
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

// Controller-scoped (not component-scoped)
export default class Main extends Controller {
	private focusHandler!: FocusHandler;

	public onInit(): void {
		this.focusHandler = new FocusHandler(this.getView());
	}

	public onNavigateBack(): void {
		// Queue focus: the last set() call wins within the same event loop tick
		this.focusHandler.set("searchField");
	}

	public onScanPageEntered(): void {
		// Kiosk scan input: wait for the barcode scanner HID to warm up and
		// for any CSS entrance transition to settle before focusing.
		// Without the delay the first scanned character is dropped.
		this.focusHandler.set("scanInput", { delay: 300 });
	}

	public onDialogOpened(): void {
		// Immediate focus, bypasses queue
		this.focusHandler.force("nameInput");
	}

	public onExit(): void {
		this.focusHandler.destroy();
	}
}
```

UI5 already saves/restores focus across re-renders via its internal `FocusHandler`. Focus is applied via `element.applyFocusInfo({ selectionStart: 0, selectionEnd })` so `sap.m.InputBase` descendants (Input, TextArea, MaskInput) get select-all-on-focus through the control's protected `applyFocusInfo` hook; the base `Element` implementation calls `focus()`, and controls may override it (e.g. DatePicker skips focus on non-desktop touch devices).

### actions

> API reference below. The pattern behind it (diagrams, where scenario variance goes, anti-patterns, a quick start) is in [Derived Action State](../../docs/patterns/derived-action-state.md). For consumer recipes see [demo-app README § actions](../demo-app/README.md#actions).

Computes button availability from the app's state instead of storing it. Each action has one pure rule that maps the state to an availability: `"enabled"`, `{ disabled: reasonKey }` or `"hidden"`. `ActionState` runs every rule after each state change and writes the results into one OneWay JSONModel, the view model, so nothing else writes availability. Every trigger (button press, keyboard shortcut, scanner submit) calls `execute(id)`, described under Methods. Like `FocusHandler`, it is controller-scoped.

New to the terms (state, rule, availability, step)? See the [Glossary](../../docs/patterns/derived-action-state.md#glossary).

| Export                                                                                                 | Module                               | Purpose                                                                                                                        |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `ActionState` (default)                                                                                | `ui5/misc/util/actions/ActionState`  | State, rules, view model, `execute()`                                                                                          |
| `Rule<S>`, `Availability`, `ActionStatus`, `ActionStateSettings`, `ActionMessageType`, `ExecuteResult` | same                                 | Types                                                                                                                          |
| `enabled()`, `disabled(reason)`, `hidden()`, `all(...rules)`                                           | same                                 | Build availability values; `all` keeps the most restrictive (`hidden` > `disabled` > `enabled`), and the first reason on a tie |
| `StateMachine<Step, Event>`, `can(machine, step, event)`, `next(machine, step, event)`                 | `ui5/misc/util/actions/StateMachine` | Optional step table (step → accepted actions), one input to the rules                                                          |

```typescript
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import { InvisibleMessageMode } from "sap/ui/core/library";
import Controller from "sap/ui/core/mvc/Controller";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";
import ActionState, { all, disabled, enabled, type Rule } from "ui5/misc/util/actions/ActionState";

type State = { huOpen: boolean; itemsPacked: number };
type Action = "pack" | "close";

const needHu: Rule<State> = (s) => (s.huOpen ? enabled() : disabled("actions.reason.openHuFirst"));

/** @namespace my.app.controller */
export default class Packing extends Controller {
	private actions!: ActionState<State, Action>;

	public onInit(): void {
		const i18n = this.getOwnerComponent()!.getModel("i18n") as ResourceModel;
		this.actions = new ActionState<State, Action>({
			state: { huOpen: true, itemsPacked: 0 },
			rules: {
				pack: needHu,
				close: all(needHu, (s) =>
					s.itemsPacked > 0 ? enabled() : disabled("actions.reason.huEmpty"),
				),
			},
			handlers: { pack: () => this.pack(), close: () => this.close() },
			explainWhenDisabled: ["close"], // finalizing action: stays pressable, a press shows the reason
			// null until an async bundle has loaded; refresh() below fills the texts in then
			getText: (key) => i18n.getProperty(key) ?? key,
		});
		this.getView()!.setModel(this.actions.getModel(), "actions");
		void Promise.resolve(i18n.getResourceBundle()).then(() => this.actions.refresh());
	}

	public onExit(): void {
		this.actions.destroy();
	}

	public async onAction(action: Action): Promise<void> {
		const result = await this.actions.execute(action);
		// A MessageStrip is no live region, so announce it. Read right after the await:
		// the next queued action starts only after this line.
		const message = this.actions.getModel().getProperty("/message") as string;
		if (!message) return;
		InvisibleMessage.getInstance().announce(
			message,
			result === "failed" ? InvisibleMessageMode.Assertive : InvisibleMessageMode.Polite,
		);
	}

	private async pack(): Promise<void> {
		const response = await fetch("/api/hu/pack", {
			method: "POST",
			signal: AbortSignal.timeout(10_000),
		});
		if (!response.ok) throw new Error(await response.text()); // shown in /message
		const { itemsPacked } = (await response.json()) as { itemsPacked: number };
		this.actions.setState({ itemsPacked });
	}

	private async close(): Promise<void> {
		// ... request, then this.actions.setState({ huOpen: false })
	}
}
```

```xml
<MessageStrip text="{actions>/message}" type="{actions>/messageType}"
	visible="{= !!${actions>/message} }" showIcon="true" />
<Button text="{i18n>pack}" press=".onAction('pack')"
	enabled="{actions>/pack/enabled}" tooltip="{actions>/pack/reason}" />
<Button text="{i18n>close}" type="Emphasized" press=".onAction('close')"
	enabled="{actions>/close/enabled}" tooltip="{actions>/close/reason}" />
```

**View model** (bind OneWay; `actions>/pack/enabled`). Each action id holds an `ActionStatus`:

| Path            | Value                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/<id>/enabled` | `true` when the availability is `"enabled"`; for ids in `explainWhenDisabled`, also when it is disabled                                                                                    |
| `/<id>/visible` | `false` only when the availability is `"hidden"`                                                                                                                                           |
| `/<id>/reason`  | Translated reason while the action is disabled, else `""`                                                                                                                                  |
| `/busy`         | `true` while a handler runs                                                                                                                                                                |
| `/running`      | The id whose handler runs, `""` when idle                                                                                                                                                  |
| `/message`      | The last disabled reason, handler error or `setMessage()` text. Clears when a handler starts; a disabled reason also clears on a `setState` that changes a value (`Object.is`).            |
| `/messageType`  | For `MessageStrip type`: `Warning` for a disabled reason, `Error` for a failure, the `setMessage()` type, `Information` while `/message` is empty (`MessageStrip` does not support `None`) |

`busy`, `running`, `message` and `messageType` are reserved: an action with one of these ids throws in the constructor, and so does a rule without a handler (TypeScript reports that at compile time, JavaScript apps get it in `onInit` instead of on the first press).

**Methods**

- `setState(patch)` merges the patch (shallow) and runs the rules again. `getState()` and `getAvailability(id)` read.
- `execute(id, arg?)` is the single entry point: it queues behind earlier calls, checks the rule again, and passes `arg` to that call's handler. It never rejects; it resolves with `"executed"`, `"blocked"` or `"failed"`. A disabled action, a failing handler (logged as a warning) and a programming error (unknown id, throwing rule; logged) all end up in `/message`.
- A failed handler's `/message` text is the error's `message`, or the library's "The action failed." when it has none (`reject()` without a reason). The optional `getErrorText(error, id)` setting overrides it: return a text, `""` to write nothing (the error is already in `Messaging`), or `undefined` to keep the default. A `getErrorText` that throws is logged and the default is used. For OData errors see [Data sources](../../docs/patterns/derived-action-state.md#data-sources-json-odata-rest).
- A rule that throws is logged and its action shows as disabled, so the other actions and `/busy` keep updating.
- `setMessage(text, type)` writes a message to `/message` and its type to `/messageType` (`""` clears it), e.g. `"Success"` for a confirmation.
- `refresh()` rebuilds the view model without a state change (after an async i18n bundle loads).
- `destroy()` destroys the model; a later `execute` resolves `"blocked"` at once, so a caller acting on `"blocked"` checks first that its controller still exists.
- `getModel()` returns the view model; `getText` is the synchronous i18n lookup for reason keys. A `getText` that throws is logged and the key is shown. A press on a hidden action shows the library's "This action is not available here."; the `hiddenReason` setting names an app key instead.

**Requirements.** TypeScript 5.4 or later for the typings (`NoInfer`). The example expects `ui5.misc.util` in the manifest's library dependencies and an `i18n` model with the keys it uses. With `"ui5.misc.util": { "lazy": true }`, `await Lib.load({ name: "ui5.misc.util" })` before creating an `ActionState`, or the first default text loads the library's message bundle synchronously.

**Reasons and tooltips.** A tooltip on a disabled button reaches mouse users only; keyboard and screen-reader users cannot focus it. Where the user needs the reason, list the action in `explainWhenDisabled` so a press writes it to `/message`.

**Design notes.** Hide only for session settings (station, role, profile). Use `explainWhenDisabled` for finalizing actions. One action runs at a time per instance, so every handler must settle, see [Limits](../../docs/patterns/derived-action-state.md#limits). Availability is advisory; the server must check every request again. Rules are pure functions, so test them as tables.

### scanner

> API reference below. For consumer recipes (pass-through, parser callback, clear-on-submit, subclass override, composing the shipped parser utilities) see [demo-app README § scanner](../demo-app/README.md#scanner).

> **Consider [`sap.ndc.BarcodeScannerButton`](https://ui5.sap.com/#/entity/sap.ndc.BarcodeScannerButton) first.** It is the SAP-standard go-to control for barcode scanning and is the right default for most apps. `ScannerInput` is _not_ a barcode detector: it does no camera, image, or hardware decoding work. It is a plain input field for HID-keyboard scanners (e.g. Zebra USB/Bluetooth devices) that emit the scanned value followed by Enter. Reach for it only when the standard control does not fit, e.g. desktop or kiosk scenarios driven by a hand scanner.

A `sap.m.InputBase` subclass tailored for barcode-scanner workflows. Scanners typically emit the scanned content followed by an Enter keypress; `ScannerInput` converts that gesture into a `submit` event, exposes a pluggable parser for normalizing the scanned value, disables the browser's native autocomplete dropdown by default, and optionally clears the field after submit for rapid repeat scans.

#### Properties

| Property                    | Type               | Default  | Description                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                      | `sap.m.InputType`  | `"Text"` | HTML input type. Non-`Text` modes (`Number`, `Email`, `Tel`, `Url`) impose DOM-level filtering that can reject valid barcode content before the `parser` runs. Use the `parser` for normalization instead of narrowing here.                                                                                                                                                            |
| `enableBrowserAutoComplete` | `boolean`          | `false`  | When `true`, the browser's native autocomplete / history dropdown is allowed on the underlying input. Default `false` keeps the dropdown out of scanner workflows.                                                                                                                                                                                                                      |
| `clearOnSubmit`             | `boolean`          | `false`  | When `true`, the control's value is cleared after the `submit` event fires so the next scan starts empty. Cleared via `setValue("")`; two-way bindings are notified.                                                                                                                                                                                                                    |
| `parser`                    | `function \| null` | `null`   | `(rawValue: string) => string`. Optional parser invoked on Enter. Returns the string to set on the control before the `submit` event fires. `null` is pass-through. Non-string return or thrown error falls back to the raw value with a log line.                                                                                                                                      |
| `debounceMs`                | `int`              | `0`      | Debounce window in milliseconds. When `> 0`, consecutive Enter gestures inside the window collapse into a single trailing `submit` (last value wins). `0` disables the feature; every Enter fires synchronously. With `debounceMs > 0` the `parser` runs once, on the last Enter's value, together with the trailing `submit`, so the field keeps the unparsed value inside the window. |

Inherited properties (`value`, `placeholder`, `enabled`, `editable`, `valueState`, `valueStateText`, `width`, `textAlign`, `textDirection`, `required`, `name`), the inherited `change` event, and the `ariaLabelledBy` association come from [`sap.m.InputBase`](https://sdk.openui5.org/api/sap.m.InputBase) and behave unchanged.

#### Events

| Event    | Parameters                          | Description                                                                                                                                                                   |
| -------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `submit` | `value: string`, `rawValue: string` | Fired on Enter when the control is enabled and editable. `value` is the post-parse string; `rawValue` is the pre-parse input content (useful for audit logs and diagnostics). |

#### Extension points

Two ways to customize the Enter-time transformation:

1. **`parser` property** (view-level): assign a function with signature `(rawValue: string) => string`. Primary path for app code and for parsers that vary per usage site.
2. **`parse()` method override** (subclass): override the protected `parse(rawValue: string): string` method in a TypeScript subclass for domain-named controls that ship a fixed transformation.

Precedence: when `parser` is a function, it runs and the method is skipped. When `parser` is `null` (default), the method runs. Both paths share the same error handling: a non-string return logs a warning and uses the raw value; a thrown error logs an error and uses the raw value.

#### Renderer

`ScannerInputRenderer` extends `sap.m.InputBaseRenderer` and overrides only `writeInnerAttributes` to mirror `sap.m.InputRenderer`'s pattern for `type` (lowercased) and conditional `autocomplete="off"`. It ships as a standalone module (`ui5/misc/util/scanner/ScannerInputRenderer`) so subclasses can reuse it via `static readonly renderer = ScannerInputRenderer;`. Accessibility output is inherited unchanged from the base renderer (`aria-invalid` / `aria-errormessage`, `aria-labelledby`, `aria-describedby`; disabled and read-only are conveyed by the native `disabled` / `readonly` attributes).

#### Parser utilities

Small helpers for composing common scanner parsers. Import from `ui5/misc/util/scanner/parsers`.

| Utility             | Signature                                                                     | Description                                                                                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stripLeadingZeros` | `(raw: string) => string`                                                     | Strips leading `0` characters. `""` stays `""`; `"0"` and `"0000"` collapse to `"0"`; `"00012"` becomes `"12"`.                                                                                    |
| `padLeadingZeros`   | `(raw: string, width: number) => string`                                      | Left-pads with `0` to the given width. Never truncates: an input already at or above `width` is returned unchanged. Negative, zero, or non-integer `width` is treated as misuse and returns `raw`. |
| `compose`           | `(...parsers: ReadonlyArray<(v: string) => string>) => (v: string) => string` | Composes parsers left-to-right into a single parser. Empty `compose()` returns an identity function.                                                                                               |

Examples:

```typescript
import { compose, stripLeadingZeros, padLeadingZeros } from "ui5/misc/util/scanner/parsers";

// Strip leading zeros from inbound scans ("00000012" -> "12").
parser: stripLeadingZeros;

// Left-pad scans to 20 characters before firing submit.
parser: (raw) => padLeadingZeros(raw, 20);

// Extract digits and strip zeros via composition.
parser: compose((v) => v.replace(/\D/g, ""), stripLeadingZeros);
```

The library deliberately ships no domain-specific parsers (material numbers, handling units, EAN validators, etc.). Consumers encode their own policy in `parser` / `parse()` and compose the shipped primitives as needed.

## gridvis controls

Four controls for warehouse visualization: `CellGrid`, `BasicCellGrid`, `CompartmentGrid` and `DynamicGrid`. Start with [Choosing a gridvis control](#gridvis-chooser).

<a id="gridvis-chooser"></a>

### Choosing a gridvis control

> [!NOTE]
> **Before going freestyle.** If your use case fits CDS views with SQL Hierarchy, Fiori Elements covers tree and hierarchical reports without freestyle UI5. See [Fiori Elements: complex tree / hierarchical reports](https://community.sap.com/t5/technology-blog-posts-by-members/fiori-elements-complex-tree-hierarchical-reports-challenges-solution-design/ba-p/13484187) for the modern non-freestyle pattern. The blog uses a parametrized CDS table function backed by AMDP to invoke the SQL `HIERARCHY` function, with the parent node passed as a parameter so each fetch returns only the requested subtree. Whether to go freestyle is a separate decision; the `gridvis` family is one freestyle option among many.

The `gridvis` family ships four sibling controls that answer related-but-distinct questions. `CellGrid`, `BasicCellGrid` and `CompartmentGrid` share a CSS-Grid foundation; `DynamicGrid` positions cells absolutely from its engine layout. All four follow the same state-class contract, but differ in their interaction model, data-model anchor, and domain fit.

#### Vocabulary

The control names describe the grid, not the fixture a grid happens to model. Consumers arrive with warehouse words or with the names in the Previous name column ([#106](https://github.com/wridgeu/ui5-lib-misc-util/issues/106)). Both map back here, so the right section is easier to find:

| Control               | Previous name        | Also known as (warehouse and other use cases)                                                                                                                                    |
| --------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CellGrid`            | `AdvancedTablar`     | Tablar (German for shelf board or tray), tray, shelf, shelf board, rack level, storage surface, pallet footprint, freezer or cold-room layout, top-level HU, load carrier layout |
| `CellGridItem`        | `AdvancedTablarItem` | Box, KLT (small load carrier), carton, case, crate, sub-HU, nested HU, placed good                                                                                               |
| `BasicCellGrid`       | `Tablar`             | The same fixtures as `CellGrid` where rotation, nesting, resize and placement modes are not needed                                                                               |
| `BasicCellGridItem`   | `TablarItem`         | The same goods as `CellGridItem`                                                                                                                                                 |
| `CompartmentGrid`     | `Tote`               | Tote, divided bin, compartment box, divided crate, multi-compartment HU, put-wall cubby, sorting tray, pick-to-tote or put-to-tote container                                     |
| `CompartmentGridItem` | `ToteSegment`        | Compartment, segment, divider slot, cubby, sub-HU at a logical position (`LogPos`)                                                                                               |
| `DynamicGrid`         | unchanged            | Storage-bin layout, rack face, server rack, parking map, seating plan, lab tray, any grid whose shape the backend emits                                                          |

The members and values that carried the same fixture framing moved with the controls:

| Term here                                                        | Previous term                                                         | Warehouse term                                                |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| Nesting                                                          | Stacking                                                              | HU-in-HU, packing an HU into a higher-level HU                |
| `parentKey`                                                      | `stackParentKey`                                                      | Higher-level HU, parent HU                                    |
| `getChildItems()` / `getAncestorItems()` / `getChildItemCount()` | `getStackChildren()` / `getStackAncestors()` / `getStackChildCount()` | Packed HUs / HU hierarchy / number of packed HUs              |
| `DropAction` `"Nest"` / `"Unnest"`                               | `"stack"` / `"unstack"`                                               | Pack / unpack, repack across containers                       |
| `DropAction` `"Move"` / `"Swap"` / `"Blocked"`                   | `"move"` / `"swap"` / `"blocked"`                                     | Relocate / exchange positions / no-drop                       |
| `movable` + `displaceable` (item)                                | `locked`                                                              | Pinned, blocked for movement (EWM movement block), fixed slot |
| `visible` (item)                                                 | `present`                                                             | Placed, has a position on the fixture                         |
| `accent` / `Accent`                                              | `design` / `Design`                                                   | Fixture colour (grey steel, blue, red)                        |
| `showDebugGrid`                                                  | `showGrid`                                                            | none                                                          |
| `items` / `itemPress` / `item` (on `CompartmentGrid`)            | `segments` / `segmentPress` / `segment`                               | Compartments / compartment pressed                            |

CSS class roots, CSS custom properties, `data-*` attributes and message bundle keys follow the control names (`ui5MiscUtilCellGrid*`, `--ui5MiscUtilCellGrid-*`, `data-cellgrid-*`, `CELLGRID_*`, and the same pattern for `BasicCellGrid` and `CompartmentGrid`), as do the module paths `gridvis/cellgrid`, `gridvis/basiccellgrid` and `gridvis/compartmentgrid`.

Two terms are ambiguous in the field and worth pinning down. **Tote** usually means a container with fixed dividers, which is what `CompartmentGrid` renders; in some warehouse speech the same word means a loose box sitting on a tray, which is a `CellGridItem`. **Handling unit** spans both sides of the family: a tray is an HU, and so is every box sitting on it. Which control fits follows from whether the contents are rearranged by the user, not from the word used for them.

With [Nesting](#nesting-hu-in-hu), a `CellGridItem` is itself a container, so a box holding KLTs is the same control nested rather than a separate one.

`CellGrid` and `BasicCellGrid` answer "what is arranged inside this container?" at the item level. Items are individually addressable and the user can rearrange them via drag-and-drop. Item spans and positions are set by the consumer; `CellGrid` additionally supports rotation (0, 90, 180, 270 degrees), a NearestFit placement mode, and swap-displacement animation.

`CompartmentGrid` answers "how is this container divided and what occupies each compartment?" The compartment structure is inherent to the physical handling unit and is not rearranged by the user. Compartments are addressed by logical position (`logPos`). The interaction model is click-to-highlight and programmatic highlight, not drag.

`DynamicGrid` answers "the backend emits the grid shape; render it with gap redistribution." It is spatially equivalent to a CellGrid at render time but the interaction model is presence flags plus per-row and per-column redistribution, not item placement or drag.

| Concern                  | CellGrid                    | BasicCellGrid              | CompartmentGrid                            | DynamicGrid                                   |
| ------------------------ | --------------------------- | -------------------------- | ------------------------------------------ | --------------------------------------------- |
| Question it answers      | Arrange items in a grid     | Same as CellGrid, baseline | Visualize a container and its compartments | Render backend-emitted grid shape             |
| Primary interaction      | Drag-and-drop + click       | Drag-and-drop + click      | Click + programmatic highlight             | Click + placeholder click                     |
| Data-model anchor        | `column` / `row` / spans    | `column` / `row` / spans   | `logPos` + spans                           | `gridX` / `gridY` / spans + presence          |
| Rotation                 | 0 / 90 / 180 / 270          | None                       | None (binary flip via `startCorner`)       | None                                          |
| Rearranged by user       | Yes                         | Yes                        | No                                         | No                                            |
| Container-level identity | Yes (`title`, `subtitle`)   | Yes (`title`, `subtitle`)  | Yes (`title`, `subtitle`)                  | No (`ariaLabelledBy` association / `tooltip`) |
| Typical use case         | Shelf / freezer layout view | Baseline shelf / freezer   | Pick-to-tote, put-to-tote                  | Backend-topological grids                     |

Rotation is what forces the choice between the two drag-and-drop siblings. A service carrying an orientation per container cannot be read in a formatter and then ignored, because the rotation changes which physical cell a logical coordinate lands in.

For an introduction to handling units, logical positions, and the warehouse flows in which these controls appear, see [`gridvis/compartmentgrid` § Domain context](#compartmentgrid-domain-context).

### gridvis/cellgrid

> API reference below. For consumer recipes (standard bound grid, rotation-aware custom content via `CustomData`, `dropFilter` for position rules, the `cellWidth="auto"` + DnD gotcha) see [demo-app README § gridvis/cellgrid](../demo-app/README.md#gridviscellgrid).

CSS Grid-based control for visualizing items positioned on a grid. Supports arbitrary dimensions, cell spanning, rotation (0/90/180/270), drag-and-drop with position swapping, and click-to-cell mapping. Pointer paths honor RTL: empty-cell press, mouse drag-and-drop and grip resize map column 1 to the right edge, and a grip resize grows toward the left.

In warehouse terms it models a tray, shelf board (German _Tablar_), rack level or pallet footprint; see [Vocabulary](#vocabulary) for the full mapping.

> For compartmentalized-container visualization with no item rearrangement, see [`gridvis/compartmentgrid`](#gridviscompartmentgrid).

```xml
<cellgrid:CellGrid
  columns="4" rows="3"
  cellHeight="5rem" gap="0.25rem"
  rotation="0"
  dragDropEnabled="true"
  dropSwapEnabled="true"
  placementMode="NearestFit"
  press=".onCellPress"
  drop=".onCellDrop"
  items="{/items}">
  <cellgrid:CellGridItem
    key="{key}"
    column="{column}" row="{row}"
    columnSpan="{columnSpan}" rowSpan="{rowSpan}"
    title="{title}" subtitle="{subtitle}"
    state="{state}" />
</cellgrid:CellGrid>
```

#### Cell sizing

The default `cellWidth` is `"1fr"`, which distributes available space equally across all columns. Other valid values include fixed sizes (`"5rem"`, `"100px"`) or `"auto"` (sizes to content).

#### Outer shell header

`CellGrid` renders as three nested layers, each with a single responsibility. Pick the layer that matches the style you want to change:

```text
.ui5MiscUtilCellGrid              outer layout wrapper (flex column)
  .ui5MiscUtilCellGrid__header    (optional) title + subtitle above the shell
  .ui5MiscUtilCellGrid__shell     bordered chrome (border, background, padding, border-radius, accent variant)
    .ui5MiscUtilCellGrid__grid    CSS Grid with cells, debug overlay, indicator overlay
```

`getDomRef()` returns the outer wrapper. Layout / sizing concerns (width, height, outer `class`, flex context) attach there. Visual chrome concerns (background, border, padding, border-radius) attach to `__shell`. Grid mechanics (track sizes, gap, computed layout) attach to `__grid`; internal code reaches it via the private helper `_getGridDomRef()`.

The header above the shell is driven by one of two paths:

- **Property-driven:** set `title` / `subtitle` / `headerTextAlign`. When `title` is empty no header element is emitted at all and the shell sits flush at the top.
- **Aggregation-driven:** fill the `header` aggregation with any controls (`sap.m.Title`, `sap.m.ObjectStatus`, icons, etc.). When non-empty it wins over the property path.

Accessibility: the `__shell` is promoted to `role=region` only when at least one accessible-name source is present (`title`, the `header` aggregation, the `ariaLabelledBy` association, or a `sap.m.Label` whose `labelFor` targets the control; its id is merged into `aria-labelledby`). Without any source, the shell renders as a plain `div` (an unnamed `region` landmark is an ARIA 1.2 violation that screen readers drop from the landmarks list). When `role=region` is emitted, `aria-labelledby` points at the internal header id and appends any `ariaLabelledBy` ids the consumer supplied. Aggregation children must contribute to the accessible name (visible text, `tooltip`, `alt`); a header aggregation filled with only decorative icons produces an empty region name.

The `__grid` inside the shell is a `role=list`; each item cell is a `role=listitem` with `aria-posinset` / `aria-setsize`. This matches `sap.f.GridContainer` and the APG list pattern; the APG grid pattern does not model spanning items in a free-form CSS Grid layout.

The accent variants (`accent="Grey" | "Blue" | "Red" | "White" | "None"`) live on the shell: the class is `.ui5MiscUtilCellGrid__shell--accent-{variant}` with the variant lowercased (e.g. `--accent-grey`).

#### Item rotation

Each `CellGridItem` has a `rotation` property (0, 90, 180, 270) that swaps its `columnSpan` and `rowSpan` at 90/270 degrees. The item content stays upright; only the grid footprint changes.

Keyboard: press `R` on a focused item to rotate it 90° clockwise. During keyboard drag-and-drop (Space → arrows → Space), `R` rotates the item tentatively before dropping; the indicator updates to preview the new orientation and the rotation is committed at drop time as part of the drop action.

The drag-time rotation indicator goes through the same drop-resolution path as a non-rotating move, so it observes both `swapMode` and `placementMode`:

- **Fits at the current position** → indicator is `valid`, drop commits as a move + rotation.
- **Collides with occupants** → resolved via `swapMode` (see [Swap mode](#swap-mode-single-vs-multi-item)). Single allows a 1-occupant swap; Multi allows N-occupant displacement. Successful resolution → indicator is `Swap`, drop commits the rotation plus the displaced placements.
- **Collides and no swap is possible** → with `placementMode="NearestFit"`, the indicator may shift the rotated item to a nearby empty cell (capped, see [Rotation repositioning cap](#placement-mode)). Strict mode skips this fallback.
- **None of the above** → indicator is `Blocked`; Space does not commit.

> [!NOTE]
> Rotation during an active mouse drag does not trigger. Use keyboard DnD (Space → arrows → `R` → Space) for rotation while dragging.

The `rotateRequested` event (cancelable) fires before a **standalone** rotation is applied: when the user presses `R` on a focused item without an active drag. Its payload includes `newColumn` and `newRow`. They equal the item's current position unless `placementMode="NearestFit"` shifted the item to make room for the rotated footprint. An item with `movable="false"` is never shifted: it rotates in place when the rotated footprint fits there, and the rotation is blocked otherwise.

> **Drag-time rotation is vetoed via `dropRequested`, not `rotateRequested`.** Call `preventDefault()` on `dropRequested` to suppress both the move and the associated rotation.

> **Custom content note:** When using custom content via the `content` aggregation, consumers are responsible for ensuring their content renders correctly at any item rotation. The control only swaps the footprint dimensions; it does not transform or reflow the content.

#### Swap displacement animation

When a drop triggers a swap, the displaced item animates from its source cell to its destination cell using a FLIP technique (`First-Last-Invert-Play`): the destination grid position is committed instantly, then a Web Animations API animation transitions the item from its source visual position back to identity. Default is 200ms ease-out.

The animation respects UI5's global animation mode (`ControlBehavior.getAnimationMode()`) and the user's `prefers-reduced-motion` OS preference. When either signals reduced motion, the swap commits without an animation. No per-CellGrid property: global mode is the right knob, matching how `MessageToast` and other UI5 controls handle animation suppression.

The Web Animations API is feature-detected at load. Evergreen browsers (Chrome 79+, Firefox 75+, Safari 14+) support it, well below the OpenUI5 1.127 baseline. On runtimes without the API, the swap commits without a transition.

Only the displaced item animates. The dragged item snaps to its target because the user placed it deliberately and animating it would feel laggy.

Back-to-back swaps cancel the prior animation cleanly via the Web Animations API; the next FLIP starts from the item's current visual position, so rapid drag activity flows continuously without jumps.

#### Container sizing contract

The CellGrid is a CSS Grid container. Its size is driven by four properties working together:

| Property                   | Role                                    | Default            |
| -------------------------- | --------------------------------------- | ------------------ |
| `width` / `height`         | Container size (any `CSSSize`)          | `""` (auto)        |
| `columns` / `rows`         | Logical grid topology                   | `1` / `1`          |
| `cellWidth` / `cellHeight` | Track distribution (any `CSSGridTrack`) | `"1fr"` / `"5rem"` |
| `gap`                      | Gap between cells                       | `"0.25rem"`        |

**Container-first, cells fit within.** The renderer wraps every track size in `minmax(0, <cellWidth>)`, so `cellWidth` / `cellHeight` are interpreted as a **maximum per track**. When the container is smaller than the intrinsic grid size (`columns × cellWidth + gaps > width`, or the row analogue), tracks shrink proportionally rather than overflowing the container. When the container is the same size or larger, tracks use the declared cell size exactly. `1fr` and `auto` behave identically under the wrap (`minmax(0, 1fr) ≡ 1fr`, `minmax(0, auto) ≡ auto`).

Two escape hatches for strict cell sizes:

1. **Pass an already-`minmax()`-wrapped value as `cellWidth` / `cellHeight`.** The renderer skips its own `minmax(0, …)` wrap when the value already contains `minmax` (or `fit-content(...)`, which cannot be a `minmax()` argument), so `cellWidth="minmax(10rem, 10rem)"` produces tracks that refuse to shrink. Combine with a container `width` large enough (or `overflow: auto` on a wrapping parent) to allow the grid to overflow.
2. **Override `grid-template-columns` on the inner `__grid` via consumer CSS** (the outer wrapper is `display: flex`; the CSS Grid lives on `__grid`). Higher-specificity selector wins; `!important` works as a last resort:

```less
.myAppOverflowCellGrid .ui5MiscUtilCellGrid__grid {
	grid-template-columns: repeat(6, 10rem); /* raw, no minmax wrap */
	overflow: auto; /* allow horizontal scroll on the grid itself */
}
```

**Smart-default container size.** When `width` / `height` are left empty, the renderer detects whether `cellWidth` / `cellHeight` contain `fr` or `%`. Flexible tracks need a parent-supplied width to flex into, so the container stays block-level (`width: auto`, stretches to parent). Fixed-unit tracks have an intrinsic size, so the container uses `fit-content` and hugs its grid. Override either default with the CSS custom properties `--ui5MiscUtilCellGrid-width` / `--ui5MiscUtilCellGrid-height` or by setting the `width` / `height` properties explicitly.

#### Drag stability contract

Grid configuration must be stable during an active drag. Changing `columns`, `rows`, `cellWidth`, `cellHeight`, `gap`, or `rotation` between `dragStart` and `dragEnd` is undefined behavior: cached track sizes in the drag session do not match the changed layout, and the drop indicator visibly misaligns. This matches HTML5 native DnD, React DnD, and SortableJS conventions.

All six setters (`columns`, `rows`, `rotation`, `cellWidth`, `cellHeight`, `gap`) cancel an active keyboard drag or keyboard resize and clear any pending FLIP capture before applying the change. An active mouse drag is not cancelled; release it before changing grid geometry.

Some other mid-gesture changes end the gesture at the next render. Setting `dragDropEnabled` or the dragged item's `movable` to `false` cancels an active keyboard drag (`dragEnd` fires). Setting `resizeEnabled` or the item's `resizable` to `false` cancels an active keyboard resize without committing. Any re-render during a mouse grip resize ends that gesture without a commit. Any other re-render during a keyboard drag or resize leaves the gesture active and keeps its indicator and dragging feedback.

#### Drag lifecycle events

`CellGrid` exposes two cancelable/observational events for the drag lifecycle, so consumers can react when a drag begins and ends without having to listen only at drop time.

| Event       | Cancelable | Fires when                                                                                                  |
| ----------- | ---------- | ----------------------------------------------------------------------------------------------------------- |
| `dragStart` | yes        | A drag begins: mouse drag-start, or keyboard pickup via Space.                                              |
| `dragEnd`   | no         | A drag ends, whether completed in a drop or cancelled (Esc, drop denied by `dropRequested.preventDefault`). |

`dragStart` payload: `draggedItem`, `sourceColumn`, `sourceRow`, `browserEvent` (`DragEvent` for mouse drag-start, `KeyboardEvent` for keyboard pickup via Space; `undefined` only on implicit-cancel paths such as focusout or dimension setters). Calling `preventDefault()` blocks the drag from starting at all. Useful for per-item or per-condition gating where letting the user begin a drag and then rejecting at drop time would feel late.

`dragEnd` payload: `draggedItem`, `browserEvent` (`DragEvent` for mouse, `KeyboardEvent` for keyboard drop or cancel; `undefined` only on implicit-cancel paths). Symmetric counterpart to `dragStart`. Useful for cleaning up visual state (highlights, dimmed zones) the consumer set up on `dragStart`.

```ts
onDragStart(event: CellGrid$DragStartEvent): void {
    const item = event.getParameter("draggedItem");
    if (this.isLocked(item)) {
        event.preventDefault(); // never enters drag mode
    } else {
        this.dimNonDroppableZones();
    }
}

onDragEnd(): void {
    this.clearZoneHighlights();
}
```

Drags stay within one control: `DragInfo` and `DropInfo` use the control id as `groupName`, so an item cannot be dropped into another `CellGrid`. A mouse drop released outside the grid tracks (over the header, or the empty background around fixed-size tracks) fires neither `dropRequested` nor `drop`.

#### Resize

User-driven resize is gated by the `resizeEnabled` property on the control (default `false`). When on, every cell whose `resizable` property is `true` (the `CellGridItem` default) shows a corner grip on hover or focus-visible. On devices without hover (`@media (hover: none)`, typically touch) the grip is always shown and enlarged to a 24px target. Pointer drag from the grip grows or shrinks `columnSpan` and `rowSpan`; hold Shift to lock to the dominant axis. Keyboard users press Shift+Space on a focused cell to enter resize mode, then arrow keys move the cell's free edges (down to the 1x1 floor). Space commits, Escape cancels.

Both gestures are stated in what the user sees rather than in logical spans, and two independent transforms sit between the two. Item `rotation` 90 / 270 swaps which logical span renders horizontally, so on a rotated item the horizontal gesture drives `rowSpan`. Control-level `rotation` swaps the axes the same way and also moves the cell's fixed corner: at `rotation="90"` it is the top-right, at `180` the bottom-right, at `270` the bottom-left. The grip is rendered on the opposite corner, the one whose edges travel, and an arrow key moves those same edges. So at `rotation="90"` the grip sits bottom-left and Left grows the cell while Right shrinks it. Under RTL the grid mirrors horizontally and the grip and arrows mirror with it.

Resize never displaces neighbours. Any collision with an existing item or the grid edge blocks the gesture: the indicator turns blocked and the user releases without a commit.

| Event             | Cancelable | Fires when                                                                              |
| ----------------- | ---------- | --------------------------------------------------------------------------------------- |
| `resizeRequested` | yes        | A valid resize is about to commit. Blocked attempts never reach this event.             |
| `resize`          | no         | After the commit completes. Suppressed when `resizeRequested` was prevented or blocked. |

`resizeRequested` parameters: `item`, `oldColumnSpan`, `oldRowSpan`, `newColumnSpan`, `newRowSpan`, `browserEvent` (pointer event for mouse commits, `KeyboardEvent` for keyboard commits). `preventDefault()` denies the commit and must be called synchronously, the same constraint as `dropRequested`.

`resize` parameters: same payload as `resizeRequested`, no cancel flag.

`dragDropAutoUpdate` governs span-write behaviour the same way it governs position-write: when `true` (default), the control writes `columnSpan` / `rowSpan` after `resizeRequested` is allowed; when `false`, the consumer writes spans from inside the `resize` handler, typically against a JSON or OData model.

Recipes and demo snippets: [demo-app README § resize](../demo-app/README.md#resize).

#### Placement mode

The `placementMode` property governs how both swap and rotation resolve spatial conflicts.

The default is `NearestFit`, which shifts items to a nearby valid slot when the exact target is blocked: swap places the displaced item at the nearest free position, and rotation may shift the rotating item itself within a small radius. Set `placementMode="Strict"` to require an exact fit and block the operation otherwise.

| Value                    | Swap                                                                                                                                                                                                                                                          | Rotation (drag-time)                                                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `"Strict"`               | `swapMode="Single"`: the displaced item moves to an anchor whose footprint contains the dragged item's source cell, trying the literal anchor swap first. `swapMode="Multi"`: displaced items must tile exactly into the source rectangle. Blocked otherwise. | Succeeds if the rotated footprint fits at the current position, or if the collision resolves as a swap under the active `swapMode` (see Swap cell). No shift fallback; blocked if neither path works.        |
| `"NearestFit"` (default) | Displaced item lands at the nearest valid position, biased along the drag axis (see below).                                                                                                                                                                   | Same swap-resolution path as Strict, with one extra step: when nothing fits and no swap is possible, the rotated item may shift to a nearby empty cell within a capped radius before being declared blocked. |

```xml
<cellgrid:CellGrid placementMode="NearestFit"> ... </cellgrid:CellGrid>
```

The runtime enum is registered on the library namespace. TypeScript consumers can `import type PlacementMode from "ui5/misc/util/gridvis/cellgrid/PlacementMode"` for type checking; string literals `"Strict"` / `"NearestFit"` are assignable directly.

**Axis-biased swap displacement.** Under `NearestFit`, the displaced item prefers the slot along the dominant drag axis toward the vacated source. A drag down pushes the displaced item up within the same column; a drag right pushes it left within the same row. If that slot is blocked, the algorithm falls back to the nearest slot by Manhattan distance (no axis preference). Exactly-diagonal drags (`|deltaCol| === |deltaRow|`) have no dominant axis; the bias is suppressed and the fallback applies directly.

**Rotation repositioning cap.** Rotation shifts are capped to prevent surprising jumps. The cap is **piece-relative**: it scales with the rotated item's footprint, not the grid.

```text
cap(columnSpan, rowSpan) = max(2, ceil(max(columnSpan, rowSpan) / 2))
```

| Rotated footprint       | Cap |
| ----------------------- | --- |
| 1x1, 1x2, 2x1, 2x2      | 2   |
| 1x3, 3x1, 1x4, 4x1, 2x3 | 2   |
| 1x5, 5x1                | 3   |
| 1x10, 10x1              | 5   |

A 1x1 item on a 20x20 grid caps at 2 (no teleport). A 1x10 item gets the 5-cell leeway it needs to find a valid rotated slot. The formula mirrors the implicit rule in Tetris SRS wall kicks, where the allowed shift is roughly half the piece's bounding box.

A grid-relative alternative (`max(2, ceil(min(columns, rows) / 3))`) would scale the cap with grid size: a 15x15 caps at 5 regardless of item. The piece-relative formula keeps small items predictable on sparse large grids while giving large items the room they need.

If no slot exists within the cap, the rotation is blocked. Swap has no cap because the drag target is user-chosen.

**`rotateRequested` event payload.** Parameters: `item`, `oldRotation`, `newRotation`, `newColumn`, `newRow`, `browserEvent` (the `KeyboardEvent` of the `R` key). `newColumn` and `newRow` always carry the post-rotation target. `preventDefault()` blocks the rotation and any associated shift.

#### Swap mode (single vs multi-item)

The `swapMode` property controls how many items may be displaced by a single swap-drop. It is only effective when `dropSwapEnabled="true"`.

| Value                | Behavior                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `"Single"` (default) | A swap is allowed only when the dragged item collides with exactly one other item. N≥2 collisions are blocked.            |
| `"Multi"`            | Any collision count is eligible. Displaced items are relocated together; behavior depends on `placementMode` (see below). |

```xml
<cellgrid:CellGrid dropSwapEnabled="true" swapMode="Multi" placementMode="NearestFit"> ... </cellgrid:CellGrid>
```

`showSwapDestination` (default `false`, needs `dropSwapEnabled`) previews where each displaced item lands during a swap. The preview label falls back from the displaced item's `indicatorLabel` to its `key`, then its `title`.

**Interaction with `placementMode`.**

- `"Multi"` + `"Strict"`: all displaced items must tile exactly within the dragged item's source rectangle. Deterministic, no nearest-fit search. If they don't fit, the drop is blocked.
- `"Multi"` + `"NearestFit"`: displaced items are placed via ordered-greedy placement (largest-span-first, Manhattan tiebreak) biased toward the vacated source. On failure, a bounded backtracking fallback tries alternate candidates per item, hard-capped so worst-case search stays fast.

**Failure is atomic.** If the algorithm cannot place every displaced item, the drop is blocked entirely with no partial commits. For a mouse drop, `dropRequested` fires with `action: "Blocked"` so consumers can react; a blocked keyboard drop only announces the blocked target and keeps the drag active.

**Event payload: `displacedPlacements`.** Both `dropRequested` and `drop` carry a `displacedPlacements: { item, column, row }[]` array whenever `action === "Swap"`, populated in the same order as `occupyingItems`. The single-swap path (`swapMode: "Single"`) populates it too, as a length-1 array, so consumer code can treat single and multi uniformly without branching.

#### Nesting (HU-in-HU)

A `CellGridItem` is either **atomic** or a **container**. Atomic is the default: `innerColumns: 1, innerRows: 1`. Atomic items render their own `title` / `subtitle` / `content` and reject incoming children. Setting either `innerColumns > 1` or `innerRows > 1` makes the item a container: the renderer emits a CSS Grid inside the item's outer footprint, and any items whose `parentKey` names this item's `key` are placed in that inner frame. A child's `column` / `row` / `columnSpan` / `rowSpan` are interpreted in the parent's `innerColumns` x `innerRows` coordinate space; root-level items are interpreted in the root grid's `columns` x `rows` frame. Nesting depth is unbounded; a container child can itself be a container.

Each cell renders its item's standard `tooltip` as the `title` attribute, at every depth. Inner frames split a single footprint, so nested labels truncate early; bind `tooltip` to the full label to keep them readable on hover. A `listitem` takes no name from its content, so `tooltip` is also the cell's accessible name; keep it to the label, since `state` text is not part of it.

Nesting is named by key, not by control reference. `key` and `parentKey` are plain identifiers scoped to the grid, so literal values written in a view nest just as well as bound ones: nesting needs no service and no model. Naming by key is also what makes it bindable, which is the case a control reference cannot serve. A self-referential parent column on a flat collection binds straight onto `parentKey`, so an aggregation-bound `items` binding produces real nesting with no post-create pass.

| Member                | On             | Type                   | Default | Description                                                                                                           |
| --------------------- | -------------- | ---------------------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| `key`                 | `CellGrid`     | `string` property      | `""`    | Domain key of the root frame. Reported as `targetParentKey` / `sourceParentKey` for root-frame drops.                 |
| `key`                 | `CellGridItem` | `string` property      | `""`    | Domain key of the item. A container needs a non-empty key that is unique within its grid, or children cannot name it. |
| `parentKey`           | `CellGridItem` | `string` property      | `""`    | `key` of the container holding this item. Bindable.                                                                   |
| `visible`             | `CellGridItem` | `boolean` property     | `true`  | Whether the item takes part in the grid at all. See [Items with no position](#items-with-no-position).                |
| `innerColumns`        | `CellGridItem` | `int` property         | `1`     | Inner-grid column count. Greater than `1` (with `innerRows`) marks the item as a container.                           |
| `innerRows`           | `CellGridItem` | `int` property         | `1`     | Inner-grid row count. Greater than `1` (with `innerColumns`) marks the item as a container.                           |
| `isContainer()`       | `CellGridItem` | `() => boolean`        |         | `true` when the item has an inner grid (`innerColumns > 1` or `innerRows > 1`).                                       |
| `getChildItems()`     | `CellGridItem` | `() => CellGridItem[]` |         | Direct children: visible items whose `parentKey` resolves to this item. Order follows the grid's `items` order.       |
| `getChildItemCount()` | `CellGridItem` | `() => number`         |         | Number of direct children. Not a nesting level; use `getAncestorItems()` for that.                                    |
| `getAncestorItems()`  | `CellGridItem` | `() => CellGridItem[]` |         | Walks the resolved parent chain root-first. Scoped to one grid. Useful for consumer depth caps in `dropFilter`.       |

**How a parent key resolves.** The owning `CellGrid` indexes its items by `key` and resolves every `parentKey` against that index:

| `parentKey`                          | Frame                   | Diagnostic               |
| ------------------------------------ | ----------------------- | ------------------------ |
| empty                                | root                    | none                     |
| matches a sibling item's `key`       | that item's inner frame | none                     |
| matches nothing                      | root                    | none                     |
| equals the owning grid's `key`       | root                    | none                     |
| resolves to the item itself          | root                    | warning naming the key   |
| resolves to a descendant of the item | root                    | warning naming both keys |

"Matches nothing means root" is the primary path against a real service, not a fallback: a root-level row in a service whose parent column is always populated names the frame it sits on rather than a sibling. Treating that as an error would reject every correctly modelled root item.

A duplicate `key` is logged and the first item declaring it wins. Every member of a cycle resolves to a descendant of itself, so a cycle disbands entirely rather than one arbitrary link breaking, which keeps the outcome independent of aggregation order. Cycles and self-references are logged, never thrown: a bound property receives values in whatever order the model applies them, so a cycle existing only between two binding updates must not tear down the view.

**Drag-and-drop across frames.** Both `dropRequested` and `drop` carry `targetParent: CellGridItem | undefined` and `targetParentKey`, where `undefined` denotes the root grid's frame. `drop` additionally carries `sourceParent` and `sourceParentKey`, naming the frame the item came from. `targetColumn` / `targetRow` are interpreted in the destination frame: the root grid when `targetParent` is `undefined`, or `targetParent`'s inner grid otherwise. Within-frame drops resolve to `"Move"`, `"Swap"`, or `"Blocked"`. Cross-frame drops resolve to `"Nest"` when the destination is any container item and to `"Unnest"` when the destination is the root frame. Atomic items reject incoming children (resolved as `"Blocked"`). A drop that would make a container its own ancestor is rejected with `"Blocked"` before any commit.

**Cross-frame exchange.** With `dropSwapEnabled`, a cross-frame drop onto a taken cell trades the two items: the dragged item takes the cell, the occupant takes the slot the dragged item vacated, frame included. The action stays `"Nest"` / `"Unnest"`, since it names where the dragged item ends up; the occupant's destination rides in `displacedPlacements`, whose `parent` field names the frame each item lands in. The rule is narrower than a within-frame swap on purpose: exactly one occupant, and it has to fit the vacated slot as-is, with no relocation search, because that slot is in a frame the gesture never pointed at. A non-displaceable occupant, more than one occupant, or one that does not fit leaves the drop `"Blocked"`.

Prefer the keys over the control references for anything that outlives the handler. A model refresh destroys and recreates every item clone, so a captured `CellGridItem` can be pointing at a destroyed element by the time an asynchronous commit resolves; a string key cannot.

| `action`    | Meaning                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| `"Move"`    | Within-frame relocation. No occupant displaced.                                                              |
| `"Swap"`    | Within-frame swap. One or more occupants displaced; `displacedPlacements` carries the post-swap coordinates. |
| `"Nest"`    | Cross-frame drop into a container. The dragged item's `parentKey` becomes the destination frame's key.       |
| `"Unnest"`  | Cross-frame drop onto the root frame. The dragged item's `parentKey` becomes the grid's own `key`.           |
| `"Blocked"` | The drop is rejected. No commit. Reasons include atomic-target rejection, cycle, or `dropFilter` veto.       |

**Keyboard gestures in a nested frame.** Space (drag), Shift+Space (resize) and `R` (rotate) act on the focused cell wherever it sits, and every one of them is bounded by that cell's own frame: a nested item walks, grows and turns inside its container's `innerColumns` x `innerRows` grid and stops at its edges. The resize grip renders on nested cells for the same reason. While the gesture runs, an inner frame highlights the whole container cell rather than the inner cell aimed at, the same way the pointer path indicates an inner-frame hover; the commit still writes the specific inner column and row.

Moving an item _between_ frames is a pointer gesture. Arrow keys during a keyboard drag never leave the frame the item was picked up in, so `Nest` and `Unnest` are not reachable from the keyboard; use `dropRequested` / `drop` with your own controls if a keyboard path matters for your app.

**Sealing a container.** `movable` and `displaceable` are positional: they govern whether the item itself can be picked up, chosen as a swap target, or displaced. They do not freeze membership. A container with both set to `false` still admits `"Nest"` drops and its children can still be dragged out.

The control models the nesting, not the warehouse, so it has no basis for deciding a container is sealed. Membership rules are rarely a boolean anyway: depth caps and type compatibility are the common cases, and a rule needing the backend's opinion cannot be a property at all. Seal in `dropRequested`, which carries the destination frame as both a control reference and a domain key:

```js
onDropRequested(event) {
	if (event.getParameter("action") !== "Nest") return;
	// `targetParentKey` is the destination container's own `key`, so the
	// check reads straight from the model without touching control instances.
	const target = this.getView().getModel().getProperty(`/HU/${event.getParameter("targetParentKey")}`);
	if (target?.EWMHUContentChangeIsBlocked) event.preventDefault();
}
```

Cap nesting depth the same way. `getAncestorItems().length` is the destination container's own depth, so the dropped item lands one level below it:

```js
// Refuse anything deeper than two levels of nesting.
if (event.getParameter("targetParent")?.getAncestorItems().length >= 2) event.preventDefault();
```

The veto is synchronous. When the rule needs a server round-trip, gate the commit instead; see **Backend-gated commits** below.

**Binding nesting from a model.** The whole tree comes from one flat collection plus its parent column. Nothing is wired after the fact:

```xml
<cellgrid:CellGrid key="{TrayId}" columns="{SizeX}" rows="{SizeY}"
	items="{/BoxSet}">
	<cellgrid:CellGridItem
		key="{HandlingUnitUUID}"
		parentKey="{ParentHandlingUnitUUID}"
		column="{StartPositionX}" row="{StartPositionY}"
		columnSpan="{SizeX}" rowSpan="{SizeY}"
		innerColumns="{InnerSizeX}" innerRows="{InnerSizeY}" />
</cellgrid:CellGrid>
```

Children stay in the grid's flat `items` aggregation regardless of nesting depth; `parentKey` is what places them in a frame. Setting it imperatively works the same way: `item.setParentKey(parent.getKey())`.

##### Items with no position

`ManagedObject#validateProperty` maps a bound `null` or `undefined` to the property's default value, and `column` / `row` default to `1`. An item that exists in the collection but carries no position therefore binds to column 1, row 1, silently, along with every other such item: they pile onto one cell and the collision engine reasons about a layout that does not match the data.

`visible` is how that is expressed instead. An invisible item is not rendered, is not a collision occupant, is not a drop target, and is not reachable by keyboard navigation; an invisible container takes its inner frame and its children with it. `BasicCellGridItem` carries the same property with the same contract.

```xml
visible="{= ${StartPositionX} !== null }"
```

Both renderers also clamp an item whose `column` or `row` is below 1 to the first grid line and log it, naming it by `key`. `grid-column: 0` is not valid CSS grammar and a negative line counts from the far edge, so either would otherwise render somewhere the data did not ask for. The warning covers the range only: a bound `null` has already become `1` before the renderer runs, which is what `visible` is for.

**Backend-gated commits.** With `dragDropAutoUpdate="false"`, the library fires `dropRequested` and `drop` but does not write `parentKey`, `column`, or `row`. The consumer reads `action`, `targetParentKey`, `targetColumn`, `targetRow`, and `displacedPlacements` from the event, performs the backend call, and on success either writes the new placement or refreshes the binding:

```typescript
cellgrid.attachDrop((event) => {
	// A vetoed drop still fires `drop` carrying the *resolved* action, so
	// `result.success` is the commit gate - `action` alone is not.
	if (!event.getParameter("result")?.success) return;
	const dragged = event.getParameter("draggedItem") as CellGridItem;
	const targetParentKey = event.getParameter("targetParentKey")!;
	void backend.commitMove(dragged.getKey(), targetParentKey).then((ok) => {
		if (!ok) return;
		dragged.setParentKey(targetParentKey);
		dragged.setColumn(event.getParameter("targetColumn")!);
		dragged.setRow(event.getParameter("targetRow")!);
		for (const dp of event.getParameter("displacedPlacements") ?? []) {
			dp.item.setColumn(dp.column);
			dp.item.setRow(dp.row);
		}
	});
});
```

The keys are read before the asynchronous call rather than inside the callback, so the commit does not depend on the item instances still being alive when the response lands.

`dropRequested` is the synchronous veto channel: call `event.preventDefault()` to block the gesture before any backend call.

For a runnable demo with a multi-level HU tree (pallet, carton, tote) bound to a read-only service, see [demo-app README § cellgrid > nesting](../demo-app/README.md#cellgrid--nesting).

#### State styling

`CellGridItem.state` writes `ui5MiscUtilCellGridCell--{state}` on the cell. Defaults ship for the four lowercase ValueState names; any other string is consumer-defined and requires consumer CSS. See the [State styling contract](#state-styling-contract) for the full table, override recipe, and the pre-1.127 fallback options.

Custom cell content via aggregation:

```xml
<cellgrid:CellGridItem key="hu1" column="1" row="1" columnSpan="2" rowSpan="1">
  <cellgrid:content>
    <m:VBox>
      <m:Text text="Custom content" />
      <m:ProgressIndicator percentValue="75" />
    </m:VBox>
  </cellgrid:content>
</cellgrid:CellGridItem>
```

#### Accent (container visual style)

The `accent` property switches the container between five visual styles. The three coloured variants are brand-coded gradients evoking industrial warehouse fixtures and do not track the active UI5 theme. `White` is fully theme-responsive. `None` is completely invisible.

| Value     | Appearance                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| `"Grey"`  | Grey gradient with a subtle diagonal-weave texture. **Default.**              |
| `"Blue"`  | Blue gradient with a subtle diagonal-weave texture.                           |
| `"Red"`   | Red gradient with a subtle diagonal-weave texture.                            |
| `"White"` | Theme-responsive neutral surface (`var(--sapGroup_ContentBackground)`).       |
| `"None"`  | Truly invisible: no background, no border. Consumers add their own if needed. |

Three customization paths, from lightest to heaviest:

1. **Pick a variant** via `accent="Grey" | "Blue" | "Red" | "White" | "None"` (default: `"Grey"`).
2. **Override the variant defaults** via the `--ui5MiscUtilCellGrid-background` and `--ui5MiscUtilCellGrid-borderColor` CSS custom properties. These always win over any built-in variant, regardless of which value is active.
3. **Full custom skin**: set `accent="None"` and write CSS targeting `.ui5MiscUtilCellGrid__shell`, where border, background, padding, and border-radius live. The outer wrapper only owns layout.

```xml
<!-- Pick a built-in variant -->
<cellgrid:CellGrid accent="Blue" ... />

<!-- Override the variant's border via CSS custom prop (inherits into the shell) -->
<cellgrid:CellGrid accent="Grey" class="myCellGrid" ... />
<!-- .myCellGrid { --ui5MiscUtilCellGrid-borderColor: var(--sapHighlightColor); } -->

<!-- Fully custom look -->
<cellgrid:CellGrid accent="None" class="myCellGrid" ... />
<!-- .myCellGrid .ui5MiscUtilCellGrid__shell { background: var(--sapGroup_ContentBackground); border: 1px solid var(--sapGroup_ContentBorderColor); } -->
```

#### Corner shape

The `cornerShape` property controls the border-radius of the CellGrid shell and
all of its cells.

| Value       | Default | Description                                                       |
| ----------- | ------- | ----------------------------------------------------------------- |
| `"Rounded"` | yes     | Uses `var(--sapElement_BorderCornerRadius)`. Tracks active theme. |
| `"Sharp"`   | no      | Forces zero border-radius on the shell and every cell.            |

```xml
<cellgrid:CellGrid cornerShape="Sharp" ... />
```

See [Shared types: CornerShape](#cornershape) for the full enum reference and
XML usage forms.

#### Theming overrides

The shell and cells use SAP theme tokens by default and expose CSS custom
properties for spacing and radius adjustments without overriding individual
rules.

Declare overrides in `manifest.json > sap.ui5.resources.css`. UI5 injects
manifest-declared stylesheets after the library's own CSS, so a plain-class
rule at the same specificity wins by source order:

```json
{
	"sap.ui5": {
		"resources": {
			"css": [{ "uri": "css/app.css" }]
		}
	}
}
```

```css
/* webapp/css/app.css */
.ui5MiscUtilCellGrid {
	--ui5MiscUtilCellGrid-borderRadius: 0;
	--ui5MiscUtilCellGridCell-borderRadius: 0;
}
```

| Custom property                                   | Default                                                                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ui5MiscUtilCellGrid-background`                | Variant-dependent (see Accent above)                                                                                                          |
| `--ui5MiscUtilCellGrid-borderColor`               | Variant-dependent (see Accent above)                                                                                                          |
| `--ui5MiscUtilCellGrid-borderWidth`               | `2px`                                                                                                                                         |
| `--ui5MiscUtilCellGrid-borderRadius`              | `var(--sapElement_BorderCornerRadius)`                                                                                                        |
| `--ui5MiscUtilCellGrid-padding`                   | `0.25rem`                                                                                                                                     |
| `--ui5MiscUtilCellGrid-width`                     | `auto` (or `fit-content` for fixed tracks)                                                                                                    |
| `--ui5MiscUtilCellGrid-height`                    | `auto` (or `fit-content` for fixed tracks)                                                                                                    |
| `--ui5MiscUtilCellGrid-headerAlign`               | `start` (flow-relative)                                                                                                                       |
| `--ui5MiscUtilCellGrid-headerGap`                 | `0.5rem` (between header and shell)                                                                                                           |
| `--ui5MiscUtilCellGrid-headerPadding`             | `0` (inside the header block)                                                                                                                 |
| `--ui5MiscUtilCellGrid-titleFontSize`             | `var(--sapFontHeader6Size)`                                                                                                                   |
| `--ui5MiscUtilCellGrid-subtitleFontSize`          | `var(--sapFontSmallSize)`                                                                                                                     |
| `--ui5MiscUtilCellGridCell-borderColor`           | `var(--sapTile_BorderColor)`; `var(--sapList_BorderColor)` for cells inside a container's inner grid. Overridden by the four state modifiers. |
| `--ui5MiscUtilCellGridCell-borderRadius`          | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)`                                                     |
| `--ui5MiscUtilCellGridCell-padding`               | `0.5rem`                                                                                                                                      |
| `--ui5MiscUtilCellGridCell-focusOutline`          | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`                                                      |
| `--ui5MiscUtilCellGridCell-restingShadow`         | Always-on two-layer `color-mix` drop-shadow stack (see source)                                                                                |
| `--ui5MiscUtilCellGridCell-hoverShadow`           | Two-layer `color-mix` drop-shadow stack on hover (see source)                                                                                 |
| `--ui5MiscUtilCellGridCell-immovableOpacity`      | `0.7` (`1` under forced colors)                                                                                                               |
| `--ui5MiscUtilCellGridCell-immovableCursor`       | `default`                                                                                                                                     |
| `--ui5MiscUtilCellGridCell-immovableMarker`       | `"e153"` (SAP-icons lock); `none` hides it                                                                                                    |
| `--ui5MiscUtilCellGridCell-nonDisplaceableMarker` | `"e0a0"` (SAP-icons pin); `none` hides it                                                                                                     |
| `--ui5MiscUtilCellGridCell-innerBackground`       | Faint `color-mix` tint behind a container's inner grid (see source)                                                                           |
| `--ui5MiscUtilCellGridCell-nestedRestingShadow`   | Resting shadow for cells inside a container's inner grid; stronger than the root-cell stack (see source)                                      |
| `--ui5MiscUtilCellGridCell-nestedHoverShadow`     | Hover shadow for cells inside a container's inner grid (see source)                                                                           |
| `--ui5MiscUtilCellGridCell-nestedPadding`         | `0.25rem` (cells inside a container's inner grid)                                                                                             |

Set `--ui5MiscUtilCellGridCell-focusOutline` to `none` from consumer CSS to disable the focus indicator. Mute the cell drop-shadow by setting **both** `-restingShadow` and `-hoverShadow` to `none`, and `-nestedRestingShadow` / `-nestedHoverShadow` for nested cells (the resting and hover rules each define `box-shadow` outright, so muting only one of the two leaves an asymmetric "shadow appears or disappears on hover" artifact). Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [demo-app README § Recipe: mute focus and hover](../demo-app/README.md#recipe-mute-focus-and-hover).

#### Binding against OData V4 (EWM)

`CellGrid` is the canonical V4 binding target in the gridvis family. The demo binds against an `OP_HANDLINGUNIT_0001`-shaped mockserver so property names match the real SAP S/4HANA Cloud EWM service and the binding can be repointed at a live endpoint without renaming.

**Shape.** The control (or its enclosing panel) binds to a single `HandlingUnit` key `(HandlingUnitExternalID, Warehouse)`. The `items` aggregation binds to the `_HandlingUnitItem` navigation with `_NestedHandlingUnit` expanded so lock flags and weight fields are inline on each item context.

| `CellGridItem` property   | EWM source                                                                                                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                     | `HandlingUnitItem/StockItemUUID`.                                                                                                                                                                     |
| `column`, `row`           | `HandlingUnitItem/_LayoutPosition/Column`, `HandlingUnitItem/_LayoutPosition/Row`. Two-way; PATCH on drop.                                                                                            |
| `columnSpan`, `rowSpan`   | `HandlingUnitItem/_LayoutPosition/ColumnSpan`, `HandlingUnitItem/_LayoutPosition/RowSpan`. Two-way; PATCH on resize.                                                                                  |
| `title`                   | Formatter on `HandlingUnitTypeOfContent` + `HandlingUnitNestedExternalID` (type "2") or `Material` (type "1").                                                                                        |
| `subtitle`                | Formatter on `_NestedHandlingUnit/GrossWeight`+`WeightUnit` (type "2") or `HandlingUnitQuantity`+`HandlingUnitQuantityUnit` (type "1"). Locale-aware via `NumberFormat`.                              |
| `state`                   | Formatter on the four lock flags from `_NestedHandlingUnit`. Priority: `EWMHUMovementChangeIsBlocked` over `EWMHUContentChangeIsBlocked` over `HandlingUnitIsClosed` over `EWMHandlingUnitIsInStock`. |
| `movable`, `displaceable` | `false` when `_NestedHandlingUnit/EWMHUMovementChangeIsBlocked` is set on a type "2" row; `true` for type "1".                                                                                        |

`HandlingUnitItemLayoutPosition` is a side-store entity, not part of real `OP_HANDLINGUNIT_0001`. Real EWM does not expose a layout extension; consumers wanting a spatial UI choose their own model. The demo wires one shape (a 1:1 sibling entity reached through `_LayoutPosition`). The control's `column` / `row` / `columnSpan` / `rowSpan` accept any source.

**Write-back.** With `dragDropAutoUpdate="true"` (default), drop and resize commits invoke `setColumn` / `setRow` / `setColumnSpan` / `setRowSpan` on the item, and TwoWay binding propagates the value to the V4 model as a queued PATCH. Submit through an `updateGroupId` aligned with your transaction boundaries. For server-confirmed flows, set `dragDropAutoUpdate="false"` and write through `dropRequested` / `resizeRequested` after a `requestSideEffects` round-trip.

For the working V4 demo (view XML, controller, formatters, drop log) see [demo-app README § gridvis/cellgrid (EWM V4)](../demo-app/README.md#gridviscellgrid-ewm-v4).

### gridvis/basiccellgrid

> API reference below. For consumer recipes (state-styled cells, arbitrary SAPUI5 content via `BasicCellGridItem.content`, when to prefer BasicCellGrid over CellGrid or CompartmentGrid) see [demo-app README § gridvis/basiccellgrid](../demo-app/README.md#gridvisbasiccellgrid).

Simplified sibling of `gridvis/cellgrid` for consumers who want CSS-Grid + drag-and-drop without rotation, animation, resize, or NearestFit placement.

It models the same trays, shelves and rack levels as `CellGrid`; see [Vocabulary](#vocabulary).

> For compartmentalized-container visualization with no item rearrangement, see [`gridvis/compartmentgrid`](#gridviscompartmentgrid).

#### Properties

| Property             | Type                                 | Default     | Description                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | ------------------------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                | `string`                             | `""`        | Domain key of the grid in the consumer's model. The library does not interpret it.                                                                                                                                                                                                                                                                   |
| `width`              | `sap.ui.core.CSSSize`                | `""`        | Container width. Empty = auto (see sizing contract below).                                                                                                                                                                                                                                                                                           |
| `height`             | `sap.ui.core.CSSSize`                | `""`        | Container height.                                                                                                                                                                                                                                                                                                                                    |
| `columns`            | `int`                                | `1`         | Number of grid columns.                                                                                                                                                                                                                                                                                                                              |
| `cornerShape`        | [`CornerShape`](#cornershape)        | `"Rounded"` | Corner style. `Rounded` uses `var(--sapElement_BorderCornerRadius)`; `Sharp` zeros it. Cell corners follow the shell.                                                                                                                                                                                                                                |
| `rows`               | `int`                                | `1`         | Number of grid rows.                                                                                                                                                                                                                                                                                                                                 |
| `cellWidth`          | `sap.ui.layout.cssgrid.CSSGridTrack` | `"1fr"`     | Per-column track size. Wrapped in `minmax(0, …)` unless value already contains `minmax` or `fit-content`.                                                                                                                                                                                                                                            |
| `cellHeight`         | `sap.ui.layout.cssgrid.CSSGridTrack` | `"5rem"`    | Per-row track size.                                                                                                                                                                                                                                                                                                                                  |
| `gap`                | `sap.ui.core.CSSSize`                | `"0.25rem"` | Gap between cells.                                                                                                                                                                                                                                                                                                                                   |
| `accent`             | `Accent`                             | `"Grey"`    | Shell visual variant: `"Grey"`, `"Blue"`, `"Red"`, `"White"`, `"None"`. See below.                                                                                                                                                                                                                                                                   |
| `title`              | `string`                             | `""`        | Primary label rendered in the header block above the shell. Typically the handling-unit identifier in EWM scenarios. Empty value suppresses the header element entirely.                                                                                                                                                                             |
| `subtitle`           | `string`                             | `""`        | Optional secondary label rendered below the title.                                                                                                                                                                                                                                                                                                   |
| `headerTextAlign`    | `sap.ui.core.TextAlign`              | `"Begin"`   | Alignment of property-driven header text. Ignored when the `header` aggregation is filled.                                                                                                                                                                                                                                                           |
| `dragDropEnabled`    | `boolean`                            | `false`     | Enables drag-and-drop.                                                                                                                                                                                                                                                                                                                               |
| `dropSwapEnabled`    | `boolean`                            | `false`     | Enables swap on drop (requires `dragDropEnabled`).                                                                                                                                                                                                                                                                                                   |
| `dragDropAutoUpdate` | `boolean`                            | `true`      | Whether a committed drop writes the new `column` / `row` onto the dragged item and any displaced occupant. Set `false` when the bound entity is not updatable and commit from the `drop` event instead.                                                                                                                                              |
| `dropFilter`         | `function \| null`                   | `null`      | `(draggedItem, column, row, occupyingItems) => boolean`; return `false` to veto a drop target. `occupyingItems` lists items already inside the drop footprint (empty for a plain move, populated on swap). See [Restricting drops](#restricting-drops-dropfilter-vs-the-pinned-placeholder-pattern) for when a pinned placeholder is the better fit. |
| `showDebugGrid`      | `boolean`                            | `false`     | Renders a debug-grid overlay that visualizes every cell position.                                                                                                                                                                                                                                                                                    |

#### Aggregations

- `items: BasicCellGridItem[]` (default aggregation)
- `header: sap.ui.core.Control[]` -- custom header content. When non-empty, overrides the property-driven header (`title` / `subtitle` / `headerTextAlign`).

#### Associations

- `ariaLabelledBy: sap.ui.core.Control[]`

#### Outer shell header

`BasicCellGrid` renders as three nested layers; the responsibilities and accessibility contract are identical to `CellGrid` (see the [outer shell header section](#outer-shell-header) under `gridvis/cellgrid`); only the CSS-class prefix differs:

```text
.ui5MiscUtilBasicCellGrid              outer layout wrapper (flex column)
  .ui5MiscUtilBasicCellGrid__header    (optional) title + subtitle above the shell
  .ui5MiscUtilBasicCellGrid__shell     bordered chrome, accent variant (role=region when labelled)
    .ui5MiscUtilBasicCellGrid__grid    CSS Grid with cells, role=list
```

Header paths: property-driven via `title` / `subtitle` / `headerTextAlign`, or aggregation-driven via `header`. Accent variants live on the shell (`.ui5MiscUtilBasicCellGrid__shell--accent-{variant}`, variant lowercased, e.g. `--accent-blue`). For HU-level status indicators, drop an `sap.m.ObjectStatus` into the `header` aggregation rather than reaching for a dedicated property. The same aggregation-child accessibility contract applies: at least one child must contribute to the accessible name or the `role=region` landmark ends up unnamed.

#### Events

| Event           | Cancelable | Payload                                                                                                             |
| --------------- | ---------- | ------------------------------------------------------------------------------------------------------------------- |
| `press`         | no         | `column`, `row`, `item`, `browserEvent`                                                                             |
| `dragStart`     | yes        | `draggedItem`, `sourceColumn`, `sourceRow`, `browserEvent`                                                          |
| `dragEnd`       | no         | `draggedItem`, `browserEvent`                                                                                       |
| `dropRequested` | yes        | `draggedItem`, `targetColumn`, `targetRow`, `occupyingItems`, `action`, `browserEvent`                              |
| `drop`          | no         | `draggedItem`, `sourceColumn`, `sourceRow`, `targetColumn`, `targetRow`, `occupyingItems`, `result`, `browserEvent` |

`dragStart` and `dropRequested` are cancelable: call `preventDefault()` to block the drag from starting or to veto a specific drop target, respectively. `action` on `dropRequested` is a [`DropAction`](#dropaction). `result` on `drop` is a `{ success: boolean; reason: string }` object (`BasicCellGridDragResult`). `DragInfo` and `DropInfo` use the control id as `groupName`, so items cannot be dropped onto another `BasicCellGrid`; a consumer `DropInfo` without a `groupName` still accepts them.

Keyboard drag: Space picks the focused item up, arrow keys move the indicator, Space drops, and Escape cancels and refocuses the item without closing an enclosing `sap.m.Dialog`. Moving focus out of the grid cancels the drag and leaves focus where it went. A blocked mouse drop fires `dropRequested` with `action: "Blocked"`; a blocked keyboard drop only announces the blocked target and keeps the drag active.

**`press` payload contract.** When the click lands on an item, including on a control nested in its `content`, `column` and `row` report the item's logical anchor (`item.getColumn()` / `item.getRow()`) regardless of where inside a spanning footprint the click occurred. This matches `sap.m.List#itemPress` semantics: consumers think in terms of which item was activated, not which sub-cell of it was struck. For empty-cell hits, `item` is `undefined` and `column` / `row` are the pixel-mapped logical coordinates of the clicked cell. A tap that fires `press` is marked (`setMarked`), so an enclosing interactive container (e.g. a `ListItem` or an outer `BasicCellGrid`) does not fire its own press. `CellGrid` exposes the same contract.

#### `BasicCellGridItem` properties

| Property       | Type      | Default | Description                                                                                                                                         |
| -------------- | --------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`          | `string`  | `""`    | Unique item key.                                                                                                                                    |
| `column`       | `int`     | `1`     | Grid column (1-based).                                                                                                                              |
| `row`          | `int`     | `1`     | Grid row (1-based).                                                                                                                                 |
| `columnSpan`   | `int`     | `1`     | Number of columns the item spans.                                                                                                                   |
| `rowSpan`      | `int`     | `1`     | Number of rows the item spans.                                                                                                                      |
| `title`        | `string`  | `""`    | Primary label rendered in the cell.                                                                                                                 |
| `subtitle`     | `string`  | `""`    | Secondary label rendered below the title.                                                                                                           |
| `state`        | `string`  | `""`    | State string written as CSS class suffix (see State styling below).                                                                                 |
| `movable`      | `boolean` | `true`  | Drag side: when `false`, the item cannot be picked up. See [The `movable` and `displaceable` properties](#the-movable-and-displaceable-properties). |
| `displaceable` | `boolean` | `true`  | Drop side: when `false`, no other item's drop can move it. See the same section.                                                                    |
| `visible`      | `boolean` | `true`  | Whether the item takes part in the grid at all. See [Items with no position](#items-with-no-position).                                              |

`BasicCellGridItem` also exposes a default aggregation `content: sap.ui.core.Control[]`; when provided, the rendered children replace the built-in `title` / `subtitle` template.

`BasicCellGridItem` has no `rotation` property. Use `CellGrid` / `CellGridItem` if rotation is required.

> **Note:** `BasicCellGrid` auto-commits position changes on drop while `dragDropAutoUpdate` is `true` (the default). Consumers observe the committed position via the `drop` event or two-way binding propagation.

#### State styling

`BasicCellGridItem.state` writes `ui5MiscUtilBasicCellGridCell--{state}` on the cell. Defaults ship for the four lowercase ValueState names; any other string is consumer-defined and requires consumer CSS. See the [State styling contract](#state-styling-contract) for the full contract.

CSS custom property namespaces: `--ui5MiscUtilBasicCellGrid-*` (container) and `--ui5MiscUtilBasicCellGridCell-*` (cells). These are separate from `CellGrid`'s `--ui5MiscUtilCellGrid-*` namespace.

#### Accent (container visual style)

The `accent` property switches the container between five visual styles, identical in semantics to `CellGrid` for visual consistency:

| Value     | Appearance                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| `"Grey"`  | Grey gradient with a subtle diagonal-weave texture. **Default.**              |
| `"Blue"`  | Blue gradient with a subtle diagonal-weave texture.                           |
| `"Red"`   | Red gradient with a subtle diagonal-weave texture.                            |
| `"White"` | Theme-responsive neutral surface (`var(--sapGroup_ContentBackground)`).       |
| `"None"`  | Truly invisible: no background, no border. Consumers add their own if needed. |

Same brand-coded vs. theme-responsive distinction as `CellGrid`: the three coloured variants are fixed industrial hues; `White` tracks the active UI5 theme.

Three customization paths:

1. **Pick a variant** via `accent="Grey" | "Blue" | "Red" | "White" | "None"` (default: `"Grey"`).
2. **Override the variant defaults** via the `--ui5MiscUtilBasicCellGrid-background` and `--ui5MiscUtilBasicCellGrid-borderColor` CSS custom properties. These always win over any built-in variant.
3. **Full custom skin**: set `accent="None"` and write CSS targeting `.ui5MiscUtilBasicCellGrid__shell`, where border, background, padding, and border-radius live.

#### Corner shape

The `cornerShape` property controls the border-radius of the BasicCellGrid shell
and all of its cells.

| Value       | Default | Description                                                       |
| ----------- | ------- | ----------------------------------------------------------------- |
| `"Rounded"` | yes     | Uses `var(--sapElement_BorderCornerRadius)`. Tracks active theme. |
| `"Sharp"`   | no      | Forces zero border-radius on the shell and every cell.            |

See [Shared types: CornerShape](#cornershape) for the full enum reference and
XML usage forms.

#### Theming overrides

The shell and cells use SAP theme tokens by default and expose CSS custom
properties for spacing and radius adjustments. Declare overrides via
`manifest.json > sap.ui5.resources.css` as described in the
[CellGrid theming overrides](#theming-overrides) section; the injection
contract is identical.

| Custom property                                        | Default                                                                                   |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `--ui5MiscUtilBasicCellGrid-background`                | Variant-dependent (see Accent above)                                                      |
| `--ui5MiscUtilBasicCellGrid-borderColor`               | Variant-dependent (see Accent above)                                                      |
| `--ui5MiscUtilBasicCellGrid-borderWidth`               | `2px`                                                                                     |
| `--ui5MiscUtilBasicCellGrid-borderRadius`              | `var(--sapElement_BorderCornerRadius)`                                                    |
| `--ui5MiscUtilBasicCellGrid-padding`                   | `0.25rem`                                                                                 |
| `--ui5MiscUtilBasicCellGrid-width`                     | `auto` (or `fit-content` for fixed tracks)                                                |
| `--ui5MiscUtilBasicCellGrid-height`                    | `auto` (or `fit-content` for fixed tracks)                                                |
| `--ui5MiscUtilBasicCellGrid-headerAlign`               | `start` (flow-relative)                                                                   |
| `--ui5MiscUtilBasicCellGrid-headerGap`                 | `0.5rem` (between header and shell)                                                       |
| `--ui5MiscUtilBasicCellGrid-headerPadding`             | `0` (inside the header block)                                                             |
| `--ui5MiscUtilBasicCellGrid-titleFontSize`             | `var(--sapFontHeader6Size)`                                                               |
| `--ui5MiscUtilBasicCellGrid-subtitleFontSize`          | `var(--sapFontSmallSize)`                                                                 |
| `--ui5MiscUtilBasicCellGridCell-borderRadius`          | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)` |
| `--ui5MiscUtilBasicCellGridCell-padding`               | `0.5rem`                                                                                  |
| `--ui5MiscUtilBasicCellGridCell-focusOutline`          | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`  |
| `--ui5MiscUtilBasicCellGridCell-restingShadow`         | Always-on two-layer `color-mix` drop-shadow stack (see source)                            |
| `--ui5MiscUtilBasicCellGridCell-hoverShadow`           | Two-layer `color-mix` drop-shadow stack on hover (see source)                             |
| `--ui5MiscUtilBasicCellGridCell-immovableOpacity`      | `0.7` (`1` under forced colors)                                                           |
| `--ui5MiscUtilBasicCellGridCell-immovableCursor`       | `default`                                                                                 |
| `--ui5MiscUtilBasicCellGridCell-immovableMarker`       | `"e153"` (SAP-icons lock); `none` hides it                                                |
| `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker` | `"e0a0"` (SAP-icons pin); `none` hides it                                                 |

Set `--ui5MiscUtilBasicCellGridCell-focusOutline` to `none` from consumer CSS to disable the focus indicator. Mute the cell drop-shadow by setting **both** `-restingShadow` and `-hoverShadow` to `none` (the resting and hover rules each define `box-shadow` outright, so muting only one of the two leaves an asymmetric "shadow appears or disappears on hover" artifact). Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [demo-app README § Recipe: mute focus and hover](../demo-app/README.md#recipe-mute-focus-and-hover).

#### Usage example

```xml
<mvc:View
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:basiccellgrid="ui5.misc.util.gridvis.basiccellgrid">

  <basiccellgrid:BasicCellGrid
    columns="4" rows="3"
    cellHeight="5rem" gap="0.25rem"
    dragDropEnabled="true"
    dropSwapEnabled="true"
    press=".onCellPress"
    drop=".onCellDrop"
    items="{/items}">
    <basiccellgrid:BasicCellGridItem
      key="{key}"
      column="{column}" row="{row}"
      columnSpan="{columnSpan}" rowSpan="{rowSpan}"
      title="{title}" subtitle="{subtitle}"
      state="{state}" />
  </basiccellgrid:BasicCellGrid>

</mvc:View>
```

#### Binding against OData V4 (EWM)

`BasicCellGrid` binds against the same `OP_HANDLINGUNIT_0001`-shaped V4 service as `CellGrid` (see [§ CellGrid / Binding against OData V4 (EWM)](#binding-against-odata-v4-ewm)). The mapping carries over with two deltas:

- `BasicCellGridItem` has no `rotation` property; rotation fields are not bound.
- `BasicCellGrid` auto-commits position changes on drop while `dragDropAutoUpdate` is `true` (the default), and TwoWay bindings on `column` / `row` propagate that write. Set it to `false`, or gate via `dropRequested` `preventDefault`, for server-confirmed flows.

### gridvis/compartmentgrid

> API reference below. For consumer recipes (four-corner fragment layout with `FlexBox justifyContent="SpaceBetween" + height="100%" + renderType="Bare"`, `header` aggregation override, toggle-off selection feedback, responsive-sizing gotcha with `.sapMFlexItem`) see [demo-app README § gridvis/compartmentgrid](../demo-app/README.md#gridviscompartmentgrid).

`CompartmentGrid` visualizes a handling unit as a divided grid of compartments, each compartment representing a sub-HU. The control renders the top-level HU identity in a native header, places compartments by their logical position (`logPos`), and tracks a single selected compartment with two-way binding support. For sibling-control comparison, see [the gridvis control chooser](#gridvis-chooser).

In warehouse terms it models a tote, divided bin or put-wall cubby; see [Vocabulary](#vocabulary).

> For item-level arrangement with drag-and-drop, see [`gridvis/cellgrid`](#gridviscellgrid) or [`gridvis/basiccellgrid`](#gridvisbasiccellgrid). For backend-emitted grid shapes with gap redistribution, see [`gridvis/dynamicgrid`](#gridvisdynamicgrid).

#### When to use it

- **Pick-to-tote and put-to-tote.** The picker sees the tote, its compartments, the material occupying each compartment, and a highlight on the current pick or put target driven by an EWM pick signal.
- **Supervisor dashboards.** Static occupancy overviews for compartmentalized containers (dividers, tote trays) showing fill state across multiple HUs at a glance.
- **Packing screens.** Consolidation flows where picked items are placed into shipping containers and each compartment tracks a quantity or material.

Use `CellGrid` or `BasicCellGrid` instead when items are individually addressable and the user rearranges them via drag-and-drop. Use `DynamicGrid` when the backend emits the full grid shape and redistribution on absent cells is needed.

<a id="compartmentgrid-domain-context"></a>

#### Domain context

A **handling unit** (HU) is a logical container for goods that can nest: a pallet HU contains carton HUs, which contain item HUs. Each HU carries an identifier (`huident`) and a physical type (`hutyp`). A **tote** is a compartmentalized HU, often a plastic bin with plastic dividers. Common configurations are 1, 2, 3, or 4 compartments; larger subdivisions are valid when the physical bin supports them.

**Logical position** (`LogPos` in SAP EWM) is a 2-digit coordinate identifying where a sub-HU sits inside its parent HU. The tens digit is the row and the ones digit is the column, both in the range 1 to 9. For example, `LogPos = 23` means row 2, column 3. `CompartmentGrid` accepts `logPos` per compartment and derives the grid position from it.

**Warehouse flows.** Picking reads from storage to consolidate outbound orders. Putaway places received HUs into storage. Packing consolidates picked items into shipping containers. All three can involve divided totes. The control is flow-agnostic; consumers model the operational state via `state` on each compartment and `selectedKey` on the tote.

**EWM term to property mapping:**

| EWM term                            | Control property                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `Huident` (top HU)                  | Typically bound to `title` on `CompartmentGrid` (e.g. `title="{hu>/Huident}"`)                        |
| `Huident` (sub-HU)                  | `key` on `CompartmentGridItem`                                                                        |
| `LogPos`                            | `logPos` on `CompartmentGridItem`                                                                     |
| `HUTYP`                             | Consumer-resolved into `columns`, `rows`, and per-compartment `columnSpan` / `rowSpan` before binding |
| `Matnr`                             | Typically bound to `title` or inside custom `content`                                                 |
| `Batch`                             | Typically bound to `subtitle` or inside custom `content`                                              |
| `SLED` (Shelf Life Expiration Date) | Inside custom `content` aggregation                                                                   |

#### Data flow

The library accepts resolved layout inputs. The `hutyp` to layout resolution happens on the consumer side. Three representative binding shapes:

**Shape 1: raw OData response, resolution in an XML formatter**

```xml
<compartmentgrid:CompartmentGrid
    title="{hu>/Huident}"
    columns="{path: 'hu>/Hutyp', formatter: '.hutypToColumns'}"
    rows="{path: 'hu>/Hutyp', formatter: '.hutypToRows'}"
    items="{hu>/ToHandlingUnitItem/results}">
  <compartmentgrid:CompartmentGridItem
      key="{hu>Huident}"
      logPos="{hu>LogPos}"
      columnSpan="{path: 'hu>', formatter: '.spanCol'}"
      rowSpan="{path: 'hu>', formatter: '.spanRow'}"
      title="{hu>Matnr}"
      subtitle="{hu>Batch}" />
</compartmentgrid:CompartmentGrid>
```

Viable when the backend only sends `Hutyp` and `LogPos`. Consumer owns the `hutyp` to layout mapping.

**Shape 2: pre-resolved layout from a BFF or controller preprocessor**

```xml
<compartmentgrid:CompartmentGrid
    title="{compartmentgrid>/huident}"
    columns="{compartmentgrid>/columns}"
    rows="{compartmentgrid>/rows}"
    items="{compartmentgrid>/items}">
  <compartmentgrid:CompartmentGridItem
      key="{compartmentgrid>huident}"
      logPos="{compartmentgrid>logPos}"
      columnSpan="{compartmentgrid>columnSpan}"
      rowSpan="{compartmentgrid>rowSpan}"
      title="{compartmentgrid>matnr}"
      subtitle="{compartmentgrid>batch}" />
</compartmentgrid:CompartmentGrid>
```

Every property binds directly. This is the shape the demo app exercises.

**Shape 3: custom compartment content via fragment**

```xml
<compartmentgrid:CompartmentGrid title="{compartmentgrid>/huident}" columns="{compartmentgrid>/columns}" rows="{compartmentgrid>/rows}"
           items="{compartmentgrid>/items}">
  <compartmentgrid:CompartmentGridItem key="{compartmentgrid>huident}" logPos="{compartmentgrid>logPos}"
                    columnSpan="{compartmentgrid>columnSpan}" rowSpan="{compartmentgrid>rowSpan}">
    <core:Fragment fragmentName="my.app.fragment.CompartmentGridItemMaterialContent" type="XML" />
  </compartmentgrid:CompartmentGridItem>
</compartmentgrid:CompartmentGrid>
```

The fragment owns the EWM-flavoured rendering (matnr, batch, SLED, stock quantity). Consumers copy the fragment and style it to match their application's typography.

#### Quick-start

Minimal 2x2 tote with 4 compartments, bound to a plain JSON model:

```xml
<mvc:View
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:compartmentgrid="ui5.misc.util.gridvis.compartmentgrid">

  <compartmentgrid:CompartmentGrid
    title="{compartmentgrid>/huident}"
    columns="2" rows="2"
    startCorner="TopLeft"
    selectedKey="{compartmentgrid>/selectedKey}"
    itemPress=".onItemPress"
    items="{compartmentgrid>/items}">
    <compartmentgrid:CompartmentGridItem
      key="{compartmentgrid>key}"
      logPos="{compartmentgrid>logPos}"
      title="{compartmentgrid>title}"
      subtitle="{compartmentgrid>subtitle}"
      state="{compartmentgrid>state}" />
  </compartmentgrid:CompartmentGrid>

</mvc:View>
```

Matching JSON model in the controller:

```ts
this.setModel(
	new JSONModel({
		huident: "TT-0042",
		selectedKey: "",
		items: [
			{ key: "S11", logPos: 11, title: "MAT-001", subtitle: "Batch A", state: "success" },
			{ key: "S12", logPos: 12, title: "MAT-002", subtitle: "Batch B", state: "" },
			{ key: "S21", logPos: 21, title: "MAT-003", subtitle: "Batch C", state: "warning" },
			{ key: "S22", logPos: 22, title: "", subtitle: "", state: "" },
		],
	}),
	"compartmentgrid",
);
```

#### Header customization

The CompartmentGrid header has three customization layers:

1. **String properties (default).** Set `title` (typically bound to the HU identifier) to get a rendered header with the default layout. `subtitle` adds a second line below. The renderer emits a `__header` div with a `__title` span and, when set, a `__subtitle` span. An empty `title` suppresses the header element entirely.

2. **`headerTextAlign` property (alignment-only tweak).** When the property-based path is active, set `headerTextAlign` (a `sap.ui.core.TextAlign` value: `"Begin"`, `"Center"`, `"End"`, `"Left"`, `"Right"`, `"Initial"`) to control the text alignment. The value is applied inline as a `--ui5MiscUtilCompartmentGrid-headerAlign` CSS custom property. The default is `"Begin"` (RTL-safe start alignment). This property has no effect when the `header` aggregation is filled.

3. **`header` aggregation (full content override).** When one or more controls are added to the `header` aggregation, the renderer skips the property-based path entirely and renders those controls inside the `__header` div. Use this for richer header content: a status badge alongside the title, an icon, a custom layout, and so on. The consumer's controls manage their own alignment.

```xml
<compartmentgrid:CompartmentGrid title="HU-TOP-001" columns="2" rows="2" items="{compartmentgrid>/items}">
    <compartmentgrid:header>
        <Title text="HU-TOP-001" level="H4" />
        <ObjectStatus state="Success" text="Ready" />
    </compartmentgrid:header>
    <compartmentgrid:CompartmentGridItem key="{compartmentgrid>key}" logPos="{compartmentgrid>logPos}" title="{compartmentgrid>title}" />
</compartmentgrid:CompartmentGrid>
```

This three-layer pattern matches the precedent used by `CompartmentGridItem` (string `title`/`subtitle` + `content` aggregation override) and by `CellGrid` / `BasicCellGrid`.

#### Control API: `CompartmentGrid`

| Property          | Type                                                | Default     | Description                                                                                                                                                        |
| ----------------- | --------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `width`           | `sap.ui.core.CSSSize`                               | `""`        | Width of the outer wrapper. Any CSS size; empty means the container sizes to its flex context.                                                                     |
| `height`          | `sap.ui.core.CSSSize`                               | `""`        | Height of the outer wrapper. Any CSS size; empty means the container sizes to its flex context.                                                                    |
| `cornerShape`     | [`CornerShape`](#cornershape)                       | `"Rounded"` | Corner style. `Rounded` uses `var(--sapElement_BorderCornerRadius)`; `Sharp` zeros it. Compartment corners follow the shell.                                       |
| `columns`         | `int`                                               | `2`         | Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning.                                                                                 |
| `headerTextAlign` | `sap.ui.core.TextAlign`                             | `"Begin"`   | Alignment of the header text (property-based path only). Has no effect when `header` aggregation is filled.                                                        |
| `rows`            | `int`                                               | `2`         | Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning.                                                                                    |
| `selectedKey`     | `string`                                            | `""`        | Key of the currently selected compartment. Two-way bindable.                                                                                                       |
| `startCorner`     | `ui5.misc.util.gridvis.compartmentgrid.StartCorner` | `"TopLeft"` | Which visual corner of the rendered grid maps to LogPos 11.                                                                                                        |
| `subtitle`        | `string`                                            | `""`        | Optional secondary label rendered below the title.                                                                                                                 |
| `title`           | `string`                                            | `""`        | Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios. Empty value suppresses the header element entirely. |

| Aggregation | Cardinality | Type                                                                                                     |
| ----------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| `header`    | `0..n`      | `sap.ui.core.Control` - Custom header content. When non-empty, overrides the property-based header path. |
| `items`     | `0..n`      | `ui5.misc.util.gridvis.compartmentgrid.CompartmentGridItem` (default aggregation)                        |

| Association      | Type                             | Description                 |
| ---------------- | -------------------------------- | --------------------------- |
| `ariaLabelledBy` | `sap.ui.core.Control` (multiple) | ARIA labelling passthrough. |

| Event       | Cancelable | Payload                                                  | Fires when                                                   |
| ----------- | ---------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| `itemPress` | yes        | `item`, `key`, `previousSelectedKey`, `selectionChanged` | Click, tap, Enter, or Space on a focusable compartment cell. |

#### Item API: `CompartmentGridItem`

| Property     | Type     | Default | Description                                                                                                 |
| ------------ | -------- | ------- | ----------------------------------------------------------------------------------------------------------- |
| `key`        | `string` | `""`    | Unique identifier, typically the sub-HU's `huident`.                                                        |
| `logPos`     | `int`    | `0`     | Two-digit decimal in the range 11..99: tens digit is the row, ones digit is the column.                     |
| `columnSpan` | `int`    | `1`     | Number of columns the compartment covers.                                                                   |
| `rowSpan`    | `int`    | `1`     | Number of rows the compartment covers.                                                                      |
| `title`      | `string` | `""`    | Optional display title, rendered inside the compartment when `content` is empty.                            |
| `subtitle`   | `string` | `""`    | Optional display subtitle, rendered below the title when `content` is empty.                                |
| `state`      | `string` | `""`    | CSS class suffix for compartment-level visual state. See [State styling contract](#state-styling-contract). |

| Aggregation | Cardinality | Type                  | Description                                                                                           |
| ----------- | ----------- | --------------------- | ----------------------------------------------------------------------------------------------------- |
| `content`   | `0..n`      | `sap.ui.core.Control` | Custom per-compartment content. When non-empty, the renderer skips the default title/subtitle output. |

#### Enum: `StartCorner`

Fully qualified name: `ui5.misc.util.gridvis.compartmentgrid.StartCorner`.

| Value           | Meaning                                                                         |
| --------------- | ------------------------------------------------------------------------------- |
| `"TopLeft"`     | LogPos 11 (row 1, col 1) is placed at the top-left corner of the grid. Default. |
| `"TopRight"`    | LogPos 11 is placed at the top-right corner; columns are mirrored horizontally. |
| `"BottomLeft"`  | LogPos 11 is placed at the bottom-left corner; rows are mirrored vertically.    |
| `"BottomRight"` | LogPos 11 is placed at the bottom-right corner; both axes are mirrored.         |

`startCorner` controls only the visual ordering of compartments in the rendered grid. Logical `(row, col)` coordinates decoded from `logPos` stay stable regardless of which corner is active; only the CSS `grid-column` / `grid-row` placement values are remapped. This means bindings and event payloads always operate in logical space.

#### Selection and events

`selectedKey` is the single source of truth for the selection state.

- Two-way bindable. Setting it programmatically (for example when EWM publishes a pick-target HU identifier) updates the matching compartment in place (suppressing rerendering) with the `ui5MiscUtilCompartmentGridItem--selected` class and `aria-current="true"`.
- Clicking, tapping, or activating a compartment via keyboard fires `itemPress` with payload `{ item: CompartmentGridItem, key: string, previousSelectedKey: string, selectionChanged: boolean }`.
- The default action of `itemPress` assigns the pressed compartment's `key` to `selectedKey`. Consumers can call `event.preventDefault()` inside the handler to veto the assignment, which keeps `selectedKey` at its previous value.
- Pressing the already-selected compartment toggles the selection off: `selectedKey` returns to the empty string. The event fires with `selectionChanged: true` and `key === previousSelectedKey`; the cleared state is what `selectedKey` holds after the default action runs.
- Setting `selectedKey` to a value that no current compartment matches is silent: the stored value is kept and no compartment receives the selected class or `aria-current`. This supports late-binding scenarios where the target key is known before the compartment data arrives.
- Empty placeholder cells are not focusable and do not fire `itemPress`.

#### Keyboard and ARIA

Key behaviour:

| Key           | Action                                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------- |
| Tab           | Enters focus onto the first compartment in visual reading order.                                           |
| ArrowRight    | Moves focus to the spatially adjacent compartment to the right.                                            |
| ArrowLeft     | Moves focus to the spatially adjacent compartment to the left.                                             |
| ArrowDown     | Moves focus to the spatially adjacent compartment below.                                                   |
| ArrowUp       | Moves focus to the spatially adjacent compartment above.                                                   |
| Home          | Moves focus to the first compartment in visual reading order.                                              |
| End           | Moves focus to the last compartment in visual reading order.                                               |
| Enter / Space | Activates the focused compartment: fires `itemPress` and, if not default-prevented, updates `selectedKey`. |

Arrow navigation is span-aware: from a spanning compartment, ArrowRight targets the compartment whose leftmost visual column exceeds the current compartment's rightmost visual column and whose row range overlaps. When no neighbour exists in a direction, focus does not move.

ARIA roles:

| Element           | Role       | Attributes                                                                                                                                                                                                                                               |
| ----------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Outer wrapper     | none       | Pure layout box for header + shell. No role, no ARIA attributes.                                                                                                                                                                                         |
| Shell             | `region`   | Only when a label source is present (internal header via `title` or the `header` aggregation, the `ariaLabelledBy` association, or a referencing `<Label labelFor>`). `aria-labelledby` points at the internal header id and appends external label ids. |
| Grid container    | `list`     | Matches the `sap.f.GridContainer` precedent; the APG grid pattern does not model spanning compartments in a free-form CSS Grid layout.                                                                                                                   |
| Compartment cell  | `listitem` | `aria-posinset` and `aria-setsize`; `aria-current="true"` on the currently selected compartment.                                                                                                                                                         |
| Empty placeholder | none       | `aria-hidden="true"`; skipped by screen readers and not counted toward `posinset` / `setsize`.                                                                                                                                                           |

Aggregation-content contract for the `header` slot: at least one child must contribute to the accessible name (visible text, `tooltip`, `alt`) so the region's `aria-labelledby` resolves to a non-empty string. A header filled with decorative-only icons produces an unnamed region landmark, which screen readers typically drop from the landmarks list.

Screen-reader announcement of `state`: the compartment's state string is emitted as a visually-hidden span appended to the cell body (`.ui5MiscUtilCompartmentGridItem__a11yText`). This works because screen readers read `listitem` content; `aria-label` on `listitem` is not reliably announced across NVDA / JAWS.

Implementation note: `CompartmentGrid` owns its roving tabindex, as every gridvis control does: exactly one item carries `tabindex="0"` (the last focused one, else the first), the stop follows focus, the root carries `tabindex="-1"`, and `focus()` lands on the stop. Arrow-key, Home, End, Enter, and Space handlers are implemented directly on the control, consistent with `CellGrid` and `BasicCellGrid`.

<a id="compartmentgrid-state-styling"></a>

#### State styling

`CompartmentGridItem.state` writes `ui5MiscUtilCompartmentGridItem--{state}` on the compartment cell. Defaults ship for the four lowercase ValueState names; any other string is consumer-defined and requires consumer CSS. See the [State styling contract](#state-styling-contract) for the full contract, override recipe, and the pre-1.127 fallback options.

#### Theming overrides

The shell and compartments use SAP theme tokens by default and expose CSS custom
properties so consumers can tune spacing or radius without overriding individual
rules. Declare overrides via `manifest.json > sap.ui5.resources.css` as
described in the [CellGrid theming overrides](#theming-overrides) section.

| Custom property                                     | Default                                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `--ui5MiscUtilCompartmentGrid-padding`              | `0.25rem`                                                                                 |
| `--ui5MiscUtilCompartmentGrid-borderWidth`          | `1px`                                                                                     |
| `--ui5MiscUtilCompartmentGrid-gap`                  | `0.5rem`                                                                                  |
| `--ui5MiscUtilCompartmentGrid-headerGap`            | `0.5rem`                                                                                  |
| `--ui5MiscUtilCompartmentGrid-headerPadding`        | `0`                                                                                       |
| `--ui5MiscUtilCompartmentGrid-headerAlign`          | `start` (RTL-safe; also accepts `center`, `end`, `left`, `right`)                         |
| `--ui5MiscUtilCompartmentGrid-borderRadius`         | `var(--sapElement_BorderCornerRadius)`                                                    |
| `--ui5MiscUtilCompartmentGrid-titleFontSize`        | `var(--sapFontHeader6Size)`                                                               |
| `--ui5MiscUtilCompartmentGrid-subtitleFontSize`     | `var(--sapFontSmallSize)`                                                                 |
| `--ui5MiscUtilCompartmentGridItem-padding`          | `0.25rem`                                                                                 |
| `--ui5MiscUtilCompartmentGridItem-borderRadius`     | Concentric inner radius: `max(0, shell borderRadius - shell borderWidth - shell padding)` |
| `--ui5MiscUtilCompartmentGridItem-minHeight`        | `3rem`                                                                                    |
| `--ui5MiscUtilCompartmentGridItem-titleFontSize`    | `var(--sapFontHeader6Size)`                                                               |
| `--ui5MiscUtilCompartmentGridItem-subtitleFontSize` | `var(--sapFontSmallSize)`                                                                 |
| `--ui5MiscUtilCompartmentGridItem-focusOutline`     | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)`  |

Names follow `--ui5MiscUtilCompartmentGrid-*` for shell-level rules and `--ui5MiscUtilCompartmentGridItem-*` for per-compartment rules. Set `--ui5MiscUtilCompartmentGridItem-focusOutline` to `none` from consumer CSS to disable the focus indicator; focus behavior is unchanged.

Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [demo-app README § Recipe: mute focus and hover](../demo-app/README.md#recipe-mute-focus-and-hover).

#### Binding against OData V4 (EWM)

`CompartmentGrid` maps to `OP_HANDLINGUNIT_0001` differently from the other gridvis controls: the container represents the top-level `HandlingUnit`, and each `CompartmentGridItem` represents one nested-HU row from `_HandlingUnitItem` (rows where `HandlingUnitTypeOfContent` is "2"). Material rows ("1") belong inside the nested HU's own representation and are not rendered as compartments.

`CompartmentGrid` is read-only. All bindings are one-way except `selectedKey`, which is two-way and tracks client-side selection state only; no OData write occurs on any user gesture.

| `CompartmentGrid` / `CompartmentGridItem` property | EWM source                                                                                                                                   |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `CompartmentGrid.title`                            | `HandlingUnit/HandlingUnitExternalID` (top-level HU identifier).                                                                             |
| `CompartmentGrid.columns`, `CompartmentGrid.rows`  | Resolved from `HandlingUnit/PackagingMaterialType` (consumer-side). `OP_HANDLINGUNIT_0001` exposes the type, not explicit row/column counts. |
| `CompartmentGrid.selectedKey`                      | Client-side state (e.g. a `JSONModel` field). Not derived from any EWM field.                                                                |
| `CompartmentGridItem.key`                          | `HandlingUnitItem/HandlingUnitNestedExternalID`. Matches `CompartmentGrid.selectedKey` for selection tracking.                               |
| `CompartmentGridItem.logPos`                       | Consumer-resolved 2-digit position (tens=row, ones=column). Not in `OP_HANDLINGUNIT_0001`; supply via CDS extension or BFF.                  |
| `CompartmentGridItem.columnSpan`, `rowSpan`        | Consumer-resolved from packaging type or a synthetic span field. Same caveat as `logPos`.                                                    |
| `CompartmentGridItem.title`                        | `HandlingUnitItem/HandlingUnitNestedExternalID` or a description fetched via `_NestedHandlingUnit`.                                          |
| `CompartmentGridItem.subtitle`                     | `_NestedHandlingUnit/GrossWeight` + `WeightUnit` via formatter.                                                                              |
| `CompartmentGridItem.state`                        | Same lock-flag priority as `CellGridItem.state` (see § CellGrid / Binding against OData V4).                                                 |

### gridvis/dynamicgrid

> API reference below. For consumer recipes (minimal JSONModel binding, merge / unmerge through anchor items, custom CSS for domain states, `setProperty` vs. `setData` merge for topology changes) see [demo-app README § gridvis/dynamicgrid](../demo-app/README.md#gridvisdynamicgrid).

Row/column-positioned grid of cells with adaptive space redistribution when cells are absent. Unlike CSS Grid, which sizes tracks globally for all rows and all columns at once, `DynamicGrid` redistributes vertical track space per-column and horizontal track space per-row. A missing cell in one column grows the remaining cells of that column only, leaving neighbouring columns unchanged. Each item carries `fillDirection` (`None` / `Row` / `Column`) and `fillScope` (`All` / `Neighbors`) hints that act as barriers and scoping rules for the redistribution passes.

> For containers with inherent subdivision (totes, dividers), see [`gridvis/compartmentgrid`](#gridviscompartmentgrid).

#### When to use it

Physical-layout scenarios where the grid shape is backend-derived and each slot carries structured identifiers:

- Warehouse handling unit bins, cold-storage compartments, shelving lanes.
- Server rack unit layouts, patch panels.
- Parking bay maps, seating plans.
- Lab sample trays, archive drawer grids.

The pattern is: the backend emits the grid shape (`maxCols`, `maxRows`, a list of items with grid coordinates, spans, and presence flags) alongside per-slot payload data. A single `DynamicGrid` renders any shape without per-scenario control subclassing.

#### Data flow

The structured identifiers on each slot (`gridX`, `gridY`, `spanX`, `spanY`, `present`) are the source of truth, not the rendered DOM position. Backends that own the layout topology emit it verbatim, and consumers bind the `items` aggregation to a `JSONModel`. Cell redistribution is computed in-memory by the engine before rendering; the DOM never drives layout.

#### Quick-start

```xml
<mvc:View
  xmlns="sap.m"
  xmlns:mvc="sap.ui.core.mvc"
  xmlns:gridvis="ui5.misc.util.gridvis.dynamicgrid">
  <gridvis:DynamicGrid
    maxCols="3" maxRows="2"
    itemPress=".onItemPress"
    items="{/items}">
    <gridvis:DynamicGridItem
      gridX="{gridX}" gridY="{gridY}"
      spanX="{spanX}" spanY="{spanY}"
      present="{present}"
      title="{title}" subtitle="{subtitle}"
      state="{state}" />
  </gridvis:DynamicGrid>
</mvc:View>
```

#### Control API: `DynamicGrid`

| Property           | Type                  | Default  | Description                                                                                                                    |
| ------------------ | --------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `maxCols`          | `int`                 | `5`      | Maximum number of columns in the grid coordinate space.                                                                        |
| `maxRows`          | `int`                 | `5`      | Maximum number of rows in the grid coordinate space.                                                                           |
| `gap`              | `int`                 | `3`      | Gap between cells in pixels (baked into per-cell `calc()` insets by the renderer).                                             |
| `width`            | `sap.ui.core.CSSSize` | `"100%"` | Overall control width.                                                                                                         |
| `height`           | `sap.ui.core.CSSSize` | `"100%"` | Overall control height.                                                                                                        |
| `showPlaceholders` | `boolean`             | `true`   | Render interactive placeholders for positions no present item's laid-out rect covers. Positions a neighbour absorbed get none. |
| `placeholderClass` | `string`              | `""`     | Additional CSS class appended to each placeholder.                                                                             |

| Event              | Parameters                       | Fires when                                                                                                                                                                                                                                                                                                           |
| ------------------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `itemPress`        | `item`, `browserEvent`           | A `DynamicGridItem` cell is activated by a tap (also on non-focusable content such as label spans or `sap.m.Text`) or by Enter / Space, with or without Shift, Ctrl or Alt (read the modifier from `browserEvent`). Taps and keys inside nested focusable content (inputs, buttons, links) are left to that content. |
| `placeholderPress` | `gridX`, `gridY`, `browserEvent` | A placeholder cell is activated via click or keyboard.                                                                                                                                                                                                                                                               |

| Aggregation | Cardinality | Type                                                |
| ----------- | ----------- | --------------------------------------------------- |
| `items`     | `0..n`      | `ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem` |

| Association      | Type                             | Description                                                                                                                                                                  |
| ---------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ariaLabelledBy` | `sap.ui.core.Control` (multiple) | Controls whose text is used as the accessible name for the grid root (emitted as `aria-labelledby`). The base hover-text surface comes from the standard `tooltip` property. |

#### Item API: `DynamicGridItem`

| Property        | Type                                              | Default | Description                                                                                                                                                                              |
| --------------- | ------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gridX`         | `int`                                             | `1`     | 1-based column origin of the cell.                                                                                                                                                       |
| `gridY`         | `int`                                             | `1`     | 1-based row origin of the cell.                                                                                                                                                          |
| `spanX`         | `int`                                             | `1`     | Column span.                                                                                                                                                                             |
| `spanY`         | `int`                                             | `1`     | Row span.                                                                                                                                                                                |
| `present`       | `boolean`                                         | `true`  | Whether the cell occupies its slot. When `false`, the item's space is redistributed according to `fillDirection` / `fillScope`.                                                          |
| `fillDirection` | `ui5.misc.util.gridvis.dynamicgrid.FillDirection` | `"Row"` | Redistribution hint: `"None"`, `"Row"`, `"Column"`.                                                                                                                                      |
| `fillScope`     | `ui5.misc.util.gridvis.dynamicgrid.FillScope`     | `"All"` | Redistribution scope: `"All"` or `"Neighbors"`. Row-wide: one `"Neighbors"` gap switches its whole row to neighbours distribution, unless a `spanY > 1` cell sits in or crosses the row. |
| `title`         | `string`                                          | `""`    | Primary label text.                                                                                                                                                                      |
| `subtitle`      | `string`                                          | `""`    | Secondary label text.                                                                                                                                                                    |
| `state`         | `string`                                          | `""`    | State class suffix (see [State styling contract](#state-styling-contract)).                                                                                                              |
| `customClass`   | `string`                                          | `""`    | Additional CSS class appended to the cell root.                                                                                                                                          |

| Aggregation | Cardinality | Type                                        |
| ----------- | ----------- | ------------------------------------------- |
| `content`   | `0..n`      | `sap.ui.core.Control` (default aggregation) |

Methods:

- `getKey()`: returns the `"{gridX}-{gridY}"` cell key.
- `static keyOfXY(x, y)`: returns the `"{x}-{y}"` cell key for raw coordinates (when no item is in hand).
- `toEngineItem()`: snapshot of the element as a plain `EngineItem` consumed by `GridEngine`.

#### Engine overview: Adaptive Track Redistribution (ATR)

`GridEngine` (`ui5/misc/util/gridvis/dynamicgrid/GridEngine`) is a pure, deterministic layout engine that runs in three phases before rendering, backed by a flat `Uint8Array` cell bitmask (`(row - 1) * maxCols + (col - 1)`) with zero dynamic-key object lookups:

```text
EngineItem[]
   │
   ▼  Phase 0: Validate & index
   │  • Reject invalid grid dims (> MAX_GRID_CELLS = 10,000, <= 0, non-integer)
   │  • Reject out-of-range / overlapping items; floor & clamp spans; allowlist fillDirection/fillScope
   ▼  Phase 1: Vertical column ATR (per column)
   │  • Split runs around "None"/"Row" barriers and rigid spanX > 1 anchors
   │  • Distribute height proportionally to spanY; write moved cells to customY
   ▼  Coverage Bridge
   │  • Mark tracks covered by customY; flag blocked column gaps unabsorbed
   ▼  Phase 2: Horizontal row ATR (per row)
   │  • Single pass gathers spacers, missing columns, and row-wide fillScope
   │  • Place naturally, Neighbors-spread (O(maxCols)), or All-spread around anchors/spacers
   │  • Sweep sorted intervals to flag uncovered row gaps unabsorbed
   ▼
EngineRect[]  (1:1 in input order; layout in [0, 100]% or null)
```

- **Phase 0: Validation & safety guards.** Grids with non-integer/non-positive dimensions or `maxCols * maxRows > MAX_GRID_CELLS` (`10_000`) bail safely with unplaced rects and a `Log.warning` to prevent unbounded memory allocation on untrusted inputs. Items whose `gridX` / `gridY` are not integers in `[1, maxCols]` / `[1, maxRows]` are rejected, as are present items overlapping an already-claimed cell and absent items overlapping a prior absent item. Fractional or overflowing spans are floored and clamped to the remaining tracks; unknown runtime `fillDirection` / `fillScope` values fall back to `"Row"` / `"All"` with a warning.
- **Phase 1: Vertical redistribution, per-column.** For each column, absent `"Column"` cells yield their row height to remaining single-column cells of the same column. `"None"` / `"Row"` gaps and rigid `spanX > 1` cells act as spacers that isolate vertical segments.
- **Phase 2: Horizontal redistribution, per-row.** For each row, absent `"Row"` cells yield their column width to remaining cells of the same row. `"None"` gaps, Phase-1-covered columns, unabsorbed column gaps, and `spanY > 1` anchors act as barriers. `fillScope` decides the reach: `"All"` redistributes proportionally across each barrier-bounded segment, `"Neighbors"` only to immediate left/right neighbours. The scope applies per row: one `"Neighbors"` gap switches every gap in its row to neighbours distribution unless a `spanY > 1` cell sits in or crosses the row.

See the module header of [`GridEngine.ts`](./src/gridvis/dynamicgrid/GridEngine.ts) for visual layout examples (A–H) and per-phase ASCII diagrams. These suites pin the engine's behaviour: the snapshot fixture at [`test/qunit/gridvis/dynamicgrid/fixtures/engine-snapshots.ts`](./test/qunit/gridvis/dynamicgrid/fixtures/engine-snapshots.ts) records expected layouts for representative inputs, [`GridEngine.behavior.qunit.ts`](./test/qunit/gridvis/dynamicgrid/GridEngine.behavior.qunit.ts) covers individual rules, [`GridEngine.validation.qunit.ts`](./test/qunit/gridvis/dynamicgrid/GridEngine.validation.qunit.ts) covers input guards and bounds, and [`GridEngine.fuzz.qunit.ts`](./test/qunit/gridvis/dynamicgrid/GridEngine.fuzz.qunit.ts) checks layout invariants on random grids.

#### Styling contract

`DynamicGridItem.state` writes `ui5MiscUtilDynamicGridCell--{state}` on the cell. Defaults ship for the four lowercase ValueState names; any other string is consumer-defined and requires consumer CSS. See the [State styling contract](#state-styling-contract) for the full contract and override recipe.

For an example of consumer-defined states (`occupied`, `empty`, `reserved`, `picked`, etc.), see [`packages/demo-app/webapp/css/gridvis-dynamicgrid-states.css`](../demo-app/webapp/css/gridvis-dynamicgrid-states.css).

#### CSS custom properties

Set any of these on the `DynamicGrid` root (or a parent) to theme the control without overriding individual selectors:

| Variable                                          | Default                                                                                  |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `--ui5MiscUtilDynamicGrid-focusOutline`           | `var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)` |
| `--ui5MiscUtilDynamicGridCell-background`         | `var(--sapTile_Background)`                                                              |
| `--ui5MiscUtilDynamicGridCell-color`              | `var(--sapTextColor)`                                                                    |
| `--ui5MiscUtilDynamicGridCell-borderColor`        | `var(--sapGroup_ContentBorderColor)`                                                     |
| `--ui5MiscUtilDynamicGridCell-borderRadius`       | `var(--sapElement_BorderCornerRadius)` (placeholders inherit)                            |
| `--ui5MiscUtilDynamicGridPlaceholder-background`  | hatched gradient (see source)                                                            |
| `--ui5MiscUtilDynamicGridPlaceholder-borderColor` | `var(--sapField_BorderColor)`                                                            |

`-focusOutline` is shared by `.ui5MiscUtilDynamicGridCell` and `.ui5MiscUtilDynamicGridPlaceholder`. Set it to `none` to disable the visual ring on both at once; focus behavior is unchanged. For per-rule overrides, write a more specific consumer selector. Inter-cell spacing comes from the control's `gap` property (no CSS variable; the renderer bakes `gap` into the per-cell `calc()` insets).

Library CSS loads first, so consumer overrides win on cascade order without `!important`. For the override recipe and a runnable demo, see [demo-app README § Recipe: mute focus and hover](../demo-app/README.md#recipe-mute-focus-and-hover).

#### Accessibility

- The root element carries `role="list"`; the `ariaLabelledBy` association is emitted as `aria-labelledby`, and the standard `tooltip` property emits the hover-text `title` attribute.
- Item cells and placeholders are `role="listitem"` with no positional ARIA attributes (`aria-colindex` etc.). Keyboard navigation reads positions from `data-grid-key` / `data-grid-placeholder-key` and `data-grid-span-x` / `data-grid-span-y`. Placeholders are labelled "Empty position, column {x}, row {y}".
- Placeholders are keyboard-reachable: the control's own arrow-key handlers traverse cells **and** placeholders spatially, and the control owns the roving tabindex (one `tabindex="0"` cell that follows focus).
- When `content` is empty, a cell's `aria-label` is composed from `title` + `subtitle` + `state`; consumers supplying custom content own its labelling. A non-empty `state` also renders as visually hidden text (`<itemId>-a11yState`), so custom-content cells still announce it.
- The focused cell's key is recorded on `focusin` (click, Tab, `focus()` or arrow keys), and `onAfterRendering` keeps that cell as the only `tabindex="0"` stop; the grid root is `tabindex="-1"` whenever cells exist. Focus itself is restored across re-rendering by UI5's `getFocusInfo` / `applyFocusInfo` hooks (placeholders via their `data-grid-placeholder-key`).

#### Future improvements

Not yet scheduled:

- Layout cache across content-only renders: diff the item topology and skip engine re-runs when only per-cell display fields changed.
- Extended Change Detection on the `items` aggregation: preserve cell DOM (and its internal state) across model updates that do not mutate topology.

#### Possible mapping if you wire your own V4 source

`DynamicGrid` is read-only at the control level: no drag, no resize, no write-back path. All `DynamicGridItem` properties bind one-way. The control is layout-only and storage-agnostic; the table below sketches one mapping (storage-bin scenarios, e.g. via `OP_WAREHOUSESTORAGEBIN_0001`) for orientation. Other shapes work equally well.

| `DynamicGridItem` property | Possible source                                                                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gridX`, `gridY`           | Bin coordinates. `OP_WAREHOUSESTORAGEBIN_0001` exposes `StorageBin` and the `StorageType`/`StorageSection` parents, but not direct row/column scalars; consumers parse the bin coordinate out of `StorageBin` (typical EWM convention) or supply via a CDS extension. |
| `spanX`, `spanY`           | Default `1`. Bins that occupy multiple physical compartments override; otherwise omit.                                                                                                                                                                                |
| `present`                  | Derived from bin existence, or `StorageBinIsBlocked` for the inverse. Absent bins yield space according to `fillDirection`.                                                                                                                                           |
| `title`                    | `StorageBin` (bin number) or any short scalar.                                                                                                                                                                                                                        |
| `subtitle`                 | `BinAccessType`, occupancy counts, or any short scalar via expression binding.                                                                                                                                                                                        |
| `state`                    | A consumer-defined string mapped to a CSS-class suffix (e.g. `StorageBinIsBlocked` resolved to one of the four ValueState lowercase names plus consumer states).                                                                                                      |

The demo-app does not ship a V4 storage-bin mockserver: V4 demo coverage at the gridvis-family level is provided by the `CellGrid` HU demo. `DynamicGrid`'s binding contract is one-way only, so a V4 demo would re-test shared UI5 binding plumbing.

### Shared types

The `gridvis/*` controls share these enum types.

<a id="cornershape"></a>

#### `CornerShape`

Fully qualified name: `ui5.misc.util.gridvis.CornerShape`.

Visual corner style applied to a control's outer shell and to each of its cells
or compartments.

| Value       | Meaning                                               |
| ----------- | ----------------------------------------------------- |
| `"Rounded"` | Default. Uses `var(--sapElement_BorderCornerRadius)`. |
| `"Sharp"`   | Zero border-radius on shell and cells/compartments.   |

Used by `CellGrid`, `BasicCellGrid`, and `CompartmentGrid` via the `cornerShape` property.

<a id="dropaction"></a>

#### `DropAction`

Fully qualified name: `ui5.misc.util.gridvis.DropAction`.

The outcome a drag gesture resolves to. Surfaced as the `action` parameter of
`dropRequested` and `drop` on `CellGrid` and `BasicCellGrid`; it is not a
property, so there is nothing to set from XML.

| Value       | Meaning                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| `"Move"`    | The target is free; the item is placed there.                                                                 |
| `"Swap"`    | The target is occupied and `dropSwapEnabled` is set; the items exchange positions.                            |
| `"Nest"`    | The item is dropped into a container item's inner grid. `CellGrid` only.                                      |
| `"Unnest"`  | The item is dropped back out of an inner grid into the root grid. `CellGrid` only.                            |
| `"Blocked"` | The target rejected the item: occupied without swapping, a non-displaceable occupant, or a `dropFilter` veto. |

`"Nest"` and `"Unnest"` cross coordinate frames and are only reachable on
`CellGrid` with container items (see
[Nesting (HU-in-HU)](#nesting-hu-in-hu)). `BasicCellGrid` resolves neither.

The drop indicator paints `"Move"` through its `--valid` CSS class, so the class
suffix and the value deliberately differ.

#### Using gridvis enums in XML views

A registered enum value can be set two ways from XML:

```xml
<!-- a) Literal string. UI5 maps it to the registered enum. -->
<compartmentgrid:CompartmentGrid cornerShape="Sharp" />

<!-- b) Library namespace (handy when the view already imports the lib). -->
<mvc:View core:require="{ lib: 'ui5/misc/util/library' }">
    <compartmentgrid:CompartmentGrid cornerShape="{:= lib.CornerShape.Sharp}" />
</mvc:View>
```

Form (a) is shortest. Form (b) reaches the registered enum object through the
library namespace. Do not `core:require` the per-enum module (e.g.
`ui5/misc/util/gridvis/CornerShape`): it is type-only and resolves to
`undefined` at runtime. The same pattern applies to all other registered
gridvis enums (`Accent`, `StartCorner`, etc.).

### Placement contract (CellGrid and BasicCellGrid)

Item positions in `CellGrid` and `BasicCellGrid` are set explicitly by the
consumer through `column`, `row`, `columnSpan`, and `rowSpan`. When two
items end up covering the same grid cells (for example because an initial
binding delivers overlapping positions, or a programmatic `setColumn`
creates overlap at runtime), the rendered result is a silent stack in
paint order. This matches CSS Grid itself and every major JavaScript
grid library surveyed (`react-grid-layout`, `gridstack.js`,
`vue-grid-layout`, `angular-gridster2`). Overlap is treated as valid
runtime state, not an error; no warning is emitted.

Consumer applications that want to enforce non-overlap can ask the
control before committing a change. Both controls expose:

```
checkPlacement(column, row, columnSpan, rowSpan, excludeId?) ->
  { fits: boolean; collidingItems: Item[] }
```

Call this during a user-driven resize or reposition flow to validate
before calling the setter. Pass the item's own id as `excludeId` so the
item does not appear to collide with itself.

Example: a resize handle that asks "can I grow this item by one column?"
before committing:

```typescript
const item = /* ... */;
const wanted = item.getColumnSpan() + 1;
const { fits, collidingItems } = cellgrid.checkPlacement(
    item.getColumn(),
    item.getRow(),
    wanted,
    item.getRowSpan(),
    item.getId(),
);
if (fits) {
    item.setColumnSpan(wanted);
} else {
    // Inform the user or call the backend to resolve the conflict
    showCannotGrowDialog(collidingItems);
}
```

#### Suggesting a nearby free cell: `findNearestFreePosition` (CellGrid only)

`CellGrid` additionally exposes a read-only helper that suggests the nearest
free grid cell for an item of a given span:

```
findNearestFreePosition(column, row, columnSpan, rowSpan, excludeId?) ->
  { column: number; row: number } | null
```

The search is anchored at `(column, row)` and expands outward to the
nearest free cell by Manhattan distance. Returns `null` when the grid has
no cell that fits the rectangle.

This is a suggestion, not a commit. `placementMode` does not apply to
setter-driven position changes: `setColumn` / `setRow` always store their
argument verbatim. Consumers that want "place-at-X-or-nearby" semantics
call this helper, inspect the result, and commit it themselves.

```typescript
const spot = cellgrid.findNearestFreePosition(
	5,
	4,
	item.getColumnSpan(),
	item.getRowSpan(),
	item.getId(),
);
if (spot) {
	item.setColumn(spot.column);
	item.setRow(spot.row);
}
```

#### The `movable` and `displaceable` properties

Drag-and-drop has two sides, and each item opts out of each side
separately. Both properties exist on `CellGridItem` and
`BasicCellGridItem`, default to `true`, are bindable, and are fully
reversible at runtime.

| Property       | Side | When `false`                                                                                                                                                                                                                                                                                                      |
| -------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `movable`      | Drag | The item cannot be picked up, neither by mouse nor by keyboard, and `dragStart` does not fire for it. Setting it on the source of an active keyboard drag cancels that drag; `dragEnd` fires during the next rendering cycle. (CellGrid) `R` still rotates it, but only in place: `NearestFit` does not shift it. |
| `displaceable` | Drop | Another item's drop can never move this one. It is not chosen as a swap target, and (CellGrid only) it is not pushed aside by a multi-item swap cascade or traded in a cross-frame exchange. A drop that would need to move it resolves to `"Blocked"`.                                                           |

The two are independent. An item with `movable="false"` can still be
swapped out of its cell by someone else's drop; an item with
`displaceable="false"` can still be picked up and moved by the user.
Set both to `false` to pin an item completely. Neither affects resize,
which `resizable` governs on its own, and neither affects `press`, which
still fires: these are drag-and-drop opt-outs, not "disabled".

Screen readers: an item with either flag off references a hidden hint through `aria-describedby`, "Locked, cannot be moved" and/or "Pinned, cannot be displaced" (message keys `CELLGRID_A11Y_IMMOVABLE`, `CELLGRID_A11Y_NONDISPLACEABLE`, `BASICCELLGRID_A11Y_IMMOVABLE`, `BASICCELLGRID_A11Y_NONDISPLACEABLE`). The visual markers stay decorative.

Both are positional. On a container they do not freeze membership: a
container with both set to `false` still admits `"Nest"` drops, and its
children can still be dragged out. See
[Nesting § Sealing a container](#nesting-hu-in-hu).

The rendered cell carries `--immovable` and `--nonDisplaceable` modifier
classes (`ui5MiscUtilCellGridCell--immovable`,
`ui5MiscUtilBasicCellGridCell--nonDisplaceable`, and so on). The library
ships default markers: a dimmed cell with a lock icon for `--immovable`, and
a pin icon for `--nonDisplaceable` (SAP-icons, mirrored in RTL, `CanvasText`
and a dashed border under forced colors). Tune them per cell grid with
`--ui5MiscUtilCellGridCell-immovableOpacity`, `-immovableCursor`,
`-immovableMarker` and `-nonDisplaceableMarker` (a content string, or `none` to
suppress); the BasicCellGrid twins use the `--ui5MiscUtilBasicCellGridCell-`
prefix. A custom state can refine them further, for example swapping the
lock for a no-entry glyph on a pinned placeholder.

For theme-aware styling, reference the `--sap*` CSS tokens (e.g.
`border-color: var(--sapCriticalBorderColor)`) to stay consistent with
the OpenUI5 design system.

Before [#106](https://github.com/wridgeu/ui5-lib-misc-util/issues/106)
both sides, plus resize, sat behind a single `locked` property.
`locked="true"` translates to `movable="false" displaceable="false"`, and
on `CellGridItem` also `resizable="false"`.

#### Restricting drops: `dropFilter` vs the pinned placeholder pattern

Two complementary mechanisms keep cells from accepting drops. They are
not mutually exclusive; pick the one whose semantics match the rule.

| Aspect                        | `dropFilter` (container property)                                                                                                                                                                                                 | Pinned placeholder item (composition pattern)                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| What it is                    | Predicate set on the CellGrid / BasicCellGrid via `setDropFilter`. Receives `(draggedItem, column, row, occupyingItems, displacedPlacements?)` and returns `false` to veto a drop target. `displacedPlacements` is CellGrid-only. | A regular `CellGridItem` / `BasicCellGridItem` placed at the restricted cell with `movable = false` and `displaceable = false`. |
| Cell appearance               | Empty. Only the red drop indicator signals the rule, and only while a drag is in progress.                                                                                                                                        | The placeholder is a visible item. Consumers theme it via a custom `state` (e.g. `"noDropZone"`) and CSS.                       |
| Works on occupied cells       | Yes. The cell stays hidden behind whatever item already lives there; the filter just blocks new drops.                                                                                                                            | No. The placeholder needs the cell free at construction time; otherwise it overlaps with the existing item.                     |
| Protects against displacement | The filter only checks targets, so a multi-item swap cascade can pass through the cell.                                                                                                                                           | Yes. A non-displaceable item is also exempt from cascade displacement (`CellGrid` only).                                        |
| Removable                     | Pass `null` to `setDropFilter`.                                                                                                                                                                                                   | Remove the item from the aggregation.                                                                                           |
| Best for                      | Position rules (e.g. "rows 5 and 6 are reserved batch slots"); keeping cells truly empty.                                                                                                                                         | Visible reserved zones, labelled placeholders, "out of service" cells the user should see and understand.                       |

Both can also be combined: set a `dropFilter` for the strict guarantee
and place pinned placeholders at the same coordinates for the visual
marker. The library's drag/drop pipeline calls the filter independently
of item presence, so the placeholder cannot accidentally become a
target.

The CellGrid and BasicCellGrid pages in the demo app expose a "No-drop"
selector with three modes (`Off`, `dropFilter (non-visual)`,
`Pinned placeholder (visual)`) so both approaches can be compared
side-by-side at cells `(3,3)` and `(4,3)`.

##### Recipe: draggable but not displaceable

**"Users can pick this item up, but it must never be displaced by someone
else's swap"** is `displaceable="false"` on its own:

```xml
<cellgrid:CellGridItem key="{key}" column="{column}" row="{row}" displaceable="{= !${pinned} }" />
```

A drop onto the item then resolves to `"Blocked"` and paints the
indicator accordingly during the drag, while the item itself stays
draggable. When the rule depends on more than the occupant (who is
dragging, or where to), keep the item displaceable and veto in
`dropFilter` or `dropRequested` instead, both of which receive
`occupyingItems`.

### State styling contract

Each `gridvis` control writes its `state` property onto the DOM as a CSS class suffix. The library ships default styling only for the four lowercase ValueState names (`"error"`, `"warning"`, `"success"`, `"information"`); pass the lowercase form to hit the built-in defaults. Any other string is a consumer-defined state with no library CSS; the control emits the class on the cell, consumer CSS provides the rule.

Reserved suffixes (modifiers the library emits itself; do not use as `state`): `CompartmentGridItem`: `selected`, `empty`, `sharp`. `CellGridItem`: `sharp`, `container`, `immovable`, `nonDisplaceable`, `keyboardDragging`, `resizeAxisX`, `resizeAxisY`. `BasicCellGridItem`: `sharp`, `immovable`, `nonDisplaceable`, `keyboardDragging`.

| Control / item                            | Property | Class suffix                              | Built-in default styling                                        |
| ----------------------------------------- | -------- | ----------------------------------------- | --------------------------------------------------------------- |
| `CellGrid` / `CellGridItem`               | `state`  | `ui5MiscUtilCellGridCell--{state}`        | Border + background per ValueState (see table below).           |
| `BasicCellGrid` / `BasicCellGridItem`     | `state`  | `ui5MiscUtilBasicCellGridCell--{state}`   | Border + background per ValueState (same tokens as `CellGrid`). |
| `DynamicGrid` / `DynamicGridItem`         | `state`  | `ui5MiscUtilDynamicGridCell--{state}`     | Border + background per ValueState (same tokens).               |
| `CompartmentGrid` / `CompartmentGridItem` | `state`  | `ui5MiscUtilCompartmentGridItem--{state}` | Border + background per ValueState (same tokens).               |

The four ValueState defaults reference SAP theme CSS custom properties:

| Value           | Default styling                            |
| --------------- | ------------------------------------------ |
| `"success"`     | Green border + `--sapSuccessBackground`    |
| `"error"`       | Red border + `--sapErrorBackground`        |
| `"warning"`     | Amber border + `--sapWarningBackground`    |
| `"information"` | Blue border + `--sapInformationBackground` |
| `""` (default)  | Base styling only; no modifier class.      |

**SAP theme CSS variables are the runtime contract.** From OpenUI5 1.127 onward, the SAP themes declare these custom properties natively on `:root`, so the defaults render without any bootstrap configuration. The library ships its theme CSS for the Horizon family only (`sap_horizon`, `sap_horizon_dark`, `sap_horizon_hcb`, `sap_horizon_hcw`); under Quartz (`sap_fiori_3*`) the `gridvis` controls render unstyled.

**Consumer-defined states.** Any non-default string produces a class but no library rule. Provide CSS in `manifest.json > sap.ui5.resources.css`; UI5 injects manifest stylesheets after the library's own CSS, so a plain-class consumer rule wins by source order without `!important`:

```css
/* webapp/css/app.css: custom domain states */
.ui5MiscUtilCellGridCell--occupied {
	border-color: var(--sapInformationBorderColor);
	background: var(--sapInformationBackground);
}
.ui5MiscUtilCompartmentGridItem--picked {
	border-color: var(--sapErrorBorderColor);
	background: var(--sapErrorBackground);
}
```

The same recipe overrides a library default: declare a rule for `ui5MiscUtilCellGridCell--warning` (or any of the four) and the library default is replaced.

### Data validation policy

The `gridvis` controls accept inputs that can violate their own structural rules: spans that overflow the grid, `logPos` outside the 11..99 envelope, compartments that overlap, items beyond `maxCols` / `maxRows`. The library degrades these rather than raising. The signal is a runtime warning under the namespaced logger; no event, no aggregated callback, no `dropRequested`-style cancel hook fires for validation drift.

Sites that surface drift through `Log.warning`:

| Control                                       | Component logger                                        | Trigger                                                                                                                                                                                           | Degradation                                                                                                                                |
| --------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `CellGrid`                                    | `ui5.misc.util.gridvis.cellgrid.CellGrid`               | Item span overflow, or an item anchor (`column` / `row`) past the explicit tracks of its frame, at render time.                                                                                   | Anchor clamped to the last track and span clamped to the largest fitting size; item data preserved.                                        |
| `BasicCellGrid`                               | `ui5.misc.util.gridvis.basiccellgrid.BasicCellGrid`     | Item span overflow, or an item anchor (`column` / `row`) past the explicit tracks, at render time.                                                                                                | Anchor clamped to the last track and span clamped to the largest fitting size; item data preserved.                                        |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.gridvis.compartmentgrid.CompartmentGrid` | Item `logPos` outside 11..99 or with column 0 (multiples of 10).                                                                                                                                  | Compartment dropped from rendering.                                                                                                        |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.gridvis.compartmentgrid.CompartmentGrid` | Item `logPos` resolves to a row/column past `columns` / `rows`.                                                                                                                                   | Compartment dropped from rendering.                                                                                                        |
| `CompartmentGrid` (`CompartmentGridRenderer`) | `ui5.misc.util.gridvis.compartmentgrid.CompartmentGrid` | Item overlaps any prior item.                                                                                                                                                                     | Both render; later in DOM order wins.                                                                                                      |
| `DynamicGrid` (`GridEngine`)                  | `ui5.misc.util.gridvis.dynamicgrid.GridEngine`          | Grid size exceeding `MAX_GRID_CELLS` (`10_000`), item position outside `[1, maxCols]` / `[1, maxRows]`, overlapping claim, fractional/overflowing span, or invalid `fillDirection` / `fillScope`. | Oversized grids skip layout; invalid/overlapping items are rejected; spans floor/clamp; unknown fill hints fall back to `"Row"` / `"All"`. |

Consumer responsibility is to validate at the data layer before assigning to the control's aggregations. The patterns the library already documents apply directly:

- Bind through formatters or `sap.ui.model.SimpleType` subclasses that reject out-of-range values at parse time. The bound write never reaches the control.
- For multi-field structural shapes (e.g. backend-emitted bin layouts, GS1 parses with multiple application identifiers), validate at the boundary using a Standard Schema-conformant validator. See [Validation and typing at boundaries](#validation-and-typing-at-boundaries) for the recommended approach.
- For server-owned schemas, generate types from `$metadata` (see [OData typing](#odata-typing)) and let the V2/V4 model raise structural errors before they reach the control.

To investigate drift in a running app, raise the SAP UI5 log level (`sap-ui-loglevel=DEBUG` URL parameter, or `Log.setLevel(Log.Level.WARNING)` from the console) and filter the console output by the component logger names above. Each warning carries the offending key, the input that triggered it, and the control's grid dimensions.

The library does not promise an event-driven validation API. Drift is a backend or data-binding bug; the canonical fix is to eliminate it upstream rather than route it through a control event.

### Data binding hazards

`CellGrid` and `BasicCellGrid` (when `dragDropAutoUpdate="true"`, the default on both) commit a successful drop by calling `setColumn` / `setRow` (and `setColumnSpan` / `setRowSpan` for `CellGrid` resize) imperatively on the affected items. With a `TwoWay` binding to an OData V2 or V4 model, those setters propagate to the model and queue a PATCH on the next `submitChanges` (or auto-submit) cycle. The PATCH fires before any server confirmation, so the model briefly diverges from the server: a refresh that lands while the request is in flight rolls the user's drop back; an outright server reject leaves the optimistic move stranded.

The recommended pattern for server-confirmed flows on `CellGrid`:

1. Set `dragDropAutoUpdate="false"`. Drop and resize commits stop calling the position setters; the control fires the `drop` / `resize` events without writing.
2. In the `drop` handler, gate on `result.success` and call the OData mutator. Use `ODataV2ModelPromisifier` for V2; for V4, await the model's group-submit Promise.
3. On success, write the new position back to the model. On failure, log/show the error and leave the model unchanged so the next render restores the original position.

```typescript
import type CellGrid from "ui5/misc/util/gridvis/cellgrid/CellGrid";
import type CellGridItem from "ui5/misc/util/gridvis/cellgrid/CellGridItem";
import type { CellGrid$DropEvent } from "ui5/misc/util/gridvis/cellgrid/CellGrid";

public async onCellDrop(event: CellGrid$DropEvent): Promise<void> {
    const result = event.getParameter("result");
    if (!result?.success) return;

    const item = event.getParameter("draggedItem") as CellGridItem;
    const targetColumn = event.getParameter("targetColumn") as number;
    const targetRow = event.getParameter("targetRow") as number;
    const ctx = item.getBindingContext();
    if (!ctx) return;

    try {
        await this.getOwnerComponent().getODataService().update(ctx.getPath(), {
            Column: targetColumn,
            Row: targetRow,
        });
        ctx.getModel().setProperty(`${ctx.getPath()}/Column`, targetColumn);
        ctx.getModel().setProperty(`${ctx.getPath()}/Row`, targetRow);
    } catch (err) {
        this.getOwnerComponent().getMessageHandler().handleHttpError(err, "Move rejected");
    }
}
```

With `dragDropAutoUpdate` at its default `true`, a successful `dropRequested` writes the new position via `setColumn` / `setRow` (and the displaced item's positions on swap). To hold the model until the server confirms, either set `dragDropAutoUpdate="false"`, or call `event.preventDefault()` synchronously inside `dropRequested`, run the mutator, and commit from your own code on success:

```typescript
public onBasicCellGridDropRequested(event: BasicCellGrid$DropRequestedEvent): void {
    event.preventDefault(); // suppress the imperative write
    const item = event.getParameter("draggedItem") as BasicCellGridItem;
    const targetColumn = event.getParameter("targetColumn") as number;
    const targetRow = event.getParameter("targetRow") as number;
    void this._commitBasicCellGridMove(item, targetColumn, targetRow);
}
```

`preventDefault()` must be synchronous: the cancel flag is read the moment the handler returns. Resolve any async permission check before firing the drop, or veto via `dropFilter` (which runs earlier in the drag-over loop). For `CellGrid`, `dragDropAutoUpdate="false"` is the simpler shape because `drop` carries the full set of post-resolution coordinates including any `displacedPlacements`; for `BasicCellGrid`, the `dropRequested` `occupyingItems` payload exposes the displaced item so the mutator call has every value it needs.

See [`CellGrid`](#gridviscellgrid) and [`BasicCellGrid`](#gridvisbasiccellgrid) for the rest of the drop / drag-end event surface.

### Binding to a production OData service

What a production EWM handling-unit service exposed when the `gridvis` controls were checked against it. None of it is specific to that service; all of it is easier to get wrong than it looks.

#### Field mapping across the four controls

The family carries three position vocabularies. A consumer binding one service to more than one control needs the mapping:

| Service concept               | CellGrid                     | BasicCellGrid            | CompartmentGrid          | DynamicGrid           |
| ----------------------------- | ---------------------------- | ------------------------ | ------------------------ | --------------------- |
| Container identity            | `key`                        | `key`                    | n/a                      | n/a                   |
| Container grid width / height | `columns` / `rows`           | `columns` / `rows`       | `columns` / `rows`       | `maxCols` / `maxRows` |
| Container orientation         | `rotation` (via a formatter) | not supported            | `startCorner`            | not supported         |
| Item identity                 | `key`                        | `key`                    | `key`                    | n/a                   |
| Item position                 | `column` / `row`             | `column` / `row`         | `logPos`                 | `gridX` / `gridY`     |
| Item footprint                | `columnSpan` / `rowSpan`     | `columnSpan` / `rowSpan` | `columnSpan` / `rowSpan` | `spanX` / `spanY`     |
| Item parent (nesting)         | `parentKey`                  | not supported            | not supported            | not supported         |
| Item inner capacity           | `innerColumns` / `innerRows` | not supported            | not supported            | not supported         |
| Item exists but is not placed | `visible`                    | `visible`                | n/a                      | `present`             |

`DynamicGridItem` carries no identity property. Its slot is named by `gridX` / `gridY`, and the binding context is what ties a rendered item back to its model row.

#### What `key` does

Every gridvis item carries a `key`, and it does more than name the item. The jobs differ per control, which matters when a key is empty, duplicated or not human-readable:

| Job                           | CellGridItem                                                           | BasicCellGridItem                      | CompartmentGridItem                                    |
| ----------------------------- | ---------------------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------ |
| Identity the control resolves | Yes: `parentKey` names it; a container needs a unique, non-empty key   | No                                     | Yes: `selectedKey` matches it; press and focus find it |
| Reported in events            | As `targetParentKey` / `sourceParentKey` for a container's inner frame | No                                     | `itemPress` `key` / `previousSelectedKey`              |
| Screen-reader label           | Fallback: `title \|\| key`                                             | Always: pick-up and drop announcements | No                                                     |
| Swap destination indicator    | Fallback: `indicatorLabel \|\| key \|\| title`                         | No indicator label                     | n/a                                                    |
| DOM attribute                 | `data-cellgrid-key`                                                    | `data-basiccellgrid-key`               | `data-compartmentgrid-key`                             |
| Duplicates                    | Logged; the first item wins as a parent                                | Harmless to the control                | Pressing any duplicate selects the first               |

`CellGrid` and `BasicCellGrid` also carry a `key` of their own, the domain key of the grid. `CellGrid` reports it as the frame key of root-level drops; `BasicCellGrid` only holds it for the consumer. `DynamicGridItem` has no key; its slot is named by `gridX` / `gridY`.

A service identifier such as a UUID satisfies the identity jobs but reads badly aloud. Where it is the key, set `title` (and on `CellGridItem`, `indicatorLabel`) so the label jobs fall through to something readable.

#### Coordinates are 1-based

`column` and `row` are CSS grid line numbers, passed into `grid-column: <column> / span <n>` as authored. CSS grid lines start at `1`; `0` is not valid grammar and a negative line counts from the far edge.

UI5 is 0-based for collection indices and 1-based for layout: `sap.ui.layout.cssgrid.GridItemLayoutData#gridColumn` is a documented CSS passthrough. The EWM domain is 1-based as well, with `LogPos` rows and columns running 1 through 9.

A 0-based service is absorbed by the consumer with no API surface:

```xml
column="{= ${StartPositionX} + 1 }"
```

That expression is one-way, which would conflict with a `TwoWay` write-back. It is only a problem for a service that is both 0-based and updatable.

#### Read-only entity sets

The documented server-backed pattern is a `TwoWay` binding on `column` / `row` plus `dragDropAutoUpdate="true"`. It assumes an updatable layout entity. A service marking its entity sets `sap:updatable="false"` (or carrying `Capabilities.UpdateRestrictions/Updatable=false`) rejects the PATCH that pattern queues, so positions there move through a function import instead.

That is the same `dragDropAutoUpdate="false"` shape as any server-confirmed flow, described in [Data binding hazards](#data-binding-hazards), with the mutator being a function import rather than a PATCH. The one difference worth stating: there is nothing to roll back on failure, because nothing was written locally, and nothing to show on success until the refresh lands. A consumer wanting optimistic feedback paints it themselves.

`BasicCellGrid` supports this through the same `dragDropAutoUpdate` property; without it a read-only service would force the consumer to revert the control's own write on every drop.

#### A refresh during a gesture

A list-binding refresh destroys and recreates every item clone. `CellGrid` ends any keyboard drag or resize in flight and drops its captured rectangles when the bound `items` aggregation updates, so a refresh landing mid-gesture cannot leave the control holding a destroyed element. It is also why the drop payload carries frame keys alongside the control references.

#### `dropFilter` is settable declaratively

`dropFilter` is declared `type: "function"`, which reads as JavaScript-only. It is not. `DataType`'s `function` type implements `parseValue` with `context` and `locals` options, and `XMLTemplateProcessor.parseScalarType` passes the containing view's controller and its `core:require` modules in. Both of these work:

```xml
dropFilter=".onDropFilter"
dropFilter="mod.myFilter"
```

<a id="validation-and-typing-at-boundaries"></a>

## Validation and typing at boundaries

This section covers two concerns scoped to data crossing module boundaries: runtime schema validation of payloads coming from outside the app, and compile-time typing of OData entities from `$metadata`. UI5 covers per-field validation through bindings and types; the wider TypeScript ecosystem covers structural validation and OData codegen better than re-implementing them inside `ui5.misc.util` would.

### Schema validation at boundaries

UI5 already runs typed validation at the binding and control layer. A binding declared with a `type` (for example `value="{path: '/qty', type: 'sap.ui.model.type.Integer'}"`) routes the value through that type's `parseValue` (UI representation to model representation) and `validateValue` (constraint enforcement), raising `ParseException` or `ValidateException` on failure. Both hooks are defined on `sap.ui.model.SimpleType` and overridden by every built-in or custom subclass; with `handleValidation` enabled on the Component, those exceptions flow into `sap.ui.core.Messaging` automatically. Control-property metadata enforces its own primitive types on `setX()` calls and on binding writes. Per-field validation against a known type is well covered by the framework.

What that layer does not cover is **structural validation of multi-field payloads at the I/O boundary**. The schema is owned in another system (almost always the SAP backend) and the frontend's view of it is hand-maintained, so the real failure mode is not "unknown garbage arriving" but **drift**: the backend interface evolves, the frontend's TypeScript interfaces do not, and the application code keeps casting responses to a `<T>` that no longer matches the wire shape. WebSocket frames, OData responses treated as `<T>` for compile-time typing only, structured scanner payloads (e.g. multi-AI GS1 barcodes that decompose into several fields), and JSONModel writes coming from another app all fit this pattern.

The recommended approach is to validate at that boundary using a schema-validator library written for TypeScript. The [Standard Schema interop spec](https://github.com/standard-schema/standard-schema) is a TypeScript interface that the major modern validators implement, so consumer code that types against `StandardSchemaV1` can accept any conformant implementation. A non-exhaustive set of suggestions:

| Validator | Homepage                            | npm                                                | Repository                                                        | Notes                                                          |
| --------- | ----------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| Zod       | [zod.dev](https://zod.dev/)         | [`zod`](https://www.npmjs.com/package/zod)         | [colinhacks/zod](https://github.com/colinhacks/zod)               | Mature, broad ecosystem, larger bundle.                        |
| Valibot   | [valibot.dev](https://valibot.dev/) | [`valibot`](https://www.npmjs.com/package/valibot) | [fabian-hiller/valibot](https://github.com/fabian-hiller/valibot) | Modular pipelines, lean bundle.                                |
| ArkType   | [arktype.io](https://arktype.io/)   | [`arktype`](https://www.npmjs.com/package/arktype) | [arktypeio/arktype](https://github.com/arktypeio/arktype)         | Schema-as-TypeScript-syntax, optimised for editor and runtime. |

Other Standard Schema-conformant validators exist (the spec's repository keeps a current list); pick whichever your project already uses, or that fits your bundle and ergonomic budget. The call-site shape is similar across them. This library does not depend on any of them; `ODataV2ModelPromisifier`, `ODataV4ModelHelper` and `WebSocketActionRouter.registerAction` accept any conformant schema as their `parse` step (see [odata](#odata) and [websocket](#websocket)).

#### Pattern: validate at the boundary

A schema is defined once; payloads coming through the boundary are parsed against it, returning a typed value or throwing a structured error. A representative call site against `WebSocketService` using Zod:

```typescript
import { z } from "zod";

const OrderUpdate = z.object({
	orderId: z.string(),
	status: z.enum(["pending", "confirmed", "shipped"]),
});

webSocketService.attachMessage((event) => {
	const raw: unknown = JSON.parse(event.getParameter("data"));
	const update = OrderUpdate.parse(raw); // throws z.ZodError on invalid input
	// `update` is typed as { orderId: string; status: "pending" | "confirmed" | "shipped" }
	handleOrderUpdate(update);
});
```

The same pattern with Valibot:

```typescript
import * as v from "valibot";

const OrderUpdate = v.object({
	orderId: v.string(),
	status: v.picklist(["pending", "confirmed", "shipped"]),
});

const update = v.parse(OrderUpdate, raw); // throws v.ValiError on invalid input
```

Boundaries inside this library where the pattern fits naturally (each is a place where the SAP-side schema is the source of truth and the frontend's view of it can drift):

- `WebSocketService` inbound frames. Validate the parsed JSON against the agreed payload shape before dispatching to application code; PCP channels do not carry a `$metadata` equivalent, so structural drift is silent until the frontend mis-binds it.
- `ODataV2ModelPromisifier` and `ODataV4ModelHelper` responses, when the consumer wants runtime confirmation of the response shape rather than only a TypeScript cast against a hand-maintained interface. Pass the schema as `parse` (see [odata](#odata)).
- `ScannerInput` `submit` handlers for structured scanner payloads. Per-field type validation on a single scanned string belongs on the `value` binding through a `SimpleType` (custom or built-in); a schema validator earns its place when one scan decomposes into multiple fields (e.g. GS1 application identifiers) and the structural contract lives in the backend.
- JSONModel writes coming from external sources (other apps, deep links) where binding-level type validation cannot see the multi-field shape until it has already been written into the model.

#### Forwarding validation issues into Messaging

`z.ZodError` (Zod) and `v.ValiError` (Valibot) carry a structured `issues` array. Forwarding them into the library's [`messaging`](#modules) module is a short consumer-side helper, not library code:

```typescript
import { z } from "zod";
import MessageType from "sap/ui/core/message/MessageType";
import type MessageHandler from "ui5/misc/util/messaging/MessageHandler";

function reportValidationIssues(handler: MessageHandler, error: z.ZodError, target?: string): void {
	for (const issue of error.issues) {
		handler.addMessage({
			type: MessageType.Error,
			text: `${issue.path.join(".") || "(root)"}: ${issue.message}`,
			target,
		});
	}
}
```

Adapt the type of `error` to match the validator in use; each validator's issue carries `path` and `message` fields, so the iteration shape is similar across them.

### OData typing

The library wraps OData V2 and V4 model interactions as Promises (`ODataV2ModelPromisifier` and `ODataV4ModelHelper` in [`odata`](#odata)) but does not generate types from `$metadata`. For projects that want compile-time-typed OData entities, query objects, and a typed CRUD client, [odata2ts](https://github.com/odata2ts/odata2ts) (docs: [odata2ts.github.io](https://odata2ts.github.io/)) is the recommended tool. It is build-time codegen that consumes the EDMX document and emits TypeScript artefacts; both V2 and V4 are supported and auto-detected.

Notes on combining odata2ts with this library:

- odata2ts ships its own runtime client. It does not wrap `sap.ui.model.odata.v2.ODataModel`, so its client is not the one that drives UI5 control bindings.
- A practical split: use odata2ts-generated TypeScript interfaces as the target of an explicit `parse: (data) => data as T` cast on `ODataV2ModelPromisifier.read(...)`, while letting `sap.ui.model.odata.v2.ODataModel` drive UI bindings as usual. When pairing the two this way, enable the [`@odata2ts/converter-ui5-v2`](https://github.com/odata2ts/converter/tree/main/packages/converter-ui5-v2) converter at codegen time so the generated types match the runtime shapes the V2 model hands back (e.g. `Edm.DateTime` and `Edm.DateTimeOffset` as `Date`, `Edm.Time` as the V2 model's `{ ms }` object, `Edm.Int64` and `Edm.Decimal` kept as `string` for precision). The same split works with the `parse` step of `ODataV4ModelHelper` and the V4 model; the converter above applies to the V2 model only.
- For runtime validation of OData responses (rather than only compile-time typing), combine an odata2ts-generated interface with a hand-written or codegen'd schema in one of the validators above.

## Out-of-scope features

A short list of features the library does not ship, and the consumer-side patterns that cover them.

### GS1 application-identifier parsing

The [GS1 General Specification](https://www.gs1.org/standards/barcodes/application-identifiers) defines application identifiers (AIs) that frame multiple fields inside a single barcode (e.g. `(01)` GTIN, `(10)` batch, `(17)` use-by date). The library does not ship a GS1 parser. The right plug-in slot depends on your goal: for normalising the displayed value, assign a function with signature `(rawValue: string) => string` (the canonical `ScannerInputParser` type) to [`ScannerInput.parser`](#scanner), or compose with the [parser utilities](#parser-utilities). For multi-field decompositions where you want the structured object directly, decode in the `submit` handler and validate at the boundary as in [Validation and typing at boundaries](#validation-and-typing-at-boundaries).

The demo-app ships a worked example wiring [`gs1-barcode-parser-mod2`](https://www.npmjs.com/package/gs1-barcode-parser-mod2) into `ScannerInput.submit` via the canonical UI5 npm-consumption pattern, with a comparison of available parser packages (TypeScript-native, AIDC-toolkit-family, plain JS), why the official GS1 reference impl ([gs1encoder](https://github.com/gs1/gs1-syntax-engine)) doesn't compose with `ui5-tooling-modules` cleanly, and the canonical pitfalls (FNC1 emission, `<input>` sanitisation, parser permissiveness on length / date validity / check digits). See the demo-app's [GS1 application-identifier parsing recipe](../demo-app/README.md#recipe-gs1-application-identifier-parsing).

### 409 lock conflicts

V2 `ODataModel` surfaces the HTTP status through `ODataV2ModelPromisifier`'s rejection envelope (`V2ODataError.statusCode`) and writes the canonical error message to UI5's `Messaging` stream. The wrapper does not synthesize a domain-specific lock-conflict event: 409 is just one status among many. Consumers branch on the status code and subscribe to the message model where they need the parsed details:

```typescript
try {
	await odataService.update(path, payload);
} catch (err) {
	const e = err as V2ODataError;
	if (Number(e.statusCode) === 409) {
		// Inspect the message model for the parsed conflict details.
		const messages = handler.getMessageModel().getProperty("/") as Message[];
		showLockConflict(messages);
	} else {
		handler.handleHttpError(e, "Update failed");
	}
}
```

`Number(e.statusCode) === 409` covers both the string and number shapes V2 emits (batched responses arrive as a string; non-batched responses and aborts arrive as a number).

## Extraction and compatibility

Every module in this library can be lifted out and reused on its own. The full walkthrough (four extraction paths, pre-1.127 API compatibility table, internal-API dependencies and fallback options) lives in a dedicated document so it can grow without cluttering the API reference.

### See the Extraction Guide

[`docs/extraction-guide.md`](../../docs/extraction-guide.md) covers:

- Native ES module, TypeScript consumption, UI5 library extraction, and manual integration paths, with scope limits and per-path checklists.
- API Compatibility Reference for OpenUI5 1.118 / 1.119 / 1.120 replacements when targeting older runtimes.

## License

[MIT](LICENSE)
