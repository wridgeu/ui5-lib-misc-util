# `ui5/misc/util/dialog/DialogManager`

Source: [`packages/lib/src/dialog/DialogManager.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/dialog/DialogManager.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogManager)

```ts
import DialogManager, {
	type CacheMode,
	type ContentButtonConfig,
	type ContentDialogOpenProperties,
	type DependentTarget,
	type DialogHandle,
	type DialogManagerOptions,
	/* ... */
} from "ui5/misc/util/dialog/DialogManager";
```

#### `DialogManager` (class, default export, @since 0.1.0)

Central entry point for opening and managing overlay controls (Dialog, Popover, ResponsivePopover) from fragments or inline content. Handles fragment/controller namespace resolution, instance caching, and cleanup.

Extends: `sap.ui.base.Object`

Constructor: `new DialogManager(ownerComponent: Component, options?: DialogManagerOptions | undefined): DialogManager`

Creates a new DialogManager bound to the given component.

- `ownerComponent`: - The owning UI5 component (used for namespace resolution and model access)
- `options`: - Optional overrides for fragment and controller base paths

Methods:

- `open(props: DialogOpenProperties): DialogHandle` — Opens a dialog/popover from a fragment or inline content. If a provider is already cached for the same ID, that provider is returned; when its `cacheMode` is "reuse" it is re-opened, with `data` replaced when the call passes one (omit `data`, or pass `undefined`, to keep the data the previous open or `DialogHandle#updateData` set). In `cacheMode: "destroy"`, if the cached provider is mid-close animation (`isClosing()`), it is destroyed and replaced with a fresh provider built from the new `props`. Otherwise, a call that hits a cached provider applies at most its `data`; every other property (fragment, content factory, callbacks, buttons) comes from the call that created the provider.
  - `props`: - Dialog configuration and data
  - Returns: The `DialogHandle` managing this overlay instance
  - Throws: When the manager has been destroyed.
- `closeLatest(): boolean` — Closes the most recently opened dialog managed by this manager. Returns `false` and is a no-op when nothing is open.
- `closeAll(): void` — Closes all currently open dialogs managed by this manager in LIFO order without destroying the manager. Reuse-mode dialogs remain cached and can be reopened via `open`.
- `openPopover(dockingControl: Control, content: string | ((scope: { createId: (id: string) => string; controller: Controller | undefined; }) => Promise<ContentValue> | ContentValue), options?: OpenPopoverOptions | undefined): DialogHandle` — Sugar for opening a `sap.m.Popover` in content mode. Derives the owner view by walking `dockingControl`'s parent chain; pass `options.owner` to override. Auto-generates a stable `id` (`<localId>--popover`) from the docking control when `options.id` is omitted. Pass an explicit `options.id` if opening two different popovers on the same `dockingControl`, otherwise their auto-generated IDs collide.
  - Throws: When `owner` cannot be derived and is not provided.
  - Throws: When the manager has been destroyed.
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this manager.
  - Returns: `true` once `destroy()` was called
- `destroy(): void` — Closes all managed dialogs and releases resources.

#### `CacheMode` (type, named export, type-only import, @since 0.1.0)

Cache lifecycle for a dialog provider.

Re-exported from [`ui5/misc/util/dialog/DialogProvider`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md).

#### `ContentButtonConfig<Overlay extends Dialog | ResponsivePopover = Dialog | ResponsivePopover>` (interface, named export, type-only import, @since 0.1.0)

Button shorthand for content-mode dialog shells.

Re-exported from [`ui5/misc/util/dialog/DialogProvider`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md).

#### `ContentDialogOpenProperties` (type, named export, type-only import, @since 0.1.0)

Properties for opening a content-mode (programmatic) dialog.

Re-exported from [`ui5/misc/util/dialog/DialogProvider`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md).

#### `DependentTarget` (type, named export, type-only import, @since 0.1.0)

Where `addDependent()` is called to root the overlay in the control hierarchy.

Re-exported from [`ui5/misc/util/dialog/DialogProvider`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md).

#### `DialogHandle` (interface, named export, type-only import, @since 0.1.0)

Public handle for an opened dialog returned by `DialogManager.open()` and `DialogManager.openPopover()`. Consumers should type their variables and dependencies against this interface rather than the concrete `DialogProvider` class.

Re-exported from [`ui5/misc/util/dialog/DialogProvider`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md).

#### `DialogManagerOptions` (interface, named export, type-only import, @since 0.1.0)

Optional overrides for DialogManager path resolution.

Members: `fragmentBasePath?: string | undefined`, `controllerBasePath?: string | undefined`

#### `DialogOpenProperties` (type, named export, type-only import, @since 0.1.0)

Properties passed to DialogManager.open() to configure and open a dialog.

Re-exported from [`ui5/misc/util/dialog/DialogProvider`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md).

#### `FragmentDialogOpenProperties` (interface, named export, type-only import, @since 0.1.0)

Properties for opening a fragment-based dialog.

Re-exported from [`ui5/misc/util/dialog/DialogProvider`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md).

#### `OpenPopoverOptions` (type, named export, type-only import, @since 0.1.0)

Options for `DialogManager.openPopover`.

```ts
type OpenPopoverOptions = Omit<
	Extract<ContentDialogOpenProperties, { overlayType: "Popover" }>,
	"overlayType" | "dockingControl" | "content" | "id" | "owner"
> & {
	/** Popover ID. Supply a distinct ID when multiple popovers share a docking control. */
	id?: string;
	/** View that supplies the ID scope and models. Defaults to the nearest enclosing view. */
	owner?: View;
};
```
