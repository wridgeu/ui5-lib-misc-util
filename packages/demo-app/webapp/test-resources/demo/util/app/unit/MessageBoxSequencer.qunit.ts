import JSONModel from "sap/ui/model/json/JSONModel";
import MessageBoxSequencer from "demo/util/app/controller/MessageBoxSequencer.controller";

const clocks: sinon.SinonFakeTimers[] = [];
QUnit.testDone(() => clocks.splice(0).forEach((clock) => clock.restore()));
/** Fake timers the sandbox cannot restore itself; restored when the test is done. */
function fakeClock(): sinon.SinonFakeTimers {
	const clock = sinon.useFakeTimers();
	clocks.push(clock);
	return clock;
}

const CONTROLLER_NAME = "demo.util.app.controller.MessageBoxSequencer";

/**
 * A controller over a fake sequencer whose queue depth the test sets by
 * hand. `handleMessage` records what it was given and queues nothing.
 */
function stubController(
	sandbox: sinon.SinonSandbox,
	state: Record<string, unknown>,
): {
	controller: MessageBoxSequencer;
	model: JSONModel;
	handleMessage: sinon.SinonStub;
	clear: sinon.SinonStub;
	setDepth(depth: number): void;
} {
	const controller = new MessageBoxSequencer(CONTROLLER_NAME);
	const model = new JSONModel({ eventLog: "", queueDepth: 0, ...state });
	let depth = 0;
	const handleMessage = sandbox.stub();
	const clear = sandbox.stub();
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageBoxSequencer: () => ({ handleMessage, clear, getQueueDepth: () => depth }),
	} as never);
	return { controller, model, handleMessage, clear, setDepth: (d) => (depth = d) };
}

QUnit.module("MessageBoxSequencer - queueing");

QUnit.test(
	"every #index in the template is replaced",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: `replace` only substituted the first occurrence.
		const { controller, handleMessage } = stubController(this, {
			messageCount: 2,
			messageTemplate: "Message #index (item #index)",
		});

		controller.onQueueBatch();

		assert.strictEqual(handleMessage.secondCall.args[0], "Message 2 (item 2)", "Batch");
		controller.onQueueSingle();
		assert.strictEqual(handleMessage.thirdCall.args[0], "Message 1 (item 1)", "Single");
		controller.destroy();
	},
);

QUnit.test(
	"closing a box refreshes the queue depth after the next one is dequeued",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: nothing refreshed the label on close, so it stayed at
		// the depth read when the batch was queued. MessageBox runs `onClose`
		// before the sequencer dequeues, so an immediate read would be stale
		// too.
		const { controller, model, handleMessage, setDepth } = stubController(this, {
			messageCount: 3,
			messageTemplate: "Message #index",
		});
		setDepth(2);
		controller.onQueueBatch();
		const options = handleMessage.firstCall.args[1] as { onClose(): void };

		options.onClose();
		setDepth(1);
		await new Promise((resolve) => setTimeout(resolve));

		assert.strictEqual(model.getProperty("/queueDepth"), 1, "The label reads the new depth");
		controller.destroy();
	},
);

QUnit.module("MessageBoxSequencer - input guards");

QUnit.test(
	"the count is clamped to the StepInput's 1..10",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: StepInput keeps an out-of-range typed value, so 12 queued 12 boxes.
		const { controller, model, handleMessage } = stubController(this, {
			messageCount: 12,
			messageTemplate: "M #index",
		});

		controller.onQueueBatch();
		assert.strictEqual(handleMessage.callCount, 10, "12 -> 10");
		assert.ok(String(model.getProperty("/eventLog")).includes("Queued 10 messages"), "Logged");

		handleMessage.resetHistory();
		model.setProperty("/messageCount", 0);
		controller.onQueueBatch();
		assert.strictEqual(handleMessage.callCount, 1, "0 -> 1");
		controller.destroy();
	},
);

QUnit.test("a blank template queues nothing", function (this: sinon.SinonSandbox, assert: Assert) {
	// Regression: a blank template showed an empty MessageBox.
	const { controller, handleMessage } = stubController(this, {
		messageCount: 2,
		messageTemplate: "   ",
	});

	controller.onQueueBatch();
	controller.onQueueSingle();

	assert.strictEqual(handleMessage.callCount, 0, "handleMessage not called");
	controller.destroy();
});

QUnit.test(
	"onTemplateChange toggles canQueue on blank input",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, {});
		const change = (value: string) =>
			controller.onTemplateChange({ getParameter: () => value } as never);

		change("  ");
		assert.notOk(model.getProperty("/canQueue"), "Blank disables");
		change("x");
		assert.ok(model.getProperty("/canQueue"), "Text enables");
		controller.destroy();
	},
);

QUnit.module("MessageBoxSequencer - options and log");

