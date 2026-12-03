import Log from "sap/base/Log";
import type ManagedObject from "sap/ui/base/ManagedObject";
import BaseObject from "sap/ui/base/Object";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import type View from "sap/ui/core/mvc/View";
import DialogProvider, {
	isContentProps,
	type ContentDialogOpenProperties,
	type DialogOpenProperties,
	type IDialogProvider,
} from "./DialogProvider";

/** Optional overrides for DialogManager path resolution. */
export interface DialogManagerOptions {
	/** Path prefix for fragment resolution relative to component namespace (default: "view/dialogs") */
	fragmentBasePath?: string;
	/** Path prefix for controller resolution relative to component namespace (default: "controller/dialogs") */
	controllerBasePath?: string;
}

/**
 * Options for {@link IDialogManager.openPopover}.
 *
 * Derived from the popover content-mode properties so the two cannot drift:
 * `overlayType`, `dockingControl` and `content` are supplied by `openPopover`
 * itself, and `id`/`owner` become optional because it derives them from the
 * docking control when they are omitted. Every other field, and its
 * documentation, is the one `open()` accepts.
 */
export type OpenPopoverOptions = Omit<
	Extract<ContentDialogOpenProperties, { overlayType: "Popover" }>,
	"overlayType" | "dockingControl" | "content" | "id" | "owner"
> & {
	id?: string;
	owner?: View;
};

/**
 * Public contract for the dialog manager. Consumers should type their
 * component/field declarations against this interface rather than the
 * concrete `DialogManager` class.
 */
export interface IDialogManager {
	/**
	 * Opens a dialog from a fragment or inline content. Returns a provider that
	 * can be used to attach handlers, await events, or close the dialog.
	 *
	 * @throws {Error} When the manager has been destroyed.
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

	/**
	 * Closes all currently open dialogs managed by this manager in LIFO order
	 * without destroying the manager. Reuse-mode dialogs remain cached and can
	 * be reopened via {@link open}.
	 *
	 * @since 0.1.0
	 */
	closeAll(): void;

	/**
	 * Sugar for opening a `sap.m.Popover` in content mode. Derives the owner
	 * view by walking `dockingControl`'s parent chain; pass `options.owner` to
	 * override. Auto-generates a stable `id` from the docking control when
	 * `options.id` is omitted.
	 *
	 * @throws {Error} When `owner` cannot be derived and is not provided.
	 * @throws {Error} When the manager has been destroyed.
	 * @since 0.1.0
	 */
	openPopover(
		dockingControl: Control,
		content: ContentDialogOpenProperties["content"],
		options?: OpenPopoverOptions,
	): IDialogProvider;

	/** Destroys all managed providers and clears the registry. */
	destroy(): void;
}

/**
 * Central entry point for opening and managing overlay controls (Dialog, Popover,
 * ResponsivePopover) from fragments or inline content. Handles fragment/controller namespace resolution,
 * instance caching, and cleanup.
 *
 * The pattern (fragment-controller pair loaded via `Controller.create` + `Fragment.load`,
 * a promise-based `open()`, a `.on()` handler chain, and `onInit`/`onData`/`onBeforeRendering`/
 * `onAfterRendering`/`onExit` lifecycle hooks driven manually by the provider) is based on
 * the dialog management approach presented by the UI5 Team at SAP during UI5ers Live.
 * See {@link https://youtu.be/bTzFt96yYzk?t=560 UI5ers Live} for the original walkthrough.
 *
 * @namespace ui5.misc.util.dialog
 * @since 0.1.0
 */
export default class DialogManager extends BaseObject implements IDialogManager {
	private readonly _dialogs: Map<string, DialogProvider> = new Map();
	// Open dialog ids in open order, for closeLatest(); closes splice their own id so out-of-order closes stay in sync.
	private readonly _openOrder: string[] = [];
	private readonly _ownerComponent: Component;
	private readonly _fragmentBasePath: string;
	private readonly _controllerBasePath: string;
	private readonly _componentNamespace: string;
	private _destroyed = false;

	/**
	 * Creates a new DialogManager bound to the given component.
	 *
	 * @param ownerComponent - The owning UI5 component (used for namespace resolution and model access)
	 * @param options - Optional overrides for fragment and controller base paths
	 */
	constructor(ownerComponent: Component, options?: DialogManagerOptions) {
		super();
		this._ownerComponent = ownerComponent;
		this._fragmentBasePath = options?.fragmentBasePath ?? "view/dialogs";
		this._controllerBasePath = options?.controllerBasePath ?? "controller/dialogs";
		this._componentNamespace =
			(ownerComponent.getManifestEntry("/sap.app/id") as string | undefined) ||
			ownerComponent.getMetadata?.().getComponentName?.() ||
			"";
	}

