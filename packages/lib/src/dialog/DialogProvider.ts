import Log from "sap/base/Log";
import BusyIndicator from "sap/m/BusyIndicator";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import type { ButtonType, PlacementType } from "sap/m/library";
import Popover from "sap/m/Popover";
import ResponsivePopover from "sap/m/ResponsivePopover";
import Text from "sap/m/Text";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import Fragment from "sap/ui/core/Fragment";
import Lib from "sap/ui/core/Lib";
import type { ValueState } from "sap/ui/core/library";
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import type AbstractDialogController from "./AbstractDialogController";

/** Button shorthand for content-mode dialog shells. */
export interface ContentButtonConfig {
	/** Button label. Binding-parsed like `title`. */
	text: string;
	/** UI5 ButtonType. */
	type?: ButtonType | keyof typeof ButtonType;
	/**
	 * Press handler. Receives the original `press` event and a `close` helper
	 * that calls `provider.close()` on the owning provider.
	 */
	press?: (event: Event, close: () => void) => void;
}

interface BaseDialogOpenProperties {
	/** Unique ID for this dialog instance */
	id: string;
	/**
	 * Owner of the dialog, typically `this.getView()`. Donates model context
	 * via the dependent chain and scopes the dialog ID.
	 */
	owner: View;
	/** Data to pass to the dialog controller's onData() */
	data?: object | null;
	/** Control to dock a Popover/ResponsivePopover to (required for those; `open()` rejects without it) */
	dockingControl?: Control;
	/**
	 * Additional overlay events that close the dialog. The provider always
	 * treats `afterClose` as a close trigger; entries here are appended.
	 */
	closeEvents?: readonly string[];
	/**
	 * Cache mode: "destroy" recreates the overlay (and, in fragment mode,
	 * the fragment and controller) on each open; "reuse" caches the
	 * instance and only re-invokes the per-open reset hook between opens.
	 *
	 * Reuse mode preserves form state by design: two-way bound model values,
	 * input contents, scroll positions, and any DOM-only state (validation
	 * markers, expanded sections, selected items) survive a close/reopen
	 * cycle. In fragment mode `onInit()` runs only on the first open and
	 * `onData(data)` runs on every open as the explicit reset point; in
	 * content mode `onData` (top-level callback) plays the same role. Pick
	 * "destroy" when recreate-everything semantics fit; pick "reuse" when
	 * carrying state across opens is the goal.
	 */
	cacheMode?: "destroy" | "reuse";
	/**
	 * Where to call `addDependent()`. Determines the dialog's parent in
	 * UI5's control hierarchy, which in turn determines which models
	 * propagate into the dialog via inheritance.
	 *
	 * - `"owner"` (default): the dialog inherits the owner view's models
	 *   (typically `i18n`, the named OData/JSON models bound at component
	 *   level, and any view-level overrides).
	 * - `"control"`: the dialog inherits the docking control's models.
	 *   Useful when a popover docks to a control whose binding context
	 *   already carries the data the popover should bind to. The overlay
	 *   then shares the docking control's lifetime: destroying the control
	 *   destroys the overlay without `afterClose`, and the provider is not
	 *   notified. `onDestroy` does not run, pending `once()` promises do not
	 *   settle, and `DialogManager` keeps the id registered until the manager
	 *   is destroyed. In destroy mode, later `open()` calls with that id
	 *   return the dead provider and show nothing, and `closeLatest()` throws
	 *   when it reaches that id; in reuse mode, the next `open()` fails and
	 *   evicts the provider. Close the overlay before the docking control can
	 *   be destroyed, or keep the default `"owner"`. Requires
	 *   `dockingControl` to be passed; if it is omitted, `addDependent()`
	 *   is not called and the result is the same as `"none"`.
	 * - `"none"`: `addDependent()` is not called at all. The dialog has no
	 *   parent in the control hierarchy, so view-level models do not
	 *   propagate. The consumer must call `setModel()` explicitly on the
	 *   dialog (or on its controls) for every model the bindings reach
	 *   for, including `i18n`. Pick this only when full model isolation
	 *   is the goal. Dialog destruction is unaffected: the provider
	 *   destroys the dialog directly on close/destroy regardless of this
	 *   setting.
	 */
	dependentTarget?: "owner" | "control" | "none";
	/**
	 * Specialist escape hatch: UI5 libraries to fully load (via `Lib.load()`)
	 * **before** the fragment or overlay shell is constructed. In most cases
	 * you do NOT need this. Declaring libraries as `{ "lazy": true }` in
	 * the component's `manifest.json` is sufficient, because UI5's XML
	 * fragment parser auto-resolves missing libraries on demand.
	 *
	 * Use this **only** when a library has non-trivial async initialization
	 * (e.g., `sap.ui.richtexteditor` which bundles TinyMCE as a third-party
	 * dependency) and you see race conditions where controls render before
	 * their secondary deps are ready. The explicit pre-load gives the
	 * library's own `init()` code a chance to await its third-party deps
	 * before the fragment parser instantiates any controls.
	 *
	 * @example
	 * dialogManager.open({
	 *   id: "notes",
	 *   owner: this.getView(),
	 *   fragmentName: "NotesDialog",
	 *   controllerName: "NotesDialog",
	 *   lazyLibraries: ["sap.ui.richtexteditor"],
	 * });
	 */
	lazyLibraries?: readonly string[];
}

