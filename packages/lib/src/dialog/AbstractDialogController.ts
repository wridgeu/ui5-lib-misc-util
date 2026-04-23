import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type BaseObject from "sap/ui/base/Object";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import type Element from "sap/ui/core/Element";
import Fragment from "sap/ui/core/Fragment";
import Controller from "sap/ui/core/mvc/Controller";
import type Context from "sap/ui/model/Context";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";

/**
 * Abstract base class for dialog fragment controllers.
 *
 * Fragments loaded by `DialogManager` / `DialogProvider` that need their own
 * controller must extend this class. It enforces the lifecycle contract the
 * manager invokes (`onInit`, `onData`, `onBeforeRendering`, `onAfterRendering`,
 * `onExit`), provides fragment-scoped control lookup, and exposes a small set
 * of protected helpers for firing the standard dialog events (`CREATE`,
 * `SAVE`, `CANCEL`, `DELETE`, `EDIT`) with consistent payloads.
 *
 * Fragments that are opened against the root view's controller (no dedicated
 * `controllerName`) do not use this class.
 *
 * @namespace ui5.misc.util.dialog
 * @since 0.1.0
 */
export default abstract class AbstractDialogController extends Controller {
	protected ownerComponent!: Component;
	protected fragmentId!: string;
	private _rootControl: Control | undefined;

	/**
	 * UI5 lifecycle hook invoked once after the controller is instantiated.
	 * Override to perform one-time setup.
	 * @since 0.1.0
	 */
	public onInit(): void {}
	/**
	 * UI5 lifecycle hook invoked before every rendering cycle of the view.
	 * @since 0.1.0
	 */
	public onBeforeRendering(): void {}
	/**
	 * UI5 lifecycle hook invoked after every rendering cycle of the view.
	 * @since 0.1.0
	 */
	public onAfterRendering(): void {}
	/**
	 * UI5 lifecycle hook invoked when the controller is destroyed.
	 * @since 0.1.0
	 */
	public onExit(): void {}

	/**
	 * Called by the DialogProvider after initialization and on each reopen.
	 * Subclasses use this to populate the dialog with the provided data.
	 *
	 * @param data - Data payload passed from the caller
	 * @returns Either void for synchronous population, or a `Promise` that
	 * the provider awaits before the dialog is opened.
	 */
	public abstract onData(data: object | Context | BaseObject | null): void | Promise<void>;

	/**
	 * Stores the owner component reference for model and service access.
	 *
	 * @param component - The owning UI5 component
	 * @since 0.1.0
	 */
	public setOwnerComponent(component: Component): void {
		this.ownerComponent = component;
	}

	/**
	 * Returns the owner component.
	 *
	 * @returns The owning UI5 component
	 * @since 0.1.0
	 */
	public getOwnerComponent(): Component {
		return this.ownerComponent;
	}

	/**
	 * Stores the fragment ID prefix used for scoped control lookups.
	 *
	 * @param id - The fragment-scoped ID prefix
	 * @since 0.1.0
	 */
	public setFragmentId(id: string): void {
		this.fragmentId = id;
	}

	/**
	 * Stores the root control of the loaded fragment.
	 *
	 * Called by {@link DialogProvider} after `Fragment.load()` resolves. Not
	 * intended for direct use by subclasses.
	 *
	 * @param control - The fragment's root control, or `undefined` to clear
	 * @since 0.1.0
	 */
	public setRootControl(control: Control | undefined): void {
		this._rootControl = control;
	}

	/**
	 * Returns the root control of the loaded fragment.
	 *
	 * The return type is generic so callers can specify the expected control
	 * type (e.g. `Dialog`, `Popover`) without an explicit cast. Returns
	 * `undefined` before the fragment has been loaded (i.e. before
	 * `DialogProvider.open()` completes) and after the provider has been
	 * destroyed.
	 *
	 * @returns The root control or `undefined`
	 * @since 0.1.0
	 */
	public getRootControl<T extends Control = Control>(): T | undefined {
		return this._rootControl as T | undefined;
	}

	/**
	 * Looks up a control inside the loaded fragment by its local ID.
	 *
	 * @param id - The local control ID (without fragment prefix)
	 * @returns The control or undefined if not found
	 * @since 0.1.0
	 */
	public fragmentById<T extends Element>(id: string): T | undefined {
		return Fragment.byId(this.fragmentId, id) as T | undefined;
	}

	/**
	 * Resolves the i18n resource bundle from the owner component.
	 *
	 * @returns The resource bundle
	 * @since 0.1.0
	 */
	protected async getResourceBundle(): Promise<ResourceBundle> {
		const i18nModel = this.ownerComponent.getModel("i18n") as ResourceModel | undefined;
		if (!i18nModel) {
			throw new Error(
				'No "i18n" model found on the owner component. ' +
					'Ensure a ResourceModel named "i18n" is set before calling getResourceBundle().',
			);
		}
		const bundleOrPromise = i18nModel.getResourceBundle();
		if (bundleOrPromise instanceof Promise) {
			return bundleOrPromise;
		}
		return bundleOrPromise as ResourceBundle;
	}

	/**
	 * Fires a custom event on the given control, typically the dialog root element.
	 *
	 * @param control - The control to fire the event on
	 * @param settings - Event ID, parameters, and optional flags
	 * @since 0.1.0
	 */
	protected fireDialogEvent(
		control: Control,
		settings: {
			eventId: string;
			parameters?: object;
			allowPreventDefault?: boolean;
			enableEventBubbling?: boolean;
		},
	): void {
		control.fireEvent(
			settings.eventId,
			settings.parameters,
			settings.allowPreventDefault,
			settings.enableEventBubbling,
		);
	}

	/**
	 * Fires a "CREATE" event with the given data payload.
	 *
	 * @param control - The control to fire the event on
	 * @param data - The creation data
	 * @since 0.1.0
	 */
	protected fireCreateEvent(control: Control, data: object): void {
		this.fireDialogEvent(control, { eventId: "CREATE", parameters: { data } });
	}

	/**
	 * Fires a "SAVE" event with the binding context and updated fields.
	 *
	 * @param control - The control to fire the event on
	 * @param source - The binding context of the entity being saved
	 * @param updateFields - Object containing the updated field values
	 * @since 0.1.0
	 */
	protected fireSaveEvent(
		control: Control,
		source: Context | null | undefined,
		updateFields: object,
	): void {
		this.fireDialogEvent(control, {
			eventId: "SAVE",
			parameters: { source, updateFields },
		});
	}

	/**
	 * Fires a "CANCEL" event.
	 *
	 * @param control - The control to fire the event on
	 * @since 0.1.0
	 */
	protected fireCancelEvent(control: Control): void {
		this.fireDialogEvent(control, { eventId: "CANCEL" });
	}

	/**
	 * Fires a "DELETE" event with the binding context of the entity to delete.
	 *
	 * @param control - The control to fire the event on
	 * @param data - The binding context of the entity to delete
	 * @since 0.1.0
	 */
	protected fireDeleteEvent(control: Control, data: Context | null | undefined): void {
		this.fireDialogEvent(control, { eventId: "DELETE", parameters: { data } });
	}

	/**
	 * Fires an "EDIT" event with the binding context of the entity to edit.
	 *
	 * @param control - The control to fire the event on
	 * @param data - The binding context of the entity to edit
	 * @since 0.1.0
	 */
	protected fireEditEvent(control: Control, data: Context | null | undefined): void {
		this.fireDialogEvent(control, { eventId: "EDIT", parameters: { data } });
	}
}
