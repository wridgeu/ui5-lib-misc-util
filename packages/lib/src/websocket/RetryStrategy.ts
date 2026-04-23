import EventProvider from "sap/ui/base/EventProvider";

/** Configuration for the exponential backoff retry strategy. */
export interface RetryStrategySettings {
	/** Starting delay in ms before the first retry (default: 1000) */
	initialDelay?: number;
	/** Upper bound for the delay in ms (default: 16000) */
	maxDelay?: number;
	/** Maximum number of retry attempts before giving up (default: 10) */
	maxAttempts?: number;
	/** Maximum random jitter in ms added to each delay (default: 3000) */
	maxJitter?: number;
	/**
	 * Minimum time in ms a connection must stay open before its successful open
	 * is considered "stable" and the retry counter is reset to zero. Connections
	 * that close before this threshold are treated as failed reconnect attempts
	 * (counter accumulates toward `maxAttempts`). Default: 1000.
	 *
	 * Set to `0` to restore the legacy "reset on every open" behavior; this is
	 * almost never what you want for production use, but can be useful for
	 * test scenarios that don't tolerate the deferred reset.
	 */
	stabilityThreshold?: number;
}

/**
 * Exponential backoff with jitter for WebSocket reconnection.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class RetryStrategy extends EventProvider {
	private readonly _initialDelay: number;
	private readonly _maxDelay: number;
	private readonly _maxAttempts: number;
	private readonly _maxJitter: number;

	private _attempts: number = 0;
	private _currentDelay: number;
	private _timeoutHandle: ReturnType<typeof setTimeout> | null = null;
	private _destroyed = false;

	/**
	 * Creates a new RetryStrategy with the given settings.
	 *
	 * @param settings - Optional overrides for delay, jitter, and max attempts
	 * @since 0.1.0
	 */
	constructor(settings?: RetryStrategySettings) {
		super();
		this._initialDelay = settings?.initialDelay ?? 1000;
		this._maxDelay = settings?.maxDelay ?? 16000;
		this._maxAttempts = settings?.maxAttempts ?? 10;
		this._maxJitter = settings?.maxJitter ?? 3000;
		this._currentDelay = this._initialDelay;
	}

	/**
	 * Schedules a retry with exponential backoff and jitter.
	 * Returns false when maxAttempts is reached.
	 *
	 * @param fn - The function to invoke after the delay
	 * @returns True if the retry was scheduled, false if max attempts exceeded
	 * @since 0.1.0
	 */
	public schedule(fn: () => void): boolean {
		// Post-destroy guard: a scheduled setTimeout would outlive the
		// EventProvider teardown and fire into nothing (or worse, into a
		// consumer that already dropped its references).
		if (this._destroyed) return false;
		this._attempts++;

		if (this._attempts > this._maxAttempts) {
			const attempts = this._attempts - 1;
			this._reset();
			this.fireEvent("maxAttemptsReached", { attempts });
			return false;
		}

		const jitter = Math.random() * this._maxJitter;
		const delay = this._currentDelay + jitter;

		this._currentDelay = Math.min(this._currentDelay * 2, this._maxDelay);

		this._timeoutHandle = setTimeout(fn, delay);
		this.fireEvent("scheduled", { attempt: this._attempts, delay });
		return true;
	}

	/**
	 * Resets delay and attempt counter to initial values and clears any pending
	 * timeout. Fires the "reset" event only if there was state to reset (pending
	 * attempts or a queued timeout). Calling reset() on an already-idle strategy
	 * is a silent no-op so consumers wired to the event see transitions, not
	 * redundant firings.
	 *
	 * @since 0.1.0
	 */
	public reset(): void {
		if (this._destroyed) return;
		const hadState = this._attempts > 0 || this._timeoutHandle !== null;
		this._reset();
		if (hadState) {
			this.fireEvent("reset");
		}
	}

	/**
	 * Clears any pending timeout without resetting counters.
	 *
	 * @since 0.1.0
	 */
	public cancel(): void {
		if (this._timeoutHandle !== null) {
			clearTimeout(this._timeoutHandle);
			this._timeoutHandle = null;
		}
	}

	/**
	 * Returns the current number of retry attempts made.
	 *
	 * @since 0.1.0
	 */
	public getAttempts(): number {
		return this._attempts;
	}

	/**
	 * Cancels any pending timeout, marks the strategy as destroyed so later
	 * `schedule()`/`reset()` calls short-circuit, and tears down the
	 * EventProvider.
	 * @since 0.1.0
	 */
	override destroy(): void {
		this.cancel();
		this._destroyed = true;
		super.destroy();
	}

	private _reset(): void {
		this.cancel();
		this._attempts = 0;
		this._currentDelay = this._initialDelay;
	}
}
