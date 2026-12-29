import type { Button$PressEvent } from "sap/m/Button";
import type { Slider$LiveChangeEvent } from "sap/m/Slider";
import type { Router$RouteMatchedEvent } from "sap/ui/core/routing/Router";
import JSONModel from "sap/ui/model/json/JSONModel";
import AudioFeedback, {
	FeedbackProfile,
	type ToneStep,
} from "ui5/misc/util/feedback/AudioFeedback";
import BaseController from "./BaseController";

interface WindowWithWebkitAudio extends Window {
	webkitAudioContext?: typeof AudioContext;
}

const LONG_TEST_DURATION_MS = 5000;
const STATUS_RESYNC_DELAY_MS = 100;
const LONG_TEST_FREQUENCIES = [523.25, 659.25, 783.99, 659.25] as const;
const LONG_TEST_STEPS: readonly ToneStep[] = Array.from({ length: 10 }, (_, index) => ({
	frequency: LONG_TEST_FREQUENCIES[index % LONG_TEST_FREQUENCIES.length],
	duration: 380,
	type: "triangle",
	delay: index * 500,
	gain: 0.35,
}));

/**
 * @namespace demo.util.app.controller
 */
export default class Feedback extends BaseController {
	private readonly _timers = new Set<number>();
	private _sandboxAudio: AudioFeedback | null = null;
	private _sandboxCtxAbort: AbortController | null = null;
	private _longTestTimer: number | null = null;
	private _routeActive = true;

