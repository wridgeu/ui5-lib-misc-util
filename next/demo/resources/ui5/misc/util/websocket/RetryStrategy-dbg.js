sap.ui.define(["sap/base/Log", "sap/ui/base/EventProvider"], function (Log, EventProvider) {
  "use strict";

  const logger = Log.getLogger("ui5.misc.util.websocket.RetryStrategy");

  /**
   * Configuration for the exponential backoff retry strategy.
   * Invalid numeric values (negative, `NaN`, or `Infinity`) log a warning and
   * fall back to their defaults.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   */

  function nonNegativeFinite(name, value, fallback) {
    if (value === undefined) return fallback;
    if (Number.isFinite(value) && value >= 0) return value;
    logger.warning(`RetryStrategy: invalid ${name} (${String(value)}); falling back to default ${fallback}`);
    return fallback;
  }

  /**
   * Exponential backoff with jitter for WebSocket reconnection.
   *
   * @namespace ui5.misc.util.websocket
   * @since 0.1.0
   * @internal
   */
  const RetryStrategy = EventProvider.extend("ui5.misc.util.websocket.RetryStrategy", {
    /**
     * Creates a new RetryStrategy with the given settings.
     *
     * @param settings - Optional overrides for delay, jitter, and max attempts
     */
    constructor: function _constructor(settings) {
      EventProvider.prototype.constructor.call(this);
      this._attempts = 0;
      this._timeoutHandle = null;
      this._destroyed = false;
      this._initialDelay = nonNegativeFinite("initialDelay", settings?.initialDelay, 1000);
      this._maxDelay = nonNegativeFinite("maxDelay", settings?.maxDelay, 16000);
      this._maxAttempts = nonNegativeFinite("maxAttempts", settings?.maxAttempts, 10);
      this._maxJitter = nonNegativeFinite("maxJitter", settings?.maxJitter, 3000);
      this._currentDelay = Math.min(this._initialDelay, this._maxDelay);
    },
    /**
     * Schedules a retry with exponential backoff and jitter. Returns false
     * when `maxAttempts` is reached and stays sticky after that: the strategy
     * remains in the exhausted state, `maxAttemptsReached` fires exactly once,
     * and subsequent `schedule()` calls are silent no-ops until {@link reset}
     * is invoked. A consumer that wires `retryMaxAttemptsReached` to a
     * reconnect path therefore cannot accidentally loop the counter back to 1.
     *
     * @param fn - The function to invoke after the delay
     * @returns True if the retry was scheduled, false if max attempts reached
     *          (or the strategy is exhausted / destroyed)
     */
    schedule: function _schedule(fn) {
      // Post-destroy guard: a scheduled setTimeout would outlive the
      // EventProvider teardown and fire into nothing (or worse, into a
      // consumer that already dropped its references).
      if (this._destroyed) return false;

      // Sticky-exhaustion guard: explicit reset() required to re-arm.
      if (this._attempts > this._maxAttempts) return false;
      this._attempts++;
      if (this._attempts > this._maxAttempts) {
        this.cancel();
        this.fireEvent("maxAttemptsReached", {
          attempts: this._attempts - 1
        });
        return false;
      }
      const jitter = Math.random() * this._maxJitter;
      const delay = this._currentDelay + jitter;
      this._currentDelay = Math.min(this._currentDelay * 2, this._maxDelay);
      this.cancel();
      this._timeoutHandle = setTimeout(() => {
        this._timeoutHandle = null;
        fn();
      }, delay);
      this.fireEvent("scheduled", {
        attempt: this._attempts,
        delay
      });
      return true;
    },
    /**
     * Resets delay and attempt counter to initial values and clears any pending
     * timeout. Fires the "reset" event only if attempts were pending (a timeout
     * exists only then). Calling reset() on an already-idle strategy is a
     * silent no-op so consumers wired to the event see transitions, not
     * redundant firings.
     */
    reset: function _reset() {
      if (this._destroyed) return;
      const hadState = this._attempts > 0;
      this.cancel();
      this._attempts = 0;
      this._currentDelay = Math.min(this._initialDelay, this._maxDelay);
      if (hadState) {
        this.fireEvent("reset");
      }
    },
    /**
     * Clears any pending timeout without resetting counters.
     */
    cancel: function _cancel() {
      if (this._timeoutHandle !== null) {
        clearTimeout(this._timeoutHandle);
        this._timeoutHandle = null;
      }
    },
    /**
     * Returns the current number of retry attempts made. While exhausted
     * (after `maxAttemptsReached` has fired and before {@link reset} is
     * called) this is `maxAttempts + 1`.
     */
    getAttempts: function _getAttempts() {
      return this._attempts;
    },
    /**
     * Returns the configured maximum number of retry attempts.
     */
    getMaxAttempts: function _getMaxAttempts() {
      return this._maxAttempts;
    },
    /**
     * Cancels any pending timeout, marks the strategy as destroyed so later
     * `schedule()`/`reset()` calls short-circuit, and tears down the
     * EventProvider.
     */
    destroy: function _destroy() {
      this.cancel();
      this._destroyed = true;
      EventProvider.prototype.destroy.call(this);
    }
  });
  return RetryStrategy;
});
//# sourceMappingURL=RetryStrategy-dbg.js.map