QUnit.test(
	"icon and title reach handleMessage; defaults are omitted",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the demo only ever passed onClose.
		const { controller, model, handleMessage } = stubController(this, {
			messageTemplate: "M",
			messageCount: 1,
			boxIcon: "WARNING",
			boxTitle: " Heads up ",
		});

		controller.onQueueSingle();
		const options = handleMessage.firstCall.args[1] as Record<string, unknown>;
		assert.strictEqual(options.icon, "WARNING", "icon");
		assert.strictEqual(options.title, "Heads up", "trimmed title");

		model.setProperty("/boxIcon", "NONE");
		model.setProperty("/boxTitle", "");
		controller.onQueueSingle();
		const plain = handleMessage.secondCall.args[1] as Record<string, unknown>;
		assert.notOk("icon" in plain, "NONE is omitted");
		// Regression: a blank title rendered an empty header bar.
		assert.strictEqual(
			plain.title,
			"sequencerTitle.NONE",
			"blank title falls back to the type",
		);

		model.setProperty("/boxIcon", "ERROR");
		controller.onQueueSingle();
		const error = handleMessage.thirdCall.args[1] as Record<string, unknown>;
		assert.strictEqual(error.title, "sequencerTitle.ERROR", "the type title follows the icon");
		assert.notOk("actions" in error, "only a question gets extra actions");
		controller.destroy();
	},
);

QUnit.test("a question offers OK and Cancel", function (this: sinon.SinonSandbox, assert: Assert) {
	// Regression: QUESTION showed only OK, so there was nothing to decide.
	const { controller, handleMessage } = stubController(this, {
		messageTemplate: "M",
		messageCount: 1,
		boxIcon: "QUESTION",
		boxTitle: "",
	});

	controller.onQueueSingle();
	const options = handleMessage.firstCall.args[1] as Record<string, unknown>;

	assert.deepEqual(options.actions, ["OK", "CANCEL"]);
	assert.strictEqual(options.emphasizedAction, "OK");
	controller.destroy();
});

QUnit.test(
	"entries dropped by clear() are not logged as closed",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: every dropped message logged "Closed (action null)".
		const clock = fakeClock();
		const { controller, model, handleMessage, clear, setDepth } = stubController(this, {});
		controller.onQueueThenClear();
		const waiting = handleMessage.getCalls().slice(1);
		clear.callsFake(() =>
			waiting.forEach((call) => (call.args[1] as { onClose(a: null): void }).onClose(null)),
		);
		setDepth(4);

		clock.tick(2000);

		const log = String(model.getProperty("/eventLog"));
		assert.notOk(log.includes("Closed (action null)"), "no close line per dropped entry");
		assert.ok(log.includes("clear() dropped 4 waiting messages"), "one summary line");
		controller.destroy();
	},
);

QUnit.test(
	"closing logs the action and the new depth",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the log only had enqueue lines.
		const clock = fakeClock();
		const { controller, model, handleMessage, setDepth } = stubController(this, {
			messageTemplate: "M",
			messageCount: 1,
		});
		controller.onQueueSingle();
		const options = handleMessage.firstCall.args[1] as { onClose(action: string): void };

		setDepth(2);
		options.onClose("OK");
		clock.tick(0);

		assert.ok(
			String(model.getProperty("/eventLog")).includes("Closed (action OK), depth now 2"),
			"Action and depth logged",
		);
		controller.destroy();
	},
);

QUnit.test(
	"onClose firing after onExit during FLP Component.exit() does not schedule work against a destroyed view",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, handleMessage } = stubController(this, {
			messageTemplate: "M",
			messageCount: 1,
		});
		controller.onQueueSingle();
		const options = handleMessage.firstCall.args[1] as { onClose(action: null): void };

		// FLP teardown destroys child views (onExit) before Component.exit() calls sequencer.destroy().
		controller.onExit();
		(controller.getOwnerComponent as unknown as sinon.SinonStub).returns(undefined);

		options.onClose(null);
		clock.tick(0);

		assert.ok(true, "onClose after onExit is a no-op and does not throw");
		controller.destroy();
	},
);

QUnit.module("MessageBoxSequencer - timed scenarios");

QUnit.test(
	"restarting the destroy demo cannot orphan its replacement",
	function (this: sinon.SinonSandbox, assert) {
		const clock = fakeClock();
		const { controller } = stubController(this, {});
		const makeSequence = () => ({
			handleMessage: this.stub(),
			destroy: this.stub(),
			getQueueDepth: () => 2,
		});
		const first = makeSequence();
		const second = makeSequence();
		this.stub(
			controller as unknown as { createPrivateSequencer(): unknown },
			"createPrivateSequencer",
		)
			.onFirstCall()
			.returns(first)
			.onSecondCall()
			.returns(second);
		controller.onQueueThenDestroy();
		clock.tick(500);
		controller.onQueueThenDestroy();
		clock.tick(1500);
		assert.strictEqual(first.destroy.callCount, 1, "original closed only when replaced");
		assert.strictEqual(second.destroy.callCount, 0, "replacement still alive before exit");
		controller.onExit();
		assert.strictEqual(second.destroy.callCount, 1, "replacement closed synchronously on exit");
		clock.tick(500);
		assert.strictEqual(
			second.destroy.callCount,
			1,
			"cancelled timer cannot re-destroy replacement",
		);
		controller.destroy();
	},
);

