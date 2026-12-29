import MessagePopover from "sap/m/MessagePopover";
import Message from "sap/ui/core/message/Message";
import Messaging from "sap/ui/core/Messaging";
import type MessageProcessor from "sap/ui/core/message/MessageProcessor";
import ControlMessageProcessor from "sap/ui/core/message/ControlMessageProcessor";
import V2ODataModel from "sap/ui/model/odata/v2/ODataModel";
import V4ODataModel from "sap/ui/model/odata/v4/ODataModel";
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
	controller: MessagingOData;
	handler: MessageHandler;
	internals: MessagingODataInternals;
	dispatch: sinon.SinonStub;
	teardown(): void;
} {
	const controller = new MessagingOData(CONTROLLER_NAME);
	const internals = controller as unknown as MessagingODataInternals;
	const handler = new MessageHandler();
	sandbox.stub(controller, "getView").returns({ setModel: sandbox.stub() } as never);
	sandbox
		.stub(controller, "getOwnerComponent")
		.returns({ getMessageHandler: () => handler } as never);
	const dispatch = sandbox.stub(internals, "_dispatchToDialog");
	controller.onInit();
	return {
		controller,
		handler,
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

QUnit.test(
	"onExit detaches and destroys both dispatch models and _dispatchedModel",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handler, internals } = initController(this);
		const subscriptions = (handler as unknown as { _modelSubscriptions: Map<unknown, unknown> })
			._modelSubscriptions;
		const dispatchedModel = (
			controller as unknown as { _dispatchedModel: { bDestroyed?: boolean } }
		)._dispatchedModel;

		controller.onExit();

		for (const model of ["_v2Dispatch", "_v4Dispatch"] as const) {
			const processor = internals[model] as unknown as { bDestroyed?: boolean };
			assert.strictEqual(processor.bDestroyed, true, `${model} is destroyed`);
			assert.strictEqual(subscriptions.has(processor), false, `${model} is detached`);
		}
		assert.strictEqual(dispatchedModel.bDestroyed, true, "_dispatchedModel is destroyed");
		handler.destroy();
		controller.destroy();
	},
);

/** A component whose MessageHandler only records `clearModelMessages`. */
function stubHandler(sandbox: sinon.SinonSandbox, controller: MessagingOData): sinon.SinonStub {
	const clearModelMessages = sandbox.stub();
	sandbox
		.stub(controller, "getOwnerComponent")
		.returns({ getMessageHandler: () => ({ clearModelMessages }) } as never);
	return clearModelMessages;
}

QUnit.module("MessagingOData - repeated presses");

QUnit.test(
	"each error scenario clears its model's messages before it runs",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: dedupe skipped a message while an identical one was still
		// live, so pressing a failing scenario a second time showed no dialog.
		const controller = new MessagingOData(CONTROLLER_NAME);
		const order: string[] = [];
		const binding = {
			requestObject: () => Promise.reject(new Error("404")),
			destroy: () => undefined,
		};
		const models = {
			v2: { read: () => order.push("v2 request") },
			v4: { bindContext: () => (order.push("v4 request"), binding) },
		};
		this.stub(controller, "getView").returns({
			getModel: (name: "v2" | "v4") => models[name],
		} as never);
		const clear = stubHandler(this, controller);
		clear.callsFake((model: unknown) =>
			order.push(model === models.v2 ? "v2 clear" : "v4 clear"),
		);

		controller.onV2NotFound();
		controller.onV2NotFound();
		await controller.onV4NotFound();

		assert.deepEqual(order, [
			"v2 clear",
			"v2 request",
			"v2 clear",
			"v2 request",
			"v4 clear",
			"v4 request",
		]);
		controller.destroy();
	},
);

QUnit.module("MessagingOData - message popover groups");

QUnit.test("a message is grouped by the kind of its processor", (assert: Assert) => {
	const group = (processor: unknown) =>
		MessagingOData.messageGroup(processor, "V2", "V4", "Validation", "Other");
	// Prototype-only instances: a real model would request its $metadata.
	assert.strictEqual(group(Object.create(V2ODataModel.prototype)), "V2");
	assert.strictEqual(group(Object.create(V4ODataModel.prototype)), "V4");
	assert.strictEqual(group(Object.create(ControlMessageProcessor.prototype)), "Validation");
	assert.strictEqual(group(undefined), "Other", "formatters run with undefined");
});

QUnit.module("MessagingOData - custom response header");

const CUSTOM_HEADER_PATH =
	"/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000007')/__metadata/headers/x-demo-messages";

/** A v2 model whose read succeeds at once and whose cached entity carries `header`. */
function headerModel(sandbox: sinon.SinonSandbox, header: string | undefined) {
	return {
		read: (_path: string, parameters: { success(): void }) => parameters.success(),
		getProperty: sandbox.stub().returns(header),
	};
}

