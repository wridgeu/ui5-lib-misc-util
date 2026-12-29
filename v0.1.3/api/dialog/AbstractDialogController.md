# `ui5/misc/util/dialog/AbstractDialogController`

Source: [`packages/lib/src/dialog/AbstractDialogController.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/dialog/AbstractDialogController.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/AbstractDialogController)

```ts
import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";
```

#### `AbstractDialogController` (abstract class, default export, @since 0.1.0)

Abstract base class for dialog fragment controllers.

Extends: `sap.ui.core.mvc.Controller` → `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Members: `protected ownerComponent: Component`, `protected fragmentId: string`

Methods:

- `onInit(): void` — Invoked once by `DialogProvider.open()` after the controller is instantiated and the fragment has loaded.
- `onBeforeRendering(): void` — Invoked once on first open by `DialogProvider.open()` after `onData()` resolves, before the overlay is opened. Not invoked again on subsequent reopens in `cacheMode: "reuse"`.
- `onAfterRendering(): void` — Invoked once on first open by `DialogProvider.open()`, synchronously after `dialog.open()` is called, before the open animation completes and before UI5's own `_setInitialFocus()` runs. Not invoked again on subsequent reopens in `cacheMode: "reuse"`. Suitable for post-render setup that does not interact with focus or animation timing.
- `onExit(): void` — Invoked by `DialogProvider` on every close path and during teardown (including when `onInit()`, `onData()`, or `onBeforeRendering()` throws and `DialogManager` destroys the half-built provider). In reuse mode the controller survives across close cycles; in destroy mode it is torn down after this returns.
- `abstract onData(data: object | Context | BaseObject | null): void | Promise<void>` — Called by the DialogProvider after initialization and on each reopen. Subclasses use this to populate the dialog with the provided data.
  - `data`: - Data payload passed from the caller
  - Returns: Either void for synchronous population, or a `Promise` that the provider awaits before the dialog is opened.
- `getOwnerComponent(): Component` — Returns the owner component.
  - Returns: The owning UI5 component
- `getRootControl<T extends Control>(type: UI5Class<T>): T | undefined` · `getRootControl(): Control | undefined` — Returns the root control of the loaded fragment, checked against `type` (e.g. `Dialog`, `Popover`); the return type is inferred from it. Set by `DialogProvider` as soon as `Fragment.load()` resolves — before `onInit()`, `onData()`, and `onBeforeRendering()` run. Returns `undefined` before the fragment has been loaded and after the provider has been destroyed.
  - `type`: - The class the root control is expected to be
  - Returns: The root control or `undefined`
  - Throws: When the root control is not an instance of `type`
- `fragmentById<T extends Element>(id: string, type: UI5Class<T>): T | undefined` · `fragmentById(id: string): Element | undefined` — Looks up a control inside the loaded fragment by its local ID, checked against `type`; the return type is inferred from it.
  - `id`: - The local control ID (without fragment prefix)
  - `type`: - The class the control is expected to be
  - Returns: The control or undefined if not found
  - Throws: When the control is not an instance of `type`
- `protected getResourceBundle(): Promise<ResourceBundle>` — Resolves the i18n resource bundle from the owner component.
  - Returns: The resource bundle
  - Throws: When no `"i18n"` model exists on `ownerComponent`
- `protected fireDialogEvent(control: Control, settings: { eventId: string; parameters?: object | undefined; allowPreventDefault?: boolean | undefined; enableEventBubbling?: boolean | undefined; }): boolean` — Fires a custom event on the given control, typically the dialog root element.
  - `control`: - The control to fire the event on
  - `settings`: - Event ID, parameters, and optional flags
  - Returns: `false` when `allowPreventDefault` is `true` and a listener called `preventDefault()`, otherwise `true`
