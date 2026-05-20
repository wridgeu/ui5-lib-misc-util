import Log from "sap/base/Log";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import type { ButtonType, PlacementType } from "sap/m/library";
import Popover from "sap/m/Popover";
import ResponsivePopover from "sap/m/ResponsivePopover";
import Text from "sap/m/Text";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import type ManagedObject from "sap/ui/base/ManagedObject";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import Fragment from "sap/ui/core/Fragment";
import Lib from "sap/ui/core/Lib";
import type { ValueState } from "sap/ui/core/library";
import Controller from "sap/ui/core/mvc/Controller";
import type AbstractDialogController from "./AbstractDialogController";

/**
 * Anything that can own a dialog in the UI5 dependent chain. UI5's runtime
 * exposes `addDependent`/`removeDependent` on every `Element` (View, Control)
 * and on `UIComponent`, and `createId` on `View`, `Controller`, and
 * `UIComponent`. The OpenUI5 TypeScript bundle does not surface those
 * methods on `ManagedObject`, so the structural shape is restated here to
 * keep the field assignable from any concrete donor without forcing a cast
 * at every call site. `getController` is optional: a View has one, and
 * fragments loaded without a `controllerName` resolve handlers against it.
 */
export type DialogOwner = ManagedObject & {
	addDependent(dependent: Control): unknown;
	removeDependent(dependent: Control): unknown;
	createId(id: string): string;
	getId(): string;
	getController?(): Controller;
};

/** Configuration for a fragment-based dialog (default mode). */
export interface FragmentDialogConfiguration {
	/** Fragment name relative to component namespace + fragmentBasePath */
	fragmentName: string;
	/** Controller name relative to component namespace + controllerBasePath (omit to use parent controller) */
	controllerName?: string;
	/** Events that trigger dialog close (default: ["afterClose"]) */
	closeEvents?: readonly string[];
	/**
	 * Cache mode: "destroy" recreates the fragment, controller, and any DOM
	 * state on each open; "reuse" caches the instance and only re-invokes
	 * `onData()` between opens.
	 *
	 * Reuse mode preserves form state by design: two-way bound model values,
	 * input contents, scroll positions, and any DOM-only state (validation
	 * markers, expanded sections, selected items) survive a close/reopen
	 * cycle. `onInit()` runs only on the first open; `onData(data)` runs on
	 * every open and is the explicit reset point for state the consumer
	 * wants cleared between cycles. Pick "destroy" when the simpler
	 * recreate-everything semantics fit; pick "reuse" when carrying state
	 * across opens is the goal and `onData()` resets exactly what needs
	 * resetting.
	 */
	cacheMode?: "destroy" | "reuse";
	/**
	 * Where to call `addDependent()`. Determines the dialog's parent in
	 * UI5's control hierarchy, which in turn determines which models
	 * propagate into the dialog via inheritance.
	 *
	 * - `"rootView"` (default): the dialog inherits the root view's models
	 *   (typically `i18n`, the named OData/JSON models bound at component
	 *   level, and any view-level overrides). Standard choice for modal
	 *   dialogs.
	 * - `"control"`: the dialog inherits the docking control's models.
	 *   Useful when a popover docks to a control whose binding context
	 *   already carries the data the popover should bind to. Requires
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
	dependentTarget?: "rootView" | "control" | "none";
	/**
	 * Specialist escape hatch: UI5 libraries to fully load (via `Lib.load()`)
	 * **before** `Fragment.load()` is called. In most cases you do NOT need
	 * this. Declaring libraries as `{ "lazy": true }` in the component's
	 * `manifest.json` is sufficient, because UI5's XML fragment parser
	 * auto-resolves missing libraries on demand.
	 *
	 * Use this **only** when a library has non-trivial async initialization
	 * (e.g., `sap.ui.richtexteditor` which bundles TinyMCE as a third-party
	 * dependency) and you see race conditions where controls render before
	 * their secondary deps are ready. The explicit pre-load gives the
	 * library's own `init()` code a chance to await its third-party deps
	 * before the fragment parser instantiates any controls.
	 *
	 * @example
	 * configuration: {
	 *   fragmentName: "NotesDialog",
	 *   controllerName: "NotesDialog",
	 *   lazyLibraries: ["sap.ui.richtexteditor"],
	 * }
	 */
	lazyLibraries?: readonly string[];
}

/** Button shorthand for content-mode dialog shells. */
export interface ContentButtonConfig {
	/** Button label. */
	text: string;
	/** UI5 ButtonType. */
	type?: ButtonType;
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
	 * Owner of the dialog. Donates model context via the dependent chain and
	 * scopes the dialog ID. Typically `this.getView()`; a UIComponent or any
	 * other ManagedObject that exposes `addDependent` and `createId` is also
	 * accepted.
	 */
	owner: DialogOwner;
	/** Data to pass to the dialog controller's onData() */
	data?: object | null;
	/** Control to dock a Popover/ResponsivePopover to (required for those; `open()` rejects without it) */
	dockingControl?: Control;
}

