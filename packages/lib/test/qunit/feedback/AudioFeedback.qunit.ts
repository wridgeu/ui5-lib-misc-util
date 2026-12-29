import Log from "sap/base/Log";
import AudioFeedback, {
	FeedbackProfile,
	type ToneStep,
} from "ui5/misc/util/feedback/AudioFeedback";

interface ParamCall {
	method: string;
	value?: number;
	time: number;
	timeConstant?: number;
}

class MockAudioParam {
	public value = 1;
	public readonly calls: ParamCall[] = [];
	public setTargetAtTime?: (target: number, startTime: number, timeConstant: number) => void;
	public cancelAndHoldAtTime?: (cancelTime: number) => void;

	constructor(modern = true) {
		if (modern) {
			this.setTargetAtTime = (target: number, startTime: number, timeConstant: number) => {
				this.value = target;
				this.calls.push({
					method: "setTargetAtTime",
					value: target,
					time: startTime,
					timeConstant,
				});
			};
			this.cancelAndHoldAtTime = (cancelTime: number) => {
				this.calls.push({ method: "cancelAndHoldAtTime", time: cancelTime });
			};
		}
	}

	public setValueAtTime(value: number, startTime: number): void {
		this.value = value;
		this.calls.push({ method: "setValueAtTime", value, time: startTime });
	}

	public linearRampToValueAtTime(value: number, endTime: number): void {
		this.value = value;
		this.calls.push({ method: "linearRampToValueAtTime", value, time: endTime });
	}

	public exponentialRampToValueAtTime(value: number, endTime: number): void {
		this.value = value;
		this.calls.push({ method: "exponentialRampToValueAtTime", value, time: endTime });
	}

	public cancelScheduledValues(cancelTime: number): void {
		this.calls.push({ method: "cancelScheduledValues", time: cancelTime });
	}
}

class MockGainNode {
	public readonly gain: MockAudioParam;
	public connectedTo: unknown = null;
	public disconnected = false;

	constructor(modern = true) {
		this.gain = new MockAudioParam(modern);
	}

	public connect(destination: unknown): void {
		this.connectedTo = destination;
	}

	public disconnect(): void {
		this.disconnected = true;
	}
}

class MockOscillatorNode {
	public type: OscillatorType = "sine";
	public readonly frequency = new MockAudioParam();
	private readonly endedListeners: Array<() => void> = [];
	public connectedTo: unknown = null;
	public disconnected = false;
	public startedAt: number | null = null;
	public stoppedAt: number[] = [];

	public addEventListener(type: string, listener: () => void): void {
		if (type === "ended") {
			this.endedListeners.push(listener);
		}
	}

	public connect(destination: unknown): void {
		this.connectedTo = destination;
	}

	public disconnect(): void {
		this.disconnected = true;
	}

	public start(when = 0): void {
		this.startedAt = when;
	}

	public stop(when = 0): void {
		this.stoppedAt.push(when);
	}

	public triggerEnded(): void {
		for (const listener of this.endedListeners.splice(0)) {
			listener();
		}
	}
}

class MockBufferSourceNode {
	public buffer: AudioBuffer | null = null;
	private readonly endedListeners: Array<() => void> = [];
	public connectedTo: unknown = null;
	public disconnected = false;
	public startedAt: number | null = null;
	public stoppedAt: number[] = [];

	public addEventListener(type: string, listener: () => void): void {
		if (type === "ended") {
			this.endedListeners.push(listener);
		}
	}

	public connect(destination: unknown): void {
		this.connectedTo = destination;
	}

	public disconnect(): void {
		this.disconnected = true;
	}

	public start(when = 0): void {
		this.startedAt = when;
	}

	public stop(when = 0): void {
		this.stoppedAt.push(when);
	}

	public triggerEnded(): void {
		for (const listener of this.endedListeners.splice(0)) {
			listener();
		}
	}
}

function createSampleAudioBuffer(durationSec = 0.25): AudioBuffer {
	const sampleRate = 44100;
	return new AudioBuffer({
		length: Math.max(1, Math.round(sampleRate * durationSec)),
		numberOfChannels: 1,
		sampleRate,
	});
}

