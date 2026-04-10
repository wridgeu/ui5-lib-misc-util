import type Dialog from "sap/m/Dialog";
import type Popover from "sap/m/Popover";
import type ResponsivePopover from "sap/m/ResponsivePopover";
import type Event from "sap/ui/base/Event";
import EventProvider from "sap/ui/base/EventProvider";
import type BaseObject from "sap/ui/base/Object";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import Fragment from "sap/ui/core/Fragment";
import Lib from "sap/ui/core/Lib";
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import type Context from "sap/ui/model/Context";
import type AbstractDialogController from "./AbstractDialogController";
import type { DialogOpenProperties, IDialogProvider } from "./types";

type DeferredEventHandler = {
	eventType: string;
	callback: (event?: Event) => void;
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
	private isOpened = false;
	private isOpening = false;
	private closeFired = false;
	private cancelPending = false;
	private exitCalled = false;
	private readonly dialogModuleId: string;
	private readonly controllerModuleId?: string;
	private controller?: AbstractDialogController;
	private readonly ownerComponent: Component;
	private dialog!: OverlayControl;
	private readonly rootView: View;
	private readonly dockingControl: Control | undefined;
	private readonly closeEvents: string[];
	private readonly _dialogId: string;
	private data: object | Context | BaseObject | null;
	private readonly dependentTarget: "rootView" | "control" | "none";
	private readonly cacheMode: "destroy" | "reuse";
	private readonly lazyLibraries: readonly string[];
	private deferredEventHandlers: DeferredEventHandler[] = [];
	private _openerElement: HTMLElement | null = null;
	private _needsFocusRestore = false;
	// Non-persistent handlers that are currently attached to `this.dialog` and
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

	constructor(ownerComponent: Component, props: DialogOpenProperties) {
		super();
		this._dialogId = DialogProvider.createDialogId({
			id: props.id,
			rootView: props.rootView,
		});
		this.dialogModuleId = props.configuration.fragmentName;
		this.controllerModuleId = props.configuration.controllerName;
		this.rootView = props.rootView;
		this.dockingControl = props.dockingControl as Control | undefined;
		this.data = props.data ?? null;
		this.closeEvents = [...(props.configuration.closeEvents ?? ["afterClose"])];
		this.ownerComponent = ownerComponent;
		this.dependentTarget = props.configuration.dependentTarget ?? "rootView";
		this.cacheMode = props.configuration.cacheMode ?? "destroy";
		this.lazyLibraries = props.configuration.lazyLibraries ?? [];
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
	 * @returns A promise that resolves when the overlay is open
	 */
	public async open(): Promise<void> {
		if (this.isOpening) return;
		this.isOpening = true;

		try {
			// Specialist escape hatch: await explicit library loads before the
			// fragment parser runs. Needed only for libraries with non-trivial
			// async init (e.g. sap.ui.richtexteditor bundling TinyMCE).
			if (this.lazyLibraries.length > 0) {
				await Promise.all(this.lazyLibraries.map((name) => Lib.load({ name })));
			}

			if (this.cacheMode === "reuse" && this.dialog && this.controller) {
				this.closeFired = false;
				this.exitCalled = false;
				await this.controller.onData(this.data);

				// Defensive: if close-path cleanup did not run (e.g. the previous
				// cycle ended via an unusual path), remove any lingering
				// non-persistent handlers before re-attaching deferred ones.
				this.detachPendingOnceHandlers();

				for (const handler of this.deferredEventHandlers) {
					this.attachDeferredHandler(handler);
				}
				this.deferredEventHandlers = [];

				this.openOverlay();
				this.isOpened = true;
				return;
			}

			if (this.controllerModuleId) {
				this.controller = (await Controller.create({
					name: this.controllerModuleId,
				})) as AbstractDialogController;
			}

			const loadedFragment = await Fragment.load({
				id: this._dialogId,
				name: this.dialogModuleId,
				controller: this.controller,
			});

			if (Array.isArray(loadedFragment)) {
				throw new Error(
					`Fragment "${this.dialogModuleId}" must have a single root control, but returned an array.`,
				);
			}
			this.dialog = loadedFragment as OverlayControl;

			if (this.dependentTarget === "rootView") {
				this.rootView.addDependent(this.dialog);
			} else if (this.dependentTarget === "control" && this.dockingControl) {
				(this.dockingControl as Control).addDependent(this.dialog);
			}

			if (this.controller) {
				this.controller.setOwnerComponent(this.ownerComponent);
				this.controller.setFragmentId(this._dialogId);
				this.controller.onInit();
				await this.controller.onData(this.data);
				this.controller.onBeforeRendering();
			}

			if (this.hasCloseMethod()) {
				if (!this.closeEvents.includes("afterClose")) {
					this.closeEvents.push("afterClose");
				}
			} else {
				// Overlay types without a native close() method (e.g. custom
				// overlays) do not fire sap.m.Dialog-specific events, so strip
				// any default or configured "afterClose" in place and route
				// close signals through INTERNAL_CLOSE via the unified cleanup
				// listener below.
				for (let i = this.closeEvents.length - 1; i >= 0; i--) {
					if (this.closeEvents[i] === "afterClose") {
						this.closeEvents.splice(i, 1);
					}
				}
				if (!this.closeEvents.includes("INTERNAL_CLOSE")) {
					this.closeEvents.push("INTERNAL_CLOSE");
				}
			}

			for (const eventType of this.closeEvents) {
				this.dialog.attachEvent(eventType, () => {
					if (this.closeFired) return;
					this.closeFired = true;
					this.onClose();
					this.fireEvent("CLOSE");
				});
			}

			for (const handler of this.deferredEventHandlers) {
				this.attachDeferredHandler(handler);
			}
			this.deferredEventHandlers = [];

			this.openOverlay();

			if (this.controller) {
				this.controller.onAfterRendering();
			}

			if (this.cancelPending) {
				this.cancelPending = false;
				if (!this.closeFired) {
					this.closeFired = true;
					this.onClose();
					this.fireEvent("CLOSE");
				}
				return;
			}

			this.isOpened = true;
		} finally {
			this.isOpening = false;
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
	private attachDeferredHandler(handler: DeferredEventHandler): void {
		if (handler.persistent) {
			this.dialog.attachEvent(handler.eventType, handler.callback);
			return;
		}
		const userCallback = handler.callback;
		const eventType = handler.eventType;
		const wrapped = (event?: Event) => {
			this.dialog.detachEvent(eventType, wrapped);
			this._pendingOnceRegistrations = this._pendingOnceRegistrations.filter(
				(r) => r.wrapped !== wrapped,
			);
			userCallback(event);
		};
		this.dialog.attachEvent(eventType, wrapped);
		this._pendingOnceRegistrations.push({ eventType, wrapped });
	}

	/**
	 * Detaches any non-persistent handlers that are still attached to the
	 * current dialog. Called on close in reuse mode and defensively on open
	 * in reuse mode so stale closures do not leak across cycles.
	 */
	private detachPendingOnceHandlers(): void {
		if (!this.dialog) {
			this._pendingOnceRegistrations = [];
			return;
		}
		for (const r of this._pendingOnceRegistrations) {
			this.dialog.detachEvent(r.eventType, r.wrapped);
		}
		this._pendingOnceRegistrations = [];
	}

	private openOverlay(): void {
		this._openerElement = document.activeElement as HTMLElement | null;
		// sap.m.Dialog restores focus internally; Popover/ResponsivePopover do not.
		this._needsFocusRestore = "openBy" in this.dialog;
		if ("openBy" in this.dialog && this.dockingControl) {
			(this.dialog as Popover).openBy(this.dockingControl);
		} else if ("open" in this.dialog) {
			(this.dialog as Dialog).open();
		}
	}

	private hasCloseMethod(): boolean {
		return "close" in this.dialog;
	}

	/**
	 * Closes the overlay control. If the overlay is still opening, the close is
	 * deferred until opening completes.
	 */
	public close(): void {
		if (this.isOpening) {
			this.cancelPending = true;
			return;
		}
		if (!this.dialog) return;
		if (this.hasCloseMethod()) {
			(this.dialog as Dialog).close();
		} else {
			// Fire INTERNAL_CLOSE on the dialog so it flows through the
			// unified cleanup listener attached in open(). This ensures
			// onClose() runs and the provider's CLOSE event still fires.
			this.dialog.fireEvent("INTERNAL_CLOSE");
		}
	}

	protected onClose(): void {
		if (this.controller && !this.exitCalled) {
			this.exitCalled = true;
			this.controller.onExit();
		}

		// In reuse mode the dialog stays alive across cycles, so any
		// non-persistent handlers that were never fired must be detached
		// explicitly. In destroy mode the dialog is about to be destroyed,
		// but we still clear the registry to drop references.
		if (this.cacheMode === "reuse") {
			this.detachPendingOnceHandlers();
		} else {
			this._pendingOnceRegistrations = [];
		}

		if (this.cacheMode === "destroy") {
			this.controller = undefined;
		}

		if (this.cacheMode === "destroy" && this.dialog) {
			if (this.dependentTarget === "rootView") {
				this.rootView.removeDependent(this.dialog);
			} else if (this.dependentTarget === "control" && this.dockingControl) {
				(this.dockingControl as Control).removeDependent(this.dialog);
			}
			this.dialog.destroy();
			(this.dialog as any) = null;
		}

		this.isOpened = false;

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
	 * is not yet open, the handler is deferred and attached once the fragment loads.
	 *
	 * @param eventType - The event name to listen for
	 * @param callback - The handler function
	 * @returns This instance for chaining
	 */
	public on(eventType: string, callback: (event?: Event) => void): this {
		if (this.isOpened) {
			this.dialog.attachEventOnce(eventType, callback);
		} else {
			this.deferredEventHandlers.push({ eventType, callback });
		}
		return this;
	}

	/**
	 * Attaches a persistent event handler to the overlay control. Unlike {@link on},
	 * the handler remains attached across multiple open/close cycles.
	 *
	 * @param eventType - The event name to listen for
	 * @param callback - The handler function
	 * @returns This instance for chaining
	 */
	public onPersistent(eventType: string, callback: (event?: Event) => void): this {
		if (this.isOpened) {
			this.dialog.attachEvent(eventType, callback);
		} else {
			this.deferredEventHandlers.push({ eventType, callback, persistent: true });
		}
		return this;
	}

	/**
	 * Returns a Promise that resolves with the Event when the specified event is
	 * next fired on the overlay control.
	 *
	 * The promise rejects with an Error if the dialog is closed or destroyed
	 * before the target event fires. This includes user-initiated close via
	 * `close()`, cleanup via `destroy()`, and any close-event path configured
	 * in `closeEvents`.
	 *
	 * Designed for async/await flows where a dialog has a single expected
	 * outcome such as confirmation dialogs or result-returning dialogs.
	 *
	 * @param eventType - The event name to wait for
	 * @returns A promise that resolves with the event, or rejects if the
	 *          dialog closes first
	 *
	 * @example
	 * // Confirmation dialog with async/await
	 * const provider = this.dialogManager.open({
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
	 */
	public once(eventType: string): Promise<Event> {
		return new Promise<Event>((resolve, reject) => {
			let settled = false;

			const eventHandler = (event?: Event) => {
				if (settled) return;
				settled = true;
				if (event) {
					resolve(event);
				} else {
					reject(
						new Error(
							`DialogProvider.once("${eventType}"): event fired without payload`,
						),
					);
				}
			};

			if (this.isOpened) {
				this.dialog.attachEventOnce(eventType, eventHandler);
			} else {
				this.deferredEventHandlers.push({
					eventType,
					callback: eventHandler,
				});
			}

			// Reject when the provider's CLOSE event fires if the event we're
			// waiting for has not fired first. The attached event handler
			// becomes a no-op via the `settled` guard.
			this.attachEventOnce("CLOSE", () => {
				if (settled) return;
				settled = true;
				reject(
					new Error(
						`DialogProvider.once("${eventType}"): dialog closed before event was fired`,
					),
				);
			});
		});
	}

	/**
	 * Returns the controller associated with this dialog, if one was loaded.
	 *
	 * @returns The dialog controller or undefined
	 */
	public getController(): AbstractDialogController | undefined {
		return this.controller;
	}

	/**
	 * Returns the cache mode for this provider.
	 *
	 * @returns "destroy" or "reuse"
	 */
	public getCacheMode(): "destroy" | "reuse" {
		return this.cacheMode;
	}

	/**
	 * Replaces the data that will be passed to the controller's `onData()` on the next open.
	 *
	 * @param data - New data payload
	 */
	public updateData(data: object | Context | BaseObject | null): void {
		this.data = data;
	}

	/**
	 * Destroys the overlay control, its controller, and all deferred handlers.
	 *
	 * Fires the provider's `CLOSE` event before tearing down so any pending
	 * `once()` promises reject with the standard "dialog closed before event
	 * was fired" reason instead of hanging forever.
	 */
	public override destroy(): void {
		// Fire CLOSE first so pending once() promises resolve their
		// `attachEventOnce("CLOSE", ...)` listener before the EventProvider
		// bus is torn down by super.destroy() below.
		if (!this.closeFired) {
			this.closeFired = true;
			this.fireEvent("CLOSE");
		}
		this.detachPendingOnceHandlers();
		if (this.dialog) {
			if (this.dependentTarget === "rootView") {
				this.rootView.removeDependent(this.dialog);
			} else if (this.dependentTarget === "control" && this.dockingControl) {
				(this.dockingControl as Control).removeDependent(this.dialog);
			}
			this.dialog.destroy();
		}
		if (this.controller) {
			if (!this.exitCalled) {
				this.controller.onExit();
			}
			this.controller = undefined;
		}
		this.deferredEventHandlers = [];
		this._openerElement = null;
		this._needsFocusRestore = false;
		this.isOpened = false;
		this.isOpening = false;
		super.destroy();
	}
}

// Re-export the public contract types alongside the class, so consumers can
// write `import DialogProvider, { type IDialogProvider } from "…/DialogProvider"`
// the same way they would with an `sap/m/*` control and its companion types.
export type { DialogOpenProperties, IDialogProvider, TDialogConfiguration } from "./types";
