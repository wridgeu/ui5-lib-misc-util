import Message from "sap/ui/core/message/Message";
import Messaging from "sap/ui/core/Messaging";
import type MessageProcessor from "sap/ui/core/message/MessageProcessor";
import MessageHandler from "ui5/misc/util/messaging/MessageHandler";
import MessagingOData from "demo/util/app/controller/MessagingOData.controller";

const CONTROLLER_NAME = "demo.util.app.controller.MessagingOData";

/** The controller's collaborators, reached through the internals-cast pattern. */
type MessagingODataInternals = {
	_v2Dispatch: MessageProcessor;
	_v4Dispatch: MessageProcessor;
	_dispatchToDialog(messages: Message[]): void;
};

/**
 * Runs the real `onInit` wiring against a real `MessageHandler`, with the
 * component and view stubbed out. `dispatch` is the stub every dispatched
 * batch lands on.
 */
function initController(sandbox: sinon.SinonSandbox): {
	internals: MessagingODataInternals;
	dispatch: sinon.SinonStub;
	teardown(): void;
} {
	const controller = new MessagingOData(CONTROLLER_NAME);
	const internals = controller as unknown as MessagingODataInternals;
	const handler = new MessageHandler();
	const v2 = { getServiceUrl: () => "/v2/", oMetadata: {}, setMessageParser: sandbox.stub() };
	sandbox.stub(controller, "getView").returns({ setModel: sandbox.stub() } as never);
	sandbox
		.stub(controller, "getOwnerComponent")
		.returns({ getModel: () => v2, getMessageHandler: () => handler } as never);
	const dispatch = sandbox.stub(internals, "_dispatchToDialog");
	controller.onInit();
	return {
		internals,
		dispatch,
		teardown() {
			Messaging.removeAllMessages();
			controller.onExit();
			handler.destroy();
			controller.destroy();
		},
	};
}

/** A lock rejection as the dispatch model's parser reports it. */
function lockError(processor: MessageProcessor): Message {
	return new Message({
		type: "Error",
		message: "Cannot confirm tasks of locked order 1000091",
		target: "/WarehouseTaskSet('2000010')",
		processor,
	});
}

QUnit.module("MessagingOData - dispatcher");

for (const model of ["_v2Dispatch", "_v4Dispatch"] as const) {
	QUnit.test(
		`a repeated failed PATCH on ${model} dispatches again`,
		function (this: sinon.SinonSandbox, assert: Assert) {
			// Regression: the second press sent the PATCH but never reopened the
			// dialog. The model replaces the first press's still-live message
			// with an identical one, which dedupe treats as a backend replay.
			const { internals, dispatch, teardown } = initController(this);
			const processor = internals[model];
			const first = lockError(processor);

			Messaging.updateMessages([], [first]);
			Messaging.updateMessages([first], [lockError(processor)]);

			assert.strictEqual(dispatch.callCount, 2, "Each failed PATCH reaches the dispatcher");
			teardown();
		},
	);
}