class MockAudioContext {
	public state: string;
	public currentTime = 1.0;
	public readonly destination = {
		connect() {},
		disconnect() {},
	};
	public readonly gains: MockGainNode[] = [];
	public readonly oscillators: MockOscillatorNode[] = [];
	public readonly bufferSources: MockBufferSourceNode[] = [];
	private readonly stateListeners = new Set<() => void>();
	public resumeCalls = 0;
	public closeCalls = 0;
	public resumeBehavior: "resolve" | "reject" | "stay-suspended" = "resolve";
	public decodeResult: AudioBuffer | Error = createSampleAudioBuffer();
	private readonly modernParams: boolean;

	constructor(initialState = "running", modernParams = true) {
		this.state = initialState;
		this.modernParams = modernParams;
	}

	public addEventListener(
		type: string,
		listener: () => void,
		options?: AddEventListenerOptions,
	): void {
		if (type !== "statechange") {
			return;
		}
		if (options?.signal?.aborted) {
			return;
		}
		this.stateListeners.add(listener);
		options?.signal?.addEventListener(
			"abort",
			() => {
				this.stateListeners.delete(listener);
			},
			{ once: true },
		);
	}

	public setState(nextState: string): void {
		this.state = nextState;
		for (const listener of Array.from(this.stateListeners)) {
			listener();
		}
	}

	public getStateListenerCount(): number {
		return this.stateListeners.size;
	}

	public resume(): Promise<void> {
		this.resumeCalls++;
		if (this.resumeBehavior === "reject") {
			return Promise.reject(new Error("Autoplay blocked"));
		}
		if (this.resumeBehavior === "resolve") {
			this.setState("running");
		}
		return Promise.resolve();
	}

	public close(): Promise<void> {
		this.closeCalls++;
		this.setState("closed");
		return Promise.resolve();
	}

	public createOscillator(): MockOscillatorNode {
		const osc = new MockOscillatorNode();
		this.oscillators.push(osc);
		return osc;
	}

	public createGain(): MockGainNode {
		const gain = new MockGainNode(this.modernParams);
		this.gains.push(gain);
		return gain;
	}

	public createBufferSource(): MockBufferSourceNode {
		const src = new MockBufferSourceNode();
		this.bufferSources.push(src);
		return src;
	}

	public decodeAudioData(_audioData: ArrayBuffer): Promise<AudioBuffer> {
		if (this.decodeResult instanceof Error) {
			return Promise.reject(this.decodeResult);
		}
		return Promise.resolve(this.decodeResult);
	}

	public asNative(): AudioContext {
		return this as unknown as AudioContext;
	}
}

QUnit.module("ui5.misc.util.feedback.AudioFeedback");

QUnit.test("invalid waveforms cannot replace a profile or interrupt a sequence", (assert) => {
	const ctx = new MockAudioContext("running");
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => ctx.asNative(),
	});
	try {
		for (const type of ["custom", "unknown"]) {
			const invalid = [{ frequency: 440, duration: 80, type }] as ToneStep[];
			feedback.registerProfile("invalid", invalid);
			assert.notOk(feedback.hasProfile("invalid"));
			assert.notOk(feedback.play(invalid), type);
		}
		assert.strictEqual(ctx.oscillators.length, 0);
	} finally {
		feedback.destroy();
	}
});

QUnit.test("a failing audio node returns false and leaves playback retryable", (assert) => {
	const ctx = new MockAudioContext("running");
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => ctx.asNative(),
	});
	const create = ctx.createOscillator.bind(ctx);
	ctx.createOscillator = () => {
		throw new DOMException("unavailable", "InvalidStateError");
	};
	try {
		assert.notOk(feedback.play(FeedbackProfile.Success));
		ctx.createOscillator = create;
		assert.ok(feedback.play(FeedbackProfile.Success));
	} finally {
		feedback.destroy();
	}
});

QUnit.test("a throwing context factory cannot reject an automatic unlock", async (assert) => {
	let attempts = 0;
	const feedback = new AudioFeedback({
		autoUnlock: true,
		createAudioContext() {
			attempts++;
			throw new Error("audio unavailable");
		},
	});
	try {
		window.dispatchEvent(new Event("pointerdown"));
		assert.strictEqual(attempts, 1);
		assert.strictEqual(await feedback.unlock(), false);
		assert.strictEqual(await feedback.decodeAudioData(new ArrayBuffer(4)), null);
		assert.notOk(feedback.play(FeedbackProfile.Warning));
		assert.notOk(feedback.isSupported());
		assert.strictEqual(attempts, 1, "unavailable context is cached");
	} finally {
		feedback.destroy();
	}
});