/** Properties for opening a fragment-based dialog. */
export interface FragmentDialogOpenProperties extends BaseDialogOpenProperties {
	/** Fragment-mode configuration. */
	configuration: FragmentDialogConfiguration;
	/** Discriminator pin: fragment mode has no top-level `content`. */
	content?: never;
}

/** Synchronous content value passed to a content-mode dialog. */
type ContentValue = Control | Control[] | string;

/** Shared content-mode fields independent of overlayType. */
interface ContentDialogOpenPropertiesBase extends BaseDialogOpenProperties {
	/** Discriminator pin: content mode has no nested `configuration`. */
	configuration?: never;
	/**
	 * Overlay content. UI5 controls go into the overlay's content aggregation;
	 * the provider takes ownership and destroys them with the overlay. Callers
	 * that hold external references to these controls and reuse them across
	 * `open()` calls must use `cacheMode: "reuse"` or rebuild the controls per
	 * call.
	 *
	 * Strings are wrapped in a `sap.m.Text` automatically. Binding expressions
	 * in string content (e.g. `{i18n>foo}`) resolve through UI5's standard
	 * property-binding parser via the dialog's inherited model context. Escape
	 * literal braces with `\{`.
	 *
	 * Also accepts a `Promise<Control | Control[] | string>`. When a Promise
	 * is passed, the overlay opens immediately in `busy` state with
	 * `busyIndicatorDelay` set to `0` and populates the content area when the
	 * Promise resolves. On rejection the busy indicator clears and the
	 * content area stays empty so consumers can attach their own `.catch()`
	 * upstream to surface errors. In `cacheMode: "reuse"` the Promise is
	 * awaited once on the first open; subsequent reopens show the cached
	 * content. Use `onData` for per-open async refresh in reuse mode.
	 */
	content: ContentValue | Promise<ContentValue>;

	/** Overlay title. Plain string; binding expressions are not parsed. */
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
	configure?: (overlay: Dialog | Popover | ResponsivePopover) => void;

	/**
	 * Async data load / per-open reset. Replaces `AbstractDialogController.onData`
	 * in content mode. In `cacheMode: "reuse"` this runs on every open and is
	 * the explicit reset point.
	 */
	onData?: (data: object | null) => void | Promise<void>;

	/**
	 * Fires after the overlay's open animation completes. Use this for focus
	 * management or post-open instrumentation. Prefer the declarative
	 * `initialFocus` association via `configure` for static focus targets.
	 */
	onAfterOpen?: (overlay: Dialog | Popover | ResponsivePopover) => void;

	/**
	 * Runs once on `provider.destroy()`. Cleanup hook for caller-owned state.
	 * Note this is distinct from fragment-mode
	 * `AbstractDialogController.onExit`, which fires on every close in destroy
	 * mode; in content mode the per-close hook is `closeEvents` plus
	 * `provider.on("CLOSE", ...)`.
	 */
	onDestroy?: () => void;

	/**
	 * Additional overlay events that close the dialog. The provider always
	 * treats `afterClose` as a close trigger; entries here are appended.
	 */
	closeEvents?: readonly string[];

	/**
	 * `destroy` (default) recreates the overlay shell on every open and
	 * destroys it on close. `reuse` keeps the overlay instance across
	 * cycles; `onData` is the per-open reset point for state the consumer
	 * wants cleared between cycles.
	 */
	cacheMode?: "destroy" | "reuse";

	/**
	 * Where to call `addDependent()` so view-level models propagate into
	 * the overlay. `"rootView"` attaches to the `owner`. `"control"`
	 * attaches to `dockingControl` (popovers). `"none"` skips
	 * `addDependent` entirely; the caller is responsible for setting any
	 * models the overlay's bindings reach for. Defaults to `"control"`
	 * when `overlayType` is `"Popover"` or `"ResponsivePopover"` and
	 * `dockingControl` is set; `"rootView"` otherwise.
	 */
	dependentTarget?: "rootView" | "control" | "none";

	/**
	 * UI5 libraries to pre-load before the overlay opens. Use only when a
	 * library has non-trivial async init (e.g. `sap.ui.richtexteditor`).
	 * Matches the fragment-mode escape hatch.
	 */
	lazyLibraries?: readonly string[];
}

/** Content mode for `sap.m.Dialog`. */
interface ContentDialogOpenPropertiesDialog extends ContentDialogOpenPropertiesBase {
	overlayType?: "Dialog";
	state?: ValueState;
	beginButton?: ContentButtonConfig;
	endButton?: ContentButtonConfig;
}

