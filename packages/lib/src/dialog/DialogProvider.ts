import type Dialog from "sap/m/Dialog";
import type Popover from "sap/m/Popover";
import type ResponsivePopover from "sap/m/ResponsivePopover";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import Fragment from "sap/ui/core/Fragment";
import Lib from "sap/ui/core/Lib";
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import type AbstractDialogController from "./AbstractDialogController";

/** Configuration for a dialog fragment and its controller. */
export interface TDialogConfiguration {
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

/** Properties passed to DialogManager.open() to configure and open a dialog. */
export interface DialogOpenProperties {
	/** Unique ID for this dialog instance */
	id: string;
	/** Root view for dependent management and ID scoping */
	rootView: View;
	/** Data to pass to the dialog controller's onData() */
	data?: object | null;
	/** Dialog configuration */
	configuration: TDialogConfiguration;
	/** Control to dock a Popover/ResponsivePopover to */
	dockingControl?: Control;
}

/**
 * Public contract for a dialog provider: the object returned by
 * `DialogManager.open()`. Consumers should type their variables and
 * dependencies against this interface rather than the concrete
 * `DialogProvider` class.
 */
export interface IDialogProvider {
	/** Returns the scoped dialog ID (unique per root view). */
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
	private readonly _dialogModuleId: string;
	private readonly _controllerModuleId?: string;
	private _controller?: AbstractDialogController;
	private readonly _ownerComponent: Component;
	private _dialog: OverlayControl | null = null;
	private readonly _rootView: View;
	private readonly _dockingControl: Control | undefined;
	private readonly _closeEvents: string[];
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
		wrapped: (event?: Event) => void;
	}[] = [];

