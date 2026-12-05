sap.ui.define(["sap/ui/base/Object", "sap/base/util/uid", "sap/base/Log", "sap/ui/core/Element", "sap/m/MessageBox", "sap/m/InstanceManager"], function (BaseObject, uid, Log, Element, MessageBox, InstanceManager) {
  "use strict";

  const logger = Log.getLogger("ui5.misc.util.messageBoxSequencer.MessageBoxSequencer");

  /**
   * Options accepted by {@link MessageBoxSequencer.handleMessage}.
   *
   * Matches `sap.m.MessageBox.show`'s options except:
   * - `id` is omitted because the sequencer assigns its own instance-scoped ID
   *   (passing `id` at runtime logs a warning and is overridden).
   * - `onClose` may return a `Promise<void>` in addition to `void`; rejections
   *   are caught and logged via `Log.error`. The returned promise is not awaited
   *   by `handleMessage()` or queue draining.
   *
   * @namespace ui5.misc.util.messageBoxSequencer
   * @since 0.1.0
   */
  /**
   * Ensures MessageBox dialogs are shown sequentially in FIFO order. When a
   * MessageBox opened through this sequencer instance is already open,
   * subsequent calls are queued and shown one at a time as each is closed.
   * Tracking is per-instance: MessageBoxes opened directly via `MessageBox.*`,
   * through `MessageHandler`, or through another `MessageBoxSequencer` instance
   * are not tracked.
   *
   * Result handling is per-call: `handleMessage()` returns a `Promise<string | null>`
   * that resolves with the chosen `MessageBox` action string (or `null` on
   * dismiss, `clear()`, `destroy()`, synchronous `MessageBox.show()` throw, or
   * when called after `destroy()`). An optional `options.onClose(action)`
   * callback is also invoked with the same value — except for calls made after
   * `destroy()`, which resolve to `null` immediately without invoking
   * `options.onClose`.
   *
   * Note on `closeOnNavigation`: `sap.m.MessageBox` defaults `closeOnNavigation`
   * to `true`, so a route change closes the active box and fires `afterClose`,
   * which pops the next queued message unless you call {@link clear} first.
   *
   * Lifecycle: call {@link destroy} in `onExit()` (or `Component.exit()`) to
   * close any active dialog and settle pending promises.
   *
   * @namespace ui5.misc.util.messageBoxSequencer
   * @since 0.1.0
   */
  const MessageBoxSequencer = BaseObject.extend("ui5.misc.util.messageBoxSequencer.MessageBoxSequencer", {
    constructor: function _constructor() {
      BaseObject.prototype.constructor.call(this);
      this._messageQueue = [];
      this._currentDialog = null;
      this._currentEntry = null;
      this._draining = false;
      this._destroyed = false;
      this._dialogId = `__MessageBoxSequencer-${uid()}`;
    },
    /**
     * Shows a message or queues it if another MessageBox from this sequencer
     * instance is already open. Messages are displayed in FIFO order, one at a
     * time.
     *
     * - Calls after {@link destroy} no-op and resolve to `null` immediately
     *   **without** invoking `options.onClose`, so a late callback (a resolved
     *   promise, a delayed timer, an FLP cross-app intent firing after
     *   `Component.exit`) cannot pop a stray dialog or run handlers against a
     *   torn-down sequencer.
     * - If `MessageBox.show()` throws synchronously (or fails to register an
     *   open dialog), the failed entry settles with `null` (invoking
     *   `options.onClose(null)` and resolving its Promise with `null`) and the
     *   sequencer immediately continues draining the next queued message.
     * - Caller-supplied `options.id` (e.g. from untyped JS) is overridden with
     *   the sequencer's scoped ID and logs a warning.
     * - An async `options.onClose` promise is not awaited by `handleMessage()`
     *   or queue draining (rejections are caught and logged via `Log.error`).
     *
     * @param message - The message text to display
     * @param options - Optional MessageBox.show() options (icon, title, actions, etc.)
     * @returns Promise resolving with the selected action string, or `null` on dismiss / clear / destroy / show failure
     */
    handleMessage: function _handleMessage(message, options) {
      if (this._destroyed) return Promise.resolve(null);
      if (this._currentDialog?.isDestroyed()) {
        this._currentDialog = null;
        const dangling = this._currentEntry;
        this._currentEntry = null;
        if (dangling) {
          this._settleEntry(dangling, null);
        }
        if (this._destroyed) return Promise.resolve(null);
      }
      const {
        promise,
        resolve
      } = Promise.withResolvers();
      const entry = {
        message,
        options: options ? {
          ...options
        } : undefined,
        resolve
      };
      this._messageQueue.push(entry);
      if (!this._currentDialog && !this._draining) {
        this._showAndAttach(this._messageQueue.shift());
      }
      return promise;
    },
    /**
     * Returns the count of queued messages waiting to display. Excludes the
     * currently-displayed message. Useful for rendering a queue-depth badge
     * without consumer-side bookkeeping.
     *
     * Timing note: `sap.m.MessageBox` invokes `options.onClose` before
     * `afterClose` dequeues the next message, so reading `getQueueDepth()`
     * synchronously inside `onClose` still includes the next waiting message.
     * Read it after `await handleMessage(...)` (or in a subsequent tick) to
     * observe the post-dequeue depth.
     *
     * @returns Number of messages currently waiting in the queue
     */
    getQueueDepth: function _getQueueDepth() {
      return this._messageQueue.length;
    },
    /**
     * Returns whether this sequencer currently has a live (non-destroyed)
     * MessageBox dialog open.
     *
     * @returns `true` if a sequencer-owned dialog is currently open
     * @since 0.1.0
     */
    isOpen: function _isOpen() {
      return Boolean(this._currentDialog && !this._currentDialog.isDestroyed());
    },
    /**
     * Returns whether {@link destroy} has been called on this sequencer.
     *
     * @returns `true` once `destroy()` was called
     * @since 0.1.0
     */
    isDestroyed: function _isDestroyed() {
      return this._destroyed;
    },
    /**
     * Drops every queued message without dequeuing them, settling their
     * `onClose` callbacks and returned Promises with `null`. The
     * currently-displayed dialog (if any) stays open. Useful for
     * navigation-flush scenarios.
     */
    clear: function _clear() {
      const dropped = this._messageQueue;
      this._messageQueue = [];
      for (const entry of dropped) {
        this._settleEntry(entry, null);
      }
    },
    _settleEntry: function _settleEntry(entry, action) {
      try {
        const result = entry.options?.onClose?.(action);
        if (typeof result?.then === "function") {
          result.then(undefined, error => {
            if (!this._destroyed) {
              logger.error("MessageBoxSequencer: onClose rejected", String(error));
            }
          });
        }
      } catch (error) {
        logger.error("MessageBoxSequencer: onClose threw", String(error));
      }
      entry.resolve?.(action);
    },
    /**
     * Shows a MessageBox with this sequencer's scoped ID and caches the
     * resulting dialog in `_currentDialog` so subsequent calls can skip
     * the `InstanceManager` lookup.
     *
     * As of 1.127, MessageBox.show registers the dialog with InstanceManager
     * synchronously: the Dialog is constructed, open()'ed, and
     * InstanceManager.addDialogInstance is called before show() returns.
     * The sync lookup is therefore safe.
     */
    _showAndAttach: function _showAndAttach(entry) {
      this._draining = true;
      try {
        let current = entry;
        for (;;) {
          if (this._tryShow(current)) return;
          if (this._destroyed || this._currentDialog) return;
          const next = this._messageQueue.shift();
          if (!next) return;
          current = next;
        }
      } finally {
        this._draining = false;
      }
    },
    _tryShow: function _tryShow(entry) {
      const {
        message,
        options
      } = entry;
      const callerId = options?.id;
      if (callerId !== undefined && callerId !== this._dialogId) {
        logger.warning("MessageBoxSequencer.handleMessage: caller-provided 'id' was overridden by the sequencer's scoped id; pass options without 'id' to silence this warning.");
      }
      this._currentEntry = entry;
      try {
        MessageBox.show(message, {
          ...options,
          id: this._dialogId,
          // MessageBox runs onClose before destroying the dialog; a throw would skip afterClose and stall the queue.
          onClose: action => {
            if (this._destroyed || this._currentEntry !== entry) return;
            this._currentEntry = null;
            this._settleEntry(entry, action);
          }
        });
      } catch (error) {
        logger.error("MessageBoxSequencer: MessageBox.show threw", String(error));
        this._currentDialog = null;
        // MessageBox.show registers the Dialog under `_dialogId` before calling
        // `addDependent` / `open()`; destroy any leftover instance so subsequent
        // calls do not fail with "adding element with duplicate id".
        Element.getElementById(this._dialogId)?.destroy();
        if (this._currentEntry === entry) {
          this._currentEntry = null;
          this._settleEntry(entry, null);
        }
        return false;
      }
      this._currentDialog = this._getDialogInstance() ?? null;
      if (!this._currentDialog) {
        logger.warning("MessageBoxSequencer: MessageBox.show did not register an open dialog; settling entry with null.");
        if (this._currentEntry === entry) {
          this._currentEntry = null;
          this._settleEntry(entry, null);
        }
        return false;
      }
      this._currentDialog.attachAfterClose(this._afterCloseHandler, this);
      return true;
    },
    _getDialogInstance: function _getDialogInstance() {
      return InstanceManager.getOpenDialogs().find(dialog => dialog.getId() === this._dialogId);
    },
    _afterCloseHandler: function _afterCloseHandler(event) {
      if (this._destroyed || event && event.getSource?.() !== this._currentDialog) return;
      this._currentDialog = null;
      const next = this._messageQueue.shift();
      if (next) {
        this._showAndAttach(next);
      }
    },
    /**
     * Detaches the active dialog's close listener, closes the in-flight
     * dialog so an FLP app-close does not strand it on screen, settles the
     * active and queued entries with `null`, and destroys the base object.
     *
     * The active dialog is closed (not destroyed directly) so `sap.m.MessageBox`'s
     * own onclose handler still runs and destroys the dialog itself. The
     * sequencer's afterClose listener is detached first to prevent it
     * dequeuing a follow-up message into the about-to-die sequencer.
     */
    destroy: function _destroy() {
      this._destroyed = true;
      const active = this._currentEntry;
      this._currentEntry = null;
      const queued = this._messageQueue;
      this._messageQueue = [];
      if (this._currentDialog) {
        const dialog = this._currentDialog;
        this._currentDialog = null;
        if (!dialog.isDestroyed()) {
          dialog.detachAfterClose(this._afterCloseHandler, this);
          dialog.close();
        }
      }
      if (active) {
        this._settleEntry(active, null);
      }
      for (const entry of queued) {
        this._settleEntry(entry, null);
      }
      BaseObject.prototype.destroy.call(this);
    }
  });
  return MessageBoxSequencer;
});
//# sourceMappingURL=MessageBoxSequencer-dbg.js.map
