import Log from "sap/base/Log";
import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import type { ButtonType, PlacementType } from "sap/m/library";
import Popover from "sap/m/Popover";
import ResponsivePopover from "sap/m/ResponsivePopover";
import Text from "sap/m/Text";
import type Event from "sap/ui/base/Event";
import type BaseObject from "sap/ui/base/Object";
import EventProvider from "sap/ui/base/EventProvider";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import Fragment from "sap/ui/core/Fragment";
import Lib from "sap/ui/core/Lib";
import type { ValueState } from "sap/ui/core/library";
import Controller from "sap/ui/core/mvc/Controller";
import type View from "sap/ui/core/mvc/View";
import type Context from "sap/ui/model/Context";
import type AbstractDialogController from "./AbstractDialogController";

/**
 * Cache lifecycle for a dialog provider.
 * @since 0.1.0
 */
export type CacheMode = "destroy" | "reuse";

/**
 * Where `addDependent()` is called to root the overlay in the control hierarchy.
 * @since 0.1.0
 */
export type DependentTarget = "owner" | "control" | "none";

/**
 * Button shorthand for content-mode dialog shells.
 * @since 0.1.0
 */
export interface ContentButtonConfig<
	Overlay extends Dialog | ResponsivePopover = Dialog | ResponsivePopover,
> {
	/** Button label. Binding-parsed like `title`. */
	text: string;
	/** Visual style of the overlay button. Defaults to the standard UI5 button type. */
	type?: ButtonType | keyof typeof ButtonType;
	/**
	 * Press handler. Receives the original `press` event, a `close` helper
	 * that calls `provider.close()` on the owning provider, and the built
	 * `overlay` shell (`Dialog` or `ResponsivePopover`).
	 *
	 * Omitting `press` renders a button with no press handler (a no-op button;
	 * it does not automatically close the overlay).
	 */
	press?: (event: Event, close: () => void, overlay: Overlay) => void;
}

/**
 * Common properties shared by fragment-mode and content-mode dialog opens.
 *
 * In `cacheMode: "reuse"`, subsequent opens with the same `id` reuse the
 * cached provider instance and ignore all properties other than `data`.
 */
