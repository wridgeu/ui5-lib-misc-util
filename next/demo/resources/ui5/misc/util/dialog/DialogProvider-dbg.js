sap.ui.define(["sap/base/Log", "sap/m/Button", "sap/m/Dialog", "sap/m/Popover", "sap/m/ResponsivePopover", "sap/m/Text", "sap/ui/base/EventProvider", "sap/ui/core/Fragment", "sap/ui/core/Lib", "sap/ui/core/mvc/Controller"], function (Log, Button, Dialog, Popover, ResponsivePopover, Text, EventProvider, Fragment, Lib, Controller) {
  "use strict";

  /** Cache lifecycle for a dialog provider. */

  /** Where `addDependent()` is called to root the overlay in the control hierarchy. */

  /** Button shorthand for content-mode dialog shells. */

  /**
   * Common properties shared by fragment-mode and content-mode dialog opens.
   *
   * In `cacheMode: "reuse"`, subsequent opens with the same `id` reuse the
   * cached provider instance and ignore all properties other than `data`.
   */

  /** Properties for opening a fragment-based dialog. */

  /** Content value a content-mode factory returns. */

  /** Shared content-mode fields; `Overlay` is the shell `overlayType` selects. */

  /** Content mode for `sap.m.Dialog`. */

  /** Content mode for `sap.m.Popover`. No footer buttons or value state. */

  /** Content mode for `sap.m.ResponsivePopover`. Footer buttons, no value state. */

  /** Properties for opening a content-mode (programmatic) dialog. */

  /** Properties passed to DialogManager.open() to configure and open a dialog. */

  /**
   * Narrows open properties to the content-mode variant.
   *
   * @internal Exported so DialogManager can share the discriminator; not part of
   *   the consumer API and may change without a semver major bump.
   */
  function isContentProps(props) {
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

  /**
   * The floating shell control the provider builds. Throughout this module,
   * "overlay" is the generic term for whichever of these three controls
   * `overlayType` selects: `Dialog`, `Popover`, or `ResponsivePopover`.
   */

  /** Content-mode hooks over the overlay union; each props variant narrows the overlay type. */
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
  const DialogProvider = EventProvider.extend("ui5.misc.util.dialog.DialogProvider", {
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
    constructor: function _constructor(ownerComponent, props) {
      EventProvider.prototype.constructor.call(this);
      this._isOpened = false;
      this._isOpening = false;
      this._closeFired = false;
      // From the overlay's beforeClose until the cycle ends.
      this._closing = false;
      this._cancelPending = false;
      this._exitCalled = false;
      // Set in `destroy()`; checked after every `await` in `open()` so an
      // in-flight load resolving against a torn-down provider does not open an
      // orphaned overlay (FLP `Component.exit` race).
      this._destroyed = false;
      this._dialog = null;
      this._deferredEventHandlers = [];
      // Pending `once()` rejecters tracked independently of `_closeFired` so
      // `destroy()` settles them even on a closed reuse-mode provider without
      // double-firing `CLOSE`.
      this._pendingOnceRejecters = new Set();
      // Persistent handlers already attached to `_dialog`, re-attached when a
      // fresh cycle builds a new overlay (destroy-mode re-open).
      this._persistentHandlers = [];
      this._openerElement = null;
      this._needsFocusRestore = false;
      // Non-persistent handlers that are currently attached to `this._dialog` and
      // have not yet fired. Tracked so reuse-mode cleanup can detach them between
      // open/close cycles, preventing stale closures from leaking into the next
      // cycle.
      this._pendingOnceRegistrations = [];
      this._reuseWarningEmitted = false;
      this._resolveCloseSettle = null;
      this._dialogId = DialogProvider.createDialogId({
        id: props.id,
        owner: props.owner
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
    },
    /**
     * Returns the view-scoped dialog ID used internally by
     * {@link Fragment.load} and `DialogManager`'s registry.
     */
    getId: function _getId() {
      return this._dialogId;
    },
    /**
     * Opens the overlay control. On first call, loads the fragment and optionally
     * its controller, or builds the content-mode shell. In "reuse" cache mode,
     * subsequent calls re-invoke `onData()` without rebuilding the overlay.
     *
     * Returns immediately (resolving `undefined`) when `_isOpening` is already
     * `true` or the provider has been destroyed.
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
    open: async function _open() {
      if (this._destroyed) return;
      if (this._isOpening) return;
      this._isOpening = true;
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
          await Promise.all(this._lazyLibraries.map(name => Lib.load({
            name
          })));
          if (this._destroyed) return;
        }
        if (this._cacheMode === "reuse" && this._dialog) {
          await this._reopenCached(props, this._dialog);
          return;
        }
        const built = isContentProps(props) ? await this._buildContentCycle(props) : await this._loadFragmentCycle();
        if (built) this._showFreshCycle();
      } finally {
        this._isOpening = false;
      }
    },
    /**
     * Wires the freshly built overlay up and shows it, honouring a `close()`
     * that arrived while it was still being built.
     */
    _showFreshCycle: function _showFreshCycle() {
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
    },
    /**
     * Consumes a `close()` that arrived while the provider was opening.
     *
     * @returns True when a cancel was queued, which the caller must act on
     */
    _takeCancel: function _takeCancel() {
      if (!this._cancelPending) return false;
      this._cancelPending = false;
      return true;
    },
    /**
     * Ends the cycle whose close animation is still running and waits for the
     * overlay to finish closing. sap.m would otherwise re-open first and let
     * the old cycle's `afterClose` end the new cycle.
     */
    _settleCloseAnimation: async function _settleCloseAnimation(overlay) {
      this._endCycle();
      if (this._destroyed || overlay.isDestroyed()) return;
      await new Promise(resolve => {
        const done = () => {
          this._resolveCloseSettle = null;
          resolve();
        };
        this._resolveCloseSettle = done;
        overlay.attachEventOnce("afterClose", done);
      });
    },
    /**
     * Re-opens the cached overlay of a reuse-mode provider. `onData()` runs
     * again; the overlay, its content, and its controller are not rebuilt.
     */
    _reopenCached: async function _reopenCached(props, overlay) {
      this._closeFired = false;
      this._exitCalled = false;
      await this._runReopenData(props, overlay);
      if (this._destroyed) return;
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
    },
    /** The reuse-cycle reset point: `onData()` from whichever mode is in play. */_runReopenData: async function _runReopenData(props, overlay) {
      if (!isContentProps(props)) {
        await this._controller?.onData(this._data);
        return;
      }
      const hooks = props;
      if (hooks.onData) {
        await hooks.onData(this._data, overlay);
        return;
      }
      if (this._reuseWarningEmitted) return;
      this._reuseWarningEmitted = true;
      Log.getLogger("ui5.misc.util.dialog.DialogProvider").warning(`reuse-mode dialog "${this._dialogId}" opened without onData; caller is responsible for re-populating content between cycles`);
    },
    /**
     * Content mode: resolves the consumer's content, builds the shell around
     * it, parents it, and runs `configure` and `onData`.
     *
     * @returns False when `destroy()` won a race with an await and `open()`
     *   should bail
     */
    _buildContentCycle: async function _buildContentCycle(props) {
      // Like the fragment path, run the factory as the owner component so
      // the controls it creates get an owner.
      const content = this._ownerComponent.runAsOwner(() => typeof props.content === "function" ? props.content({
        createId: id => this._owner.createId(id),
        controller: this._owner.getController()
      }) : props.content);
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
      const normalized = this._ownerComponent.runAsOwner(() => this._normalizeContentValue(resolved));
      let overlay;
      try {
        overlay = this._ownerComponent.runAsOwner(() => this._buildOverlay(props, normalized));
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
      const hooks = props;
      if (hooks.onAfterOpen) {
        overlay.attachEvent("afterOpen", () => this._runHook("onAfterOpen", () => hooks.onAfterOpen?.(overlay)));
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
    },
    /**
     * Fragment mode: loads the optional controller and the fragment, parents
     * the root control, and runs the controller's init and data hooks.
     *
     * @returns False when `destroy()` won a race with an await and `open()`
     *   should bail
     */
    _loadFragmentCycle: async function _loadFragmentCycle() {
      // Kept local until the fragment loads: `destroy()` must not call
      // `onExit()` on a controller whose `onInit()` never ran.
      let controller;
      const controllerName = this._controllerModuleId;
      if (controllerName) {
        // Run the factories as the owner component so the controller
        // gets its manifest extensions and fragment controls get an owner.
        controller = await this._ownerComponent.runAsOwner(() => Controller.create({
          name: controllerName
        }));
        if (this._destroyed) {
          controller.destroy();
          return false;
        }
      }
      let loadedFragment;
      try {
        loadedFragment = await this._ownerComponent.runAsOwner(() => Fragment.load({
          id: this._dialogId,
          name: this._dialogModuleId,
          // Without a dialog controller, handlers resolve against the owner's.
          controller: controller ?? this._owner.getController()
        }));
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
        throw new Error(`Fragment "${this._dialogModuleId}" must have a single root control, but returned an array.`);
      }
      this._dialog = loadedFragment;
      this._controller = controller;
      this._addAsDependent(this._dialog);
      return this._initFragmentController(this._dialog);
    },
    /**
     * Wires the fragment-owned controller and runs its `onInit`, `onData`, and
     * `onBeforeRendering` lifecycle hooks. Returns `false` if the provider was
     * destroyed during initialization.
     */
    _initFragmentController: async function _initFragmentController(dialog) {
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
    },
    /**
     * Parents the overlay per `dependentTarget`, which decides which models
     * the overlay inherits. `"none"`, or `"control"` without a docking
     * control, leaves it unparented.
     */
    _addAsDependent: function _addAsDependent(overlay) {
      if (this._dependentTarget === "owner") {
        this._owner.addDependent(overlay);
      } else if (this._dependentTarget === "control" && this._dockingControl) {
        this._dockingControl.addDependent(overlay);
      }
    },
    _attachDeferredHandlers: function _attachDeferredHandlers() {
      for (const handler of this._deferredEventHandlers) {
        this._attachDeferredHandler(handler);
      }
      this._deferredEventHandlers = [];
    },
    /**
     * Attaches a deferred handler to the current dialog. Persistent handlers
     * are attached as normal long-lived listeners. Non-persistent handlers are
     * wrapped so that the wrapper self-detaches on first fire (replacing the
     * behaviour of `attachEventOnce`) and is tracked in
     * `_pendingOnceRegistrations` so reuse-mode cleanup can detach it
     * explicitly if it never fires.
     */
    _attachDeferredHandler: function _attachDeferredHandler(handler) {
      if (!this._dialog) return;
      if (handler.persistent) {
        this._dialog.attachEvent(handler.eventType, handler.callback);
        this._persistentHandlers.push(handler);
        return;
      }
      const userCallback = handler.callback;
      const eventType = handler.eventType;
      const wrapped = event => {
        // Null when a `closeEvents` listener on the same event already ran onClose(); nothing left to detach.
        if (this._dialog !== null) {
          this._dialog.detachEvent(eventType, wrapped);
          this._pendingOnceRegistrations = this._pendingOnceRegistrations.filter(r => r.wrapped !== wrapped);
        }
        userCallback(event);
      };
      this._dialog.attachEvent(eventType, wrapped);
      this._pendingOnceRegistrations.push({
        eventType,
        wrapped
      });
    },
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
    _detachPendingOnceHandlers: function _detachPendingOnceHandlers() {
      if (!this._dialog) {
        this._pendingOnceRegistrations = [];
        return;
      }
      for (const r of this._pendingOnceRegistrations) {
        this._dialog.detachEvent(r.eventType, r.wrapped);
      }
      this._pendingOnceRegistrations = [];
    },
    _normalizeContentValue: function _normalizeContentValue(value) {
      if (typeof value === "string") return [new Text({
        text: value
      })];
      return Array.isArray(value) ? value : [value];
    },
    _buildOverlay: function _buildOverlay(props, content) {
      const {
        title,
        contentWidth,
        contentHeight
      } = props;
      const shell = {
        id: this._dialogId,
        title,
        contentWidth,
        contentHeight,
        content
      };
      if (props.overlayType === "Popover") {
        return new Popover({
          ...shell,
          placement: props.placement
        });
      }
      let beginButton;
      let endButton;
      try {
        beginButton = props.beginButton ? this._buildButton(props.beginButton) : undefined;
        endButton = props.endButton ? this._buildButton(props.endButton) : undefined;
        if (props.overlayType === "ResponsivePopover") {
          return new ResponsivePopover({
            ...shell,
            placement: props.placement,
            beginButton,
            endButton
          });
        }
        return new Dialog({
          ...shell,
          state: props.state,
          beginButton,
          endButton
        });
      } catch (error) {
        if (beginButton && !beginButton.isDestroyed()) beginButton.destroy();
        if (endButton && !endButton.isDestroyed()) endButton.destroy();
        throw error;
      }
    },
    _buildButton: function _buildButton(config) {
      const {
        press
      } = config;
      return new Button({
        text: config.text,
        type: config.type,
        // Omit the key without a handler: `press: undefined` throws in applySettings.
        ...(press && {
          press: event => {
            if (!this._dialog) return;
            press(event, () => this.close(), this._dialog);
          }
        })
      });
    },
    /**
     * Attaches the unified close-event listeners that translate overlay
     * close events into the provider's `onClose()` + `CLOSE` event.
     */
    _attachUnifiedCloseListener: function _attachUnifiedCloseListener() {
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
        this._closeEvents = this._closeEvents.filter(e => e !== "afterClose");
        if (!this._closeEvents.includes("INTERNAL_CLOSE")) {
          this._closeEvents.push("INTERNAL_CLOSE");
        }
      }
      for (const eventType of this._closeEvents) {
        const isCustomCloseEvent = eventType !== "afterClose" && eventType !== "INTERNAL_CLOSE";
        dialog.attachEvent(eventType, () => {
          const alreadyClosed = this._closeFired;
          this._endCycle();
          if (!alreadyClosed && isCustomCloseEvent && this._cacheMode === "reuse" && !this._isOpened && !this._isOpening && this._hasCloseMethod()) {
            this._closeOverlay();
          }
        });
      }
    },
    /** Ends the current cycle once: runs `onClose()`, then fires the provider's `CLOSE`. */_endCycle: function _endCycle() {
      this._closing = false;
      if (this._closeFired) return;
      this._closeFired = true;
      this.onClose();
      this.fireEvent("CLOSE");
    },
    _openOverlay: function _openOverlay() {
      if (!this._dialog) return;
      // A re-open while open would capture focus inside the overlay.
      if (!this._isOpened) {
        this._openerElement = document.activeElement;
        // sap.m.Popover.close() restores focus itself, but a light dismiss or
        // a destroy while open does not; see onClose().
        this._needsFocusRestore = "openBy" in this._dialog;
      }
      if ("openBy" in this._dialog) {
        if (!this._dockingControl) {
          throw new Error(`Overlay "${this._dialogId}" requires openBy(); pass a dockingControl.`);
        }
        this._dialog.openBy(this._dockingControl);
      } else if ("open" in this._dialog) {
        this._dialog.open();
      }
    },
    /**
     * Destroys the overlay, which also removes it from its dependent parent,
     * and runs the content-mode `onDestroy` hook.
     */
    _destroyOverlay: function _destroyOverlay() {
      if (!this._dialog) return;
      this._dialog.destroy();
      this._dialog = null;
      const onDestroy = this._props.onDestroy;
      if (onDestroy) this._runHook("onDestroy", onDestroy);
    },
    /**
     * Runs a consumer hook, logging a throw instead of propagating it so the
     * provider's own open/close/teardown bookkeeping still completes.
     */
    _runHook: function _runHook(name, hook) {
      try {
        hook();
      } catch (error) {
        Log.getLogger("ui5.misc.util.dialog.DialogProvider").error(`${name} for dialog "${this._dialogId}" threw`, error instanceof Error ? error.stack || error.message : String(error));
      }
    },
    _hasCloseMethod: function _hasCloseMethod() {
      return this._dialog !== null && "close" in this._dialog;
    },
    /**
     * Closes the overlay control. A call while the provider is still opening
     * sets a cancellation flag and lets any already-started async steps
     * (`lazyLibraries`, `Fragment.load`, `content` factory, `onInit`,
     * `onData`) finish before cancelling right before the overlay is shown,
     * ending the cycle without displaying the overlay.
     */
    close: function _close() {
      if (this._isOpening) {
        this._cancelPending = true;
        return;
      }
      this._closeOverlay();
    },
    _closeOverlay: function _closeOverlay() {
      if (!this._dialog) return;
      if (this._hasCloseMethod()) {
        this._dialog.close();
      } else {
        // Fire INTERNAL_CLOSE on the dialog so it flows through the
        // unified cleanup listener attached in open(). This ensures
        // onClose() runs and the provider's CLOSE event still fires.
        this._dialog.fireEvent("INTERNAL_CLOSE");
      }
    },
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
    onClose: function _onClose() {
      const controller = this._controller;
      if (controller && !this._exitCalled) {
        this._exitCalled = true;
        this._runHook("onExit", () => controller.onExit());
      }

      // Reuse keeps the overlay, so unfired once() and non-persistent deferred handlers are dropped;
      // destroy mode tears down the overlay along with them.
      if (this._cacheMode === "reuse") {
        this._detachPendingOnceHandlers();
        this._deferredEventHandlers = this._deferredEventHandlers.filter(h => h.persistent);
      } else {
        this._pendingOnceRegistrations = [];
        this._releaseController();
        this._destroyOverlay();
      }
      this._isOpened = false;
      this._restoreFocus();
    },
    /** Detaches and destroys the controller this provider created, which also tears down its extensions. */_releaseController: function _releaseController() {
      this._controller?.setRootControl(undefined);
      this._controller?.destroy();
      this._controller = undefined;
    },
    /**
     * Returns focus to the opener of a Popover-like overlay. Only when focus
     * fell to body: Dialog and Popover.close() handle it themselves; after a
     * light dismiss the user has already moved it.
     */
    _restoreFocus: function _restoreFocus() {
      if (this._needsFocusRestore && this._openerElement && (document.activeElement === null || document.activeElement === document.body) && this._openerElement.isConnected) {
        this._openerElement.focus();
      }
      this._openerElement = null;
      this._needsFocusRestore = false;
    },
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
    on: function _on(eventType, callback) {
      if (this._destroyed) return this;
      if (this._isOpened && this._dialog) {
        // Registered so reuse-mode close cleanup can detach it; attachEventOnce would outlive the cycle.
        this._attachDeferredHandler({
          eventType,
          callback
        });
      } else {
        this._deferredEventHandlers.push({
          eventType,
          callback
        });
      }
      return this;
    },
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
    onPersistent: function _onPersistent(eventType, callback) {
      if (this._destroyed) return this;
      if (this._isOpened && this._dialog) {
        this._attachDeferredHandler({
          eventType,
          callback,
          persistent: true
        });
      } else {
        this._deferredEventHandlers.push({
          eventType,
          callback,
          persistent: true
        });
      }
      return this;
    },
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
    once: function _once(eventType) {
      if (this._destroyed) {
        return Promise.reject(new Error(`DialogProvider.once("${eventType}"): dialog closed before event was fired`));
      }
      const {
        promise,
        resolve,
        reject
      } = Promise.withResolvers();
      const rejectClosed = () => {
        this._pendingOnceRejecters.delete(rejectClosed);
        reject(new Error(`DialogProvider.once("${eventType}"): dialog closed before event was fired`));
      };
      const onClose = () => {
        queueMicrotask(rejectClosed);
      };
      const onEvent = event => {
        this.detachEvent("CLOSE", onClose);
        this._pendingOnceRejecters.delete(rejectClosed);
        resolve(event);
      };
      this._pendingOnceRejecters.add(rejectClosed);
      if (this._isOpened && this._dialog) {
        // Route through `_attachDeferredHandler` so the wrapper is tracked
        // in `_pendingOnceRegistrations` and detached on close. See `on()`
        // for the underlying reuse-mode leak this guards against.
        this._attachDeferredHandler({
          eventType,
          callback: onEvent
        });
      } else {
        this._deferredEventHandlers.push({
          eventType,
          callback: onEvent
        });
      }

      // Reject on CLOSE if the awaited event has not fired first.
      // Covers user-driven close, destroy(), and the destroy-driven
      // cleanup DialogManager runs on a failed open. Deferred one microtask
      // so an awaited event that is also a closeEvent, whose close listener
      // fires CLOSE before the once() handler runs, still resolves.
      this.attachEventOnce("CLOSE", onClose);
      return promise;
    },
    /**
     * Returns the controller associated with this dialog, if one was loaded.
     *
     * @returns The dialog controller or undefined
     */
    getController: function _getController() {
      return this._controller;
    },
    /**
     * Returns the cache mode for this provider.
     *
     * @returns "destroy" or "reuse"
     */
    getCacheMode: function _getCacheMode() {
      return this._cacheMode;
    },
    /**
     * Returns whether `destroy()` has been called on this provider, `true`
     * from the start of `destroy()` (unlike `ManagedObject#isDestroyed`).
     *
     * @returns `true` once `destroy()` was called
     * @since 0.1.0
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
    /**
     * Returns whether the overlay is currently between `beforeClose` and
     * cycle end (its close animation is in progress).
     *
     * @returns `true` while closing
     */
    isClosing: function _isClosing() {
      return this._closing;
    },
    /**
     * Replaces the data that will be passed to `onData()` on the next open.
     *
     * @param data - New data payload
     */
    updateData: function _updateData(data) {
      this._data = data;
    },
    /**
     * Destroys the overlay control, releases its controller, and drops all deferred handlers.
     *
     * Fires the provider's internal `CLOSE` event (not an overlay event) before
     * tearing down so any pending `once()` promises reject with the standard
     * "dialog closed before event was fired" reason instead of hanging forever.
     */
    destroy: function _destroy() {
      if (this._destroyed) return;
      // First, so an in-flight open() bails at its next await instead of attaching an orphaned overlay.
      this._destroyed = true;
      this._resolveCloseSettle?.();
      // Before super.destroy() clears the bus, so pending once() promises settle
      // (CLOSE is an internal DialogProvider event, not an overlay event).
      // Also fire when destroyed mid-open (e.g. during _settleCloseAnimation while
      // _closeFired still reflects the previous cycle).
      if (!this._closeFired || this._isOpening) {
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
      this._isOpening = false;
      EventProvider.prototype.destroy.call(this);
    }
  });
  /**
   * Creates a stable dialog ID scoped to the owner.
   *
   * @param props - Object containing `id` and `owner`
   * @returns The scoped dialog ID
   */
  DialogProvider.createDialogId = function createDialogId({
    id,
    owner
  }) {
    if (!id || !id.trim()) {
      throw new Error("DialogProvider: 'id' must be a non-empty string.");
    }
    return owner.createId(id);
  };
  DialogProvider.isContentProps = isContentProps;
  return DialogProvider;
});
//# sourceMappingURL=DialogProvider-dbg.js.map
