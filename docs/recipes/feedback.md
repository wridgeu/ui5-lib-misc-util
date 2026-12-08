> [Docs](../README.md) › [Recipes](README.md) › `feedback`

# feedback

Component-scoped setup, built-in earcons, mute and volume controls, custom `ToneStep[]` profiles, and `AudioBuffer` recipes for `AudioFeedback`.

API reference: [feedback](../modules/feedback.md) · Demo view: [`Feedback.view.xml`](../../packages/demo-app/webapp/view/Feedback.view.xml), [`Feedback.controller.ts`](../../packages/demo-app/webapp/controller/Feedback.controller.ts)

## Recipe: Component-scoped lifecycle (FLP-safe)

Instantiate `AudioFeedback` once in `Component.init()`, expose it via a getter, and destroy it in `Component.exit()`. Never store an `AudioFeedback` instance in a module-level variable: UI5 modules never unload in Fiori Launchpad, so a module closure leaks `AudioContext` instances across app switches.

```ts
// From packages/demo-app/webapp/Component.ts
import UIComponent from "sap/ui/core/UIComponent";
import AudioFeedback from "ui5/misc/util/feedback/AudioFeedback";

export default class Component extends UIComponent {
	private audioFeedback!: AudioFeedback;

	public init(): void {
		super.init();
		this.audioFeedback = new AudioFeedback();
	}

	public getAudioFeedback(): AudioFeedback {
		return this.audioFeedback;
	}

	public exit(): void {
		this.audioFeedback.destroy();
	}
}
```

## Recipe: Playing profiles, mute toggle, and master volume

Bind a `ToggleButton` (`text="{i18n>feedback.muteBtn}"`, `pressed="{playground>/muted}"`) and `Slider` (`ariaLabelledBy="volumeLabel"`, `value="{playground>/volumePercent}"`, `liveChange=".onVolumeChange"`) to a controller view model and forward changes to `AudioFeedback`:

```ts
// From packages/demo-app/webapp/controller/Feedback.controller.ts
public onPlayProfile(event: Button$PressEvent): void {
	const profile = event.getSource().data("profile") as string;
	this.getAudioFeedback().play(profile);
}

public onToggleMute(): void {
	const muted = Boolean(this.playground()?.getProperty("/muted"));
	this.getAudioFeedback().setMuted(muted);
}

public onVolumeChange(event: Slider$LiveChangeEvent): void {
	const percent = event.getParameter("value") ?? 70;
	const volume = Math.round(percent) / 100;
	this.getAudioFeedback().setVolume(volume);
}
```

## Recipe: Registering a custom synthesized `ToneStep[]` profile

Create domain-specific earcons (for example a hazardous-material alert or serial-number prompt) or override built-in profiles without shipping any audio files:

```ts
// From packages/demo-app/webapp/controller/Feedback.controller.ts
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
audioFeedback.play("customTone");
```

## Recipe: Decoding and playing an `AudioBuffer`

Bundle `.mp3`, `.wav`, or `.ogg` assets inside your UI5 app (for example `webapp/sounds/sample-chime.wav`) and resolve the URL with `sap.ui.require.toUrl(...)`. Decode the fetched bytes with `decodeAudioData()` and register the resulting `AudioBuffer`:

```ts
// From packages/demo-app/webapp/controller/Feedback.controller.ts
public async onDecodeAndPlayWav(): Promise<void> {
	const audioFeedback = this.getAudioFeedback();
	const url = sap.ui.require.toUrl("demo/util/app/sounds/sample-chime.wav");
	let arrayBuffer: ArrayBuffer;
	try {
		const response = await window.fetch(url);
		if (!this.isViewActive() || !response.ok) {
			return;
		}
		arrayBuffer = await response.arrayBuffer();
	} catch {
		return;
	}
	const buffer = await audioFeedback.decodeAudioData(arrayBuffer);
	if (!this.isViewActive() || !buffer) {
		return;
	}
	audioFeedback.registerProfile("customWav", buffer);
	audioFeedback.play("customWav");
}
```

## Known gotchas

- **First play before any user gesture:** Browsers start `AudioContext` in `"suspended"` until the user interacts with the page (unless the kiosk launches with `--autoplay-policy=no-user-gesture-required`). Keep `autoUnlock: true` (the default) so the first tap or HID scanner keystroke unlocks audio automatically before async OData calls return.
- **Relative URLs for `.mp3`/`.wav` files in FLP:** Never pass `"/sounds/beep.mp3"` to `window.fetch()`. Always resolve app-bundled assets through `sap.ui.require.toUrl("<app/namespace>/sounds/beep.mp3")`.
- **Decode once and reuse:** Decode each custom audio file once (for example on startup or first use) and call `registerProfile()`; do not re-fetch or re-decode on every scan.
- **Cached views and async teardown:** Because UI5's `TargetCache` caches routed views across in-app navigation, sync `isUnlocked()` / `isMuted()` inside `route.attachPatternMatched` and detach with `this.getRouter()?.getRoute(...)?.detachPatternMatched(...)` in `onExit()`. After any `await`, check `this.getView()?.isDestroyed() === false` rather than `Boolean(this.getView())` because `Controller.destroy()` does not clear `oView`.
- **Pair with declarative UI5 state:** Keep visual scan feedback in normal UI5 bindings (`valueState`, `ObjectStatus`, `MessageStrip`) rather than imperative DOM flashes. Wire `AudioFeedback` into `ScannerInput` or `MessageHandler`'s `dispatcher` callback from your controller or `Component`.