interface BaseDialogOpenProperties {
	/** Unique ID for this dialog instance */
	id: string;
	/**
	 * Owner of the dialog, typically `this.getView()`. Donates model context
	 * via the dependent chain and scopes the dialog ID.
	 */
	owner: View;
	/**
	 * Data passed to `onData()`. A `sap.ui.model.Context` or `sap.ui.base.Object` may be passed directly.
	 * Only delivered when `controllerName` (fragment mode) or `onData` (content mode) is provided;
	 * on first open, `undefined` is normalized to `null` (never `undefined`).
	 * On a reuse-mode reopen, omitting it (or passing `undefined`) keeps the current data; `null` clears it.
	 */
	data?: object | Context | BaseObject | null;
	/**
	 * Control to dock a Popover/ResponsivePopover to (required for those; `open()` rejects without it).
	 * Also used as the `addDependent()` parent when `dependentTarget` is `"control"` (including when
	 * `overlayType` is `"Dialog"`, where `dockingControl` is otherwise unused for positioning).
	 *
	 * In `cacheMode: "reuse"`, `dockingControl` is captured on the first open
	 * and locked for the lifetime of the cached provider; subsequent
	 * `DialogManager.open()` calls with the same `id` only update `data`.
	 */
	dockingControl?: Control;
	/**
	 * Overlay events that close the dialog, in addition to `afterClose`.
	 *
	 * In `cacheMode: "destroy"`, the first matching event (`closeEvents` or
	 * `afterClose`) immediately runs the teardown sequence: `controller.onExit()`
	 * (while the fragment is still alive), controller destruction, overlay
	 * destruction (which invokes content-mode `onDestroy()`), and finally the
	 * provider's internal `CLOSE` event. In `cacheMode: "reuse"`, a custom
	 * `closeEvents` event ends the cycle and also calls `overlay.close()` to
	 * dismiss the visual overlay.
	 */
	closeEvents?: readonly string[];
	/**
	 * Cache mode (default: `"destroy"`): `"destroy"` recreates the overlay (and, in fragment mode,
	 * the fragment and controller) on each open; `"reuse"` caches the
	 * instance and only re-invokes `onData()` between opens.
	 *
	 * Reuse mode preserves form state by design: two-way bound model values,
	 * input contents, scroll positions, and any DOM-only state (validation
	 * markers, expanded sections, selected items) survive a close/reopen
	 * cycle. A fragment controller's `onInit()` runs only on the first open;
	 * `onData()` runs on every open and is the explicit reset point. Pick
	 * "destroy" when recreate-everything semantics fit; pick "reuse" when
	 * carrying state across opens is the goal.
	 */
	cacheMode?: CacheMode;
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
	 *   destroys the overlay without `afterClose`, so the provider never
	 *   closes and `DialogManager` keeps a dead entry for that id. Close the
	 *   overlay before the docking control can be destroyed, or keep the
	 *   default `"owner"`. Requires `dockingControl`; without it the result
	 *   is the same as `"none"`.
	 * - `"none"`: `addDependent()` is not called at all. The dialog has no
	 *   parent in the control hierarchy, so view-level models do not
	 *   propagate. The consumer must call `setModel()` explicitly on the
	 *   dialog (or on its controls) for every model the bindings reach
	 *   for, including `i18n`. Pick this only when full model isolation
	 *   is the goal. Dialog destruction is unaffected: the provider
	 *   destroys the dialog directly on close/destroy regardless of this
	 *   setting.
	 */
	dependentTarget?: DependentTarget;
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

/**
 * Properties for opening a fragment-based dialog.
 * @since 0.1.0
 */
export interface FragmentDialogOpenProperties extends BaseDialogOpenProperties {
	/** Fragment name relative to component namespace + fragmentBasePath (or fully qualified when `absoluteModuleNames` is `true`) */
	fragmentName: string;
	/**
	 * Controller name relative to component namespace + controllerBasePath, or
	 * fully qualified when `absoluteModuleNames` is `true` (omit to use parent
	 * controller). Note: `data` is only delivered to `onData()` when a
	 * dedicated `controllerName` is provided (and is normalized to `null`,
	 * never `undefined`, on first open).
	 */
	controllerName?: string;
	/**
	 * When `true`, treat `fragmentName` and `controllerName` as fully qualified
	 * UI5 module names without prepending the component namespace and base path.
	 * Useful for loading shared fragments from another library or namespace.
	 */
	absoluteModuleNames?: boolean;
	// Discriminator pins: fragment mode has no content-mode fields.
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
	absoluteModuleNames?: never;
	/**
	 * Overlay content: a string, or a factory returning controls, a string, or
	 * a Promise of either. The factory runs inside the owner component each
	 * time the provider builds the overlay (every open in destroy mode, the
	 * first open in reuse mode), and the provider destroys the returned
	 * controls with the overlay.
	 *
	 * Strings are wrapped in a `sap.m.Text` and binding-parsed like `title`;
	 * wrap literal or user-supplied text in `ManagedObject.escapeSettingsValue()`.
	 *
	 * A returned Promise is awaited before the shell is built, so nothing is on
	 * screen until the content resolves, exactly like a fragment load. A
	 * rejection rejects `open()` and no overlay is built; catch inside the
	 * factory to render a fallback instead, and put progress on the caller's
	 * own trigger while the open is in flight.
	 *
	 * The factory receives a `scope` argument:
	 * - `scope.createId(localId)` returns the owner-view-scoped equivalent of
	 *   `localId`, matching the ID prefix `Fragment.load` applies.
	 * - `scope.controller` is the owner view's controller. Pass it to
	 *   `Fragment.load`'s `controller` argument when loading an XML fragment as
	 *   content, so that XML event-handler expressions (e.g. `press=".onSave"`)
	 *   resolve against the correct controller. It is `undefined` for an owner
	 *   view declared without a `controllerName`; a fragment whose handlers
	 *   must still resolve needs an explicit controller passed by the caller.
	 */
	content:
		| string
		| ((scope: {
				/** Scopes a local control ID to the owner view. */
				createId: (id: string) => string;
				/** Owner view controller for fragment event handlers, if the view has one. */
				controller: Controller | undefined;
		  }) => ContentValue | Promise<ContentValue>);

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
	 * Called with the built overlay before it opens, for settings the shorthand
	 * does not cover (e.g. `draggable`, `resizable`). Do not call `open` or
	 * `close` from it. In `cacheMode: "reuse"`, runs only on the first open
	 * (not on subsequent reopens).
	 *
	 * Also the place to change the content padding the provider applies
	 * (`sapUiContentPadding`, 1rem): swap it for `sapUiResponsiveContentPadding`,
	 * or add `sapUiNoContentPadding` for full-bleed content such as a
	 * `sap.m.List` whose items should reach the overlay edges.
	 *
	 * @param overlay - The `Dialog`, `Popover`, or `ResponsivePopover` shell
	 *   built by the provider. Its type matches `overlayType`.
	 */
	configure?: (overlay: Overlay) => void;

	/**
	 * Content-mode counterpart of `AbstractDialogController.onData`: awaited
	 * before every open, and the reset point in `cacheMode: "reuse"`. Omitting
	 * `onData` in `cacheMode: "reuse"` logs a warning on reopen.
	 *
	 * @param data - Value passed as `data` to `DialogManager.open()` (normalized to `null`, never `undefined`, on first open).
	 * @param overlay - The live `Dialog`, `Popover`, or `ResponsivePopover`
	 *   shell. Use it to set a binding context
	 *   (`overlay.setBindingContext(ctx, "model")`) in reuse mode, where
	 *   `configure` runs only on the first open. In destroy mode, `configure`
	 *   runs on every open and is sufficient.
	 */
	onData?: (data: object | Context | BaseObject | null, overlay: Overlay) => void | Promise<void>;

	/**
	 * Fires after the overlay's open animation completes. For a static focus
	 * target, set `initialFocus` in `configure` instead.
	 *
	 * @param overlay - The `Dialog`, `Popover`, or `ResponsivePopover` that just opened.
	 */
	onAfterOpen?: (overlay: Overlay) => void;