	/**
	 * Opens a dialog/popover from a fragment or inline content. If a provider is
	 * already cached for the same ID, that provider is returned; when its
	 * `cacheMode` is "reuse" it is first re-opened with updated data. In
	 * `cacheMode: "destroy"`, if the cached provider is mid-close animation
	 * (`isClosing()`), it is destroyed and replaced with a fresh provider built
	 * from the new `props`. Otherwise, a call that hits a cached provider applies
	 * at most its `data`; every other property (fragment, content factory,
	 * callbacks, buttons) comes from the call that created the provider.
	 *
	 * Calling `open()` again with the same `id` while the first call is still
	 * opening returns the in-flight provider rather than starting a second
	 * open. In `cacheMode: "destroy"` the second call's `data` is therefore
	 * dropped on the floor. In `cacheMode: "reuse"` it reaches `onData` only if
	 * that open has not called `onData` yet, i.e. while it waits on
	 * `lazyLibraries`, a running close animation, or a fragment's first
	 * controller and fragment load; otherwise it is dropped too. This
	 * shape is the safer default for FLP back-button and double-tap patterns;
	 * consumers that need a guaranteed-fresh open should wait for the previous
	 * cycle to finish closing first, e.g. `await provider.once("afterClose").catch(() => undefined)`
	 * (note that `"CLOSE"` is an internal `DialogProvider` event, not an
	 * overlay event, so `provider.once("CLOSE")` will not observe overlay
	 * closure).
	 *
	 * @param props - Dialog configuration and data
	 * @returns The DialogProvider managing this overlay instance
	 * @throws {Error} When the manager has been destroyed.
	 *
	 * @example
	 * const provider = this.dialogManager.open({
	 *   id: "editDialog",
	 *   owner: this.getView(),
	 *   data: { orderId: "4711" },
	 *   fragmentName: "EditOrder",
	 *   controllerName: "EditOrder",
	 *   cacheMode: "destroy",
	 * });
	 * provider.on("SAVE", (event) => {
	 *   // handle save
	 * });
	 */
	public open(props: DialogOpenProperties): IDialogProvider {
		if (this._destroyed) {
			throw new Error("DialogManager has been destroyed and cannot be used anymore.");
		}
		const dialogId = DialogProvider.createDialogId(props);

		const cached = this._dialogs.get(dialogId);
		// A consumer may destroy() a cached provider directly; replace it below.
		if (cached && !cached.isDestroyed()) {
			if (cached.getCacheMode() === "reuse") {
				cached.updateData(props.data ?? null);
				cached.open().catch((error: unknown) => {
					Log.getLogger("ui5.misc.util.dialog.DialogManager").error(
						`Failed to re-open dialog "${dialogId}" in reuse mode`,
						error instanceof Error ? error.stack || error.message : String(error),
					);
					// Evict and destroy: a half-built provider is not reusable, and destroy() fires CLOSE so pending once() promises reject.
					if (this._dialogs.get(dialogId) === cached) this._dialogs.delete(dialogId);
					cached.destroy();
				});
				this._trackOpen(dialogId);
				return cached;
			}
			// Destroy mode: if the existing overlay is mid-close animation, tear it
			// down now and fall through to create a fresh provider with the new props.
			if (cached.isClosing()) {
				cached.destroy();
			} else {
				return cached;
			}
		}

		const dialogProvider = new DialogProvider(
			this._ownerComponent,
			isContentProps(props) || props.absoluteModuleNames
				? props
				: {
						...props,
						fragmentName: this._resolveModuleId(props.fragmentName, this._fragmentBasePath),
						controllerName: props.controllerName
							? this._resolveModuleId(props.controllerName, this._controllerBasePath)
							: undefined,
					},
		);

		this._dialogs.set(dialogId, dialogProvider);
		this._trackOpen(dialogId);

		if (dialogProvider.getCacheMode() === "reuse") {
			dialogProvider.attachEvent("CLOSE", () => this._onDialogClose(dialogId, dialogProvider));
		} else {
			dialogProvider.attachEventOnce("CLOSE", () => this._onDialogClose(dialogId, dialogProvider));
		}

		dialogProvider.open().catch((error: unknown) => {
			Log.getLogger("ui5.misc.util.dialog.DialogManager").error(
				`Failed to open dialog "${dialogId}"`,
				error instanceof Error ? error.stack || error.message : String(error),
			);
			// Evict and destroy even in reuse mode: a never-opened provider is half-built. destroy() fires CLOSE -> _onDialogClose for open-order cleanup and rejects pending once() promises.
			// A replacement may already own the slot if the consumer destroyed this provider.
			if (this._dialogs.get(dialogId) === dialogProvider) this._dialogs.delete(dialogId);
			dialogProvider.destroy();
		});

		return dialogProvider;
	}

