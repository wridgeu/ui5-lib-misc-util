import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import type BaseObject from "sap/ui/base/Object";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import type Element from "sap/ui/core/Element";
import Fragment from "sap/ui/core/Fragment";
import Controller from "sap/ui/core/mvc/Controller";
import type Context from "sap/ui/model/Context";
import type ResourceModel from "sap/ui/model/resource/ResourceModel";

/** A UI5 class, passed to the typed lookups as the expected type. */
type UI5Class<T> = (abstract new (...args: never[]) => T) & {
	getMetadata(): { getName(): string };
};

/**
 * Returns `element` when it is absent or an instance of `type`, and throws
 * otherwise: a lookup that finds the wrong class is a programming error.
 */
function checkType<E extends Element>(
	element: E | undefined,
	type: UI5Class<Element> | undefined,
	method: string,
): E | undefined {
	if (element === undefined || type === undefined) return element;
	// Read the name first: once `instanceof` fails, TS narrows `element` to never.
	const actual = element.getMetadata().getName();
	if (element instanceof type) return element;
	throw new TypeError(
		`AbstractDialogController.${method}: expected ${type.getMetadata().getName()}, got ${actual}`,
	);
}

/**
 * Abstract base class for dialog fragment controllers.
 *
 * Fragments loaded by `DialogManager` / `DialogProvider` that need their own
 * controller must extend this class. It enforces the lifecycle contract the
 * manager invokes (`onInit`, `onData`, `onBeforeRendering`, `onAfterRendering`,
 * `onExit`) and provides fragment-scoped control lookup.
 *
 * Fragments that are opened against the root view's controller (no dedicated
 * `controllerName`) do not use this class.
 *
 * Because dialog fragments are loaded without a backing `View`, the inherited
 * `Controller` methods `this.getView()` and `this.byId()` always return
 * `undefined`. Use {@link fragmentById} for fragment-scoped control lookups
 * and {@link getRootControl} for the fragment's root control.
 *
 * @namespace ui5.misc.util.dialog
 * @since 0.1.0
 */
export default abstract class AbstractDialogController extends Controller {
	/** Component supplied by the dialog provider before `onInit` runs. */
	protected ownerComponent!: Component;
	/** Instance ID used by `fragmentById` to scope lookups to this fragment. */
	protected fragmentId!: string;
	private _rootControl: Control | undefined;

	/**
	 * Invoked once by `DialogProvider.open()` after the controller is instantiated
	 * and the fragment has loaded.
	 */
	public override onInit(): void {}
	/**
	 * Invoked **once** on first open by `DialogProvider.open()` after `onData()`
	 * resolves, before the overlay is opened. Not invoked again on subsequent
	 * reopens in `cacheMode: "reuse"`.
	 */
	public override onBeforeRendering(): void {}
	/**
	 * Invoked **once** on first open by `DialogProvider.open()`, synchronously
	 * after `dialog.open()` is called, before the open animation completes and
	 * before UI5's own `_setInitialFocus()` runs. Not invoked again on
	 * subsequent reopens in `cacheMode: "reuse"`. Suitable for post-render
	 * setup that does not interact with focus or animation timing.
	 *
	 * Do not use this hook to focus a control: UI5's open-completion logic
	 * runs afterwards and will overwrite any focus set here. Prefer the
	 * declarative `initialFocus` association on the `<Dialog>` (or
	 * `<Popover>` / `<ResponsivePopover>`) in the XML fragment; for a
	 * dynamic focus target, wire `provider.on("afterOpen", ...)` instead.
	 */
	public override onAfterRendering(): void {}
	/**
	 * Invoked by `DialogProvider` on every close path and during teardown
	 * (including when `onInit()`, `onData()`, or `onBeforeRendering()` throws
	 * and `DialogManager` destroys the half-built provider). In reuse mode the
	 * controller survives across close cycles; in destroy mode it is torn down
	 * after this returns.
	 */
	public override onExit(): void {}

	/**
	 * Called by the DialogProvider after initialization and on each reopen.
	 * Subclasses use this to populate the dialog with the provided data.
	 *
	 * In `cacheMode: "reuse"` this is also the explicit reset point. The
	 * controller, fragment, bindings, and DOM persist across open/close
	 * cycles, and `onInit()` runs only on the first open; any field whose
	 * prior-cycle value should not survive into the next open must be
	 * cleared here (typically by overwriting the model state the bindings
	 * read from). `cacheMode: "destroy"` recreates everything per open and
	 * does not need this discipline.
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
	 * @internal
	 */
	public setOwnerComponent(component: Component): void {
		this.ownerComponent = component;
	}

