import Event from "sap/ui/base/Event";
import Log from "sap/base/Log";
import type {
	WebSocket$CloseEvent,
	WebSocket$CloseEventParameters,
	WebSocket$MessageEvent,
} from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";

import WebSocketService from "ui5/misc/util/websocket/WebSocketService";

import type RetryStrategy from "ui5/misc/util/websocket/RetryStrategy";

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

QUnit.test("default stabilityThreshold is 1000ms", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		assert.strictEqual(internals(service)._stabilityThreshold, 1000);
	} finally {
		service.destroy();
	}
});

// ============================================================
// Module: WebSocketService - setupConnection()
// ============================================================
QUnit.module("WebSocketService - setupConnection()");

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
		assert.strictEqual(internals(service)._closed, false);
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

			assert.strictEqual(internals(service)._socket, null, "_socket cleared after throw");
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
			assert.strictEqual(internals(service)._closed, true, "_closed flag honored");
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
	// After destroy, setupConnection should refuse to open a socket.
	service.setupConnection("ws://test/");
	assert.strictEqual(internals(service)._socket, null, "no socket created after destroy");
});

// ============================================================
// Module: WebSocketService - typed event wrappers
// ============================================================
QUnit.module("WebSocketService - typed event wrappers");

QUnit.test("attachX/detachX round-trip carries typed params and chains", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		const chained = service.attachMessage(spy).attachClose(() => {});
		assert.strictEqual(chained, service, "attachX returns this for chaining");
		service.fireEvent("message", { data: "hello", pcpFields: { x: "y" } });
		assert.ok(spy.calledOnce, "attached handler fired");
		const params = (spy.firstCall.args[0] as Event).getParameters() as {
			data: string;
			pcpFields?: Record<string, string>;
		};
		assert.strictEqual(params.data, "hello");
		assert.deepEqual(params.pcpFields, { x: "y" });
		service.detachMessage(spy);
		service.fireEvent("message", { data: "again" });
		assert.strictEqual(spy.callCount, 1, "detached handler does not fire again");
	} finally {
		service.destroy();
	}
});

QUnit.test("attachEventOnce is the supported once-semantics escape hatch", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachEventOnce("open", spy);
		service.fireEvent("open", {});
		service.fireEvent("open", {});
		assert.strictEqual(spy.callCount, 1, "once-handler fired only on first emission");
	} finally {
		service.destroy();
	}
});

QUnit.test("inherited attachEvent reaches the same dispatcher", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const spy = sinon.spy();
		service.attachEvent("message", spy);
		service.fireEvent("message", { data: "via untyped path" });
		assert.ok(spy.calledOnce, "untyped attach reaches the same dispatcher");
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
		// With stabilityThreshold: 0 the legacy immediate-reset path runs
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
	"_onClose after close() does not schedule retry",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			service.close();
			const scheduleSpy = this.spy(internals(service)._retryStrategy, "schedule");
			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));
			assert.ok(scheduleSpy.notCalled, "no retry scheduled after manual close()");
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

QUnit.test(
	"_onMessage drops frames that arrive after the user closed the service",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const service = new WebSocketService();
		try {
			const msgSpy = this.spy();
			service.attachMessage(msgSpy);
			service.close();

			internals(service)._onMessage(makeMessageEvent(service, { data: "late" }));

			assert.ok(msgSpy.notCalled, "no 'message' event fired for late frame");
		} finally {
			service.destroy();
		}
	},
);

QUnit.test(
	"_onOpen drops async opens that arrive after close() (no dangling stable timer)",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService();
			try {
				const openSpy = this.spy();
				service.attachOpen(openSpy);
				const resetSpy = sinon.spy(internals(service)._retryStrategy, "reset");
				service.close();
				resetSpy.resetHistory(); // ignore the reset from close()

				internals(service)._onOpen();
				clock.tick(2000);

				assert.ok(openSpy.notCalled, "no synthetic open fired for orphan socket");
				assert.ok(resetSpy.notCalled, "no stray retry reset after close");
				assert.strictEqual(
					internals(service)._stableTimer,
					null,
					"no dangling stability timer",
				);
			} finally {
				service.destroy();
			}
		} finally {
			clock.restore();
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
		const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
		internals(service)._socket = mockSocket;

		service.send("hello");

		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args[0], "hello");
	} finally {
		internals(service)._socket = null;
		service.destroy();
	}
});

