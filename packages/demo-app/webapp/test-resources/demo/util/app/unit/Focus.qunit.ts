import MessageToast from "sap/m/MessageToast";
import Element from "sap/ui/core/Element";
import JSONModel from "sap/ui/model/json/JSONModel";
import Focus from "demo/util/app/controller/Focus.controller";

const CONTROLLER_NAME = "demo.util.app.controller.Focus";

const clocks: sinon.SinonFakeTimers[] = [];
QUnit.testDone(() => clocks.splice(0).forEach((clock) => clock.restore()));
/** Fake timers the sandbox cannot restore itself; restored when the test is done. */
function fakeClock(): sinon.SinonFakeTimers {
	const clock = sinon.useFakeTimers();
	clocks.push(clock);
	return clock;
}

function setup(sandbox: sinon.SinonSandbox, state: Record<string, unknown>) {
	const controller = new Focus(CONTROLLER_NAME);
	const model = new JSONModel(state);
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	const handler = {
		set: sandbox.stub(),
		force: sandbox.stub(),
		clear: sandbox.stub(),
		destroy: sandbox.stub(),
	};
	(controller as unknown as { focusHandler: unknown }).focusHandler = handler;
	(controller as unknown as { bundle: unknown }).bundle = {
		getText: (key: string, args: string[] = []) => `${key}|${args.join("|")}`,
	};
	return { controller, model, handler };
}

QUnit.module("Focus - current focus label");

QUnit.test(
	"Clear Focus resets 'Currently focused' to (none)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: clear() blurs without a focusin, so the label kept the old control.
		const { controller, model } = setup(this, { currentlyFocused: "Input 2", pendingText: "" });

		controller.onClearFocus();

		assert.strictEqual(model.getProperty("/currentlyFocused"), "(none)");
		controller.destroy();
	},
);

QUnit.test("describeFocus names inputs and falls back for generated ids", (assert: Assert) => {
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--input2", undefined, "other"),
		"Input 2",
	);
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--busyInput", undefined, "other"),
		"Busy input",
	);
	assert.strictEqual(
		Focus.describeFocus("container-app---focus--dialogInput", undefined, "other"),
		"Dialog input",
	);
	assert.strictEqual(Focus.describeFocus("__button20", "Clear log", "other"), "Clear log");
	assert.strictEqual(Focus.describeFocus("__button20", undefined, "other"), "other");
});

QUnit.module("Focus - log filter");

QUnit.test("button focus is skipped only while 'Hide button focus' is on", (assert: Assert) => {
	assert.notOk(Focus.shouldLogFocus(false, true), "button hidden");
	assert.ok(Focus.shouldLogFocus(false, false), "button shown when the filter is off");
	assert.ok(Focus.shouldLogFocus(true, true), "inputs always logged");
});

QUnit.test("Clear log empties the event log", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, model } = setup(this, { eventLog: "[1] a\n" });

	controller.onClearLog();

	assert.strictEqual(model.getProperty("/eventLog"), "");
	controller.destroy();
});

QUnit.module("Focus - pending text");

QUnit.test(
	"a delayed Set Focus announces the wait, an immediate one does not",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this, {
			targetInput: "input2",
			delayMs: 2000,
			pendingText: "",
			eventLog: "",
		});

		controller.onSetFocus();
		assert.strictEqual(model.getProperty("/pendingText"), "focus.pending|Input 2|2.0");

		model.setProperty("/delayMs", 0);
		controller.onSetFocus();
		assert.strictEqual(model.getProperty("/pendingText"), "");
		controller.destroy();
	},
);

QUnit.test(
	"force and clear drop the pending text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this, {
			targetInput: "input1",
			pendingText: "x",
			currentlyFocused: "(none)",
			eventLog: "",
		});

		controller.onForceToTarget();
		assert.strictEqual(model.getProperty("/pendingText"), "", "cleared by force");

		model.setProperty("/pendingText", "x");
		controller.onClearFocus();
		assert.strictEqual(model.getProperty("/pendingText"), "", "cleared by clear");

		model.setProperty("/pendingText", "x");
		controller.onQueueThenClear();
		assert.strictEqual(model.getProperty("/pendingText"), "", "cleared by queue-then-clear");
		controller.destroy();
	},
);

QUnit.module("Focus - text lookup");

QUnit.test("a text without arguments keeps its apostrophe", (assert: Assert) => {
	const controller = new Focus(CONTROLLER_NAME);
	(controller as unknown as { bundle: unknown }).bundle = {
		getText: (key: string, args?: string[]) =>
			key === "quoted" ? (args ? "a dialogs state" : "a dialog's state") : key,
	};
	const text = (controller as unknown as { text(key: string): string }).text.bind(controller);
	assert.strictEqual(text("quoted"), "a dialog's state", "no args array reaches getText");
});

QUnit.test("an empty translated text is kept, not replaced by the key", (assert: Assert) => {
	const controller = new Focus(CONTROLLER_NAME);
	(controller as unknown as { bundle: unknown }).bundle = { getText: () => "" };
	const text = (controller as unknown as { text(key: string): string }).text.bind(controller);
	assert.strictEqual(text("some.key"), "", "empty string wins over the key");
});

QUnit.module("Focus - init");

