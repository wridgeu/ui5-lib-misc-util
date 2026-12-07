> [Docs](../README.md) › Modules › `feedback`

# feedback

Headless, component-scoped operator audio feedback utility built on the Web Audio API. Synthesizes zero-dependency warehouse earcons (`success`, `error`, `warning`, `complete`) directly in the browser. Also plays custom `ToneStep[]` sequences or pre-decoded `AudioBuffer` assets such as app-bundled `.mp3` or `.wav` files.

API: [`AudioFeedback`](https://wridgeu.github.io/ui5-lib-misc-util/next/api/feedback/AudioFeedback) · Recipes: [feedback](../recipes/feedback.md)

## Quick start

```ts
import UIComponent from "sap/ui/core/UIComponent";
import AudioFeedback, { FeedbackProfile } from "ui5/misc/util/feedback/AudioFeedback";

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

From any controller:

```ts
this.getOwnerComponent().getAudioFeedback().play(FeedbackProfile.Success);
```

## Configuration (`AudioFeedbackOptions`)

| Option               | Type                           | Default               | Behavior                                                                                                                                                  |
| :------------------- | :----------------------------- | :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `muted`              | `boolean`                      | `false`               | Initial mute state. While muted, `play()` returns `false`.                                                                                                |
| `volume`             | `number`                       | `0.7`                 | Master volume in `[0, 1]`. Out-of-range values clamp; non-finite values warn and keep the default/previous value.                                         |
| `autoUnlock`         | `boolean`                      | `true`                | Attaches passive capture `window` gesture listeners until `AudioContext` runs, and re-arms via `"statechange"` if suspended or interrupted.               |
| `profiles`           | `Record<string, SoundProfile>` | —                     | Custom or overridden named profiles registered at construction time.                                                                                      |
| `minInterval`        | `number`                       | `0`                   | Minimum interval in ms between repeated plays of the same named profile (`0` disables throttling). Negative or non-finite values warn and default to `0`. |
| `createAudioContext` | `() => AudioContext \| null`   | `window.AudioContext` | Optional DI factory for deterministic unit tests.                                                                                                         |

## How audio profiles work

`AudioFeedback` ships **zero audio files**. Every built-in profile is a small declarative array of `ToneStep` objects synthesized in real time through the browser's `AudioContext`:

```mermaid
flowchart LR
    Steps["ToneStep[] or AudioBuffer"] --> Source["OscillatorNode / AudioBufferSourceNode"]
    Source --> Env["Per-voice GainNode (attack / release envelope)"]
    Env --> Master["Master GainNode (volume & mute)"]
    Master --> Out["AudioContext.destination (speakers)"]
```

Each `ToneStep` defines one note in a profile:

| Field       | Type             | Default  | Constraints & purpose                                                                                                                                               |
| :---------- | :--------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `frequency` | `number`         | —        | Pitch in Hz (finite, `> 0`). Stay in `300–2200 Hz` for rugged VMT/handheld speakers.                                                                                |
| `duration`  | `number`         | —        | Note length in ms (finite, `> 0`). Keep confirmations short (`60–160 ms`) for rapid scanning.                                                                       |
| `type`      | `OscillatorType` | `"sine"` | Waveform shape (`"sine"`, `"triangle"`, `"sawtooth"`, `"square"`). Controls harmonic richness.                                                                      |
| `delay`     | `number`         | `0`      | Start offset in ms from `play()` (finite, `>= 0`). Lets you sequence multi-note chimes or chords.                                                                   |
| `gain`      | `number`         | `0.5`    | Per-note peak gain in `[0, 1]` before master volume (`0` produces silence without allocating nodes). Lower this for harmonic-rich waveforms (`sawtooth`, `square`). |

## Audio engineering for warehouse workstations

Designing earcons for an 8-hour warehouse shift differs from consumer UI sound effects. Three physical constraints shape the built-in profiles and should guide custom profiles:

### 1. Waveform choice (timbre vs. shift fatigue)

Different oscillator waveforms carry different harmonic overtones. Overtones help a sound cut through 65–85 dB conveyor/forklift noise, while harsh overtones cause fatigue over thousands of scans:

```text
sine      (pure fundamental, softest — can get masked in noisy halls)
    . - .           . - .
  .'     '.       .'     '.
-'---------'-----'---------'-
             '._.'

triangle  (odd harmonics, rolls off quickly — warm yet clear; best default for confirmations)
     /\          /\
    /  \        /  \
---/----\------/----\---
         \    /
          \  /
           \/

sawtooth  (all harmonics, buzzy — cuts through conveyor noise; use at lower gain for errors)
      /|    /|    /|
     / |   / |   / |
----/--|--/--|--/--|----
   /   | /   | /   |
  /    |/    |/    |

square    (strong odd harmonics, harshest — high shift fatigue; avoid for high-frequency scans)
   +----+    +----+
   |    |    |    |
---+----+----+----+---
        |    |
        +----+
```

- Prefer **`triangle`** for frequent positive or neutral cues (`success`, `warning`, `complete`): clearer than `sine` on small speakers without the harshness of `square`.
- Use **`sawtooth`** at reduced `gain` (`0.25–0.35`) for `error`: the harmonic density grabs attention over conveyor noise without startling the operator.

### 2. Click-free gain envelopes (attack / sustain / release)

Starting or stopping an oscillator abruptly at full amplitude creates a broadband DC step that sounds like an audible **click** or **pop** on handheld/VMT speakers. `AudioFeedback` automatically shapes every `ToneStep` with a smooth envelope on `AudioContext.currentTime`:

```text
Gain
peak |      +---------------------+
     |     /|                     |\
     |    / |      sustain        | \
0.0001 + /  |                     |  \
     +--+---+---------------------+---+--> Time
        ^   ^                     ^   ^
        t0  +attack (<=6 ms)   -rel  tEnd
                              (<=15 ms)
```

- **Attack:** Linear ramp from `0.0001` to `peakGain` over `min(6 ms, 25% of duration)`.
- **Release:** Exponential ramp from `peakGain` down to `0.0001` over `min(15 ms, 40% of duration)` (never ramping to `0`, which throws `RangeError` in Web Audio).
- **Master gain smoothing:** Runtime `setVolume()` and `setMuted()` changes use `setTargetAtTime(..., 0.005)` (falling back to `setValueAtTime`) so dragging a volume slider produces no zipper noise.
- **Cleanup:** Every `OscillatorNode` or `AudioBufferSourceNode` and its per-voice `GainNode` disconnect in a `{ once: true }` `"ended"` listener so 8-hour shifts never leak audio graph nodes.

### 3. Frequency band & redundant encoding

- **Speaker band (`300–2200 Hz`):** Rugged VMT and handheld speakers roll off sharply below ~300 Hz (bass disappears) and become piercing above ~3 kHz.
- **Redundant cues:** Never rely on pitch alone (fails for tone-deaf operators and varies with ambient noise). Encode each meaning across **pitch contour + waveform + rhythm**:

| Profile (`FeedbackProfile`) | Intent                              | Waveform   | Sequence (`freq / dur @ delay`, gain)                                                  | Total   | Perceptual signature                         |
| :-------------------------- | :---------------------------------- | :--------- | :------------------------------------------------------------------------------------- | :------ | :------------------------------------------- |
| `success`                   | Scan accepted / task confirmed      | `triangle` | `880 Hz / 60 ms @ 0` (`0.45`), `1318.5 Hz / 95 ms @ 65` (`0.45`)                       | ~160 ms | Short, bright **ascending 2-note fifth**     |
| `error`                     | Invalid scan / failure / blocked    | `sawtooth` | `330 Hz / 130 ms @ 0` (`0.30`), `220 Hz / 200 ms @ 145` (`0.30`)                       | ~345 ms | Harmonic-rich **descending 2-note interval** |
| `warning`                   | Soft warning (overweight, fallback) | `triangle` | `660 Hz / 80 ms @ 0` (`0.40`), `660 Hz / 80 ms @ 120` (`0.40`)                         | ~200 ms | Neutral **flat staccato double-pulse**       |
| `complete`                  | HU / carton / delivery finished     | `triangle` | `523.25 Hz / 70 ms @ 0`, `659.25 Hz / 75 ms @ 75`, `1046.5 Hz / 150 ms @ 150` (`0.45`) | ~300 ms | Distinct **3-note ascending triad**          |

## Rapid-scan ergonomics

- **Monophonic immediate replacement:** Calling `play()` holds the active voice gain via `cancelAndHoldAtTime` (falling back to `cancelScheduledValues` + `setValueAtTime`), fades it out over `8 ms`, and schedules the new sound. Beeps never queue into a lagging backlog, and an `error` cuts straight through a lingering `success`.
- **Optional same-profile throttling (`minInterval`):** Defaults to `0` ms so back-to-back carton scans are never swallowed (input deduplication belongs in `ScannerInput.debounceMode`). When set (`minInterval > 0`), throttling applies **only to repeated plays of the same named profile** measured with monotonic `performance.now()`; switching profiles (`success` → `error` or `error` → `success`), ad-hoc `ToneStep[]` / `AudioBuffer` calls, and `PlayOptions` `{ force: true }` always play immediately.

## Autoplay unlock & FLP lifecycle

- **Lazy `AudioContext`:** The constructor does not create an `AudioContext`. Creation waits until the first `unlock()`, `play()`, or `decodeAudioData()`.
- **Gesture auto-unlock (`autoUnlock: true`):** Registers passive capture listeners on `window` (`pointerdown`, `keydown`, `touchend`) managed by an `AbortController`. Listeners stay attached until `ctx.state === "running"`, unlocking audio during a tap or HID scan before an async OData roundtrip expires transient user activation.
- **Automatic `"statechange"` recovery:** If the context later transitions away from `"running"` (such as iOS Safari `"interrupted"`), `"statechange"` automatically re-arms the gesture listeners while `autoUnlock` is enabled. Before resuming, `unlock()` discards any stale voices queued while suspended so they never burst out on a later unrelated tap.
- **Fire-and-forget safety:** `play()` attempts `unlock()` when `ctx.state !== "running"`, swallows resume rejections, and never throws or leaks unhandled rejections.
- **FLP teardown:** Always call `destroy()` in `Component.exit()` (or controller `onExit()`). It stops active voices, aborts gesture and `"statechange"` listeners, closes the `AudioContext`, and turns later calls into safe no-ops.

## Custom audio files (`AudioBuffer`)

`AudioFeedback` does not call `window.fetch(url)` internally. In Fiori Launchpad, relative URLs resolve against the launchpad root rather than the app root, and backend assets may require SAP auth or CSRF headers.

Instead, bundle `.mp3`, `.wav`, or `.ogg` files inside your UI5 app and resolve them with `sap.ui.require.toUrl(...)`. Decode the bytes once with `decodeAudioData()` and register the resulting `AudioBuffer`:

```ts
const url = sap.ui.require.toUrl("my/ewm/app/sounds/scan-ok.mp3");
const response = await window.fetch(url);
if (response.ok) {
	const buffer = await audioFeedback.decodeAudioData(await response.arrayBuffer());
	if (buffer) {
		audioFeedback.registerProfile("success", buffer);
	}
}
audioFeedback.play("success");
```

`decodeAudioData(data)` copies `data` via `slice(0)` so the caller's `ArrayBuffer` is never detached. It never rejects and returns `null` when the instance is destroyed (before or during decode), `data` is empty or not an `ArrayBuffer`, Web Audio is unavailable, or decoding fails (logging a warning).

Decoded buffers run through the exact same master volume, mute, rapid-scan replace, and FLP teardown pipeline as synthesized profiles. See [Recipes: Decoding and playing an AudioBuffer](../recipes/feedback.md#recipe-decoding-and-playing-an-audiobuffer).

## Testing seam

Pass `createAudioContext` in `AudioFeedbackOptions` to inject a deterministic `AudioContext` test double in QUnit without needing audio hardware.
