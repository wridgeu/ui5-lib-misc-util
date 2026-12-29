import Event from "sap/ui/base/Event";
import Log from "sap/base/Log";
import ReadyState from "sap/ui/core/ws/ReadyState";
import type {
	WebSocket$CloseEvent,
	WebSocket$CloseEventParameters,
	WebSocket$MessageEvent,
} from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";

import WebSocketService from "ui5/misc/util/websocket/WebSocketService";

import type RetryStrategy from "ui5/misc/util/websocket/RetryStrategy";

// ---------------------------------------------------------------------------
// Typed accessor for private members used in tests.
// ---------------------------------------------------------------------------

interface MockSocket {
	send: sinon.SinonSpy;
	close: sinon.SinonSpy;
	getReadyState?: () => ReadyState;
	detachOpen?: sinon.SinonSpy;
	detachError?: sinon.SinonSpy;
	detachClose?: sinon.SinonSpy;
	detachMessage?: sinon.SinonSpy;
}

const makeMockSocket = (
	readyState?: () => ReadyState,
): Required<Omit<MockSocket, "getReadyState">> & Pick<MockSocket, "getReadyState"> => ({
	send: sinon.spy(),
	close: sinon.spy(),
	detachOpen: sinon.spy(),
	detachError: sinon.spy(),
	detachClose: sinon.spy(),
	detachMessage: sinon.spy(),
	...(readyState ? { getReadyState: readyState } : {}),
});

interface WebSocketServiceInternals {
	_retryStrategy: RetryStrategy;
	_socket: MockSocket | null;
	_retryPhase: string;
	_connectionUrl: string;
	_usePCP: boolean;
	_stabilityThreshold: number;
	_stableTimer: ReturnType<typeof setTimeout> | null;
	_heartbeatInterval: number;
	_heartbeatTimeout: number;
	_heartbeatTimer: ReturnType<typeof setInterval> | null;
	_watchdogTimer: ReturnType<typeof setTimeout> | null;
	_onOpen(): void;
	_onError(): void;
	_onClose(event: WebSocket$CloseEvent): void;
	_onMessage(event: WebSocket$MessageEvent): void;
	_armHeartbeat(): void;
}

const internals = (service: InstanceType<typeof WebSocketService>) =>
	service as unknown as WebSocketServiceInternals;

// Real sap.ui.base.Event instances, constructed with the service-under-test as
// the source. The one cast per helper is because UI5's WebSocket$*Event types
// narrow the source to sap/ui/core/ws/WebSocket, while our source here is the
// WebSocketService wrapper. _onClose/_onMessage never touch getSource(), so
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
	pcpFields?: Record<string, string>;
}

const makeMessageEvent = (
	source: WebSocketService,
	params: TestMessageEventParameters,
): WebSocket$MessageEvent =>
	new Event("message", source, params) as unknown as WebSocket$MessageEvent;

// ============================================================
// Module: WebSocketService - constructor (retrySettings)
// ============================================================
QUnit.module("WebSocketService - constructor");

QUnit.test("default retry settings when no argument is passed", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const strategy = internals(service)._retryStrategy as unknown as {
			_initialDelay: number;
			_maxDelay: number;
			_maxAttempts: number;
			_maxJitter: number;
		};
		assert.strictEqual(strategy._initialDelay, 1000, "default initialDelay 1000");
		assert.strictEqual(strategy._maxDelay, 16000, "default maxDelay 16000");
		assert.strictEqual(strategy._maxAttempts, 10, "default maxAttempts 10");
		assert.strictEqual(strategy._maxJitter, 3000, "default maxJitter 3000");
	} finally {
		service.destroy();
	}
});

QUnit.test("custom retrySettings forwarded to RetryStrategy", (assert: Assert) => {
	const service = new WebSocketService({
		initialDelay: 250,
		maxDelay: 1000,
		maxAttempts: 2,
		maxJitter: 100,
	});
	try {
		const strategy = internals(service)._retryStrategy as unknown as {
			_initialDelay: number;
			_maxDelay: number;
			_maxAttempts: number;
			_maxJitter: number;
		};
		assert.strictEqual(strategy._initialDelay, 250);
		assert.strictEqual(strategy._maxDelay, 1000);
		assert.strictEqual(strategy._maxAttempts, 2);
		assert.strictEqual(strategy._maxJitter, 100);
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - setupConnection()
// ============================================================
QUnit.module("WebSocketService - setupConnection()");

QUnit.test("a reset listener sees the old socket detached and owns any replacement", (assert) => {
	const service = new WebSocketService();
	const first = makeMockSocket();
	const replacement = makeMockSocket();
	try {
		internals(service)._socket = first;
		internals(service)._retryStrategy.schedule(() => {});
		service.attachRetryReset(() => {
			assert.strictEqual(
				internals(service)._socket,
				null,
				"available to reconnect inside reset",
			);
			internals(service)._socket = replacement;
		});
		service.close();
		assert.ok(first.close.calledOnce);
		assert.notOk(replacement.close.called);
		assert.strictEqual(internals(service)._socket, replacement);
	} finally {
		service.destroy();
	}
});

for (const reason of ["error", "socket", "watchdog"] as const) {
	QUnit.test(`a failed replacement inside ${reason} starts exactly one retry cycle`, (assert) => {
		const clock = sinon.useFakeTimers();
		const service = new WebSocketService({
			maxAttempts: 1,
			initialDelay: 100,
			maxDelay: 100,
			maxJitter: 0,
			heartbeatTimeout: 10,
		});
		const events: string[] = [];
		try {
			service.attachRetryScheduled(() => events.push("scheduled"));
			service.attachRetryMaxAttemptsReached(() => events.push("exhausted"));
			const replace = () => service.setupConnection("ws://localhost/#replacement");
			if (reason === "error") {
				service.attachEventOnce("error", replace);
				service.setupConnection("ws://localhost/#original");
			} else {
				internals(service)._socket = makeMockSocket();
				service.attachEventOnce("close", replace);
				if (reason === "watchdog") {
					internals(service)._onOpen();
					clock.tick(10);
				} else {
					internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
				}
			}
			assert.deepEqual(
				events,
				["scheduled"],
				"the older attempt cannot exhaust the replacement",
			);
			clock.tick(100);
			assert.deepEqual(events, ["scheduled", "exhausted"], "the retry timer actually ran");
		} finally {
			service.destroy();
			clock.restore();
		}
	});
}

QUnit.test("no-ops when a socket is already bound (idempotency guard)", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const fakeSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
		internals(service)._socket = fakeSocket;
		internals(service)._connectionUrl = "ws://first/";

		service.setupConnection("ws://second/");

		assert.strictEqual(internals(service)._socket, fakeSocket);
		assert.strictEqual(internals(service)._connectionUrl, "ws://first/");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test("records the URL and PCP flag on the active session", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		service.setupConnection("ws://127.0.0.1:1/nonexistent", true);
		assert.strictEqual(internals(service)._connectionUrl, "ws://127.0.0.1:1/nonexistent");
		assert.strictEqual(internals(service)._usePCP, true);
		assert.strictEqual(internals(service)._retryPhase, "ready");
		assert.notStrictEqual(internals(service)._socket, null);
	} finally {
		service.destroy();
	}
});

QUnit.test("usePCP defaults to false when omitted", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		service.setupConnection("ws://127.0.0.1:1/x");
		assert.strictEqual(internals(service)._usePCP, false);
	} finally {
		service.destroy();
	}
});