/** Properties for opening a fragment-based dialog. */
export interface FragmentDialogOpenProperties extends BaseDialogOpenProperties {
	/** Fragment name relative to component namespace + fragmentBasePath */
	fragmentName: string;
	/** Controller name relative to component namespace + controllerBasePath (omit to use parent controller) */
	controllerName?: string;
	// Discriminator pins: fragment mode forbids the content-mode fields at
	// the top level so the union narrows correctly on `"content" in props`.
	content?: never;
	overlayType?: never;
	title?: never;
	beginButton?: never;
	endButton?: never;
	state?: never;
	placement?: never;
	contentWidth?: never;
	contentHeight?: never;
	configure?: never;
	onData?: never;
	onAfterOpen?: never;
	onDestroy?: never;
}

/** Content value a content-mode factory returns. */
type ContentValue = Control | Control[] | string;

/** Shared content-mode fields; `Overlay` is the shell `overlayType` selects. */
interface ContentDialogOpenPropertiesBase<
	Overlay extends OverlayControl,
> extends BaseDialogOpenProperties {
	// Discriminator pins: content mode has no fragment module fields.
	fragmentName?: never;
	controllerName?: never;
	/**
	 * Overlay content: a string, or a factory returning controls, a string, or
	 * a Promise of either. The factory runs inside the owner component each
	 * time the provider builds the overlay (every open in destroy mode, the
	 * first open in reuse mode), and the provider destroys the returned
	 * controls with the overlay.
	 *
	 * Strings are wrapped in a `sap.m.Text` automatically. Binding expressions
	 * in string content (e.g. `{i18n>foo}`) resolve through UI5's standard
	 * property-binding parser via the dialog's inherited model context. Wrap
	 * literal or user-supplied text in `ManagedObject.escapeSettingsValue()`.
	 *
	 * When the factory returns a Promise, the overlay opens immediately with a
	 * `sap.m.BusyIndicator` in the content area; title, footer buttons and
	 * Escape stay usable. The resolved controls take the indicator's place, or
	 * are destroyed if the overlay is gone by then. On rejection the indicator
	 * is removed and the error is logged. Use `onData` for per-open async
	 * refresh in reuse mode.
	 */
	content: string | (() => ContentValue | Promise<ContentValue>);

	/**
	 * Overlay title. Like any constructor setting, UI5's binding parser
	 * resolves expressions such as `{i18n>title}`. Wrap literal or
	 * user-supplied text in `ManagedObject.escapeSettingsValue()`.
	 */
	title?: string;

	/** CSS width of the overlay content area (e.g. `"30rem"`). */
	contentWidth?: string;

	/** CSS height of the overlay content area (e.g. `"20rem"`). */
	contentHeight?: string;

	/**
	 * Escape hatch invoked after the lib instantiates the overlay shell,
	 * before `open()` is called. Use for arbitrary property assignments
	 * (e.g. `draggable`, `resizable`) not exposed in the core shell config.
	 * Do not call `open` or `close` from inside `configure`.
	 */
	configure?: (overlay: Overlay) => void;

	/**
	 * Async data load / per-open reset. Replaces `AbstractDialogController.onData`
	 * in content mode. In `cacheMode: "reuse"` this runs on every open and is
	 * the explicit reset point.
	 */
	onData?: (data: object | null) => void | Promise<void>;

	/**
	 * Fires after the overlay's open animation completes. Use this for focus
	 * management or post-open instrumentation. Prefer setting `initialFocus`
	 * in `configure` for static focus targets.
	 */
	onAfterOpen?: (overlay: Overlay) => void;

	/**
	 * Runs each time the provider destroys the overlay: after every close in
	 * `cacheMode: "destroy"`, and on `provider.destroy()` while an overlay is
	 * alive (in `"reuse"`, the only time). Through `DialogManager` it runs once
	 * per destroy-mode dialog, and at manager teardown for a reuse-mode one.
	 * For per-close cleanup, listen to the overlay's native `afterClose`:
	 * `provider.on("afterClose", ...)` for the current cycle,
	 * `provider.onPersistent("afterClose", ...)` for every cycle.
	 */
	onDestroy?: () => void;
}

/** Content mode for `sap.m.Dialog`. */
interface ContentDialogOpenPropertiesDialog extends ContentDialogOpenPropertiesBase<Dialog> {
	overlayType?: "Dialog";
	state?: ValueState | keyof typeof ValueState;
	beginButton?: ContentButtonConfig;
	endButton?: ContentButtonConfig;
}

/** Content mode for `sap.m.Popover`. No footer buttons or value state. */
interface ContentDialogOpenPropertiesPopover extends ContentDialogOpenPropertiesBase<Popover> {
	overlayType: "Popover";
	/** Control the popover opens by (`openBy()`). */
	dockingControl: Control;
	placement?: PlacementType | keyof typeof PlacementType;
}

/** Content mode for `sap.m.ResponsivePopover`. Footer buttons, no value state. */
interface ContentDialogOpenPropertiesResponsivePopover extends ContentDialogOpenPropertiesBase<ResponsivePopover> {
	overlayType: "ResponsivePopover";
	/** Control the popover opens by (`openBy()`). */
	dockingControl: Control;
	placement?: PlacementType | keyof typeof PlacementType;
	beginButton?: ContentButtonConfig;
	endButton?: ContentButtonConfig;
}

/** Properties for opening a content-mode (programmatic) dialog. */
export type ContentDialogOpenProperties =
	| ContentDialogOpenPropertiesDialog
	| ContentDialogOpenPropertiesPopover
	| ContentDialogOpenPropertiesResponsivePopover;

/** Properties passed to DialogManager.open() to configure and open a dialog. */
export type DialogOpenProperties = FragmentDialogOpenProperties | ContentDialogOpenProperties;

/**
 * Narrows open properties to the content-mode variant.
 *
 * @internal Exported so DialogManager can share the discriminator; not part of
 *   the consumer API and may change without a semver major bump.
 */
