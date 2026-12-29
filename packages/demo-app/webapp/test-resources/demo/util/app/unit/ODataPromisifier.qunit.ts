import MessageToast from "sap/m/MessageToast";
import { InvisibleMessageMode } from "sap/ui/core/library";
import Filter from "sap/ui/model/Filter";
import Sorter from "sap/ui/model/Sorter";
import JSONModel from "sap/ui/model/json/JSONModel";
import ODataPromisifier from "demo/util/app/controller/ODataPromisifier.controller";

const CONTROLLER_NAME = "demo.util.app.controller.ODataPromisifier";

/** The controller's collaborators, reached through the internals-cast pattern. */
type ODataPromisifierInternals = {
	_odata: Partial<Record<"callFunction" | "createKey" | "read" | "update", sinon.SinonStub>>;
	_odataV4: {
		requestObject?: sinon.SinonStub;
		requestList?: sinon.SinonStub;
		invoke?: sinon.SinonStub;
		submitBatch?: sinon.SinonStub;
	};
	getResourceBundle(): Promise<unknown>;
	announce(text: string, mode: InvisibleMessageMode): void;
};

/** A controller whose view model, component and bundle are stubbed; returns it with its result model. */
function setUp(sandbox: sinon.SinonSandbox): {
	controller: ODataPromisifier;
	internals: ODataPromisifierInternals;
	model: JSONModel;
	showError: sinon.SinonStub;
	announce: sinon.SinonStub;
} {
	const controller = new ODataPromisifier(CONTROLLER_NAME);
	const internals = controller as unknown as ODataPromisifierInternals;
	const model = new JSONModel({});
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	const showError = sandbox.stub();
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageHandler: () => ({ showError }),
	} as never);
	sandbox.stub(internals, "getResourceBundle").resolves({
		getText: (key: string, args: string[] = []) => [key, ...args].join("|"),
	});
	const announce = sandbox.stub(internals, "announce");
	return { controller, internals, model, showError, announce };
}

QUnit.module("ODataPromisifier - teardown");

QUnit.test(
	"a retained task is released even after its detail controls have gone",
	function (this: sinon.SinonSandbox, assert) {
		const { controller } = setUp(this);
		const setKeepAlive = this.stub();
		(controller as unknown as { _keptTask: unknown })._keptTask = { setKeepAlive };
		this.stub(controller, "byId").returns(undefined);
		controller.onExit();
		assert.ok(setKeepAlive.calledOnceWithExactly(false));
		controller.destroy();
	},
);

QUnit.test(
	"an in-flight result cannot publish or announce after exit",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, internals, model, announce, showError } = setUp(this);
		const task = Promise.withResolvers<unknown>();
		internals._odataV4 = { requestObject: this.stub().returns(task.promise) };
		const pending = controller.onV4Read();
		await Promise.resolve();
		controller.onExit();
		const write = this.spy(model, "setData");
		task.reject(new Error("late"));
		await pending;
		assert.strictEqual(write.callCount, 0);
		assert.strictEqual(announce.callCount, 0);
		assert.strictEqual(showError.callCount, 0);
		controller.destroy();
	},
);

QUnit.test(
	"an in-flight copy cannot notify after exit",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, model, announce } = setUp(this);
		model.setData({ payload: "before" });
		const copy = Promise.withResolvers<void>();
		const write = this.stub(navigator.clipboard, "writeText").returns(copy.promise);
		const toast = this.stub(MessageToast, "show");
		const pending = controller.onCopyResult();
		model.setProperty("/payload", "later");
		await Promise.resolve();
		controller.onExit();
		copy.resolve();
		await pending;
		assert.ok(write.calledOnceWithExactly("before"), "copy the payload the user clicked");
		assert.strictEqual(announce.callCount, 0);
		assert.strictEqual(toast.callCount, 0);
		controller.destroy();
	},
);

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

		assert.strictEqual(
			model.getProperty("/payload"),
			"HTTP request failed\n\nHTTP 500",
			"Message",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a V2 rejection keeps the HTTP status and the response body in the pane",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the pane kept only `err.message` ("HTTP request failed"),
		// dropping why the backend refused the call.
		const { controller, internals, model } = setUp(this);
		internals._odata = {
			callFunction: this.stub().rejects({
				message: "HTTP request failed",
				statusCode: 400,
				statusText: "Bad Request",
				responseText: '{"error":{"code":"EWM/LOCK/001"}}',
			}),
		};

		await controller.onV2ConfirmLocked();

		assert.strictEqual(
			model.getProperty("/payload"),
			[
				"HTTP request failed",
				"HTTP 400 Bad Request",
				JSON.stringify({ error: { code: "EWM/LOCK/001" } }, null, 2),
			].join("\n\n"),
		);
		controller.destroy();
	},
);