QUnit.test(
	"constructor-throw path: fires error and schedules retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService({
			initialDelay: 10,
			maxDelay: 10,
			maxAttempts: 1,
			maxJitter: 0,
		});
		try {
			const errorSpy = this.spy();
			const retryScheduledSpy = this.spy();
			service.attachError(errorSpy);
			service.attachRetryScheduled(retryScheduledSpy);

			// Fragment in URL: WHATWG spec mandates SyntaxError at construction.
			service.setupConnection("ws://localhost/#fragment");
			assert.ok(errorSpy.calledOnce, "error event fired from the catch block");
			assert.ok(
				retryScheduledSpy.calledOnce,
				"retry scheduled so consumers progress toward retryMaxAttemptsReached",
			);
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"constructor-throw path: close() inside error listener short-circuits the retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService({
			initialDelay: 10,
			maxAttempts: 1,
			maxJitter: 0,
		});
		try {
			service.attachError(() => service.close());
			const retryScheduledSpy = this.spy();
			service.attachRetryScheduled(retryScheduledSpy);

			service.setupConnection("ws://localhost/#fragment");

			assert.ok(
				retryScheduledSpy.notCalled,
				"retry not scheduled when the error listener calls close()",
			);
			assert.strictEqual(internals(service)._retryPhase, "closed", "manual close honored");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"constructor-throw path: error listener that opens a replacement socket short-circuits the retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService({
			initialDelay: 10,
			maxAttempts: 1,
			maxJitter: 0,
		});
		try {
			// Mimics a reactive setupConnection(fallbackUrl) from the listener.
			service.attachError(() => {
				internals(service)._socket = { send: sinon.spy(), close: sinon.spy() };
			});
			const retryScheduledSpy = this.spy();
			service.attachRetryScheduled(retryScheduledSpy);

			service.setupConnection("ws://localhost/#fragment");

			assert.ok(
				retryScheduledSpy.notCalled,
				"retry not scheduled when the error listener bound a new socket",
			);
			assert.strictEqual(
				internals(service)._retryStrategy.getAttempts(),
				0,
				"no retry attempt burned",
			);
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketService - isConnected / isPCP
// ============================================================
QUnit.module("WebSocketService - isConnected / isPCP");

QUnit.test("isConnected() returns false before setupConnection is called", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.strictEqual(service.isConnected(), false);
	} finally {
		service.destroy();
	}
});

QUnit.test("isConnecting() reflects socket ReadyState.CONNECTING", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.strictEqual(service.isConnecting(), false, "false before setupConnection");

		internals(service)._socket = makeMockSocket(() => ReadyState.CONNECTING);
		assert.strictEqual(service.isConnecting(), true, "true when socket is CONNECTING");
		assert.strictEqual(service.isConnected(), false, "isConnected is false while CONNECTING");

		internals(service)._socket = makeMockSocket(() => ReadyState.OPEN);
		assert.strictEqual(service.isConnecting(), false, "false when socket is OPEN");
		assert.strictEqual(service.isConnected(), true, "isConnected is true when OPEN");

		internals(service)._socket = makeMockSocket(() => ReadyState.CLOSED);
		assert.strictEqual(service.isConnecting(), false, "false when socket is CLOSED");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test("isPCP() returns false before setupConnection is called", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.strictEqual(service.isPCP(), false);
	} finally {
		service.destroy();
	}
});

