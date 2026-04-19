import Event from "sap/ui/base/Event";
import type {
	WebSocket$CloseEvent,
	WebSocket$CloseEventParameters,
	WebSocket$MessageEvent,
} from "sap/ui/core/ws/WebSocket";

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

interface WebSocketServiceInternals {
	_retryStrategy: RetryStrategy;
	_socket: MockSocket | null;
	_closed: boolean;
	_onOpen(): void;
	_onError(): void;
	_onClose(event: WebSocket$CloseEvent): void;
	_onMessage(event: WebSocket$MessageEvent): void;
	_defaultMessageParser(rawData: string): ParsedMessage | null;
}

const internals = (service: InstanceType<typeof WebSocketService>) =>
	service as unknown as WebSocketServiceInternals;

// Real sap.ui.base.Event instances, constructed with the service-under-test as
// the source. The one cast per helper is because UI5's WebSocket$*Event types
// narrow the source to sap/ui/core/ws/WebSocket, while our source here is the
// WebSocketService wrapper — _onClose/_onMessage never touch getSource(), so
// this is type-shape-only and never observed at runtime.
const makeCloseEvent = (
	source: WebSocketService,
	params: WebSocket$CloseEventParameters,
): WebSocket$CloseEvent => new Event("close", source, params) as unknown as WebSocket$CloseEvent;

// UI5's own SapPcpWebSocket$MessageEventParameters mis-types `pcpFields` as
// `string` (it is actually a key/value map). We use a narrower local shape so
// the tests can pass a realistic pcpFields object without fighting that bug.
interface TestMessageEventParameters {
	data?: string;
	pcpFields?: Record<string, unknown>;
}

const makeMessageEvent = (
	source: WebSocketService,
	params: TestMessageEventParameters,
): WebSocket$MessageEvent =>
	new Event("message", source, params) as unknown as WebSocket$MessageEvent;

// ============================================================
// Module: WebSocketService - module loading
// ============================================================
QUnit.module("WebSocketService - module loading");

QUnit.test("WebSocketService module is loadable", (assert: Assert) => {
	assert.ok(WebSocketService, "WebSocketService class is defined");
});

// ============================================================
// Module: WebSocketService - action registry
// ============================================================
let actionRegistryService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - action registry", {
	beforeEach: () => {
		actionRegistryService = new WebSocketService();
	},
	afterEach: () => {
		actionRegistryService.destroy();
	},
});

QUnit.test("registerAction stores a handler that can be retrieved internally", (assert: Assert) => {
	const handler = (_data: unknown) => {
		/* noop */
	};
	actionRegistryService.registerAction("testAction", handler);
	const registry = (actionRegistryService as unknown as { _actionRegistry: Map<string, unknown> })
		._actionRegistry;
	assert.ok(registry.has("testAction"), "registry contains the registered action");
	assert.strictEqual(registry.get("testAction"), handler, "registry stores the correct handler");
});

QUnit.test("unregisterAction removes the handler", (assert: Assert) => {
	const handler = (_data: unknown) => {
		/* noop */
	};
	actionRegistryService.registerAction("testAction", handler);
	actionRegistryService.unregisterAction("testAction");
	const registry = (actionRegistryService as unknown as { _actionRegistry: Map<string, unknown> })
		._actionRegistry;
	assert.notOk(
		registry.has("testAction"),
		"registry no longer contains the action after unregister",
	);
});

QUnit.test("unregisterAction on unknown action does not throw", (assert: Assert) => {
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
	beforeEach: () => {
		parserService = new WebSocketService();
	},
	afterEach: () => {
		parserService.destroy();
	},
});

QUnit.test("setMessageParser replaces the active parser", (assert: Assert) => {
	const customParser = (_rawData: string): ParsedMessage => ({
		action: "custom",
		data: null,
	});
	parserService.setMessageParser(customParser);
	const currentParser = (
		parserService as unknown as { _messageParser: (raw: string) => ParsedMessage | null }
	)._messageParser;
	assert.strictEqual(currentParser, customParser, "parser was replaced");
});

// ============================================================
// Module: WebSocketService - isConnected
// ============================================================
let isConnectedService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - isConnected", {
	beforeEach: () => {
		isConnectedService = new WebSocketService();
	},
	afterEach: () => {
		isConnectedService.destroy();
	},
});

QUnit.test("isConnected() returns false before setupConnection is called", (assert: Assert) => {
	assert.strictEqual(isConnectedService.isConnected(), false, "not connected initially");
});

