import JSONModel from "sap/ui/model/json/JSONModel";
import ResourceModel from "sap/ui/model/resource/ResourceModel";
import type {
	ConfirmAction$BlockedPressEvent,
	ConfirmAction$ConfirmEvent,
} from "ui5/misc/util/actions/ConfirmAction";
import ConfirmActionController from "demo/util/app/controller/ConfirmAction.controller";

function createControllerHarness(): {
	controller: ConfirmActionController;
	models: Map<string, JSONModel>;
	i18n: ResourceModel;
	triggerRoute: (name: string) => void;
} {
	const models = new Map<string, JSONModel>();
	let routeHandler: ((ev: { getParameter: (k: string) => string }) => void) | null = null;
	let routeCtx: unknown;
	const i18n = new ResourceModel({
		bundleName: "demo.util.app.i18n.i18n",
		async: false,
	});
	const fakeView = {
		setModel(model: JSONModel, name: string) {
			models.set(name, model);
		},
		getModel(name: string) {
			return models.get(name);
		},
	};
	const fakeRouter = {
		attachRouteMatched(
			fn: (ev: { getParameter: (k: string) => string }) => void,
			ctx: unknown,
		) {
			routeHandler = fn;
			routeCtx = ctx;
		},
		detachRouteMatched() {
			routeHandler = null;
			routeCtx = undefined;
		},
	};
	const controller = new ConfirmActionController("demo.util.app.controller.ConfirmAction");
	(controller as unknown as { getView: () => typeof fakeView }).getView = () => fakeView;
	(controller as unknown as { getRouter: () => typeof fakeRouter }).getRouter = () => fakeRouter;
	(
		controller as unknown as {
			getOwnerComponent: () => {
				getModel: (name: string) => ResourceModel;
			};
		}
	).getOwnerComponent = () => ({
		getModel: () => i18n,
	});
	controller.onInit();
	return {
		controller,
		models,
		i18n,
		triggerRoute(name: string) {
			routeHandler?.call(routeCtx, { getParameter: () => name });
		},
	};
}

QUnit.module("demo.util.app.controller.ConfirmAction");

QUnit.test("initializes ActionState rules and handles blockedPress / confirm", async (assert) => {
	const { controller, models } = createControllerHarness();
	try {
		const actionsModel = models.get("actions")!;
		const scenarioModel = models.get("scenario")!;
		const playgroundModel = models.get("playground")!;

		assert.strictEqual(
			actionsModel.getProperty("/closeHu/enabled"),
			true,
			"closeHu stays enabled (explainWhenDisabled) while unweighed",
		);
		assert.ok(
			String(actionsModel.getProperty("/closeHu/reason")).length > 0,
			"closeHu has an initial disabled reason",
		);
		assert.strictEqual(
			actionsModel.getProperty("/postGi/enabled"),
			false,
			"postGi is disabled until HU is closed",
		);

		// blockedPress triggers ActionState.execute and surfaces warning in /message.
		controller.onBlocked("closeHu", {
			getParameter: () => "Weigh the HU first.",
		} as unknown as ConfirmAction$BlockedPressEvent);
		await new Promise((resolve) => setTimeout(resolve, 10));
		assert.strictEqual(actionsModel.getProperty("/messageType"), "Warning");
		assert.ok(
			String(playgroundModel.getProperty("/eventLog")).includes('blockedPress("closeHu"'),
			"logs blockedPress event",
		);

		// Weigh the HU -> closeHu becomes runnable -> confirm closes HU and enables postGi.
		scenarioModel.setProperty("/huWeighed", true);
		controller.onScenarioChange();
		assert.strictEqual(actionsModel.getProperty("/closeHu/reason"), "", "reason clears");

		controller.onConfirm("closeHu", {
			getParameter: () => "slide",
		} as unknown as ConfirmAction$ConfirmEvent);
		await new Promise((resolve) => setTimeout(resolve, 10));

		assert.strictEqual(scenarioModel.getProperty("/huClosed"), true, "HU marked closed");
		assert.strictEqual(
			actionsModel.getProperty("/postGi/enabled"),
			true,
			"postGi becomes enabled once HU is closed",
		);
		assert.strictEqual(actionsModel.getProperty("/messageType"), "Success");
		const successMsg = String(actionsModel.getProperty("/message"));
		assert.ok(
			successMsg.includes("Close HU-900421") &&
				successMsg !== "confirmAction.executedSuccess",
			"resolves localized confirmAction.executedSuccess with human-readable action label",
		);

		// onClearLog empties the event log (inherited from BaseController).
		controller.onClearLog();
		assert.strictEqual(playgroundModel.getProperty("/eventLog"), "", "onClearLog clears log");

		// onEnableHoldActions enables both Post GI and Cancel WT immediately.
		controller.onEnableHoldActions();
		assert.strictEqual(actionsModel.getProperty("/postGi/enabled"), true, "postGi enabled");
		assert.strictEqual(actionsModel.getProperty("/cancelWt/enabled"), true, "cancelWt enabled");

		// When repeatable is true, confirming cancelWt does not lock it out.
		playgroundModel.setProperty("/repeatable", true);
		controller.onConfirm("cancelWt", {
			getParameter: () => "hold",
		} as unknown as ConfirmAction$ConfirmEvent);
		await new Promise((resolve) => setTimeout(resolve, 10));
		assert.strictEqual(
			scenarioModel.getProperty("/wtOpen"),
			true,
			"repeatable mode keeps wtOpen true after confirm",
		);
		assert.strictEqual(
			actionsModel.getProperty("/cancelWt/enabled"),
			true,
			"cancelWt stays enabled in repeatable mode",
		);
		playgroundModel.setProperty("/repeatable", false);

		// onResetScenario restores initial state and clears /message.
		controller.onResetScenario();
		assert.strictEqual(
			scenarioModel.getProperty("/huClosed"),
			false,
			"reset restores huClosed",
		);
		assert.strictEqual(
			scenarioModel.getProperty("/huWeighed"),
			false,
			"reset restores huWeighed",
		);
		assert.strictEqual(actionsModel.getProperty("/message"), "", "reset clears /message");
	} finally {
		controller.onExit();
	}
});

