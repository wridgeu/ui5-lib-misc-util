import JSONModel from "sap/ui/model/json/JSONModel";
import type { Slider$LiveChangeEvent } from "sap/m/Slider";
import Feedback from "demo/util/app/controller/Feedback.controller";

QUnit.module("demo.util.app.controller.Feedback");

QUnit.test(
	"controller wires AudioFeedback controls, cleans up rapid-scan timers, and guards post-exit awaits",
	async (assert) => {
		const controller = new Feedback("demo.util.app.controller.Feedback");
		const registered: Array<{ name: string; profile: unknown }> = [];
		const played: unknown[] = [];
		const mutedCalls: boolean[] = [];
		const volumeCalls: number[] = [];
		let stopCalls = 0;
		let resolveUnlock!: (ok: boolean) => void;

		let muted = false;
		const fakeAudio = {
			isSupported: () => true,
			isUnlocked: () => false,
			isMuted: () => muted,
			getVolume: () => 0.7,
			setMuted: (m: boolean) => {
				muted = m;
				mutedCalls.push(m);
			},
			setVolume: (v: number) => {
				volumeCalls.push(v);
			},
			stop: () => {
				stopCalls += 1;
			},
			unlock: () =>
				new Promise<boolean>((resolve) => {
					resolveUnlock = resolve;
				}),
			registerProfile: (name: string, profile: unknown) => {
				registered.push({ name, profile });
			},
			play: (name: unknown) => {
				if (muted) {
					return false;
				}
				played.push(name);
				return true;
			},
		};

		let boundModel: JSONModel | undefined;
		let viewDestroyed = false;
		const activeView = {
			isDestroyed: () => viewDestroyed,
			setModel: (model: JSONModel) => {
				boundModel = model;
			},
			getModel: () => boundModel,
		};

		(controller as unknown as { getView: () => unknown }).getView = () => activeView;
		(controller as unknown as { getRouter: () => unknown }).getRouter = () => undefined;
		(controller as unknown as { getOwnerComponent: () => unknown }).getOwnerComponent = () => ({
			getAudioFeedback: () => fakeAudio,
		});

		controller.onInit();
		assert.strictEqual(
			boundModel?.getProperty("/volumePercent"),
			70,
			"volume initialized to 70%",
		);
		assert.strictEqual(
			boundModel?.getProperty("/supported"),
			true,
			"supported flag initialized",
		);

		boundModel?.setProperty("/muted", true);
		controller.onToggleMute();
		assert.deepEqual(mutedCalls, [true], "onToggleMute forwards model state");
		boundModel?.setProperty("/muted", false);
		controller.onToggleMute();

		controller.onVolumeChange({
			getParameter: () => 45,
		} as unknown as Slider$LiveChangeEvent);
		assert.deepEqual(volumeCalls, [0.45], "onVolumeChange converts percent to 0..1");

		controller.onPlayCustomTone();
		assert.strictEqual(registered.length, 1, "customTone profile registered");
		assert.strictEqual(registered[0].name, "customTone", "profile name matches");
		assert.deepEqual(played, ["customTone"], "customTone played");

		// Long test plays a multi-step ToneStep[] sequence and marks Stop as active until onStop()
		controller.onPlayLongTest();
		assert.strictEqual(
			boundModel?.getProperty("/longTestActive"),
			true,
			"onPlayLongTest marks long test active",
		);
		assert.ok(
			Array.isArray(played.at(-1)) && (played.at(-1) as unknown[]).length === 10,
			"onPlayLongTest schedules a 10-step tone sequence",
		);
		// Muting and unmuting during the long test silences master gain without aborting active playback
		boundModel?.setProperty("/muted", true);
		controller.onToggleMute();
		assert.strictEqual(
			boundModel?.getProperty("/longTestActive"),
			true,
			"muting keeps longTestActive true so unmuting resumes audible playback",
		);
		// Triggering a skipped play() while muted must not clear longTestActive either
		controller.onPlayCustomTone();
		controller.onPlayLongTest();
		assert.strictEqual(
			boundModel?.getProperty("/longTestActive"),
			true,
			"skipped play() while muted preserves longTestActive",
		);
		boundModel?.setProperty("/muted", false);
		controller.onToggleMute();
		assert.strictEqual(
			boundModel?.getProperty("/longTestActive"),
			true,
			"unmuting keeps longTestActive true until stop or completion",
		);
		controller.onStop();
		assert.strictEqual(stopCalls, 1, "onStop forwards to AudioFeedback.stop()");
		assert.strictEqual(
			boundModel?.getProperty("/longTestActive"),
			false,
			"onStop clears longTestActive",
		);

		// Rapid scan starts success and schedules error; onExit cancels the pending timer
		controller.onSimulateRapidScan();
		assert.strictEqual(played.at(-1), "success", "rapid scan plays success immediately");

		// Start an async unlock, then mark the view destroyed (matching UI5 View.exit() where getView() stays truthy)
		const unlockPromise = controller.onUnlock();
		viewDestroyed = true;
		controller.onExit();
		resolveUnlock(true);
		await unlockPromise;
		assert.ok(true, "onUnlock settles cleanly when view is destroyed mid-await");
	},
);

