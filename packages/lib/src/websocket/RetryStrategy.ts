import EventProvider from "sap/ui/base/EventProvider";
import type { RetryStrategySettings } from "./types";

/**
 * Exponential backoff with jitter for WebSocket reconnection.
 *
 * @namespace ui5.misc.util.websocket
 * @since 0.1.0
 */
export default class RetryStrategy extends EventProvider {
	private readonly initialDelay: number;
	private readonly maxDelay: number;
	private readonly maxAttempts: number;
	private readonly maxJitter: number;

	private attempts: number = 0;
	private currentDelay: number;
	private timeoutHandle: ReturnType<typeof setTimeout> | null = null;

	/**
	 * Creates a new RetryStrategy with the given settings.
	 *
	 * @param settings - Optional overrides for delay, jitter, and max attempts
	 */
	constructor(settings?: RetryStrategySettings) {
		super();
		this.initialDelay = settings?.initialDelay ?? 1000;
		this.maxDelay = settings?.maxDelay ?? 16000;
		this.maxAttempts = settings?.maxAttempts ?? 10;
		this.maxJitter = settings?.maxJitter ?? 3000;
		this.currentDelay = this.initialDelay;
	}

	/**
	 * Schedules a retry with exponential backoff and jitter.
	 * Returns false when maxAttempts is reached.
	 *
	 * @param fn - The function to invoke after the delay
	 * @returns True if the retry was scheduled, false if max attempts exceeded
	 */
	public schedule(fn: () => void): boolean {
		this.attempts++;

		if (this.attempts > this.maxAttempts) {
			const attempts = this.attempts - 1;
			this._reset();
			this.fireEvent("maxAttemptsReached", { attempts });
			return false;
		}

		const jitter = Math.random() * this.maxJitter;
		const delay = this.currentDelay + jitter;

		this.currentDelay = Math.min(this.currentDelay * 2, this.maxDelay);

		this.timeoutHandle = setTimeout(fn, delay);
		this.fireEvent("scheduled", { attempt: this.attempts, delay });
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
		if (this.timeoutHandle !== null) {
			clearTimeout(this.timeoutHandle);
			this.timeoutHandle = null;
		}
	}

	/**
	 * Returns the current number of retry attempts made.
	 */
	public getAttempts(): number {
		return this.attempts;
	}

	override destroy(): void {
		this.cancel();
		super.destroy();
	}

	private _reset(): void {
		this.cancel();
		this.attempts = 0;
		this.currentDelay = this.initialDelay;
	}
}