	/**
	 * Creates a stable dialog ID scoped to the root view.
	 *
	 * @param props - Object containing `id` and `rootView`
	 * @returns The scoped dialog ID
	 */
	public static createDialogId({
		id,
		rootView,
	}: Pick<DialogOpenProperties, "id" | "rootView">): string {
		return id ? rootView.createId(id) : rootView.getId();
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
			rootView: props.rootView,
		});
		this._dialogModuleId = props.configuration.fragmentName;
		this._controllerModuleId = props.configuration.controllerName;
		this._rootView = props.rootView;
		this._dockingControl = props.dockingControl;
		this._data = props.data ?? null;
		this._closeEvents = [...(props.configuration.closeEvents ?? ["afterClose"])];
		this._ownerComponent = ownerComponent;
		this._dependentTarget = props.configuration.dependentTarget ?? "rootView";
		this._cacheMode = props.configuration.cacheMode ?? "destroy";
		this._lazyLibraries = props.configuration.lazyLibraries ?? [];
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

			if (this._cacheMode === "reuse" && this._dialog && this._controller) {
				this._closeFired = false;
				this._exitCalled = false;
				await this._controller.onData(this._data);
				if (this._destroyed) return;

				if (this._cancelPending) {
					this._cancelPending = false;
					if (!this._closeFired) {
						this._closeFired = true;
						this.onClose();
						this.fireEvent("CLOSE");
					}
					return;
				}

				// Defensive: if close-path cleanup did not run (e.g. the previous
				// cycle ended via an unusual path), remove any lingering
				// non-persistent handlers before re-attaching deferred ones.
				this._detachPendingOnceHandlers();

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
					if (this._hasCloseMethod()) {
						(this._dialog as Dialog).close();
					} else {
						this._dialog.fireEvent("INTERNAL_CLOSE");
					}
				}
				return;
			}

			if (this._controllerModuleId) {
				this._controller = (await Controller.create({
					name: this._controllerModuleId,
				})) as AbstractDialogController;
				if (this._destroyed) return;
			}

			const loadedFragment = await Fragment.load({
				id: this._dialogId,
				name: this._dialogModuleId,
				controller: this._controller,
			});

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

			if (this._dependentTarget === "rootView") {
				this._rootView.addDependent(this._dialog);
			} else if (this._dependentTarget === "control" && this._dockingControl) {
				this._dockingControl.addDependent(this._dialog);
			}

			if (this._controller) {
				this._controller.setOwnerComponent(this._ownerComponent);
				this._controller.setFragmentId(this._dialogId);
				this._controller.setRootControl(this._dialog);
				this._controller.onInit();
				await this._controller.onData(this._data);
				if (this._destroyed) {
					this._dialog.destroy();
					return;
				}
				this._controller.onBeforeRendering();
			}

			if (this._hasCloseMethod()) {
				if (!this._closeEvents.includes("afterClose")) {
					this._closeEvents.push("afterClose");
				}
			} else {
				// Overlay types without a native close() method (e.g. custom
				// overlays) do not fire sap.m.Dialog-specific events, so strip
				// any default or configured "afterClose" in place and route
				// close signals through INTERNAL_CLOSE via the unified cleanup
				// listener below.
				for (let i = this._closeEvents.length - 1; i >= 0; i--) {
					if (this._closeEvents[i] === "afterClose") {
						this._closeEvents.splice(i, 1);
					}
				}
				if (!this._closeEvents.includes("INTERNAL_CLOSE")) {
					this._closeEvents.push("INTERNAL_CLOSE");
				}
			}

			for (const eventType of this._closeEvents) {
				this._dialog.attachEvent(eventType, () => {
					if (this._closeFired) return;
					this._closeFired = true;
					this.onClose();
					this.fireEvent("CLOSE");
				});
			}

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
				if (!this._closeFired) {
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
		const wrapped = (event?: Event) => {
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
			// UI5 always passes an Event for non-synthetic dispatches; the only
			// path that omits it is `fireEvent("INTERNAL_CLOSE")` for non-Dialog
			// overlays, which never lands here because INTERNAL_CLOSE is routed
			// through the close listener attached in open().
			userCallback(event as Event);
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

	private _openOverlay(): void {
		if (!this._dialog) return;
		this._openerElement = document.activeElement as HTMLElement | null;
		// sap.m.Dialog restores focus internally; Popover/ResponsivePopover do not.
		this._needsFocusRestore = "openBy" in this._dialog;
		if ("openBy" in this._dialog && this._dockingControl) {
			(this._dialog as Popover).openBy(this._dockingControl);
		} else if ("open" in this._dialog) {
			(this._dialog as Dialog).open();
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
		if (!this._dialog) return;
		if (this._hasCloseMethod()) {
			(this._dialog as Dialog).close();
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
				this._rootView.removeDependent(this._dialog);
			} else if (this._dependentTarget === "control" && this._dockingControl) {
				this._dockingControl.removeDependent(this._dialog);
			}
			this._dialog.destroy();
			this._dialog = null;
		}

		this._isOpened = false;

		// Restore focus to the element that triggered the open.
		// sap.m.Dialog handles focus restoration internally; only restore
		// for Popover/ResponsivePopover which do not.
		if (
			this._needsFocusRestore &&
			this._openerElement &&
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
	 *   rootView: this.getView(),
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
		const { promise, resolve, reject } = Promise.withResolvers<Event>();
		let settled = false;

		const eventHandler = (event: Event) => {
			if (settled) return;
			settled = true;
			resolve(event);
		};

		if (this._isOpened && this._dialog) {
			// Route through `_attachDeferredHandler` so the wrapper is tracked
			// in `_pendingOnceRegistrations` and detached on close. See `on()`
			// for the underlying reuse-mode leak this guards against.
			this._attachDeferredHandler({ eventType, callback: eventHandler });
		} else {
			this._deferredEventHandlers.push({ eventType, callback: eventHandler });
		}

		// Reject on CLOSE if the awaited event has not fired first.
		// Covers user-driven close, destroy(), and the destroy-driven
		// cleanup DialogManager runs on a failed open.
		this.attachEventOnce("CLOSE", () => {
			if (settled) return;
			settled = true;
			reject(
				new Error(
					`DialogProvider.once("${eventType}"): dialog closed before event was fired`,
				),
			);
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
		if (this._dialog) {
			if (this._dependentTarget === "rootView") {
				this._rootView.removeDependent(this._dialog);
			} else if (this._dependentTarget === "control" && this._dockingControl) {
				this._dockingControl.removeDependent(this._dialog);
			}
			this._dialog.destroy();
		}
		if (this._controller) {
			if (!this._exitCalled) {
				this._controller.onExit();
			}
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
