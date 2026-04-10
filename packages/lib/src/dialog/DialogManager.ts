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
	private readonly dialogs: Map<string, DialogProvider> = new Map();
	private readonly ownerComponent: Component;
	private readonly fragmentBasePath: string;
	private readonly controllerBasePath: string;
	private readonly componentNamespace: string;

	/**
	 * Creates a new DialogManager bound to the given component.
	 *
	 * @param ownerComponent - The owning UI5 component (used for namespace resolution and model access)
	 * @param options - Optional overrides for fragment and controller base paths
	 */
	constructor(ownerComponent: Component, options?: DialogManagerOptions) {
		super();
		this.ownerComponent = ownerComponent;
		this.fragmentBasePath = options?.fragmentBasePath ?? "view/dialogs";
		this.controllerBasePath = options?.controllerBasePath ?? "controller/dialogs";
		this.componentNamespace = ownerComponent.getManifestEntry("/sap.app/id") as string;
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

		let dialogProvider = this.dialogs.get(dialogId);
		if (dialogProvider) {
			if (props.configuration.cacheMode === "reuse") {
				dialogProvider.updateData(props.data ?? null);
				void dialogProvider.open();
			}
			// Reuse: re-open with updated data. Destroy: return existing
			// provider to prevent orphaned duplicate dialogs.
			return dialogProvider;
		}

		const resolvedConfig = {
			...props.configuration,
			fragmentName: this.resolveModuleId(
				props.configuration.fragmentName,
				this.fragmentBasePath,
			),
			controllerName: props.configuration.controllerName
				? this.resolveModuleId(props.configuration.controllerName, this.controllerBasePath)
				: undefined,
		};

		dialogProvider = new DialogProvider(this.ownerComponent, {
			...props,
			configuration: resolvedConfig,
		});

		this.dialogs.set(dialogId, dialogProvider);
		void dialogProvider.open();

		if (props.configuration.cacheMode === "reuse") {
			dialogProvider.attachEvent("CLOSE", () => this.onDialogClose(dialogId));
			dialogProvider.attachEvent("INTERNAL_CLOSE", () => this.onDialogClose(dialogId));
		} else {
			dialogProvider.attachEventOnce("CLOSE", () => this.onDialogClose(dialogId));
			dialogProvider.attachEventOnce("INTERNAL_CLOSE", () => this.onDialogClose(dialogId));
		}

		return dialogProvider;
	}

	private onDialogClose(dialogId: string): void {
		const provider = this.dialogs.get(dialogId);
		if (provider && provider.getCacheMode() !== "reuse") {
			this.dialogs.delete(dialogId);
		}
	}

	private resolveModuleId(name: string, basePath: string): string {
		return `${this.componentNamespace}.${basePath.replace(/\//g, ".")}.${name}`;
	}

	/**
	 * Closes all managed dialogs and releases resources.
	 */
	public destroy(): void {
		for (const [, dialogProvider] of this.dialogs) {
			dialogProvider.destroy();
		}
		this.dialogs.clear();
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
