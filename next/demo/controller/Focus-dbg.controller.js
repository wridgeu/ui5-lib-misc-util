sap.ui.define(["sap/m/Button", "sap/ui/core/Element", "sap/m/MessageToast", "ui5/misc/util/focus/FocusHandler", "sap/ui/model/json/JSONModel", "./BaseController"], function (Button, Element, MessageToast, __FocusHandler, JSONModel, __BaseController) {
  "use strict";

  function _interopRequireDefault(obj) {
    return obj && obj.__esModule && typeof obj.default !== "undefined" ? obj.default : obj;
  }
  const FocusHandler = _interopRequireDefault(__FocusHandler);
  const BaseController = _interopRequireDefault(__BaseController);
  /**
   * @namespace demo.util.app.controller
   */
  const Focus = BaseController.extend("demo.util.app.controller.Focus", {
    constructor: function constructor() {
      BaseController.prototype.constructor.apply(this, arguments);
      this.timers = [];
    },
    onInit: function _onInit() {
      this.focusHandler = new FocusHandler(this.getView());
      void this.getResourceBundle().then(bundle => {
        this.bundle = bundle;
      });
      const model = new JSONModel({
        targetInput: "input1",
        delayMs: 0,
        currentlyFocused: "(none)",
        pendingText: "",
        hideButtonFocus: true,
        input4Visible: false,
        busy: false,
        eventLog: ""
      });
      this.getView().setModel(model, "playground");

      // #region doc:focus-observe-delegate
      this.getView().addEventDelegate({
        onfocusin: () => {
          this.onFocusChange();
        }
      });
      // #endregion doc:focus-observe-delegate
    },
    text: function _text(key, ...args) {
      return this.bundle?.getText(key, args.length ? args : undefined) ?? key;
    },
    playground: function _playground() {
      return this.getView().getModel("playground");
    },
    /** Runs `fn` after `ms`; pending runs are dropped in `onExit`. */later: function _later(fn, ms) {
      this.timers.push(window.setTimeout(fn, ms));
    },
    /** Shows the user which delayed focus is on its way; FocusHandler has no pending state by design. */showPending: function _showPending(target, delayMs) {
      const label = Focus.describeFocus(target, undefined, target);
      this.playground().setProperty("/pendingText", delayMs > 0 ? this.text("focus.pending", label, (delayMs / 1000).toFixed(1)) : "");
    },
    /**
     * Reports the currently focused control using {@link Element.getActiveElement}
     * (available since UI5 1.119). At the moment the `onfocusin` delegate fires,
     * focus has already moved to the new element, so the active element is the
     * one we want to report. This avoids touching the delegate event object at
     * all, since UI5 1.120 delivers DOM pseudo-events as `jQuery.Event` whose
     * `srcControl` augmentation is runtime-only and not modeled in the types.
     */
    // #region doc:focus-observe-handler
    onFocusChange: function _onFocusChange() {
      const model = this.playground();
      const active = Element.getActiveElement();
      if (active) {
        const label = Focus.describeFocus(active.getId(), active instanceof Button ? active.getText() : undefined, this.text("focus.otherControl"));
        const isInput = active.isA(["sap.m.InputBase", "sap.ui.core.webc.WebComponent"]);
        model.setProperty("/currentlyFocused", label);
        if (isInput) model.setProperty("/pendingText", "");
        if (Focus.shouldLogFocus(isInput, model.getProperty("/hideButtonFocus"))) {
          this.logEvent(`Focus changed to: ${label}`);
        }
      }
    },
    // #endregion doc:focus-observe-handler
    // #region doc:focus-set
    onSetFocus: function _onSetFocus() {
      const model = this.playground();
      const target = model.getProperty("/targetInput");
      const delayMs = Number(model.getProperty("/delayMs") ?? 0);
      // `delay: 0` equals `set(target)`: both flush at the end of the current tick.
      this.focusHandler.set(target, {
        delay: delayMs
      });
      this.showPending(target, delayMs);
      this.logEvent(this.text(delayMs > 0 ? "focus.logSetDelay" : "focus.logSet", target, delayMs));
    },
    // #endregion doc:focus-set
    onForceToTarget: function _onForceToTarget() {
      const target = this.playground().getProperty("/targetInput");
      this.focusHandler.force(target);
      this.playground().setProperty("/pendingText", "");
      this.logEvent(this.text("focus.logForce", target));
    },
    onQueueFocus: function _onQueueFocus() {
      this.focusHandler.set("input1");
      this.focusHandler.set("input3");
      MessageToast.show(this.text("focus.toastQueue"));
      this.logEvent(this.text("focus.logQueue"));
    },
    // #region doc:focus-force
    onForceFocus: function _onForceFocus() {
      this.focusHandler.set("input1", {
        delay: 1000
      });
      this.focusHandler.force("input2");
      this.playground().setProperty("/pendingText", "");
      MessageToast.show(this.text("focus.toastForce"));
      this.logEvent(this.text("focus.logForcePreempt"));
    },
    // #endregion doc:focus-force
    onQueueThenClear: function _onQueueThenClear() {
      this.focusHandler.set("input1", {
        delay: 2000
      });
      this.focusHandler.clear();
      this.playground().setProperty("/pendingText", "");
      this.playground().setProperty("/currentlyFocused", "(none)");
      this.logEvent(this.text("focus.logQueueClear"));
    },
    onClearLog: function _onClearLog() {
      this.playground().setProperty("/eventLog", "");
    },
    /** Input 4 is not rendered when `set()` runs; the render delegate focuses it once the binding flips. */onCreateInput4: function _onCreateInput(event) {
      const withDelay = String(event.getSource().data("withDelay")) === "true";
      this.playground().setProperty("/input4Visible", false);
      this.focusHandler.set("input4", withDelay ? {
        delay: 1500
      } : undefined);
      this.later(() => {
        this.playground().setProperty("/input4Visible", true);
      }, 1000);
      this.logEvent(this.text(withDelay ? "focus.logCreateInput4Delay" : "focus.logCreateInput4"));
    },
    /** Unbusy does not re-render, so `set()` must be called after the busy flag flips. */onBusyThenSet: function _onBusyThenSet() {
      this.playground().setProperty("/busy", true);
      this.later(() => {
        this.playground().setProperty("/busy", false);
        this.focusHandler.set("busyInput");
        this.logEvent(this.text("focus.logBusy"));
      }, 1000);
    },
    onOpenDialog: function _onOpenDialog() {
      this.byId("focusDialog").open();
    },
    onDialogAfterOpen: function _onDialogAfterOpen() {
      this.focusHandler.set("dialogInput");
      this.logEvent(this.text("focus.logDialog"));
    },
    onDialogClosePress: function _onDialogClosePress() {
      this.byId("focusDialog").close();
    },
    onFocusButton: function _onFocusButton() {
      this.focusHandler.set(this.byId("clearLogBtn"));
      this.logEvent(this.text("focus.logFocusButton"));
    },
    onSetWcFocus: function _onSetWcFocus() {
      this.focusHandler.set("wcInput");
      this.playground().setProperty("/pendingText", "");
      this.logEvent(this.text("focus.logSet", "wcInput"));
    },
    onForceWcFocus: function _onForceWcFocus() {
      this.focusHandler.force("wcInput");
      this.playground().setProperty("/pendingText", "");
      this.logEvent(this.text("focus.logForce", "wcInput"));
    },
    onQueueFocusInfoPress: function _onQueueFocusInfoPress() {
      const popover = this.byId("queueFocusInfoPopover");
      const button = this.byId("queueFocusInfoBtn");
      popover.openBy(button);
    },
    onForceInfoPress: function _onForceInfoPress() {
      const popover = this.byId("forceInfoPopover");
      const button = this.byId("forceInfoBtn");
      popover.openBy(button);
    },
    onClearFocus: function _onClearFocus() {
      this.focusHandler.clear();
      this.playground().setProperty("/currentlyFocused", "(none)");
      this.playground().setProperty("/pendingText", "");
      MessageToast.show(this.text("focus.toastCleared"));
      this.logEvent(this.text("focus.toastCleared"));
    },
    // #region doc:focus-exit
    onExit: function _onExit() {
      this.timers.forEach(id => window.clearTimeout(id));
      this.focusHandler.destroy();
    }
  });
  /** Maps a focused control to a readable name: `input1`-`input4` become "Input N", buttons use their text. */
  Focus.describeFocus = function describeFocus(id, text, fallback) {
    const shortId = id.split("--").pop() ?? id;
    const input = /^input([1-4])$/.exec(shortId);
    if (input) return `Input ${input[1]}`;
    if (shortId === "busyInput") return "Busy input";
    if (shortId === "dialogInput") return "Dialog input";
    if (shortId === "wcInput") return "Web Component input";
    return text || fallback;
  };
  /** Button focus lines are noise next to FocusHandler results when "Hide button focus" is on. */
  Focus.shouldLogFocus = function shouldLogFocus(isInput, hideButtonFocus) {
    return isInput || !hideButtonFocus;
  };
  return Focus;
});
//# sourceMappingURL=Focus-dbg.controller.js.map
