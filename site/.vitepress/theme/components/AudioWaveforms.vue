<script setup lang="ts">
/**
 * Interactive Web Audio oscillator waveform comparison for the VitePress `feedback` guide.
 *
 * Uses the browser's native Web Audio API directly (rather than importing `AudioFeedback` from
 * `packages/lib`, which depends on UI5's `sap/base/Log` runtime) while mirroring its click-free
 * attack/release envelope and monophonic voice replacement.
 */
import { inBrowser } from "vitepress";
import { onMounted, onUnmounted, ref } from "vue";

type PreviewWaveform = "sine" | "triangle" | "sawtooth" | "square";

interface WaveformCard {
	type: PreviewWaveform;
	badge: string;
	tone: "neutral" | "positive" | "warning" | "negative";
	caption: string;
	previewGain: number;
	path: string;
}

interface LegacyAudioWindow extends Window {
	AudioContext?: typeof AudioContext;
	webkitAudioContext?: typeof AudioContext;
}

const PREVIEW_FREQ_HZ = 440;
const PREVIEW_DURATION_S = 0.32;
const ATTACK_S = 0.006;
const RELEASE_S = 0.015;
const REPLACE_FADE_S = 0.008;
const MIN_GAIN = 0.0001;

/** Builds an SVG polyline path for two full sine cycles across `[xStart, xStart + width]`. */
function buildSinePath(xStart: number, width: number, cy: number, amplitude: number): string {
	const steps = 64;
	const parts: string[] = [];
	for (let i = 0; i <= steps; i += 1) {
		const t = i / steps;
		const x = xStart + t * width;
		const y = cy - Math.sin(t * Math.PI * 4) * amplitude;
		parts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
	}
	return parts.join(" ");
}

const WAVEFORMS: WaveformCard[] = [
	{
		type: "sine",
		badge: "Pure fundamental",
		tone: "neutral",
		caption: "Softest; can get masked in noisy warehouse halls",
		previewGain: 0.32,
		path: buildSinePath(24, 312, 52, 34),
	},
	{
		type: "triangle",
		badge: "Recommended",
		tone: "positive",
		caption: "Odd harmonics, rolls off quickly; warm yet clear",
		previewGain: 0.34,
		path: "M 24 52 L 63 18 L 141 86 L 180 52 L 219 18 L 297 86 L 336 52",
	},
	{
		type: "sawtooth",
		badge: "Errors (lower gain)",
		tone: "warning",
		caption: "All harmonics, buzzy; cuts through conveyor noise",
		previewGain: 0.2,
		path: "M 24 52 L 102 18 L 102 86 L 258 18 L 258 86 L 336 52",
	},
	{
		type: "square",
		badge: "High fatigue",
		tone: "negative",
		caption: "Strong odd harmonics, harshest; avoid for frequent scans",
		previewGain: 0.18,
		path: "M 24 18 L 102 18 L 102 86 L 180 86 L 180 18 L 258 18 L 258 86 L 336 86",
	},
];

const canPlayAudio = ref(false);
const activeType = ref<PreviewWaveform | null>(null);

let audioCtx: AudioContext | null = null;
let activeOsc: OscillatorNode | null = null;
let activeGain: GainNode | null = null;
let playToken = 0;

/** Resolves the browser's native `AudioContext` constructor (with `webkitAudioContext` fallback). */
function getAudioContextCtor(): typeof AudioContext | null {
	if (!inBrowser) return null;
	const win = window as LegacyAudioWindow;
	return typeof win.AudioContext === "function"
		? win.AudioContext
		: typeof win.webkitAudioContext === "function"
			? win.webkitAudioContext
			: null;
}

/** Disconnects an `AudioNode`, ignoring errors if it was already detached or torn down. */
function safeDisconnect(node: AudioNode): void {
	try {
		node.disconnect();
	} catch {
		// Ignore if already disconnected.
	}
}

/**
 * Stops the currently playing preview voice.
 *
 * When `immediate` is `false`, ramps gain down over `REPLACE_FADE_S` (using `cancelAndHoldAtTime`
 * when available) to avoid clicks during rapid waveform switching; when `true` (unmount / error
 * recovery), stops and disconnects immediately.
 */
function stopActiveVoice(immediate = false): void {
	const osc = activeOsc;
	const gain = activeGain;
	const ctx = audioCtx;
	activeOsc = null;
	activeGain = null;
	activeType.value = null;

	if (!osc || !gain) return;

	if (immediate || !ctx || ctx.state === "closed") {
		try {
			osc.stop();
		} catch {
			// Ignore if already stopped.
		}
		safeDisconnect(osc);
		safeDisconnect(gain);
		return;
	}

	try {
		const now = ctx.currentTime;
		const param = gain.gain;
		if (typeof param.cancelAndHoldAtTime === "function") {
			param.cancelAndHoldAtTime(now);
		} else {
			param.cancelScheduledValues(now);
			param.setValueAtTime(Math.max(param.value, MIN_GAIN), now);
		}
		param.linearRampToValueAtTime(MIN_GAIN, now + REPLACE_FADE_S);
		osc.stop(now + REPLACE_FADE_S + 0.002);
	} catch {
		safeDisconnect(osc);
		safeDisconnect(gain);
	}
}

