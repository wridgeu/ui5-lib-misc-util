sap.ui.define(["sap/ui/core/Fragment", "sap/ui/core/mvc/Controller"], function (Fragment, Controller) {
  "use strict";

  /** A UI5 class, passed to the typed lookups as the expected type. */

  /**
   * Returns `element` when it is absent or an instance of `type`, and throws
   * otherwise: a lookup that finds the wrong class is a programming error.
   */
  function checkType(element, type, method) {
    if (element === undefined || type === undefined) return element;
    // Read the name first: once `instanceof` fails, TS narrows `element` to never.
    const actual = element.getMetadata().getName();
    if (element instanceof type) return element;
    throw new TypeError(`AbstractDialogController.${method}: expected ${type.getMetadata().getName()}, got ${actual}`);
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
  const AbstractDialogController = Controller.extend("ui5.misc.util.dialog.AbstractDialogController", {
    /**
     * Invoked once by `DialogProvider.open()` after the controller is instantiated
     * and the fragment has loaded.
     */
    onInit: function _onInit() {},
    /**
     * Invoked **once** on first open by `DialogProvider.open()` after `onData()`
     * resolves, before the overlay is opened. Not invoked again on subsequent
     * reopens in `cacheMode: "reuse"`.
     */
    onBeforeRendering: function _onBeforeRendering() {},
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
    onAfterRendering: function _onAfterRendering() {},
    /**
     * Invoked by `DialogProvider` on every close path and during teardown
     * (including when `onInit()`, `onData()`, or `onBeforeRendering()` throws
     * and `DialogManager` destroys the half-built provider). In reuse mode the
     * controller survives across close cycles; in destroy mode it is torn down
     * after this returns.
     */
    onExit: function _onExit() {},
    /**
     * Stores the owner component reference for model and service access.
     *
     * @param component - The owning UI5 component
     * @internal
     */
    setOwnerComponent: function _setOwnerComponent(component) {
      this.ownerComponent = component;
    },
    /**
     * Returns the owner component.
     *
     * @returns The owning UI5 component
     */
    getOwnerComponent: function _getOwnerComponent() {
      return this.ownerComponent;
    },
    /**
     * Stores the fragment ID prefix used for scoped control lookups.
     *
     * @param id - The fragment-scoped ID prefix
     * @internal
     */
    setFragmentId: function _setFragmentId(id) {
      this.fragmentId = id;
    },
    /**
     * Stores the root control of the loaded fragment.
     *
     * Called by `DialogProvider` after `Fragment.load()` resolves. Not
     * intended for direct use by subclasses.
     *
     * @param control - The fragment's root control, or `undefined` to clear
     * @internal
     */
    setRootControl: function _setRootControl(control) {
      this._rootControl = control;
    },
    getRootControl: function _getRootControl(type) {
      return checkType(this._rootControl, type, "getRootControl");
    },
    fragmentById: function _fragmentById(id, type) {
      return checkType(Fragment.byId(this.fragmentId, id), type, "fragmentById");
    },
    /**
     * Resolves the i18n resource bundle from the owner component.
     *
     * @returns The resource bundle
     * @throws {Error} When no `"i18n"` model exists on `ownerComponent`
     */
    getResourceBundle: async function _getResourceBundle() {
      const i18nModel = this.ownerComponent.getModel("i18n");
      if (!i18nModel) {
        throw new Error('No "i18n" model found on the owner component. ' + 'Ensure a ResourceModel named "i18n" is set before calling getResourceBundle().');
      }
      return i18nModel.getResourceBundle();
    },
    /**
     * Fires a custom event on the given control, typically the dialog root element.
     *
     * @param control - The control to fire the event on
     * @param settings - Event ID, parameters, and optional flags
     * @returns `false` when `allowPreventDefault` is `true` and a listener called `preventDefault()`, otherwise `true`
     */
    fireDialogEvent: function _fireDialogEvent(control, settings) {
      return control.fireEvent(settings.eventId, settings.parameters, settings.allowPreventDefault, settings.enableEventBubbling) !== false;
    }
  });
  return AbstractDialogController;
});
//# sourceMappingURL=AbstractDialogController-dbg.js.map
