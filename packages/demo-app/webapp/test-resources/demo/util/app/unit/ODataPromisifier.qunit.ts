import JSONModel from "sap/ui/model/json/JSONModel";
import ODataPromisifier from "demo/util/app/controller/ODataPromisifier.controller";

const CONTROLLER_NAME = "demo.util.app.controller.ODataPromisifier";

/** The controller's collaborators, reached through the internals-cast pattern. */
type ODataPromisifierInternals = {
	_odata: { callFunction: sinon.SinonStub };
	_odataV4: {
		requestObject?: sinon.SinonStub;
		invoke?: sinon.SinonStub;
		submitBatch?: sinon.SinonStub;
	};
	getResourceBundle(): Promise<unknown>;
};

/** A controller whose view model, component and bundle are stubbed; returns it with its result model. */
function setUp(sandbox: sinon.SinonSandbox): {
	controller: ODataPromisifier;
	internals: ODataPromisifierInternals;
	model: JSONModel;
	showError: sinon.SinonStub;
} {
	const controller = new ODataPromisifier(CONTROLLER_NAME);
	const internals = controller as unknown as ODataPromisifierInternals;
	const model = new JSONModel({});
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	const showError = sandbox.stub();
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageHandler: () => ({ showError }),
	} as never);
	sandbox.stub(internals, "getResourceBundle").resolves({ getText: () => "failed" });
	return { controller, internals, model, showError };
}

QUnit.module("ODataPromisifier - rejected calls");

QUnit.test(
	"a V2 rejection shows the error's message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: V2 rejects with a plain error object, not an `Error`, so
		// an `instanceof Error` check fell through to `String(err)` and the
		// result pane read '[object Object]'.
		const { controller, internals, model } = setUp(this);
		internals._odata = {
			callFunction: this.stub().rejects({
				message: "HTTP request failed",
				statusCode: "500",
			}),
		};

		await controller.onV2ConfirmLocked();

		assert.strictEqual(model.getProperty("/payload"), "HTTP request failed", "Message");
		controller.destroy();
	},
);

QUnit.test(
	"a V2 backend error is left to Messaging; an aborted call shows a dialog",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: _run showed its own dialog for every rejection, so a V2
		// backend failure, which the V2 model already reports to Messaging, opened two.
		const { controller, internals, showError } = setUp(this);
		internals._odata = {
			callFunction: this.stub().rejects({ message: "Order locked", statusCode: "400" }),
		};

		await controller.onV2ConfirmLocked();
		assert.strictEqual(showError.callCount, 0, "backend error: no second dialog");

		internals._odata = {
			callFunction: this.stub().rejects({ message: "Request aborted", statusCode: 0 }),
		};
		await controller.onV2ConfirmLocked();
		assert.strictEqual(showError.callCount, 1, "an aborted request is not in Messaging: dialog");
		controller.destroy();
	},
);

QUnit.module("ODataPromisifier - V4 helper");

QUnit.test(
	"a resolved V4 read writes the payload to the result pane",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = setUp(this);
		internals._odataV4 = {
			requestObject: this.stub().resolves({ WarehouseOrder: "1000001" }),
		};

		await controller.onV4Read();

		assert.strictEqual(model.getProperty("/status"), "resolved", "Status");
		assert.strictEqual(
			model.getProperty("/payload"),
			JSON.stringify({ WarehouseOrder: "1000001" }, null, 2),
			"Payload",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a rejected V4 invoke shows the error's message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = setUp(this);
		internals._odataV4 = {
			invoke: this.stub().rejects(new Error("Cannot confirm tasks of locked order 1000001")),
		};

		await controller.onV4Confirm();

		assert.strictEqual(model.getProperty("/status"), "rejected", "Status");
		assert.strictEqual(
			model.getProperty("/payload"),
			"Cannot confirm tasks of locked order 1000001",
			"Message",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a V4 backend error is left to Messaging; other rejections show a dialog",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: _run showed its own dialog for every rejection, so a V4
		// backend failure, which UI5 already reports to Messaging, opened two.
		const backend = Object.assign(new Error("Cannot confirm"), { status: 400 });
		const { controller, internals, showError } = setUp(this);
		internals._odataV4 = { invoke: this.stub().rejects(backend) };

		await controller.onV4Confirm();
		assert.strictEqual(showError.callCount, 0, "backend error: no second dialog");

		internals._odataV4 = {
			invoke: this.stub().resolves({}),
			submitBatch: this.stub().rejects(new AggregateError([backend], "1 of 2 calls failed")),
		};
		await controller.onV4ConfirmBatch();
		assert.strictEqual(showError.callCount, 0, "batch of backend errors: no second dialog");

		internals._odataV4 = { invoke: this.stub().rejects(new Error("invalid operation name")) };
		await controller.onV4Confirm();
		assert.strictEqual(showError.callCount, 1, "a client-side error still shows a dialog");
		controller.destroy();
	},
);
