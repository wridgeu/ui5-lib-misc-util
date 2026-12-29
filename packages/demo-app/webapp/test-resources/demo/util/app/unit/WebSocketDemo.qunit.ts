import { parsePayload } from "demo/util/app/model/parsers";
import { websocket } from "demo/util/app/model/formatter";
import { InvisibleMessageMode } from "sap/ui/core/library";
import JSONModel from "sap/ui/model/json/JSONModel";
import WebSocketDemo from "demo/util/app/controller/WebSocketDemo.controller";

const CONTROLLER_NAME = "demo.util.app.controller.WebSocketDemo";

/** The controller's collaborators, reached through the internals-cast pattern. */
type WebSocketDemoInternals = {
	wsService: {
		isPCP(): boolean;
		isConnected(): boolean;
		isConnecting(): boolean;
		close: sinon.SinonStub;
		setupConnection: sinon.SinonStub;
		reconnect: sinon.SinonStub;
		send: sinon.SinonStub;
	};
	wsRouter: { sendAction: sinon.SinonStub };
	_handleOpen(): void;
	_handleRetryScheduled(event: { getParameter(name: string): unknown }): void;
	_handleRetryMaxAttemptsReached(event: { getParameter(name: string): unknown }): void;
	_handleClose(event: { getParameter(name: string): unknown }): void;
	_handleError(): void;
	_handleRetryReset(): void;
	announce: sinon.SinonStub;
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
	internals.wsService = {
		isPCP: () => false,
		isConnected: () => false,
		isConnecting: () => false,
		close: sandbox.stub(),
		setupConnection: sandbox.stub(),
		reconnect: sandbox.stub(),
		send: sandbox.stub(),
	};
	internals.announce = sandbox.stub();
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

QUnit.module("WebSocketDemo - connect");

for (const [name, url] of [
	["onConnect", "/ws/notifications"],
	["onConnectFailing", "/ws/notifications-broken"],
] as const) {
	QUnit.test(
		`${name} without a bound socket connects without a spurious manual close`,
		function (this: sinon.SinonSandbox, assert: Assert) {
			// Regression: an unconditional close() logged and announced "Disconnected (manual)"
			// before the first connect. setupConnection() itself resets an exhausted retry budget.
			const { controller, internals, model } = stubController(this, {
				retryExhausted: true,
				retryState: "exhausted",
			});
			controller[name]();

			assert.ok(internals.wsService.close.notCalled, "no close()");
			assert.strictEqual(internals.wsService.setupConnection.lastCall.args[0], url, "URL");
			assert.strictEqual(model.getProperty("/retryExhausted"), false, "exhausted flag reset");
			assert.strictEqual(model.getProperty("/retryState"), "idle", "retry state reset");
			controller.destroy();
		},
	);
}

QUnit.test(
	"connecting while a socket is still opening closes it first to switch endpoints",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals } = stubController(this, {});
		internals.wsService.isConnecting = () => true;

		controller.onConnectFailing();

		assert.ok(internals.wsService.close.calledOnce, "close() called");
		assert.ok(
			internals.wsService.close.calledBefore(internals.wsService.setupConnection),
			"close() precedes setupConnection",
		);
		controller.destroy();
	},
);

QUnit.test(
	"Reconnect uses the service's reconnect() and resets the retry row",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, {
			retryExhausted: true,
			retryState: "exhausted",
		});

		controller.onReconnect();

		assert.ok(internals.wsService.reconnect.calledOnce, "reconnect() called");
		assert.ok(internals.wsService.setupConnection.notCalled, "no manual setupConnection");
		assert.ok(internals.wsService.close.notCalled, "no manual close");
		assert.strictEqual(model.getProperty("/retryState"), "idle", "retry state reset");
		controller.destroy();
	},
);

