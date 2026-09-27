import JSONModel from "sap/ui/model/json/JSONModel";
import WebSocketDemo from "demo/util/app/controller/WebSocketDemo.controller";

const CONTROLLER_NAME = "demo.util.app.controller.WebSocketDemo";

/** The controller's collaborators, reached through the internals-cast pattern. */
type WebSocketDemoInternals = {
	wsService: { isPCP(): boolean };
	wsRouter: { sendAction: sinon.SinonStub };
	_handleOpen(): void;
};

/**
 * A controller whose view serves `playground` from `state`, with the
 * component's service (open in plain mode) and router replaced by stubs.
 * `onInit` is not run, so nothing connects.
 */
function stubController(
	sandbox: sinon.SinonSandbox,
	state: Record<string, unknown>,
): { controller: WebSocketDemo; internals: WebSocketDemoInternals; model: JSONModel } {
	const controller = new WebSocketDemo(CONTROLLER_NAME);
	const internals = controller as unknown as WebSocketDemoInternals;
	const model = new JSONModel({ feed: [], eventLog: "", ...state });
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	internals.wsService = { isPCP: () => false };
	internals.wsRouter = { sendAction: sandbox.stub() };
	return { controller, internals, model };
}

QUnit.module("WebSocketDemo - connection mode");

QUnit.test(
	"a reconnect resyncs the PCP toggle to the mode the service opened in",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: ticking Use PCP during a retry left the toggle ticked
		// after the service reopened in plain mode, so the status and every
		// feed entry claimed PCP while the wire was plain.
		const { controller, internals, model } = stubController(this, { usePcp: true });

		internals._handleOpen();

		assert.strictEqual(model.getProperty("/usePcp"), false, "The toggle follows the service");
		controller.destroy();
	},
);

QUnit.module("WebSocketDemo - custom action");

QUnit.test(
	"an empty action is sent as empty, not as PING",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: `|| "PING"` swapped a cleared Action input for PING, so
		// the preview showed the empty action while the feed logged PING.
		const { controller, internals } = stubController(this, { sendAction: "", sendPayload: "" });

		controller.onSendCustom();

		assert.strictEqual(internals.wsRouter.sendAction.firstCall.args[0], "", "Sent action");
		controller.destroy();
	},
);
