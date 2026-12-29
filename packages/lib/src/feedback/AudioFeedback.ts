import BaseObject from "sap/ui/base/Object";
import Log from "sap/base/Log";

const logger = Log.getLogger("ui5.misc.util.feedback.AudioFeedback");

const DEFAULT_VOLUME = 0.7;
const DEFAULT_STEP_GAIN = 0.5;
const MIN_EXP_GAIN = 0.0001;
const ATTACK_MAX_SECONDS = 0.006;
const RELEASE_MAX_SECONDS = 0.015;
const REPLACE_FADE_SECONDS = 0.008;
const REPLACE_STOP_TAIL_SECONDS = 0.002;
const MASTER_GAIN_TIME_CONSTANT = 0.005;
const STOP_TAIL_SECONDS = 0.005;
const UNLOCK_EVENTS: readonly (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchend"];

/**
 * Built-in semantic audio profile identifiers for warehouse and workstation feedback.
 *
 * @namespace ui5.misc.util.feedback
 * @since 0.1.0
 */
export const FeedbackProfile = {
	/** Crisp ascending two-note fifth for accepted scans and confirmed tasks. */
	Success: "success",
	/** Harmonic-rich descending two-note buzz for invalid scans and errors. */
	Error: "error",
	/** Neutral flat double-pulse for soft warnings and fallbacks. */
	Warning: "warning",
	/** Three-note ascending triad for completed handling units or deliveries. */
	Complete: "complete",
} as const;

/**
 * Built-in semantic audio profile name union.
 *
 * @namespace ui5.misc.util.feedback
 * @since 0.1.0
 */
export type FeedbackProfile = (typeof FeedbackProfile)[keyof typeof FeedbackProfile];

/**
 * Declarative description of a single synthesized oscillator tone within a profile.
 *
 * @namespace ui5.misc.util.feedback
 * @since 0.1.0
 */
export interface ToneStep {
	/** Tone frequency in Hz (must be finite and greater than `0`). */
	frequency: number;
	/** Tone duration in milliseconds (must be finite and greater than `0`). */
	duration: number;
	/** Built-in oscillator waveform (default `"sine"`). Custom waves require a PeriodicWave. */
	type?: Exclude<OscillatorType, "custom">;
	/** Start offset in milliseconds from `play()` (default: `0`, must be finite and `>= 0`). */
	delay?: number;
	/** Relative peak gain in `[0, 1]` before master volume is applied (default: `0.5`; `0` emits silence). */
	gain?: number;
}

/**
 * Playable audio profile: either a declarative sequence of synthesized tones or a
 * pre-decoded `AudioBuffer` (for example from {@link AudioFeedback.decodeAudioData}).
 *
 * @namespace ui5.misc.util.feedback
 * @since 0.1.0
 */
export type SoundProfile = readonly ToneStep[] | AudioBuffer;

/**
 * Per-call options for {@link AudioFeedback.play}.
 *
 * @namespace ui5.misc.util.feedback
 * @since 0.1.0
 */
export interface PlayOptions {
	/** Bypass same-profile `minInterval` throttling for this call. */
	force?: boolean;
}

/**
 * Configuration options for {@link AudioFeedback}.
 *
 * @namespace ui5.misc.util.feedback
 * @since 0.1.0
 */
export interface AudioFeedbackOptions {
	/** Initial mute state (default: `false`). */
	muted?: boolean;
	/** Master volume in `[0, 1]` (default: `0.7`). */
	volume?: number;
	/**
	 * Attach passive capture `window` gesture listeners (`pointerdown`, `keydown`, `touchend`)
	 * to unlock `AudioContext` until running, re-arming automatically via `"statechange"` if
	 * suspended or interrupted (default: `true`).
	 */
	autoUnlock?: boolean;
	/** Custom or overridden named profiles registered at construction time. */
	profiles?: Record<string, SoundProfile>;
	/**
	 * Optional minimum interval in milliseconds between plays of the **same** named
	 * profile (default: `0`, disabled). Switching profiles always preempts immediately.
	 */
	minInterval?: number;
	/**
	 * Optional `AudioContext` factory for dependency injection and deterministic testing.
	 * Defaults to `window.AudioContext` (with `webkitAudioContext` fallback).
	 * Returning `null` or throwing disables playback for this instance.
	 */
	createAudioContext?: () => AudioContext | null;
}

interface AudioGraph {
	phase: "ready";
	ctx: AudioContext;
	masterGain: GainNode;
	controller: AbortController;
}

type AudioState = { phase: "idle" | "creating" | "unavailable" } | AudioGraph;

interface ActiveVoice {
	source: OscillatorNode | AudioBufferSourceNode;
	gain: GainNode;
}

interface WindowWithWebkitAudio extends Window {
	webkitAudioContext?: typeof AudioContext;
}

const BUILTIN_PROFILES: Readonly<Record<FeedbackProfile, readonly ToneStep[]>> = {
	[FeedbackProfile.Success]: [
		{ frequency: 880, duration: 60, type: "triangle", delay: 0, gain: 0.45 },
		{ frequency: 1318.5, duration: 95, type: "triangle", delay: 65, gain: 0.45 },
	],
	[FeedbackProfile.Error]: [
		{ frequency: 330, duration: 130, type: "sawtooth", delay: 0, gain: 0.3 },
		{ frequency: 220, duration: 200, type: "sawtooth", delay: 145, gain: 0.3 },
	],
	[FeedbackProfile.Warning]: [
		{ frequency: 660, duration: 80, type: "triangle", delay: 0, gain: 0.4 },
		{ frequency: 660, duration: 80, type: "triangle", delay: 120, gain: 0.4 },
	],
	[FeedbackProfile.Complete]: [
		{ frequency: 523.25, duration: 70, type: "triangle", delay: 0, gain: 0.45 },
		{ frequency: 659.25, duration: 75, type: "triangle", delay: 75, gain: 0.45 },
		{ frequency: 1046.5, duration: 150, type: "triangle", delay: 150, gain: 0.45 },
	],
};

/** Resolves the browser's native `AudioContext` constructor (with `webkitAudioContext` fallback). */
function getNativeAudioContextCtor(): (new () => AudioContext) | null {
	return window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext ?? null;
}

function defaultCreateAudioContext(): AudioContext | null {
	const Ctor = getNativeAudioContextCtor();
	return Ctor ? new Ctor() : null;
}

function closeAudioContext(ctx: AudioContext): void {
	try {
		void ctx.close().catch(() => undefined);
	} catch {
		// Custom contexts can throw synchronously during teardown.
	}
}

/** Clamps a finite volume to `[0, 1]`, or warns and keeps `fallback` on non-finite input. */
function sanitizeVolume(volume: number, fallback: number): number {
	if (!Number.isFinite(volume)) {
		logger.warning(`Invalid volume "${String(volume)}"; keeping ${fallback}.`);
		return fallback;
	}
	return Math.min(1, Math.max(0, volume));
}

/** Validates an optional `minInterval` in ms, warning and defaulting to `0` on invalid input. */
function sanitizeMinInterval(value: number | undefined): number {
	if (value === undefined) {
		return 0;
	}
	if (!Number.isFinite(value) || value < 0) {
		logger.warning(`Invalid minInterval "${String(value)}"; defaulting to 0.`);
		return 0;
	}
	return value;
}

// OscillatorNode only accepts its built-in waveforms through the type setter.
const WAVEFORMS: Record<NonNullable<ToneStep["type"]>, true> = {
	sine: true,
	square: true,
	sawtooth: true,
	triangle: true,
};

/** Validate the entire sequence before stopping any currently playing audio. */
function isValidToneStep(step: ToneStep): boolean {
	if (!step || (step.type !== undefined && !Object.hasOwn(WAVEFORMS, step.type))) return false;
	const delay = step.delay ?? 0;
	const gain = step.gain ?? DEFAULT_STEP_GAIN;
	return (
		Number.isFinite(step.frequency) &&
		step.frequency > 0 &&
		Number.isFinite(step.duration) &&
		step.duration > 0 &&
		Number.isFinite(delay) &&
		delay >= 0 &&
		Number.isFinite(gain) &&
		gain >= 0 &&
		gain <= 1
	);
}

/**
 * Type guard separating `readonly ToneStep[]` from `AudioBuffer`.
 * Kept as a dedicated guard because `Array.isArray()` does not narrow `readonly` arrays in TypeScript.
 */
function isToneSequence(profile: SoundProfile): profile is readonly ToneStep[] {
	return Array.isArray(profile);
}

/** Validates and defensively shallow-clones a `ToneStep[]`, or validates a native `AudioBuffer`. */
function validateProfile(profile: SoundProfile): SoundProfile | null {
	if (isToneSequence(profile)) {
		if (profile.length === 0 || !profile.every(isValidToneStep)) {
			return null;
		}
		return profile.map((step) => ({ ...step }));
	}
	if (
		typeof window.AudioBuffer === "function" &&
		profile instanceof window.AudioBuffer &&
		profile.duration > 0 &&
		profile.numberOfChannels > 0
	) {
		return profile;
	}
	return null;
}

/** Best-effort node disconnection used during `"ended"` cleanup and immediate teardown. */
function disconnectVoice(voice: ActiveVoice): void {
	try {
		voice.source.disconnect();
	} catch {
		// Node already disconnected
	}
	try {
		voice.gain.disconnect();
	} catch {
		// Node already disconnected
	}
}

/**
 * Headless, component-scoped operator audio feedback utility built on the Web Audio API.
 *
 * Synthesizes zero-dependency warehouse earcons (`success`, `error`, `warning`, `complete`)
 * directly in the browser and also plays custom `ToneStep[]` sequences or pre-decoded
 * `AudioBuffer` assets (for example `.mp3` or `.wav` files fetched by the consumer app).
 *
 * Lifecycle: instantiate in `Component.init()` (or a controller's `onInit()`) and call
 * {@link destroy} in `Component.exit()` (or `onExit()`) so the `AudioContext` is closed
 * and gesture-unlock listeners are detached cleanly across FLP app switches.
 *
 * @example
 * const audioFeedback = new AudioFeedback();
 * audioFeedback.play(FeedbackProfile.Success);
 * // In Component.exit():
 * audioFeedback.destroy();
 *
 * @namespace ui5.misc.util.feedback
 * @since 0.1.0
 */
export default class AudioFeedback extends BaseObject {
	private readonly _profiles = new Map<string, SoundProfile>();
	private readonly _activeVoices = new Set<ActiveVoice>();
	private readonly _createAudioContext: () => AudioContext | null;
	private readonly _hasCustomFactory: boolean;
	private readonly _autoUnlock: boolean;
	private readonly _minInterval: number;
	private _audio: AudioState = { phase: "idle" };
	private _muted: boolean;
	private _volume: number;
	private _unlockAbortController: AbortController | null = null;
	private _lastPlayedProfile: string | null = null;
	private _lastPlayedAt = -Infinity;
	private _destroyed = false;

	private readonly _onUserGesture = (): void => {
		void this.unlock();
	};

	/**
	 * Creates an `AudioFeedback` instance seeded with the four built-in warehouse profiles.
	 * The underlying `AudioContext` is created lazily on the first {@link unlock}, {@link play},
	 * or {@link decodeAudioData} call.
	 *
	 * @param options - Optional initial configuration (mute, volume, autoUnlock, custom profiles, minInterval)
	 */
	constructor(options?: AudioFeedbackOptions) {
		super();
		this._muted = Boolean(options?.muted);
		this._volume =
			options?.volume === undefined
				? DEFAULT_VOLUME
				: sanitizeVolume(options.volume, DEFAULT_VOLUME);
		this._minInterval = sanitizeMinInterval(options?.minInterval);
		this._autoUnlock = options?.autoUnlock !== false;
		this._hasCustomFactory = typeof options?.createAudioContext === "function";
		this._createAudioContext = options?.createAudioContext ?? defaultCreateAudioContext;

		for (const [name, steps] of Object.entries(BUILTIN_PROFILES)) {
			this._profiles.set(name, steps);
		}
		if (options?.profiles) {
			for (const [name, profile] of Object.entries(options.profiles)) {
				this.registerProfile(name, profile);
			}
		}

		if (this._autoUnlock) {
			this._attachUnlockListeners();
		}
	}

	/**
	 * Plays a built-in profile name, a custom registered profile name, or an ad-hoc
	 * `ToneStep[]` / `AudioBuffer`.
	 *
	 * Uses monophonic immediate-replace playback: any currently playing sound fades out
	 * over 8 ms so rapid scans never queue up and errors preempt immediately.
	 * Never throws and never leaks unhandled rejections.
	 *
	 * @example
	 * audioFeedback.play(FeedbackProfile.Error);
	 * audioFeedback.play(FeedbackProfile.Success, { force: true });
	 *
	 * @param profile - Registered profile name, `ToneStep[]` sequence, or `AudioBuffer`
	 * @param options - Optional per-call overrides (e.g. `{ force: true }`)
	 * @returns `true` if audio was scheduled, `false` if skipped (destroyed, muted, throttled, unsupported, or invalid)
	 */
	public play(
		profile: FeedbackProfile | (string & {}) | SoundProfile,
		options?: PlayOptions,
	): boolean {
		if (this._destroyed || this._muted) {
			return false;
		}
		const resolved = this._resolveProfile(profile);
		if (!resolved) {
			return false;
		}
		const nowMs = globalThis.performance.now();
		if (this._isThrottled(resolved.name, nowMs, Boolean(options?.force))) {
			logger.debug(
				`Skipped audio profile "${resolved.name}" (throttled within ${this._minInterval}ms).`,
			);
			return false;
		}
		try {
			const graph = this._ensureContext();
			if (!graph) return false;
			const { ctx, masterGain } = graph;
			if (ctx.state !== "running") void this.unlock();

			this._stopActiveVoices(REPLACE_FADE_SECONDS);
			if (isToneSequence(resolved.sound)) {
				this._scheduleToneSequence(ctx, masterGain, resolved.sound);
			} else {
				this._scheduleAudioBuffer(ctx, masterGain, resolved.sound);
			}
		} catch (error) {
			this._stopActiveVoices(0);
			logger.warning("Could not schedule audio feedback.", String(error));
			return false;
		}
		this._lastPlayedProfile = resolved.name;
		this._lastPlayedAt = nowMs;
		logger.debug(`Scheduled audio profile "${resolved.name ?? "(ad-hoc)"}".`);
		return true;
	}

	/**
	 * Immediately fades out and stops any currently playing audio voices.
	 */
	public stop(): void {
		if (this._destroyed) {
			return;
		}
		this._stopActiveVoices(REPLACE_FADE_SECONDS);
	}

	/**
	 * Registers a new named profile or overrides an existing one (including built-ins).
	 *
	 * @param name - Non-empty profile identifier
	 * @param profile - Non-empty `ToneStep[]` sequence or valid `AudioBuffer`
	 */
	public registerProfile(name: string, profile: SoundProfile): void {
		if (this._destroyed) {
			return;
		}
		const trimmed = typeof name === "string" ? name.trim() : "";
		if (!trimmed) {
			logger.warning("Cannot register audio profile with an empty name.");
			return;
		}
		const validated = validateProfile(profile);
		if (!validated) {
			logger.warning(`Invalid audio profile definition for "${trimmed}".`);
			return;
		}
		this._profiles.set(trimmed, validated);
	}

	/**
	 * Checks whether a profile with the given name is registered.
	 *
	 * @param name - Profile identifier to look up
	 * @returns `true` if a profile with `name` is registered
	 */
	public hasProfile(name: string): boolean {
		return this._profiles.has(name);
	}

	/**
	 * Decodes raw encoded audio bytes (for example `.mp3`, `.wav`, or `.ogg` loaded by the
	 * consumer app via `window.fetch()`) into an `AudioBuffer` suitable for
	 * {@link registerProfile} or {@link play}. Copies `data` internally via `slice(0)` so
	 * the caller's `ArrayBuffer` is never detached.
	 *
	 * @param data - Encoded audio file bytes
	 * @returns Decoded `AudioBuffer`, or `null` if destroyed, unsupported, empty, or decoding fails
	 */
	public async decodeAudioData(data: ArrayBuffer): Promise<AudioBuffer | null> {
		if (this._destroyed || !(data instanceof ArrayBuffer) || data.byteLength === 0) {
			return null;
		}
		const ctx = this._ensureContext()?.ctx;
		if (!ctx) {
			return null;
		}
		try {
			const buffer = await ctx.decodeAudioData(data.slice(0));
			return this._destroyed ? null : buffer;
		} catch (err) {
			logger.warning("Failed to decode audio data.", String(err));
			return null;
		}
	}

	/**
	 * Lazily creates and resumes the underlying `AudioContext` (for example from a toolbar
	 * button or first user gesture). Discards any stale voices that were queued while the
	 * context was suspended or interrupted before resuming.
	 *
	 * @returns Promise resolving to `true` when the `AudioContext` is running
	 */
	public async unlock(): Promise<boolean> {
		if (this._destroyed) {
			return false;
		}
		const ctx = this._ensureContext()?.ctx;
		if (!ctx) return false;
		if (ctx.state === "running") {
			this._detachUnlockListeners();
			return true;
		}
		// Discard stale voices queued while suspended/interrupted so they never burst out later.
		this._stopActiveVoices(0);
		try {
			await ctx.resume();
		} catch (err) {
			logger.debug("AudioContext.resume() deferred until user gesture.", String(err));
		}
		const running = this.isUnlocked();
		if (running) {
			this._detachUnlockListeners();
		}
		return running;
	}

	/**
	 * Mutes or unmutes playback immediately without losing the configured volume level
	 * or stopping active voices. While muted, {@link play} returns `false`; unmuting
	 * restores volume for any voices still playing.
	 *
	 * @param muted - `true` to silence master output, `false` to restore configured volume
	 */
	public setMuted(muted: boolean): void {
		if (this._destroyed) {
			return;
		}
		this._muted = Boolean(muted);
		this._applyMasterGain();
	}

	/**
	 * Checks whether playback is muted.
	 *
	 * @returns `true` when playback is muted
	 */
	public isMuted(): boolean {
		return this._muted;
	}

	/**
	 * Sets the master volume in `[0, 1]`. Out-of-range values are clamped; non-finite values
	 * log a warning and leave the current volume unchanged.
	 *
	 * @param volume - Target master gain in `[0, 1]`
	 */
	public setVolume(volume: number): void {
		if (this._destroyed) {
			return;
		}
		this._volume = sanitizeVolume(volume, this._volume);
		this._applyMasterGain();
	}

	/**
	 * Returns the current master volume.
	 *
	 * @returns Current master volume in `[0, 1]`
	 */
	public getVolume(): number {
		return this._volume;
	}

	/**
	 * Checks whether a Web Audio `AudioContext` (or custom factory) is available.
	 *
	 * @returns `true` when audio playback is supported
	 */
	public isSupported(): boolean {
		if (this._audio.phase === "unavailable") {
			return false;
		}
		if (this._audio.phase === "ready" || this._hasCustomFactory) {
			return true;
		}
		return getNativeAudioContextCtor() !== null;
	}

	/**
	 * Checks whether an `AudioContext` has been created and is currently `"running"`.
	 *
	 * @returns `true` when the `AudioContext` is active and unlocked
	 */
	public isUnlocked(): boolean {
		return (
			!this._destroyed && this._audio.phase === "ready" && this._audio.ctx.state === "running"
		);
	}

	/**
	 * Checks whether {@link destroy} has been called on this instance.
	 *
	 * @returns `true` after teardown
	 */
	public isDestroyed(): boolean {
		return this._destroyed;
	}

	/**
	 * Stops active voices, detaches gesture-unlock and `statechange` listeners, closes the
	 * `AudioContext`, and marks this instance as destroyed.
	 */
	public override destroy(): void {
		if (this._destroyed) {
			return;
		}
		this._destroyed = true;
		this._detachUnlockListeners();
		this._stopActiveVoices(0);
		this._profiles.clear();
		if (this._audio.phase === "ready") {
			const { controller, ctx } = this._audio;
			this._audio = { phase: "idle" };
			controller.abort();
			closeAudioContext(ctx);
		}
		logger.debug("AudioFeedback destroyed.");
		super.destroy();
	}

	private _resolveProfile(
		profile: FeedbackProfile | (string & {}) | SoundProfile,
	): { name: string | null; sound: SoundProfile } | null {
		if (typeof profile === "string") {
			const sound = this._profiles.get(profile);
			if (!sound) {
				logger.warning(`Unknown audio feedback profile "${profile}".`);
				return null;
			}
			return { name: profile, sound };
		}
		const validated = validateProfile(profile);
		if (!validated) {
			logger.warning("Invalid ad-hoc audio feedback profile.");
			return null;
		}
		return { name: null, sound: validated };
	}

	private _isThrottled(name: string | null, nowMs: number, force: boolean): boolean {
		if (this._minInterval <= 0 || force || name === null) {
			return false;
		}
		return name === this._lastPlayedProfile && nowMs - this._lastPlayedAt < this._minInterval;
	}

	private _ensureContext(): AudioGraph | null {
		if (this._audio.phase === "ready") return this._audio;
		if (this._audio.phase !== "idle") return null;

		// A custom factory may call back into play() or destroy its owner.
		this._audio = { phase: "creating" };
		const controller = new AbortController();
		let ctx: AudioContext | null = null;
		try {
			ctx = this._createAudioContext();
			if (!ctx || this._destroyed) return null;
			const masterGain = ctx.createGain();
			masterGain.connect(ctx.destination);
			masterGain.gain.setValueAtTime(this._muted ? 0 : this._volume, ctx.currentTime);
			this._watchContext(ctx, controller.signal);
			if (ctx.state === "running") this._detachUnlockListeners();
			this._audio = { phase: "ready", ctx, masterGain, controller };
			return this._audio;
		} catch (error) {
			logger.warning(
				"AudioContext initialization failed. Audio feedback disabled.",
				String(error),
			);
			return null;
		} finally {
			if (this._audio.phase === "creating") {
				this._audio = { phase: "unavailable" };
				this._detachUnlockListeners();
				controller.abort();
				if (ctx) closeAudioContext(ctx);
			}
		}
	}

	private _watchContext(ctx: AudioContext, signal: AbortSignal): void {
		ctx.addEventListener?.(
			"statechange",
			() => {
				if (this._destroyed || signal.aborted) return;
				logger.debug(`AudioContext state changed to "${ctx.state}".`);
				if (ctx.state === "running") {
					this._detachUnlockListeners();
				} else if (this._autoUnlock && ctx.state !== "closed") {
					this._attachUnlockListeners();
				}
			},
			{ signal },
		);
	}

	private _applyMasterGain(): void {
		if (this._audio.phase !== "ready") return;
		const { ctx, masterGain } = this._audio;
		const target = this._muted ? 0 : this._volume;
		if (typeof masterGain.gain.setTargetAtTime === "function") {
			masterGain.gain.setTargetAtTime(target, ctx.currentTime, MASTER_GAIN_TIME_CONSTANT);
		} else {
			masterGain.gain.setValueAtTime(target, ctx.currentTime);
		}
	}

	private _scheduleToneSequence(
		ctx: AudioContext,
		masterGain: GainNode,
		steps: readonly ToneStep[],
	): void {
		const baseTime = ctx.currentTime;
		for (const step of steps) {
			const rawGain = step.gain ?? DEFAULT_STEP_GAIN;
			if (rawGain === 0) {
				continue;
			}
			const startTime = baseTime + (step.delay ?? 0) / 1000;
			const durationSec = step.duration / 1000;
			const endTime = startTime + durationSec;
			// exponentialRampToValueAtTime throws RangeError on 0; floor at MIN_EXP_GAIN.
			const peakGain = Math.max(MIN_EXP_GAIN, rawGain);
			const attack = Math.min(ATTACK_MAX_SECONDS, durationSec * 0.25);
			const release = Math.min(RELEASE_MAX_SECONDS, durationSec * 0.4);

			const osc = ctx.createOscillator();
			const envGain = ctx.createGain();
			osc.type = step.type ?? "sine";
			osc.frequency.setValueAtTime(step.frequency, startTime);

			// Preemption can hold the gain before the scheduled start of a delayed voice.
			if (startTime > baseTime) envGain.gain.setValueAtTime(MIN_EXP_GAIN, baseTime);
			envGain.gain.setValueAtTime(MIN_EXP_GAIN, startTime);
			envGain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
			envGain.gain.setValueAtTime(peakGain, endTime - release);
			envGain.gain.exponentialRampToValueAtTime(MIN_EXP_GAIN, endTime);

			osc.connect(envGain);
			envGain.connect(masterGain);

			this._trackVoice({ source: osc, gain: envGain });
			osc.start(startTime);
			osc.stop(endTime + STOP_TAIL_SECONDS);
		}
	}

	private _scheduleAudioBuffer(
		ctx: AudioContext,
		masterGain: GainNode,
		buffer: AudioBuffer,
	): void {
		const source = ctx.createBufferSource();
		const envGain = ctx.createGain();
		source.buffer = buffer;
		envGain.gain.setValueAtTime(1, ctx.currentTime);

		source.connect(envGain);
		envGain.connect(masterGain);

		this._trackVoice({ source, gain: envGain });
		source.start(ctx.currentTime);
	}

	private _trackVoice(voice: ActiveVoice): void {
		this._activeVoices.add(voice);
		voice.source.addEventListener(
			"ended",
			() => {
				this._activeVoices.delete(voice);
				disconnectVoice(voice);
			},
			{ once: true },
		);
	}

	private _stopActiveVoices(fadeSeconds: number): void {
		if (this._activeVoices.size === 0) {
			return;
		}
		const now = this._audio.phase === "ready" ? this._audio.ctx.currentTime : 0;
		const voices = Array.from(this._activeVoices);
		this._activeVoices.clear();

		for (const voice of voices) {
			try {
				if (fadeSeconds > 0 && this._audio.phase === "ready") {
					// Prefer cancelAndHoldAtTime; fall back to cancel + anchor for older engines.
					if (typeof voice.gain.gain.cancelAndHoldAtTime === "function") {
						voice.gain.gain.cancelAndHoldAtTime(now);
					} else {
						voice.gain.gain.cancelScheduledValues(now);
						voice.gain.gain.setValueAtTime(
							Math.max(MIN_EXP_GAIN, voice.gain.gain.value),
							now,
						);
					}
					voice.gain.gain.linearRampToValueAtTime(MIN_EXP_GAIN, now + fadeSeconds);
					voice.source.stop(now + fadeSeconds + REPLACE_STOP_TAIL_SECONDS);
				} else {
					voice.source.stop(now);
					disconnectVoice(voice);
				}
			} catch {
				disconnectVoice(voice);
			}
		}
	}

	private _attachUnlockListeners(): void {
		if (this._unlockAbortController) {
			return;
		}
		const controller = new AbortController();
		this._unlockAbortController = controller;
		for (const eventName of UNLOCK_EVENTS) {
			window.addEventListener(eventName, this._onUserGesture, {
				capture: true,
				passive: true,
				signal: controller.signal,
			});
		}
	}

	private _detachUnlockListeners(): void {
		if (!this._unlockAbortController) {
			return;
		}
		this._unlockAbortController.abort();
		this._unlockAbortController = null;
	}
}
