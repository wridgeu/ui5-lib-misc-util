import Log from "sap/base/Log";
import EventProvider from "sap/ui/base/EventProvider";

const logger = Log.getLogger("ui5.misc.util.websocket.RetryStrategy");

/**
 * Configuration for the exponential backoff retry strategy.
 * Invalid numeric values (negative, `NaN`, or `Infinity`) log a warning and
 * fall back to their defaults.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export interface RetryStrategyOptions {
	/**
	 * Starting delay in ms before the first retry (default: 1000).
	 * Clamped to `maxDelay` when `initialDelay > maxDelay`.
	 */
	initialDelay?: number;
	/**
	 * Upper bound in ms for the *base* exponential backoff before `maxJitter`
	 * is added (default: 16000); actual total wait can be up to
	 * `maxDelay + maxJitter`. When `initialDelay > maxDelay`, `initialDelay` is
	 * clamped to `maxDelay`. Invalid numeric values log a warning and fall back
	 * to the default.
	 */
	maxDelay?: number;
	/**
	 * Maximum number of retry attempts before giving up (default: 10).
	 * Setting `0` disables automatic retries as well as `reconnectOnOnline` /
	 * `reconnectOnVisible` resume on {@link WebSocketService}.
	 */
	maxAttempts?: number;
	/** Maximum random jitter in ms added to each delay (default: 3000) */
	maxJitter?: number;
}

function nonNegativeFinite(name: string, value: number | undefined, fallback: number): number {
	if (value === undefined) return fallback;
	if (Number.isFinite(value) && value >= 0) return value;
	logger.warning(
		`RetryStrategy: invalid ${name} (${String(value)}); falling back to default ${fallback}`,
	);
	return fallback;
}

/**
 * Exponential backoff with jitter for WebSocket reconnection.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 * @internal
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
	 */
	constructor(settings?: RetryStrategyOptions) {
		super();
		this._initialDelay = nonNegativeFinite("initialDelay", settings?.initialDelay, 1000);
		this._maxDelay = nonNegativeFinite("maxDelay", settings?.maxDelay, 16000);
		this._maxAttempts = nonNegativeFinite("maxAttempts", settings?.maxAttempts, 10);
		this._maxJitter = nonNegativeFinite("maxJitter", settings?.maxJitter, 3000);
		this._currentDelay = Math.min(this._initialDelay, this._maxDelay);
	}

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
	public schedule(fn: () => void): boolean {
		// Post-destroy guard: a scheduled setTimeout would outlive the
		// EventProvider teardown and fire into nothing (or worse, into a
		// consumer that already dropped its references).
		if (this._destroyed) return false;

		// Sticky-exhaustion guard: explicit reset() required to re-arm.
		if (this._attempts > this._maxAttempts) return false;

		this._attempts++;

		if (this._attempts > this._maxAttempts) {
			this.cancel();
			this.fireEvent("maxAttemptsReached", { attempts: this._attempts - 1 });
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
		this.fireEvent("scheduled", { attempt: this._attempts, delay });
		return true;
	}

	/**
	 * Resets delay and attempt counter to initial values and clears any pending
	 * timeout. Fires the "reset" event only if attempts were pending (a timeout
	 * exists only then). Calling reset() on an already-idle strategy is a
	 * silent no-op so consumers wired to the event see transitions, not
	 * redundant firings.
	 */
	public reset(): void {
		if (this._destroyed) return;
		const hadState = this._attempts > 0;
		this.cancel();
		this._attempts = 0;
		this._currentDelay = Math.min(this._initialDelay, this._maxDelay);
		if (hadState) {
			this.fireEvent("reset");
		}
	}

	/**
	 * Clears any pending timeout without resetting counters.
	 */
	public cancel(): void {
		if (this._timeoutHandle !== null) {
			clearTimeout(this._timeoutHandle);
			this._timeoutHandle = null;
		}
	}

	/**
	 * Returns the current number of retry attempts made. While exhausted
	 * (after `maxAttemptsReached` has fired and before {@link reset} is
	 * called) this is `maxAttempts + 1`.
	 */
	public getAttempts(): number {
		return this._attempts;
	}

	/**
	 * Returns the configured maximum number of retry attempts.
	 */
	public getMaxAttempts(): number {
		return this._maxAttempts;
	}

	/**
	 * Cancels any pending timeout, marks the strategy as destroyed so later
	 * `schedule()`/`reset()` calls short-circuit, and tears down the
	 * EventProvider.
	 */
	override destroy(): void {
		this.cancel();
		this._destroyed = true;
		super.destroy();
	}
}
