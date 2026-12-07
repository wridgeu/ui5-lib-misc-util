import MessageToast from "sap/m/MessageToast";
import MessageType from "sap/ui/core/message/MessageType";
import MessageHandler, {
	ErrorCategory,
	MessageDisplayMode,
} from "ui5/misc/util/messaging/MessageHandler";
import JSONModel from "sap/ui/model/json/JSONModel";
import Messaging from "demo/util/app/controller/Messaging.controller";

QUnit.module("demo.util.app.controller.Messaging");

QUnit.test("describeConfirmResult keeps Escape (-1) distinct from Cancel (1)", (assert) => {
	assert.strictEqual(Messaging.describeConfirmResult(0), "confirmed");
	assert.strictEqual(Messaging.describeConfirmResult(1), "cancelled");
	assert.strictEqual(Messaging.describeConfirmResult(-1), "dismissed");
});

QUnit.test("buildHttpError keeps status 0 (NETWORK) instead of dropping it", (assert) => {
	assert.strictEqual(Messaging.buildHttpError(0).status, 0);
	assert.strictEqual(Messaging.buildHttpError(404).status, 404);
});

QUnit.test("handleHttpError hands the built status to the categorizer", (assert) => {
	const handler = new MessageHandler();
	const seen: (number | undefined)[] = [];
	handler.setCategorize((error, status) => {
		seen.push(status);
		return Messaging.customCategorize(error, status);
	});
	const show = sinon.stub(handler, "show");
	handler.handleHttpError(Messaging.buildHttpError(409), "x", { logToConsole: false });
	handler.handleHttpError(Messaging.buildHttpError(0), "x", { logToConsole: false });
	assert.deepEqual(seen, [409, 0]);
	assert.strictEqual(show.callCount, 2);
	show.restore();
	handler.destroy();
});

QUnit.test("customCategorize differs from the default mapping", (assert) => {
	const error = Messaging.buildHttpError(404);
	const notFound = Messaging.customCategorize(error, 404);
	assert.strictEqual(notFound.category, ErrorCategory.BusinessLogic, "default would be NotFound");
	assert.strictEqual(notFound.type, MessageType.Warning);
	assert.strictEqual(notFound.displayMode, MessageDisplayMode.Popover);
	assert.strictEqual(Messaging.customCategorize(error, 500).category, ErrorCategory.Technical);
});

QUnit.test("customCategorize never routes an error to a toast", (assert) => {
	// Regression: every status, 401 and 500 included, became a Warning toast.
	const error = Messaging.buildHttpError(0);
	const sessionExpired = Messaging.customCategorize(error, 401);
	assert.strictEqual(sessionExpired.type, MessageType.Error, "401 is an error");
	assert.strictEqual(sessionExpired.displayMode, MessageDisplayMode.Box, "401 blocks");
	const serverError = Messaging.customCategorize(error, 500);
	assert.strictEqual(serverError.type, MessageType.Error, "500 is an error");
	assert.strictEqual(serverError.displayMode, MessageDisplayMode.Popover, "500 is listed");
	for (const status of [0, 400, 401, 403, 404, 409, 422, 500]) {
		assert.notStrictEqual(
			Messaging.customCategorize(error, status).displayMode,
			MessageDisplayMode.Toast,
			`${status}: no toast`,
		);
	}
});

QUnit.test(
	"text() asks the bundle without an arguments array, keeping apostrophes",
	async (assert) => {
		// Regression: an empty array makes ResourceBundle run MessageFormat, which swallows apostrophes.
		const controller = new Messaging("demo.util.app.controller.Messaging");
		const getText = sinon.stub().returns("a dialog's state");
		const internals = controller as unknown as {
			getResourceBundle(): Promise<unknown>;
			text(key: string): Promise<string>;
		};
		sinon.stub(internals, "getResourceBundle").resolves({ getText });

		await internals.text("quoted");

		assert.ok(getText.calledWithExactly("quoted"), "no second argument reaches getText");
		controller.destroy();
	},
);

QUnit.test(
	"the custom categorizer applies on the Messaging page only, not on pages visited after it",
	(assert) => {
		// The router keeps views alive, so onExit never runs on navigation: the page has to follow the route.
		const controller = new Messaging("demo.util.app.controller.Messaging");
		const categorizers: unknown[] = [];
		let visit: (name: string) => void = () => undefined;
		let model: unknown;
		sinon
			.stub(controller, "getView")
			.returns({ setModel: (m: unknown) => (model = m), getModel: () => model } as never);
		sinon.stub(controller, "getOwnerComponent").returns({
			getMessageHandler: () => ({ setCategorize: (fn: unknown) => categorizers.push(fn) }),
		} as never);
		sinon.stub(controller, "getRouter").returns({
			attachRouteMatched: (fn: (event: unknown) => void, listener: object) => {
				visit = (name) => fn.call(listener, { getParameter: () => name });
			},
			detachRouteMatched: () => undefined,
		} as never);
		controller.onInit();
		controller.onCategorizerChange({ getParameter: () => true } as never);
		assert.strictEqual(categorizers.at(-1), Messaging.customCategorize, "on while switched on");

		visit("messagingOData");
		assert.strictEqual(categorizers.at(-1), undefined, "default categorizer on another page");

		visit("messaging");
		assert.strictEqual(
			categorizers.at(-1),
			Messaging.customCategorize,
			"back on the page, back on",
		);
		controller.destroy();
	},
);

QUnit.module("Messaging - handlers");

type Fixture = ReturnType<typeof setup>;