	/**
	 * Runs each time the provider destroys the overlay: after every close in
	 * `cacheMode: "destroy"`, on `provider.destroy()` while an overlay is
	 * alive (in `"reuse"`, the only time), and during teardown if `configure()`
	 * or `onData()` throws after the overlay shell was built. Through
	 * `DialogManager` it runs once per destroy-mode dialog, and at manager
	 * teardown for a reuse-mode one.
	 * For per-close cleanup, listen to the overlay's native `afterClose`:
	 * `provider.on("afterClose", ...)` for the current cycle,
	 * `provider.onPersistent("afterClose", ...)` for every cycle.
	 */
	onDestroy?: () => void;
}

/** Content mode for `sap.m.Dialog`. */
interface ContentDialogOpenPropertiesDialog extends ContentDialogOpenPropertiesBase<Dialog> {
	/** Selects the overlay shell type. Omit or pass `"Dialog"` for a modal dialog. */
	overlayType?: "Dialog";
	/** Value state shown in the dialog header. */
	state?: ValueState | keyof typeof ValueState;
	/** Button at the start of the dialog footer. */
	beginButton?: ContentButtonConfig<Dialog>;
	/** Button at the end of the dialog footer. */
	endButton?: ContentButtonConfig<Dialog>;
	// Discriminator pin: Dialog has no Popover placement.
	placement?: never;
}

/** Content mode for `sap.m.Popover`. No footer buttons or value state. */
interface ContentDialogOpenPropertiesPopover extends ContentDialogOpenPropertiesBase<Popover> {
	/** Selects the overlay shell type. Pass `"Popover"` to build an anchored, non-modal popover. */
	overlayType: "Popover";
	/** Control the popover opens by (`openBy()`). */
	dockingControl: Control;
	/** Preferred position relative to the docking control. */
	placement?: PlacementType | keyof typeof PlacementType;
	// Discriminator pins: Popover has no value state or footer buttons.
	state?: never;
	beginButton?: never;
	endButton?: never;
}

/** Content mode for `sap.m.ResponsivePopover`. Footer buttons, no value state. */
interface ContentDialogOpenPropertiesResponsivePopover extends ContentDialogOpenPropertiesBase<ResponsivePopover> {
	/** Selects the overlay shell type. Pass `"ResponsivePopover"` to build an anchored popover with footer buttons. */
	overlayType: "ResponsivePopover";
	/** Control the popover opens by (`openBy()`). */
	dockingControl: Control;
	/** Preferred position relative to the docking control when displayed as a popover. */
	placement?: PlacementType | keyof typeof PlacementType;
	/** Button at the start of the responsive popover footer. */
	beginButton?: ContentButtonConfig<ResponsivePopover>;
	/** Button at the end of the responsive popover footer. */
	endButton?: ContentButtonConfig<ResponsivePopover>;
	// Discriminator pin: ResponsivePopover has no value state.
	state?: never;
}

/**
 * Properties for opening a content-mode (programmatic) dialog.
 * @since 0.1.0
 */
export type ContentDialogOpenProperties =
	| ContentDialogOpenPropertiesDialog
	| ContentDialogOpenPropertiesPopover
	| ContentDialogOpenPropertiesResponsivePopover;

/**
 * Properties passed to DialogManager.open() to configure and open a dialog.
 * @since 0.1.0
 */
export type DialogOpenProperties = FragmentDialogOpenProperties | ContentDialogOpenProperties;

/**
 * Narrows open properties to the content-mode variant.
 *
 * @internal Exported so DialogManager can share the discriminator; not part of
 *   the consumer API and may change without a semver major bump.
 */
export function isContentProps(props: DialogOpenProperties): props is ContentDialogOpenProperties {
	return props.content !== undefined;
}

/**
 * Public handle for an opened dialog returned by `DialogManager.open()` and
 * `DialogManager.openPopover()`. Consumers should type their variables and
 * dependencies against this interface rather than the concrete
 * `DialogProvider` class.
 *
 * @namespace ui5.misc.util.dialog
 * @since 0.1.0
 */
export interface DialogHandle {
	/** Returns the scoped dialog ID (unique per owner). */
	getId(): string;

	/**
	 * Closes the overlay control. A call while the provider is still opening
	 * sets a cancellation flag and lets any in-flight async steps
	 * (`lazyLibraries`, `Fragment.load`, `content` factory, `onInit`,
	 * `onData`) finish before cancelling right before the overlay is shown.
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
	 * {@link DialogHandle.on}, the handler remains attached across
	 * multiple open/close cycles.
	 *
	 * @returns This instance for chaining.
	 */
	onPersistent(eventType: string, callback: (event: Event) => void): this;

	/**
	 * Returns a Promise that resolves with the Event when the given event
	 * is next fired on the overlay control. If the dialog is closed or
	 * destroyed before the event fires (including during component/view
	 * teardown), the returned promise is rejected — guard `this.getView()`
	 * inside rejection handlers when updating view state.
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
	getCacheMode(): CacheMode;

	/**
	 * Replaces the data passed to `onData()` on the next open. Primarily
	 * used in reuse mode to update context between opens; reopen through
	 * `DialogManager.open()` without `data`, or that call's `data` replaces it.
	 */
	updateData(data: object | Context | BaseObject | null): void;