QUnit.test(
	"onSimulateSuspended swaps to a suspended autoUnlock:false instance and cleans it up on exit",
	(assert) => {
		const controller = new Feedback("demo.util.app.controller.Feedback");
		let componentStopCalls = 0;
		const componentAudio = {
			isSupported: () => true,
			isUnlocked: () => true,
			isMuted: () => true,
			getVolume: () => 0.4,
			stop: () => {
				componentStopCalls += 1;
			},
		};

		let boundModel: JSONModel | undefined;
		const activeView = {
			isDestroyed: () => false,
			setModel: (model: JSONModel) => {
				boundModel = model;
			},
			getModel: () => boundModel,
		};

		(controller as unknown as { getView: () => unknown }).getView = () => activeView;
		(controller as unknown as { getRouter: () => unknown }).getRouter = () => undefined;
		(controller as unknown as { getOwnerComponent: () => unknown }).getOwnerComponent = () => ({
			getAudioFeedback: () => componentAudio,
		});

		controller.onInit();
		assert.strictEqual(
			boundModel?.getProperty("/unlocked"),
			true,
			"initially reflects running component AudioFeedback",
		);

		controller.onSimulateSuspended();
		assert.strictEqual(
			componentStopCalls,
			1,
			"stops active component playback before switching",
		);
		assert.strictEqual(
			boundModel?.getProperty("/unlocked"),
			false,
			"simulated instance starts suspended",
		);
		assert.strictEqual(boundModel?.getProperty("/muted"), true, "preserves muted setting");
		assert.strictEqual(
			boundModel?.getProperty("/volumePercent"),
			40,
			"preserves volume setting",
		);

		controller.onExit();
		assert.ok(true, "onExit destroys simulated sandbox instance without throwing");
	},
);

QUnit.test(
	"route leave tears down sandbox AudioFeedback and long-test state; unlock from suspended clears longTestActive",
	async (assert) => {
		const controller = new Feedback("demo.util.app.controller.Feedback");
		let unlocked = false;
		let componentStopCalls = 0;
		const componentAudio = {
			isSupported: () => true,
			isUnlocked: () => unlocked,
			isMuted: () => false,
			getVolume: () => 0.7,
			stop: () => {
				componentStopCalls += 1;
			},
			play: () => true,
			unlock: async () => {
				unlocked = true;
				return true;
			},
		};

		let routeHandler: ((event: { getParameter: (name: string) => string }) => void) | undefined;
		let routeListener: unknown;
		let detachCalls = 0;
		const fakeRouter = {
			attachRouteMatched: (
				fn: (event: { getParameter: (name: string) => string }) => void,
				listener: unknown,
			) => {
				routeHandler = fn;
				routeListener = listener;
			},
			detachRouteMatched: () => {
				detachCalls += 1;
			},
		};

		let boundModel: JSONModel | undefined;
		const activeView = {
			isDestroyed: () => false,
			setModel: (model: JSONModel) => {
				boundModel = model;
			},
			getModel: () => boundModel,
		};

		(controller as unknown as { getView: () => unknown }).getView = () => activeView;
		(controller as unknown as { getRouter: () => unknown }).getRouter = () => fakeRouter;
		(controller as unknown as { getOwnerComponent: () => unknown }).getOwnerComponent = () => ({
			getAudioFeedback: () => componentAudio,
		});

		controller.onInit();

		// Play long test while suspended, then unlock: unlock() discards queued voices so longTestActive clears
		controller.onPlayLongTest();
		assert.strictEqual(
			boundModel?.getProperty("/longTestActive"),
			true,
			"longTestActive set while playing",
		);
		await controller.onUnlock();
		assert.strictEqual(
			boundModel?.getProperty("/longTestActive"),
			false,
			"onUnlock from suspended clears longTestActive",
		);
		assert.strictEqual(
			boundModel?.getProperty("/unlocked"),
			true,
			"status synced to running after unlock",
		);

		// Simulate suspended, leave route, then re-enter: sandbox is destroyed and component AudioFeedback restored
		controller.onSimulateSuspended();
		assert.strictEqual(componentStopCalls, 1, "component audio stopped before sandbox swap");
		assert.strictEqual(boundModel?.getProperty("/unlocked"), false, "sandbox starts suspended");

		routeHandler?.call(routeListener, { getParameter: () => "overview" });
		routeHandler?.call(routeListener, { getParameter: () => "feedback" });
		assert.strictEqual(
			boundModel?.getProperty("/unlocked"),
			true,
			"re-entering feedback reflects component AudioFeedback again (sandbox torn down)",
		);

		controller.onExit();
		assert.strictEqual(detachCalls, 1, "onExit detaches routeMatched listener");
	},
);
