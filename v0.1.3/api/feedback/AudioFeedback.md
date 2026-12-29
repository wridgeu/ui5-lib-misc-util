# `ui5/misc/util/feedback/AudioFeedback`

Source: [`packages/lib/src/feedback/AudioFeedback.ts`](https://github.com/wridgeu/ui5-lib-misc-util/blob/v0.1.3/packages/lib/src/feedback/AudioFeedback.ts) | [HTML docs](https://wridgeu.github.io/ui5-lib-misc-util/v0.1.3/api/feedback/AudioFeedback)

```ts
import AudioFeedback, {
	type AudioFeedbackOptions,
	FeedbackProfile,
	type PlayOptions,
	type SoundProfile,
	type ToneStep
} from "ui5/misc/util/feedback/AudioFeedback";
```

#### `AudioFeedback` (class, default export, @since 0.1.0)

Headless, component-scoped operator audio feedback utility built on the Web Audio API.

Extends: `sap.ui.base.Object`

Constructor: `new AudioFeedback(options?: AudioFeedbackOptions | undefined): AudioFeedback`

Creates an `AudioFeedback` instance seeded with the four built-in warehouse profiles. The underlying `AudioContext` is created lazily on the first `unlock`, `play`, or `decodeAudioData` call.

- `options`: - Optional initial configuration (mute, volume, autoUnlock, custom profiles, minInterval)

Methods:

- `play(profile: FeedbackProfile | SoundProfile | (string & {}), options?: PlayOptions | undefined): boolean` — Plays a built-in profile name, a custom registered profile name, or an ad-hoc `ToneStep[]` / `AudioBuffer`.
  - `profile`: - Registered profile name, `ToneStep[]` sequence, or `AudioBuffer`
  - `options`: - Optional per-call overrides (e.g. `{ force: true }`)
  - Returns: `true` if audio was scheduled, `false` if skipped (destroyed, muted, throttled, unsupported, or invalid)
- `stop(): void` — Immediately fades out and stops any currently playing audio voices.
- `registerProfile(name: string, profile: SoundProfile): void` — Registers a new named profile or overrides an existing one (including built-ins).
  - `name`: - Non-empty profile identifier
  - `profile`: - Non-empty `ToneStep[]` sequence or valid `AudioBuffer`
- `hasProfile(name: string): boolean` — Checks whether a profile with the given name is registered.
  - `name`: - Profile identifier to look up
  - Returns: `true` if a profile with `name` is registered
- `decodeAudioData(data: ArrayBuffer): Promise<AudioBuffer | null>` — Decodes raw encoded audio bytes (for example `.mp3`, `.wav`, or `.ogg` loaded by the consumer app via `window.fetch()`) into an `AudioBuffer` suitable for `registerProfile` or `play`. Copies `data` internally via `slice(0)` so the caller's `ArrayBuffer` is never detached.
  - `data`: - Encoded audio file bytes
  - Returns: Decoded `AudioBuffer`, or `null` if destroyed, unsupported, empty, or decoding fails
- `unlock(): Promise<boolean>` — Lazily creates and resumes the underlying `AudioContext` (for example from a toolbar button or first user gesture). Discards any stale voices that were queued while the context was suspended or interrupted before resuming.
  - Returns: Promise resolving to `true` when the `AudioContext` is running
- `setMuted(muted: boolean): void` — Mutes or unmutes playback immediately without losing the configured volume level or stopping active voices. While muted, `play` returns `false`; unmuting restores volume for any voices still playing.
  - `muted`: - `true` to silence master output, `false` to restore configured volume
- `isMuted(): boolean` — Checks whether playback is muted.
  - Returns: `true` when playback is muted
- `setVolume(volume: number): void` — Sets the master volume in `[0, 1]`. Out-of-range values are clamped; non-finite values log a warning and leave the current volume unchanged.
  - `volume`: - Target master gain in `[0, 1]`
- `getVolume(): number` — Returns the current master volume.
  - Returns: Current master volume in `[0, 1]`
- `isSupported(): boolean` — Checks whether a Web Audio `AudioContext` (or custom factory) is available.
  - Returns: `true` when audio playback is supported
- `isUnlocked(): boolean` — Checks whether an `AudioContext` has been created and is currently `"running"`.
  - Returns: `true` when the `AudioContext` is active and unlocked
- `isDestroyed(): boolean` — Checks whether `destroy` has been called on this instance.
  - Returns: `true` after teardown
- `destroy(): void` — Stops active voices, detaches gesture-unlock and `statechange` listeners, closes the `AudioContext`, and marks this instance as destroyed.

#### `AudioFeedbackOptions` (interface, named export, type-only import, @since 0.1.0)

Configuration options for `AudioFeedback`.

Members: `muted?: boolean | undefined`, `volume?: number | undefined`, `autoUnlock?: boolean | undefined`, `profiles?: Record<string, SoundProfile> | undefined`, `minInterval?: number | undefined`, `createAudioContext?: (() => AudioContext | null) | undefined`

#### `FeedbackProfile` (const, named export, @since 0.1.0)

Built-in semantic audio profile identifiers for warehouse and workstation feedback.

```ts
declare const FeedbackProfile: { readonly Success: "success"; readonly Error: "error"; readonly Warning: "warning"; readonly Complete: "complete"; };
```

#### `PlayOptions` (interface, named export, type-only import, @since 0.1.0)

Per-call options for `AudioFeedback.play`.

Members: `force?: boolean | undefined`

#### `SoundProfile` (type, named export, type-only import, @since 0.1.0)

Playable audio profile: either a declarative sequence of synthesized tones or a pre-decoded `AudioBuffer` (for example from `AudioFeedback.decodeAudioData`).

```ts
type SoundProfile = readonly ToneStep[] | AudioBuffer;
```

#### `ToneStep` (interface, named export, type-only import, @since 0.1.0)

Declarative description of a single synthesized oscillator tone within a profile.

Members: `frequency: number`, `duration: number`, `type?: "sawtooth" | "sine" | "square" | "triangle" | undefined`, `delay?: number | undefined`, `gain?: number | undefined`
