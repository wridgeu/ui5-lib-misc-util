import BaseObject from "sap/ui/base/Object";
import type Component from "sap/ui/core/Component";
import DialogProvider from "./DialogProvider";
import type {
	DialogManagerOptions,
	DialogOpenProperties,
	IDialogManager,
	IDialogProvider,
} from "./types";

/**
 * Central entry point for opening and managing overlay controls (Dialog, Popover,
 * ResponsivePopover) from fragments. Handles fragment/controller namespace resolution,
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
	// LIFO stack of currently-open dialog ids. Push on every open() that
	// transitions a dialog from closed to opening; remove the *matching* id
	// (via splice, not pop) on every close so out-of-order dismissals stay
	// in sync. Drives `closeLatest()`.
	private readonly _openOrder: string[] = [];
	private readonly _ownerComponent: Component;
	private readonly _fragmentBasePath: string;
	private readonly _controllerBasePath: string;
	private readonly _componentNamespace: string;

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
		this._componentNamespace = ownerComponent.getManifestEntry("/sap.app/id") as string;
	}

	/**
	 * Opens a dialog/popover from a fragment definition. If a cached provider
	 * exists for the same ID and `cacheMode` is "reuse", the existing instance is
	 * re-opened with updated data. Otherwise, a new provider is created.
	 *
	 * @param props - Dialog configuration and data
	 * @returns The DialogProvider managing this overlay instance
	 *
	 * @example
	 * // Open a dialog with data and listen for a custom event
	 * const provider = this.dialogManager.open({
	 *   id: "editDialog",
	 *   rootView: this.getView(),
	 *   data: { orderId: "4711" },
	 *   configuration: {
	 *     fragmentName: "EditOrder",
	 *     controllerName: "EditOrder",
	 *     cacheMode: "destroy",
	 *   },
	 * });
	 * provider.on("SAVE", (event) => {
	 *   // handle save
	 * });
	 */
	public open(props: DialogOpenProperties): IDialogProvider {
		const dialogId = DialogProvider.createDialogId(props);

		let dialogProvider = this._dialogs.get(dialogId);
		if (dialogProvider) {
			if (props.configuration.cacheMode === "reuse") {
				dialogProvider.updateData(props.data ?? null);
				void dialogProvider.open();
				this._trackOpen(dialogId);
			}
			// Reuse: re-open with updated data. Destroy: return existing
			// provider to prevent orphaned duplicate dialogs.
			return dialogProvider;
		}

		const resolvedConfig = {
			...props.configuration,
			fragmentName: this._resolveModuleId(
				props.configuration.fragmentName,
				this._fragmentBasePath,
			),
			controllerName: props.configuration.controllerName
				? this._resolveModuleId(
						props.configuration.controllerName,
						this._controllerBasePath,
					)
				: undefined,
		};

		dialogProvider = new DialogProvider(this._ownerComponent, {
			...props,
			configuration: resolvedConfig,
		});

		this._dialogs.set(dialogId, dialogProvider);
		void dialogProvider.open();
		this._trackOpen(dialogId);

		if (props.configuration.cacheMode === "reuse") {
			dialogProvider.attachEvent("CLOSE", () => this._onDialogClose(dialogId));
			dialogProvider.attachEvent("INTERNAL_CLOSE", () => this._onDialogClose(dialogId));
		} else {
			dialogProvider.attachEventOnce("CLOSE", () => this._onDialogClose(dialogId));
			dialogProvider.attachEventOnce("INTERNAL_CLOSE", () => this._onDialogClose(dialogId));
		}

		return dialogProvider;
	}

	/**
	 * Closes the most recently opened dialog managed by this manager.
	 * Returns `false` and is a no-op when nothing is open.
	 */
	public closeLatest(): boolean {
		const topId = this._openOrder.at(-1);
		if (topId === undefined) return false;
		const provider = this._dialogs.get(topId);
		if (!provider) {
			// Stack desync: id was tracked but the provider is gone. Drop
			// the orphan entry and tell the caller nothing was actually closed.
			this._openOrder.pop();
			return false;
		}
		provider.close();
		return true;
	}

	private _trackOpen(dialogId: string): void {
		// Reuse-mode providers may receive a second open() call while still
		// open; in that case the close handler has not run yet, so the id
		// is still on the stack. Skip the duplicate push so the stack stays
		// in sync with the actual open count (one entry per "is open" state).
		if (!this._openOrder.includes(dialogId)) {
			this._openOrder.push(dialogId);
		}
	}

	private _onDialogClose(dialogId: string): void {
		const stackIdx = this._openOrder.indexOf(dialogId);
		if (stackIdx !== -1) {
			// splice-by-id, never pop: out-of-order closes (consumer dismissing
			// a non-topmost dialog directly) must remove the right entry.
			this._openOrder.splice(stackIdx, 1);
		}
		const provider = this._dialogs.get(dialogId);
		if (provider && provider.getCacheMode() !== "reuse") {
			this._dialogs.delete(dialogId);
		}
	}

	private _resolveModuleId(name: string, basePath: string): string {
		return `${this._componentNamespace}.${basePath.replace(/\//g, ".")}.${name}`;
	}

	/**
	 * Closes all managed dialogs and releases resources.
	 */
	public destroy(): void {
		for (const [, dialogProvider] of this._dialogs) {
			dialogProvider.destroy();
		}
		this._dialogs.clear();
		this._openOrder.length = 0;
		super.destroy();
	}
}

// Re-export the public contract types alongside the class, so consumers can
// write `import DialogManager, { type IDialogManager } from "…/DialogManager"`
// the same way they would with an `sap/m/*` control and its companion types.
export type {
	DialogManagerOptions,
	DialogOpenProperties,
	IDialogManager,
	IDialogProvider,
	TDialogConfiguration,
} from "./types";