QUnit.test("send() ignores pcpFields when socket is not a SapPcpWebSocket", (assert: Assert) => {
	const service = new WebSocketService();
	try {
		const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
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
	const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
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

			assert.strictEqual(internals(service)._closed, true);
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

QUnit.test(
	"close() then setupConnection: late close from abandoned socket does not corrupt new socket",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		// Regression: without `close()` detaching listeners from the abandoned
		// socket, a late async close event from the old socket would null
		// `_socket` and schedule a retry against the new endpoint, even though
		// the consumer's close-then-reconnect already moved on.
		const service = new WebSocketService();
		try {
			const oldSocket: MockSocket & {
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
			internals(service)._socket = oldSocket;

			service.close();
			assert.strictEqual(
				internals(service)._socket,
				null,
				"close() nulls the abandoned socket reference",
			);
			assert.ok(
				oldSocket.detachClose.calledOnce,
				"close() detaches the service's listener from the abandoned socket",
			);

			// Bind a fresh socket as if `setupConnection` ran synchronously
			// after close(), then verify a stale `_onClose` invocation from
			// the abandoned socket would not corrupt the new socket. In
			// production the detach above prevents the invocation entirely;
			// here we drive the handler directly to confirm the `_closed`
			// guard backstops it.
			const newSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
			internals(service)._socket = newSocket;

			const scheduleSpy = this.spy(internals(service)._retryStrategy, "schedule");
			internals(service)._closed = true; // simulate the close() state pre-detach
			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

			assert.strictEqual(
				internals(service)._socket,
				newSocket,
				"_onClose under _closed=true does not null the new socket",
			);
			assert.ok(scheduleSpy.notCalled, "no stray retry scheduled for the new endpoint");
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
	"_onOpen does NOT schedule a stability timer if open handler calls close() synchronously",
	function (this: { spy: sinon.SinonSpyStatic }, assert: Assert) {
		// Regression: _onOpen used to schedule setTimeout for stability AFTER
		// fireOpen returned, with no _closed re-check. A consumer that called
		// service.close() synchronously inside the open handler would leak
		// the timer handle until it fired (then call reset() on an
		// already-idle strategy). Defensive guard at the schedule site.
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService();
			try {
				service.attachOpen(() => service.close());
				internals(service)._onOpen();
				assert.strictEqual(
					(service as unknown as { _stableTimer: unknown })._stableTimer,
					null,
					"no stability timer scheduled after sync close inside open handler",
				);
			} finally {
				service.destroy();
			}
		} finally {
			clock.restore();
		}
	},
);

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
					internals(service)._socket = {
						send: sinon.spy(),
						close: sinon.spy(),
					};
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

QUnit.test("watchdog expiry closes the underlying socket", (assert: Assert) => {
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

			clock.tick(2001);

			assert.ok(mockSocket.close.calledOnce, "underlying socket closed on watchdog expiry");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test("watchdog expiry triggers the retry path", (assert: Assert) => {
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
			const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
			internals(service)._socket = mockSocket;
			internals(service)._connectionUrl = "ws://test/";
			const scheduleSpy = sinon
				.stub(internals(service)._retryStrategy, "schedule")
				.returns(true);

			internals(service)._onOpen();
			clock.tick(2001); // watchdog expires, socket.close() called

			// Real WebSocket would fire close asynchronously; here we drive it.
			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

			assert.ok(scheduleSpy.calledOnce, "retry scheduled after stall-driven close");
		} finally {
			internals(service)._socket = null;
			service.destroy();
		}
	} finally {
		clock.restore();
	}
});

QUnit.test(
	"watchdog expiry retries even when the peer echoes close code 1000",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				stabilityThreshold: 0,
				heartbeatInterval: 1000,
			});
			try {
				internals(service)._socket = { send: sinon.spy(), close: sinon.spy() };
				const scheduleSpy = sinon
					.stub(internals(service)._retryStrategy, "schedule")
					.returns(true);

				internals(service)._onOpen();
				clock.tick(2001); // watchdog expires, socket.close() sends 1000
				internals(service)._onClose(makeCloseEvent(service, { code: "1000" }));
				assert.ok(scheduleSpy.calledOnce, "retry scheduled after stall-driven 1000 close");

				internals(service)._socket = { send: sinon.spy(), close: sinon.spy() };
				internals(service)._onClose(makeCloseEvent(service, { code: "1000" }));
				assert.ok(scheduleSpy.calledOnce, "a later plain 1000 close does not retry");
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
	"close() after a watchdog expiry does not force a retry on the next 1000 close",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		try {
			const service = new WebSocketService({
				stabilityThreshold: 0,
				heartbeatInterval: 1000,
			});
			try {
				const stalledSocket = {
					send: sinon.spy(),
					close: sinon.spy(),
					detachOpen: sinon.spy(),
					detachError: sinon.spy(),
					detachClose: sinon.spy(),
					detachMessage: sinon.spy(),
				};
				internals(service)._socket = stalledSocket;
				internals(service)._onOpen();
				clock.tick(2001); // watchdog expires
				service.close(); // detaches, so the stalled socket's close never reaches _onClose

				// Consumer reconnects; the new socket closes normally.
				internals(service)._socket = { send: sinon.spy(), close: sinon.spy() };
				internals(service)._closed = false;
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
			const firstSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
			internals(service)._socket = firstSocket;
			internals(service)._onOpen();
			clock.tick(2001);
			assert.ok(firstSocket.close.calledOnce, "first socket closed by watchdog");

			// Drive _onClose so the timers are disarmed and _socket is nulled.
			internals(service)._onClose(makeCloseEvent(service, { code: "1006" }));

			// Simulate retry binding a new socket and that socket opening.
			const secondSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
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
				const mockSocket: MockSocket = { send: sinon.spy(), close: sinon.spy() };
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
