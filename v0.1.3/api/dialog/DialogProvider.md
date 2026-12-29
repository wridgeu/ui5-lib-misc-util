# `ui5/misc/util/dialog/DialogProvider`

Source: [`packages/lib/src/dialog/DialogProvider.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/dialog/DialogProvider.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider)

```ts
import DialogProvider, {
	type CacheMode,
	type ContentButtonConfig,
	type ContentDialogOpenProperties,
	type DependentTarget,
	type DialogHandle,
	type DialogOpenProperties,
	/* ... */
} from "ui5/misc/util/dialog/DialogProvider";
```

#### `DialogProvider` (class, default export, @since 0.1.0)

Manages the lifecycle of a single overlay control (Dialog, Popover, or ResponsivePopover).

Extends: `sap.ui.base.EventProvider` → `sap.ui.base.Object`

Implements: [`DialogHandle`](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/dialog/DialogProvider.md)

Methods:

- `static createDialogId({ id, owner, }: Pick<DialogOpenProperties, "id" | "owner">): string` — Creates a stable dialog ID scoped to the owner.
  - `props`: - Object containing `id` and `owner`
  - Returns: The scoped dialog ID
- `getId(): string` — Returns the view-scoped dialog ID used internally by `Fragment.load` and `DialogManager`'s registry.
- `close(): void` — Closes the overlay control. A call while the provider is still opening sets a cancellation flag and lets any already-started async steps (`lazyLibraries`, `Fragment.load`, `content` factory, `onInit`, `onData`) finish before cancelling right before the overlay is shown, ending the cycle without displaying the overlay.
- `protected onClose(): void` — Subclass hook invoked on every soft-close path (event-driven dialog dismissal). Not invoked on `destroy`; subclasses that need a single teardown hook for both paths should override `destroy` instead. Override to perform additional teardown; call `super.onClose()` first.
- `on(eventType: string, callback: (event: Event<object, EventProvider>) => void): this` — Attaches a one-time event handler to the overlay control. If the overlay is not yet open, the handler is deferred and attached once the overlay is built.
  - `eventType`: - The event name to listen for
  - `callback`: - The handler function
  - Returns: This instance for chaining
- `onPersistent(eventType: string, callback: (event: Event<object, EventProvider>) => void): this` — Attaches a persistent event handler to the overlay control. Unlike `on`, the handler remains attached across multiple open/close cycles. Repeated calls with the same `(eventType, callback)` pair layer additional listeners; see `on` for the layering rationale.
  - `eventType`: - The event name to listen for
  - `callback`: - The handler function
  - Returns: This instance for chaining
- `once(eventType: string): Promise<Event<object, EventProvider>>` — Returns a Promise that resolves with the Event when the specified event is next fired on the overlay control.
  - `eventType`: - The event name to wait for
  - Returns: A promise that resolves with the event, or rejects if the dialog closes first
- `getController(): AbstractDialogController | undefined` — Returns the controller associated with this dialog, if one was loaded.
  - Returns: The dialog controller or undefined
- `getCacheMode(): CacheMode` — Returns the cache mode for this provider.
  - Returns: "destroy" or "reuse"
- `isDestroyed(): boolean` — Returns whether `destroy()` has been called on this provider, `true` from the start of `destroy()` (unlike `ManagedObject#isDestroyed`).
  - Returns: `true` once `destroy()` was called
- `isClosing(): boolean` — Returns whether the overlay is currently between `beforeClose` and cycle end (its close animation is in progress).
  - Returns: `true` while closing
- `updateData(data: object | BaseObject | Context | null): void` — Replaces the data that will be passed to `onData()` on the next open.
  - `data`: - New data payload
- `destroy(): void` — Destroys the overlay control, releases its controller, and drops all deferred handlers.

#### `CacheMode` (type, named export, type-only import, @since 0.1.0)

Cache lifecycle for a dialog provider.

Values: `destroy`, `reuse`

#### `ContentButtonConfig<Overlay extends Dialog | ResponsivePopover = Dialog | ResponsivePopover>` (interface, named export, type-only import, @since 0.1.0)

Button shorthand for content-mode dialog shells.

Members: `text: string`, `type?: "Accept" | "Attention" | "Back" | "Critical" | "Default" | "Emphasized" | "Ghost" | "Negative" | "Neutral" | "Reject" | "Success" | "Transparent" | "Unstyled" | "Up" | ButtonType | undefined`, `press?: ((event: Event<object, EventProvider>, close: () => void, overlay: Overlay) => void) | undefined`

#### `ContentDialogOpenProperties` (type, named export, type-only import, @since 0.1.0)

Properties for opening a content-mode (programmatic) dialog.

```ts
type ContentDialogOpenProperties =
	| ContentDialogOpenPropertiesDialog
	| ContentDialogOpenPropertiesPopover
	| ContentDialogOpenPropertiesResponsivePopover;
```

#### `DependentTarget` (type, named export, type-only import, @since 0.1.0)

Where `addDependent()` is called to root the overlay in the control hierarchy.

Values: `owner`, `control`, `none`

#### `DialogHandle` (interface, named export, type-only import, @since 0.1.0)

Public handle for an opened dialog returned by `DialogManager.open()` and `DialogManager.openPopover()`. Consumers should type their variables and dependencies against this interface rather than the concrete `DialogProvider` class.

Methods:

- `getId(): string` — Returns the scoped dialog ID (unique per owner).
- `close(): void` — Closes the overlay control. A call while the provider is still opening sets a cancellation flag and lets any in-flight async steps (`lazyLibraries`, `Fragment.load`, `content` factory, `onInit`, `onData`) finish before cancelling right before the overlay is shown.
- `on(eventType: string, callback: (event: Event<object, EventProvider>) => void): this` — Attaches a one-time event handler to the overlay control. If the overlay is not yet open, the handler is deferred and attached once the overlay is built.
  - Returns: This instance for chaining.
- `onPersistent(eventType: string, callback: (event: Event<object, EventProvider>) => void): this` — Attaches a persistent event handler to the overlay control. Unlike `DialogHandle.on`, the handler remains attached across multiple open/close cycles.
  - Returns: This instance for chaining.
- `once(eventType: string): Promise<Event<object, EventProvider>>` — Returns a Promise that resolves with the Event when the given event is next fired on the overlay control. If the dialog is closed or destroyed before the event fires (including during component/view teardown), the returned promise is rejected — guard `this.getView()` inside rejection handlers when updating view state.
- `getController(): AbstractDialogController | undefined` — Returns the controller associated with this dialog, if one was loaded.
- `getCacheMode(): CacheMode` — Returns the configured cache mode.
- `updateData(data: object | BaseObject | Context | null): void` — Replaces the data passed to `onData()` on the next open. Primarily used in reuse mode to update context between opens; reopen through `DialogManager.open()` without `data`, or that call's `data` replaces it.
- `isDestroyed(): boolean` — Returns whether `destroy` has been called on this dialog handle.
  - Returns: `true` once `destroy()` was called
- `destroy(): void` — Destroys the overlay control, releases its controller, and drops all handlers.

#### `DialogOpenProperties` (type, named export, type-only import, @since 0.1.0)

Properties passed to DialogManager.open() to configure and open a dialog.

```ts
type DialogOpenProperties = FragmentDialogOpenProperties | ContentDialogOpenProperties;
```

#### `FragmentDialogOpenProperties` (interface, named export, type-only import, @since 0.1.0)

Properties for opening a fragment-based dialog.

Extends: `BaseDialogOpenProperties`

Members: `fragmentName: string`, `controllerName?: string | undefined`, `absoluteModuleNames?: boolean | undefined`, `content?: undefined`, `overlayType?: undefined`, `title?: undefined`, `beginButton?: undefined`, `endButton?: undefined`, `state?: undefined`, `placement?: undefined`, `contentWidth?: undefined`, `contentHeight?: undefined`, `configure?: undefined`, `onData?: undefined`, `onAfterOpen?: undefined`, `onDestroy?: undefined`