	public onInit(): void {
		const audioFeedback = this.getAudioFeedback();
		const model = new JSONModel({
			supported: audioFeedback.isSupported(),
			unlocked: audioFeedback.isUnlocked(),
			muted: audioFeedback.isMuted(),
			volumePercent: Math.round(audioFeedback.getVolume() * 100),
			longTestActive: false,
			customFreq: 740,
			customDuration: 120,
			customWaveform: "triangle",
			customGain: 0.4,
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");
		this.getRouter()?.attachRouteMatched(this.onRouteMatched, this);
	}

	public onExit(): void {
		this._routeActive = false;
		this.getRouter()?.detachRouteMatched(this.onRouteMatched, this);
		this.clearLongTestIndicator();
		this.clearPendingTimers();
		this.destroySandboxAudio();
	}

	private onRouteMatched(event: Router$RouteMatchedEvent): void {
		if (event.getParameter("name") === "feedback") {
			this._routeActive = true;
			this.syncStatus();
			return;
		}
		this._routeActive = false;
		this.clearLongTestIndicator();
		this.clearPendingTimers();
		this.getAudioFeedback().stop();
		this.destroySandboxAudio();
	}

	private isViewActive(): boolean {
		return this._routeActive && this.getView()?.isDestroyed() === false;
	}

	private getAudioFeedback(): AudioFeedback {
		return this._sandboxAudio ?? this.getOwnerComponent().getAudioFeedback();
	}

	private activePlayground(): JSONModel | undefined {
		if (this.getView()?.isDestroyed() !== false) {
			return undefined;
		}
		return this.findPlaygroundModel();
	}

	private clearPendingTimers(): void {
		for (const id of this._timers) {
			window.clearTimeout(id);
		}
		this._timers.clear();
	}

	private destroySandboxAudio(): void {
		this._sandboxCtxAbort?.abort();
		this._sandboxCtxAbort = null;
		this._sandboxAudio?.destroy();
		this._sandboxAudio = null;
	}

	private clearLongTestIndicator(): void {
		if (this._longTestTimer !== null) {
			window.clearTimeout(this._longTestTimer);
			this._longTestTimer = null;
		}
		this.activePlayground()?.setProperty("/longTestActive", false);
	}

	private syncStatus(): void {
		if (!this.isViewActive()) {
			return;
		}
		const model = this.activePlayground();
		if (!model) {
			return;
		}
		const audioFeedback = this.getAudioFeedback();
		model.setProperty("/supported", audioFeedback.isSupported());
		model.setProperty("/unlocked", audioFeedback.isUnlocked());
		model.setProperty("/muted", audioFeedback.isMuted());
		model.setProperty("/volumePercent", Math.round(audioFeedback.getVolume() * 100));
	}

	private syncStatusAfterPlay(scheduled: boolean): void {
		this.syncStatus();
		if (scheduled && !this.getAudioFeedback().isUnlocked()) {
			const timerId = window.setTimeout(() => {
				this._timers.delete(timerId);
				this.syncStatus();
			}, STATUS_RESYNC_DELAY_MS);
			this._timers.add(timerId);
		}
	}

	private createObservedAudioContext(): AudioContext | null {
		const Ctor =
			window.AudioContext ?? (window as WindowWithWebkitAudio).webkitAudioContext ?? null;
		if (!Ctor) {
			return null;
		}
		try {
			const ctx = new Ctor();
			if (typeof ctx.addEventListener === "function") {
				this._sandboxCtxAbort?.abort();
				const controller = new AbortController();
				this._sandboxCtxAbort = controller;
				ctx.addEventListener(
					"statechange",
					() => {
						this.syncStatus();
					},
					{ signal: controller.signal },
				);
			}
			return ctx;
		} catch {
			return null;
		}
	}

	public async onUnlock(): Promise<void> {
		const audioFeedback = this.getAudioFeedback();
		const wasUnlocked = audioFeedback.isUnlocked();
		const unlocked = await audioFeedback.unlock();
		if (!this.isViewActive()) {
			return;
		}
		if (!wasUnlocked) {
			this.clearLongTestIndicator();
		}
		this.syncStatus();
		this.logEvent(`unlock() -> ${unlocked ? "running" : "suspended"}`);
	}

	public onSimulateSuspended(): void {
		this.clearLongTestIndicator();
		const current = this.getAudioFeedback();
		const muted = current.isMuted();
		const volume = current.getVolume();
		current.stop();
		this.destroySandboxAudio();
		this._sandboxAudio = new AudioFeedback({
			autoUnlock: false,
			muted,
			volume,
			createAudioContext: () => this.createObservedAudioContext(),
		});
		this.syncStatus();
		this.logEvent(
			'simulated suspended AudioFeedback (autoUnlock: false) -> click "Unlock Audio" to resume',
		);
	}

	// #region doc:feedback-settings
	public onToggleMute(): void {
		const muted = Boolean(this.activePlayground()?.getProperty("/muted"));
		this.getAudioFeedback().setMuted(muted);
		this.logEvent(`setMuted(${String(muted)})`);
	}

	public onVolumeChange(event: Slider$LiveChangeEvent): void {
		const percent = event.getParameter("value") ?? 70;
		const volume = Math.round(percent) / 100;
		this.getAudioFeedback().setVolume(volume);
		this.logEvent(`setVolume(${volume.toFixed(2)})`);
	}
	// #endregion doc:feedback-settings

	public onPlayLongTest(): void {
		const scheduled = this.getAudioFeedback().play(LONG_TEST_STEPS);
		this.syncStatusAfterPlay(scheduled);
		if (scheduled) {
			this.clearLongTestIndicator();
			this.activePlayground()?.setProperty("/longTestActive", true);
			this._longTestTimer = window.setTimeout(() => {
				this._longTestTimer = null;
				this.activePlayground()?.setProperty("/longTestActive", false);
			}, LONG_TEST_DURATION_MS);
		}
		this.logEvent(`play(longTest 5s) -> ${String(scheduled)}`);
	}

	public onStop(): void {
		this.clearLongTestIndicator();
		this.getAudioFeedback().stop();
		this.logEvent("stop()");
	}

	// #region doc:feedback-profile
	public onPlayProfile(event: Button$PressEvent): void {
		const profile = event.getSource().data("profile") as string;
		const scheduled = this.getAudioFeedback().play(profile);
		if (scheduled) {
			this.clearLongTestIndicator();
		}
		this.syncStatusAfterPlay(scheduled);
		this.logEvent(`play("${profile}") -> ${String(scheduled)}`);
	}
	// #endregion doc:feedback-profile

	public onSimulateRapidScan(): void {
		const audioFeedback = this.getAudioFeedback();
		const first = audioFeedback.play(FeedbackProfile.Success);
		if (first) {
			this.clearLongTestIndicator();
		}
		this.syncStatusAfterPlay(first);
		this.logEvent(`rapid scan: play("success") -> ${String(first)}`);
		const timerId = window.setTimeout(() => {
			this._timers.delete(timerId);
			if (!this.isViewActive()) {
				return;
			}
			const second = audioFeedback.play(FeedbackProfile.Error);
			if (second) {
				this.clearLongTestIndicator();
			}
			this.syncStatusAfterPlay(second);
			this.logEvent(`rapid scan (+40ms): play("error") -> ${String(second)} (preempted)`);
		}, 40);
		this._timers.add(timerId);
	}

	// #region doc:feedback-tone
	public onPlayCustomTone(): void {
		const model = this.activePlayground();
		if (!model) {
			return;
		}
		const steps: ToneStep[] = [
			{
				frequency: Number(model.getProperty("/customFreq")),
				duration: Number(model.getProperty("/customDuration")),
				type: model.getProperty("/customWaveform") as ToneStep["type"],
				gain: Number(model.getProperty("/customGain")),
			},
		];
		const audioFeedback = this.getAudioFeedback();
		audioFeedback.registerProfile("customTone", steps);
		const scheduled = audioFeedback.play("customTone");
		if (scheduled) {
			this.clearLongTestIndicator();
		}
		this.syncStatusAfterPlay(scheduled);
		this.logEvent(
			`play("customTone": ${steps[0].frequency}Hz ${steps[0].type} ${steps[0].duration}ms) -> ${String(scheduled)}`,
		);
	}
	// #endregion doc:feedback-tone

	// #region doc:feedback-wav
	public async onDecodeAndPlayWav(): Promise<void> {
		const audioFeedback = this.getAudioFeedback();
		const url = sap.ui.require.toUrl("demo/util/app/sounds/sample-chime.wav");
		let arrayBuffer: ArrayBuffer;
		try {
			const response = await window.fetch(url);
			if (!this.isViewActive()) {
				return;
			}
			if (!response.ok) {
				this.logEvent(`fetch("${url}") failed (${response.status})`);
				return;
			}
			arrayBuffer = await response.arrayBuffer();
		} catch (err) {
			if (this.isViewActive()) {
				this.logEvent(`fetch("${url}") error: ${String(err)}`);
			}
			return;
		}
		const buffer = await audioFeedback.decodeAudioData(arrayBuffer);
		if (!this.isViewActive()) {
			return;
		}
		if (!buffer) {
			this.logEvent("decodeAudioData() -> null (unavailable or decode failed)");
			return;
		}
		audioFeedback.registerProfile("customWav", buffer);
		const scheduled = audioFeedback.play("customWav");
		if (scheduled) {
			this.clearLongTestIndicator();
		}
		this.syncStatusAfterPlay(scheduled);
		this.logEvent(
			`play("customWav": AudioBuffer ${buffer.duration.toFixed(2)}s) -> ${String(scheduled)}`,
		);
	}
	// #endregion doc:feedback-wav
}