	/**
	 * Closes the most recently opened dialog managed by this manager.
	 * Returns `false` and is a no-op when nothing is open.
	 */
	public closeLatest(): boolean {
		while (this._openOrder.length > 0) {
			const topId = this._openOrder.at(-1)!;
			const provider = this._dialogs.get(topId);
			if (!provider || provider.isDestroyed()) {
				// Orphaned or externally destroyed provider: clean up and keep walking the stack.
				this._openOrder.pop();
				if (provider?.isDestroyed()) {
					this._dialogs.delete(topId);
				}
				continue;
			}
			if (provider.isClosing()) {
				// Already mid-close animation: pop and continue to the next open dialog underneath.
				this._openOrder.pop();
				continue;
			}
			// Pop before closing so a rapid second closeLatest() targets the dialog underneath.
			this._openOrder.pop();
			provider.close();
			return true;
		}
		return false;
	}

	/**
	 * Closes all currently open dialogs managed by this manager in LIFO order
	 * without destroying the manager. Reuse-mode dialogs remain cached and can
	 * be reopened via {@link open}.
	 *
	 * @since 0.1.0
	 */
	public closeAll(): void {
		const openIds = this._openOrder.toReversed();
		for (const id of openIds) {
			const provider = this._dialogs.get(id);
			const stackIdx = this._openOrder.indexOf(id);
			if (stackIdx !== -1) {
				this._openOrder.splice(stackIdx, 1);
			}
			if (!provider || provider.isDestroyed()) {
				if (provider?.isDestroyed()) {
					this._dialogs.delete(id);
				}
				continue;
			}
			if (provider.isClosing()) {
				continue;
			}
			provider.close();
		}
	}

	/**
	 * Sugar for opening a `sap.m.Popover` in content mode. Derives the owner
	 * view by walking `dockingControl`'s parent chain; pass `options.owner` to
	 * override. Auto-generates a stable `id` from the docking control when
	 * `options.id` is omitted.
	 *
	 * @throws {Error} When `owner` cannot be derived and is not provided.
	 * @throws {Error} When the manager has been destroyed.
	 * @since 0.1.0
	 */
	public openPopover(
		dockingControl: Control,
		content: ContentDialogOpenProperties["content"],
		options?: OpenPopoverOptions,
	): IDialogProvider {
		const { id: optId, owner: optOwner, ...rest } = options ?? {};
		const owner = optOwner ?? DialogManager._findOwnerView(dockingControl);
		if (!owner) {
			throw new Error(
				"openPopover: cannot derive owner view from dockingControl; pass options.owner explicitly",
			);
		}
		const id = optId ?? DialogManager._popoverId(dockingControl, owner);
		return this.open({
			...rest,
			overlayType: "Popover",
			id,
			owner,
			dockingControl,
			content,
		} as ContentDialogOpenProperties);
	}

	private static _findOwnerView(control: Control): View | undefined {
		for (let node: ManagedObject | null = control.getParent(); node; node = node.getParent()) {
			if (node.isA<View>("sap.ui.core.mvc.View")) return node;
		}
		return undefined;
	}

	private static _popoverId(dockingControl: Control, owner: View): string {
		const ctrlId = dockingControl.getId();
		return (owner.getLocalId(ctrlId) ?? ctrlId) + "--popover";
	}

	private _trackOpen(dialogId: string): void {
		// A reuse-mode re-open while still open finds its id already on the stack.
		if (!this._openOrder.includes(dialogId)) {
			this._openOrder.push(dialogId);
		}
	}

	private _onDialogClose(dialogId: string, provider: DialogProvider): void {
		const current = this._dialogs.get(dialogId);
		// A replacement provider already owns the slot; leave its stack and cache entry alone.
		if (current !== undefined && current !== provider) return;
		const stackIdx = this._openOrder.indexOf(dialogId);
		if (stackIdx !== -1) {
			// splice-by-id, never pop: out-of-order closes (consumer dismissing
			// a non-topmost dialog directly) must remove the right entry.
			this._openOrder.splice(stackIdx, 1);
		}
		if (current && current.getCacheMode() !== "reuse") {
			this._dialogs.delete(dialogId);
		}
	}

	private _resolveModuleId(name: string, basePath: string): string {
		const trimmedBase = basePath.replace(/^\/+|\/+$/g, "").replace(/\//g, ".");
		const trimmedName = name.replace(/^\/+|\/+$/g, "").replace(/\//g, ".");
		return [this._componentNamespace, trimmedBase, trimmedName].filter(Boolean).join(".");
	}

	/**
	 * Closes all managed dialogs and releases resources.
	 */
	public override destroy(): void {
		this._destroyed = true;
		for (const [, dialogProvider] of this._dialogs) {
			dialogProvider.destroy();
		}
		this._dialogs.clear();
		this._openOrder.length = 0;
		super.destroy();
	}
}

// Re-export DialogProvider's shared types so consumers get a single import
// surface when they pull DialogManager: they do not need to dual-import from
// DialogManager.ts and DialogProvider.ts for the common properties/contract.
export type {
	CacheMode,
	ContentButtonConfig,
	ContentDialogOpenProperties,
	DependentTarget,
	DialogOpenProperties,
	FragmentDialogOpenProperties,
	IDialogProvider,
} from "./DialogProvider";
