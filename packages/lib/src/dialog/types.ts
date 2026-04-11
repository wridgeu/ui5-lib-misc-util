import type Event from "sap/ui/base/Event";
import type BaseObject from "sap/ui/base/Object";
import type Element from "sap/ui/core/Element";
import type View from "sap/ui/core/mvc/View";
import type Context from "sap/ui/model/Context";
import type AbstractDialogController from "./AbstractDialogController";

/** Configuration for a dialog fragment and its controller. */
export interface TDialogConfiguration {
	/** Fragment name relative to component namespace + fragmentBasePath */
	fragmentName: string;
	/** Controller name relative to component namespace + controllerBasePath (omit to use parent controller) */
	controllerName?: string;
	/** Events that trigger dialog close (default: ["afterClose"]) */
	closeEvents?: readonly string[] | string[];
	/** Cache mode: "destroy" recreates on each open, "reuse" caches and re-calls onData() */
	cacheMode?: "destroy" | "reuse";
	/** Where to call addDependent(): "rootView" (default), "control", or "none" */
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
	 * // In a dialog that uses RichTextEditor:
	 * configuration: {
	 *   fragmentName: "NotesDialog",
	 *   controllerName: "NotesDialog",
	 *   lazyLibraries: ["sap.ui.richtexteditor"],
	 * }
	 */
	lazyLibraries?: readonly string[] | string[];
}

/** Optional overrides for DialogManager path resolution. */
export interface DialogManagerOptions {
	/** Path prefix for fragment resolution relative to component namespace (default: "view/dialogs") */
	fragmentBasePath?: string;
	/** Path prefix for controller resolution relative to component namespace (default: "controller/dialogs") */
	controllerBasePath?: string;
}

/** Properties passed to DialogManager.open() to configure and open a dialog. */
export interface DialogOpenProperties {
	/** Unique ID for this dialog instance */
	id: string;
	/** Root view for dependent management and ID scoping */
	rootView: View;
	/** Data to pass to the dialog controller's onData() */
	data?: object | Context | BaseObject | null;
	/** Dialog configuration */
	configuration: TDialogConfiguration;
	/** Control to dock a Popover/ResponsivePopover to */
	dockingControl?: Element;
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
	on(eventType: string, callback: (event?: Event) => void): this;

	/**
	 * Attaches a persistent event handler to the overlay control. Unlike
	 * {@link IDialogProvider.on}, the handler remains attached across
	 * multiple open/close cycles.
	 *
	 * @returns This instance for chaining.
	 */
	onPersistent(eventType: string, callback: (event?: Event) => void): this;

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
	updateData(data: object | Context | BaseObject | null): void;

	/** Destroys the overlay control, its controller, and all handlers. */
	destroy(): void;
}

/**
 * Public contract for the dialog manager. Consumers should type their
 * component/field declarations against this interface rather than the
 * concrete `DialogManager` class.
 */
export interface IDialogManager {
	/**
	 * Opens a dialog from a fragment definition. Returns a provider that
	 * can be used to attach handlers, await events, or close the dialog.
	 */
	open(props: DialogOpenProperties): IDialogProvider;

	/**
	 * Closes the most recently opened dialog managed by this manager.
	 * Useful for global keyboard shortcuts (ESC) and back-button handling
	 * where the consumer wants "dismiss whatever is on top" without
	 * tracking which provider owns which dialog.
	 *
	 * @returns `true` if a dialog was closed, `false` if no dialog was open
	 */
	closeLatest(): boolean;

	/** Destroys all managed providers and clears the registry. */
	destroy(): void;
}
