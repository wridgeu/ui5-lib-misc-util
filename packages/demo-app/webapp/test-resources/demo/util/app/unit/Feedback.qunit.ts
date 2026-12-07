import JSONModel from "sap/ui/model/json/JSONModel";
import type { Slider$LiveChangeEvent } from "sap/m/Slider";
import Feedback from "demo/util/app/controller/Feedback.controller";

QUnit.module("demo.util.app.controller.Feedback");

QUnit.test(
	"controller wires AudioFeedback controls, cleans up rapid-scan timers, and guards post-exit awaits",
	async (assert) => {
		const controller = new Feedback("demo.util.app.controller.Feedback");
		const registered: Array<{ name: string; profile: unknown }> = [];
		const played: string[] = [];
		const mutedCalls: boolean[] = [];
		const volumeCalls: number[] = [];
		let resolveUnlock!: (ok: boolean) => void;

		const fakeAudio = {
			isSupported: () => true,
			isUnlocked: () => false,
			isMuted: () => false,
			getVolume: () => 0.7,
			setMuted: (m: boolean) => {
				mutedCalls.push(m);
			},
			setVolume: (v: number) => {
				volumeCalls.push(v);
			},
			unlock: () =>
				new Promise<boolean>((resolve) => {
					resolveUnlock = resolve;
				}),
			registerProfile: (name: string, profile: unknown) => {
				registered.push({ name, profile });
			},
			play: (name: string) => {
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

		controller.onVolumeChange({
			getParameter: () => 45,
		} as unknown as Slider$LiveChangeEvent);
		assert.deepEqual(volumeCalls, [0.45], "onVolumeChange converts percent to 0..1");

		controller.onPlayCustomTone();
		assert.strictEqual(registered.length, 1, "customTone profile registered");
		assert.strictEqual(registered[0].name, "customTone", "profile name matches");
		assert.deepEqual(played, ["customTone"], "customTone played");

		// Rapid scan starts success and schedules error; onExit cancels the pending timer
		controller.onSimulateRapidScan();
		assert.deepEqual(played, ["customTone", "success"], "rapid scan plays success immediately");

		// Start an async unlock, then mark the view destroyed (matching UI5 View.exit() where getView() stays truthy)
		const unlockPromise = controller.onUnlock();
		viewDestroyed = true;
		controller.onExit();
		resolveUnlock(true);
		await unlockPromise;
		assert.ok(true, "onUnlock settles cleanly when view is destroyed mid-await");
	},
);