QUnit.test(
	"Disconnect logs the user action before the close it causes",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the newest-first log showed "close()" above "close (manual)".
		const { controller, internals, model } = stubController(this, {});
		internals.wsService.close.callsFake(() =>
			internals._handleClose({ getParameter: () => undefined }),
		);

		controller.onDisconnect();

		const [newest, older] = (model.getProperty("/eventLog") as string).split("\n");
		assert.ok(newest.endsWith("close (manual)"), "the effect is newest");
		assert.ok(older.endsWith("close()"), "the action comes before it");
		controller.destroy();
	},
);

QUnit.test(
	"a manual close shows a neutral status",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, {});

		internals._handleClose({ getParameter: () => undefined });

		assert.strictEqual(model.getProperty("/statusState"), "None", "not Information blue");
		controller.destroy();
	},
);

QUnit.module("WebSocketDemo - status");

QUnit.test(
	"an abnormal close with no retry pending reports stopped; a manual close stays idle",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, { retryState: "idle" });
		const closeEvent = (code?: number) => ({ getParameter: () => code });

		internals._handleClose(closeEvent(1006));
		assert.strictEqual(model.getProperty("/retryState"), "stopped", "abnormal close");
		assert.ok(
			String(model.getProperty("/lastEvent")).includes("1006"),
			"last event names the code",
		);

		model.setProperty("/retryState", "idle");
		internals._handleClose(closeEvent(undefined));
		assert.strictEqual(model.getProperty("/retryState"), "idle", "manual close");
		controller.destroy();
	},
);

QUnit.test(
	"a close after the retries gave up keeps exhausted and is announced politely",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, { retryState: "exhausted" });

		internals._handleClose({ getParameter: () => 1006 });

		assert.strictEqual(model.getProperty("/retryState"), "exhausted", "not overwritten");
		assert.deepEqual(
			internals.announce.firstCall.args,
			["Disconnected (1006)", InvisibleMessageMode.Polite],
			"announced politely",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a scheduled retry shows scheduled; giving up shows exhausted and interrupts the reader",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, { retryState: "idle" });
		const params = (values: Record<string, unknown>) => ({
			getParameter: (name: string) => values[name],
		});

		internals._handleRetryScheduled(params({ attempt: 1, delay: 300 }));
		assert.strictEqual(model.getProperty("/retryState"), "scheduled");
		assert.ok(internals.announce.notCalled, "a routine retry is not announced");

		internals._handleRetryMaxAttemptsReached(params({ attempts: 3 }));
		assert.strictEqual(model.getProperty("/retryState"), "exhausted");
		assert.deepEqual(
			internals.announce.firstCall.args,
			["Retry gave up after 3 attempts", InvisibleMessageMode.Assertive],
			"announced assertively",
		);
		controller.destroy();
	},
);

QUnit.test(
	"open announces politely and records the reconnect",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, {});

		internals._handleOpen();

		assert.ok(internals.announce.calledOnce, "announced once");
		assert.strictEqual(
			internals.announce.firstCall.args[1],
			InvisibleMessageMode.Polite,
			"politely",
		);
		assert.ok(
			String(model.getProperty("/lastEvent")).startsWith("Connected"),
			"last event set on open",
		);
		assert.strictEqual(model.getProperty("/svcState"), "isConnected: false, isPCP: false");
		controller.destroy();
	},
);

QUnit.module("WebSocketDemo - feeds");

QUnit.test(
	"changing the next connection mode does not relabel live frames",
	function (this: sinon.SinonSandbox, assert) {
		const { controller, internals, model } = stubController(this, {
			usePcp: true,
			sendAction: "PING",
		});
		controller.onSendCustom();
		assert.strictEqual(model.getProperty("/feed/0/mode"), "plain");
		model.setProperty("/usePcp", false);
		internals.wsService.isPCP = () => true;
		controller.onSendCustom();
		assert.strictEqual(model.getProperty("/feed/0/mode"), "pcp");
		controller.destroy();
	},
);