QUnit.test(
	"a factory can destroy its owner without publishing or leaking a context",
	async (assert) => {
		const ctx = new MockAudioContext("running");
		const feedback = new AudioFeedback({
			autoUnlock: false,
			createAudioContext() {
				feedback.destroy();
				return ctx.asNative();
			},
		});
		assert.strictEqual(await feedback.unlock(), false);
		assert.strictEqual(ctx.closeCalls, 1);
	},
);

QUnit.test("nested playback cannot initialize a second context", (assert) => {
	const ctx = new MockAudioContext("running");
	let attempts = 0;
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext() {
			if (++attempts === 1) assert.notOk(feedback.play(FeedbackProfile.Warning));
			return ctx.asNative();
		},
	});
	try {
		assert.ok(feedback.play(FeedbackProfile.Success));
		assert.strictEqual(attempts, 1);
	} finally {
		feedback.destroy();
	}
});

QUnit.test("partial context initialization closes the context", async (assert) => {
	const ctx = new MockAudioContext("running");
	ctx.createGain = () => {
		throw new Error("no gain node");
	};
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => ctx.asNative(),
	});
	try {
		assert.strictEqual(await feedback.unlock(), false);
		assert.strictEqual(ctx.closeCalls, 1);
	} finally {
		feedback.destroy();
	}
});

QUnit.test("delayed tones start silent even when stopped during their lead-in", (assert) => {
	const ctx = new MockAudioContext("running");
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => ctx.asNative(),
	});
	try {
		const start = ctx.currentTime;
		assert.ok(feedback.play([{ frequency: 440, duration: 50, delay: 145, gain: 0.3 }]));
		const gain = (ctx.oscillators[0].connectedTo as MockGainNode).gain;
		ctx.currentTime += 0.14;
		const stopTime = ctx.currentTime;
		feedback.stop();
		assert.ok(
			gain.calls.some(
				(c) => c.method === "setValueAtTime" && c.time === start && (c.value ?? 1) < 0.001,
			),
			"a held gain before the scheduled start must not default to full volume",
		);
		assert.ok(
			gain.calls.some(
				(c) =>
					(c.method === "cancelAndHoldAtTime" || c.method === "cancelScheduledValues") &&
					c.time === stopTime,
			),
			"stopping during the lead-in cancels the future ramp at the current time",
		);
	} finally {
		feedback.destroy();
	}
});

QUnit.test("creates AudioContext lazily on first play or unlock", (assert) => {
	let factoryCalls = 0;
	const mockCtx = new MockAudioContext("running");
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => {
			factoryCalls++;
			return mockCtx.asNative();
		},
	});

	assert.strictEqual(factoryCalls, 0, "constructor does not create AudioContext eagerly");
	assert.strictEqual(feedback.isSupported(), true, "isSupported() is true");
	assert.strictEqual(feedback.isUnlocked(), false, "isUnlocked() is false before creation");

	assert.strictEqual(feedback.play(FeedbackProfile.Success), true, "first play schedules audio");
	assert.strictEqual(factoryCalls, 1, "factory invoked once on first play");
	assert.strictEqual(feedback.isUnlocked(), true, "isUnlocked() becomes true when running");

	feedback.play(FeedbackProfile.Error);
	assert.strictEqual(factoryCalls, 1, "subsequent plays reuse the same AudioContext");

	feedback.destroy();
});

QUnit.test("built-in profiles schedule expected oscillators and click-free envelopes", (assert) => {
	const mockCtx = new MockAudioContext("running");
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => mockCtx.asNative(),
	});

	const expectedCounts: Record<FeedbackProfile, number> = {
		[FeedbackProfile.Success]: 2,
		[FeedbackProfile.Error]: 2,
		[FeedbackProfile.Warning]: 2,
		[FeedbackProfile.Complete]: 3,
	};

	for (const [profile, count] of Object.entries(expectedCounts)) {
		const before = mockCtx.oscillators.length;
		assert.strictEqual(feedback.play(profile), true, `${profile} scheduled`);
		const created = mockCtx.oscillators.slice(before);
		assert.strictEqual(created.length, count, `${profile} created ${count} oscillators`);

		for (const osc of created) {
			const gainNode = osc.connectedTo as MockGainNode;
			assert.ok(gainNode instanceof MockGainNode, "oscillator routes into per-tone GainNode");
			const expRamps = gainNode.gain.calls.filter(
				(c) => c.method === "exponentialRampToValueAtTime",
			);
			assert.strictEqual(expRamps.length, 1, "each tone has an exponential release ramp");
			assert.ok(
				(expRamps[0]?.value ?? 0) > 0,
				"exponential ramp target is strictly positive (never 0)",
			);
		}
	}

	feedback.destroy();
});