	/**
	 * Returns whether {@link destroy} has been called on this dialog handle.
	 *
	 * @returns `true` once `destroy()` was called
	 * @since 0.1.0
	 */
	isDestroyed(): boolean;

	/** Destroys the overlay control, releases its controller, and drops all handlers. */
	destroy(): void;
}

type DeferredEventHandler = {
	eventType: string;
	callback: (event: Event) => void;
	persistent?: boolean;
};

/**
 * The floating shell control the provider builds. Throughout this module,
 * "overlay" is the generic term for whichever of these three controls
 * `overlayType` selects: `Dialog`, `Popover`, or `ResponsivePopover`.
 */
type OverlayControl = Dialog | Popover | ResponsivePopover;

/** Content-mode hooks over the overlay union; each props variant narrows the overlay type. */
type OverlayHooks = Pick<
	ContentDialogOpenPropertiesBase<OverlayControl>,
	"configure" | "onData" | "onAfterOpen"
>;

/**
 * Manages the lifecycle of a single overlay control (Dialog, Popover, or ResponsivePopover).
 *
 * Handles fragment loading, controller instantiation, deferred event handlers,
 * open/close orchestration, dependent management, and optional instance caching.
 * Created and managed by `DialogManager`; consumers type against
 * {@link DialogHandle} and never instantiate this class themselves.
 *
 * @namespace ui5.misc.util.dialog
 * @since 0.1.0
 */
export default class DialogProvider extends EventProvider implements DialogHandle {
	private _isOpened = false;
	private _opening: "idle" | "pending" | "cancelled" = "idle";
	private _closeFired = false;
	// From the overlay's beforeClose until the cycle ends.
	private _closing = false;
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
	private _data: object | Context | BaseObject | null;
	private readonly _dependentTarget: DependentTarget;
	private readonly _cacheMode: CacheMode;
	private readonly _lazyLibraries: readonly string[];
	private _deferredEventHandlers: DeferredEventHandler[] = [];
	// Pending `once()` rejecters tracked independently of `_closeFired` so
	// `destroy()` settles them even on a closed reuse-mode provider without
	// double-firing `CLOSE`.
	private _pendingOnceRejecters = new Set<() => void>();
	// Persistent handlers already attached to `_dialog`, re-attached when a
	// fresh cycle builds a new overlay (destroy-mode re-open).
	private _persistentHandlers: DeferredEventHandler[] = [];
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
		if (!id || !id.trim()) {
			throw new Error("DialogProvider: 'id' must be a non-empty string.");
		}
		return owner.createId(id);
	}