export function isContentProps(props: DialogOpenProperties): props is ContentDialogOpenProperties {
	return "content" in props && props.content !== undefined;
}

/**
 * Public contract for a dialog provider: the object returned by
 * `DialogManager.open()`. Consumers should type their variables and
 * dependencies against this interface rather than the concrete
 * `DialogProvider` class.
 */
export interface IDialogProvider {
	/** Returns the scoped dialog ID (unique per owner). */
	getId(): string;

	/**
	 * Opens the overlay control. Safe to call multiple times. A call while
	 * the provider is still opening is a no-op; subsequent calls in reuse
	 * mode re-open the cached dialog with the latest data.
	 */
	open(): Promise<void>;

	/**
	 * Closes the overlay control. If the overlay is still opening, the close
	 * is deferred until opening completes.
	 */
	close(): void;

	/**
	 * Attaches a one-time event handler to the overlay control. If the
	 * overlay is not yet open, the handler is deferred and attached once the
	 * overlay is built.
	 *
	 * @returns This instance for chaining.
	 */
	on(eventType: string, callback: (event: Event) => void): this;

	/**
	 * Attaches a persistent event handler to the overlay control. Unlike
	 * {@link IDialogProvider.on}, the handler remains attached across
	 * multiple open/close cycles.
	 *
	 * @returns This instance for chaining.
	 */
	onPersistent(eventType: string, callback: (event: Event) => void): this;

	/**
	 * Returns a Promise that resolves with the Event when the given event
	 * is next fired on the overlay control. If the dialog is closed before
	 * the event fires, the returned promise is rejected.
	 *
	 * Designed for async/await flows where a dialog has a single expected
	 * outcome (confirmation dialogs, result-returning dialogs, etc.).
	 *
	 * @example
	 * const provider = dialogManager.open({ ... });
	 * try {
	 *   const saveEvent = await provider.once("SAVE");
	 *   const formData = saveEvent.getParameter("data");
	 *   // process formData
	 * } catch {
	 *   // dialog was dismissed without saving
	 * }
	 */
	once(eventType: string): Promise<Event>;

	/** Returns the controller associated with this dialog, if one was loaded. */
	getController(): AbstractDialogController | undefined;

	/** Returns the configured cache mode. */
	getCacheMode(): "destroy" | "reuse";

	/**
	 * Replaces the data passed to `onData()` on the next open. Primarily
	 * used in reuse mode to update context between opens.
	 */
	updateData(data: object | null): void;

	/** Destroys the overlay control, its controller, and all handlers. */
	destroy(): void;
}

type DeferredEventHandler = {
	eventType: string;
	callback: (event: Event) => void;
	persistent?: boolean;
};

type OverlayControl = Dialog | Popover | ResponsivePopover;

/**
 * Manages the lifecycle of a single overlay control (Dialog, Popover, or ResponsivePopover).
 *
 * Handles fragment loading, controller instantiation, deferred event handlers,
 * open/close orchestration, dependent management, and optional instance caching.
 * Typically created and managed by {@link DialogManager} rather than used directly.
 *
 * @namespace ui5.misc.util.dialog
 * @since 0.1.0
 */
export default class DialogProvider extends EventProvider implements IDialogProvider {
	private _isOpened = false;
	private _isOpening = false;
	private _closeFired = false;
	// From the overlay's beforeClose until the cycle ends.
	private _closing = false;
	private _cancelPending = false;
	private _exitCalled = false;
	// Set in `destroy()`; checked after every `await` in `open()` so an
	// in-flight load resolving against a torn-down provider does not open an
	// orphaned overlay (FLP `Component.exit` race).
	private _destroyed = false;
	private readonly _props: DialogOpenProperties;
	private readonly _dialogModuleId: string;
	private readonly _controllerModuleId?: string;
	private _controller?: AbstractDialogController;
	private readonly _ownerComponent: Component;
	private _dialog: OverlayControl | null = null;
	private readonly _owner: View;
	private readonly _dockingControl: Control | undefined;
	private _closeEvents: string[];
	private readonly _dialogId: string;
	private _data: object | null;
	private readonly _dependentTarget: "owner" | "control" | "none";
	private readonly _cacheMode: "destroy" | "reuse";
	private readonly _lazyLibraries: readonly string[];
	private _deferredEventHandlers: DeferredEventHandler[] = [];
	private _openerElement: HTMLElement | null = null;
	private _needsFocusRestore = false;
	// Non-persistent handlers that are currently attached to `this._dialog` and
	// have not yet fired. Tracked so reuse-mode cleanup can detach them between
	// open/close cycles, preventing stale closures from leaking into the next
	// cycle.
	private _pendingOnceRegistrations: {
		eventType: string;
		wrapped: (event: Event) => void;
	}[] = [];
	private _reuseWarningEmitted = false;

	/**
	 * Creates a stable dialog ID scoped to the owner.
	 *
	 * @param props - Object containing `id` and `owner`
	 * @returns The scoped dialog ID
	 */
	public static createDialogId({
		id,
		owner,
	}: Pick<DialogOpenProperties, "id" | "owner">): string {
		return id ? owner.createId(id) : owner.getId();
	}