	/**
	 * Returns the owner component.
	 *
	 * @returns The owning UI5 component
	 */
	public override getOwnerComponent(): Component {
		return this.ownerComponent;
	}

	/**
	 * Stores the fragment ID prefix used for scoped control lookups.
	 *
	 * @param id - The fragment-scoped ID prefix
	 * @internal
	 */
	public setFragmentId(id: string): void {
		this.fragmentId = id;
	}

	/**
	 * Stores the root control of the loaded fragment.
	 *
	 * Called by `DialogProvider` after `Fragment.load()` resolves. Not
	 * intended for direct use by subclasses.
	 *
	 * @param control - The fragment's root control, or `undefined` to clear
	 * @internal
	 */
	public setRootControl(control: Control | undefined): void {
		this._rootControl = control;
	}

	/**
	 * Returns the root control of the loaded fragment, checked against
	 * `type` (e.g. `Dialog`, `Popover`); the return type is inferred from
	 * it. Set by `DialogProvider` as soon as `Fragment.load()` resolves —
	 * before `onInit()`, `onData()`, and `onBeforeRendering()` run. Returns
	 * `undefined` before the fragment has been loaded and after the provider
	 * has been destroyed.
	 *
	 * @param type - The class the root control is expected to be
	 * @returns The root control or `undefined`
	 * @throws {TypeError} When the root control is not an instance of `type`
	 *
	 * @example
	 * this.getRootControl(Dialog)?.close();
	 */
	public getRootControl<T extends Control>(type: UI5Class<T>): T | undefined;
	/**
	 * Returns the root control of the loaded fragment as a `Control`, or
	 * `undefined` before the fragment has been loaded and after the provider
	 * has been destroyed. Set before `onInit()`, `onData()`, and
	 * `onBeforeRendering()` run.
	 *
	 * @returns The root control or `undefined`
	 */
	public getRootControl(): Control | undefined;
	public getRootControl(type?: UI5Class<Control>): Control | undefined {
		return checkType(this._rootControl, type, "getRootControl");
	}

	/**
	 * Looks up a control inside the loaded fragment by its local ID, checked
	 * against `type`; the return type is inferred from it.
	 *
	 * @param id - The local control ID (without fragment prefix)
	 * @param type - The class the control is expected to be
	 * @returns The control or undefined if not found
	 * @throws {TypeError} When the control is not an instance of `type`
	 */
	public fragmentById<T extends Element>(id: string, type: UI5Class<T>): T | undefined;
	/**
	 * Looks up a control inside the loaded fragment by its local ID.
	 *
	 * @param id - The local control ID (without fragment prefix)
	 * @returns The control or undefined if not found
	 */
	public fragmentById(id: string): Element | undefined;
	public fragmentById(id: string, type?: UI5Class<Element>): Element | undefined {
		return checkType(Fragment.byId(this.fragmentId, id), type, "fragmentById");
	}

	/**
	 * Resolves the i18n resource bundle from the owner component.
	 *
	 * @returns The resource bundle
	 * @throws {Error} When no `"i18n"` model exists on `ownerComponent`
	 */
	protected async getResourceBundle(): Promise<ResourceBundle> {
		const i18nModel = this.ownerComponent.getModel("i18n") as ResourceModel | undefined;
		if (!i18nModel) {
			throw new Error(
				'No "i18n" model found on the owner component. ' +
					'Ensure a ResourceModel named "i18n" is set before calling getResourceBundle().',
			);
		}
		return i18nModel.getResourceBundle();
	}

	/**
	 * Fires a custom event on the given control, typically the dialog root element.
	 *
	 * @param control - The control to fire the event on
	 * @param settings - Event ID, parameters, and optional flags
	 * @returns `false` when `allowPreventDefault` is `true` and a listener called `preventDefault()`, otherwise `true`
	 */
	protected fireDialogEvent(
		control: Control,
		settings: {
			eventId: string;
			parameters?: object;
			allowPreventDefault?: boolean;
			enableEventBubbling?: boolean;
		},
	): boolean {
		return (
			control.fireEvent(
				settings.eventId,
				settings.parameters,
				settings.allowPreventDefault,
				settings.enableEventBubbling,
			) !== false
		);
	}
}
