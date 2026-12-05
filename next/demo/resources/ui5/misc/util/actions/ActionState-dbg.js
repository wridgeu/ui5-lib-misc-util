sap.ui.define(["sap/base/Log", "sap/ui/base/Object", "sap/ui/core/Lib", "sap/ui/model/BindingMode", "sap/ui/model/json/JSONModel"], function (Log, BaseObject, Lib, BindingMode, JSONModel) {
  "use strict";

  const logger = Log.getLogger("ui5.misc.util.actions.ActionState");

  /**
   * Whether an action is available, as one rule decides it.
   *
   * - `"enabled"`: the action can run.
   * - `{ disabled: reason }`: visible but not available right now; `reason` is an i18n key
   *   that says why.
   * - `"hidden"`: the action does not exist in this scenario. Reserve it for state that is
   *   fixed for the session (station, role, profile), so buttons do not move under the
   *   user while they work.
   *
   * @since 0.1.0
   */

  /**
   * A pure function from state to availability. No UI5 access, no side effects.
   *
   * @since 0.1.0
   */

  /**
   * Not available right now, with an i18n reason key.
   *
   * @since 0.1.0
   */
  function disabled(reason) {
    return {
      disabled: reason
    };
  }

  /**
   * Not part of this scenario; for state that is fixed for the session.
   *
   * @since 0.1.0
   */
  function hidden() {
    return "hidden";
  }

  /**
   * Always available. Neutral element for {@link all}.
   *
   * @since 0.1.0
   */
  function enabled() {
    return "enabled";
  }

  /**
   * The text of a rejection: Errors and plain `{ message }` objects (OData V2 errors) alike.
   * `""` when there is none, e.g. `reject()` without a reason.
   */
  function messageOf(error) {
    if (typeof error === "object" && error !== null) return "message" in error && typeof error.message === "string" ? error.message : "";
    return error === undefined || error === null ? "" : String(error);
  }
  function logError(text, error) {
    logger.error(text, error instanceof Error ? error : messageOf(error));
  }

  /** A default text from the library's message bundle, loaded synchronously if preload has not run. */
  function libText(key) {
    return Lib.getResourceBundleFor("ui5.misc.util")?.getText(key) ?? key;
  }
  function errorText(error) {
    return messageOf(error) || libText("ACTIONS_FAILED");
  }
  function rank(availability) {
    if (availability === "enabled") return 0;
    return availability === "hidden" ? 2 : 1;
  }

  /**
   * Combines rules; the most restrictive result wins (`hidden` over `disabled` over
   * `enabled`). Between two `disabled` results the first rule's reason wins, so list the
   * precondition the user has to fix first.
   *
   * @since 0.1.0
   */
  function all(...rules) {
    return state => {
      let result = "enabled";
      for (const rule of rules) {
        const availability = rule(state);
        if (rank(availability) > rank(result)) result = availability;
      }
      return result;
    };
  }

  /**
   * What the view model holds per action id.
   *
   * @since 0.1.0
   */

  /**
   * The `/messageType` values; bind a `MessageStrip`'s `type` to it. `"Information"` while
   * `/message` is empty, because `MessageStrip` does not support `"None"`.
   *
   * @since 0.1.0
   */

  /**
   * What `execute` did: ran the handler (`"executed"`), was blocked by its rule (`"blocked"`),
   * failed (`"failed"`), or was dropped without running or writing `/message` (`"dropped"` —
   * after `destroy()`, by `dropWhileBusy`, or by `clearQueueOnError`).
   *
   * @since 0.1.0
   */

  /**
   * Configuration options for {@link ActionState}.
   *
   * @since 0.1.0
   */
  /**
   * Derives action availability from state and runs every action through `execute`.
   *
   * Controllers update the state (`setState`); nobody writes availability. After every state
   * change all rules are evaluated and the result replaces the data of {@link getModel}, a
   * view model with `/<actionId>/{enabled, visible, reason}` plus `/busy`, `/running`,
   * `/message` and `/messageType`. Bind controls to it OneWay. Button presses, keyboard
   * shortcuts and scanner submits all call `execute(id)`, which queues behind a running
   * action, checks the rule again on the state of that moment, and either runs the handler or
   * writes the reason to `/message`.
   *
   * Controller-scoped: create in `onInit`, `destroy()` in `onExit`.
   *
   * @namespace ui5.misc.util.actions
   * @since 0.1.0
   */
  const ActionState = BaseObject.extend("ui5.misc.util.actions.ActionState", {
    /**
     * Creates a new `ActionState` instance, snapshots `rules`, `handlers`, and
     * `explainWhenDisabled`, initializes the OneWay view model, and runs the initial
     * rule evaluation.
     *
     * @param settings - State, rules, handlers, and optional i18n/queue settings.
     * @throws {Error} When an action id is reserved (`"busy"`, `"running"`, `"message"`,
     *   `"messageType"`), empty, contains `"/"`, or has no own function handler.
     */
    constructor: function _constructor(settings) {
      BaseObject.prototype.constructor.call(this);
      this._model = new JSONModel();
      /** The id whose handler runs, `""` when idle. */
      this._running = "";
      this._message = "";
      this._messageType = "Information";
      /** The message is a disabled reason from `execute`, which goes stale once the state moves. */
      this._messageIsReason = false;
      this._queue = Promise.resolve();
      this._pendingCount = 0;
      this._errorEpoch = 0;
      this._bundle = null;
      this._destroyed = false;
      for (const reserved of ["busy", "running", "message", "messageType"]) {
        if (Object.hasOwn(settings.rules, reserved)) throw new Error(`ActionState: "${reserved}" is reserved, rename the action`);
      }
      // TS checks this; JS apps would otherwise only find out on the first press.
      for (const id of Object.keys(settings.rules)) {
        if (id === "" || id.includes("/")) throw new Error(`ActionState: invalid action id "${id}" (must be non-empty and not contain "/")`);
        if (!Object.hasOwn(settings.handlers, id) || typeof settings.handlers[id] !== "function") throw new Error(`ActionState: no handler for action "${id}"`);
      }
      if (settings.dropWhileBusy && settings.clearQueueOnError) {
        logger.warning("ActionState: clearQueueOnError has no effect when dropWhileBusy is true");
      }
      this._settings = {
        ...settings,
        rules: {
          ...settings.rules
        },
        handlers: {
          ...settings.handlers
        }
      };
      this._explainWhenDisabled = new Set(settings.explainWhenDisabled ?? []);
      this._state = {
        ...settings.state
      };
      this._model.setDefaultBindingMode(BindingMode.OneWay);
      this._initI18n(settings.i18n);
      this._update();
    },
    /** The read-only view model (OneWay by default); set it on the view as the `actions` model. */getModel: function _getModel() {
      return this._model;
    },
    /** Returns the current state snapshot (read-only). */getState: function _getState() {
      return this._state;
    },
    /**
     * Merges a partial state (shallow, like React's `setState`) and always re-evaluates
     * every rule, even when no top-level property changed. When a value actually changes
     * (`Object.is`), clears `/message` if it holds a disabled reason (stale now); a
     * `setMessage()` text or handler error stays until the next action starts. Resending
     * unchanged values (a push, a poll) keeps the reason; mutating a nested object in place
     * keeps the same reference, so a stale disabled reason in `/message` is not cleared —
     * pass a new object reference when nested fields change.
     */
    setState: function _setState(patch) {
      if (this._destroyed) return;
      const changed = Object.keys(patch).some(key => !Object.is(patch[key], this._state[key]));
      this._state = {
        ...this._state,
        ...patch
      };
      if (changed && this._messageIsReason) this._setMessage("", "Information");
      this._update();
    },
    /**
     * Evaluates and returns the current availability of one action.
     *
     * @param id - Action id defined in `rules`.
     * @throws {Error} When `id` is not an own key of `rules`.
     */
    getAvailability: function _getAvailability(id) {
      if (!Object.hasOwn(this._settings.rules, id)) throw new Error(`ActionState: unknown action "${id}"`);
      return this._settings.rules[id](this._state);
    },
    /**
     * The single entry point for every trigger of an action. Serializes: an action pressed
     * while another one runs waits for it and is then decided on the state the first one left.
     * Never rejects: a disabled action, a throwing handler and a programming error (unknown
     * id, throwing rule) all end up in `/message`, and the queue keeps running. Resolves with
     * the result, for callers that act on it.
     */
    execute: function _execute(id, arg) {
      // Not behind the queue: a handler that never settled must not hang calls after destroy.
      if (this._destroyed) return Promise.resolve("dropped");
      if (this._settings.dropWhileBusy && this._pendingCount > 0) {
        return Promise.resolve("dropped");
      }
      this._pendingCount += 1;
      let decremented = false;
      const markDone = () => {
        if (decremented) return;
        decremented = true;
        this._pendingCount -= 1;
      };
      const queuedEpoch = this._errorEpoch;
      const result = this._queue.then(() => this._run(id, arg, queuedEpoch, markDone)).catch(error => {
        markDone();
        this._fail(error);
        return "failed";
      }).finally(markDone);
      this._queue = result;
      return result;
    },
    /**
     * Writes `/message` and `/messageType`, e.g. a confirmation (`"Success"`) or a warning.
     * Passing `""` clears `/message` and forces `/messageType` to `"Information"`
     * (regardless of `type`). The message is cleared automatically when the next queued
     * action starts running its handler. For a failed request, let the handler throw and
     * map the text with `getErrorText` instead: a handler that catches and calls
     * `setMessage` resolves, so `execute` reports `"executed"`.
     */
    setMessage: function _setMessage(text, type) {
      if (this._destroyed) return;
      this._setMessage(text, type);
      this._update();
    },
    /**
     * Re-evaluates without a state change, e.g. once the i18n bundle behind `getText` has
     * loaded. A `/message` already shown keeps its text.
     */
    refresh: function _refresh() {
      if (this._destroyed) return;
      this._update();
    },
    /**
     * Returns `true` after {@link destroy} has been called.
     *
     * @since 0.1.0
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
    /**
     * Destroys the internal view model and marks this instance destroyed. Subsequent
     * `setState`, `setMessage`, and `refresh` calls become no-ops, and `execute` resolves
     * `"dropped"` immediately.
     */
    destroy: function _destroy() {
      this._destroyed = true;
      this._bundle = null;
      this._model.destroy();
      BaseObject.prototype.destroy.call(this);
    },
    _run: async function _run(id, arg, queuedEpoch, markDone) {
      if (this._destroyed) {
        markDone();
        return "dropped";
      }
      if (this._settings.clearQueueOnError && queuedEpoch !== this._errorEpoch) {
        markDone();
        return "dropped";
      }
      const availability = this.getAvailability(id);
      if (availability !== "enabled") {
        markDone();
        this._setMessage(this._blockedText(availability), "Warning", true);
        this._update();
        return "blocked";
      }
      this._running = id;
      this._setMessage("", "Information");
      this._update();
      try {
        await this._settings.handlers[id](arg);
        return "executed";
      } catch (error) {
        if (this._settings.clearQueueOnError) {
          this._errorEpoch += 1;
        }
        logger.warning(`Action "${id}" failed`, error instanceof Error ? error : messageOf(error));
        if (!this._destroyed) {
          this._setMessage(this._mappedErrorText(error, id) ?? errorText(error), "Error");
        }
        return "failed";
      } finally {
        this._running = "";
        markDone();
        this._update();
      }
    },
    /** Last line of defense for errors outside the handler, so one bad call cannot stop the queue. */_fail: function _fail(error) {
      if (this._settings.clearQueueOnError) {
        this._errorEpoch += 1;
      }
      logError("Action failed outside its handler", error);
      if (this._destroyed) return;
      this._setMessage(libText("ACTIONS_FAILED"), "Error");
      this._update();
    },
    _blockedText: function _blockedText(availability) {
      if (availability !== "hidden") return this._text(availability.disabled);
      const {
        hiddenReason
      } = this._settings;
      return hiddenReason ? this._text(hiddenReason) : libText("ACTIONS_NOT_AVAILABLE");
    },
    /** `getErrorText`'s answer; a throwing mapper is logged and must not hide the handler's error. */_mappedErrorText: function _mappedErrorText(error, id) {
      try {
        return this._settings.getErrorText?.(error, id);
      } catch (mapperError) {
        logError(`getErrorText failed for action "${id}"`, mapperError);
        return undefined;
      }
    },
    _setMessage: function _setMessage2(text, type, isReason = false) {
      this._message = text;
      this._messageType = text ? type : "Information";
      this._messageIsReason = isReason;
    },
    _initI18n: function _initI18n(source) {
      if (!source || this._settings.getText) return;
      const candidate = typeof source.getResourceBundle === "function" ? source.getResourceBundle() : source;
      if (typeof candidate?.then === "function") {
        void candidate.then(bundle => {
          if (this._destroyed) return;
          this._bundle = bundle;
          this._update();
        }, error => {
          logError("Loading i18n resource bundle failed", error);
        });
        return;
      }
      this._bundle = candidate;
    },
    /** Falls back to the key when the lookup throws, so i18n cannot change what `execute` reports. */_text: function _text(key) {
      if (this._settings.getText) {
        try {
          return this._settings.getText(key);
        } catch (error) {
          logError(`getText("${key}") failed`, error);
          return key;
        }
      }
      if (this._bundle) {
        try {
          return this._bundle.getText(key) ?? key;
        } catch (error) {
          logError(`i18n.getText("${key}") failed`, error);
          return key;
        }
      }
      return key;
    },
    _update: function _update() {
      if (this._destroyed) return;
      const data = {
        busy: this._running !== "",
        running: this._running,
        message: this._message,
        messageType: this._messageType
      };
      for (const id of Object.keys(this._settings.rules)) {
        data[id] = this._status(id);
      }
      // One setData per change: JSONModel compares each bound value (deepEqual), so only
      // bindings whose value actually changed update their control. A throwing bound
      // formatter must not change what execute reports or stop the queue.
      try {
        this._model.setData(data);
      } catch (error) {
        logError("Updating the actions model failed", error);
      }
    },
    _status: function _status(id) {
      let availability;
      try {
        availability = this.getAvailability(id);
      } catch (error) {
        // One broken rule must not freeze the other actions, /busy or /message.
        logError(`Rule for action "${id}" failed`, error);
        return {
          enabled: false,
          visible: true,
          reason: ""
        };
      }
      const explain = this._explainWhenDisabled.has(id);
      return {
        enabled: availability === "enabled" || explain && availability !== "hidden",
        visible: availability !== "hidden",
        reason: typeof availability === "object" ? this._text(availability.disabled) : ""
      };
    }
  });
  ActionState.disabled = disabled;
  ActionState.hidden = hidden;
  ActionState.enabled = enabled;
  ActionState.all = all;
  return ActionState;
});
//# sourceMappingURL=ActionState-dbg.js.map