	/**
	 * Creates a provider bound to the owning component, driven by the given
	 * open properties. Typically instantiated by {@link DialogManager.open}
	 * rather than directly by consumers.
	 *
	 * @param ownerComponent - The owning UI5 component
	 * @param props - Fragment or content-mode open properties plus per-open data
	 */
	constructor(ownerComponent: Component, props: DialogOpenProperties) {
		super();
		this._dialogId = DialogProvider.createDialogId({
			id: props.id,
			owner: props.owner,
		});
		this._props = props;
		if (isContentProps(props)) {
			// Content mode: no fragment / controller modules to resolve.
			this._dialogModuleId = "";
			this._controllerModuleId = undefined;
		} else {
			this._dialogModuleId = props.fragmentName;
			this._controllerModuleId = props.controllerName;
		}
		this._owner = props.owner;
		this._dockingControl = props.dockingControl;
		this._data = props.data ?? null;
		this._closeEvents = [...(props.closeEvents ?? ["afterClose"])];
		this._ownerComponent = ownerComponent;
		this._dependentTarget = props.dependentTarget ?? "owner";
		this._cacheMode = props.cacheMode ?? "destroy";
		this._lazyLibraries = props.lazyLibraries ?? [];
	}

	/**
	 * Returns the view-scoped dialog ID used internally by
	 * {@link Fragment.load} and {@link DialogManager}'s registry.
	 */
	public getId(): string {
		return this._dialogId;
	}

