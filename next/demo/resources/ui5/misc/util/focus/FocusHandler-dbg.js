sap.ui.define(["sap/base/Log", "sap/ui/base/Object", "sap/ui/core/Element"], function (Log, BaseObject, Element) {
  "use strict";

  const logger = Log.getLogger("ui5.misc.util.focus.FocusHandler");

  /**
   * Pending render delegate: a one-shot `onAfterRendering` hook attached to
   * an element that wasn't focusable yet at flush time. Cleared whenever a
   * new `set()`/`force()` supersedes the focus target, or on `destroy()`.
   */

  /**
   * Returns the control's current text value if it looks like an
   * `sap.m.InputBase` descendant, else undefined. Used to compute
   * `selectionEnd` for `applyFocusInfo` without introducing a hard
   * dependency on `sap.m`.
   */
  function readInputValue(element) {
    const candidate = element;
    if (typeof candidate.getValue !== "function") return undefined;
    const value = candidate.getValue();
    return typeof value === "string" ? value : undefined;
  }

  /** Options for {@link FocusHandler.set}. */
  /**
   * Focus management for timing gaps where UI5's built-in FocusHandler cannot
   * yet target the control: async fragment loading (the target does not exist
   * when `focus()` is called), cached view re-navigation (the previously
   * focused control is no longer in the DOM), and dialog content rendered
   * after attachment. The helper queues focus until the end of the current
   * tick; the last call in a tick wins. Targets whose DOM is not rendered
   * yet are automatically deferred to the next `onAfterRendering` via a
   * one-shot delegate, mirroring the upstream `sap/ui/core/FocusHandler`
   * patching pattern. Busy, blocked or modal-covered targets are not
   * re-rendered when the blocker goes away; see `set()`.
   *
   * **Target contract.** `set()` and `force()` accept UI5 elements only
   * (either a `sap/ui/core/Element` instance or an ID resolvable via
   * `view.byId` or `Element.getElementById`). Raw `HTMLElement`s are not
   * supported; if you need to focus a plain DOM node, call
   * `domNode.focus()` directly. `clear()` blurs the currently focused DOM
   * element only when it lives inside this handler's view
   * (`view.getDomRef()?.contains(activeElement)`), so calling `clear()` on
   * navigation away cannot steal focus from the FLP shell bar or a newly
   * navigated target view. In a Fiori launchpad, prefer view-local IDs or
   * `Element` references: the string-id fallback uses the page-global
   * `Element.getElementById` registry, and a raw ID not component-prefixed
   * can resolve to a sibling app's control.
   *
   * @namespace ui5.misc.util.focus
   * @since 0.1.0
   */
  const FocusHandler = BaseObject.extend("ui5.misc.util.focus.FocusHandler", {
    /**
     * Creates a new FocusHandler scoped to the given view.
     *
     * @param view - The view used for scoped control lookups
     */
    constructor: function _constructor(view) {
      BaseObject.prototype.constructor.call(this);
      this._stack = [];
      this._traceCall = false;
      this._timeoutId = null;
      this._pendingRenderDelegate = null;
      this._destroyed = false;
      this._view = view;
    },
    /**
     * Queue focus for end of current event loop tick. Multiple calls in the
     * same tick: last one wins.
     *
     * Two complementary deferral mechanisms are in play:
     *
     * 1. **Render deferral** (automatic). If the resolved target is not yet
     *    focusable at flush time (`Element.isFocusable()` returns false),
     *    focus is deferred to the target's next `onAfterRendering` via a
     *    one-shot delegate. Handles "control exists but DOM not ready yet".
     *    It does not handle busy, blocked or modal-covered targets: removing
     *    the blocker (e.g. `setBusy(false)`, closing the popup) does not
     *    re-render the target, so the delegate would move focus on a later,
     *    unrelated render. Call `set()` after removing the blocker (e.g. in
     *    the popup's `afterClose`), or `clear()` to drop the delegate.
     *
     * 2. **Explicit delay** (opt-in via `options.delay`). Shifts the flush
     *    itself by N milliseconds. Required for scenarios where the DOM is
     *    ready but the *environment* isn't: iOS/Android virtual keyboard
     *    sliding in, barcode scanner or USB HID keyboard initialising, CSS
     *    transitions on an opening dialog or panel, initial-page-load
     *    layout that hasn't settled. These are *not* covered by render
     *    deferral because `onAfterRendering` fires before the browser is
     *    done painting and before external devices are warmed up.
     *
     * The two mechanisms stack: when both apply, the explicit delay elapses
     * first, then if the element is still not focusable the render delegate
     * takes over.
     *
     * If the target never becomes focusable (permanently hidden, visibility
     * bound off), the delegate re-attaches on every render of the target
     * until `clear()` or `destroy()` runs; call `clear()` when navigating
     * away from a flow whose target may not appear.
     *
     * @param element - A UI5 Element or its ID (view-scoped lookup first, then global)
     * @param options - Optional deferral controls
     * @param options.delay - Milliseconds to wait before attempting focus.
     *   Defaults to `0` (end-of-tick). Typical non-zero values: `200`-`500`
     *   for CSS transitions / mobile keyboards, `1000` for slow-boot
     *   barcode scanners or kiosk keyboards.
     *
     * @example
     * this.focusHandler.set("myInput");
     *
     * @example
     * this.focusHandler.set("scanInput", { delay: 300 });
     */
    set: function _set(element, options) {
      if (this._destroyed) return;
      const control = this._resolveElement(element);
      if (!control) {
        logger.warning(`FocusHandler.set: could not resolve element "${String(element)}"`);
        return;
      }
      this._stack.push(control);
      const delay = Math.max(0, options?.delay ?? 0);
      if (this._timeoutId !== null) {
        clearTimeout(this._timeoutId);
      }
      this._cancelPendingRender();
      this._timeoutId = setTimeout(() => this._flush(), delay);
    },
    /**
     * Immediate focus, bypasses queue. No-ops if the target is not
     * focusable per `Element.isFocusable()`. On a non-focusable target,
     * `force()` logs a warning and drops the queued stack and pending
     * render delegate before no-opping; if a fallback is wanted, call
     * `set(fallback)` after a defensive `force(primary)`.
     *
     * @param element - A UI5 Element or its ID
     *
     * @example
     * this.focusHandler.force("confirmButton");
     */
    force: function _force(element) {
      if (this._destroyed) return;
      const control = this._resolveElement(element);
      if (!control) {
        logger.warning(`FocusHandler.force: could not resolve element "${String(element)}"`);
        return;
      }
      if (this._timeoutId !== null) {
        clearTimeout(this._timeoutId);
        this._timeoutId = null;
      }
      this._cancelPendingRender();
      this._stack = [];
      if (!control.isFocusable()) {
        logger.warning(`FocusHandler.force: element "${control.getId()}" is not focusable (no DOM ref, blocked, or off-screen)`);
        return;
      }
      this._applyFocus(control);
    },
    /**
     * Blurs the currently focused element if it is contained within this
     * handler's view (`view.getDomRef()?.contains(activeElement)`) AND cancels
     * any pending `set()` flush or render-deferred focus. Focus held outside
     * the view (e.g. the FLP shell bar or a newly navigated target view) is
     * left untouched.
     */
    clear: function _clear() {
      if (this._destroyed) return;
      if (this._timeoutId !== null) {
        clearTimeout(this._timeoutId);
        this._timeoutId = null;
      }
      this._cancelPendingRender();
      this._stack = [];
      const activeElement = document.activeElement;
      const viewDom = this._view.getDomRef?.();
      if (activeElement && viewDom?.contains(activeElement)) {
        activeElement.blur();
      }
    },
    /**
     * Debug: returns array of queued element IDs.
     * If logOnFlush is true, logs the stack on next flush.
     *
     * @param logOnFlush - When true, logs the focus stack on the next flush
     * @returns Array of queued element IDs
     */
    trace: function _trace(logOnFlush = true) {
      this._traceCall = logOnFlush;
      return this._stack.map(el => el.getId());
    },
    _flush: function _flush() {
      if (this._traceCall) {
        const ids = this._stack.map(el => el.getId());
        logger.info(`Focus trace:\n${ids.map(id => `\t${id}`).join("\n")}`);
        this._traceCall = false;
      }
      const element = this._stack[this._stack.length - 1];
      this._stack = [];
      this._timeoutId = null;
      if (element) {
        this._applyFocusDeferred(element);
      }
    },
    /**
     * Apply focus now if the element is focusable, otherwise attach a
     * one-shot `onAfterRendering` delegate and retry on the next render.
     */
    _applyFocusDeferred: function _applyFocusDeferred(element) {
      if (this._destroyed || element.isDestroyed?.()) return;
      if (element.isFocusable()) {
        this._applyFocus(element);
      } else {
        this._attachRenderDelegate(element);
      }
    },
    _applyFocus: function _applyFocus(element) {
      // applyFocusInfo keeps control-specific focus logic (InputBase selects the range).
      // The cast adds InputBase's selection fields, missing from @openui5/types' `{ preventScroll? }`.
      const value = readInputValue(element);
      element.applyFocusInfo({
        selectionStart: 0,
        selectionEnd: value !== undefined ? value.length : 0
      });
    },
    _attachRenderDelegate: function _attachRenderDelegate(element) {
      this._cancelPendingRender();
      const delegate = {
        onAfterRendering: () => {
          this._cancelPendingRender();
          // Re-enter the deferred path: if the element is now focusable
          // we focus; if still not (unlikely, but possible if the render
          // produced a hidden DOM), we re-attach for the next cycle.
          this._applyFocusDeferred(element);
        }
      };
      element.addEventDelegate(delegate);
      this._pendingRenderDelegate = {
        element,
        delegate
      };
    },
    _cancelPendingRender: function _cancelPendingRender() {
      const pending = this._pendingRenderDelegate;
      if (!pending) return;
      // Cleared first so a re-entrant call sees no pending delegate; safe on a destroyed element.
      this._pendingRenderDelegate = null;
      pending.element.removeEventDelegate(pending.delegate);
    },
    _resolveElement: function _resolveElement(element) {
      if (typeof element !== "string") {
        return element;
      }
      const viewControl = this._view.byId(element);
      if (viewControl) {
        return viewControl;
      }

      // Fallback to global lookup (Element.getElementById since 1.119)
      return Element.getElementById(element);
    },
    /**
     * Cancels any pending focus flush and releases internal references.
     */
    destroy: function _destroy() {
      this._destroyed = true;
      if (this._timeoutId !== null) {
        clearTimeout(this._timeoutId);
        this._timeoutId = null;
      }
      this._cancelPendingRender();
      this._stack = [];
      BaseObject.prototype.destroy.call(this);
    }
  });
  return FocusHandler;
});
//# sourceMappingURL=FocusHandler-dbg.js.map