function pressCustomHeader(sandbox: sinon.SinonSandbox, v2: object): sinon.SinonStub {
	const controller = new MessagingOData(CONTROLLER_NAME);
	sandbox.stub(controller, "getView").returns({ getModel: () => v2 } as never);
	stubHandler(sandbox, controller);
	const update = sandbox.stub(Messaging, "updateMessages");
	controller.onV2CustomHeader();
	controller.destroy();
	return update;
}

QUnit.test(
	"the read's x-demo-messages header becomes messages of the v2 model",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const header = JSON.stringify([
			{ severity: "warning", code: "DEMO/1", text: "advisory" },
			{ severity: "info", code: "DEMO/2", text: "note" },
		]);
		const v2 = headerModel(this, header);

		const update = pressCustomHeader(this, v2);

		assert.strictEqual(
			v2.getProperty.firstCall.args[0],
			CUSTOM_HEADER_PATH,
			"Reads the bindable header",
		);
		const [removed, added] = update.firstCall.args as [Message[], Message[]];
		assert.deepEqual(removed, [], "Removes nothing");
		assert.deepEqual(
			added.map((m) => [
				m.getType(),
				m.getCode(),
				m.getMessage(),
				m.getMessageProcessor() === (v2 as unknown),
			]),
			[
				["Warning", "DEMO/1", "advisory", true],
				["Information", "DEMO/2", "note", true],
			],
			"One message per header entry, owned by the v2 model",
		);
		assert.deepEqual(
			added.map((m) => m.getPersistent()),
			[false, false],
			"Transient: a later refresh may replace them",
		);
	},
);

for (const [label, header] of [
	["no header", undefined],
	["malformed JSON", "{"],
	["malformed entries", '[null,{},{"text":123}]'],
	["an empty list", "[]"],
] as const) {
	QUnit.test(
		`a read with ${label} pushes no messages`,
		function (this: sinon.SinonSandbox, assert: Assert) {
			const update = pressCustomHeader(this, headerModel(this, header));

			assert.strictEqual(update.callCount, 0, "Messaging is left alone");
		},
	);
}

QUnit.module("MessagingOData - Layer C");

QUnit.test(
	"a failed V4 HTTP status never publishes the success payload",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, internals, handler, teardown } = initController(this);
		(controller.getView as sinon.SinonStub).returns({ getModel: () => internals._v4Dispatch });
		this.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		).resolves({ getText: (key: string) => key });
		const response = Response.json(
			{ _customError: { text: "ignored", severity: "error", code: "E" } },
			{ status: 503 },
		);
		const parse = this.spy(response, "json");
		this.stub(window, "fetch").resolves(response);
		const error = this.stub(handler, "showError");
		try {
			await controller.onV4LayerC();
			assert.strictEqual(parse.callCount, 0);
			assert.strictEqual(error.callCount, 1);
		} finally {
			teardown();
		}
	},
);

QUnit.test(
	"late V2, V4 and dialog callbacks leave messaging and the disposed model alone",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, internals, handler } = initController(this);
		const read = this.stub(internals._v2Dispatch as V2ODataModel, "read");
		(controller.getView as sinon.SinonStub).returns({
			getModel: (name: string) =>
				name === "v2" ? internals._v2Dispatch : internals._v4Dispatch,
		});
		const on = this.stub();
		(controller.getOwnerComponent as sinon.SinonStub).returns({
			getMessageHandler: () => handler,
			getDialogManager: () => ({ open: () => ({ on, once: this.stub().resolves() }) }),
		});
		const model = controller as unknown as {
			_dispatchedModel: { setProperty(path: string, value: unknown): void };
			_openDispatchedDialog(): void;
		};
		model._openDispatchedDialog();
		const fetchResponse = Promise.withResolvers<Response>();
		const request = this.stub(window, "fetch").returns(fetchResponse.promise);
		controller.onV2LayerC();
		const pending = controller.onV4LayerC();
		controller.onExit();
		const update = this.stub(Messaging, "updateMessages");
		const setProperty = this.spy(model._dispatchedModel, "setProperty");
		const data = { _customError: { text: "late", severity: "warning", code: "W" } };
		(
			read.firstCall.args[1] as {
				success: (data: object, response: { body: string }) => void;
			}
		).success({}, { body: JSON.stringify({ d: data }) });
		fetchResponse.resolve(Response.json(data));
		await pending;
		(on.firstCall.args[1] as () => void)();
		assert.ok(request.firstCall.args[1]?.signal?.aborted, "fetch cancelled on exit");
		assert.strictEqual(update.callCount, 0);
		assert.strictEqual(setProperty.callCount, 0);
		handler.destroy();
		controller.destroy();
	},
);

QUnit.module("MessagingOData - dispatched messages dialog");

