import JSONModel from "sap/ui/model/json/JSONModel";
import MessageBoxSequencer from "demo/util/app/controller/MessageBoxSequencer.controller";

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
	setDepth(depth: number): void;
} {
	const controller = new MessageBoxSequencer(CONTROLLER_NAME);
	const model = new JSONModel({ eventLog: "", queueDepth: 0, ...state });
	let depth = 0;
	const handleMessage = sandbox.stub();
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageBoxSequencer: () => ({ handleMessage, getQueueDepth: () => depth }),
	} as never);
	return { controller, model, handleMessage, setDepth: (d) => (depth = d) };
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