QUnit.test(
	"the late message is enqueued only after the delay",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, model, handleMessage } = stubController(this, {});

		controller.onQueueThenLate();
		assert.strictEqual(handleMessage.callCount, 3, "Three up front");
		clock.tick(1999);
		assert.strictEqual(handleMessage.callCount, 3, "Not yet");
		clock.tick(1);

		assert.strictEqual(handleMessage.callCount, 4, "Fourth after 2 s");
		assert.ok(String(model.getProperty("/eventLog")).includes("Late arrival"), "Logged");
		controller.destroy();
	},
);

QUnit.test("onExit cancels pending timers", function (this: sinon.SinonSandbox, assert: Assert) {
	const clock = fakeClock();
	const { controller, handleMessage } = stubController(this, {});
	controller.onQueueThenLate();

	controller.onExit();
	clock.tick(5000);

	assert.strictEqual(handleMessage.callCount, 3, "No late message after exit");
	controller.destroy();
});

QUnit.test("clear() runs after the delay", function (this: sinon.SinonSandbox, assert: Assert) {
	const clock = fakeClock();
	const { controller, handleMessage, clear } = stubController(this, {});

	controller.onQueueThenClear();
	assert.strictEqual(handleMessage.callCount, 5, "Five queued");
	assert.strictEqual(clear.callCount, 0, "Not cleared yet");
	clock.tick(2000);

	assert.strictEqual(clear.callCount, 1, "Cleared");
	controller.destroy();
});

QUnit.test(
	"destroy() hits the private sequencer, never the component's",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, handleMessage } = stubController(this, {});
		const privateSeq = {
			handleMessage: this.stub(),
			destroy: this.stub(),
			getQueueDepth: () => 2,
		};
		(controller as unknown as { createPrivateSequencer(): unknown }).createPrivateSequencer =
			() => privateSeq;

		controller.onQueueThenDestroy();
		assert.strictEqual(privateSeq.handleMessage.callCount, 3, "Queued on the private one");
		assert.strictEqual(handleMessage.callCount, 0, "Component sequencer untouched");
		clock.tick(2000);

		assert.strictEqual(privateSeq.destroy.callCount, 1, "Private one destroyed");
		controller.destroy();
	},
);

QUnit.module("MessageBoxSequencer - init");

QUnit.test(
	"onInit starts with queueing enabled",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new MessageBoxSequencer(CONTROLLER_NAME);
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

		assert.strictEqual(model.getProperty("/canQueue"), true, "the Queue buttons are enabled");
		controller.destroy();
	},
);

QUnit.module("MessageBoxSequencer - queue depth and hardcoded queue");

QUnit.test(
	"queueing a batch or a single message refreshes the queue depth",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, setDepth } = stubController(this, {
			messageCount: 2,
			messageTemplate: "M #index",
		});

		setDepth(2);
		controller.onQueueBatch();
		assert.strictEqual(model.getProperty("/queueDepth"), 2, "batch");

		setDepth(3);
		controller.onQueueSingle();
		assert.strictEqual(model.getProperty("/queueDepth"), 3, "single");
		controller.destroy();
	},
);

QUnit.test(
	"onQueue queues the three hardcoded messages in order and refreshes the depth",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, handleMessage, setDepth } = stubController(this, {});
		setDepth(3);

		controller.onQueue();

		assert.deepEqual(
			handleMessage.getCalls().map((call) => call.args[0] as string),
			[
				"First message in the queue.",
				"Second message - shown after the first is closed.",
				"Third and final message.",
			],
			"messages in order",
		);
		assert.strictEqual(model.getProperty("/queueDepth"), 3, "depth refreshed");
		controller.destroy();
	},
);

QUnit.test(
	"the timed scenarios refresh the queue depth up front and when the timer fires",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const clock = fakeClock();
		const { controller, model, setDepth } = stubController(this, {});

		setDepth(3);
		controller.onQueueThenLate();
		assert.strictEqual(model.getProperty("/queueDepth"), 3, "late: up front");
		setDepth(4);
		clock.tick(2000);
		assert.strictEqual(model.getProperty("/queueDepth"), 4, "late: after the timer");

		setDepth(5);
		controller.onQueueThenClear();
		assert.strictEqual(model.getProperty("/queueDepth"), 5, "clear: up front");
		setDepth(1);
		clock.tick(2000);
		assert.strictEqual(model.getProperty("/queueDepth"), 1, "clear: after the timer");
		controller.destroy();
	},
);
