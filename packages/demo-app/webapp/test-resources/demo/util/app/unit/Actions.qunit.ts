import type JSONModel from "sap/ui/model/json/JSONModel";
import Actions from "demo/util/app/controller/Actions.controller";
import type { ExecuteResult } from "ui5/misc/util/actions/ActionState";

const CONTROLLER_NAME = "demo.util.app.controller.Actions";

type Internals = {
	packing: JSONModel;
	actions: { getModel(): JSONModel; execute(id: string): Promise<ExecuteResult> };
	wait(ms: number): Promise<void>;
};

function setup(
	sandbox: sinon.SinonSandbox,
	withLatency = false,
): { controller: Actions; internals: Internals } {
	const controller = new Actions(CONTROLLER_NAME);
	const internals = controller as unknown as Internals;
	sandbox
		.stub(controller, "getView")
		.returns({ setModel: () => undefined, addEventDelegate: () => undefined } as never);
	sandbox
		.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		)
		.resolves({ getText: (key: string) => `T:${key}` });
	controller.onInit();
	if (!withLatency) sandbox.stub(internals, "wait").resolves();
	return { controller, internals };
}

function nextMacrotask(): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Lets the stubbed bundle promise from setup() settle, as the real async load does later. */
function bundleLoaded(): Promise<void> {
	return nextMacrotask();
}

QUnit.module("Actions controller");

QUnit.test(
	"exit settles the in-flight and queued actions without reading or updating destroyed models",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, internals } = setup(this, true);
		const writes = this.spy(internals.packing, "setData");
		const active = controller.onAction("openHu");
		const queued = controller.onAction("packItem");
		await Promise.resolve();
		controller.onExit();
		const reads = this.spy(internals.actions, "getModel");
		const settled = await Promise.race([
			Promise.all([active, queued]).then(() => true),
			nextMacrotask().then(() => false),
		]);
		assert.ok(settled, "both promises settle before the next timer");
		assert.strictEqual(writes.callCount, 0);
		assert.strictEqual(reads.callCount, 0);
		controller.destroy();
	},
);

QUnit.test(
	"an action changes the packing data and the actions model follows",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		assert.strictEqual(
			internals.actions.getModel().getProperty("/packItem/enabled"),
			false,
			"no HU: pack disabled",
		);
		assert.strictEqual(
			internals.actions.getModel().getProperty("/closeHu/reason"),
			"actions.reason.openHuFirst",
			"close blocked",
		);
		assert.strictEqual(
			internals.actions.getModel().getProperty("/closeHu/enabled"),
			true,
			"close stays pressable to explain",
		);
		controller.onAction("openHu");
		await internals.actions.execute("packItem"); // queued behind openHu, like a second press
		assert.strictEqual(internals.packing.getProperty("/step"), "packing", "HU opened");
		assert.strictEqual(
			internals.packing.getProperty("/itemsPacked"),
			1,
			"queued pack ran after open",
		);
		assert.strictEqual(
			internals.actions.getModel().getProperty("/closeHu/reason"),
			"",
			"close is no longer blocked",
		);
		controller.onExit();
	},
);

QUnit.test(
	"a press goes through execute: a disabled action does not run",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		controller.onAction("packItem"); // disabled: no HU open yet
		await internals.actions.execute("openHu");
		assert.strictEqual(
			internals.packing.getProperty("/itemsOpen"),
			4,
			"the disabled press did not pack",
		);
		controller.onExit();
	},
);

QUnit.test(
	"a scenario change re-derives without an action",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		internals.packing.setProperty("/stationHasPrinter", false);
		controller.onScenarioChange();
		assert.strictEqual(
			internals.actions.getModel().getProperty("/printLabel/visible"),
			false,
			"print hidden",
		);
		controller.onExit();
	},
);

QUnit.test(
	"new delivery resets the counts and keeps the scenario",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		internals.packing.setData({
			...internals.packing.getData(),
			packagingType: "CRATE",
			deliveryType: "EXPRESS",
			stationHasPrinter: false,
			itemsOpen: 0,
			step: "closed",
		});
		controller.onScenarioChange();
		assert.strictEqual(
			internals.actions.getModel().getProperty("/openHu/enabled"),
			false,
			"delivery packed: open blocked",
		);
		controller.onNewDelivery();
		assert.strictEqual(
			internals.packing.getProperty("/packagingType"),
			"CRATE",
			"scenario kept",
		);
		assert.strictEqual(
			internals.packing.getProperty("/deliveryType"),
			"EXPRESS",
			"delivery type kept",
		);
		assert.strictEqual(
			internals.packing.getProperty("/stationHasPrinter"),
			false,
			"printer setting kept",
		);
		assert.strictEqual(internals.packing.getProperty("/step"), "noHu", "step reset");
		assert.strictEqual(internals.packing.getProperty("/itemsOpen"), 4, "items reset");
		assert.strictEqual(
			internals.actions.getModel().getProperty("/openHu/enabled"),
			true,
			"open available again",
		);
		controller.onExit();
	},
);