QUnit.test("ToneStep with gain: 0 produces silence with zero node allocation", (assert) => {
	const mockCtx = new MockAudioContext("running");
	const feedback = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => mockCtx.asNative(),
	});

	assert.strictEqual(
		feedback.play([
			{ frequency: 440, duration: 80, gain: 0 },
			{ frequency: 880, duration: 80, gain: 0.4 },
		]),
		true,
		"mixed sequence with a silent step schedules",
	);
	assert.strictEqual(
		mockCtx.oscillators.length,
		1,
		"gain: 0 step skipped without allocating an oscillator",
	);

	feedback.destroy();
});

QUnit.test(
	"registers custom ToneStep profiles, overrides built-ins, rejects invalid input, and logs warnings",
	(assert) => {
		const beforeLogs = Log.getLogEntries().length;
		const mockCtx = new MockAudioContext("running");
		const feedback = new AudioFeedback({
			autoUnlock: false,
			minInterval: -50,
			profiles: {
				hazmat: [{ frequency: 440, duration: 100, type: "sawtooth", gain: 0.35 }],
			},
			createAudioContext: () => mockCtx.asNative(),
		});

		const getWarnings = () =>
			Log.getLogEntries()
				.slice(beforeLogs)
				.filter(
					(e) =>
						e.component === "ui5.misc.util.feedback.AudioFeedback" &&
						e.level === Log.Level.WARNING,
				)
				.map((e) => e.message);

		assert.ok(
			getWarnings().some((w) => w.includes("Invalid minInterval")),
			"invalid negative minInterval logs a warning",
		);
		assert.strictEqual(feedback.hasProfile("hazmat"), true, "constructor profile registered");
		assert.strictEqual(feedback.play("hazmat"), true, "custom profile plays");
		assert.strictEqual(mockCtx.oscillators.length, 1, "1 oscillator scheduled");
		assert.strictEqual(mockCtx.oscillators[0].type, "sawtooth", "waveform preserved");

		// Override built-in
		feedback.registerProfile(FeedbackProfile.Success, [{ frequency: 1000, duration: 50 }]);
		const beforeOverride = mockCtx.oscillators.length;
		feedback.play(FeedbackProfile.Success);
		assert.strictEqual(
			mockCtx.oscillators.length - beforeOverride,
			1,
			"overridden built-in uses new 1-step definition",
		);

		// Invalid inputs
		assert.strictEqual(feedback.play("does-not-exist"), false, "unknown profile returns false");
		assert.strictEqual(feedback.play([]), false, "empty ToneStep[] returns false");
		assert.strictEqual(
			feedback.play([{ frequency: -100, duration: 50 }]),
			false,
			"negative frequency rejected",
		);
		assert.strictEqual(
			feedback.play([{ frequency: 440, duration: 0 }]),
			false,
			"zero duration rejected",
		);
		assert.strictEqual(
			feedback.play([{ frequency: 440, duration: 50, gain: 2 }]),
			false,
			"gain > 1 rejected",
		);
		assert.ok(
			getWarnings().some((w) =>
				w.includes('Unknown audio feedback profile "does-not-exist"'),
			),
			"unknown profile logs a warning",
		);

		feedback.registerProfile("", [{ frequency: 440, duration: 50 }]);
		assert.strictEqual(feedback.hasProfile(""), false, "empty profile name rejected");

		feedback.destroy();
	},
);