QUnit.test(
	"a failed open releases the dialog and retains the unseen messages for retry",
	async function (this: sinon.SinonSandbox, assert) {
		const controller = new MessagingOData(CONTROLLER_NAME);
		const internals = controller as unknown as MessagingODataInternals & {
			_dispatchedModel: { getProperty(path: string): { message: string }[] };
		};
		const failed = {
			on: this.stub().returnsThis(),
			once: this.stub().rejects(new Error("fragment failed")),
		};
		const retry = { on: this.stub().returnsThis(), once: this.stub().resolves() };
		const open = this.stub();
		open.onFirstCall().returns(failed);
		open.onSecondCall().returns(retry);
		this.stub(controller, "getView").returns({} as never);
		this.stub(controller, "getOwnerComponent").returns({
			getDialogManager: () => ({ open }),
		} as never);
		const first = new Message({ type: "Error", message: "first" });
		const second = new Message({ type: "Error", message: "second" });
		try {
			internals._dispatchToDialog([first]);
			await Promise.resolve();
			internals._dispatchToDialog([second]);
			assert.strictEqual(open.callCount, 2, "the next error opens a fresh dialog");
			assert.deepEqual(
				internals._dispatchedModel.getProperty("/messages").map((m) => m.message),
				["first", "second"],
				"an unsuccessful open does not discard messages",
			);
		} finally {
			first.destroy();
			second.destroy();
			controller.destroy();
		}
	},
);

QUnit.test(
	"the dialog reopens after it closes, showing only the new messages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the reset listened to the provider's CLOSE event, which
		// the dialog's own close button and ESC never fire. The dialog stayed
		// flagged open, so later dispatches only piled up rows.
		const controller = new MessagingOData(CONTROLLER_NAME);
		const internals = controller as unknown as {
			_dispatchToDialog(messages: Message[]): void;
			_dispatchedModel: { getProperty(path: string): { message: string }[] };
		};
		const provider = { on: this.stub().returnsThis(), once: this.stub().resolves() };
		const open = this.stub().returns(provider);
		this.stub(controller, "getView").returns({} as never);
		this.stub(controller, "getOwnerComponent").returns({
			getDialogManager: () => ({ open }),
		} as never);
		const first = new Message({ type: "Error", message: "first" });
		const second = new Message({ type: "Error", message: "second" });

		internals._dispatchToDialog([first]);
		const afterClose = provider.on.getCalls().find((c) => c.args[0] === "afterClose")!;
		(afterClose.args[1] as () => void)();
		internals._dispatchToDialog([second]);

		assert.strictEqual(open.callCount, 2, "The dialog opened again");
		assert.deepEqual(
			internals._dispatchedModel.getProperty("/messages").map((m) => m.message),
			["second"],
			"Only the new message is listed",
		);
		first.destroy();
		second.destroy();
		controller.destroy();
	},
);

QUnit.module("MessagingOData - V4 PATCH buttons");

for (const handlerName of ["onV4BatchErrors", "onV4Dispatcher"] as const) {
	QUnit.test(
		`${handlerName} awaits the PATCH before releasing the binding`,
		async function (this: sinon.SinonSandbox, assert: Assert) {
			// Regression: `setProperty` was not awaited, so its rejection
			// escaped as 'Uncaught (in promise)' and the binding was destroyed
			// while the PATCH was still in flight.
			const controller = new MessagingOData(CONTROLLER_NAME);
			let rejectPatch!: (reason: Error) => void;
			const patch = new Promise<void>((_resolve, reject) => (rejectPatch = reject));
			const destroy = this.stub();
			const binding = {
				requestObject: () => Promise.resolve({}),
				getBoundContext: () => ({ setProperty: () => patch }),
				destroy,
			};
			const model = { bindContext: () => binding };
			this.stub(controller, "getView").returns({ getModel: () => model } as never);
			stubHandler(this, controller);

			const pending = controller[handlerName]();
			await new Promise((resolve) => setTimeout(resolve));
			const destroyedEarly = destroy.called;
			rejectPatch(new Error("Failed to update path"));
			await pending;

			assert.strictEqual(destroyedEarly, false, "The binding outlives the PATCH");
			assert.strictEqual(destroy.callCount, 1, "The binding is released afterwards");
			controller.destroy();
		},
	);
}

QUnit.module("MessagingOData - message popover");

QUnit.test(
	"the popover is created once, adopted by the view and toggled on the pressed button",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new MessagingOData(CONTROLLER_NAME);
		const internals = controller as unknown as { _messagePopover?: MessagePopover };
		const addDependent = this.stub();
		this.stub(controller, "getView").returns({ addDependent } as never);
		const toggle = this.stub(MessagePopover.prototype, "toggle");
		const first = { id: "first" } as never;
		const second = { id: "second" } as never;

		controller.onOpenMessagePopover({ getSource: () => first } as never);
		controller.onOpenMessagePopover({ getSource: () => second } as never);

		assert.strictEqual(addDependent.callCount, 1, "adopted once");
		assert.strictEqual(
			addDependent.firstCall.args[0],
			internals._messagePopover,
			"the popover",
		);
		assert.strictEqual(toggle.callCount, 2, "toggled on every press");
		assert.strictEqual(toggle.firstCall.args[0], first, "first opener");
		assert.strictEqual(toggle.secondCall.args[0], second, "second opener");
		internals._messagePopover?.destroy();
		controller.destroy();
	},
);