	/**
	 * Opens the overlay control. On first call, loads the fragment and optionally
	 * its controller, or builds the content-mode shell. In "reuse" cache mode,
	 * subsequent calls re-invoke `onData()` without rebuilding the overlay.
	 *
	 * The returned promise rejects if any step throws (typically a rejection
	 * from the consumer's `onData()` or a fragment/library load failure).
	 * `DialogManager` catches the rejection, logs it, and destroys the
	 * half-built provider so a retry produces a fresh instance.
	 *
	 * @returns A promise that resolves when the overlay is open
	 */
	public async open(): Promise<void> {
		if (this._destroyed) return;
		if (this._isOpening) return;
		this._isOpening = true;

		try {
			if (this._closing && this._cacheMode === "reuse" && this._dialog) {
				// Close animation still running: sap.m would re-open after the old
				// cycle's afterClose, which would then end the new cycle. End the old
				// cycle now and re-open once the overlay is closed.
				const overlay = this._dialog;
				this._endCycle();
				await new Promise<void>((resolve) =>
					overlay.attachEventOnce("afterClose", () => resolve()),
				);
				if (this._destroyed) return;
			}

			// Specialist escape hatch: await explicit library loads before the
			// fragment parser runs. Needed only for libraries with non-trivial
			// async init (e.g. sap.ui.richtexteditor bundling TinyMCE).
			if (this._lazyLibraries.length > 0) {
				await Promise.all(this._lazyLibraries.map((name) => Lib.load({ name })));
				if (this._destroyed) return;
			}

			// Reuse mode is keyed off the cached dialog only. Content mode and
			// fragments without `controllerName` have no controller, and must
			// short-circuit just like the controllerful path; otherwise the
			// overlay is rebuilt on each reopen next to the cached one.
			if (this._cacheMode === "reuse" && this._dialog) {
				this._closeFired = false;
				this._exitCalled = false;

				const props = this._props;
				if (isContentProps(props)) {
					if (props.onData) {
						await props.onData(this._data);
					} else if (!this._reuseWarningEmitted) {
						this._reuseWarningEmitted = true;
						Log.getLogger("ui5.misc.util.dialog.DialogProvider").warning(
							`reuse-mode dialog "${this._dialogId}" opened without onData; caller is responsible for re-populating content between cycles`,
						);
					}
				} else {
					await this._controller?.onData(this._data);
				}
				if (this._destroyed) return;

				if (this._cancelPending) {
					this._cancelPending = false;
					if (this._isOpened) {
						// Re-open of a still-open overlay: close it for real, see below.
						this._closeOverlay();
					} else {
						this._endCycle();
					}
					return;
				}

				// Defensive: if close-path cleanup did not run (e.g. the previous
				// cycle ended via an unusual path), remove any lingering
				// non-persistent handlers before re-attaching deferred ones. Skip
				// while still open: those handlers belong to the live cycle.
				if (!this._isOpened) {
					this._detachPendingOnceHandlers();
				}

				for (const handler of this._deferredEventHandlers) {
					this._attachDeferredHandler(handler);
				}
				this._deferredEventHandlers = [];

				this._openOverlay();
				this._isOpened = true;

				if (this._cancelPending) {
					// Route through the dialog's own close machinery so the
					// overlay actually disappears: reuse-mode `onClose()` does
					// not call `_dialog.close()`, so a synthetic CLOSE here
					// would leave the visible overlay behind. The unified close
					// listener attached during open then handles `onClose()` +
					// CLOSE on its own.
					this._cancelPending = false;
					this._closeOverlay();
				}
				return;
			}

			// A destroy-mode provider re-opened after its close starts a fresh cycle.
			this._closeFired = false;
			this._exitCalled = false;

			const props = this._props;
			if (isContentProps(props)) {
				// Like the fragment path, build as the owner component so the
				// content, the shell, and the controls they create get an owner.
				const [overlay, pendingContent] = this._ownerComponent.runAsOwner(() => {
					const content =
						typeof props.content === "function" ? props.content() : props.content;
					return content instanceof Promise
						? [this._buildOverlay(props, [new BusyIndicator()]), content]
						: [this._buildOverlay(props, this._normalizeContentValue(content))];
				}) as [OverlayControl, Promise<ContentValue>?];
				this._dialog = overlay;

				let focusShellWhilePending = false;
				if (pendingContent) {
					const placeholder = overlay.getContent()[0];
					// Attached before any early return so late content is always handled.
					pendingContent
						.then((value) => {
							const controls = this._normalizeContentValue(value);
							// The placeholder dies with the overlay; nothing else owns these then.
							if (placeholder.isDestroyed()) {
								for (const c of controls) c.destroy();
								return;
							}
							if (focusShellWhilePending) overlay.setInitialFocus("");
							const index = overlay.indexOfContent(placeholder);
							// Removing the focused placeholder DOM would autoclose a popover.
							if (placeholder.getDomRef()?.contains(document.activeElement)) {
								overlay.focus();
							}
							placeholder.destroy();
							controls.forEach((c, i) => overlay.insertContent(c, index + i));
						})
						// Also catches a throw while wrapping or inserting the resolved value.
						.catch((error: unknown) => {
							if (focusShellWhilePending && !overlay.isDestroyed()) {
								overlay.setInitialFocus("");
							}
							if (placeholder.getDomRef()?.contains(document.activeElement)) {
								overlay.focus();
							}
							placeholder.destroy();
							Log.getLogger("ui5.misc.util.dialog.DialogProvider").error(
								`Content for dialog "${this._dialogId}" failed to load`,
								error instanceof Error
									? error.stack || error.message
									: String(error),
							);
						});
				}

				// One listener per shell: a re-open while OPENING or OPEN fires no afterOpen.
				const onAfterOpen = props.onAfterOpen as
					| ((overlay: OverlayControl) => void)
					| undefined;
				if (onAfterOpen) {
					this._dialog.attachEvent("afterOpen", (event: Event) =>
						onAfterOpen(event.getSource() as OverlayControl),
					);
				}

				// Before configure/onData so the content's bindings see the inherited models.
				if (this._dependentTarget === "owner") {
					this._owner.addDependent(this._dialog);
				} else if (this._dependentTarget === "control" && this._dockingControl) {
					this._dockingControl.addDependent(this._dialog);
				}

				(props.configure as ((overlay: OverlayControl) => void) | undefined)?.(
					this._dialog,
				);
				if (this._destroyed) return;

				if (pendingContent && !this._dialog.getInitialFocus()) {
					// UI5 would focus the placeholder's block layer, which swallows Escape.
					focusShellWhilePending = true;
					this._dialog.setInitialFocus(this._dialog);
				}

				if (props.onData) {
					await props.onData(this._data);
					if (this._destroyed) return;
				}

				this._attachUnifiedCloseListener();

				for (const handler of this._deferredEventHandlers) {
					this._attachDeferredHandler(handler);
				}
				this._deferredEventHandlers = [];

				if (this._cancelPending) {
					// close() arrived during an await above: end the cycle unshown.
					this._cancelPending = false;
					this._endCycle();
					return;
				}

				this._openOverlay();
				this._isOpened = true;

				if (this._cancelPending) {
					this._cancelPending = false;
					this._closeOverlay();
				}
				return;
			}

			// Kept local until the fragment loads: `destroy()` must not call
			// `onExit()` on a controller whose `onInit()` never ran.
			let controller: AbstractDialogController | undefined;
			if (this._controllerModuleId) {
				// Run the factories as the owner component so the controller
				// gets its manifest extensions and fragment controls get an owner.
				controller = (await this._ownerComponent.runAsOwner(() =>
					Controller.create({ name: this._controllerModuleId as string }),
				)) as AbstractDialogController;
				if (this._destroyed) return;
			}

			const loadedFragment = (await this._ownerComponent.runAsOwner(() =>
				Fragment.load({
					id: this._dialogId,
					name: this._dialogModuleId,
					// Without a dialog controller, handlers resolve against the owner's.
					controller: controller ?? this._owner.getController(),
				}),
			)) as Control | Control[];

			// `destroy()` may have fired while `Fragment.load` was in flight
			// (typical FLP `Component.exit` race). Tear down the freshly loaded
			// fragment instead of attaching it to the (now-disposed) view.
			if (this._destroyed) {
				if (loadedFragment) {
					if (Array.isArray(loadedFragment)) {
						for (const root of loadedFragment) {
							root?.destroy();
						}
					} else {
						(loadedFragment as OverlayControl).destroy();
					}
				}
				return;
			}

			if (Array.isArray(loadedFragment)) {
				throw new Error(
					`Fragment "${this._dialogModuleId}" must have a single root control, but returned an array.`,
				);
			}
			this._dialog = loadedFragment as OverlayControl;
			this._controller = controller;

			if (this._dependentTarget === "owner") {
				this._owner.addDependent(this._dialog);
			} else if (this._dependentTarget === "control" && this._dockingControl) {
				this._dockingControl.addDependent(this._dialog);
			}

			if (this._controller) {
				this._controller.setOwnerComponent(this._ownerComponent);
				this._controller.setFragmentId(this._dialogId);
				this._controller.setRootControl(this._dialog);
				this._controller.onInit();
				await this._controller.onData(this._data);
				if (this._destroyed) return;
				this._controller.onBeforeRendering();
			}

			this._attachUnifiedCloseListener();

			for (const handler of this._deferredEventHandlers) {
				this._attachDeferredHandler(handler);
			}
			this._deferredEventHandlers = [];

			this._openOverlay();

			if (this._controller) {
				this._controller.onAfterRendering();
			}

			if (this._cancelPending) {
				this._cancelPending = false;
				if (this._cacheMode === "reuse") {
					// Same routing as the reuse re-open path: reuse-mode
					// `onClose()` would leave the opened overlay on screen.
					this._isOpened = true;
					this._closeOverlay();
				} else {
					this._endCycle();
				}
				return;
			}

			this._isOpened = true;
		} finally {
			this._isOpening = false;
		}
	}

