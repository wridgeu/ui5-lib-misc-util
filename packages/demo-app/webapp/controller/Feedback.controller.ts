import type { Button$PressEvent } from "sap/m/Button";
import type { Slider$LiveChangeEvent } from "sap/m/Slider";
import JSONModel from "sap/ui/model/json/JSONModel";
import type AudioFeedback from "ui5/misc/util/feedback/AudioFeedback";
import { FeedbackProfile, type ToneStep } from "ui5/misc/util/feedback/AudioFeedback";
import BaseController from "./BaseController";

/**
 * @namespace demo.util.app.controller
 */
export default class Feedback extends BaseController {
	private readonly _timers = new Set<number>();

	public onInit(): void {
		const audioFeedback = this.getAudioFeedback();
		const model = new JSONModel({
			supported: audioFeedback.isSupported(),
			unlocked: audioFeedback.isUnlocked(),
			muted: audioFeedback.isMuted(),
			volumePercent: Math.round(audioFeedback.getVolume() * 100),
			customFreq: 740,
			customDuration: 120,
			customWaveform: "triangle",
			customGain: 0.4,
			eventLog: "",
		});
		this.getView()!.setModel(model, "playground");
		this.getRouter()?.getRoute("feedback")?.attachPatternMatched(this.syncStatus, this);
	}

	public onExit(): void {
		this.getRouter()?.getRoute("feedback")?.detachPatternMatched(this.syncStatus, this);
		for (const id of this._timers) {
			window.clearTimeout(id);
		}
		this._timers.clear();
	}

	private isViewActive(): boolean {
		return this.getView()?.isDestroyed() === false;
	}

	private getAudioFeedback(): AudioFeedback {
		return this.getOwnerComponent().getAudioFeedback();
	}

	private playground(): JSONModel | undefined {
		if (!this.isViewActive()) {
			return undefined;
		}
		return this.getView()?.getModel("playground") as JSONModel | undefined;
	}

	private syncStatus(): void {
		const model = this.playground();
		if (!model) {
			return;
		}
		const audioFeedback = this.getAudioFeedback();
		model.setProperty("/supported", audioFeedback.isSupported());
		model.setProperty("/unlocked", audioFeedback.isUnlocked());
		model.setProperty("/muted", audioFeedback.isMuted());
		model.setProperty("/volumePercent", Math.round(audioFeedback.getVolume() * 100));
	}

	public async onUnlock(): Promise<void> {
		const unlocked = await this.getAudioFeedback().unlock();
		if (!this.isViewActive()) {
			return;
		}
		this.syncStatus();
		this.logEvent(`unlock() -> ${unlocked ? "running" : "suspended"}`);
	}

	public onToggleMute(): void {
		const muted = Boolean(this.playground()?.getProperty("/muted"));
		this.getAudioFeedback().setMuted(muted);
		this.logEvent(`setMuted(${String(muted)})`);
	}

	public onVolumeChange(event: Slider$LiveChangeEvent): void {
		const percent = event.getParameter("value") ?? 70;
		const volume = Math.round(percent) / 100;
		this.getAudioFeedback().setVolume(volume);
		this.logEvent(`setVolume(${volume.toFixed(2)})`);
	}

	public onStop(): void {
		this.getAudioFeedback().stop();
		this.logEvent("stop()");
	}

	public onPlayProfile(event: Button$PressEvent): void {
		const profile = event.getSource().data("profile") as string;
		const scheduled = this.getAudioFeedback().play(profile);
		this.syncStatus();
		this.logEvent(`play("${profile}") -> ${String(scheduled)}`);
	}

	public onSimulateRapidScan(): void {
		const audioFeedback = this.getAudioFeedback();
		const first = audioFeedback.play(FeedbackProfile.Success);
		this.syncStatus();
		this.logEvent(`rapid scan: play("success") -> ${String(first)}`);
		const timerId = window.setTimeout(() => {
			this._timers.delete(timerId);
			if (!this.isViewActive()) {
				return;
			}
			const second = audioFeedback.play(FeedbackProfile.Error);
			this.syncStatus();
			this.logEvent(`rapid scan (+40ms): play("error") -> ${String(second)} (preempted)`);
		}, 40);
		this._timers.add(timerId);
	}

	public onPlayCustomTone(): void {
		const model = this.playground();
		if (!model) {
			return;
		}
		const steps: ToneStep[] = [
			{
				frequency: Number(model.getProperty("/customFreq")),
				duration: Number(model.getProperty("/customDuration")),
				type: model.getProperty("/customWaveform") as OscillatorType,
				gain: Number(model.getProperty("/customGain")),
			},
		];
		const audioFeedback = this.getAudioFeedback();
		audioFeedback.registerProfile("customTone", steps);
		const scheduled = audioFeedback.play("customTone");
		this.syncStatus();
		this.logEvent(
			`play("customTone": ${steps[0].frequency}Hz ${steps[0].type} ${steps[0].duration}ms) -> ${String(scheduled)}`,
		);
	}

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
		this.syncStatus();
		this.logEvent(
			`play("customWav": AudioBuffer ${buffer.duration.toFixed(2)}s) -> ${String(scheduled)}`,
		);
	}
}