QUnit.test(
	"onInit installs the playground defaults",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Focus(CONTROLLER_NAME);
		let model!: JSONModel;
		this.stub(controller, "getView").returns({
			setModel: (m: JSONModel) => (model = m),
			addEventDelegate: this.stub(),
		} as never);
		this.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		).returns(new Promise(() => undefined));

		controller.onInit();

		assert.strictEqual(model.getProperty("/hideButtonFocus"), true, "button focus hidden");
		assert.strictEqual(model.getProperty("/input4Visible"), false, "input 4 not rendered yet");
		assert.strictEqual(model.getProperty("/busy"), false, "not busy");
		controller.onExit();
		controller.destroy();
	},
);

QUnit.module("Focus - focus handler calls");

QUnit.test(
	"Force Focus queues a delayed focus on Input 1, forces Input 2 and drops the pending text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(MessageToast, "show");
		const { controller, model, handler } = setup(this, { pendingText: "x", eventLog: "" });

		controller.onForceFocus();

		assert.ok(handler.set.calledOnceWithExactly("input1", { delay: 1000 }), "delayed set");
		assert.ok(handler.force.calledOnceWithExactly("input2"), "forced");
		assert.strictEqual(model.getProperty("/pendingText"), "", "pending text cleared");
		controller.destroy();
	},
);

QUnit.test(
	"Queue then clear sets a delayed focus, clears it and resets the label",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, handler } = setup(this, {
			currentlyFocused: "Input 2",
			pendingText: "x",
			eventLog: "",
		});

		controller.onQueueThenClear();

		assert.ok(handler.set.calledOnceWithExactly("input1", { delay: 2000 }), "delayed set");
		assert.ok(handler.clear.calledOnce, "cleared");
		assert.strictEqual(model.getProperty("/currentlyFocused"), "(none)", "label reset");
		controller.destroy();
	},
);

QUnit.test("Clear Focus clears the handler", function (this: sinon.SinonSandbox, assert: Assert) {
	this.stub(MessageToast, "show");
	const { controller, handler } = setup(this, {
		currentlyFocused: "Input 2",
		pendingText: "",
		eventLog: "",
	});

	controller.onClearFocus();

	assert.ok(handler.clear.calledOnce, "handler cleared");
	controller.destroy();
});

QUnit.test(
	"the dialog's afterOpen focuses its input",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handler } = setup(this, { eventLog: "" });

		controller.onDialogAfterOpen();

		assert.ok(handler.set.calledOnceWithExactly("dialogInput"), "dialog input focused");
		controller.destroy();
	},
);

QUnit.test(
	"Focus Button focuses the clear-log button control",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handler } = setup(this, { eventLog: "" });
		const button = { id: "clearLogBtn" };
		const byId = this.stub(controller, "byId").returns(button as never);

		controller.onFocusButton();

		assert.ok(byId.calledOnceWithExactly("clearLogBtn"), "looks up the button");
		assert.ok(handler.set.calledOnce, "set called once");
		assert.strictEqual(handler.set.firstCall.args[0], button, "the button itself is focused");
		controller.destroy();
	},
);

QUnit.module("Focus - delayed UI changes");

for (const [withDelay, options] of [
	["true", { delay: 1500 }],
	["false", undefined],
] as const) {
	QUnit.test(
		`Create Input 4 (withDelay=${withDelay}) hides it, requests focus, shows it after 1 s`,
		function (this: sinon.SinonSandbox, assert: Assert) {
			const clock = fakeClock();
			const { controller, model, handler } = setup(this, { input4Visible: true, eventLog: "" });

			controller.onCreateInput4({
				getSource: () => ({ data: () => withDelay }),
			} as never);

			assert.strictEqual(model.getProperty("/input4Visible"), false, "hidden at first");
			assert.ok(handler.set.calledOnce, "set called once");
			assert.deepEqual(handler.set.firstCall.args, ["input4", options], "focus request");
			clock.tick(1000);
			assert.strictEqual(model.getProperty("/input4Visible"), true, "shown after 1 s");
			controller.destroy();
		},
	);
}

QUnit.test(
	"Busy then set flips busy on, then off with a focus request after 1 s",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, model, handler } = setup(this, { busy: false, eventLog: "" });

		controller.onBusyThenSet();

		assert.strictEqual(model.getProperty("/busy"), true, "busy at first");
		assert.strictEqual(handler.set.callCount, 0, "no focus request yet");
		clock.tick(1000);
		assert.strictEqual(model.getProperty("/busy"), false, "unbusy after 1 s");
		assert.ok(handler.set.calledOnceWithExactly("busyInput"), "busy input focused");
		controller.destroy();
	},
);

QUnit.test(
	"onExit drops pending timers and destroys the focus handler",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, model, handler } = setup(this, { input4Visible: true, eventLog: "" });
		controller.onCreateInput4({ getSource: () => ({ data: () => "false" }) } as never);

		controller.onExit();
		clock.tick(2000);

		assert.strictEqual(model.getProperty("/input4Visible"), false, "timer never fired");
		assert.ok(handler.destroy.calledOnce, "handler destroyed");
		controller.destroy();
	},
);

QUnit.module("Focus - focus change");

QUnit.test(
	"a focused control updates the 'Currently focused' label",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this, {
			currentlyFocused: "(none)",
			pendingText: "wait",
			hideButtonFocus: true,
			eventLog: "",
		});
		this.stub(Element, "getActiveElement").returns({
			getId: () => "view--input3",
			isA: () => true,
		} as never);

		(controller as unknown as { onFocusChange(): void }).onFocusChange();

		assert.strictEqual(model.getProperty("/currentlyFocused"), "Input 3", "label updated");
		assert.strictEqual(model.getProperty("/pendingText"), "", "input focus ends the wait");
		controller.destroy();
	},
);