QUnit.test(
	"decodes ArrayBuffer, plays AudioBuffer profiles, preempts cleanly, and disconnects on ended",
	async (assert) => {
		const mockCtx = new MockAudioContext("running");
		const sampleBuffer = createSampleAudioBuffer(0.3);
		mockCtx.decodeResult = sampleBuffer;

		const feedback = new AudioFeedback({
			autoUnlock: false,
			createAudioContext: () => mockCtx.asNative(),
		});

		const decoded = await feedback.decodeAudioData(new ArrayBuffer(16));
		assert.strictEqual(
			decoded,
			sampleBuffer,
			"decodeAudioData resolves with decoded AudioBuffer",
		);

		feedback.registerProfile("chime", decoded!);
		assert.strictEqual(feedback.play("chime"), true, "AudioBuffer profile plays");
		assert.strictEqual(mockCtx.bufferSources.length, 1, "1 AudioBufferSourceNode created");
		const src = mockCtx.bufferSources[0];
		assert.strictEqual(src.buffer, sampleBuffer, "buffer attached to source");

		// Preempt active AudioBufferSourceNode with a new profile
		feedback.play(FeedbackProfile.Error);
		assert.strictEqual(src.stoppedAt.length, 1, "preempted buffer source received stop()");
		src.triggerEnded();
		assert.strictEqual(src.disconnected, true, "buffer source disconnected on ended");
		assert.strictEqual(
			(src.connectedTo as MockGainNode).disconnected,
			true,
			"buffer gain node disconnected on ended",
		);

		// Empty buffer and decode error return null without throwing
		assert.strictEqual(
			await feedback.decodeAudioData(new ArrayBuffer(0)),
			null,
			"empty ArrayBuffer returns null",
		);
		mockCtx.decodeResult = new Error("corrupt audio");
		assert.strictEqual(
			await feedback.decodeAudioData(new ArrayBuffer(8)),
			null,
			"decode failure returns null gracefully",
		);

		feedback.destroy();
	},
);

QUnit.test(
	"mute and volume use setValueAtTime initially and setTargetAtTime smoothly afterward",
	(assert) => {
		const mockCtx = new MockAudioContext("running", true);
		const feedback = new AudioFeedback({
			autoUnlock: false,
			volume: 0.5,
			createAudioContext: () => mockCtx.asNative(),
		});

		assert.strictEqual(feedback.getVolume(), 0.5, "initial volume applied");
		feedback.play(FeedbackProfile.Success);
		const masterGain = mockCtx.gains[0];
		assert.strictEqual(
			masterGain.gain.calls[0]?.method,
			"setValueAtTime",
			"initial master gain applies immediately via setValueAtTime",
		);

		feedback.setVolume(1.8);
		assert.strictEqual(feedback.getVolume(), 1, "volume clamped to 1");
		assert.strictEqual(
			masterGain.gain.calls.at(-1)?.method,
			"setTargetAtTime",
			"runtime volume change smooths via setTargetAtTime",
		);
		assert.strictEqual(
			masterGain.gain.calls.at(-1)?.timeConstant,
			0.005,
			"uses 5ms smoothing time constant",
		);

		feedback.setVolume(-0.4);
		assert.strictEqual(feedback.getVolume(), 0, "volume clamped to 0");
		feedback.setVolume(Number.NaN);
		assert.strictEqual(feedback.getVolume(), 0, "NaN volume ignored");

		feedback.setVolume(0.8);
		const activeOscs = mockCtx.oscillators.slice();
		const stopCountsBeforeMute = activeOscs.map((osc) => osc.stoppedAt.length);
		feedback.setMuted(true);
		assert.strictEqual(feedback.isMuted(), true, "muted state updated");
		assert.strictEqual(
			masterGain.gain.calls.at(-1)?.value,
			0,
			"master gain set to 0 when muted",
		);
		assert.deepEqual(
			activeOscs.map((osc) => osc.stoppedAt.length),
			stopCountsBeforeMute,
			"muting silences master gain without stopping active voices",
		);
		assert.strictEqual(
			feedback.play(FeedbackProfile.Error),
			false,
			"play() returns false when muted",
		);

		feedback.setMuted(false);
		assert.strictEqual(
			masterGain.gain.calls.at(-1)?.value,
			0.8,
			"unmuting restores configured volume for active playback",
		);

		// Changing volume while muted keeps masterGain at 0 until unmuted
		feedback.setMuted(true);
		feedback.setVolume(0.2);
		assert.strictEqual(
			masterGain.gain.calls.at(-1)?.value,
			0,
			"master gain stays 0 when setVolume() is called while muted",
		);
		feedback.setMuted(false);
		assert.strictEqual(
			masterGain.gain.calls.at(-1)?.value,
			0.2,
			"unmuting applies volume updated while muted",
		);

		feedback.destroy();
	},
);

