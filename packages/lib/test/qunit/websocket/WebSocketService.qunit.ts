import WebSocketService from "ui5/misc/util/websocket/WebSocketService";

import type RetryStrategy from "ui5/misc/util/websocket/RetryStrategy";
import type { ParsedMessage } from "ui5/misc/util/websocket/types";

// ---------------------------------------------------------------------------
// Typed accessor for private members used in tests. This makes the tests
// honest about poking at internals without scattering `as any` casts.
// ---------------------------------------------------------------------------

interface MockSocket {
	send: sinon.SinonSpy;
	close: sinon.SinonSpy;
}

// Minimal shape of the sap.ui.base.Event objects that UI5 WebSocket passes
// to attached handlers. We only need getParameters() in these tests.
interface FakeUI5Event<T extends object> {
	getParameters(): T;
}

interface WebSocketServiceInternals {
	retryStrategy: RetryStrategy;
	socket: MockSocket | null;
	closed: boolean;
	_onOpen(): void;
	_onError(): void;
	_onClose(event: FakeUI5Event<{ code: string }>): void;
	_onMessage(event: FakeUI5Event<{ data: string }>): void;
	defaultMessageParser(rawData: string): ParsedMessage | null;
}

const internals = (service: InstanceType<typeof WebSocketService>) =>
	service as unknown as WebSocketServiceInternals;

const makeEvent = <T extends object>(params: T): FakeUI5Event<T> => ({
	getParameters: () => params,
});

// ============================================================
// Module: WebSocketService - module loading
// ============================================================
QUnit.module("WebSocketService - module loading");

QUnit.test("WebSocketService module is loadable", function (assert: Assert) {
	assert.ok(WebSocketService, "WebSocketService class is defined");
});

// ============================================================
// Module: WebSocketService - action registry
// ============================================================
let actionRegistryService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - action registry", {
	beforeEach: function () {
		actionRegistryService = new WebSocketService();
	},
	afterEach: function () {
		actionRegistryService.destroy();
	},
});

QUnit.test(
	"registerAction stores a handler that can be retrieved internally",
	function (assert: Assert) {
		const handler = (_data: unknown) => {
			/* noop */
		};
		actionRegistryService.registerAction("testAction", handler);
		const registry = (
			actionRegistryService as unknown as { actionRegistry: Map<string, unknown> }
		).actionRegistry;
		assert.ok(registry.has("testAction"), "registry contains the registered action");
		assert.strictEqual(
			registry.get("testAction"),
			handler,
			"registry stores the correct handler",
		);
	},
);

QUnit.test("unregisterAction removes the handler", function (assert: Assert) {
	const handler = (_data: unknown) => {
		/* noop */
	};
	actionRegistryService.registerAction("testAction", handler);
	actionRegistryService.unregisterAction("testAction");
	const registry = (actionRegistryService as unknown as { actionRegistry: Map<string, unknown> })
		.actionRegistry;
	assert.notOk(
		registry.has("testAction"),
		"registry no longer contains the action after unregister",
	);
});

QUnit.test("unregisterAction on unknown action does not throw", function (assert: Assert) {
	assert.expect(1);
	try {
		actionRegistryService.unregisterAction("nonExistent");
		assert.ok(true, "no error thrown");
	} catch {
		assert.ok(false, "unexpected error thrown");
	}
});

// ============================================================
// Module: WebSocketService - setMessageParser
// ============================================================
let parserService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - setMessageParser", {
	beforeEach: function () {
		parserService = new WebSocketService();
	},
	afterEach: function () {
		parserService.destroy();
	},
});

QUnit.test("setMessageParser replaces the active parser", function (assert: Assert) {
	const customParser = (_rawData: string): ParsedMessage => ({
		action: "custom",
		data: null,
	});
	parserService.setMessageParser(customParser);
	const currentParser = (
		parserService as unknown as { messageParser: (raw: string) => ParsedMessage | null }
	).messageParser;
	assert.strictEqual(currentParser, customParser, "parser was replaced");
});

// ============================================================
// Module: WebSocketService - isConnected
// ============================================================
let isConnectedService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - isConnected", {
	beforeEach: function () {
		isConnectedService = new WebSocketService();
	},
	afterEach: function () {
		isConnectedService.destroy();
	},
});

QUnit.test(
	"isConnected() returns false before setupConnection is called",
	function (assert: Assert) {
		assert.strictEqual(isConnectedService.isConnected(), false, "not connected initially");
	},
);

// ============================================================
// Module: WebSocketService - destroy
// ============================================================
let destroyService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - destroy", {
	beforeEach: function () {
		destroyService = new WebSocketService();
	},
});

QUnit.test("destroy() completes without error", function (assert: Assert) {
	assert.expect(1);
	try {
		destroyService.destroy();
		assert.ok(true, "destroy completed without error");
	} catch {
		assert.ok(false, "destroy threw an unexpected error");
	}
});