QUnit.test(
	"a press that leaves a message announces it to screen readers",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = setup(this);
		const announce = this.stub(
			controller as unknown as { announce(text: string, mode: string): void },
			"announce",
		);
		await bundleLoaded();
		await controller.onAction("closeHu"); // blocked: no HU open
		assert.strictEqual(
			announce.firstCall?.args[0],
			"T:actions.reason.openHuFirst",
			"the translated reason is announced",
		);
		assert.strictEqual(
			announce.firstCall?.args[1],
			"Polite",
			"without interrupting the reader",
		);
		await controller.onAction("openHu");
		assert.strictEqual(announce.callCount, 1, "a press without a message announces nothing");
		controller.onExit();
	},
);

QUnit.test(
	"each press announces its own outcome, even when the next one is queued",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = setup(this);
		const announce = this.stub(
			controller as unknown as { announce(text: string, mode: string): void },
			"announce",
		);
		await bundleLoaded();
		const blocked = controller.onAction("closeHu"); // blocked: no HU open
		const queued = controller.onAction("openHu"); // runs next and clears /message
		await Promise.all([blocked, queued]);
		assert.strictEqual(announce.callCount, 1, "only the blocked press has a message");
		assert.strictEqual(
			announce.firstCall?.args[0],
			"T:actions.reason.openHuFirst",
			"read before the queued action cleared it",
		);
		controller.onExit();
	},
);

QUnit.test(
	"a failed action interrupts the screen reader",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		const announce = this.stub(
			controller as unknown as { announce(text: string, mode: string): void },
			"announce",
		);
		(internals.wait as sinon.SinonStub).rejects(new Error("scale offline"));
		await controller.onAction("openHu");
		assert.strictEqual(announce.firstCall?.args[0], "scale offline", "the error is announced");
		assert.strictEqual(announce.firstCall?.args[1], "Assertive", "at once");
		controller.onExit();
	},
);

QUnit.test(
	"once the bundle loads, refresh translates the reasons",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		await bundleLoaded();
		assert.strictEqual(
			internals.actions.getModel().getProperty("/packItem/reason"),
			"T:actions.reason.openHuFirst",
			"translated without a state change",
		);
		controller.onExit();
	},
);

QUnit.test(
	"printing a label confirms with a Success message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		this.stub(
			controller as unknown as { announce(text: string, mode: string): void },
			"announce",
		);
		await bundleLoaded();
		internals.packing.setData({ ...internals.packing.getData(), step: "closed" });
		controller.onScenarioChange();
		await controller.onAction("printLabel");
		const model = internals.actions.getModel();
		assert.strictEqual(model.getProperty("/message"), "T:actions.labelPrinted", "confirmation");
		assert.strictEqual(model.getProperty("/messageType"), "Success", "as a success");
		controller.onExit();
	},
);

QUnit.test(
	"simulateFailure causes the next action to fail, resets the flag, and announces assertively",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setup(this);
		const announce = this.stub(
			controller as unknown as { announce(text: string, mode: string): void },
			"announce",
		);
		await bundleLoaded();
		const demoModel = (
			controller as unknown as {
				demo: { setProperty(p: string, v: unknown): void; getProperty(p: string): unknown };
			}
		).demo;
		demoModel.setProperty("/simulateFailure", true);
		await controller.onAction("openHu");
		assert.strictEqual(demoModel.getProperty("/simulateFailure"), false, "flag auto-cleared");
		assert.strictEqual(
			internals.actions.getModel().getProperty("/message"),
			"T:actions.simulatedError",
			"error message shown",
		);
		assert.strictEqual(announce.firstCall?.args[1], "Assertive", "announced assertively");
		controller.onExit();
	},
);

QUnit.test(
	"a scenario change and a new delivery clear a stale error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the simulated backend error stayed on screen after the scenario changed.
		const { controller, internals } = setup(this);
		const model = internals.actions.getModel();
		const actions = (
			controller as unknown as { actions: { setMessage(text: string, type: string): void } }
		).actions;
		await bundleLoaded();

		actions.setMessage("Simulated backend error", "Error");
		controller.onScenarioChange();
		assert.strictEqual(model.getProperty("/message"), "", "scenario change clears it");

		actions.setMessage("Simulated backend error", "Error");
		controller.onNewDelivery();
		assert.strictEqual(model.getProperty("/message"), "", "new delivery clears it");
		controller.onExit();
	},
);
