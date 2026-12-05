sap.ui.define(["sap/base/Log", "sap/base/util/uid", "sap/m/Button", "sap/m/Dialog", "sap/m/MessageBox", "sap/m/MessageItem", "sap/m/MessageToast", "sap/m/MessageView", "sap/ui/Device", "sap/ui/base/ManagedObject", "sap/ui/core/Element", "sap/ui/core/Lib", "sap/ui/core/library", "sap/ui/core/Messaging", "sap/ui/core/message/Message", "sap/ui/core/message/MessageProcessor", "sap/ui/core/message/MessageType"], function (Log, uid, Button, Dialog, MessageBox, MessageItem, MessageToast, MessageView, Device, ManagedObject, Element, Lib, sap_ui_core_library, Messaging, Message, MessageProcessor, MessageType) {
  "use strict";

  const ValueState = sap_ui_core_library["ValueState"];
  const LOG_COMPONENT = "ui5.misc.util.messaging.MessageHandler";

  /**
   * HTTP error categories derived from status codes.
   *
   * @since 0.1.0
   */
  const ErrorCategory = {
    /** Network-level failure (status 0 or undefined) */
    Network: "Network",
    /** Validation error (HTTP 422) */
    Validation: "Validation",
    /** Authentication required (HTTP 401) */
    Authentication: "Authentication",
    /** Insufficient permissions (HTTP 403) */
    Authorization: "Authorization",
    /** Resource not found (HTTP 404) */
    NotFound: "NotFound",
    /** Client error in the 4xx range (excluding specific codes above) */
    BusinessLogic: "BusinessLogic",
    /** Server error in the 5xx range */
    Technical: "Technical",
    /** Unrecognized status code */
    Unknown: "Unknown"
  };
  /**
   * Controls how a message is displayed to the user.
   *
   * @since 0.1.0
   */
  const MessageDisplayMode = {
    /** Display in a MessagePopover (adds to MessageModel) */
    Popover: "Popover",
    /** Display as a MessageBox dialog */
    Box: "Box",
    /** Display as a transient MessageToast */
    Toast: "Toast"
  };

  /**
   * Close callback for {@link ShowOptions.onClose}.
   *
   * @since 0.1.0
   */

  /** Options for the unified MessageHandler.show() method. */

  /** Options for the convenience show* methods (showError, showWarning, etc.). */

  /** Options for `showError`, adding an optional error object for logging. */

  /** Options for adding a message to the MessageModel without displaying it. */

  /** Error object with HTTP status information. */

  /** Options for handleHttpError, extending show method options with logging control. */

  /**
   * Result of categorizing an HTTP error. Drives both the log category and
   * the display routing for `MessageHandler.handleHttpError`.
   */

  /**
   * Function signature for customizing how HTTP errors are categorized and
   * displayed. Receives the error and the HTTP status (already extracted from
   * `status` or `statusCode` and normalized to a number; `NaN` if the source
   * was a non-numeric string), returns the routing decision.
   */

  /**
   * Options for `MessageHandler.attachToModel()` subscriptions.
   *
   * `filter` and `transform` let a consumer shape the message stream without
   * subclassing the low-level `ODataMessageParser`. `dedupe` and
   * `normalizePunctuation` guard against repeat notifications from chatty
   * backends.
   */

  /** A `showMessageView` close callback; see {@link MessageViewOptions.onClose}. */

  /** Options for `MessageHandler.showMessageView()`. */

  /** Options for the confirmation dialog. */

  function defaultCategorize(_error, status) {
    let category;
    if (status === undefined || status === 0) category = ErrorCategory.Network;else if (status === 401) category = ErrorCategory.Authentication;else if (status === 403) category = ErrorCategory.Authorization;else if (status === 404) category = ErrorCategory.NotFound;else if (status === 422) category = ErrorCategory.Validation;else if (status >= 400 && status < 500) category = ErrorCategory.BusinessLogic;else if (status >= 500 && status < 600) category = ErrorCategory.Technical;else category = ErrorCategory.Unknown;
    return {
      category,
      type: MessageType.Error,
      displayMode: MessageDisplayMode.Box
    };
  }

  /**
   * One open confirm box; a fresh object per call so a shared onClose is still told apart.
   * `pressed` is the action a user clicked while the box is still closing, for destroy() to report.
   */

  /**
   * Severity order for the hardest-severity helper used by `showMessageView`.
   * Higher index = stronger signal. `None` sits at the bottom so an empty
   * batch resolves to it.
   */
  const SEVERITY_ORDER = [MessageType.None, MessageType.Success, MessageType.Information, MessageType.Warning, MessageType.Error];

  /**
   * Constructor options for `MessageHandler`.
   */
  /**
   * Component-scoped centralized message handling utility.
   *
   * Each component should create its own `MessageHandler` instance. The
   * handler is itself a `sap.ui.core.message.MessageProcessor`: it registers
   * with `sap/ui/core/Messaging` on construction and tags every message it
   * produces with `processor: this`, so its messages live under their own
   * scope in UI5's per-processor message store. UI5's processor-destroy hook
   * automatically removes that scope when the handler is destroyed; no
   * manual bookkeeping. This is the same pattern UI5's own producers
   * (`ControlMessageProcessor`, V2 / V4 `ODataModel`) follow.
   *
   * Aside from registering itself, the handler provides convenience methods
   * for showing toasts, message boxes, and confirmation dialogs, plus an
   * `attachToModel` pipeline for routing messages produced by external
   * `MessageProcessor`s (typically OData models) through a custom dispatcher.
   *
   * API contract: every `text` / `title` / `description` / `closeLabel` /
   * `actions` entry is a plain string. The handler never resolves i18n keys
   * on behalf of the caller. When translation is needed, consumers resolve
   * it themselves against their own `ResourceBundle`
   * (`getOwnerComponent().getModel("i18n").getResourceBundle().getText(...)`)
   * and pass the resulting string in. This matches UI5's own surfaces
   * (`MessageToast.show`, `MessageBox.*`, `new Message({ message })`), all
   * of which take plain strings.
   *
   * @namespace ui5.misc.util.messaging
   * @since 0.1.0
   */
  const MessageHandler = MessageProcessor.extend("ui5.misc.util.messaging.MessageHandler", {
    /**
     * Creates a new MessageHandler with an optional HTTP-error categorizer.
     *
     * The handler registers itself as a `MessageProcessor` so messages it
     * produces are scoped to this instance in UI5's per-processor message
     * store. UI5's destroy hook then auto-removes them when the handler is
     * destroyed (no manual bookkeeping required).
     *
     * @param options - Optional overrides for the message pipeline.
     */
    constructor: function _constructor(options) {
      MessageProcessor.prototype.constructor.call(this);
      this._destroyed = false;
      this._modelSubscriptions = new Map();
      /** Change binding on the global MessageModel, shared by every dedupe subscription. */
      this._liveBinding = null;
      /**
       * Every message seen in the MessageModel since it last settled (one
       * microtask after a change), so it still contains messages the current
       * synchronous update removed.
       */
      this._recentlyLive = new Set();
      this._settlePending = false;
      this._activeMessageViewDialog = null;
      this._activeMessageViewOnClose = null;
      // showMessageView dialogs the user is closing: off the slot, but each onClose is owed until afterClose.
      this._closingMessageViews = new Set();
      // MessageBox stacks boxes and returns no handle; destroy() settles every still-open entry with `-1`.
      this._openConfirms = new Set();
      // Ids of the MessageBoxes on screen, so destroy() can close them (MessageBox accepts a caller-chosen id).
      this._openBoxIds = new Set();
      // Optional onClose callbacks for open `Box`-mode show() dialogs, settled with `null` on destroy().
      this._openBoxOnClose = new Map();
      Messaging.registerMessageProcessor(this);
      this._categorize = options?.categorize ?? defaultCategorize;
    },
    /**
     * `MessageProcessor` contract: `Messaging._pushMessages` calls this
     * whenever it pushes the per-processor message map back to the
     * processor (currently on add/remove/update flows that touch this
     * scope, and on register if pre-existing messages are pending).
     *
     * The handler does not render messages on itself; consumers bind the
     * global `MessageModel` (returned by {@link getMessageModel}) into
     * their own surfaces, so the pushed map needs no handling here.
     */
    setMessages: function _setMessages(_messages) {},
    /**
     * Detaches every model subscription, settles any still-on-screen
     * showMessageView / confirm / `Box` `onClose` callbacks so awaited Promises
     * resolve instead of hanging (`replaced=true` for showMessageView, unless
     * the user already pressed Close (`closedByUser === true`) before
     * `destroy()` lands during the close animation, in which case `destroy()`
     * invokes `onClose(true)`; for confirm, the already-pressed button index
     * if the user clicked while closing, otherwise `-1`; `null` for `Box`
     * `ShowOptions.onClose`), destroys the backing dialogs, and tears down the
     * MessageProcessor base. UI5's `MessageProcessor` destroy hook calls
     * `Messaging.unregisterMessageProcessor(this)`, which auto-removes every
     * message scoped to this processor from the global `MessageModel`. No
     * explicit `clearMessages()` call needed.
     *
     * The settling is needed because UI5 `Dialog.destroy()` does not fire
     * `afterClose`.
     *
     * Message boxes (`confirm` and the `Box` display mode) are opened with an id
     * this handler chose, because `MessageBox` returns no handle. destroy()
     * closes the ones still on screen by that id, so none stays visible over
     * whatever renders next in a launchpad. `close()` rather than `destroy()`
     * lets MessageBox run its own close handling; the consumer callback is
     * suppressed, having already been settled (with the pressed index if
     * closing, else `-1` for `confirm`, or `null` for `show`).
     */
    destroy: function _destroy() {
      this._destroyed = true;
      for (const [model, subscription] of this._modelSubscriptions) {
        model.detachMessageChange(subscription.handler);
      }
      this._modelSubscriptions.clear();
      this._releaseMessageModelObserver();

      // Settle pending consumer callbacks before destroying the backing
      // dialogs; `_destroyed` is already set, so their afterClose / onClose
      // closures short-circuit instead of firing a second time.
      if (this._activeMessageViewOnClose) {
        const onClose = this._activeMessageViewOnClose;
        this._activeMessageViewOnClose = null;
        this._settle("ShowMessageView onClose", () => onClose(false, true));
      }
      for (const {
        onClose,
        closedByUser
      } of this._closingMessageViews) {
        if (onClose) {
          this._settle("ShowMessageView onClose", () => closedByUser ? onClose(true) : onClose(false, true));
        }
      }
      this._closingMessageViews.clear();
      for (const {
        onClose,
        resolve,
        pressed
      } of this._openConfirms) {
        const index = pressed ?? -1;
        if (onClose) this._settle("Confirm onClose", () => onClose(index));
        resolve(index);
      }
      this._openConfirms.clear();
      const openBoxOnClose = [...this._openBoxOnClose.values()];
      this._openBoxOnClose.clear();
      for (const onClose of openBoxOnClose) {
        this._settle("Show onClose", () => onClose(null));
      }
      for (const id of this._openBoxIds) {
        Element.getElementById(id)?.close();
      }
      this._openBoxIds.clear();
      if (this._activeMessageViewDialog) {
        this._activeMessageViewDialog.destroy();
        this._activeMessageViewDialog = null;
      }
      MessageProcessor.prototype.destroy.call(this);
    },
    /**
     * Returns whether {@link destroy} has been called on this handler.
     *
     * @returns `true` once `destroy()` was called
     * @since 0.1.0
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
    /**
     * Routes a fire-and-forget consumer callback rejection (`dispatcher`,
     * `ShowOptions.onClose`, `showMessageView`'s `onClose`, `confirm`'s
     * `onClose`) to the UI5 logger
     * so it does not escape as `unhandledrejection`. Short-circuits when the
     * handler is destroyed, mirroring the `oDialog.isDestroyed()` guard
     * pattern used by `sap.m.MessageBox`'s async `details` loader. That covers
     * both a callback whose Promise rejects after destroy and one `destroy()`
     * itself invoked to settle a pending consumer Promise; in neither case can
     * the consumer still react. Prefers `error.stack` for richer debugging
     * context, falling back to `error.message` for non-`Error` rejections.
     */
    _onCallbackRejection: function _onCallbackRejection(callbackName, error) {
      if (this._destroyed) return;
      const detail = error instanceof Error ? error.stack ?? error.message : String(error);
      Log.error(`${callbackName} callback rejected`, detail, LOG_COMPONENT);
    },
    /**
     * Invokes a consumer callback, logging any synchronous throw or returned
     * Promise rejection instead of letting it propagate.
     */
    _settle: function _settle(callbackName, call) {
      try {
        this._guard(callbackName, call());
      } catch (error) {
        const detail = error instanceof Error ? error.stack ?? error.message : String(error);
        Log.error(`${callbackName} callback threw`, detail, LOG_COMPONENT);
      }
    },
    /** Attaches {@link _onCallbackRejection} to a consumer callback's result when it is a Promise. */_guard: function _guard(callbackName, result) {
      if (result instanceof Promise) {
        result.catch(error => this._onCallbackRejection(callbackName, error));
      }
    },
    // ---------------------------------------------------------------------------
    // Public API
    // ---------------------------------------------------------------------------
    /**
     * Unified message display. Routes to Toast, MessageBox, or MessageModel based on
     * the displayMode option. Persists to the MessageModel when persist=true.
     * In `Box` mode, `MessageType.None` renders with the info icon
     * (`MessageBox.information`). No-op after {@link destroy}.
     *
     * @param options - Display options including type, message text, and display mode
     */
    show: function _show(options) {
      if (this._destroyed) return;
      const displayMode = options.displayMode ?? MessageDisplayMode.Box;
      if (options.persist) {
        this.addMessage({
          type: options.type,
          text: options.text,
          description: options.description,
          persistent: true
        });
      }
      switch (displayMode) {
        case MessageDisplayMode.Toast:
          MessageToast.show(options.text);
          if (options.onClose) {
            this._settle("Show onClose", () => options.onClose?.(null));
          }
          break;
        case MessageDisplayMode.Popover:
          if (!options.persist) {
            this.addMessage({
              type: options.type,
              text: options.text,
              description: options.description
            });
          }
          if (options.onClose) {
            this._settle("Show onClose", () => options.onClose?.(null));
          }
          break;
        case MessageDisplayMode.Box:
        default:
          this._showMessageBox(options.type, options.text, options.title, options.onClose);
          break;
      }
    },
    _showMessageBox: function _showMessageBox(type, message, title, onClose) {
      const id = this._trackBox();
      if (onClose) {
        this._openBoxOnClose.set(id, onClose);
      }
      const escapedTitle = title !== undefined ? ManagedObject.escapeSettingsValue(title) : undefined;
      const options = {
        id,
        title: escapedTitle,
        onClose: action => {
          this._openBoxIds.delete(id);
          const pendingOnClose = this._openBoxOnClose.get(id);
          this._openBoxOnClose.delete(id);
          if (!this._destroyed && pendingOnClose) {
            this._settle("Show onClose", () => pendingOnClose(action));
          }
        }
      };
      try {
        switch (type) {
          case MessageType.Error:
            MessageBox.error(message, options);
            break;
          case MessageType.Warning:
            MessageBox.warning(message, options);
            break;
          case MessageType.Success:
            MessageBox.success(message, options);
            break;
          case MessageType.Information:
          default:
            MessageBox.information(message, options);
            break;
        }
      } catch (error) {
        this._openBoxIds.delete(id);
        this._openBoxOnClose.delete(id);
        throw error;
      }
    },
    /** Reserves the id a MessageBox is opened with and remembers it until the box closes. */_trackBox: function _trackBox() {
      const id = `__MessageHandler-${uid()}`;
      this._openBoxIds.add(id);
      return id;
    },
    _formatErrorDetails: function _formatErrorDetails(error) {
      if (error instanceof Error || typeof error === "string") {
        return error;
      }
      try {
        return JSON.stringify(error);
      } catch {
        return String(error);
      }
    },
    /**
     * Shows an error message. Defaults to Box display mode.
     * When `options.error` is provided, logs it via `Log.error` before
     * displaying. `Error` instances are forwarded to `Log.error` directly so
     * the browser console renders the stack trace; strings pass through as-is;
     * any other payload is JSON-serialized (with a `String(err)` fallback if
     * serialization throws, e.g. on circular references). No-op after
     * {@link destroy}.
     *
     * @param text - The plain message text (already translated if needed)
     * @param options - Optional display mode, title, persistence, and error object
     *
     * @example
     * this.messageHandler.showError("Save failed", {
     *   title: "Error",
     *   error: caughtError,
     * });
     *
     * @example
     * this.messageHandler.showError("Validation failed", {
     *   displayMode: MessageDisplayMode.Popover,
     *   persist: true,
     * });
     */
    showError: function _showError(text, options) {
      if (this._destroyed) return;
      if (options?.error !== undefined) {
        Log.error(`MessageHandler.showError: ${text}`, this._formatErrorDetails(options.error), LOG_COMPONENT);
      }
      this.show({
        ...options,
        type: MessageType.Error,
        text,
        displayMode: options?.displayMode ?? MessageDisplayMode.Box
      });
    },
    /**
     * Shows a warning message. Defaults to Box display mode. No-op after
     * {@link destroy}.
     *
     * @param text - The plain message text (already translated if needed)
     * @param options - Optional display mode, title, and persistence
     *
     * @example
     * this.messageHandler.showWarning("Unsaved changes detected");
     */
    showWarning: function _showWarning(text, options) {
      this.show({
        ...options,
        type: MessageType.Warning,
        text,
        displayMode: options?.displayMode ?? MessageDisplayMode.Box
      });
    },
    /**
     * Shows a success message. Defaults to Toast display mode. No-op after
     * {@link destroy}.
     *
     * @param text - The plain message text (already translated if needed)
     * @param options - Optional display mode, title, and persistence
     *
     * @example
     * this.messageHandler.showSuccess("Saved successfully");
     */
    showSuccess: function _showSuccess(text, options) {
      this.show({
        ...options,
        type: MessageType.Success,
        text,
        displayMode: options?.displayMode ?? MessageDisplayMode.Toast
      });
    },
    /**
     * Shows an informational message. Defaults to Toast display mode. No-op
     * after {@link destroy}.
     *
     * @param text - The plain message text (already translated if needed)
     * @param options - Optional display mode, title, and persistence
     *
     * @example
     * this.messageHandler.showInfo("Hint text", {
     *   displayMode: MessageDisplayMode.Box,
     * });
     */
    showInfo: function _showInfo(text, options) {
      this.show({
        ...options,
        type: MessageType.Information,
        text,
        displayMode: options?.displayMode ?? MessageDisplayMode.Toast
      });
    },
    /**
     * Adds a message to the global UI5 `MessageModel` and tags it with this
     * handler as its `MessageProcessor`. The resulting `Message` is scoped
     * to this handler in `Messaging`'s per-processor store and is removed
     * by {@link clearMessages} or automatically when the handler is
     * destroyed. For surgical removal of a specific `Message` instance,
     * call `Messaging.removeMessages(...)` directly.
     *
     * After {@link destroy}, still constructs and returns the `Message`
     * instance without adding it to `Messaging`.
     *
     * @param options - Message type, text, optional description, target, and
     *                  `persistent` flag. The flag is forwarded onto the
     *                  `Message` for downstream consumers that filter on it;
     *                  the handler itself does not run model requests, so the
     *                  OData state-message auto-clear path does not apply.
     * @returns The created Message instance
     */
    addMessage: function _addMessage(options) {
      const message = new Message({
        message: options.text,
        description: options.description,
        type: options.type,
        target: options.target,
        persistent: options.persistent ?? false,
        processor: this
      });
      if (!this._destroyed) {
        Messaging.addMessages(message);
      }
      return message;
    },
    /**
     * Removes only messages this `MessageHandler` instance produced from the
     * global UI5 `MessageModel`. Filtering is done via the standard UI5
     * mechanism: every message the handler creates carries `processor: this`,
     * so the model is queried for entries whose `getMessageProcessor()`
     * matches this instance.
     *
     * In UI5 lifecycle terms these are app-controlled transition messages:
     * they are not bound to an entity reload, so the state-message
     * auto-clear path that the OData V2/V4 parsers apply does not run on
     * them. `clearMessages()` is the explicit reset point, analogous to
     * the busy-session boundaries Fiori Elements uses to drop transition
     * messages it produced.
     *
     * Messages produced by other processors are left in place:
     *
     * - direct `Messaging.addMessages(...)` calls without a processor
     * - other `MessageHandler` instances on different components
     * - the OData V2/V4 message parsers (Layer A) that push backend
     *   messages with the model as their processor
     * - any UI5-internal `MessageProcessor` (e.g. `ControlMessageProcessor`
     *   for validation messages, a model-level processor on a `Binding`)
     *
     * For surgical removal use `Messaging.removeMessages(specific)`, or
     * `Messaging.removeAllMessages()` for the blunt "clear everything"
     * path. Destroying the handler also drops every message scoped to it
     * via UI5's processor-destroy hook.
     */
    clearMessages: function _clearMessages() {
      const all = Messaging.getMessageModel().getProperty("/");
      if (!all || all.length === 0) return;
      const own = all.filter(m => m.getMessageProcessor() === this);
      if (own.length > 0) {
        Messaging.removeMessages(own);
      }
    },
    /**
     * Removes messages owned by the given `MessageProcessor` (typically an OData
     * V2/V4 model) from the global UI5 `MessageModel` and resets dedupe tracking
     * for that processor so an identical follow-up message displays again
     * immediately (e.g. rescanning the same blocked HU in an EWM scan loop).
     *
     * When `model` is omitted, clears messages and dedupe state for every
     * processor currently attached via {@link attachToModel}.
     *
     * Messages owned by this `MessageHandler` itself or by other processors are
     * left untouched.
     *
     * @param model - Optional specific `MessageProcessor` to clear; defaults to all attached models
     */
    clearModelMessages: function _clearModelMessages(model) {
      const targets = model ? [model] : [...this._modelSubscriptions.keys()];
      if (targets.length === 0) return;
      const targetSet = new Set(targets);
      const toRemove = this._liveMessages().filter(m => targetSet.has(m.getMessageProcessor()));
      for (const target of targets) {
        this._modelSubscriptions.get(target)?.keyByOriginal.clear();
      }
      for (const msg of toRemove) {
        this._recentlyLive.delete(msg);
      }
      if (toRemove.length > 0) {
        Messaging.removeMessages(toRemove);
      }
    },
    /**
     * Returns the global MessageModel from the Messaging service.
     *
     * @returns The global message model
     */
    getMessageModel: function _getMessageModel() {
      return Messaging.getMessageModel();
    },
    /**
     * Handles HTTP errors by categorizing by status code, logging, and
     * displaying the result through the unified `show` pipeline.
     *
     * The default status-to-category mapping is:
     *
     * | Status         | Category         |
     * | -------------- | ---------------- |
     * | 0 / undefined  | `Network`        |
     * | 401            | `Authentication` |
     * | 403            | `Authorization`  |
     * | 404            | `NotFound`       |
     * | 422            | `Validation`     |
     * | other 4xx      | `BusinessLogic`  |
     * | 5xx            | `Technical`      |
     * | anything else  | `Unknown`        |
     *
     * Every default category routes as `MessageType.Error` +
     * `MessageDisplayMode.Box`. Override the full mapping by passing a
     * `categorize` callback to the constructor, or replace it at runtime
     * via `setCategorize`. Per-call options on `HttpErrorOptions`
     * (`type`, `displayMode`, `title`) win over the categorizer result.
     * No-op after {@link destroy}.
     *
     * @param error - The HTTP error. Cast internally; safe to pass an unknown.
     * @param text - The plain user-facing message text (already translated if needed).
     * @param options - Optional display mode, severity, logging, persistence.
     */
    handleHttpError: function _handleHttpError(error, text, options) {
      if (this._destroyed) return;
      const httpError = error;
      const rawStatus = httpError?.status ?? httpError?.statusCode;
      // V2 batched-response errors deliver statusCode as a string; coerce so
      // the categorizer's === / >= checks behave uniformly. Empty/whitespace
      // strings and malformed inputs become NaN, which fails every comparison
      // and lands in Unknown.
      const status = typeof rawStatus === "string" ? rawStatus.trim() === "" ? NaN : Number(rawStatus) : rawStatus;
      const result = this._categorize(httpError, status);
      if (options?.logToConsole !== false) {
        Log.error(`MessageHandler.handleHttpError [${result.category}] (status: ${String(rawStatus ?? "unknown")}): ${text}`, error !== undefined ? this._formatErrorDetails(error) : undefined, LOG_COMPONENT);
      }
      this.show({
        text,
        ...this._resolveHttpDisplay(result, options)
      });
    },
    /**
     * Folds the categorizer's result together with the per-call overrides:
     * `HttpErrorOptions` wins over the category, which wins over the
     * `MessageDisplayMode.Box` fallback.
     */
    _resolveHttpDisplay: function _resolveHttpDisplay(result, options) {
      return {
        type: options?.type ?? result.type,
        displayMode: options?.displayMode ?? result.displayMode ?? MessageDisplayMode.Box,
        title: options?.title ?? result.displayTitle,
        persist: options?.persist,
        description: options?.description,
        onClose: options?.onClose
      };
    },
    /**
     * Replaces the HTTP error categorizer at runtime. Useful for tests
     * that want to stub a specific categorization without re-constructing
     * the handler. Pass `undefined` to restore the default.
     *
     * @param fn - The replacement categorizer, or `undefined` to reset.
     */
    setCategorize: function _setCategorize(fn) {
      this._categorize = fn ?? defaultCategorize;
    },
    /**
     * Returns the currently active HTTP error categorizer (either the custom
     * callback set via the constructor / {@link setCategorize}, or the
     * built-in default).
     *
     * @returns The active HTTP error categorizer
     * @since 0.1.0
     */
    getCategorize: function _getCategorize() {
      return this._categorize;
    },
    /**
     * Shows a confirmation dialog and resolves with the selected action index
     * (or `-1` when dismissed without selecting an action, destroyed while open,
     * or called after `destroy()`). An optional `options.onClose` callback is
     * also invoked with the same index — except for calls made after
     * {@link destroy}, which resolve to `-1` immediately **without** invoking
     * `options.onClose`.
     *
     * @param options - Confirmation options including message, title, actions, and optional callback
     * @returns Promise resolving to the selected action index, or `-1` on dismiss/destroy
     */
    confirm: function _confirm(options) {
      if (this._destroyed) return Promise.resolve(-1);
      const escapedTitle = options.title !== undefined ? ManagedObject.escapeSettingsValue(options.title) : undefined;
      const escapedActions = options.actions.map(action => ManagedObject.escapeSettingsValue(action));
      const emphasizedAction = options.emphasizedAction !== undefined ? escapedActions[options.emphasizedAction] : undefined;
      const {
        promise,
        resolve,
        reject
      } = Promise.withResolvers();
      // Keyed per call, not per callback: consumers often pass one shared onClose to every confirm().
      const entry = {
        onClose: options.onClose,
        resolve
      };
      this._openConfirms.add(entry);
      const id = this._trackBox();
      try {
        MessageBox.confirm(options.text, {
          id,
          title: escapedTitle,
          actions: escapedActions,
          emphasizedAction,
          onClose: selectedAction => {
            this._openBoxIds.delete(id);
            // destroy() already settled this box.
            if (this._destroyed || !this._openConfirms.delete(entry)) return;
            const index = selectedAction === null ? -1 : escapedActions.indexOf(selectedAction);
            if (options.onClose) {
              this._settle("Confirm onClose", () => options.onClose?.(index));
            }
            resolve(index);
          }
        });
      } catch (error) {
        this._openBoxIds.delete(id);
        this._openConfirms.delete(entry);
        reject(error);
        return promise;
      }
      // MessageBox reports the answer only after its close animation, so note the press as it happens.
      const buttons = Element.getElementById(id)?.getButtons() ?? [];
      buttons.forEach((button, buttonIndex) => {
        button.attachPress(() => {
          const index = buttons.length === options.actions.length ? buttonIndex : options.actions.indexOf(button.getText());
          if (index >= 0) entry.pressed = index;
        });
      });
      return promise;
    },
    // ---------------------------------------------------------------------------
    // Model attachment (messageChange pipeline)
    // ---------------------------------------------------------------------------
    /**
     * Subscribes to the given processor's `messageChange` event and routes
     * incoming messages through this handler's display pipeline. Works
     * uniformly for `sap.ui.model.odata.v2.ODataModel` and
     * `sap.ui.model.odata.v4.ODataModel` because both models inherit from
     * `sap.ui.model.Model` which extends `MessageProcessor`, and both write
     * through `sap/ui/core/Messaging` which fires `messageChange` on every
     * affected processor.
     *
     * Calling `attachToModel` with a model that is already attached replaces
     * the prior subscription (detach + re-attach with the new options). This
     * mirrors the singleton-configured ergonomics of other UI5 "set" APIs.
     *
     * All subscriptions are detached automatically in `destroy()`. No-op after
     * {@link destroy}.
     *
     * @param model - The message-emitting model (typically a V2 or V4 ODataModel)
     * @param options - Filter, transform, dedupe, and display-mode options
     * @throws {Error} When `model === this` (attaching a handler to itself would loop)
     */
    attachToModel: function _attachToModel(model, options) {
      if (this._destroyed) return;
      if (model === this) {
        throw new Error("MessageHandler.attachToModel: cannot attach a handler to itself; " + "every message added by this handler would re-enter the dispatcher and loop. " + "Pass an external MessageProcessor (typically the OData model).");
      }
      if (this._modelSubscriptions.has(model)) {
        this.detachFromModel(model);
      }
      const resolvedOptions = options ?? {};
      const subscription = {
        handler: event => this._onMessageChange(event, resolvedOptions, subscription),
        options: resolvedOptions,
        keyByOriginal: new Map()
      };
      model.attachMessageChange(subscription.handler);
      this._modelSubscriptions.set(model, subscription);
      if (resolvedOptions.dedupe !== false) this._observeMessageModel();
    },
    /**
     * Removes a previous `attachToModel` subscription. No-op when the model
     * was not attached.
     *
     * @param model - The model to detach
     */
    detachFromModel: function _detachFromModel(model) {
      const subscription = this._modelSubscriptions.get(model);
      if (!subscription) return;
      model.detachMessageChange(subscription.handler);
      this._modelSubscriptions.delete(model);
      if (![...this._modelSubscriptions.values()].some(s => s.options.dedupe !== false)) {
        this._releaseMessageModelObserver();
      }
    },
    _observeMessageModel: function _observeMessageModel() {
      if (this._liveBinding) return;
      this._recentlyLive = new Set(this._liveMessages());
      this._liveBinding = Messaging.getMessageModel().bindProperty("/");
      this._liveBinding.attachChange(this._onMessageModelChange, this);
    },
    _releaseMessageModelObserver: function _releaseMessageModelObserver() {
      this._liveBinding?.detachChange(this._onMessageModelChange, this);
      this._liveBinding = null;
      this._recentlyLive.clear();
    },
    _onMessageModelChange: function _onMessageModelChange() {
      // `Messaging.updateMessages` removes, adds and fires `messageChange`
      // in one synchronous call, so a message the update removed stays in
      // the set until the microtask after it.
      for (const message of this._liveMessages()) this._recentlyLive.add(message);
      if (this._settlePending) return;
      this._settlePending = true;
      queueMicrotask(() => {
        this._settlePending = false;
        if (this._liveBinding) this._recentlyLive = new Set(this._liveMessages());
      });
    },
    _liveMessages: function _liveMessages() {
      return Messaging.getMessageModel().getProperty("/") ?? [];
    },
    _onMessageChange: function _onMessageChange(event, options, subscription) {
      // Typed as a single Message, but Messaging.updateMessages always fires arrays on both slots.
      const newMessages = event.getParameter("newMessages");
      const oldMessages = event.getParameter("oldMessages");
      if (!newMessages || newMessages.length === 0) return;
      const heldKeys = options.dedupe === false ? new Set() : this._collectHeldKeys(oldMessages, subscription);
      const {
        displayable,
        dropped
      } = this._partitionMessages(newMessages, options, subscription, heldKeys);
      if (dropped.length > 0) Messaging.removeMessages(dropped);
      if (displayable.length === 0) return;
      this._dispatchMessages(displayable, options);
    },
    /**
     * Collects the dedupe keys that are still held by a live message.
     *
     * A dedupe key is held while a message that produced it is live, so a
     * re-trigger of the same {type, text, target} dispatches again once
     * the original is gone (e.g. user fixes a field, re-breaks it with the
     * same value). Liveness comes from the global MessageModel:
     * transition messages never appear in `oldMessages`, and
     * `Messaging.removeMessages` / `removeAllMessages` fire no event. A
     * message this update replaced (`oldMessages`) also counts when it
     * was live before the update, so a backend replay (`oldMessages=[A]`,
     * `newMessages=[A']`) stays suppressed. `oldMessages` alone is not
     * proof: V2's `ODataMessageParser` keeps listing messages that were
     * removed through `Messaging` in the meantime. Keys come from
     * `keyByOriginal`, never from re-running `transform`, so a
     * non-deterministic or side-effecting `transform` cannot desynchronize
     * the release.
     */
    _collectHeldKeys: function _collectHeldKeys(oldMessages, subscription) {
      const heldKeys = new Set();
      const live = new Set(this._liveMessages());
      for (const replaced of oldMessages ?? []) {
        if (this._recentlyLive.has(replaced)) live.add(replaced);
      }
      for (const [tracked, key] of subscription.keyByOriginal) {
        if (live.has(tracked)) heldKeys.add(key);else subscription.keyByOriginal.delete(tracked);
      }
      return heldKeys;
    },
    /**
     * Runs `filter`, `transform` and dedupe over the incoming batch.
     *
     * @returns The messages to display, and the ones `transform` dropped and
     *   that must therefore also leave the global MessageModel
     */
    _partitionMessages: function _partitionMessages(newMessages, options, subscription, heldKeys) {
      const dedupeEnabled = options.dedupe !== false;
      const normalizePunctuation = options.normalizePunctuation ?? false;
      const displayable = [];
      const dropped = [];
      for (const original of newMessages) {
        if (options.filter && !options.filter(original)) continue;
        let message = original;
        if (options.transform) {
          const transformed = options.transform(original);
          if (transformed === null) {
            // transform=null drops the message entirely, including
            // from the global MessageModel so bindings (e.g. a
            // MessagePopover) also see it gone.
            dropped.push(original);
            continue;
          }
          message = transformed;
        }
        if (dedupeEnabled) {
          const key = this._dedupeKey(message, normalizePunctuation);
          // Key the entry against the ORIGINAL message instance, the one
          // that lives in the MessageModel. Duplicates are tracked too so
          // the key stays held while any copy is live.
          subscription.keyByOriginal.set(original, key);
          if (heldKeys.has(key)) continue;
          heldKeys.add(key);
        }
        displayable.push(message);
      }
      return {
        displayable,
        dropped
      };
    },
    /** Hands the surviving messages to the dispatcher, or displays them. */_dispatchMessages: function _dispatchMessages(displayable, options) {
      if (options.dispatcher) {
        this._settle("Dispatcher", () => options.dispatcher?.(displayable));
        return;
      }
      const displayMode = options.displayMode ?? MessageDisplayMode.Box;
      if (displayMode === MessageDisplayMode.Popover) {
        return;
      }
      if (displayable.length === 1) {
        this._displaySingle(displayable[0], displayMode);
      } else {
        this.showMessageView(displayable);
      }
    },
    _displaySingle: function _displaySingle(message, displayMode) {
      const text = message.getMessage();
      // getType() widens to `MessageType | keyof typeof MessageType`; the
      // string values are identical so a direct cast is runtime-safe.
      const type = message.getType();
      switch (displayMode) {
        case MessageDisplayMode.Toast:
          MessageToast.show(text);
          break;
        case MessageDisplayMode.Box:
        default:
          this._showMessageBox(type, text);
          break;
      }
    },
    _dedupeKey: function _dedupeKey(message, normalizePunctuation) {
      let text = message.getMessage() ?? "";
      if (normalizePunctuation) {
        // Backward scan instead of `/[.!?;:,]+$/`: the anchored regex
        // backtracks quadratically on a long punctuation run that is
        // followed by a non-punctuation char.
        let end = text.length;
        while (end > 0 && ".!?;:,".includes(text[end - 1])) end--;
        text = text.slice(0, end);
      }
      // Join all targets with a separator UI5 binding paths cannot contain,
      // so two messages with the same type+text but different targets (e.g.
      // /Orders('1')/Amount vs /Orders('1')/Quantity) keep distinct keys.
      const target = message.getTargets().join("\u0001");
      return `${message.getType()}\u0000${text}\u0000${target}`;
    },
    // ---------------------------------------------------------------------------
    // Batch display (MessageView dialog)
    // ---------------------------------------------------------------------------
    /**
     * Opens a single `sap.m.Dialog` with an embedded `sap.m.MessageView` that
     * lists the given messages. The dialog's state and title are derived from
     * the hardest severity in the batch (`Error > Warning > Information >
     * Success > None`). The dialog is destroyed on close.
     *
     * Calling `showMessageView` again while a previous batch is still on
     * screen and not already closing replaces it (replace-the-latest; not a
     * queue). A dialog the user is closing finishes its close and reports
     * `closedByUser` as usual. The previous dialog's `onClose` callback
     * fires first with `closedByUser=false, replaced=true` so consumer-side
     * cleanup runs before the dialog is destroyed. UI5's `Dialog.exit()`
     * does not fire `afterClose`, so the destroy path on its own would
     * swallow the signal.
     *
     * Safe to call with an empty array (no-op). No-op after {@link destroy}.
     *
     * @param messages - The messages to display
     * @param options - Optional title / close-label / group-name / onClose overrides
     */
    showMessageView: function _showMessageView(messages, options) {
      if (this._destroyed || messages.length === 0) return;
      this._replaceActiveMessageView();
      if (this._destroyed) return;
      const hardest = this._getHardestSeverity(messages);
      const title = options?.title ?? this._severityLabel(hardest);
      const closeText = options?.closeLabel ?? Lib.getResourceBundleFor("sap.m")?.getText("MSGBOX_CLOSE") ?? "Close";
      const groupName = options?.groupName;
      const escapedGroupName = groupName !== undefined ? ManagedObject.escapeSettingsValue(groupName) : undefined;
      const items = messages.map(message => new MessageItem({
        title: ManagedObject.escapeSettingsValue(message.getMessage()),
        type: message.getType(),
        description: ManagedObject.escapeSettingsValue(message.getDescription()),
        groupName: escapedGroupName
      }));

      // MessageView reads item group names only when groupItems is on.
      const messageView = new MessageView({
        items,
        groupItems: groupName !== undefined
      });
      let closedByUser = false;
      let closingEntry = null;
      const dialog = new Dialog({
        title: ManagedObject.escapeSettingsValue(title),
        // MessageType and ValueState share member names; reverse-key into ValueState.
        state: ValueState[hardest],
        resizable: true,
        draggable: true,
        content: [messageView],
        buttons: [new Button({
          text: ManagedObject.escapeSettingsValue(closeText),
          press: () => {
            closedByUser = true;
            dialog.close();
          }
        })],
        contentHeight: "400px",
        contentWidth: "480px",
        verticalScrolling: false,
        stretch: Device.system.phone,
        // Free the slot when closing starts, so a showMessageView during the animation does not report a replace.
        beforeClose: () => {
          if (this._activeMessageViewDialog === dialog) {
            closingEntry = {
              dialog,
              onClose: this._activeMessageViewOnClose,
              closedByUser
            };
            this._closingMessageViews.add(closingEntry);
            this._activeMessageViewDialog = null;
            this._activeMessageViewOnClose = null;
          }
        },
        afterClose: () => {
          // A successor showMessageView may already own the slot.
          if (this._activeMessageViewDialog === dialog) {
            this._activeMessageViewDialog = null;
            this._activeMessageViewOnClose = null;
          }
          if (closingEntry) {
            this._closingMessageViews.delete(closingEntry);
            closingEntry = null;
          }
          dialog.destroy();
          // Destroyed mid-animation: destroy() already settled it.
          if (!this._destroyed && options?.onClose) {
            this._settle("ShowMessageView onClose", () => options.onClose?.(closedByUser));
          }
        }
      });
      this._activeMessageViewDialog = dialog;
      this._activeMessageViewOnClose = options?.onClose ?? null;
      dialog.open();
    },
    _replaceActiveMessageView: function _replaceActiveMessageView() {
      while (this._activeMessageViewDialog) {
        const previousDialog = this._activeMessageViewDialog;
        const previousOnClose = this._activeMessageViewOnClose;
        this._activeMessageViewDialog = null;
        this._activeMessageViewOnClose = null;
        if (previousOnClose) {
          this._settle("ShowMessageView onClose", () => previousOnClose(false, true));
        }
        previousDialog.destroy();
      }
    },
    _getHardestSeverity: function _getHardestSeverity(messages) {
      let hardest = MessageType.None;
      let hardestIndex = 0;
      for (const message of messages) {
        const type = message.getType();
        const index = SEVERITY_ORDER.indexOf(type);
        if (index > hardestIndex) {
          hardest = type;
          hardestIndex = index;
        }
      }
      return hardest;
    },
    _severityLabel: function _severityLabel(type) {
      // sap.m is already loaded (imported above), so its bundle resolves synchronously; English is the last resort.
      const bundle = Lib.getResourceBundleFor("sap.m");
      switch (type) {
        case MessageType.Error:
          return bundle?.getText("MSGBOX_TITLE_ERROR") ?? "Error";
        case MessageType.Warning:
          return bundle?.getText("MSGBOX_TITLE_WARNING") ?? "Warning";
        case MessageType.Information:
          return bundle?.getText("MSGBOX_TITLE_INFO") ?? "Information";
        case MessageType.Success:
          return bundle?.getText("MSGBOX_TITLE_SUCCESS") ?? "Success";
        default:
          return bundle?.getText("MESSAGE_VIEW_ARIA_LABEL") ?? "Messages";
      }
    }
  });
  MessageHandler.ErrorCategory = ErrorCategory;
  MessageHandler.MessageDisplayMode = MessageDisplayMode;
  MessageHandler.MessageType = MessageType;
  return MessageHandler;
});
//# sourceMappingURL=MessageHandler-dbg.js.map