// ============================================================
// Module: WebSocketService - internal handlers
// ============================================================
let handlersService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - internal handlers", {
	beforeEach: function () {
		handlersService = new WebSocketService();
	},
	afterEach: function () {
		handlersService.destroy();
	},
});

QUnit.test(
	"_onOpen fires 'open' event and resets retry strategy",
	function (this: { stub: sinon.SinonStubStatic; spy: sinon.SinonSpyStatic }, assert: Assert) {
		const openSpy = this.spy();
		handlersService.attachEvent("open", openSpy);
		const retryResetSpy = this.spy(internals(handlersService).retryStrategy, "reset");

		internals(handlersService)._onOpen();

		assert.ok(openSpy.calledOnce, "'open' event fired");
		assert.ok(retryResetSpy.calledOnce, "retryStrategy.reset() called");
	},
);

QUnit.test(
	"_onError fires 'error' event",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const errorSpy = this.spy();
		handlersService.attachEvent("error", errorSpy);

		internals(handlersService)._onError();

		assert.ok(errorSpy.calledOnce, "'error' event fired");
	},
);

QUnit.test(
	"_onClose with code 1000 does NOT schedule retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const closeSpy = this.spy();
		handlersService.attachEvent("close", closeSpy);
		const scheduleSpy = this.spy(internals(handlersService).retryStrategy, "schedule");

		internals(handlersService)._onClose(makeEvent({ code: "1000" }));

		assert.ok(closeSpy.calledOnce, "'close' event fired");
		assert.strictEqual(
			(closeSpy.firstCall.args[0] as { getParameters(): { code: number } }).getParameters()
				.code,
			1000,
			"code parameter is 1000",
		);
		assert.ok(scheduleSpy.notCalled, "retry.schedule NOT called for normal close");
	},
);

QUnit.test(
	"_onClose with abnormal code schedules retry",
	function (this: { stub: sinon.SinonStubStatic; spy: sinon.SinonSpyStatic }, assert: Assert) {
		const closeSpy = this.spy();
		handlersService.attachEvent("close", closeSpy);
		const scheduleSpy = this.stub(internals(handlersService).retryStrategy, "schedule").returns(
			true,
		);

		internals(handlersService)._onClose(makeEvent({ code: "1006" }));

		assert.ok(closeSpy.calledOnce, "'close' event fired");
		assert.ok(scheduleSpy.calledOnce, "retry.schedule called for abnormal close");
	},
);

QUnit.test(
	"_onClose after close() does not schedule retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		handlersService.close();
		const scheduleSpy = this.spy(internals(handlersService).retryStrategy, "schedule");
		// simulate socket notifying close after manual close
		internals(handlersService)._onClose(makeEvent({ code: "1006" }));
		assert.ok(scheduleSpy.notCalled, "no retry scheduled after manual close()");
	},
);

QUnit.test(
	"_onMessage routes parsed message to registered action handler",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const handler = this.spy();
		handlersService.registerAction("MY_ACTION", handler);

		const payload = JSON.stringify({
			action: "MY_ACTION",
			data: { foo: "bar" },
		});
		internals(handlersService)._onMessage(makeEvent({ data: payload }));

		assert.ok(handler.calledOnce, "registered action handler invoked");
		assert.deepEqual(
			handler.firstCall.args[0],
			{ foo: "bar" },
			"handler called with parsed data",
		);
	},
);

QUnit.test(
	"_onMessage fires 'message' event when no action handler matches",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const msgSpy = this.spy();
		handlersService.attachEvent("message", msgSpy);

		const payload = JSON.stringify({ action: "UNKNOWN", data: { x: 1 } });
		internals(handlersService)._onMessage(makeEvent({ data: payload }));

		assert.ok(msgSpy.calledOnce, "generic 'message' event fired");
	},
);

QUnit.test(
	"_onMessage fires 'message' event for malformed JSON",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const msgSpy = this.spy();
		handlersService.attachEvent("message", msgSpy);

		internals(handlersService)._onMessage(makeEvent({ data: "not-json" }));

		assert.ok(msgSpy.calledOnce, "'message' event fired even for unparseable data");
		const params = (
			msgSpy.firstCall.args[0] as {
				getParameters(): { parsed: ParsedMessage | null };
			}
		).getParameters();
		assert.strictEqual(params.parsed, null, "parsed result is null for malformed JSON");
	},
);

// ============================================================
// Module: WebSocketService - defaultMessageParser
// ============================================================
let parserBranchService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - defaultMessageParser", {
	beforeEach: function () {
		parserBranchService = new WebSocketService();
	},
	afterEach: function () {
		parserBranchService.destroy();
	},
});

