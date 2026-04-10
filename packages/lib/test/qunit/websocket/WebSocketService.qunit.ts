sap.ui.define(
	["ui5/misc/util/websocket/WebSocketService"],
	(WebSocketService: typeof import("ui5/misc/util/websocket/WebSocketService").default) => {
		"use strict";

		const { test, module } = QUnit;

		type ParsedMessage = import("ui5/misc/util/websocket/types").ParsedMessage;
		type RetryStrategy = import("ui5/misc/util/websocket/RetryStrategy").default;

		// ---------------------------------------------------------------------------
		// Typed accessor for private members used in tests. This makes the tests
		// honest about poking at internals without scattering `as any` casts.
		// ---------------------------------------------------------------------------

		interface MockSocket {
			send: sinon.SinonSpy;
			close: sinon.SinonSpy;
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

		// Minimal shape of the sap.ui.base.Event objects that UI5 WebSocket passes
		// to attached handlers. We only need getParameters() in these tests.
		interface FakeUI5Event<T extends object> {
			getParameters(): T;
		}

		const makeEvent = <T extends object>(params: T): FakeUI5Event<T> => ({
			getParameters: () => params,
		});

		// ---------------------------------------------------------------------------
		// Module loading
		// ---------------------------------------------------------------------------

		module("WebSocketService - module loading", () => {
			test("WebSocketService module is loadable", (assert) => {
				assert.ok(WebSocketService, "WebSocketService class is defined");
			});
		});

		// ---------------------------------------------------------------------------
		// Action registry
		// ---------------------------------------------------------------------------

		module("WebSocketService - action registry", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("registerAction stores a handler that can be retrieved internally", (assert) => {
				const handler = (_data: unknown) => {
					/* noop */
				};
				service.registerAction("testAction", handler);
				const registry = (service as unknown as { actionRegistry: Map<string, unknown> })
					.actionRegistry;
				assert.ok(registry.has("testAction"), "registry contains the registered action");
				assert.strictEqual(
					registry.get("testAction"),
					handler,
					"registry stores the correct handler",
				);
			});

			test("unregisterAction removes the handler", (assert) => {
				const handler = (_data: unknown) => {
					/* noop */
				};
				service.registerAction("testAction", handler);
				service.unregisterAction("testAction");
				const registry = (service as unknown as { actionRegistry: Map<string, unknown> })
					.actionRegistry;
				assert.notOk(
					registry.has("testAction"),
					"registry no longer contains the action after unregister",
				);
			});

			test("unregisterAction on unknown action does not throw", (assert) => {
				assert.expect(1);
				try {
					service.unregisterAction("nonExistent");
					assert.ok(true, "no error thrown");
				} catch {
					assert.ok(false, "unexpected error thrown");
				}
			});
		});

		// ---------------------------------------------------------------------------
		// setMessageParser
		// ---------------------------------------------------------------------------

		module("WebSocketService - setMessageParser", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("setMessageParser replaces the active parser", (assert) => {
				const customParser = (_rawData: string): ParsedMessage => ({
					action: "custom",
					data: null,
				});
				service.setMessageParser(customParser);
				const currentParser = (
					service as unknown as { messageParser: (raw: string) => ParsedMessage | null }
				).messageParser;
				assert.strictEqual(currentParser, customParser, "parser was replaced");
			});
		});

		// ---------------------------------------------------------------------------
		// isConnected
		// ---------------------------------------------------------------------------

		module("WebSocketService - isConnected", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("isConnected() returns false before setupConnection is called", (assert) => {
				assert.strictEqual(service.isConnected(), false, "not connected initially");
			});
		});

		// ---------------------------------------------------------------------------
		// destroy
		// ---------------------------------------------------------------------------

		module("WebSocketService - destroy", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			test("destroy() completes without error", (assert) => {
				assert.expect(1);
				try {
					service.destroy();
					assert.ok(true, "destroy completed without error");
				} catch {
					assert.ok(false, "destroy threw an unexpected error");
				}
			});
		});

		// ---------------------------------------------------------------------------
		// Internal handlers and message dispatch (coverage)
		// ---------------------------------------------------------------------------

		module("WebSocketService - internal handlers", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("_onOpen fires 'open' event and resets retry strategy", (assert) => {
				const openSpy = sinon.spy();
				service.attachEvent("open", openSpy);
				const retryResetSpy = sinon.spy(internals(service).retryStrategy, "reset");

				internals(service)._onOpen();

				assert.ok(openSpy.calledOnce, "'open' event fired");
				assert.ok(retryResetSpy.calledOnce, "retryStrategy.reset() called");
			});

			test("_onError fires 'error' event", (assert) => {
				const errorSpy = sinon.spy();
				service.attachEvent("error", errorSpy);

				internals(service)._onError();

				assert.ok(errorSpy.calledOnce, "'error' event fired");
			});

			test("_onClose with code 1000 does NOT schedule retry", (assert) => {
				const closeSpy = sinon.spy();
				service.attachEvent("close", closeSpy);
				const scheduleSpy = sinon.spy(internals(service).retryStrategy, "schedule");

				internals(service)._onClose(makeEvent({ code: "1000" }));

				assert.ok(closeSpy.calledOnce, "'close' event fired");
				assert.strictEqual(
					(
						closeSpy.firstCall.args[0] as { getParameters(): { code: number } }
					).getParameters().code,
					1000,
					"code parameter is 1000",
				);
				assert.ok(scheduleSpy.notCalled, "retry.schedule NOT called for normal close");
			});

			test("_onClose with abnormal code schedules retry", (assert) => {
				const closeSpy = sinon.spy();
				service.attachEvent("close", closeSpy);
				const scheduleSpy = sinon
					.stub(internals(service).retryStrategy, "schedule")
					.returns(true);

				internals(service)._onClose(makeEvent({ code: "1006" }));

				assert.ok(closeSpy.calledOnce, "'close' event fired");
				assert.ok(scheduleSpy.calledOnce, "retry.schedule called for abnormal close");
			});

			test("_onClose after close() does not schedule retry", (assert) => {
				service.close();
				const scheduleSpy = sinon.spy(internals(service).retryStrategy, "schedule");
				// simulate socket notifying close after manual close
				internals(service)._onClose(makeEvent({ code: "1006" }));
				assert.ok(scheduleSpy.notCalled, "no retry scheduled after manual close()");
			});

			test("_onMessage routes parsed message to registered action handler", (assert) => {
				const handler = sinon.spy();
				service.registerAction("MY_ACTION", handler);

				const payload = JSON.stringify({
					action: "MY_ACTION",
					data: { foo: "bar" },
				});
				internals(service)._onMessage(makeEvent({ data: payload }));

				assert.ok(handler.calledOnce, "registered action handler invoked");
				assert.deepEqual(
					handler.firstCall.args[0],
					{ foo: "bar" },
					"handler called with parsed data",
				);
			});

			test("_onMessage fires 'message' event when no action handler matches", (assert) => {
				const msgSpy = sinon.spy();
				service.attachEvent("message", msgSpy);

				const payload = JSON.stringify({ action: "UNKNOWN", data: { x: 1 } });
				internals(service)._onMessage(makeEvent({ data: payload }));

				assert.ok(msgSpy.calledOnce, "generic 'message' event fired");
			});

			test("_onMessage fires 'message' event for malformed JSON", (assert) => {
				const msgSpy = sinon.spy();
				service.attachEvent("message", msgSpy);

				internals(service)._onMessage(makeEvent({ data: "not-json" }));

				assert.ok(msgSpy.calledOnce, "'message' event fired even for unparseable data");
				const params = (
					msgSpy.firstCall.args[0] as {
						getParameters(): { parsed: ParsedMessage | null };
					}
				).getParameters();
				assert.strictEqual(params.parsed, null, "parsed result is null for malformed JSON");
			});
		});

		// ---------------------------------------------------------------------------
		// defaultMessageParser branches
		// ---------------------------------------------------------------------------

		module("WebSocketService - defaultMessageParser", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("parses JSON with top-level action field", (assert) => {
				const result = internals(service).defaultMessageParser(
					JSON.stringify({ action: "X", data: { ok: 1 } }),
				);
				assert.deepEqual(result, { action: "X", data: { ok: 1 } });
			});

			test("parses JSON with pcpFields.action taking precedence", (assert) => {
				const result = internals(service).defaultMessageParser(
					JSON.stringify({
						pcpFields: { action: "PCP_X" },
						action: "OUTER",
						data: { val: 2 },
					}),
				);
				assert.ok(result, "result is not null");
				assert.strictEqual(result?.action, "PCP_X", "pcpFields.action wins");
			});

			test("returns null when no action field is present", (assert) => {
				const result = internals(service).defaultMessageParser(
					JSON.stringify({ data: { foo: "bar" } }),
				);
				assert.strictEqual(result, null, "no action → null");
			});

			test("returns null for invalid JSON", (assert) => {
				const result = internals(service).defaultMessageParser("{{{");
				assert.strictEqual(result, null, "unparseable → null");
			});

			test("falls back to entire parsed object when no data field", (assert) => {
				const result = internals(service).defaultMessageParser(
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
		});

		// ---------------------------------------------------------------------------
		// send() behavior
		// ---------------------------------------------------------------------------

		module("WebSocketService - send()", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("send() without connection is a no-op (does not throw)", (assert) => {
				assert.expect(1);
				try {
					service.send("payload");
					assert.ok(true, "send() safely no-ops when socket is null");
				} catch {
					assert.ok(false, "send() should not throw when socket is null");
				}
			});

			test("send() delegates to underlying socket.send when connected", (assert) => {
				const mockSocket: MockSocket = {
					send: sinon.spy(),
					close: sinon.spy(),
				};
				internals(service).socket = mockSocket;

				service.send("hello");

				assert.ok(mockSocket.send.calledOnce, "socket.send called");
				assert.strictEqual(mockSocket.send.firstCall.args[0], "hello", "payload forwarded");
			});
		});

		// ---------------------------------------------------------------------------
		// close() behavior
		// ---------------------------------------------------------------------------

		module("WebSocketService - close()", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("close() sets closed flag, cancels retry, and closes socket", (assert) => {
				const mockSocket: MockSocket = {
					send: sinon.spy(),
					close: sinon.spy(),
				};
				internals(service).socket = mockSocket;
				const cancelSpy = sinon.spy(internals(service).retryStrategy, "cancel");

				service.close();

				assert.strictEqual(internals(service).closed, true, "closed flag set");
				assert.ok(cancelSpy.calledOnce, "retry.cancel called");
				assert.ok(mockSocket.close.calledOnce, "socket.close called");
				assert.strictEqual(internals(service).socket, null, "socket reference cleared");
			});
		});

		// ---------------------------------------------------------------------------
		// Retry event forwarding
		// ---------------------------------------------------------------------------

		module("WebSocketService - retry event forwarding", (hooks) => {
			let service: InstanceType<typeof WebSocketService>;

			hooks.beforeEach(() => {
				service = new WebSocketService();
			});

			hooks.afterEach(() => {
				service.destroy();
			});

			test("retryStrategy 'scheduled' event is forwarded as 'retryScheduled'", (assert) => {
				const forwardedSpy = sinon.spy();
				service.attachEvent("retryScheduled", forwardedSpy);

				internals(service).retryStrategy.fireEvent("scheduled", {
					attempt: 2,
					delay: 500,
				});

				assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
			});

			test("retryStrategy 'maxAttemptsReached' is forwarded", (assert) => {
				const forwardedSpy = sinon.spy();
				service.attachEvent("retryMaxAttemptsReached", forwardedSpy);

				internals(service).retryStrategy.fireEvent("maxAttemptsReached", {
					attempts: 5,
				});

				assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
			});

			test("retryStrategy 'reset' is forwarded as 'retryReset'", (assert) => {
				const forwardedSpy = sinon.spy();
				service.attachEvent("retryReset", forwardedSpy);

				internals(service).retryStrategy.fireEvent("reset");

				assert.ok(forwardedSpy.calledOnce, "forwarded event fired");
			});
		});
	},
);