	/**
	 * Attaches a deferred handler to the current dialog. Persistent handlers
	 * are attached as normal long-lived listeners. Non-persistent handlers are
	 * wrapped so that the wrapper self-detaches on first fire (replacing the
	 * behaviour of `attachEventOnce`) and is tracked in
	 * `_pendingOnceRegistrations` so reuse-mode cleanup can detach it
	 * explicitly if it never fires.
	 */
	private _attachDeferredHandler(handler: DeferredEventHandler): void {
		if (!this._dialog) return;
		if (handler.persistent) {
			this._dialog.attachEvent(handler.eventType, handler.callback);
			return;
		}
		const userCallback = handler.callback;
		const eventType = handler.eventType;
		const wrapped = (event: Event) => {
			// `this._dialog` may already be null when an earlier listener on the
			// same event triggered `onClose()` synchronously. That happens when
			// the user registers `.on(CLOSE_EVENT, ...)` on the same name that
			// also appears in the provider's `closeEvents` configuration. The
			// close listener attaches first and fires first, nulling `_dialog`
			// before `wrapped` runs. The detach is moot in that case (the
			// dialog is gone) and `_pendingOnceRegistrations` has already been
			// cleared by `onClose`, so we just run the user callback.
			if (this._dialog !== null) {
				this._dialog.detachEvent(eventType, wrapped);
				this._pendingOnceRegistrations = this._pendingOnceRegistrations.filter(
					(r) => r.wrapped !== wrapped,
				);
			}
			userCallback(event);
		};
		this._dialog.attachEvent(eventType, wrapped);
		this._pendingOnceRegistrations.push({ eventType, wrapped });
	}

	/**
	 * Detaches any non-persistent handlers that are still attached to the
	 * current dialog. Called on close in reuse mode, on open in reuse mode,
	 * and from {@link destroy}, so stale closures do not leak across cycles.
	 *
	 * The registration list only gets entries inside
	 * {@link _attachDeferredHandler}, which itself is only reached after
	 * `_dialog` has been assigned. If `_dialog` is null (destroy called
	 * before open or after teardown), the list is also empty and the loop
	 * is skipped.
	 */
	private _detachPendingOnceHandlers(): void {
		if (!this._dialog) {
			this._pendingOnceRegistrations = [];
			return;
		}
		for (const r of this._pendingOnceRegistrations) {
			this._dialog.detachEvent(r.eventType, r.wrapped);
		}
		this._pendingOnceRegistrations = [];
	}

	/**
	 * Normalises a synchronous content value into the array shape UI5 expects
	 * on the overlay's content aggregation. Strings are wrapped in a
	 * `sap.m.Text`; everything else is passed through (single control wrapped
	 * in a one-element array).
	 */
	private _normalizeContentValue(value: ContentValue): Control[] {
		if (typeof value === "string") return [new Text({ text: value })];
		return Array.isArray(value) ? value : [value];
	}

	/**
	 * Builds the overlay control instance from content-mode open properties
	 * around the given content controls.
	 */
	private _buildOverlay(props: ContentDialogOpenProperties, content: Control[]): OverlayControl {
		const overlayType = props.overlayType ?? "Dialog";

		if (overlayType === "Dialog") {
			const dialogProps = props as ContentDialogOpenPropertiesDialog;
			return new Dialog({
				id: this._dialogId,
				title: dialogProps.title,
				state: dialogProps.state,
				contentWidth: dialogProps.contentWidth,
				contentHeight: dialogProps.contentHeight,
				content,
				beginButton: dialogProps.beginButton
					? this._buildButton(dialogProps.beginButton)
					: undefined,
				endButton: dialogProps.endButton
					? this._buildButton(dialogProps.endButton)
					: undefined,
			});
		}

		if (overlayType === "Popover") {
			const popoverProps = props as ContentDialogOpenPropertiesPopover;
			return new Popover({
				id: this._dialogId,
				title: popoverProps.title,
				placement: popoverProps.placement,
				contentWidth: popoverProps.contentWidth,
				contentHeight: popoverProps.contentHeight,
				content,
			});
		}

		if (overlayType === "ResponsivePopover") {
			const rpProps = props as ContentDialogOpenPropertiesResponsivePopover;
			return new ResponsivePopover({
				id: this._dialogId,
				title: rpProps.title,
				placement: rpProps.placement,
				contentWidth: rpProps.contentWidth,
				contentHeight: rpProps.contentHeight,
				content,
				beginButton: rpProps.beginButton
					? this._buildButton(rpProps.beginButton)
					: undefined,
				endButton: rpProps.endButton ? this._buildButton(rpProps.endButton) : undefined,
			});
		}

		throw new Error(`DialogProvider: unknown overlayType "${overlayType as string}"`);
	}

	/**
	 * Builds a sap.m.Button from a content-mode button shorthand. The press
	 * handler receives the original press event and a close helper bound to
	 * this provider's close().
	 */
	private _buildButton(config: ContentButtonConfig): Button {
		const { press } = config;
		return new Button({
			text: config.text,
			type: config.type,
			// Omit the key without a handler: `press: undefined` throws in applySettings.
			...(press && { press: (event: Event) => press(event, () => this.close()) }),
		});
	}

	/**
	 * Attaches the unified close-event listeners that translate overlay
	 * close events into the provider's `onClose()` + `CLOSE` event. Shared
	 * by fragment-mode and content-mode open paths.
	 */
	private _attachUnifiedCloseListener(): void {
		// Callers only reach here after `_dialog` is assigned.
		const dialog = this._dialog!;
		if (this._hasCloseMethod()) {
			dialog.attachEvent("beforeClose", () => {
				this._closing = true;
			});
			if (!this._closeEvents.includes("afterClose")) {
				this._closeEvents.push("afterClose");
			}
		} else {
			// Overlay types without a native close() method (e.g. custom
			// overlays) do not fire sap.m.Dialog-specific events: strip
			// any default or configured "afterClose" and route close
			// signals through INTERNAL_CLOSE.
			this._closeEvents = this._closeEvents.filter((e) => e !== "afterClose");
			if (!this._closeEvents.includes("INTERNAL_CLOSE")) {
				this._closeEvents.push("INTERNAL_CLOSE");
			}
		}

		for (const eventType of this._closeEvents) {
			dialog.attachEvent(eventType, () => this._endCycle());
		}
	}