QUnit.test(
	"rapid-scan replace uses cancelAndHoldAtTime when available and falls back to anchored ramp",
	(assert) => {
		// Modern path: cancelAndHoldAtTime
		const modernCtx = new MockAudioContext("running", true);
		const modernFb = new AudioFeedback({
			autoUnlock: false,
			createAudioContext: () => modernCtx.asNative(),
		});

		modernFb.play(FeedbackProfile.Success);
		const modernOscs = modernCtx.oscillators.slice();
		modernFb.play(FeedbackProfile.Error);
		for (const osc of modernOscs) {
			assert.strictEqual(
				osc.stoppedAt.length,
				2,
				"previous oscillator received early stop()",
			);
			const envGain = osc.connectedTo as MockGainNode;
			const tail = envGain.gain.calls.slice(-2);
			assert.strictEqual(tail[0]?.method, "cancelAndHoldAtTime", "uses cancelAndHoldAtTime");
			assert.strictEqual(tail[1]?.method, "linearRampToValueAtTime", "ramps down smoothly");
			assert.strictEqual(tail[1]?.time, modernCtx.currentTime + 0.008, "ends at now + 8ms");
			osc.triggerEnded();
			assert.strictEqual(osc.disconnected, true, "oscillator disconnected on ended");
			assert.strictEqual(envGain.disconnected, true, "per-tone gain disconnected on ended");
		}
		modernFb.stop();
		modernFb.destroy();
		modernFb.stop();

		// Legacy fallback path: cancelScheduledValues + setValueAtTime anchor
		const legacyCtx = new MockAudioContext("running", false);
		const legacyFb = new AudioFeedback({
			autoUnlock: false,
			createAudioContext: () => legacyCtx.asNative(),
		});
		legacyFb.play(FeedbackProfile.Success);
		const legacyOscs = legacyCtx.oscillators.slice();
		legacyFb.play(FeedbackProfile.Error);
		for (const osc of legacyOscs) {
			const envGain = osc.connectedTo as MockGainNode;
			const tail = envGain.gain.calls.slice(-3);
			assert.strictEqual(
				tail[0]?.method,
				"cancelScheduledValues",
				"fallback cancels scheduled",
			);
			assert.strictEqual(tail[1]?.method, "setValueAtTime", "fallback anchors current value");
			assert.strictEqual(tail[2]?.method, "linearRampToValueAtTime", "fallback ramps down");
		}
		legacyFb.destroy();
	},
);

QUnit.test(
	"minInterval throttles repeated identical profiles but never blocks state switches or force",
	(assert) => {
		const mockCtx = new MockAudioContext("running");
		const feedback = new AudioFeedback({
			autoUnlock: false,
			minInterval: 500,
			createAudioContext: () => mockCtx.asNative(),
		});

		assert.strictEqual(feedback.play(FeedbackProfile.Success), true, "first success plays");
		assert.strictEqual(
			feedback.play(FeedbackProfile.Success),
			false,
			"immediate duplicate success is throttled",
		);
		assert.strictEqual(
			feedback.play(FeedbackProfile.Success, { force: true }),
			true,
			"force: true bypasses minInterval",
		);
		assert.strictEqual(
			feedback.play(FeedbackProfile.Error),
			true,
			"switching from success to error preempts immediately",
		);
		assert.strictEqual(
			feedback.play(FeedbackProfile.Success),
			true,
			"switching from error back to success preempts immediately",
		);

		const realNow = globalThis.performance.now.bind(globalThis.performance);
		try {
			globalThis.performance.now = () => realNow() + 600;
			assert.strictEqual(
				feedback.play(FeedbackProfile.Success),
				true,
				"identical profile replays once minInterval has elapsed",
			);
		} finally {
			globalThis.performance.now = realNow;
		}

		feedback.destroy();
	},
);