	/**
	 * Creates a provider bound to the owning component, driven by the given
	 * open properties.
	 *
	 * @param ownerComponent - The owning UI5 component
	 * @param props - Fragment or content-mode open properties plus per-open data
	 *
	 * @internal Instantiated by `DialogManager.open()`; not part of the
	 *   consumer API. The manager owns the lifecycle, including destroying a
	 *   provider whose `open()` rejects. A directly constructed provider is
	 *   left half built by a rejected open: the overlay exists without its
	 *   close listener, so a retry collides on the dialog ID.
	 */
	constructor(ownerComponent: Component, props: DialogOpenProperties) {
		super();
		this._dialogId = DialogProvider.createDialogId({
			id: props.id,
			owner: props.owner,
		});
		this._props = props;
		this._dialogModuleId = props.fragmentName ?? "";
		this._controllerModuleId = props.controllerName;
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
	 * {@link Fragment.load} and `DialogManager`'s registry.
	 */
	public getId(): string {
		return this._dialogId;
	}

	/**
	 * Opens the overlay control. On first call, loads the fragment and optionally
	 * its controller, or builds the content-mode shell. In "reuse" cache mode,
	 * subsequent calls re-invoke `onData()` without rebuilding the overlay.
	 *
	 * Returns immediately (resolving `undefined`) when another open is pending
	 * or the provider has been destroyed.
	 *
	 * The returned promise rejects if any step throws (typically a rejection
	 * from the consumer's content Promise or `onData()`, or a fragment/library
	 * load failure). `DialogManager` catches the rejection, logs it, and
	 * destroys the half-built provider so a retry produces a fresh instance;
	 * if the controller or overlay was already created when the error occurred,
	 * teardown invokes `controller.onExit()` (fragment mode) or `onDestroy()`
	 * (content mode).
	 *
	 * @internal Called by `DialogManager.open()`; not part of the public
	 *   {@link DialogHandle} contract so consumers always reopen through
	 *   `DialogManager.open()` and never bypass open-order tracking.
	 * @returns A promise that resolves when the overlay is open
	 */
	public async open(): Promise<void> {
		if (this._destroyed) return;
		if (this._opening !== "idle") return;
		this._opening = "pending";

		try {
			const props = this._props;

			// An overlay destroyed from outside (its dependent parent torn down
			// mid-animation) can neither be reopened nor deliver the afterClose
			// the settle below waits for. Drop it and build a fresh cycle.
			if (this._dialog?.isDestroyed()) {
				this._dialog = null;
				this._closing = false;
				this._isOpened = false;
				this._pendingOnceRegistrations = [];
				this._releaseController();
			}

			// Both preludes inline: an idle async helper costs a microtask even when empty,
			// and synchronous content must reach its factory before open() yields.
			if (this._closing && this._dialog) {
				if (this._cacheMode === "reuse") {
					await this._settleCloseAnimation(this._dialog);
					if (this._destroyed) return;
				} else {
					// Destroy mode builds a new overlay, so sap.m's popup state is
					// not shared with the closing one. Ending the old cycle here
					// destroys that overlay, which keeps its stale afterClose from
					// ending the cycle built below.
					this._endCycle();
				}
			}
			// Mark the new open cycle as not yet closed before any remaining awaits
			// (such as Lib.load), so destroy() during the prelude still fires CLOSE
			// to reject pending once() promises and let DialogManager clean _openOrder.
			this._closeFired = false;
			this._exitCalled = false;

			if (this._lazyLibraries.length > 0) {
				// Specialist escape hatch: explicit library loads before the
				// fragment parser or the overlay shell runs. Needed only for
				// libraries with non-trivial async init (e.g.
				// sap.ui.richtexteditor bundling TinyMCE).
				await Promise.all(this._lazyLibraries.map((name) => Lib.load({ name })));
				if (this._cycleEnded()) return;
			}

			if (this._cacheMode === "reuse" && this._dialog) {
				await this._reopenCached(props, this._dialog);
				return;
			}

			const built = isContentProps(props)
				? await this._buildContentCycle(props)
				: await this._loadFragmentCycle();
			if (built) this._showFreshCycle();
		} finally {
			this._opening = "idle";
		}
	}

	/**
	 * Wires the freshly built overlay up and shows it, honouring a `close()`
	 * that arrived while it was still being built.
	 */
	private _showFreshCycle(): void {
		this._attachUnifiedCloseListener();
		this._deferredEventHandlers.unshift(...this._persistentHandlers);
		this._persistentHandlers = [];
		this._attachDeferredHandlers();

		if (this._takeCancel()) {
			// close() arrived during an await in the build: end the cycle unshown.
			this._endCycle();
			return;
		}

		this._openOverlay();
		this._controller?.onAfterRendering();
		this._isOpened = true;

		if (this._takeCancel()) {
			this._closeOverlay();
		}
	}

	/**
	 * Consumes a `close()` that arrived while the provider was opening.
	 *
	 * @returns True when a cancel was queued, which the caller must act on
	 */
	private _takeCancel(): boolean {
		if (this._opening !== "cancelled") return false;
		this._opening = "pending";
		return true;
	}

	/** Native dismissal can start or finish while a visible overlay refreshes its data. */
	private _cycleEnded(): boolean {
		return this._destroyed || this._closing || this._closeFired;
	}

	private _resolveCloseSettle: (() => void) | null = null;

	/**
	 * Ends the cycle whose close animation is still running and waits for the
	 * overlay to finish closing. sap.m would otherwise re-open first and let
	 * the old cycle's `afterClose` end the new cycle.
	 */
	private async _settleCloseAnimation(overlay: OverlayControl): Promise<void> {
		this._endCycle();
		if (this._destroyed || overlay.isDestroyed()) return;
		await new Promise<void>((resolve) => {
			const done = (): void => {
				this._resolveCloseSettle = null;
				resolve();
			};
			this._resolveCloseSettle = done;
			overlay.attachEventOnce("afterClose", done);
		});
	}

	/**
	 * Re-opens the cached overlay of a reuse-mode provider. `onData()` runs
	 * again; the overlay, its content, and its controller are not rebuilt.
	 */
	private async _reopenCached(
		props: DialogOpenProperties,
		overlay: OverlayControl,
	): Promise<void> {
		await this._runReopenData(props, overlay);
		if (this._cycleEnded() || overlay.isDestroyed()) return;

		if (this._takeCancel()) {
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

		this._attachDeferredHandlers();

		this._openOverlay();
		this._isOpened = true;

		if (this._takeCancel()) {
			// Close the real overlay: reuse-mode onClose() never calls close(), so a synthetic CLOSE would leave it visible.
			this._closeOverlay();
		}
	}

	/** The reuse-cycle reset point: `onData()` from whichever mode is in play. */
	private async _runReopenData(
		props: DialogOpenProperties,
		overlay: OverlayControl,
	): Promise<void> {
		if (!isContentProps(props)) {
			await this._controller?.onData(this._data);
			return;
		}
		const hooks = props as OverlayHooks;
		if (hooks.onData) {
			await hooks.onData(this._data, overlay);
			return;
		}
		if (this._reuseWarningEmitted) return;
		this._reuseWarningEmitted = true;
		Log.getLogger("ui5.misc.util.dialog.DialogProvider").warning(
			`reuse-mode dialog "${this._dialogId}" opened without onData; caller is responsible for re-populating content between cycles`,
		);
	}

	/**
	 * Content mode: resolves the consumer's content, builds the shell around
	 * it, parents it, and runs `configure` and `onData`.
	 *
	 * @returns False when `destroy()` won a race with an await and `open()`
	 *   should bail
	 */
	private async _buildContentCycle(props: ContentDialogOpenProperties): Promise<boolean> {
		// Like the fragment path, run the factory as the owner component so
		// the controls it creates get an owner.
		const content = this._ownerComponent.runAsOwner(() =>
			typeof props.content === "function"
				? props.content({
						createId: (id) => this._owner.createId(id),
						controller: this._owner.getController(),
					})
				: props.content,
		) as ContentValue | Promise<ContentValue>;
		const resolved = content instanceof Promise ? await content : content;
		// `destroy()` may have fired while the content was in flight, the same
		// FLP `Component.exit` race the fragment path handles. Nothing else
		// would own these controls, so tear them down here.
		if (this._destroyed) {
			if (typeof resolved !== "string") {
				for (const control of [resolved].flat()) control.destroy();
			}
			return false;
		}

		const normalized = this._ownerComponent.runAsOwner(() =>
			this._normalizeContentValue(resolved),
		) as Control[];
		let overlay: OverlayControl;
		try {
			overlay = this._ownerComponent.runAsOwner(() =>
				this._buildOverlay(props, normalized),
			) as OverlayControl;
		} catch (error) {
			for (const control of normalized) {
				if (!control.isDestroyed()) control.destroy();
			}
			throw error;
		}
		// Fragment roots carry sapUiContentPadding in their markup; this shell doesn't.
		// configure() can swap it for sapUiResponsiveContentPadding or add sapUiNoContentPadding.
		overlay.addStyleClass("sapUiContentPadding");
		this._dialog = overlay;

		// One listener per shell: a re-open while OPENING or OPEN fires no afterOpen.
		const hooks = props as OverlayHooks;
		if (hooks.onAfterOpen) {
			overlay.attachEvent("afterOpen", () =>
				this._runHook("onAfterOpen", () => hooks.onAfterOpen?.(overlay)),
			);
		}

		// Before configure/onData so the content's bindings see the inherited models.
		this._addAsDependent(overlay);

		hooks.configure?.(overlay);
		if (this._destroyed) return false;

		if (hooks.onData) {
			await hooks.onData(this._data, overlay);
			if (this._destroyed) return false;
		}
		return true;
	}

	/**
	 * Fragment mode: loads the optional controller and the fragment, parents
	 * the root control, and runs the controller's init and data hooks.
	 *
	 * @returns False when `destroy()` won a race with an await and `open()`
	 *   should bail
	 */
	private async _loadFragmentCycle(): Promise<boolean> {
		// Kept local until the fragment loads: `destroy()` must not call
		// `onExit()` on a controller whose `onInit()` never ran.
		let controller: AbstractDialogController | undefined;
		const controllerName = this._controllerModuleId;
		if (controllerName) {
			// Run the factories as the owner component so the controller
			// gets its manifest extensions and fragment controls get an owner.
			controller = (await this._ownerComponent.runAsOwner(() =>
				Controller.create({ name: controllerName }),
			)) as AbstractDialogController;
			if (this._destroyed) {
				controller.destroy();
				return false;
			}
		}

		let loadedFragment: Control | Control[];
		try {
			loadedFragment = (await this._ownerComponent.runAsOwner(() =>
				Fragment.load({
					id: this._dialogId,
					name: this._dialogModuleId,
					// Without a dialog controller, handlers resolve against the owner's.
					controller: controller ?? this._owner.getController(),
				}),
			)) as Control | Control[];
		} catch (error) {
			controller?.destroy();
			throw error;
		}

		// `destroy()` may have fired while `Fragment.load` was in flight
		// (typical FLP `Component.exit` race). Tear down the freshly loaded
		// fragment instead of attaching it to the (now-disposed) view.
		if (this._destroyed) {
			for (const root of [loadedFragment].flat()) root?.destroy();
			controller?.destroy();
			return false;
		}

		if (Array.isArray(loadedFragment)) {
			for (const root of loadedFragment) root.destroy();
			controller?.destroy();
			throw new Error(
				`Fragment "${this._dialogModuleId}" must have a single root control, but returned an array.`,
			);
		}
		this._dialog = loadedFragment as OverlayControl;
		this._controller = controller;

		this._addAsDependent(this._dialog);
		return this._initFragmentController(this._dialog);
	}

	/**
	 * Wires the fragment-owned controller and runs its `onInit`, `onData`, and
	 * `onBeforeRendering` lifecycle hooks. Returns `false` if the provider was
	 * destroyed during initialization.
	 */
	private async _initFragmentController(dialog: OverlayControl): Promise<boolean> {
		if (!this._controller) return true;
		this._controller.setOwnerComponent(this._ownerComponent);
		this._controller.setFragmentId(this._dialogId);
		this._controller.setRootControl(dialog);
		this._controller.onInit();
		if (this._destroyed) return false;
		await this._controller.onData(this._data);
		if (this._destroyed) return false;
		this._controller.onBeforeRendering();
		return true;
	}

	/**
	 * Parents the overlay per `dependentTarget`, which decides which models
	 * the overlay inherits. `"none"`, or `"control"` without a docking
	 * control, leaves it unparented.
	 */
	private _addAsDependent(overlay: OverlayControl): void {
		if (this._dependentTarget === "owner") {
			this._owner.addDependent(overlay);
		} else if (this._dependentTarget === "control" && this._dockingControl) {
			this._dockingControl.addDependent(overlay);
		}
	}

	private _attachDeferredHandlers(): void {
		for (const handler of this._deferredEventHandlers) {
			this._attachDeferredHandler(handler);
		}
		this._deferredEventHandlers = [];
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
			this._persistentHandlers.push(handler);
			return;
		}
		const userCallback = handler.callback;
		const eventType = handler.eventType;
		const wrapped = (event: Event) => {
			// Null when a `closeEvents` listener on the same event already ran onClose(); nothing left to detach.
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

	private _normalizeContentValue(value: ContentValue): Control[] {
		if (typeof value === "string") return [new Text({ text: value })];
		return Array.isArray(value) ? value : [value];
	}

	private _buildOverlay(props: ContentDialogOpenProperties, content: Control[]): OverlayControl {
		const { title, contentWidth, contentHeight } = props;
		const shell = { id: this._dialogId, title, contentWidth, contentHeight, content };

		if (props.overlayType === "Popover") {
			return new Popover({ ...shell, placement: props.placement });
		}

		let beginButton: Button | undefined;
		let endButton: Button | undefined;
		try {
			beginButton = props.beginButton ? this._buildButton(props.beginButton) : undefined;
			endButton = props.endButton ? this._buildButton(props.endButton) : undefined;
			if (props.overlayType === "ResponsivePopover") {
				return new ResponsivePopover({
					...shell,
					placement: props.placement,
					beginButton,
					endButton,
				});
			}

			return new Dialog({
				...shell,
				state: props.state,
				beginButton,
				endButton,
			});
		} catch (error) {
			if (beginButton && !beginButton.isDestroyed()) beginButton.destroy();
			if (endButton && !endButton.isDestroyed()) endButton.destroy();
			throw error;
		}
	}

	private _buildButton(
		config: ContentButtonConfig<Dialog> | ContentButtonConfig<ResponsivePopover>,
	): Button {
		const { press } = config;
		return new Button({
			text: config.text,
			type: config.type,
			// Omit the key without a handler: `press: undefined` throws in applySettings.
			...(press && {
				press: (event: Event) => {
					if (!this._dialog) return;
					(press as (e: Event, close: () => void, overlay: OverlayControl) => void)(
						event,
						() => this.close(),
						this._dialog,
					);
				},
			}),
		});
	}

	/**
	 * Attaches the unified close-event listeners that translate overlay
	 * close events into the provider's `onClose()` + `CLOSE` event.
	 */
	private _attachUnifiedCloseListener(): void {
		const dialog = this._dialog;
		if (!dialog) return;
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
			const isCustomCloseEvent = eventType !== "afterClose" && eventType !== "INTERNAL_CLOSE";
			dialog.attachEvent(eventType, () => {
				const dismiss =
					isCustomCloseEvent &&
					this._cacheMode === "reuse" &&
					this._isOpened &&
					!this._cycleEnded();
				this._endCycle();
				// A pending data refresh can own a visible overlay. A CLOSE listener
				// that reopens it synchronously starts a new cycle and clears _closeFired.
				if (
					dismiss &&
					this._dialog === dialog &&
					this._closeFired &&
					this._hasCloseMethod()
				) {
					this._closeOverlay();
				}
			});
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
		const onDestroy = this._props.onDestroy;
		if (onDestroy) this._runHook("onDestroy", onDestroy);
	}

	/**
	 * Runs a consumer hook, logging a throw instead of propagating it so the
	 * provider's own open/close/teardown bookkeeping still completes.
	 */
	private _runHook(name: string, hook: () => void): void {
		try {
			hook();
		} catch (error) {
			Log.getLogger("ui5.misc.util.dialog.DialogProvider").error(
				`${name} for dialog "${this._dialogId}" threw`,
				error instanceof Error ? error.stack || error.message : String(error),
			);
		}
	}

	private _hasCloseMethod(): boolean {
		return this._dialog !== null && "close" in this._dialog;
	}

	/**
	 * Closes the overlay control. A call while the provider is still opening
	 * sets a cancellation flag and lets any already-started async steps
	 * (`lazyLibraries`, `Fragment.load`, `content` factory, `onInit`,
	 * `onData`) finish before cancelling right before the overlay is shown,
	 * ending the cycle without displaying the overlay.
	 */
	public close(): void {
		if (this._opening !== "idle") {
			this._opening = "cancelled";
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
	 *
	 * In `cacheMode: "destroy"`, `super.onClose()` runs `controller.onExit()`
	 * first (while the fragment is still alive), then releases/destroys the
	 * controller, then destroys the overlay (which invokes content-mode
	 * `onDestroy()`), and finally `_endCycle()` fires the provider's internal
	 * `CLOSE` event.
	 */
	protected onClose(): void {
		const controller = this._controller;
		if (controller && !this._exitCalled) {
			this._exitCalled = true;
			this._runHook("onExit", () => controller.onExit());
		}

		// Reuse keeps the overlay, so unfired once() and non-persistent deferred handlers are dropped;
		// destroy mode tears down the overlay along with them.
		if (this._cacheMode === "reuse") {
			this._detachPendingOnceHandlers();
			this._deferredEventHandlers = this._deferredEventHandlers.filter((h) => h.persistent);
		} else {
			this._pendingOnceRegistrations = [];
			this._releaseController();
			this._destroyOverlay();
		}

		this._isOpened = false;
		this._restoreFocus();
	}

	/** Detaches and destroys the controller this provider created, which also tears down its extensions. */
	private _releaseController(): void {
		this._controller?.setRootControl(undefined);
		this._controller?.destroy();
		this._controller = undefined;
	}

	/**
	 * Returns focus to the opener of a Popover-like overlay. Only when focus
	 * fell to body: Dialog and Popover.close() handle it themselves; after a
	 * light dismiss the user has already moved it.
	 */
	private _restoreFocus(): void {
		if (
			this._needsFocusRestore &&
			this._openerElement &&
			(document.activeElement === null || document.activeElement === document.body) &&
			this._openerElement.isConnected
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
		if (this._destroyed) return this;
		if (this._isOpened && this._dialog) {
			// Registered so reuse-mode close cleanup can detach it; attachEventOnce would outlive the cycle.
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
		if (this._destroyed) return this;
		if (this._isOpened && this._dialog) {
			this._attachDeferredHandler({ eventType, callback, persistent: true });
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
		const rejectClosed = (): void => {
			this._pendingOnceRejecters.delete(rejectClosed);
			reject(
				new Error(
					`DialogProvider.once("${eventType}"): dialog closed before event was fired`,
				),
			);
		};
		const onClose = (): void => {
			queueMicrotask(rejectClosed);
		};
		const onEvent = (event: Event): void => {
			this.detachEvent("CLOSE", onClose);
			this._pendingOnceRejecters.delete(rejectClosed);
			resolve(event);
		};
		this._pendingOnceRejecters.add(rejectClosed);

		if (this._isOpened && this._dialog) {
			// Route through `_attachDeferredHandler` so the wrapper is tracked
			// in `_pendingOnceRegistrations` and detached on close. See `on()`
			// for the underlying reuse-mode leak this guards against.
			this._attachDeferredHandler({ eventType, callback: onEvent });
		} else {
			this._deferredEventHandlers.push({ eventType, callback: onEvent });
		}

		// Reject on CLOSE if the awaited event has not fired first.
		// Covers user-driven close, destroy(), and the destroy-driven
		// cleanup DialogManager runs on a failed open. Deferred one microtask
		// so an awaited event that is also a closeEvent, whose close listener
		// fires CLOSE before the once() handler runs, still resolves.
		this.attachEventOnce("CLOSE", onClose);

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
	public getCacheMode(): CacheMode {
		return this._cacheMode;
	}

	/**
	 * Returns whether `destroy()` has been called on this provider, `true`
	 * from the start of `destroy()` (unlike `ManagedObject#isDestroyed`).
	 *
	 * @returns `true` once `destroy()` was called
	 * @since 0.1.0
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Returns whether the overlay is currently between `beforeClose` and
	 * cycle end (its close animation is in progress).
	 *
	 * @returns `true` while closing
	 */
	public isClosing(): boolean {
		return this._closing;
	}

	/**
	 * Replaces the data that will be passed to `onData()` on the next open.
	 *
	 * @param data - New data payload
	 */
	public updateData(data: object | Context | BaseObject | null): void {
		this._data = data;
	}

	/**
	 * Destroys the overlay control, releases its controller, and drops all deferred handlers.
	 *
	 * Fires the provider's internal `CLOSE` event (not an overlay event) before
	 * tearing down so any pending `once()` promises reject with the standard
	 * "dialog closed before event was fired" reason instead of hanging forever.
	 */
	public override destroy(): void {
		if (this._destroyed) return;
		// First, so an in-flight open() bails at its next await instead of attaching an orphaned overlay.
		this._destroyed = true;
		this._resolveCloseSettle?.();
		// Before super.destroy() clears the bus, so pending once() promises settle
		// (CLOSE is an internal DialogProvider event, not an overlay event).
		// Also fire when destroyed mid-open (e.g. during _settleCloseAnimation while
		// _closeFired still reflects the previous cycle).
		if (!this._closeFired || this._opening !== "idle") {
			this._closeFired = true;
			this.fireEvent("CLOSE");
		}
		// Settle any remaining once() promises (e.g. attached to a closed reuse-mode
		// provider where _closeFired was already true so CLOSE was not re-fired).
		for (const rejectClosed of this._pendingOnceRejecters) {
			queueMicrotask(rejectClosed);
		}
		this._pendingOnceRejecters.clear();
		this._detachPendingOnceHandlers();
		// Same order as onClose(): onExit() runs while the fragment is alive.
		const controller = this._controller;
		if (controller && !this._exitCalled) {
			this._exitCalled = true;
			this._runHook("onExit", () => controller.onExit());
		}
		this._destroyOverlay();
		this._releaseController();
		this._deferredEventHandlers = [];
		this._persistentHandlers = [];
		this._restoreFocus();
		this._isOpened = false;
		this._opening = "idle";
		super.destroy();
	}
}