	/** Ends the current cycle once: runs `onClose()`, then fires the provider's `CLOSE`. */
	private _endCycle(): void {
		this._closing = false;
		if (this._closeFired) return;
		this._closeFired = true;
		this.onClose();
		this.fireEvent("CLOSE");
	}

	private _openOverlay(): void {
		if (!this._dialog) return;
		// A re-open while open would capture focus inside the overlay.
		if (!this._isOpened) {
			this._openerElement = document.activeElement as HTMLElement | null;
			// sap.m.Popover.close() restores focus itself, but a light dismiss or
			// a destroy while open does not; see onClose().
			this._needsFocusRestore = "openBy" in this._dialog;
		}
		if ("openBy" in this._dialog) {
			// Popover/ResponsivePopover have no open(); without a docking
			// control they would silently never show.
			if (!this._dockingControl) {
				throw new Error(
					`Overlay "${this._dialogId}" requires openBy(); pass a dockingControl.`,
				);
			}
			this._dialog.openBy(this._dockingControl);
		} else if ("open" in this._dialog) {
			this._dialog.open();
		}
	}

	/**
	 * Destroys the overlay, which also removes it from its dependent parent,
	 * and runs the content-mode `onDestroy` hook.
	 */
	private _destroyOverlay(): void {
		if (!this._dialog) return;
		this._dialog.destroy();
		this._dialog = null;
		try {
			this._props.onDestroy?.();
		} catch (error) {
			Log.getLogger("ui5.misc.util.dialog.DialogProvider").error(
				`onDestroy for dialog "${this._dialogId}" threw`,
				error instanceof Error ? error.stack || error.message : String(error),
			);
		}
	}

	private _hasCloseMethod(): boolean {
		return this._dialog !== null && "close" in this._dialog;
	}

	/**
	 * Closes the overlay control. If the overlay is still opening, the close is
	 * deferred until opening completes.
	 */
	public close(): void {
		if (this._isOpening) {
			this._cancelPending = true;
			return;
		}
		this._closeOverlay();
	}

	private _closeOverlay(): void {
		if (!this._dialog) return;
		if (this._hasCloseMethod()) {
			this._dialog.close();
		} else {
			// Fire INTERNAL_CLOSE on the dialog so it flows through the
			// unified cleanup listener attached in open(). This ensures
			// onClose() runs and the provider's CLOSE event still fires.
			this._dialog.fireEvent("INTERNAL_CLOSE");
		}
	}

	/**
	 * Subclass hook invoked on every soft-close path (event-driven dialog
	 * dismissal). Not invoked on {@link destroy}; subclasses that need a
	 * single teardown hook for both paths should override `destroy` instead.
	 * Override to perform additional teardown; call `super.onClose()` first.
	 */
	protected onClose(): void {
		if (this._controller && !this._exitCalled) {
			this._exitCalled = true;
			this._controller.onExit();
		}

		// In reuse mode the dialog stays alive across cycles, so any
		// non-persistent handlers that were never fired must be detached
		// explicitly. In destroy mode the dialog is about to be destroyed,
		// but we still clear the registry to drop references.
		if (this._cacheMode === "reuse") {
			this._detachPendingOnceHandlers();
		} else {
			this._pendingOnceRegistrations = [];
		}

		if (this._cacheMode === "destroy") {
			this._controller?.setRootControl(undefined);
			this._controller = undefined;
			this._destroyOverlay();
		}

		this._isOpened = false;

		// Restore focus to the element that triggered the open, but only when
		// focus fell to body (overlay destroyed while focused). sap.m.Dialog
		// and Popover.close() restore focus themselves, and after a light
		// dismiss the user has already moved focus elsewhere.
		if (
			this._needsFocusRestore &&
			this._openerElement &&
			(document.activeElement === null || document.activeElement === document.body) &&
			document.body.contains(this._openerElement)
		) {
			this._openerElement.focus();
		}
		this._openerElement = null;
		this._needsFocusRestore = false;
	}

	/**
	 * Attaches a one-time event handler to the overlay control. If the overlay
	 * is not yet open, the handler is deferred and attached once the overlay
	 * is built.
	 *
	 * Calling `.on()` repeatedly with the same `(eventType, callback)` pair
	 * adds a separate listener each time; the library does not dedupe by
	 * identity. The layering matches `EventProvider.attachEvent` semantics:
	 * each registered callback fires once when the event fires next, in
	 * registration order. This is intentional so that distinct callbacks for
	 * the same event compose; no `.off()` counterpart is exposed because the
	 * one-shot listener auto-detaches on close (destroy mode) or cycle end
	 * (reuse mode).
	 *
	 * @param eventType - The event name to listen for
	 * @param callback - The handler function
	 * @returns This instance for chaining
	 */
	public on(eventType: string, callback: (event: Event) => void): this {
		if (this._isOpened && this._dialog) {
			// Route through `_attachDeferredHandler` so the wrapper lands in
			// `_pendingOnceRegistrations` and reuse-mode close cleanup can
			// detach it. A direct `attachEventOnce` here would leave an unfired
			// wrapper bound to the reused dialog across cycles.
			this._attachDeferredHandler({ eventType, callback });
		} else {
			this._deferredEventHandlers.push({ eventType, callback });
		}
		return this;
	}