QUnit.test(
	"the clear handlers empty their own feed only",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, {
			rawFeed: [{ at: "t" }],
			feed: [{ at: "t" }],
			eventLog: "x",
		});

		controller.onClearRawFeed();
		assert.deepEqual(model.getProperty("/rawFeed"), [], "raw cleared");
		assert.strictEqual((model.getProperty("/feed") as unknown[]).length, 1, "action kept");

		controller.onClearFeed();
		assert.deepEqual(model.getProperty("/feed"), [], "action cleared");
		assert.strictEqual(model.getProperty("/eventLog"), "x", "log kept");

		controller.onClearLog();
		assert.strictEqual(model.getProperty("/eventLog"), "", "log cleared");
		controller.destroy();
	},
);

QUnit.module("WebSocketDemo - raw send");

QUnit.test(
	"PCP fields are passed on a plain socket only when forced",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, {
			usePcp: false,
			forcePcpFields: false,
			rawPayload: "p",
			rawPcpFields: "action:HELLO",
		});

		controller.onSendRaw();
		assert.strictEqual(
			internals.wsService.send.lastCall.args[1],
			undefined,
			"dropped by default",
		);

		model.setProperty("/forcePcpFields", true);
		controller.onSendRaw();
		assert.deepEqual(internals.wsService.send.lastCall.args[1], { action: "HELLO" }, "forced");
		model.setProperty("/forcePcpFields", false);
		internals.wsService.isPCP = () => true;
		controller.onSendRaw();
		assert.deepEqual(
			internals.wsService.send.lastCall.args[1],
			{ action: "HELLO" },
			"the current PCP socket receives fields despite the next connection's toggle",
		);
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

QUnit.module("WebSocketDemo - payloads and wire previews");

QUnit.test("unresolved bindings preview as empty, not as 'undefined'", (assert: Assert) => {
	// Formatters run before every part resolves.

	const pcp = websocket.formatActionWire("pcp", undefined, undefined);
	const plain = websocket.formatActionWire("plain", undefined, undefined);

	assert.notOk(pcp.includes("undefined"), `PCP preview: ${pcp}`);
	assert.notOk(plain.includes("undefined"), `Plain preview: ${plain}`);
});

QUnit.test("parsePayload distinguishes empty, JSON and plain input", (assert: Assert) => {
	assert.strictEqual(parsePayload(" "), undefined);
	assert.deepEqual(parsePayload('{"id":42}'), { id: 42 });
	assert.strictEqual(parsePayload("hello"), "hello");
});

QUnit.test("wire preview shows the protocol and warns about empty actions", (assert: Assert) => {
	assert.strictEqual(
		websocket.formatWirePreview(true, "PING", '{"id":42}'),
		'PCP wire: header action:PING, body {"id":42}',
	);
	assert.ok(websocket.formatWirePreview(false, "", "").includes("empty action"));
	assert.strictEqual(
		websocket.formatWirePreview(false, "PING", "hello"),
		'Plain wire: {"action":"PING","data":"hello"}',
	);
});

QUnit.module("WebSocketDemo - retry and error state");

const params = (values: Record<string, unknown>) => ({
	getParameter: (name: string) => values[name],
});
const BUSY = {
	retryExhausted: true,
	retrying: true,
	retryStatus: "attempt #2",
	retryState: "scheduled",
};

QUnit.test(
	"onInit starts with PCP fields not forced and no retry pending",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new WebSocketDemo(CONTROLLER_NAME);
		let model: JSONModel | undefined;
		this.stub(controller, "getView").returns({
			setModel: (m: JSONModel) => (model = m),
		} as never);
		const service = new Proxy({}, { get: () => () => undefined });
		this.stub(controller, "getOwnerComponent").returns({
			getWebSocketService: () => service,
			getWebSocketActionRouter: () => ({ registerAction: () => undefined }),
		} as never);

		controller.onInit();

		assert.strictEqual(model?.getProperty("/forcePcpFields"), false);
		assert.strictEqual(model?.getProperty("/retrying"), false);
		controller.destroy();
	},
);