/** Lazily creates (or recreates after `"closed"`) the component's `AudioContext`. */
function ensureAudioContext(): AudioContext | null {
	if (audioCtx && audioCtx.state === "closed") {
		audioCtx = null;
	}
	if (!audioCtx) {
		const Ctor = getAudioContextCtor();
		if (!Ctor) return null;
		try {
			audioCtx = new Ctor();
		} catch {
			return null;
		}
	}
	return audioCtx;
}

/**
 * Synthesizes a 440 Hz click-free preview of the selected waveform.
 *
 * Guards async `ctx.resume()` with a monotonic `playToken` so rapid clicks or route unmounts
 * never schedule audio on a superseded or closed context.
 */
async function playWaveform(card: WaveformCard): Promise<void> {
	const token = ++playToken;
	const ctx = ensureAudioContext();
	if (!ctx) return;

	if (ctx.state !== "running") {
		try {
			await ctx.resume();
		} catch {
			return;
		}
	}

	// Bail out if superseded by a newer click, unmounted, or still suspended/interrupted.
	if (token !== playToken || ctx !== audioCtx || ctx.state !== "running") {
		return;
	}

	stopActiveVoice(false);

	try {
		const now = ctx.currentTime;
		const end = now + PREVIEW_DURATION_S;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();

		osc.type = card.type;
		osc.frequency.setValueAtTime(PREVIEW_FREQ_HZ, now);

		gain.gain.setValueAtTime(MIN_GAIN, now);
		gain.gain.linearRampToValueAtTime(card.previewGain, now + ATTACK_S);
		gain.gain.setValueAtTime(card.previewGain, end - RELEASE_S);
		gain.gain.exponentialRampToValueAtTime(MIN_GAIN, end);

		activeOsc = osc;
		activeGain = gain;
		osc.connect(gain);
		gain.connect(ctx.destination);
		activeType.value = card.type;

		osc.addEventListener(
			"ended",
			() => {
				safeDisconnect(osc);
				safeDisconnect(gain);
				if (activeOsc === osc) {
					activeOsc = null;
					activeGain = null;
					activeType.value = null;
				}
			},
			{ once: true },
		);

		osc.start(now);
		osc.stop(end + 0.01);
	} catch {
		stopActiveVoice(true);
	}
}

onMounted(() => {
	canPlayAudio.value = getAudioContextCtor() !== null;
});

onUnmounted(() => {
	playToken += 1;
	stopActiveVoice(true);
	if (audioCtx) {
		const ctx = audioCtx;
		audioCtx = null;
		if (typeof ctx.close === "function") {
			void Promise.resolve(ctx.close()).catch(() => {});
		}
	}
});
</script>

<template>
	<figure class="sdk-wf-grid" aria-label="Web Audio oscillator waveforms">
		<div
			v-for="card in WAVEFORMS"
			:key="card.type"
			class="sdk-wf-card"
			:class="{ 'sdk-wf-card--active': activeType === card.type }"
		>
			<div class="sdk-wf-head">
				<div class="sdk-wf-title">
					<code class="sdk-wf-name">{{ card.type }}</code>
					<span class="sdk-wf-badge" :class="`sdk-wf-badge--${card.tone}`">{{
						card.badge
					}}</span>
				</div>
				<button
					v-if="canPlayAudio"
					type="button"
					class="sdk-wf-play"
					:aria-label="`Play ${card.type} waveform preview at ${PREVIEW_FREQ_HZ} Hz`"
					@click="playWaveform(card)"
				>
					<svg
						v-if="activeType === card.type"
						class="sdk-wf-play-icon"
						width="11"
						height="11"
						viewBox="0 0 12 12"
						fill="none"
						stroke="currentColor"
						stroke-width="1.6"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<path d="M2 7.5V4.5M5 9.5V2.5M8 8V4M10.5 6.5V5.5" />
					</svg>
					<svg
						v-else
						class="sdk-wf-play-icon"
						width="10"
						height="10"
						viewBox="0 0 12 12"
						fill="currentColor"
						aria-hidden="true"
					>
						<polygon points="3,1.5 10.5,6 3,10.5" />
					</svg>
					<span>{{ activeType === card.type ? "Playing" : "440 Hz" }}</span>
				</button>
			</div>

			<svg
				class="sdk-wf-svg"
				viewBox="0 0 360 104"
				role="img"
				:aria-label="`${card.type} waveform`"
			>
				<line x1="24" y1="18" x2="336" y2="18" class="sdk-wf-gridline" />
				<line x1="24" y1="52" x2="336" y2="52" class="sdk-wf-zero" />
				<line x1="24" y1="86" x2="336" y2="86" class="sdk-wf-gridline" />
				<text x="18" y="21" text-anchor="end" class="sdk-wf-axis" aria-hidden="true">
					+1
				</text>
				<text x="18" y="55" text-anchor="end" class="sdk-wf-axis" aria-hidden="true">
					0
				</text>
				<text x="18" y="89" text-anchor="end" class="sdk-wf-axis" aria-hidden="true">
					-1
				</text>
				<path :d="card.path" class="sdk-wf-curve" :class="`sdk-wf-curve--${card.tone}`" />
			</svg>

			<p class="sdk-wf-caption">{{ card.caption }}</p>
		</div>
	</figure>