function setup(sandbox: sinon.SinonSandbox, text = (key: string) => key) {
	const controller = new Messaging("demo.util.app.controller.Messaging");
	const handler = {
		show: sandbox.stub(),
		showSuccess: sandbox.stub(),
		showWarning: sandbox.stub(),
		showInfo: sandbox.stub(),
		addMessage: sandbox.stub(),
		clearMessages: sandbox.stub(),
		handleHttpError: sandbox.stub(),
		setCategorize: sandbox.stub(),
	};
	const router = { attachRouteMatched: sandbox.stub(), detachRouteMatched: sandbox.stub() };
	let model: unknown;
	sandbox
		.stub(controller, "getView")
		.returns({ setModel: (m: unknown) => (model = m), getModel: () => model } as never);
	sandbox
		.stub(controller, "getOwnerComponent")
		.returns({ getMessageHandler: () => handler } as never);
	sandbox.stub(controller, "getRouter").returns(router as never);
	sandbox
		.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		)
		.resolves({ getText: text });
	controller.onInit();
	return { controller, handler, router, model: () => model as JSONModel };
}

function categorizerAfterVisit({ router, handler }: Fixture): unknown {
	const [fn, listener] = router.attachRouteMatched.firstCall.args as [
		(event: unknown) => void,
		object,
	];
	fn.call(listener, { getParameter: () => "messaging" });
	return handler.setCategorize.lastCall.args[0];
}

QUnit.test(
	"the playground model starts with overrides and the custom categorizer off",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const fixture = setup(this);
		assert.strictEqual(fixture.model().getProperty("/applyOverrides"), false);
		assert.strictEqual(fixture.model().getProperty("/customCategorizer"), false);
		assert.strictEqual(
			categorizerAfterVisit(fixture),
			undefined,
			"default categorizer on first visit",
		);

		fixture.controller.onHandleHttpError();
		assert.deepEqual(
			fixture.handler.handleHttpError.firstCall.args[2],
			{},
			"no builder overrides",
		);
		fixture.controller.destroy();
	},
);

QUnit.test(
	"onExit detaches the route listener and restores the default categorizer",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const fixture = setup(this);
		fixture.controller.onCategorizerChange({ getParameter: () => true } as never);
		assert.strictEqual(
			fixture.handler.setCategorize.lastCall.args[0],
			Messaging.customCategorize,
		);

		fixture.controller.onExit();

		const attached = fixture.router.attachRouteMatched.firstCall.args;
		assert.ok(
			fixture.router.detachRouteMatched.calledOnceWithExactly(attached[0], attached[1]),
			"detaches what onInit attached",
		);
		assert.strictEqual(fixture.handler.setCategorize.lastCall.args[0], undefined);
		fixture.controller.destroy();
	},
);

QUnit.test(
	"onExit tolerates missing router during FLP Component.destroy() teardown",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const fixture = setup(this);
		fixture.controller.onCategorizerChange({ getParameter: () => true } as never);
		(fixture.controller.getRouter as unknown as sinon.SinonStub).returns(undefined);

		fixture.controller.onExit();

		assert.strictEqual(
			fixture.handler.setCategorize.lastCall.args[0],
			undefined,
			"still clears custom categorizer when router is already destroyed",
		);
		fixture.controller.destroy();
	},
);

QUnit.test(
	"text() keeps an empty translation instead of falling back to the key",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = setup(this, () => "");
		const internals = controller as unknown as { text(key: string): Promise<string> };
		assert.strictEqual(await internals.text("k"), "");
		controller.destroy();
	},
);

QUnit.test(
	"the show buttons forward the translated text to the matching handler method",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handler } = setup(this);
		await controller.onShowSuccess();
		await controller.onShowWarning();
		await controller.onShowInfo();
		assert.ok(handler.showSuccess.calledOnceWithExactly("messaging.textSuccess"));
		assert.ok(handler.showWarning.calledOnceWithExactly("messaging.textWarning"));
		assert.ok(handler.showInfo.calledOnceWithExactly("messaging.textInfo"));
		controller.destroy();
	},
);

QUnit.test(
	"onShowCustomMessage passes the builder text, type and mode",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handler } = setup(this);
		controller.onShowCustomMessage();
		assert.deepEqual(handler.show.firstCall.args[0], {
			type: MessageType.Success,
			text: "Hello from playground",
			displayMode: MessageDisplayMode.Toast,
		});
		controller.destroy();
	},
);

QUnit.test(
	"onAddMessage and onClearMessages call the handler and toast",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const toast = this.stub(MessageToast, "show");
		const { controller, handler } = setup(this);
		await controller.onAddMessage();
		assert.ok(
			handler.addMessage.calledOnceWithExactly({
				type: MessageType.Warning,
				text: "messaging.textUnsaved",
			}),
		);
		assert.strictEqual(toast.lastCall.args[0], "messaging.toastAdded");

		await controller.onClearMessages();
		assert.ok(handler.clearMessages.calledOnce);
		assert.strictEqual(toast.lastCall.args[0], "messaging.toastCleared");
		controller.destroy();
	},
);

QUnit.test(
	"the confirm onClose toasts the label for the clicked result",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const toast = this.stub(MessageToast, "show");
		const { controller, handler } = setup(this);
		const confirm = this.stub();
		(handler as unknown as { confirm: unknown }).confirm = confirm;
		await controller.onConfirm();
		const options = confirm.firstCall.args[0] as { onClose(index: number): Promise<void> };

		await options.onClose(1);

		assert.ok(toast.calledOnceWithExactly("messaging.confirm.cancelled"));
		controller.destroy();
	},
);
