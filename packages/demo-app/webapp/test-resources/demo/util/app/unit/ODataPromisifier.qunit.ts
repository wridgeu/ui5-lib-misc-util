import JSONModel from "sap/ui/model/json/JSONModel";
import ODataPromisifier from "demo/util/app/controller/ODataPromisifier.controller";

const CONTROLLER_NAME = "demo.util.app.controller.ODataPromisifier";

/** The controller's collaborators, reached through the internals-cast pattern. */
type ODataPromisifierInternals = {
	_odata: { callFunction: sinon.SinonStub };
	getResourceBundle(): Promise<unknown>;
};

QUnit.module("ODataPromisifier - rejected calls");

QUnit.test(
	"a V2 rejection shows the error's message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: V2 rejects with a plain error object, not an `Error`, so
		// an `instanceof Error` check fell through to `String(err)` and the
		// result pane read '[object Object]'.
		const controller = new ODataPromisifier(CONTROLLER_NAME);
		const internals = controller as unknown as ODataPromisifierInternals;
		const model = new JSONModel({});
		this.stub(controller, "getView").returns({ getModel: () => model } as never);
		this.stub(controller, "getOwnerComponent").returns({
			getMessageHandler: () => ({ showError: this.stub() }),
		} as never);
		this.stub(internals, "getResourceBundle").resolves({ getText: () => "failed" });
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