// ============================================================
// Module: WebSocketService - destroy
// ============================================================
let destroyService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - destroy", {
	beforeEach: () => {
		destroyService = new WebSocketService();
	},
});

QUnit.test("destroy() completes without error", (assert: Assert) => {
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
	beforeEach: () => {
		handlersService = new WebSocketService();
	},
	afterEach: () => {
		handlersService.destroy();
	},
});

QUnit.test(
	"_onOpen fires 'open' event and resets retry strategy",
	function (this: { stub: sinon.SinonStubStatic; spy: sinon.SinonSpyStatic }, assert: Assert) {
		const openSpy = this.spy();
		handlersService.attachEvent("open", openSpy);
		const retryResetSpy = this.spy(internals(handlersService)._retryStrategy, "reset");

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
		const scheduleSpy = this.spy(internals(handlersService)._retryStrategy, "schedule");

		internals(handlersService)._onClose(makeCloseEvent(handlersService, { code: "1000" }));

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
		const scheduleSpy = this.stub(
			internals(handlersService)._retryStrategy,
			"schedule",
		).returns(true);

		internals(handlersService)._onClose(makeCloseEvent(handlersService, { code: "1006" }));

		assert.ok(closeSpy.calledOnce, "'close' event fired");
		assert.ok(scheduleSpy.calledOnce, "retry.schedule called for abnormal close");
	},
);

QUnit.test(
	"_onClose after close() does not schedule retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		handlersService.close();
		const scheduleSpy = this.spy(internals(handlersService)._retryStrategy, "schedule");
		// simulate socket notifying close after manual close
		internals(handlersService)._onClose(makeCloseEvent(handlersService, { code: "1006" }));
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
		internals(handlersService)._onMessage(makeMessageEvent(handlersService, { data: payload }));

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
		internals(handlersService)._onMessage(makeMessageEvent(handlersService, { data: payload }));

		assert.ok(msgSpy.calledOnce, "generic 'message' event fired");
	},
);

QUnit.test(
	"_onMessage routes native SapPcpWebSocket frame via pcpFields.action",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const handler = this.spy();
		handlersService.registerAction("PCP_ACTION", handler);

		// SapPcpWebSocket delivers headers in `pcpFields` and the raw body in `data`.
		// The body is NOT JSON — the parser must not be consulted.
		internals(handlersService)._onMessage(
			makeMessageEvent(handlersService, {
				data: "raw body text",
				pcpFields: { action: "PCP_ACTION" },
			}),
		);

		assert.ok(handler.calledOnce, "registered action handler invoked from pcpFields");
		assert.strictEqual(
			handler.firstCall.args[0],
			"raw body text",
			"handler receives the raw body as data",
		);
	},
);

QUnit.test(
	"_onMessage fires 'message' event for malformed JSON",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const msgSpy = this.spy();
		handlersService.attachEvent("message", msgSpy);

		internals(handlersService)._onMessage(
			makeMessageEvent(handlersService, { data: "not-json" }),
		);

		assert.ok(msgSpy.calledOnce, "'message' event fired even for unparseable data");
		const params = (
			msgSpy.firstCall.args[0] as {
				getParameters(): { parsed: ParsedMessage | null };
			}
		).getParameters();
		assert.strictEqual(params.parsed, null, "parsed result is null for malformed JSON");
	},
);

QUnit.test(
	"_onMessage drops frames that arrive after the user closed the service",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const handler = this.spy();
		const msgSpy = this.spy();
		handlersService.registerAction("LATE", handler);
		handlersService.attachEvent("message", msgSpy);

		// User-intent signal: explicit close().
		handlersService.close();

		const payload = JSON.stringify({ action: "LATE", data: { x: 1 } });
		internals(handlersService)._onMessage(makeMessageEvent(handlersService, { data: payload }));

		assert.ok(handler.notCalled, "registered action handler is not invoked for late frame");
		assert.ok(msgSpy.notCalled, "no 'message' event fired for late frame");
	},
);

// ============================================================
// Module: WebSocketService - defaultMessageParser
// ============================================================
let parserBranchService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - defaultMessageParser", {
	beforeEach: () => {
		parserBranchService = new WebSocketService();
	},
	afterEach: () => {
		parserBranchService.destroy();
	},
});

QUnit.test("parses JSON with top-level action field", (assert: Assert) => {
	const result = internals(parserBranchService)._defaultMessageParser(
		JSON.stringify({ action: "X", data: { ok: 1 } }),
	);
	assert.deepEqual(result, { action: "X", data: { ok: 1 } });
});