QUnit.test("parses JSON with top-level action field", function (assert: Assert) {
	const result = internals(parserBranchService).defaultMessageParser(
		JSON.stringify({ action: "X", data: { ok: 1 } }),
	);
	assert.deepEqual(result, { action: "X", data: { ok: 1 } });
});

QUnit.test("parses JSON with pcpFields.action taking precedence", function (assert: Assert) {
	const result = internals(parserBranchService).defaultMessageParser(
		JSON.stringify({
			pcpFields: { action: "PCP_X" },
			action: "OUTER",
			data: { val: 2 },
		}),
	);
	assert.ok(result, "result is not null");
	assert.strictEqual(result?.action, "PCP_X", "pcpFields.action wins");
});

QUnit.test("returns null when no action field is present", function (assert: Assert) {
	const result = internals(parserBranchService).defaultMessageParser(
		JSON.stringify({ data: { foo: "bar" } }),
	);
	assert.strictEqual(result, null, "no action → null");
});

QUnit.test("returns null for invalid JSON", function (assert: Assert) {
	const result = internals(parserBranchService).defaultMessageParser("{{{");
	assert.strictEqual(result, null, "unparseable → null");
});

QUnit.test("falls back to entire parsed object when no data field", function (assert: Assert) {
	const result = internals(parserBranchService).defaultMessageParser(
		JSON.stringify({ action: "X", extra: "present" }),
	);
	assert.ok(result, "result is not null");
	assert.strictEqual(result?.action, "X");
	assert.deepEqual(
		result?.data,
		{ action: "X", extra: "present" },
		"whole object used when no data field",
	);
});

// ============================================================
// Module: WebSocketService - send()
// ============================================================
let sendService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - send()", {
	beforeEach: function () {
		sendService = new WebSocketService();
	},
	afterEach: function () {
		sendService.destroy();
	},
});

QUnit.test("send() without connection is a no-op (does not throw)", function (assert: Assert) {
	assert.expect(1);
	try {
		sendService.send("payload");
		assert.ok(true, "send() safely no-ops when socket is null");
	} catch {
		assert.ok(false, "send() should not throw when socket is null");
	}
});

QUnit.test("send() delegates to underlying socket.send when connected", function (assert: Assert) {
	const mockSocket: MockSocket = {
		send: sinon.spy(),
		close: sinon.spy(),
	};
	internals(sendService).socket = mockSocket;

	sendService.send("hello");

	assert.ok(mockSocket.send.calledOnce, "socket.send called");
	assert.strictEqual(mockSocket.send.firstCall.args[0], "hello", "payload forwarded");
});

// ============================================================
// Module: WebSocketService - close()
// ============================================================
let closeService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - close()", {
	beforeEach: function () {
		closeService = new WebSocketService();
	},
	afterEach: function () {
		closeService.destroy();
	},
});

QUnit.test(
	"close() sets closed flag, cancels retry, and closes socket",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const mockSocket: MockSocket = {
			send: sinon.spy(),
			close: sinon.spy(),
		};
		internals(closeService).socket = mockSocket;
		const cancelSpy = this.spy(internals(closeService).retryStrategy, "cancel");

		closeService.close();

		assert.strictEqual(internals(closeService).closed, true, "closed flag set");
		assert.ok(cancelSpy.calledOnce, "retry.cancel called");
		assert.ok(mockSocket.close.calledOnce, "socket.close called");
		assert.strictEqual(internals(closeService).socket, null, "socket reference cleared");
	},
);

// ============================================================
// Module: WebSocketService - retry event forwarding
// ============================================================
let retryForwardingService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - retry event forwarding", {
	beforeEach: function () {
		retryForwardingService = new WebSocketService();
	},
	afterEach: function () {
		retryForwardingService.destroy();
	},
});

QUnit.test(
	"retryStrategy 'scheduled' event is forwarded as 'retryScheduled'",
	function (assert: Assert) {
		const forwardedSpy = sinon.spy();
		retryForwardingService.attachEvent("retryScheduled", forwardedSpy);

		internals(retryForwardingService).retryStrategy.fireEvent("scheduled", {
			attempt: 2,
			delay: 500,
		});

		assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
	},
);

QUnit.test("retryStrategy 'maxAttemptsReached' is forwarded", function (assert: Assert) {
	const forwardedSpy = sinon.spy();
	retryForwardingService.attachEvent("retryMaxAttemptsReached", forwardedSpy);

	internals(retryForwardingService).retryStrategy.fireEvent("maxAttemptsReached", {
		attempts: 5,
	});

	assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
});

QUnit.test("retryStrategy 'reset' is forwarded as 'retryReset'", function (assert: Assert) {
	const forwardedSpy = sinon.spy();
	retryForwardingService.attachEvent("retryReset", forwardedSpy);

	internals(retryForwardingService).retryStrategy.fireEvent("reset");

	assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
});