/** Content mode for `sap.m.Popover`. No footer buttons or value state. */
interface ContentDialogOpenPropertiesPopover extends ContentDialogOpenPropertiesBase {
	overlayType: "Popover";
	placement?: PlacementType;
}

/** Content mode for `sap.m.ResponsivePopover`. Footer buttons, no value state. */
interface ContentDialogOpenPropertiesResponsivePopover extends ContentDialogOpenPropertiesBase {
	overlayType: "ResponsivePopover";
	placement?: PlacementType;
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

/** Narrows open properties to the content-mode variant. */
function isContentProps(props: DialogOpenProperties): props is ContentDialogOpenProperties {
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
	 * fragment loads.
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
	 * Replaces the data passed to the controller's `onData()` on the next
	 * open. Primarily used in reuse mode to update context between opens.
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
	private readonly _owner: DialogOwner;
	private readonly _dockingControl: Control | undefined;
	private _closeEvents: string[];
	private readonly _dialogId: string;
	private _data: object | null;
	private readonly _dependentTarget: "rootView" | "control" | "none";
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
	private _contentOnDestroy?: () => void;
	private _contentOnDestroyCalled = false;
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
	 * @param props - Fragment/controller configuration plus per-open data
	 */
	constructor(ownerComponent: Component, props: DialogOpenProperties) {
		super();
		this._dialogId = DialogProvider.createDialogId({
			id: props.id,
			owner: props.owner,
		});
		this._props = props;
		if (isContentProps(props)) {
			this._contentOnDestroy = props.onDestroy;
			// Content mode: no fragment / controller modules to resolve.
			this._dialogModuleId = "";
			this._controllerModuleId = undefined;
		} else {
			this._dialogModuleId = props.configuration.fragmentName;
			this._controllerModuleId = props.configuration.controllerName;
		}
		this._owner = props.owner;
		this._dockingControl = props.dockingControl;
		this._data = props.data ?? null;
		const source = isContentProps(props) ? props : props.configuration;
		this._closeEvents = [...(source.closeEvents ?? ["afterClose"])];
		this._ownerComponent = ownerComponent;
		const explicitTarget = source.dependentTarget;
		if (explicitTarget !== undefined) {
			this._dependentTarget = explicitTarget;
		} else if (
			isContentProps(props) &&
			(props.overlayType === "Popover" || props.overlayType === "ResponsivePopover") &&
			props.dockingControl !== undefined
		) {
			this._dependentTarget = "control";
		} else {
			this._dependentTarget = "rootView";
		}
		this._cacheMode = source.cacheMode ?? "destroy";
		this._lazyLibraries = source.lazyLibraries ?? [];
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
	 * its controller. In "reuse" cache mode, subsequent calls re-invoke
	 * `onData()` on the existing controller without reloading the fragment.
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
					} else if (!this._closeFired) {
						this._closeFired = true;
						this.onClose();
						this.fireEvent("CLOSE");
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
					return;
				}

				if (isContentProps(props) && props.onAfterOpen) {
					this._dialog.attachEventOnce("afterOpen", () => {
						if (this._destroyed) return;
						props.onAfterOpen!(this._dialog as Dialog | Popover | ResponsivePopover);
					});
				}
				return;
			}

			// A destroy-mode provider re-opened after its close starts a fresh cycle.
			this._closeFired = false;
			this._exitCalled = false;