QUnit.test(
	"the pane and the dialog name the call by the pressed button's text",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: they used code-style labels such as
		// "V4 requestObject (parse failure)", which match no button.
		const { controller, internals, model, showError } = setUp(this);
		internals._odataV4 = { requestObject: this.stub().rejects(new Error("schema mismatch")) };

		await controller.onV4ParseFailure();

		assert.strictEqual(model.getProperty("/operation"), "V4: odataPromisifier.v4ParseFailure");
		assert.strictEqual(
			showError.firstCall.args[0],
			"odataPromisifier.callFailed|V4: odataPromisifier.v4ParseFailure|schema mismatch",
			"the dialog carries the reason",
		);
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
		assert.strictEqual(
			showError.callCount,
			1,
			"an aborted request is not in Messaging: dialog",
		);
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

QUnit.module("ODataPromisifier - coverage and read-back");

/** A `createKey` stand-in whose result names the order, so a handler's target is visible. */
function fakeCreateKey(sandbox: sinon.SinonSandbox): sinon.SinonStub {
	return sandbox
		.stub()
		.callsFake(
			(set: string, keys: { WarehouseOrder: string }) =>
				`${set}(order=${keys.WarehouseOrder})`,
		);
}

QUnit.test(
	"reading the created order targets the created key, not the seeded one",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setUp(this);
		const read = this.stub().resolves({});
		internals._odata = { createKey: fakeCreateKey(this), read };

		await controller.onV2ReadCreated();
		await controller.onV2Read();

		assert.strictEqual(
			read.firstCall.args[0],
			"/WarehouseOrderSet(order=9999999)",
			"created key",
		);
		assert.strictEqual(
			read.secondCall.args[0],
			"/WarehouseOrderSet(order=1000001)",
			"seeded key",
		);
		controller.destroy();
	},
);

QUnit.test(
	"the filtered read sends a filter and a sorter on the task set",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setUp(this);
		const read = this.stub().resolves([]);
		internals._odata = { read };

		await controller.onV2ReadFiltered();

		const [path, options] = read.firstCall.args as [
			string,
			{ filters: Filter[]; sorters: Sorter[] },
		];
		assert.strictEqual(path, "/WarehouseTaskSet", "path");
		assert.strictEqual(options.filters[0].getPath(), "WarehouseOrder", "filter path");
		assert.strictEqual(options.sorters[0].getPath(), "WarehouseTask", "sorter path");
		assert.strictEqual(options.sorters[0].isDescending(), true, "sorted descending");
		controller.destroy();
	},
);

QUnit.test(
	"the If-Match update passes eTag '*'",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setUp(this);
		const update = this.stub().resolves(undefined);
		internals._odata = { createKey: fakeCreateKey(this), update };

		await controller.onV2UpdateIfMatch();

		assert.deepEqual(update.firstCall.args[2], { eTag: "*" }, "third argument");
		controller.destroy();
	},
);

QUnit.test(
	"the V4 task list pages, sorts and uses a parser that demands an array",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setUp(this);
		const requestList = this.stub().resolves([]);
		internals._odataV4 = { requestList };

		await controller.onV4ListTasks();

		const options = requestList.firstCall.args[1] as {
			length: number;
			sorters: Sorter;
			parse: (value: unknown) => unknown;
		};
		assert.strictEqual(options.length, 2, "length");
		assert.strictEqual(options.sorters.getPath(), "WarehouseTask", "sorter");
		assert.strictEqual(options.sorters.isDescending(), true, "sorted descending");
		assert.deepEqual(options.parse([1]), [1], "an array passes");
		let thrown = false;
		try {
			options.parse({});
		} catch {
			thrown = true;
		}
		assert.ok(thrown, "a non-array throws");
		controller.destroy();
	},
);

QUnit.test(
	"the incomplete-key read omits part of the key; the unknown invoke names no operation of the service",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = setUp(this);
		const requestObject = this.stub().rejects(new Error("incomplete key"));
		const invoke = this.stub().rejects(new Error("no ActionImport"));
		internals._odataV4 = { requestObject, invoke };

		await controller.onV4ReadIncompleteKey();
		await controller.onV4InvokeUnknown();

		const target = requestObject.firstCall.args[0] as { key: Record<string, string> };
		assert.notOk("WarehouseOrder" in target.key, "key lacks WarehouseOrder");
		assert.strictEqual(invoke.firstCall.args[0], "NoSuchOperation", "operation");
		controller.destroy();
	},
);

QUnit.module("ODataPromisifier - announcements and copy");

QUnit.test(
	"a settled call is announced politely, resolved and rejected alike",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, announce } = setUp(this);
		internals._odataV4 = { requestObject: this.stub().resolves({}) };
		await controller.onV4Read();
		internals._odataV4 = { requestObject: this.stub().rejects(new Error("x")) };
		await controller.onV4Read();

		assert.deepEqual(
			announce.getCalls().map((call) => call.args),
			[
				[
					"odataPromisifier.announce.resolved|V4: odataPromisifier.v4Read",
					InvisibleMessageMode.Polite,
				],
				[
					"odataPromisifier.announce.rejected|V4: odataPromisifier.v4Read",
					InvisibleMessageMode.Polite,
				],
			],
			"one polite announcement per call, keyed by outcome",
		);
		controller.destroy();
	},
);

QUnit.test(
	"copy writes the payload to the clipboard and announces it",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, announce } = setUp(this);
		model.setData({ payload: "{}" });
		const writeText = this.stub(navigator.clipboard, "writeText").resolves();
		const toast = this.stub(MessageToast, "show");

		await controller.onCopyResult();

		assert.strictEqual(writeText.firstCall.args[0], "{}", "payload copied");
		assert.strictEqual(toast.firstCall.args[0], "odataPromisifier.copied", "toast shown");
		assert.deepEqual(
			announce.firstCall.args,
			["odataPromisifier.copied", InvisibleMessageMode.Polite],
			"announced politely",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a refused clipboard write is announced as a failure",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, announce } = setUp(this);
		model.setData({ payload: "{}" });
		this.stub(navigator.clipboard, "writeText").rejects(new Error("denied"));
		this.stub(MessageToast, "show");

		await controller.onCopyResult();

		assert.strictEqual(
			announce.firstCall.args[0],
			"odataPromisifier.copyFailed",
			"failure text",
		);
		controller.destroy();
	},
);