</template>

<style scoped>
.sdk-wf-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.85rem;
	margin: 1.25rem 0;
	padding: 0;
}

@media (max-width: 680px) {
	.sdk-wf-grid {
		grid-template-columns: minmax(0, 1fr);
	}
}

.sdk-wf-card {
	display: flex;
	flex-direction: column;
	gap: 0.45rem;
	padding: 0.85rem 0.95rem;
	border: 1px solid var(--vp-c-border);
	border-radius: 10px;
	background: var(--vp-c-bg-soft);
	transition:
		border-color 0.15s ease,
		box-shadow 0.15s ease;
}

.sdk-wf-card--active {
	border-color: var(--vp-c-brand-1);
	box-shadow: 0 0 0 2px var(--vp-c-brand-soft);
}

.sdk-wf-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	flex-wrap: wrap;
}

.sdk-wf-title {
	display: flex;
	align-items: center;
	gap: 0.45rem;
	flex-wrap: wrap;
}

.sdk-wf-name {
	font-family: var(--vp-font-family-mono);
	font-size: 0.9rem;
	font-weight: 700;
	color: var(--vp-c-text-1);
	background: transparent;
	padding: 0;
}

.sdk-wf-badge {
	display: inline-flex;
	align-items: center;
	padding: 0.08rem 0.5rem;
	border-radius: 999px;
	font-size: 0.7rem;
	font-weight: 600;
	line-height: 1.4;
	border: 1px solid var(--vp-c-border);
	background: var(--vp-c-bg);
	color: var(--vp-c-text-2);
}

.sdk-wf-badge--positive {
	color: var(--ui5-badge-since);
	border-color: var(--ui5-badge-since);
}

.sdk-wf-badge--warning {
	color: var(--ui5-badge-warning);
	border-color: var(--ui5-badge-warning-border);
}

.sdk-wf-badge--negative {
	color: var(--ui5-badge-deprecated);
	border-color: var(--ui5-badge-deprecated);
}

.sdk-wf-play {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 0.3rem;
	min-width: 5.1rem;
	min-height: 28px;
	padding: 0.2rem 0.55rem;
	border: 1px solid var(--vp-c-border);
	border-radius: 6px;
	background: var(--vp-c-bg);
	color: var(--vp-c-text-1);
	font-size: 0.75rem;
	font-weight: 600;
	line-height: 1.3;
	white-space: nowrap;
	cursor: pointer;
	transition:
		border-color 0.15s ease,
		color 0.15s ease,
		background-color 0.15s ease;
}

.sdk-wf-play:hover,
.sdk-wf-play:focus-visible {
	border-color: var(--ui5-wf-play-hover);
	color: var(--ui5-wf-play-hover);
	background: var(--vp-c-brand-soft);
}

.sdk-wf-play:focus-visible {
	outline: 2px solid var(--vp-c-brand-1);
	outline-offset: 2px;
}

.sdk-wf-play-icon {
	flex-shrink: 0;
}

.sdk-wf-svg {
	display: block;
	width: 100%;
	height: auto;
	border-radius: 6px;
	background: var(--vp-c-bg);
	border: 1px solid var(--vp-c-border);
}

.sdk-wf-gridline {
	stroke: var(--vp-c-border);
	stroke-width: 1;
	stroke-dasharray: 3 3;
	opacity: 0.7;
}

.sdk-wf-zero {
	stroke: var(--vp-c-text-2);
	stroke-width: 1.1;
	stroke-dasharray: 4 4;
	opacity: 0.6;
}

.sdk-wf-axis {
	font-family: var(--vp-font-family-mono);
	font-size: 9px;
	font-weight: 600;
	fill: var(--vp-c-text-2);
}

.sdk-wf-curve {
	fill: none;
	stroke-width: 2.5;
	stroke-linecap: round;
	stroke-linejoin: round;
}

.sdk-wf-curve--neutral {
	stroke: var(--vp-c-brand-1);
}

.sdk-wf-curve--positive {
	stroke: var(--ui5-badge-since);
}

.sdk-wf-curve--warning {
	stroke: var(--ui5-badge-warning-border);
}

.sdk-wf-curve--negative {
	stroke: var(--ui5-badge-deprecated);
}

@media (forced-colors: active) {
	.sdk-wf-play:focus-visible {
		outline-color: Highlight;
	}

	.sdk-wf-axis {
		fill: CanvasText;
	}

	.sdk-wf-gridline,
	.sdk-wf-zero {
		stroke: GrayText;
	}

	.sdk-wf-curve {
		stroke: CanvasText;
	}

	.sdk-wf-card--active .sdk-wf-curve {
		stroke: Highlight;
	}
}

.sdk-wf-card .sdk-wf-caption {
	margin: 0;
	font-size: 0.8rem;
	line-height: 1.4;
	color: var(--vp-c-text-2);
}
</style>