for (const leave of ["reset", "route", "exit"] as const) {
	QUnit.test(
		`pending success text is discarded after ${leave}`,
		async function (this: sinon.SinonSandbox, assert) {
			const { controller, models, triggerRoute, i18n } = createControllerHarness();
			const bundle = await i18n.getResourceBundle();
			const pending = Promise.withResolvers<typeof bundle>();
			this.stub(i18n, "getResourceBundle").returns(pending.promise);
			const internals = controller as unknown as {
				_runSimulatedAction(id: "closeHu", patch: { huClosed: true }): Promise<void>;
				_actionState: { setMessage(text: string, type: string): void };
			};
			const written = this.spy(internals._actionState, "setMessage");
			try {
				const action = internals._runSimulatedAction("closeHu", { huClosed: true });
				if (leave === "reset") controller.onResetScenario();
				else if (leave === "route") {
					triggerRoute("overview");
					triggerRoute("confirmAction");
				} else controller.onExit();
				written.resetHistory();
				pending.resolve(bundle);
				await action;
				assert.ok(written.notCalled, "no stale success message");
				if (leave !== "exit")
					assert.strictEqual(models.get("actions")!.getProperty("/message"), "");
			} finally {
				if (leave !== "exit") controller.onExit();
				i18n.destroy();
				controller.destroy();
			}
		},
	);
}

QUnit.test(
	"route leave cancels pending asyncDelay without deadlocking ActionState",
	async (assert) => {
		const { controller, models, triggerRoute } = createControllerHarness();
		try {
			const actionsModel = models.get("actions")!;
			const scenarioModel = models.get("scenario")!;
			const playgroundModel = models.get("playground")!;

			scenarioModel.setProperty("/huWeighed", true);
			controller.onScenarioChange();
			playgroundModel.setProperty("/asyncDelay", true);

			controller.onConfirm("closeHu", {
				getParameter: () => "slide",
			} as unknown as ConfirmAction$ConfirmEvent);
			await new Promise((resolve) => setTimeout(resolve, 10));
			assert.strictEqual(
				actionsModel.getProperty("/busy"),
				true,
				"ActionState is busy during delay",
			);

			// Navigating away and immediately returning must still discard the cancelled in-flight action.
			triggerRoute("overview");
			triggerRoute("confirmAction");
			await new Promise((resolve) => setTimeout(resolve, 20));
			assert.strictEqual(
				actionsModel.getProperty("/busy"),
				false,
				"ActionState queue unblocks",
			);
			assert.strictEqual(
				scenarioModel.getProperty("/huClosed"),
				false,
				"cancelled action does not mutate scenario state even after fast route re-entry",
			);

			// Resetting the scenario mid-delay also cancels the in-flight delay cleanly.
			controller.onConfirm("closeHu", {
				getParameter: () => "slide",
			} as unknown as ConfirmAction$ConfirmEvent);
			await new Promise((resolve) => setTimeout(resolve, 10));
			assert.strictEqual(actionsModel.getProperty("/busy"), true, "busy before reset");
			controller.onResetScenario();
			await new Promise((resolve) => setTimeout(resolve, 20));
			assert.strictEqual(actionsModel.getProperty("/busy"), false, "reset unblocks busy");
			assert.strictEqual(
				scenarioModel.getProperty("/huClosed"),
				false,
				"reset mid-delay prevents stale completion from mutating scenario",
			);
		} finally {
			controller.onExit();
		}
	},
);
