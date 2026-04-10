import EventProvider from "sap/ui/base/EventProvider";
import type { RetryStrategySettings } from "./types";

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

	/**
	 * Creates a new RetryStrategy with the given settings.
	 *
	 * @param settings - Optional overrides for delay, jitter, and max attempts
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
	 */
	public schedule(fn: () => void): boolean {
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
	 * Resets delay and attempt counter to initial values, clears any pending timeout,
	 * and fires the "reset" event.
	 */
	public reset(): void {
		this._reset();
		this.fireEvent("reset");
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
	 * Returns the current number of retry attempts made.
	 */
	public getAttempts(): number {
		return this._attempts;
	}

	override destroy(): void {
		this.cancel();
		super.destroy();
	}

	private _reset(): void {
		this.cancel();
		this._attempts = 0;
		this._currentDelay = this._initialDelay;
	}
}