QUnit.test(
	"autoUnlock retries after failure, re-arms on Safari interrupted statechange, and discards stale suspended voices",
	async (assert) => {
		const mockCtx = new MockAudioContext("suspended");
		mockCtx.resumeBehavior = "reject";
		const feedback = new AudioFeedback({
			autoUnlock: true,
			createAudioContext: () => mockCtx.asNative(),
		});

		// Playing while suspended queues oscillators, then unlock() discards stale voices before resume
		feedback.play(FeedbackProfile.Warning);
		const staleOscs = mockCtx.oscillators.slice();
		assert.strictEqual(staleOscs.length, 2, "warning scheduled while suspended");

		window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
		await Promise.resolve();
		await Promise.resolve();
		assert.strictEqual(feedback.isUnlocked(), false, "still locked after rejected resume");
		assert.strictEqual(
			staleOscs[0].disconnected,
			true,
			"stale suspended voice discarded on unlock attempt",
		);

		// Second gesture unlocks cleanly
		mockCtx.resumeBehavior = "resolve";
		window.dispatchEvent(new Event("pointerdown"));
		await Promise.resolve();
		await Promise.resolve();
		assert.strictEqual(feedback.isUnlocked(), true, "unlocked on second gesture");

		// Safari transitions to "interrupted" -> statechange re-arms window unlock listeners
		const resumeBeforeInterrupt = mockCtx.resumeCalls;
		mockCtx.setState("interrupted");
		assert.strictEqual(feedback.isUnlocked(), false, "locked while interrupted");
		window.dispatchEvent(new Event("touchend"));
		await Promise.resolve();
		await Promise.resolve();
		assert.strictEqual(
			mockCtx.resumeCalls,
			resumeBeforeInterrupt + 1,
			"re-armed gesture listener resumed context after interruption",
		);
		assert.strictEqual(feedback.isUnlocked(), true, "recovered to running");

		// Destroy aborts the statechange listener
		feedback.destroy();
		assert.strictEqual(
			mockCtx.getStateListenerCount(),
			0,
			"statechange listener aborted on destroy",
		);
	},
);

QUnit.test(
	"decodeAudioData returns null if destroyed while decoding is in flight",
	async (assert) => {
		let resolveDecode!: (buf: AudioBuffer) => void;
		const mockCtx = new MockAudioContext("running");
		mockCtx.decodeAudioData = () =>
			new Promise<AudioBuffer>((resolve) => {
				resolveDecode = resolve;
			});

		const feedback = new AudioFeedback({
			autoUnlock: false,
			createAudioContext: () => mockCtx.asNative(),
		});

		const pending = feedback.decodeAudioData(new ArrayBuffer(16));
		feedback.destroy();
		resolveDecode(createSampleAudioBuffer(0.2));

		assert.strictEqual(await pending, null, "resolves null when destroyed mid-decode");
	},
);

QUnit.test("handles unsupported environments and destroy() teardown safely", async (assert) => {
	const unsupported = new AudioFeedback({
		autoUnlock: false,
		createAudioContext: () => null,
	});
	assert.strictEqual(
		unsupported.play(FeedbackProfile.Success),
		false,
		"unsupported returns false",
	);
	assert.strictEqual(
		unsupported.isSupported(),
		false,
		"isSupported() reflects unavailable context",
	);
	assert.strictEqual(await unsupported.unlock(), false, "unlock() resolves false");
	unsupported.destroy();

	const mockCtx = new MockAudioContext("suspended");
	const feedback = new AudioFeedback({
		autoUnlock: true,
		createAudioContext: () => mockCtx.asNative(),
	});
	feedback.play(FeedbackProfile.Complete);
	feedback.destroy();

	assert.strictEqual(feedback.isDestroyed(), true, "isDestroyed() is true");
	assert.strictEqual(mockCtx.closeCalls, 1, "AudioContext.close() called once");
	assert.strictEqual(
		feedback.play(FeedbackProfile.Success),
		false,
		"play() no-ops after destroy",
	);
	assert.strictEqual(await feedback.unlock(), false, "unlock() no-ops after destroy");
	assert.strictEqual(
		await feedback.decodeAudioData(new ArrayBuffer(8)),
		null,
		"decodeAudioData() returns null after destroy",
	);
});

QUnit.test(
	"real browser AudioContext smoke test schedules all built-in profiles without throwing",
	(assert) => {
		const feedback = new AudioFeedback({ autoUnlock: false });
		if (!feedback.isSupported()) {
			assert.ok(true, "Web Audio API unavailable in this environment; skipped");
			feedback.destroy();
			return;
		}

		assert.strictEqual(feedback.play(FeedbackProfile.Success), true, "real success scheduled");
		assert.strictEqual(feedback.play(FeedbackProfile.Error), true, "real error scheduled");
		assert.strictEqual(feedback.play(FeedbackProfile.Warning), true, "real warning scheduled");
		assert.strictEqual(
			feedback.play(FeedbackProfile.Complete),
			true,
			"real complete scheduled",
		);
		feedback.stop();
		feedback.destroy();
		assert.strictEqual(feedback.isDestroyed(), true, "destroyed cleanly");
	},
);