			const props = this._props;
			if (isContentProps(props)) {
				this._dialog = this._buildOverlay(props);
				const contentIsPromise =
					typeof (props.content as { then?: unknown } | null | undefined)?.then ===
					"function";

				if (this._destroyed) {
					this._dialog.destroy();
					this._dialog = null;
					return;
				}

				props.configure?.(this._dialog);
				if (this._destroyed) {
					this._dialog.destroy();
					this._dialog = null;
					return;
				}

				if (props.onData) {
					await props.onData(this._data);
					if (this._destroyed) {
						this._dialog.destroy();
						this._dialog = null;
						return;
					}
				}

				if (this._dependentTarget === "rootView") {
					this._owner.addDependent(this._dialog);
				} else if (this._dependentTarget === "control" && this._dockingControl) {
					this._dockingControl.addDependent(this._dialog);
				}

				this._attachUnifiedCloseListener();

				for (const handler of this._deferredEventHandlers) {
					this._attachDeferredHandler(handler);
				}
				this._deferredEventHandlers = [];

				if (contentIsPromise) {
					// Zero the indicator delay so the busy state is visible from
					// the first paint instead of after UI5's default 1000 ms.
					this._dialog.setBusyIndicatorDelay(0);
					this._dialog.setBusy(true);
					(props.content as Promise<ContentValue>).then(
						(value) => {
							if (this._destroyed || !this._dialog) return;
							const controls = this._normalizeContentValue(value);
							const overlay = this._dialog as Dialog;
							overlay.removeAllContent();
							for (const c of controls) {
								overlay.addContent(c);
							}
							this._dialog.setBusy(false);
						},
						() => {
							if (this._destroyed || !this._dialog) return;
							this._dialog.setBusy(false);
						},
					);
				}

				this._openOverlay();

				if (this._cancelPending) {
					this._cancelPending = false;
					if (this._hasCloseMethod()) {
						(this._dialog as Dialog).close();
					} else {
						this._dialog.fireEvent("INTERNAL_CLOSE");
					}
					return;
				}

				if (props.onAfterOpen) {
					this._dialog.attachEventOnce("afterOpen", () => {
						if (this._destroyed) return;
						props.onAfterOpen!(this._dialog as Dialog | Popover | ResponsivePopover);
					});
				}

				this._isOpened = true;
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
					controller: controller ?? this._owner.getController?.(),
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

			if (this._dependentTarget === "rootView") {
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
				} else if (!this._closeFired) {
					this._closeFired = true;
					this.onClose();
					this.fireEvent("CLOSE");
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
	 * Builds the overlay control instance from content-mode open properties.
	 * When `props.content` is a Promise the overlay is built with an empty
	 * content array; the caller is responsible for populating it once the
	 * Promise resolves.
	 */
	private _buildOverlay(
		props: ContentDialogOpenProperties,
	): Dialog | Popover | ResponsivePopover {
		const overlayType = props.overlayType ?? "Dialog";
		const isPromise =
			typeof (props.content as { then?: unknown } | null | undefined)?.then === "function";
		const contentArray: Control[] = isPromise
			? []
			: this._normalizeContentValue(props.content as ContentValue);

		if (overlayType === "Dialog") {
			const dialogProps = props as ContentDialogOpenPropertiesDialog;
			return new Dialog({
				id: this._dialogId,
				title: dialogProps.title,
				state: dialogProps.state,
				contentWidth: dialogProps.contentWidth,
				contentHeight: dialogProps.contentHeight,
				content: contentArray,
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
				content: contentArray,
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
				content: contentArray,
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
		return new Button({
			text: config.text,
			type: config.type,
			press: config.press
				? (event: Event) => config.press!(event, () => this.close())
				: undefined,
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
			dialog.attachEvent(eventType, () => {
				if (this._closeFired) return;
				this._closeFired = true;
				this.onClose();
				this.fireEvent("CLOSE");
			});
		}
	}

	private _openOverlay(): void {
		if (!this._dialog) return;
		this._openerElement = document.activeElement as HTMLElement | null;
		// sap.m.Popover.close() restores focus itself, but a light dismiss or
		// a destroy while open does not; see onClose().
		this._needsFocusRestore = "openBy" in this._dialog;
		if ("openBy" in this._dialog) {
			// Popover/ResponsivePopover have no open(); without a docking
			// control they would silently never show.
			if (!this._dockingControl) {
				throw new Error(
					`Fragment "${this._dialogModuleId}" root requires openBy(); pass a dockingControl.`,
				);
			}
			this._dialog.openBy(this._dockingControl);
		} else if ("open" in this._dialog) {
			this._dialog.open();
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
		}

		if (this._cacheMode === "destroy" && this._dialog) {
			if (this._dependentTarget === "rootView") {
				this._owner.removeDependent(this._dialog);
			} else if (this._dependentTarget === "control" && this._dockingControl) {
				this._dockingControl.removeDependent(this._dialog);
			}
			this._dialog.destroy();
			this._dialog = null;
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
	 * is not yet open, the handler is deferred and attached once the fragment
	 * loads.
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
	 *   configuration: { fragmentName: "ConfirmDialog" },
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
	 * Replaces the data that will be passed to the controller's `onData()` on the next open.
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
		if (this._dialog) {
			if (this._dependentTarget === "rootView") {
				this._owner.removeDependent(this._dialog);
			} else if (this._dependentTarget === "control" && this._dockingControl) {
				this._dockingControl.removeDependent(this._dialog);
			}
			this._dialog.destroy();
		}
		if (this._controller) {
			this._controller.setRootControl(undefined);
			this._controller = undefined;
		}
		this._deferredEventHandlers = [];
		this._openerElement = null;
		this._needsFocusRestore = false;
		this._isOpened = false;
		this._isOpening = false;
		if (this._contentOnDestroy && !this._contentOnDestroyCalled) {
			this._contentOnDestroyCalled = true;
			this._contentOnDestroy();
		}
		super.destroy();
	}
}