QUnit.test("open clears every retry flag", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, internals, model } = stubController(this, BUSY);

	internals._handleOpen();

	assert.strictEqual(model.getProperty("/retryExhausted"), false);
	assert.strictEqual(model.getProperty("/retrying"), false);
	assert.strictEqual(model.getProperty("/retryStatus"), "idle");
	assert.strictEqual(model.getProperty("/retryState"), "idle");
	controller.destroy();
});

QUnit.test(
	"a close with code 0 names the code, and refreshes the service state",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, {});

		internals._handleClose(params({ code: 0 }));

		assert.strictEqual(model.getProperty("/statusText"), "Disconnected (0)");
		assert.strictEqual(model.getProperty("/lastEvent"), "Disconnected (0)");
		assert.strictEqual(model.getProperty("/svcState"), "isConnected: false, isPCP: false");
		controller.destroy();
	},
);

QUnit.test(
	"an error event sets the error state and last event",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, {});

		internals._handleError();

		assert.strictEqual(model.getProperty("/statusState"), "Error");
		assert.strictEqual(model.getProperty("/lastEvent"), "Error event");
		controller.destroy();
	},
);

QUnit.test(
	"a scheduled retry sets the retry flags and last event",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, {});

		internals._handleRetryScheduled(params({ attempt: 2, delay: 300.4 }));

		assert.strictEqual(model.getProperty("/retrying"), true);
		assert.strictEqual(model.getProperty("/retryStatus"), "attempt #2 in 300 ms");
		assert.strictEqual(model.getProperty("/lastEvent"), "Retry #2 scheduled in 300 ms");
		controller.destroy();
	},
);

QUnit.test(
	"a retry reset clears every retry flag",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, BUSY);

		internals._handleRetryReset();

		assert.strictEqual(model.getProperty("/retryStatus"), "idle");
		assert.strictEqual(model.getProperty("/retryExhausted"), false);
		assert.strictEqual(model.getProperty("/retrying"), false);
		assert.strictEqual(model.getProperty("/retryState"), "idle");
		controller.destroy();
	},
);

QUnit.test(
	"giving up clears retrying and sets the last event",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, { retrying: true });

		internals._handleRetryMaxAttemptsReached(params({ attempts: 3 }));

		assert.strictEqual(model.getProperty("/retrying"), false);
		assert.strictEqual(model.getProperty("/lastEvent"), "Retry gave up after 3 attempts");
		controller.destroy();
	},
);

QUnit.test(
	"connecting clears retrying and the retry text; disconnect closes the service",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, internals, model } = stubController(this, BUSY);

		controller.onConnect();

		assert.strictEqual(model.getProperty("/retrying"), false);
		assert.strictEqual(model.getProperty("/retryStatus"), "idle");

		controller.onDisconnect();
		assert.strictEqual(internals.wsService.close.callCount, 1, "only disconnect closes");
		controller.destroy();
	},
);

QUnit.test(
	"the dropped-PCP-fields note is logged only for forced fields on a plain socket",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const base = { rawPayload: "p", rawPcpFields: "action:HELLO" };
		const logged = (state: Record<string, unknown>): boolean => {
			const { controller, model, internals } = stubController(this, { ...base, ...state });
			internals.wsService.isPCP = () => state.usePcp === true;
			controller.onSendRaw();
			controller.destroy();
			return (model.getProperty("/eventLog") as string).includes(
				"library warned and dropped",
			);
		};

		assert.strictEqual(logged({ usePcp: false, forcePcpFields: true }), true, "forced, plain");
		assert.strictEqual(logged({ usePcp: true, forcePcpFields: true }), false, "forced, PCP");
		assert.strictEqual(
			logged({ usePcp: true, forcePcpFields: false }),
			false,
			"PCP, not forced",
		);
		assert.strictEqual(logged({ usePcp: false, forcePcpFields: false }), false, "plain");
	},
);