	/**
	 * Attaches a persistent event handler to the overlay control. Unlike
	 * {@link on}, the handler remains attached across multiple open/close
	 * cycles. Repeated calls with the same `(eventType, callback)` pair layer
	 * additional listeners; see {@link on} for the layering rationale.
	 *
	 * @param eventType - The event name to listen for
	 * @param callback - The handler function
	 * @returns This instance for chaining
	 */
	public onPersistent(eventType: string, callback: (event: Event) => void): this {
		if (this._isOpened && this._dialog) {
			this._dialog.attachEvent(eventType, callback);
		} else {
			this._deferredEventHandlers.push({ eventType, callback, persistent: true });
		}
		return this;
	}

	/**
	 * Returns a Promise that resolves with the Event when the specified event is
	 * next fired on the overlay control.
	 *
	 * The promise rejects with an Error if the dialog is closed or destroyed
	 * before the target event fires. This includes user-initiated close via
	 * `close()`, cleanup via `destroy()`, any close-event path configured
	 * in `closeEvents`, and the destroy-driven cleanup `DialogManager`
	 * runs when an open path fails.
	 *
	 * Designed for async/await flows where a dialog has a single expected
	 * outcome such as confirmation dialogs or result-returning dialogs.
	 *
	 * The promise does not impose a timeout. If neither the awaited event
	 * nor any close path fires, it stays pending indefinitely. The library
	 * has no basis for picking a default deadline (a confirm dialog wants
	 * seconds, a worklist could need minutes); consumers that need one
	 * wrap the call in `Promise.race` with their own timer.
	 *
	 * @param eventType - The event name to wait for
	 * @returns A promise that resolves with the event, or rejects if the
	 *          dialog closes first
	 *
	 * @example
	 * const provider = this._dialogManager.open({
	 *   id: "confirmDelete",
	 *   owner: this.getView(),
	 *   fragmentName: "ConfirmDialog",
	 * });
	 *
	 * try {
	 *   const event = await provider.once("CONFIRM");
	 *   const reason = event.getParameter("reason") as string;
	 *   // proceed with deletion
	 * } catch {
	 *   // user cancelled or dismissed the dialog
	 * }
	 *
	 * @example
	 * // Adding a deadline:
	 * const event = await Promise.race([
	 *   provider.once("CONFIRM"),
	 *   new Promise<never>((_, reject) =>
	 *     setTimeout(() => reject(new Error("dialog timeout")), 30_000),
	 *   ),
	 * ]);
	 */
	public once(eventType: string): Promise<Event> {
		if (this._destroyed) {
			return Promise.reject(
				new Error(
					`DialogProvider.once("${eventType}"): dialog closed before event was fired`,
				),
			);
		}
		const { promise, resolve, reject } = Promise.withResolvers<Event>();

		if (this._isOpened && this._dialog) {
			// Route through `_attachDeferredHandler` so the wrapper is tracked
			// in `_pendingOnceRegistrations` and detached on close. See `on()`
			// for the underlying reuse-mode leak this guards against.
			this._attachDeferredHandler({ eventType, callback: resolve });
		} else {
			this._deferredEventHandlers.push({ eventType, callback: resolve });
		}

		// Reject on CLOSE if the awaited event has not fired first.
		// Covers user-driven close, destroy(), and the destroy-driven
		// cleanup DialogManager runs on a failed open. Deferred one microtask
		// so an awaited event that is also a closeEvent, whose close listener
		// fires CLOSE before the once() handler runs, still resolves.
		this.attachEventOnce("CLOSE", () => {
			queueMicrotask(() => {
				reject(
					new Error(
						`DialogProvider.once("${eventType}"): dialog closed before event was fired`,
					),
				);
			});
		});

		return promise;
	}

	/**
	 * Returns the controller associated with this dialog, if one was loaded.
	 *
	 * @returns The dialog controller or undefined
	 */
	public getController(): AbstractDialogController | undefined {
		return this._controller;
	}

	/**
	 * Returns the cache mode for this provider.
	 *
	 * @returns "destroy" or "reuse"
	 */
	public getCacheMode(): "destroy" | "reuse" {
		return this._cacheMode;
	}

	/**
	 * Replaces the data that will be passed to `onData()` on the next open.
	 *
	 * @param data - New data payload
	 */
	public updateData(data: object | null): void {
		this._data = data;
	}

	/**
	 * Destroys the overlay control, its controller, and all deferred handlers.
	 *
	 * Fires the provider's `CLOSE` event before tearing down so any pending
	 * `once()` promises reject with the standard "dialog closed before event
	 * was fired" reason instead of hanging forever.
	 */
	public override destroy(): void {
		// Set the destroyed flag synchronously before any potential
		// re-entrancy. An in-flight `open()` resumes after each `await` by
		// checking `_destroyed`, so flipping this first guarantees the resumed
		// continuation bails out instead of attaching an orphaned overlay.
		this._destroyed = true;
		// Fire CLOSE first so pending once() promises resolve their
		// `attachEventOnce("CLOSE", ...)` listener before the EventProvider
		// bus is torn down by super.destroy() below.
		if (!this._closeFired) {
			this._closeFired = true;
			this.fireEvent("CLOSE");
		}
		this._detachPendingOnceHandlers();
		// Same order as onClose(): onExit() runs while the fragment is alive.
		if (this._controller && !this._exitCalled) {
			this._exitCalled = true;
			this._controller.onExit();
		}
		this._destroyOverlay();
		if (this._controller) {
			this._controller.setRootControl(undefined);
			this._controller = undefined;
		}
		this._deferredEventHandlers = [];
		this._openerElement = null;
		this._needsFocusRestore = false;
		this._isOpened = false;
		this._isOpening = false;
		super.destroy();
	}
}
