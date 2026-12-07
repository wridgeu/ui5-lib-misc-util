---
status: implemented
date: 2026-12-07
issue: 230
---

# Operator Audio Feedback (`ui5.misc.util.feedback`): Design

**Tracking issue:** [#230](https://github.com/wridgeu/ui5-lib-misc-util/issues/230)

## Problem

In fast-paced warehouse and intralogistics workstations (packing stations, goods-to-person desks, forklift VMTs), operators look at cartons, bins, and labels rather than the monitor. Visual-only notifications (`sap.m.MessageToast`, `MessageStrip`, `MessagePopover`) are easy to miss during rapid scanning.

Teams typically hack together ad-hoc audio feedback with `new Audio("/sounds/beep.mp3")` or raw `AudioContext` closures, which repeatedly fail in SAPUI5 / Fiori Launchpad environments:

1. **CSP, offline, and FLP relative-path fragility.** Fetching `.mp3`/`.wav` assets breaks under strict SAP BTP / S/4HANA Content Security Policies, flaky warehouse Wi-Fi, and FLP app-relative URL resolution.
2. **Autoplay & transient user-activation expiry.** A USB/Bluetooth HID barcode scanner triggers `keydown` (which counts as user activation), but by the time an async OData/WebSocket roundtrip finishes (`150–400 ms`), the activation window may have expired unless `AudioContext` was lazily unlocked during the gesture.
3. **FLP lifecycle leaks.** UI5 modules load once and never unload. Storing an `AudioContext` or mute flag in a module closure leaks hardware audio contexts across FLP app switches and shares mute state across sibling apps.
4. **Rapid-scan acoustic fatigue & backlog.** Queueing beeps lags behind the operator's physical actions; overlapping chimes clip on rugged VMT speakers; harsh square waves cause shift fatigue; pitch-only tones fail in 65–85 dB ambient noise and for tone-deaf operators.

## Goals

- **Zero-dependency, headless audio utility.** Ship `ui5.misc.util.feedback.AudioFeedback` (`packages/lib/src/feedback/`) using the standard Web Audio API with zero external audio assets and zero cross-module imports (independently extractable).
- **Component-scoped FLP-safe lifecycle.** Extend `sap/ui/base/Object`, instantiate in `Component.init()`, tear down in `Component.exit()` (also works controller-scoped). Cleanly close `AudioContext` and detach window gesture listeners on `destroy()`.
- **Warehouse-ergonomic built-in earcons.** Provide 4 redundant semantic profiles (`success`, `error`, `warning`, `complete`) distinguished by pitch contour, waveform timbre, and rhythm inside the `300–2200 Hz` VMT speaker intelligibility band, with click-free attack/release gain envelopes.
- **First-class custom extensibility.** Support both declarative synthesized tone sequences (`ToneStep[]`) and consumer-decoded `AudioBuffer`s (with a convenience `decodeAudioData(arrayBuffer)` helper), while keeping network/file fetching strictly in consumer code.
- **Ergonomic rapid-scan policy.** Monophonic immediate-replace playback (no queue backlog, no muddy overlap) plus optional same-profile `minInterval` throttling that **never** suppresses a state switch (`success` → `error` or `error` → `success`).
- **Deterministic testability.** Provide a clean `createAudioContext` DI seam so QUnit unit tests verify scheduling, envelopes, unlock, throttling, and teardown without real audio hardware.

## Non-goals

- **Imperative DOM visual flash overlay.** Fixed-position full-screen flashes collide with `#sap-ui-static` / `Popup.getNextZIndex()` and `document.elementsFromPoint()` probes (`FocusHandler`, `ScannerInput`), risk crossing the WCAG 2.3.1 (>3 flashes/sec) seizure threshold during 3–4 scans/sec workflows, and duplicate declarative UI5 bindings (`valueState`, `ObjectStatus`, `MessageStrip`).
- **Built-in `fetch(url)` audio asset loader.** Consumers who need recorded `.wav`/`.mp3` files fetch or bundle their own `ArrayBuffer` and pass it to `decodeAudioData()` / `registerProfile()`.
- **Automatic `localStorage` persistence.** Mute/volume persistence policy stays in consumer code (e.g., `Personalization` service or `localStorage`).
- **Haptics / `navigator.vibrate`.** Out of scope for v1 (poor cross-platform support on iOS/desktop VMTs).

---

## Architecture Overview

```text
packages/lib/src/feedback/
  AudioFeedback.ts           # BaseObject service, built-in profiles, ToneStep & AudioBuffer playback
```

Fully-qualified module name: `ui5.misc.util.feedback.AudioFeedback`.

No LESS files, no UI5 control metadata, and no `library.ts` enum/control registration are required (matching `MessageHandler`, `MessageBoxSequencer`, `FocusHandler`, and `ActionState`).

---

## Acoustic Design & Built-In Profiles

Rugged VMT/handheld speakers roll off below ~300 Hz and above ~4 kHz, and warehouse floors average 65–85 dB. High-amplitude square waves cause shift fatigue over 8 hours. Each built-in profile encodes meaning redundantly across **pitch contour + timbre + rhythm** with tight envelopes so rapid scans stay crisp:

| Profile (`FeedbackProfile`) | Intent                                       | Waveform   | Sequence (`freq Hz / dur ms @ delay ms`, peak gain)                                                      | Total   | Perceptual Signature                                                                                                                       |
| --------------------------- | -------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `success`                   | Scan accepted / task confirmed               | `triangle` | `880 Hz / 60 ms @ 0` (`0.45`), `1318.5 Hz / 95 ms @ 65` (`0.45`)                                         | ~160 ms | Crisp, bright **ascending 2-note fifth** (completes cleanly at 4 scans/sec)                                                                |
| `error`                     | Invalid scan / failure / blocked             | `sawtooth` | `330 Hz / 130 ms @ 0` (`0.30`), `220 Hz / 200 ms @ 145` (`0.30`)                                         | ~345 ms | Distinct, harmonic-rich **descending 2-note interval** (lower peak gain avoids startle/fatigue while overtones cut through conveyor noise) |
| `warning`                   | Soft issue (overweight, duplicate, fallback) | `triangle` | `660 Hz / 80 ms @ 0` (`0.40`), `660 Hz / 80 ms @ 120` (`0.40`)                                           | ~200 ms | Neutral **flat staccato double-pulse**                                                                                                     |
| `complete`                  | HU / carton / delivery finished              | `triangle` | `523.25 Hz / 70 ms @ 0` (`0.45`), `659.25 Hz / 70 ms @ 75` (`0.45`), `1046.5 Hz / 150 ms @ 150` (`0.45`) | ~300 ms | Unmistakable **3-note ascending triad**                                                                                                    |

### Envelope & Graph Hygiene

- Every `ToneStep` uses a click-free gain envelope on `AudioContext.currentTime`:
    - `setValueAtTime(0.0001, t0)`
    - `linearRampToValueAtTime(peakGain, t0 + attack)` (`attack = min(0.006, dur * 0.25)`)
    - `setValueAtTime(peakGain, tEnd - release)` (`release = min(0.015, dur * 0.4)`)
    - `exponentialRampToValueAtTime(0.0001, tEnd)` (never `0`, which throws `RangeError`)
    - `osc.start(t0)` / `osc.stop(tEnd + 0.005)`
- All active `OscillatorNode`s and `AudioBufferSourceNode`s route through a single `masterGain` (`volume` when unmuted, `0` when muted) → `ctx.destination`.
- Every source node disconnects itself and its per-tone `GainNode` in `onended` and removes itself from the active-node tracking set.

---

## Rapid-Scan Ergonomics (UX & DX Policy)

Research into high-speed warehouse barcode scanning highlights three failure modes:

1. **Queue backlog:** Queueing beeps causes lagging audio after the worker has moved to the next carton, breaking real-time physical-to-audio mapping.
2. **Acoustic muddiness:** Mixing overlapping chimes clips on small VMT speakers and masks an `error` behind a lingering `success`.
3. **Silent suppression of state switches:** A naive global debounce (`minInterval`) drops an `error` that arrives right after a `success` (or drops the recovery `success` right after an `error`).

### Resulting Policy

1. **Always monophonic `replace` (no queue, no mix):** Calling `play()` immediately fades out any currently playing oscillators/buffer sources over `8 ms` (linear ramp to `0.0001` + `stop`) and schedules the new profile.
    - Rapid `success` → `success` sounds crisp and immediate.
    - `success` → `error` immediately preempts the positive chime.
    - `error` → `success` immediately confirms the worker's correction in real time.
2. **Optional same-profile `minInterval` (default `0` ms):**
    - Defaults to `0` so normal scan confirmations are never swallowed (input deduplication already lives in `ScannerInput.debounceMode`).
    - When configured (`minInterval > 0`, e.g., for noisy WebSocket bursts), throttling **only** suppresses repeated plays of the **same named profile** within `minInterval` ms. Switching profiles (e.g., `success` → `error` or `error` → `success`) **always preempts immediately**, and callers can also pass `{ force: true }` to bypass throttling on a specific call.

---

## Autoplay Unlock & Browser / Kiosk Handling

- **Lazy `AudioContext` creation:** Constructor never creates an `AudioContext`. Creation happens on first `unlock()`, `play()`, or `decodeAudioData()`.
- **One-shot gesture auto-unlock (`autoUnlock: true` by default):**
    - Attaches capture-phase passive listeners on `window` for `pointerdown`, `keydown`, and `touchend` (covers desktop/VMT clicks, HID scanner keystrokes, and iOS Safari touch).
    - On first gesture, lazily creates the `AudioContext` (supporting `window.AudioContext ?? window.webkitAudioContext`) and calls `ctx.resume()` (catching rejections).
    - Detaches all 3 listeners once `ctx.state === "running"`, and unconditionally detaches them in `destroy()`.
- **Suspended / Safari `"interrupted"` recovery:** Before scheduling in `play()`, if `ctx.state !== "running"` (covers both `"suspended"` and Safari's non-standard `"interrupted"`), trigger `ctx.resume().catch(() => undefined)` before scheduling.
- **Fire-and-forget safety:** `play()` never throws and never leaks unhandled promise rejections. Returns `false` when destroyed, muted, unsupported, or given an unknown/invalid profile.

---

## Public API Surface

```ts
export const FeedbackProfile = {
	Success: "success",
	Error: "error",
	Warning: "warning",
	Complete: "complete",
} as const;

export type FeedbackProfile = (typeof FeedbackProfile)[keyof typeof FeedbackProfile];

export interface ToneStep {
	/** Frequency in Hz (finite, > 0). */
	frequency: number;
	/** Duration in milliseconds (finite, > 0). */
	duration: number;
	/** Oscillator waveform (default: `"sine"`). */
	type?: OscillatorType;
	/** Start offset in milliseconds from `play()` (default: `0`, finite, >= 0). */
	delay?: number;
	/** Relative peak gain `0..1` before master volume (default: `0.5`). */
	gain?: number;
}

export type SoundProfile = readonly ToneStep[] | AudioBuffer;

export interface PlayOptions {
	/** Bypass `minInterval` same-profile throttling for this call. */
	force?: boolean;
}

export interface AudioFeedbackOptions {
	/** Initial mute state (default: `false`). */
	muted?: boolean;
	/** Master volume in `[0, 1]` (default: `0.7`). */
	volume?: number;
	/** Attach one-shot `window` gesture listeners to unlock `AudioContext` (default: `true`). */
	autoUnlock?: boolean;
	/** Additional or overridden named profiles. */
	profiles?: Record<string, SoundProfile>;
	/** Optional minimum ms between plays of the same named profile (default: `0`). */
	minInterval?: number;
	/** Test / DI seam: factory returning an `AudioContext`-compatible instance or `null`. */
	createAudioContext?: () => AudioContextLike | null;
}

export default class AudioFeedback extends BaseObject {
	constructor(options?: AudioFeedbackOptions);

	play(profile: FeedbackProfile | (string & {}) | SoundProfile, options?: PlayOptions): boolean;
	stop(): void;

	registerProfile(name: string, profile: SoundProfile): void;
	hasProfile(name: string): boolean;

	decodeAudioData(data: ArrayBuffer): Promise<AudioBuffer | null>;
	unlock(): Promise<boolean>;

	setMuted(muted: boolean): void;
	isMuted(): boolean;
	setVolume(volume: number): void;
	getVolume(): number;

	isSupported(): boolean;
	isUnlocked(): boolean;
	isDestroyed(): boolean;
	override destroy(): void;
}
```

---

## Demo-App & Documentation Plan

- **Standalone demo view:** `packages/demo-app/webapp/view/Feedback.view.xml` + `Feedback.controller.ts` (registered in `manifest.json`, `Overview`, and `site/.vitepress/demoRoutes.ts`):
    - Soundboard buttons for all 4 built-in profiles (`Success`, `Error`, `Warning`, `Complete`) + rapid-scan test strip (demonstrating instant `success` → `error` preemption).
    - Master volume slider, mute toggle, live `isSupported()` / `isUnlocked()` status indicators, and explicit Unlock button.
    - Custom `ToneStep[]` profile playground + synthesized WAV `ArrayBuffer` → `decodeAudioData()` demo (zero external network fetches).
- **Documentation & sync:**
    - `docs/modules/feedback.md` (API reference + audio engineering guide explaining `ToneStep` profiles, waveform characteristics (`sine`, `triangle`, `sawtooth`, `square`), attack/sustain/release gain envelopes, `300–2200 Hz` VMT speaker intelligibility, and visual waveform/envelope diagrams)
    - `docs/recipes/feedback.md` (consumer recipes: Component lifecycle, `ScannerInput` + `MessageHandler` wiring, custom `ToneStep[]`, bundling and loading app `.mp3`/`.wav` files via `sap.ui.require.toUrl` + `fetch` + `decodeAudioData()`, declarative UI5 visual pairing)
    - Register in `docs/README.md`, `docs/recipes/README.md`, `README.md`, `packages/lib/README.md`, `packages/demo-app/README.md`, `site/.vitepress/config.mts`, and `site/.vitepress/demoRoutes.ts`.

## Verification Plan

1. **QUnit unit tests** (`packages/lib/test/qunit/feedback/AudioFeedback.qunit.ts`):
    - Deterministic `MockAudioContext` via `createAudioContext` covering lazy init, all 4 built-in profiles, click-free envelopes, `ToneStep[]` & `AudioBuffer` playback, `decodeAudioData()`, `registerProfile()` validation, mute/volume clamping, `autoUnlock` listener attach/detach, `"suspended"`/`"interrupted"` recovery, rapid-scan monophonic replace, same-profile `minInterval` + state-switch preemption + `{ force: true }`, unsupported environment no-op, and `destroy()` FLP teardown.
    - Real-`AudioContext` smoke test in headless Chromium.
2. **Demo-app QUnit & Playwright E2E** (`test:demo`, `test:e2e`, `test:e2e:flp`):
    - Standalone `Feedback` route load, soundboard interaction, mute/volume controls, and FLP navigation/teardown compliance.
3. **Full repo gate:** `npm run check` and `npm test`.