QUnit.test("isPCP() returns true for a SapPcpWebSocket", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		installFakePcpSocket(service);
		assert.strictEqual(service.isPCP(), true);
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test("isPCP() returns false for a plain WebSocket", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
		internals(service)._socket = mockSocket;
		assert.strictEqual(service.isPCP(), false);
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - destroy
// ============================================================
QUnit.module("WebSocketService - destroy");

QUnit.test("destroy() completes without error", (assert: Assert) => {
	assert.expect(0);
	const service = new WebSocketService();
	try {
		service.destroy();
	} catch (error) {
		assert.ok(false, `destroy threw: ${String(error)}`);
	}
});

QUnit.test("setupConnection after destroy is a no-op (no socket created)", (assert: Assert) => {
	const service = new WebSocketService();
	service.destroy();
	service.setupConnection("ws://test/");
	assert.strictEqual(internals(service)._socket, null, "no socket created after destroy");
});

// ============================================================
// Module: WebSocketService - typed event wrappers
// ============================================================
QUnit.module("WebSocketService - typed event wrappers");

QUnit.test("attachX/detachX round-trip chains and detaches", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		const chained = service.attachMessage(spy).attachClose(() => {});
		assert.strictEqual(chained, service, "attachX returns this for chaining");
		service.fireEvent("message", { data: "hello" });
		assert.ok(spy.calledOnce, "attached handler fired");
		service.detachMessage(spy);
		service.fireEvent("message", { data: "again" });
		assert.strictEqual(spy.callCount, 1, "detached handler does not fire again");
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - internal handlers
// ============================================================
QUnit.module("WebSocketService - internal handlers");

QUnit.test(
	"_onOpen fires 'open' event and resets retry strategy (immediate-reset path)",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		// With stabilityThreshold: 0 the immediate-reset path runs
		// synchronously. The deferred-reset path under the default 1000ms
		// threshold is exercised by the WebSocketService - stabilityThreshold
		// module further down.
		const service = new WebSocketService({ stabilityThreshold: 0 });
		try {
			const openSpy = this.spy();
			service.attachOpen(openSpy);
			const retryResetSpy = this.spy(internals(service)._retryStrategy, "reset");

			internals(service)._onOpen();

			assert.ok(openSpy.calledOnce, "'open' event fired");
			assert.ok(retryResetSpy.calledOnce, "retryStrategy.reset() called");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onError fires 'error' event",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const errorSpy = this.spy();
			service.attachError(errorSpy);

			internals(service)._onError();

			assert.ok(errorSpy.calledOnce, "'error' event fired");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onClose with code 1000 does NOT schedule retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const closeSpy = this.spy();
			service.attachClose(closeSpy);
			const scheduleSpy = this.spy(internals(service)._retryStrategy, "schedule");

			internals(service)._onClose(makeCloseEvent(service, { code: "1000" }));

			assert.ok(closeSpy.calledOnce, "'close' event fired");
			assert.strictEqual(
				(
					closeSpy.firstCall.args[0] as { getParameters(): { code: number } }
				).getParameters().code,
				1000,
			);
			assert.ok(scheduleSpy.notCalled, "retry.schedule NOT called for normal close");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onClose with abnormal code schedules retry",
	function (this: { stub: sinon.SinonStubStatic; spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const closeSpy = this.spy();
			service.attachClose(closeSpy);
			const scheduleSpy = this.stub(internals(service)._retryStrategy, "schedule").returns(
				true,
			);

			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

			assert.ok(closeSpy.calledOnce);
			assert.ok(scheduleSpy.calledOnce, "retry.schedule called for abnormal close");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onClose does not schedule retry when a close listener calls close()",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			// Once: close() fires its own synthetic close event.
			service.attachEventOnce("close", () => service.close());
			const retryScheduledSpy = this.spy();
			service.attachRetryScheduled(retryScheduledSpy);

			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

			assert.ok(retryScheduledSpy.notCalled, "no retryScheduled after the listener closed");
			assert.strictEqual(
				internals(service)._retryStrategy.getAttempts(),
				0,
				"no retry attempt burned",
			);
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onOpen leaves no stability timer when an open listener calls close()",
	(assert: Assert) => {
		const service = new WebSocketService();
		try {
			service.attachOpen(() => service.close());

			internals(service)._onOpen();

			assert.strictEqual(
				internals(service)._stableTimer,
				null,
				"no dangling stability timer",
			);
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onOpen leaves no stability timer when an open listener switches endpoints",
	(assert: Assert) => {
		const service = new WebSocketService();
		try {
			// Mimics close() + setupConnection(otherUrl) from the listener.
			service.attachOpen(() => {
				internals(service)._socket = { send: sinon.spy(), close: sinon.spy() };
			});

			internals(service)._onOpen();

			assert.strictEqual(
				internals(service)._stableTimer,
				null,
				"no stability timer armed for the unopened replacement socket",
			);
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	},
);

QUnit.test(
	"_onMessage fires 'message' event for every frame (no filtering)",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);

			internals(service)._onMessage(
				makeMessageEvent(service, { data: '{"action":"ANY","data":1}' }),
			);
			internals(service)._onMessage(makeMessageEvent(service, { data: "not-json" }));

			assert.strictEqual(msgSpy.callCount, 2, "every frame fires the message event");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onMessage forwards pcpFields when present",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);

			internals(service)._onMessage(
				makeMessageEvent(service, {
					data: "raw body",
					pcpFields: { action: "PCP_ACTION", "x-trace": "abc" },
				}),
			);

			assert.ok(msgSpy.calledOnce);
			const params = (msgSpy.firstCall.args[0] as Event).getParameters() as {
				data: string;
				pcpFields?: Record<string, string>;
			};
			assert.strictEqual(params.data, "raw body");
			assert.deepEqual(params.pcpFields, { action: "PCP_ACTION", "x-trace": "abc" });
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onMessage omits pcpFields on a plain socket",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);

			internals(service)._onMessage(makeMessageEvent(service, { data: "x" }));

			const params = (msgSpy.firstCall.args[0] as Event).getParameters() as {
				data: string;
				pcpFields?: Record<string, string>;
			};
			assert.strictEqual(params.pcpFields, undefined);
		} finally {
			service.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketService - send()
// ============================================================
QUnit.module("WebSocketService - send()");

QUnit.test("send() without connection is a no-op (does not throw)", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.expect(1);
		service.send("payload");
		assert.ok(true, "send() safely no-ops when socket is null");
	} finally {
		service.destroy();
	}
});

QUnit.test("send() delegates to underlying socket.send when connected", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket: MockSocket = {
			send: sinon.spy(),
			close: sinon.spy(),
			getReadyState: () => ReadyState.OPEN,
		};
		internals(service)._socket = mockSocket;

		service.send("hello");

		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args[0], "hello");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test(
	"send() no-ops when socket is bound but not OPEN (e.g. CONNECTING)",
	(assert: Assert) => {
		const service = new WebSocketService();
		try {
			const mockSocket: MockSocket = {
				send: sinon.spy(),
				close: sinon.spy(),
				getReadyState: () => ReadyState.CONNECTING,
			};
			internals(service)._socket = mockSocket;

			service.send("hello");

			assert.ok(mockSocket.send.notCalled, "socket.send is not called before OPEN");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	},
);

QUnit.test("send() ignores pcpFields when socket is not a SapPcpWebSocket", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket: MockSocket = {
			send: sinon.spy(),
			close: sinon.spy(),
			getReadyState: () => ReadyState.OPEN,
		};
		internals(service)._socket = mockSocket;

		service.send("hello", { action: "X" });

		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args.length, 1, "only one arg forwarded");
		assert.strictEqual(mockSocket.send.firstCall.args[0], "hello");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

// Fake a PCP socket without opening a real connection: set the prototype to
// SapPcpWebSocket.prototype so `instanceof` succeeds on the branch under test
// while keeping `send` / `close` as spies.
function installFakePcpSocket(service: InstanceType<typeof WebSocketService>): MockSocket {
	const mockSocket: MockSocket = {
		send: sinon.spy(),
		close: sinon.spy(),
		getReadyState: () => ReadyState.OPEN,
	};
	Object.setPrototypeOf(mockSocket, SapPcpWebSocket.prototype);
	internals(service)._socket = mockSocket;
	return mockSocket;
}

QUnit.test("send() forwards pcpFields when socket is a SapPcpWebSocket", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket = installFakePcpSocket(service);

		service.send("hello", { action: "X", extra: "y" });

		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args.length, 2);
		assert.strictEqual(mockSocket.send.firstCall.args[0], "hello");
		assert.deepEqual(mockSocket.send.firstCall.args[1], { action: "X", extra: "y" });
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - close()
// ============================================================
QUnit.module("WebSocketService - close()");

QUnit.test(
	"close() sets closed flag, resets retry, and closes socket",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const mockSocket: MockSocket & {
				detachOpen: sinon.SinonSpy;
				detachError: sinon.SinonSpy;
				detachClose: sinon.SinonSpy;
				detachMessage: sinon.SinonSpy;
			} = {
				send: sinon.spy(),
				close: sinon.spy(),
				detachOpen: sinon.spy(),
				detachError: sinon.spy(),
				detachClose: sinon.spy(),
				detachMessage: sinon.spy(),
			};
			internals(service)._socket = mockSocket;
			// Pre-populate retry state so close() drives a real transition
			// from active-retry to idle, firing retryReset once.
			internals(service)._retryStrategy.schedule(() => {
				/* noop */
			});
			const resetSpy = this.spy(internals(service)._retryStrategy, "reset");
			const retryResetSpy = this.spy();
			service.attachRetryReset(retryResetSpy);

			service.close();

			assert.strictEqual(internals(service)._retryPhase, "closed");
			assert.ok(resetSpy.calledOnce, "retry.reset called");
			assert.ok(
				retryResetSpy.calledOnce,
				"retryReset fires on the active-to-idle transition",
			);
			assert.ok(mockSocket.close.calledOnce);
			assert.ok(mockSocket.detachOpen.calledOnce, "detachOpen called on abandoned socket");
			assert.ok(mockSocket.detachError.calledOnce, "detachError called on abandoned socket");
			assert.ok(mockSocket.detachClose.calledOnce, "detachClose called on abandoned socket");
			assert.ok(
				mockSocket.detachMessage.calledOnce,
				"detachMessage called on abandoned socket",
			);
			assert.strictEqual(internals(service)._socket, null);
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"close() against an already-idle retry fires no retryReset",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const retryResetSpy = this.spy();
			service.attachRetryReset(retryResetSpy);

			service.close();
			service.close();

			assert.ok(
				retryResetSpy.notCalled,
				"no spurious retryReset when retry state was never active",
			);
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"close() with no live socket fires synthetic close event with undefined code",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			// No socket is bound (typical state during retry-pending window).
			const closeSpy = this.spy();
			service.attachClose(closeSpy);

			service.close();

			assert.ok(closeSpy.calledOnce, "close event fires from close()");
			const params = (closeSpy.firstCall.args[0] as Event).getParameters() as {
				code: number | undefined;
			};
			assert.strictEqual(params.code, undefined, "code is undefined for manual close");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"close() with live socket fires synthetic close once and only once",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const mockSocket: MockSocket & {
				detachOpen: sinon.SinonSpy;
				detachError: sinon.SinonSpy;
				detachClose: sinon.SinonSpy;
				detachMessage: sinon.SinonSpy;
			} = {
				send: sinon.spy(),
				close: sinon.spy(),
				detachOpen: sinon.spy(),
				detachError: sinon.spy(),
				detachClose: sinon.spy(),
				detachMessage: sinon.spy(),
			};
			internals(service)._socket = mockSocket;

			const closeSpy = this.spy();
			service.attachClose(closeSpy);

			service.close();

			// close() fires the synthetic close({ code: undefined }) itself and
			// detaches the service's listeners from the abandoned socket, so a
			// late close cannot reach `_onClose`.
			assert.ok(closeSpy.calledOnce, "synthetic close fired exactly once from close()");
			const params = (closeSpy.firstCall.args[0] as Event).getParameters() as {
				code: number | undefined;
			};
			assert.strictEqual(params.code, undefined);
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketService - retry event forwarding
// ============================================================
QUnit.module("WebSocketService - retry event forwarding");

QUnit.test("retryStrategy 'scheduled' is forwarded as 'retryScheduled'", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachRetryScheduled(spy);
		internals(service)._retryStrategy.fireEvent("scheduled", { attempt: 2, delay: 500 });
		assert.ok(spy.calledOnce);
	} finally {
		service.destroy();
	}
});

QUnit.test("retryStrategy 'maxAttemptsReached' is forwarded", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachRetryMaxAttemptsReached(spy);
		internals(service)._retryStrategy.fireEvent("maxAttemptsReached", { attempts: 5 });
		assert.ok(spy.calledOnce);
	} finally {
		service.destroy();
	}
});

QUnit.test("retryStrategy 'reset' is forwarded as 'retryReset'", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachRetryReset(spy);
		internals(service)._retryStrategy.fireEvent("reset");
		assert.ok(spy.calledOnce);
	} finally {
		service.destroy();
	}
});

QUnit.test(
	"max-attempts log fires once at the transition, not per post-exhaustion schedule()",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// RetryStrategy is sticky, so post-exhaustion schedule() calls must not produce
		// repeat warnings.
		const warningStub = this.stub(Log, "warning");
		const service = new WebSocketService({
			maxAttempts: 2,
			initialDelay: 60_000,
			maxJitter: 0,
		});
		try {
			const strategy = internals(service)._retryStrategy;
			const noop = () => {};
			strategy.schedule(noop);
			strategy.schedule(noop);
			strategy.schedule(noop); // transition: fires maxAttemptsReached
			strategy.schedule(noop); // sticky no-op
			strategy.schedule(noop); // sticky no-op

			const maxAttemptsCalls = warningStub
				.getCalls()
				.filter(
					(c) =>
						typeof c.args[0] === "string" &&
						c.args[0].includes("max reconnect attempts"),
				);
			assert.strictEqual(
				maxAttemptsCalls.length,
				1,
				"max-attempts warning logged exactly once across the exhaustion + 2 follow-up schedules",
			);
		} finally {
			service.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketService - stabilityThreshold
// ============================================================
QUnit.module("WebSocketService - stabilityThreshold");

QUnit.test(
	"default stabilityThreshold defers retry reset until connection is stable",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService();
			try {
				const resetSpy = sinon.spy(internals(service)._retryStrategy, "reset");
				internals(service)._onOpen();
				assert.ok(resetSpy.notCalled, "reset is not called immediately on open");
				clock.tick(999);
				assert.ok(resetSpy.notCalled, "still not called before threshold elapses");
				clock.tick(2);
				assert.ok(resetSpy.calledOnce, "called once threshold (1000ms) elapses");
			} finally {
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test(
	"_onClose cancels pending stability timer (counter does NOT reset)",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService();
			try {
				const resetSpy = sinon.spy(internals(service)._retryStrategy, "reset");
				internals(service)._onOpen();
				clock.tick(500);
				// Stub schedule so the abnormal-close branch does not actually
				// queue a reconnect that would later try to open a real socket.
				sinon.stub(internals(service)._retryStrategy, "schedule").returns(true);
				internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
				clock.tick(2000);
				assert.ok(
					resetSpy.notCalled,
					"stability timer cancelled by close; reset never fires",
				);
			} finally {
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test("custom stabilityThreshold honored", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({ stabilityThreshold: 250 });
		try {
			const resetSpy = sinon.spy(internals(service)._retryStrategy, "reset");
			internals(service)._onOpen();
			clock.tick(249);
			assert.ok(resetSpy.notCalled);
			clock.tick(2);
			assert.ok(resetSpy.calledOnce);
		} finally {
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test(
	"open-then-immediately-close cycle exhausts retry to maxAttemptsReached",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				initialDelay: 10,
				maxDelay: 10,
				maxAttempts: 2,
				maxJitter: 0,
				stabilityThreshold: 1000,
			});
			try {
				const maxSpy = sinon.spy();
				service.attachRetryMaxAttemptsReached(maxSpy);
				internals(service)._connectionUrl = "ws://test/";
				// Stub setupConnection so the retry callback does not try to
				// create a real WebSocket when the scheduled timer fires.
				sinon.stub(service, "setupConnection");

				// Simulate the open-then-close cycle three times. With
				// stabilityThreshold 1000ms and close happening at 0ms, the
				// timer is cancelled before reset fires; the counter
				// accumulates toward maxAttempts.
				for (let i = 0; i < 3; i++) {
					internals(service)._socket = makeMockSocket();
					internals(service)._onOpen();
					internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
					clock.tick(20); // let scheduled retry's setTimeout fire
				}

				assert.ok(maxSpy.calledOnce, "maxAttemptsReached fires after maxAttempts cycles");
			} finally {
				internals(service)._socket = null;
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

// ============================================================
// Module: WebSocketService - reactive endpoint switch from close listener
// ============================================================
QUnit.module("WebSocketService - reactive endpoint switch");

QUnit.test(
	"_onClose skips retry scheduling when a close listener already opened a new connection",
	function (this: { stub: sinon.SinonStubStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const scheduleSpy = this.stub(internals(service)._retryStrategy, "schedule").returns(
				true,
			);
			// Simulate the "consumer reconnects from inside the close handler"
			// pattern: the listener re-binds _socket non-null, mimicking what a
			// reactive setupConnection(otherUrl) would do.
			service.attachClose(() => {
				internals(service)._socket = {
					send: sinon.spy(),
					close: sinon.spy(),
				};
			});

			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

			assert.ok(
				scheduleSpy.notCalled,
				"no retry scheduled when listener already re-bound socket",
			);
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	},
);

QUnit.test(
	"retry callback bails when a consumer opened a new socket between schedule and fire",
	function (this: { stub: sinon.SinonStubStatic }, assert: Assert) {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				initialDelay: 10,
				maxDelay: 10,
				maxAttempts: 3,
				maxJitter: 0,
			});
			try {
				internals(service)._connectionUrl = "ws://test/";
				const setupSpy = this.stub(service, "setupConnection");

				// Close abnormally to schedule a retry. _socket is cleared by
				// _onClose, schedule() queues a setTimeout.
				internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
				assert.strictEqual(setupSpy.callCount, 0, "setupConnection not called yet");

				// Simulate the consumer opening a fresh socket before the
				// retry timer fires (e.g. from a deferred listener).
				internals(service)._socket = {
					send: sinon.spy(),
					close: sinon.spy(),
				};

				clock.tick(50); // let the scheduled timer run

				assert.ok(
					setupSpy.notCalled,
					"retry callback skipped setupConnection because _socket was re-bound",
				);
			} finally {
				internals(service)._socket = null;
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

// ============================================================
// Module: WebSocketService - heartbeat / stall detection
// ============================================================
QUnit.module("WebSocketService - heartbeat");

QUnit.test("heartbeat disabled by default: no timers armed on open", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({ stabilityThreshold: 0 });
		try {
			internals(service)._socket = { send: sinon.spy(), close: sinon.spy() };
			internals(service)._onOpen();

			assert.strictEqual(internals(service)._heartbeatTimer, null, "no probe timer");
			assert.strictEqual(internals(service)._watchdogTimer, null, "no watchdog timer");

			const probeSpy = sinon.spy();
			service.attachHeartbeatProbe(probeSpy);
			clock.tick(60_000);
			assert.ok(probeSpy.notCalled, "no probe ever fires when heartbeat is disabled");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test("heartbeatProbe fires at configured interval while OPEN", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		// Generous heartbeatTimeout so the watchdog does not interrupt the
		// probe interval while the test only exercises the periodic probe.
		const service = new WebSocketService({
			stabilityThreshold: 0,
			heartbeatInterval: 1000,
			heartbeatTimeout: 60_000,
		});
		try {
			internals(service)._socket = { send: sinon.spy(), close: sinon.spy() };
			const probeSpy = sinon.spy();
			service.attachHeartbeatProbe(probeSpy);

			internals(service)._onOpen();

			clock.tick(999);
			assert.strictEqual(probeSpy.callCount, 0, "no probe before first interval");
			clock.tick(2);
			assert.strictEqual(probeSpy.callCount, 1, "probe fires at interval");
			clock.tick(1000);
			assert.strictEqual(probeSpy.callCount, 2, "probe fires again at next interval");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test("inbound message resets the watchdog", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({
			stabilityThreshold: 0,
			heartbeatInterval: 1000,
		});
		try {
			const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
			internals(service)._socket = mockSocket;
			internals(service)._onOpen();

			clock.tick(1500);
			internals(service)._onMessage(makeMessageEvent(service, { data: "alive" }));
			clock.tick(1500); // total 3000ms, but watchdog re-armed at 1500ms

			assert.ok(mockSocket.close.notCalled, "watchdog reset by inbound message");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test(
	"watchdog expiry detaches, closes, fires close, and schedules retry immediately",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				stabilityThreshold: 0,
				heartbeatInterval: 1000,
			});
			try {
				const mockSocket = makeMockSocket();
				internals(service)._socket = mockSocket;
				const closeSpy = sinon.spy();
				service.attachClose(closeSpy);
				const scheduleSpy = sinon
					.stub(internals(service)._retryStrategy, "schedule")
					.returns(true);
				internals(service)._onOpen();

				clock.tick(2001);

				assert.ok(mockSocket.detachOpen.calledOnce, "detached open listener");
				assert.ok(mockSocket.detachError.calledOnce, "detached error listener");
				assert.ok(mockSocket.detachClose.calledOnce, "detached close listener");
				assert.ok(mockSocket.detachMessage.calledOnce, "detached message listener");
				assert.ok(
					mockSocket.close.calledOnce,
					"underlying socket closed best-effort on watchdog expiry",
				);
				assert.strictEqual(
					internals(service)._socket,
					null,
					"socket reference cleared immediately",
				);
				assert.ok(closeSpy.calledOnce, "synthetic close event fired immediately");
				assert.strictEqual(
					closeSpy.firstCall.args[0].getParameter("code"),
					undefined,
					"synthetic close event carries code: undefined",
				);
				assert.ok(
					scheduleSpy.calledOnce,
					"retry scheduled immediately without waiting for native close",
				);
			} finally {
				internals(service)._socket = null;
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test("a later plain 1000 close after watchdog recovery does not retry", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({
			stabilityThreshold: 0,
			heartbeatInterval: 1000,
		});
		try {
			internals(service)._socket = makeMockSocket();
			const scheduleSpy = sinon
				.stub(internals(service)._retryStrategy, "schedule")
				.returns(true);

			internals(service)._onOpen();
			clock.tick(2001); // watchdog expires and immediately schedules retry
			assert.ok(scheduleSpy.calledOnce, "retry scheduled on watchdog expiry");

			// Consumer reconnects; the new socket closes normally with 1000.
			internals(service)._socket = makeMockSocket();
			internals(service)._onClose(makeCloseEvent(service, { code: "1000" }));
			assert.ok(scheduleSpy.calledOnce, "a later plain 1000 close does not retry");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test(
	"close() after a watchdog expiry does not force a retry on the next 1000 close",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				stabilityThreshold: 0,
				heartbeatInterval: 1000,
			});
			try {
				const stalledSocket = makeMockSocket();
				internals(service)._socket = stalledSocket;
				internals(service)._onOpen();
				clock.tick(2001); // watchdog expires and detaches stalledSocket
				service.close(); // cancels any scheduled retry

				// Consumer reconnects; the new socket closes normally.
				internals(service)._socket = makeMockSocket();
				internals(service)._retryPhase = "ready";
				const scheduleSpy = sinon
					.stub(internals(service)._retryStrategy, "schedule")
					.returns(true);
				internals(service)._onClose(makeCloseEvent(service, { code: "1000" }));

				assert.ok(scheduleSpy.notCalled, "normal close of the new socket does not retry");
			} finally {
				internals(service)._socket = null;
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test(
	"default heartbeatTimeout lets an idle channel answer the probe in time",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				stabilityThreshold: 0,
				heartbeatInterval: 1000,
			});
			try {
				const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
				internals(service)._socket = mockSocket;
				// Peer answers every probe 50ms later; no other inbound traffic.
				service.attachHeartbeatProbe(() => {
					setTimeout(() => {
						internals(service)._onMessage(makeMessageEvent(service, { data: "pong" }));
					}, 50);
				});

				internals(service)._onOpen();
				clock.tick(3500);

				assert.ok(
					mockSocket.close.notCalled,
					"healthy idle socket not closed by the watchdog",
				);
			} finally {
				internals(service)._socket = null;
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test("close() disarms the heartbeat", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({
			stabilityThreshold: 0,
			heartbeatInterval: 1000,
			heartbeatTimeout: 5000,
		});
		try {
			const mockSocket = {
				send: sinon.spy(),
				close: sinon.spy(),
				detachOpen: sinon.spy(),
				detachError: sinon.spy(),
				detachClose: sinon.spy(),
				detachMessage: sinon.spy(),
			};
			internals(service)._socket = mockSocket;
			internals(service)._onOpen();
			const probeSpy = sinon.spy();
			service.attachHeartbeatProbe(probeSpy);

			service.close();
			clock.tick(2000);

			assert.ok(probeSpy.notCalled, "no probe fires after close()");
			assert.strictEqual(internals(service)._heartbeatTimer, null);
			assert.strictEqual(internals(service)._watchdogTimer, null);
		} finally {
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test("destroy() disarms the heartbeat (no leaked timers)", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({
			stabilityThreshold: 0,
			heartbeatInterval: 1000,
			heartbeatTimeout: 5000,
		});
		const mockSocket = {
			send: sinon.spy(),
			close: sinon.spy(),
			detachOpen: sinon.spy(),
			detachError: sinon.spy(),
			detachClose: sinon.spy(),
			detachMessage: sinon.spy(),
		};
		internals(service)._socket = mockSocket;
		internals(service)._onOpen();
		const probeSpy = sinon.spy();
		service.attachHeartbeatProbe(probeSpy);

		service.destroy();
		clock.tick(2000);

		assert.ok(probeSpy.notCalled, "no probe fires after destroy()");
	} finally {
		clock.restore();
	}
});

QUnit.test("re-arm on reconnection: watchdog runs against the new socket", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({
			stabilityThreshold: 0,
			heartbeatInterval: 1000,
			initialDelay: 10,
			maxDelay: 10,
			maxAttempts: 3,
			maxJitter: 0,
		});
		try {
			internals(service)._connectionUrl = "ws://test/";
			sinon.stub(service, "setupConnection");

			// First socket stalls.
			const firstSocket = makeMockSocket();
			internals(service)._socket = firstSocket;
			internals(service)._onOpen();
			clock.tick(2001);
			assert.ok(firstSocket.close.calledOnce, "first socket closed by watchdog");
			assert.strictEqual(
				internals(service)._socket,
				null,
				"stalled socket detached and nulled",
			);

			// Simulate retry binding a new socket and that socket opening.
			const secondSocket = makeMockSocket();
			internals(service)._socket = secondSocket;
			internals(service)._onOpen();

			assert.notStrictEqual(
				internals(service)._watchdogTimer,
				null,
				"watchdog re-armed for new socket",
			);

			clock.tick(2001);
			assert.ok(secondSocket.close.calledOnce, "watchdog fires against the new socket");
			assert.ok(firstSocket.close.calledOnce, "first socket not closed twice");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test(
	"heartbeatTimeout greater than heartbeatInterval: probe per interval, expiry at timeout",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				stabilityThreshold: 0,
				heartbeatInterval: 1000,
				heartbeatTimeout: 3000,
			});
			try {
				const mockSocket = makeMockSocket();
				internals(service)._socket = mockSocket;
				const probeSpy = sinon.spy();
				service.attachHeartbeatProbe(probeSpy);

				internals(service)._onOpen();

				clock.tick(1001);
				assert.strictEqual(probeSpy.callCount, 1, "probe fires at interval 1");
				assert.ok(mockSocket.close.notCalled, "no expiry yet at 1s");

				clock.tick(1000);
				assert.strictEqual(probeSpy.callCount, 2, "probe fires at interval 2");
				assert.ok(mockSocket.close.notCalled, "no expiry yet at 2s");

				clock.tick(1000);
				assert.strictEqual(probeSpy.callCount, 3, "probe fires at interval 3");
				assert.ok(mockSocket.close.calledOnce, "expiry at 3s timeout");
			} finally {
				internals(service)._socket = null;
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test("heartbeatTimeout defaults to twice heartbeatInterval when unset", (assert: Assert) => {
	const service = new WebSocketService({ heartbeatInterval: 2500 });
	try {
		assert.strictEqual(internals(service)._heartbeatInterval, 2500);
		assert.strictEqual(internals(service)._heartbeatTimeout, 5000);
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - hardening, resilience & send()
// ============================================================
QUnit.module("WebSocketService - resilience & hardening");

QUnit.test("non-finite heartbeatTimeout falls back to 2 * heartbeatInterval", (assert: Assert) => {
	const service = new WebSocketService({
		heartbeatInterval: 1000,
		heartbeatTimeout: Number.POSITIVE_INFINITY,
	});
	try {
		assert.strictEqual(
			internals(service)._heartbeatTimeout,
			2000,
			"Infinity clamped to default 2x",
		);
	} finally {
		service.destroy();
	}
});

QUnit.test(
	"_onClose detaches all 4 socket listeners symmetrically with close()",
	(assert: Assert) => {
		const service = new WebSocketService();
		try {
			const mockSocket = makeMockSocket();
			internals(service)._socket = mockSocket;
			internals(service)._onClose(makeCloseEvent(service, { code: "1000" }));
			assert.ok(mockSocket.detachOpen.calledOnce, "detachOpen");
			assert.ok(mockSocket.detachError.calledOnce, "detachError");
			assert.ok(mockSocket.detachClose.calledOnce, "detachClose");
			assert.ok(mockSocket.detachMessage.calledOnce, "detachMessage");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"setupConnection aborts if a synchronous retryReset listener destroys the service",
	(assert: Assert) => {
		const service = new WebSocketService({ maxAttempts: 3, initialDelay: 10, maxJitter: 0 });
		internals(service)._retryStrategy.schedule(() => {});
		service.attachRetryReset(() => {
			service.destroy();
		});
		service.setupConnection("ws://localhost:1/never-opened");
		assert.strictEqual(
			internals(service)._socket,
			null,
			"no socket opened after re-entrant destroy",
		);
	},
);

QUnit.test("send() returns boolean delivery feedback", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.strictEqual(service.send("hello"), false, "returns false when no socket is bound");

		const closedSock = makeMockSocket(() => ReadyState.CLOSED);
		internals(service)._socket = closedSock;
		assert.strictEqual(service.send("hello"), false, "returns false when socket is not OPEN");

		const openSock = makeMockSocket(() => ReadyState.OPEN);
		internals(service)._socket = openSock;
		assert.strictEqual(service.send("hello"), true, "returns true when sent on OPEN socket");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test(
	"beforeReconnect runs before automatic reconnect and reschedules when returning false or throwing",
	async (assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			let attempt = 0;
			const beforeReconnect = sinon.spy(async () => {
				attempt++;
				if (attempt === 1) return false;
				if (attempt === 2) throw new Error("session refresh failed");
				return true;
			});
			const service = new WebSocketService({
				initialDelay: 10,
				maxDelay: 10,
				maxJitter: 0,
				maxAttempts: 5,
				beforeReconnect,
			});
			const setupStub = sinon.stub(service, "setupConnection");
			try {
				internals(service)._connectionUrl = "ws://test/apc";
				internals(service)._usePCP = true;
				internals(service)._socket = makeMockSocket();
				internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

				// Attempt 1: beforeReconnect returns false -> does not open, schedules attempt 2
				clock.tick(10);
				await Promise.resolve();
				await Promise.resolve();
				assert.strictEqual(beforeReconnect.callCount, 1);
				assert.ok(setupStub.notCalled, "attempt 1 aborted by beforeReconnect => false");

				// Attempt 2: beforeReconnect throws -> does not open, schedules attempt 3
				clock.tick(10);
				await Promise.resolve();
				await Promise.resolve();
				assert.strictEqual(beforeReconnect.callCount, 2);
				assert.ok(setupStub.notCalled, "attempt 2 aborted by beforeReconnect throw");

				// Attempt 3: beforeReconnect resolves true -> opens socket
				clock.tick(10);
				await Promise.resolve();
				await Promise.resolve();
				assert.strictEqual(beforeReconnect.callCount, 3);
				assert.ok(
					setupStub.calledOnceWithExactly("ws://test/apc", true),
					"attempt 3 proceeds",
				);
			} finally {
				setupStub.restore();
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test(
	"reconnectOnOnline resumes even after retry exhaustion and cleans up listener on destroy",
	(assert: Assert) => {
		const service = new WebSocketService({
			initialDelay: 10,
			maxDelay: 10,
			maxJitter: 0,
			maxAttempts: 1,
			reconnectOnOnline: true,
		});
		const setupStub = sinon.stub(service, "setupConnection");
		try {
			internals(service)._connectionUrl = "ws://test/ewm";
			// Exhaust retry strategy
			internals(service)._retryStrategy.schedule(() => {});
			internals(service)._retryStrategy.schedule(() => {});
			assert.strictEqual(internals(service)._retryStrategy.getAttempts(), 2, "exhausted");

			window.dispatchEvent(new window.Event("online"));
			assert.ok(setupStub.calledOnceWithExactly("ws://test/ewm", false), "resumed on online");
			assert.strictEqual(internals(service)._retryStrategy.getAttempts(), 0, "backoff reset");

			// Manual close opts out of online resume
			service.close();
			window.dispatchEvent(new window.Event("online"));
			assert.ok(setupStub.calledOnce, "manual close prevents online auto-resume");

			// Destroy removes global listener
			service.destroy();
			internals(service)._retryPhase = "ready";
			window.dispatchEvent(new window.Event("online"));
			assert.ok(setupStub.calledOnce, "destroyed service ignores online events");
		} finally {
			setupStub.restore();
			service.destroy();
		}
	},
);

QUnit.test(
	"stale beforeReconnect hook is invalidated by external setupConnection() and by close()",
	async (assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const pendingHooks: Array<(value: boolean) => void> = [];
			const beforeReconnect = sinon.spy(
				() => new Promise<boolean>((resolve) => pendingHooks.push(resolve)),
			);
			const service = new WebSocketService({
				initialDelay: 10,
				maxDelay: 10,
				maxJitter: 0,
				maxAttempts: 3,
				beforeReconnect,
			});
			let setupStub: sinon.SinonStub | undefined;
			try {
				// 1) Invalidation via external setupConnection() (no close() in between).
				internals(service)._connectionUrl = "ws://test/first";
				internals(service)._socket = makeMockSocket();
				internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
				clock.tick(10); // starts stale beforeReconnect #1
				assert.strictEqual(beforeReconnect.callCount, 1, "hook #1 in flight");

				// External setupConnection() runs for real: bumps _reconnectEpoch, clears
				// the pending hook, and throws on invalid URL fragment -> schedules retry #2.
				service.setupConnection("ws://localhost/#fragment");
				clock.tick(10);
				assert.strictEqual(
					beforeReconnect.callCount,
					2,
					"external setupConnection() cleared the pending hook so hook #2 started",
				);

				setupStub = sinon.stub(service, "setupConnection");
				pendingHooks[0]?.(true); // stale hook #1 resolves -> must be ignored
				await Promise.resolve();
				await Promise.resolve();
				assert.ok(
					setupStub.notCalled,
					"stale hook #1 outcome ignored after external setupConnection()",
				);

				pendingHooks[1]?.(true); // active hook #2 resolves -> opens new session
				await Promise.resolve();
				await Promise.resolve();
				assert.ok(
					setupStub.calledOnceWithExactly("ws://localhost/#fragment", false),
					"active hook #2 opens",
				);

				// 2) Invalidation via close() while a hook is in flight.
				internals(service)._socket = makeMockSocket();
				internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
				clock.tick(10); // starts hook #3
				assert.strictEqual(beforeReconnect.callCount, 3, "hook #3 in flight");

				service.close();
				pendingHooks[2]?.(true);
				await Promise.resolve();
				await Promise.resolve();
				assert.strictEqual(setupStub.callCount, 1, "stale hook #3 ignored after close()");
			} finally {
				setupStub?.restore();
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test(
	"reconnectOnVisible resumes only when visible, respects manual close, and cleans up on destroy",
	(assert: Assert) => {
		let visState: DocumentVisibilityState = "hidden";
		const visDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState");
		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			get: () => visState,
		});
		const service = new WebSocketService({
			initialDelay: 10,
			maxDelay: 10,
			maxJitter: 0,
			maxAttempts: 1,
			reconnectOnVisible: true,
		});
		const setupStub = sinon.stub(service, "setupConnection");
		try {
			internals(service)._connectionUrl = "ws://test/ewm";
			document.dispatchEvent(new window.Event("visibilitychange"));
			assert.ok(setupStub.notCalled, "ignores visibilitychange while hidden");

			visState = "visible";
			document.dispatchEvent(new window.Event("visibilitychange"));
			assert.ok(
				setupStub.calledOnceWithExactly("ws://test/ewm", false),
				"resumes when visible",
			);

			service.close();
			document.dispatchEvent(new window.Event("visibilitychange"));
			assert.ok(setupStub.calledOnce, "manual close opts out of visibility resume");

			service.destroy();
			internals(service)._retryPhase = "ready";
			document.dispatchEvent(new window.Event("visibilitychange"));
			assert.ok(setupStub.calledOnce, "destroyed service ignores visibilitychange");
		} finally {
			setupStub.restore();
			service.destroy();
			if (visDescriptor) {
				Object.defineProperty(document, "visibilityState", visDescriptor);
			} else {
				delete (document as unknown as { visibilityState?: unknown }).visibilityState;
			}
		}
	},
);

QUnit.test(
	"reconnectOnOnline and reconnectOnVisible do not resurrect server-closed (1000) sessions or bypass maxAttempts: 0",
	(assert: Assert) => {
		const visState: DocumentVisibilityState = "visible";
		const visDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState");
		Object.defineProperty(document, "visibilityState", {
			configurable: true,
			get: () => visState,
		});
		const normalCloseSvc = new WebSocketService({
			maxAttempts: 3,
			reconnectOnOnline: true,
			reconnectOnVisible: true,
		});
		const noRetrySvc = new WebSocketService({
			maxAttempts: 0,
			reconnectOnOnline: true,
			reconnectOnVisible: true,
		});
		const normalSetupStub = sinon.stub(normalCloseSvc, "setupConnection");
		const noRetrySetupStub = sinon.stub(noRetrySvc, "setupConnection");
		try {
			// Server closes normally with code 1000 -> online/visible must not resurrect
			internals(normalCloseSvc)._connectionUrl = "ws://test/normal";
			internals(normalCloseSvc)._socket = makeMockSocket();
			internals(normalCloseSvc)._onClose(makeCloseEvent(normalCloseSvc, { code: "1000" }));
			window.dispatchEvent(new window.Event("online"));
			document.dispatchEvent(new window.Event("visibilitychange"));
			assert.ok(
				normalSetupStub.notCalled,
				"online/visible events do not resurrect a server-closed 1000 session",
			);

			// maxAttempts: 0 disables reconnect even on online/visible events
			internals(noRetrySvc)._connectionUrl = "ws://test/noretry";
			internals(noRetrySvc)._socket = makeMockSocket();
			internals(noRetrySvc)._onClose(makeCloseEvent(noRetrySvc, { code: "1006" }));
			window.dispatchEvent(new window.Event("online"));
			document.dispatchEvent(new window.Event("visibilitychange"));
			assert.ok(
				noRetrySetupStub.notCalled,
				"online/visible events do not bypass maxAttempts: 0",
			);
		} finally {
			normalSetupStub.restore();
			noRetrySetupStub.restore();
			normalCloseSvc.destroy();
			noRetrySvc.destroy();
			if (visDescriptor) {
				Object.defineProperty(document, "visibilityState", visDescriptor);
			} else {
				delete (document as unknown as { visibilityState?: unknown }).visibilityState;
			}
		}
	},
);

QUnit.test(
	"setupConnection aborts if a synchronous retryReset listener calls close()",
	(assert: Assert) => {
		const service = new WebSocketService({ maxAttempts: 3, initialDelay: 10, maxJitter: 0 });
		try {
			internals(service)._retryStrategy.schedule(() => {});
			service.attachRetryReset(() => {
				service.close();
			});
			service.setupConnection("ws://localhost:1/never-opened");
			assert.strictEqual(
				internals(service)._socket,
				null,
				"no socket opened when retryReset listener calls close()",
			);
			assert.strictEqual(internals(service)._retryPhase, "closed", "retry stays disabled");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"server-push-only watchdog arms when heartbeatTimeout > 0 and heartbeatInterval === 0",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				stabilityThreshold: 0,
				heartbeatInterval: 0,
				heartbeatTimeout: 2000,
			});
			try {
				const mockSocket = makeMockSocket();
				internals(service)._socket = mockSocket;
				const probeSpy = sinon.spy();
				service.attachHeartbeatProbe(probeSpy);
				const scheduleSpy = sinon
					.stub(internals(service)._retryStrategy, "schedule")
					.returns(true);

				internals(service)._onOpen();
				assert.strictEqual(
					internals(service)._heartbeatTimer,
					null,
					"no probe interval armed",
				);
				assert.notStrictEqual(
					internals(service)._watchdogTimer,
					null,
					"watchdog timer armed",
				);

				clock.tick(1500);
				internals(service)._onMessage(makeMessageEvent(service, { data: "push" }));
				clock.tick(1500);
				assert.ok(mockSocket.close.notCalled, "inbound server push resets watchdog");

				clock.tick(600);
				assert.ok(probeSpy.notCalled, "no heartbeatProbe fired in server-push-only mode");
				assert.ok(mockSocket.close.calledOnce, "watchdog expired after 2000ms of silence");
				assert.ok(scheduleSpy.calledOnce, "retry scheduled on watchdog expiry");
			} finally {
				internals(service)._socket = null;
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

QUnit.test(
	"constructor warns on invalid numeric options and when heartbeatTimeout <= heartbeatInterval",
	(assert: Assert) => {
		const warnStub = sinon.stub(Log, "warning");
		const svc1 = new WebSocketService({
			stabilityThreshold: -1,
			heartbeatInterval: Number.NaN,
			heartbeatTimeout: -10,
		});
		const svc2 = new WebSocketService({
			heartbeatInterval: 1000,
			heartbeatTimeout: 1000,
		});
		try {
			const messages = warnStub.getCalls().map((c) => String(c.args[0]));
			assert.ok(
				messages.some((m) => m.includes("stabilityThreshold")),
				"warns on invalid stabilityThreshold",
			);
			assert.ok(
				messages.some((m) => m.includes("heartbeatInterval")),
				"warns on invalid heartbeatInterval",
			);
			assert.ok(
				messages.some((m) => m.includes("invalid heartbeatTimeout")),
				"warns on invalid heartbeatTimeout",
			);
			assert.ok(
				messages.some((m) => m.includes("should exceed heartbeatInterval")),
				"warns when heartbeatTimeout <= heartbeatInterval",
			);
		} finally {
			warnStub.restore();
			svc1.destroy();
			svc2.destroy();
		}
	},
);

QUnit.test("close event reports reason: manual, watchdog, and socket", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const service = new WebSocketService({
			stabilityThreshold: 0,
			heartbeatInterval: 1000,
			maxAttempts: 0,
		});
		const events: Array<{ code: number | undefined; reason: string | undefined }> = [];
		service.attachClose((event) => {
			events.push({
				code: event.getParameter("code"),
				reason: event.getParameter("reason"),
			});
		});
		try {
			// 1. Socket-initiated close
			internals(service)._socket = makeMockSocket();
			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
			assert.deepEqual(
				events.at(-1),
				{ code: 1006, reason: "socket" },
				"socket close reports reason: 'socket'",
			);

			// 2. Watchdog expiry close
			internals(service)._socket = makeMockSocket();
			internals(service)._onOpen();
			clock.tick(2001);
			assert.deepEqual(
				events.at(-1),
				{ code: undefined, reason: "watchdog" },
				"watchdog expiry reports reason: 'watchdog'",
			);

			// 3. Manual close
			service.close();
			assert.deepEqual(
				events.at(-1),
				{ code: undefined, reason: "manual" },
				"close() reports reason: 'manual'",
			);

			// 4. Destroy close
			service.destroy();
			assert.deepEqual(
				events.at(-1),
				{ code: undefined, reason: "manual" },
				"destroy() reports reason: 'manual'",
			);
		} finally {
			internals(service)._socket = null;
			if (!service.isDestroyed()) service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test(
	"reconnect() closes any bound socket, resets retry budget, and reopens with last URL and usePCP",
	(assert: Assert) => {
		const warnStub = sinon.stub(Log, "warning");
		const service = new WebSocketService({ maxAttempts: 1, initialDelay: 10, maxJitter: 0 });
		const setupStub = sinon.stub(service, "setupConnection");
		try {
			// No previous URL -> warns and no-ops
			service.reconnect();
			assert.ok(setupStub.notCalled, "no-op before any setupConnection()");
			assert.ok(
				warnStub
					.getCalls()
					.some((c) => String(c.args[0]).includes("no previous connection URL")),
				"warns when no previous URL",
			);

			// Disconnected / exhausted -> opens fresh connection with last URL and PCP mode
			internals(service)._connectionUrl = "ws://test/apc";
			internals(service)._usePCP = true;
			service.reconnect();
			assert.ok(
				setupStub.calledOnceWithExactly("ws://test/apc", true),
				"reopens with last URL and usePCP when disconnected",
			);

			// With a bound socket -> closes it first, then calls setupConnection
			const mockSocket = makeMockSocket();
			internals(service)._socket = mockSocket;
			service.reconnect();
			assert.ok(mockSocket.close.calledOnce, "existing socket closed before reconnect");
			assert.strictEqual(setupStub.callCount, 2, "setupConnection called again after close");
			assert.ok(
				setupStub.secondCall.calledWithExactly("ws://test/apc", true),
				"preserved URL and usePCP",
			);

			// After destroy -> warns and no-ops
			service.destroy();
			service.reconnect();
			assert.strictEqual(setupStub.callCount, 2, "no-op after destroy()");
			assert.ok(
				warnStub
					.getCalls()
					.some((c) => String(c.args[0]).includes("reconnect: called after destroy()")),
				"warns after destroy()",
			);
		} finally {
			warnStub.restore();
			setupStub.restore();
			internals(service)._socket = null;
			if (!service.isDestroyed()) service.destroy();
		}
	},
);