QUnit.test("parses JSON with pcpFields.action taking precedence", (assert: Assert) => {
	const result = internals(parserBranchService)._defaultMessageParser(
		JSON.stringify({
			pcpFields: { action: "PCP_X" },
			action: "OUTER",
			data: { val: 2 },
		}),
	);
	assert.ok(result, "result is not null");
	assert.strictEqual(result?.action, "PCP_X", "pcpFields.action wins");
});

QUnit.test("returns null when no action field is present", (assert: Assert) => {
	const result = internals(parserBranchService)._defaultMessageParser(
		JSON.stringify({ data: { foo: "bar" } }),
	);
	assert.strictEqual(result, null, "no action → null");
});

QUnit.test("returns null for invalid JSON", (assert: Assert) => {
	const result = internals(parserBranchService)._defaultMessageParser("{{{");
	assert.strictEqual(result, null, "unparseable → null");
});

QUnit.test("returns null for plain-text bodies without invoking JSON.parse", (assert: Assert) => {
	// Bodies that do not start with `{` short-circuit before JSON.parse.
	assert.strictEqual(internals(parserBranchService)._defaultMessageParser(""), null);
	assert.strictEqual(internals(parserBranchService)._defaultMessageParser("hello world"), null);
	assert.strictEqual(internals(parserBranchService)._defaultMessageParser("[1,2,3]"), null);
});

QUnit.test("falls back to entire parsed object when no data field", (assert: Assert) => {
	const result = internals(parserBranchService)._defaultMessageParser(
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
	beforeEach: () => {
		sendService = new WebSocketService();
	},
	afterEach: () => {
		sendService.destroy();
	},
});

QUnit.test("send() without connection is a no-op (does not throw)", (assert: Assert) => {
	assert.expect(1);
	try {
		sendService.send("payload");
		assert.ok(true, "send() safely no-ops when socket is null");
	} catch {
		assert.ok(false, "send() should not throw when socket is null");
	}
});

QUnit.test("send() delegates to underlying socket.send when connected", (assert: Assert) => {
	const mockSocket: MockSocket = {
		send: sinon.spy(),
		close: sinon.spy(),
	};
	internals(sendService)._socket = mockSocket;

	sendService.send("hello");

	assert.ok(mockSocket.send.calledOnce, "socket.send called");
	assert.strictEqual(mockSocket.send.firstCall.args[0], "hello", "payload forwarded");
});

// ============================================================
// Module: WebSocketService - close()
// ============================================================
let closeService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - close()", {
	beforeEach: () => {
		closeService = new WebSocketService();
	},
	afterEach: () => {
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
		internals(closeService)._socket = mockSocket;
		const cancelSpy = this.spy(internals(closeService)._retryStrategy, "cancel");

		closeService.close();

		assert.strictEqual(internals(closeService)._closed, true, "closed flag set");
		assert.ok(cancelSpy.calledOnce, "retry.cancel called");
		assert.ok(mockSocket.close.calledOnce, "socket.close called");
		assert.strictEqual(internals(closeService)._socket, null, "socket reference cleared");
	},
);

// ============================================================
// Module: WebSocketService - retry event forwarding
// ============================================================
let retryForwardingService: InstanceType<typeof WebSocketService>;

QUnit.module("WebSocketService - retry event forwarding", {
	beforeEach: () => {
		retryForwardingService = new WebSocketService();
	},
	afterEach: () => {
		retryForwardingService.destroy();
	},
});

QUnit.test("retryStrategy 'scheduled' event is forwarded as 'retryScheduled'", (assert: Assert) => {
	const forwardedSpy = sinon.spy();
	retryForwardingService.attachEvent("retryScheduled", forwardedSpy);

	internals(retryForwardingService)._retryStrategy.fireEvent("scheduled", {
		attempt: 2,
		delay: 500,
	});

	assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
});

QUnit.test("retryStrategy 'maxAttemptsReached' is forwarded", (assert: Assert) => {
	const forwardedSpy = sinon.spy();
	retryForwardingService.attachEvent("retryMaxAttemptsReached", forwardedSpy);

	internals(retryForwardingService)._retryStrategy.fireEvent("maxAttemptsReached", {
		attempts: 5,
	});

	assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
});

QUnit.test("retryStrategy 'reset' is forwarded as 'retryReset'", (assert: Assert) => {
	const forwardedSpy = sinon.spy();
	retryForwardingService.attachEvent("retryReset", forwardedSpy);

	internals(retryForwardingService)._retryStrategy.fireEvent("reset");

	assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
});
