import type { StandardSchemaV1 } from "@standard-schema/spec";
import Log from "sap/base/Log";
import Event from "sap/ui/base/Event";
import ReadyState from "sap/ui/core/ws/ReadyState";
import type { WebSocket$MessageEvent } from "sap/ui/core/ws/WebSocket";
import SapPcpWebSocket from "sap/ui/core/ws/SapPcpWebSocket";

import WebSocketService from "ui5/misc/util/websocket/WebSocketService";
import WebSocketActionRouter from "ui5/misc/util/websocket/WebSocketActionRouter";

interface MockSocket {
	send: sinon.SinonSpy;
	close: sinon.SinonSpy;
	getReadyState: () => ReadyState;
}

interface WebSocketServiceInternals {
	_socket: MockSocket | null;
	_onMessage(event: WebSocket$MessageEvent): void;
}

const svcInternals = (service: InstanceType<typeof WebSocketService>) =>
	service as unknown as WebSocketServiceInternals;

interface TestMessageEventParameters {
	data?: string;
	pcpFields?: Record<string, string>;
}

const makeMessageEvent = (
	source: WebSocketService,
	params: TestMessageEventParameters,
): WebSocket$MessageEvent =>
	new Event("message", source, params) as unknown as WebSocket$MessageEvent;

function installFakePcpSocket(service: InstanceType<typeof WebSocketService>): MockSocket {
	const mockSocket: MockSocket = {
		send: sinon.spy(),
		close: sinon.spy(),
		getReadyState: () => ReadyState.OPEN,
	};
	Object.setPrototypeOf(mockSocket, SapPcpWebSocket.prototype);
	svcInternals(service)._socket = mockSocket;
	return mockSocket;
}

function installFakePlainSocket(service: InstanceType<typeof WebSocketService>): MockSocket {
	const mockSocket: MockSocket = {
		send: sinon.spy(),
		close: sinon.spy(),
		getReadyState: () => ReadyState.OPEN,
	};
	svcInternals(service)._socket = mockSocket;
	return mockSocket;
}

// ============================================================
// Module: WebSocketActionRouter - registry semantics
// ============================================================
QUnit.module("WebSocketActionRouter - registry");

QUnit.test("unregisterAction removes the handler", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("X", handler);
		router.unregisterAction("X");
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(handler.notCalled);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("re-registering the same action silently replaces", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const first = sinon.spy();
		const second = sinon.spy();
		router.registerAction("X", first);
		router.registerAction("X", second);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(first.notCalled, "first handler is replaced");
		assert.ok(second.calledOnce, "second handler dispatches");
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("registerAction accepts an empty action name", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "", data: 1 }) }),
		);
		assert.ok(handler.calledOnce);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - parse argument (#122)
// ============================================================

interface OrderPayload {
	orderId: string;
	qty: number;
}

/**
 * Standard Schema test double. On success it returns the order plus
 * `checked: true`, so a test can tell the validated `value` apart from the
 * raw payload.
 */
const orderSchema = (
	mode: "sync" | "async" = "sync",
): StandardSchemaV1<OrderPayload & { checked: true }> => ({
	"~standard": {
		version: 1,
		vendor: "test",
		validate: (value) => {
			const order = value as Partial<OrderPayload> | null;
			const result: StandardSchemaV1.Result<OrderPayload & { checked: true }> =
				typeof order?.orderId === "string" && typeof order.qty === "number"
					? { value: { orderId: order.orderId, qty: order.qty, checked: true } }
					: { issues: [{ message: "orderId must be a string", path: ["orderId"] }] };
			return mode === "async" ? Promise.resolve(result) : result;
		},
	},
});

const dispatchOrder = (svc: WebSocketService, data: unknown): void =>
	svcInternals(svc)._onMessage(
		makeMessageEvent(svc, { data: JSON.stringify({ action: "ORDER_UPDATE", data }) }),
	);

QUnit.module("WebSocketActionRouter - parse argument");

QUnit.test("a Standard Schema hands the handler its validated value", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		let received: (OrderPayload & { checked: true }) | undefined;
		router.registerAction("ORDER_UPDATE", orderSchema(), (order) => {
			received = order;
		});
		dispatchOrder(svc, { orderId: "42", qty: 7 });
		assert.deepEqual(received, { orderId: "42", qty: 7, checked: true });

		// @ts-expect-error - a bare type argument is the unchecked generic #122 removed
		router.registerAction<OrderPayload>("ORDER_UPDATE", (order: OrderPayload) => order);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"a schema without `types` types the handler from its validate result",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			let orderId: string | undefined;
			router.registerAction(
				"ORDER_UPDATE",
				{
					"~standard": {
						version: 1,
						vendor: "test",
						validate: () => ({ value: { orderId: "42" } }),
					},
				},
				(order) => {
					orderId = order.orderId; // compile-time check: `unknown` here would not typecheck
				},
			);
			dispatchOrder(svc, { orderId: "42", qty: 7 });
			assert.strictEqual(orderId, "42");
		} finally {
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test("a parser function's return value reaches the handler", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction(
			"ORDER_UPDATE",
			(data) => ({ wrapped: data }),
			(wrapped) => handler(wrapped.wrapped),
		);
		dispatchOrder(svc, { orderId: "42", qty: 7 });
		assert.deepEqual(handler.firstCall?.args, [{ orderId: "42", qty: 7 }]);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("an invalid payload is logged and never reaches the handler", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	const logError = sinon.stub(Log, "error");
	try {
		const handler = sinon.spy();
		router.registerAction("ORDER_UPDATE", orderSchema(), handler);
		dispatchOrder(svc, { orderId: 42, qty: 7 });
		assert.ok(handler.notCalled, "handler is skipped");
		const logged = logError.getCalls().map((call) => `${call.args[0]} ${call.args[1]}`);
		assert.ok(
			logged.some(
				(line) => line.includes("ORDER_UPDATE") && line.includes("orderId must be a string"),
			),
			`error log names the action and the issue (got: ${JSON.stringify(logged)})`,
		);
	} finally {
		logError.restore();
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("an asynchronous Standard Schema is rejected, not awaited", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	const logError = sinon.stub(Log, "error");
	try {
		const handler = sinon.spy();
		router.registerAction("ORDER_UPDATE", orderSchema("async"), handler);
		dispatchOrder(svc, { orderId: "42", qty: 7 });
		assert.ok(handler.notCalled, "handler is skipped");
		const logged = logError.getCalls().map((call) => `${call.args[0]} ${call.args[1]}`);
		assert.ok(
			logged.some((line) => line.includes("ORDER_UPDATE") && line.includes("asynchronous")),
			`error log names the action and the async schema (got: ${JSON.stringify(logged)})`,
		);
	} finally {
		logError.restore();
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - sendAction (PCP)
// ============================================================
QUnit.module("WebSocketActionRouter - sendAction (PCP)");

QUnit.test("emits action header and serialized body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePcpSocket(svc);
		router.sendAction("PING", { t: 42 });
		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args[0], JSON.stringify({ t: 42 }));
		assert.deepEqual(mockSocket.send.firstCall.args[1], { action: "PING" });
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("undefined data sends an empty body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePcpSocket(svc);
		router.sendAction("DISCONNECT");
		assert.strictEqual(mockSocket.send.firstCall.args[0], "");
		assert.deepEqual(mockSocket.send.firstCall.args[1], { action: "DISCONNECT" });
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("scalar payloads serialize correctly", (assert: Assert) => {
	const cases: [string, unknown, string][] = [
		["null", null, "null"],
		["number", 42, "42"],
		["boolean", true, "true"],
		["string", "hello", '"hello"'],
	];
	for (const [label, data, expected] of cases) {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const mockSocket = installFakePcpSocket(svc);
			router.sendAction("X", data);
			assert.strictEqual(
				mockSocket.send.firstCall.args[0],
				expected,
				`${label} serialises to ${expected}`,
			);
		} finally {
			svcInternals(svc)._socket = null;
			router.destroy();
			svc.destroy();
		}
	}
});

QUnit.test(
	"catches JSON.stringify throws (circular data) and does not propagate",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const mockSocket = installFakePcpSocket(svc);
			const circular: Record<string, unknown> = { a: 1 };
			circular.self = circular;

			assert.expect(2);
			try {
				router.sendAction("X", circular);
				assert.ok(true, "stringify error swallowed");
			} catch {
				assert.ok(false, "stringify error must not propagate");
			}
			assert.ok(mockSocket.send.notCalled);
		} finally {
			svcInternals(svc)._socket = null;
			router.destroy();
			svc.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketActionRouter - sendAction (plain)
// ============================================================
QUnit.module("WebSocketActionRouter - sendAction (plain)");

QUnit.test("wraps { action, data } in the frame body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePlainSocket(svc);
		router.sendAction("PING", { t: 42 });
		assert.ok(mockSocket.send.calledOnce);
		assert.strictEqual(mockSocket.send.firstCall.args.length, 1);
		assert.deepEqual(JSON.parse(mockSocket.send.firstCall.args[0] as string), {
			action: "PING",
			data: { t: 42 },
		});
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("undefined data is elided from the envelope", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePlainSocket(svc);
		router.sendAction("DISCONNECT");
		assert.deepEqual(JSON.parse(mockSocket.send.firstCall.args[0] as string), {
			action: "DISCONNECT",
		});
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - dispatch (PCP receive)
// ============================================================
QUnit.module("WebSocketActionRouter - dispatch (PCP receive)");

QUnit.test("routes via pcpFields.action with raw text body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("PCP_ACTION", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: "raw body text",
				pcpFields: { action: "PCP_ACTION" },
			}),
		);
		assert.ok(handler.calledOnce);
		assert.strictEqual(handler.firstCall.args[0], "raw body text");
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("JSON-parses PCP body when it looks like JSON", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("PCP_JSON", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: '{"foo":"bar","n":1}',
				pcpFields: { action: "PCP_JSON" },
			}),
		);
		assert.deepEqual(handler.firstCall.args[0], { foo: "bar", n: 1 });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("empty PCP body yields undefined data", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("PCP_EMPTY", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: "", pcpFields: { action: "PCP_EMPTY" } }),
		);
		assert.strictEqual(handler.firstCall.args[0], undefined);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"PCP frame without actionHeader does not fall through to plain JSON envelope parsing",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const handler = sinon.spy();
			router.registerAction("SPOOFED", handler);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, {
					data: JSON.stringify({ action: "SPOOFED", data: { ok: true } }),
					pcpFields: { otherHeader: "value" },
				}),
			);
			assert.ok(handler.notCalled, "PCP frame missing actionHeader is ignored, not plain-parsed");
		} finally {
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test("scalar payloads round-trip through PCP body", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("SCALAR", handler);
		const wirePairs: [string, unknown][] = [
			["null", null],
			["42", 42],
			["-3.14", -3.14],
			["0", 0],
			["true", true],
			["false", false],
			['"hello"', "hello"],
		];
		for (const [wire] of wirePairs) {
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: wire, pcpFields: { action: "SCALAR" } }),
			);
		}
		assert.strictEqual(handler.callCount, wirePairs.length);
		for (let i = 0; i < wirePairs.length; i++) {
			const [, expected] = wirePairs[i]!;
			assert.deepEqual(handler.getCall(i).args[0], expected);
		}
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"non-JSON body starting with JSON-start char falls back to raw text",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const handler = sinon.spy();
			router.registerAction("FALLBACK", handler);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: "tuesday", pcpFields: { action: "FALLBACK" } }),
			);
			assert.strictEqual(handler.firstCall.args[0], "tuesday");
		} finally {
			router.destroy();
			svc.destroy();
		}
	},
);

// ============================================================
// Module: WebSocketActionRouter - dispatch (plain receive)
// ============================================================
QUnit.module("WebSocketActionRouter - dispatch (plain receive)");

QUnit.test("routes from { action, data } envelope", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("MY_ACTION", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: JSON.stringify({ action: "MY_ACTION", data: { foo: "bar" } }),
			}),
		);
		assert.ok(handler.calledOnce);
		assert.deepEqual(handler.firstCall.args[0], { foo: "bar" });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("falls through when envelope has no action", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("ANY", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ data: { x: 1 } }) }),
		);
		assert.ok(handler.notCalled);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - handler isolation
// ============================================================
QUnit.module("WebSocketActionRouter - handler isolation");

QUnit.test("a throwing handler does not propagate", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		router.registerAction("BAD", () => {
			throw new Error("intentional");
		});
		assert.expect(1);
		try {
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "BAD", data: 1 }) }),
			);
			assert.ok(true, "throwing handler does not surface");
		} catch {
			assert.ok(false, "throwing handler escaped router");
		}
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("subsequent frames still dispatch after a throwing handler", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		router.registerAction("BAD", () => {
			throw new Error("intentional");
		});
		const goodHandler = sinon.spy();
		router.registerAction("GOOD", goodHandler);

		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "BAD", data: 1 }) }),
		);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "GOOD", data: 2 }) }),
		);
		assert.ok(goodHandler.calledOnce);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - destroy
// ============================================================
QUnit.module("WebSocketActionRouter - destroy");

QUnit.test("destroy detaches the message listener", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("X", handler);
		router.destroy();
		assert.notOk(svc.hasListeners("message"), "router listener detached from service");
		// Frame after destroy must not dispatch.
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(handler.notCalled);
	} finally {
		svc.destroy();
	}
});

QUnit.test("destroy is idempotent", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		assert.expect(0);
		router.destroy();
		router.destroy();
	} catch (err) {
		assert.ok(false, `second destroy threw: ${String(err)}`);
	} finally {
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - envelope parsing edges
// ============================================================
QUnit.module("WebSocketActionRouter - envelope parsing edges");

QUnit.test("ignores plain-mode frame when action is not a string", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("42", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: JSON.stringify({ action: 42, data: { foo: "bar" } }),
			}),
		);
		assert.ok(handler.notCalled, "non-string action falls through");
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("ignores plain-mode frame with invalid JSON", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("X", handler);
		svcInternals(svc)._onMessage(makeMessageEvent(svc, { data: "{{{" }));
		assert.ok(handler.notCalled, "invalid JSON falls through");
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("plain-mode dispatch tolerates leading whitespace per RFC 8259", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const handler = sinon.spy();
		router.registerAction("X", handler);
		svcInternals(svc)._onMessage(makeMessageEvent(svc, { data: ' \n\t{"action":"X","data":1}' }));
		assert.strictEqual(handler.firstCall.args[0], 1);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

// ============================================================
// Module: WebSocketActionRouter - custom actionHeader
// ============================================================
QUnit.module("WebSocketActionRouter - custom actionHeader");

QUnit.test("PCP inbound dispatch uses the configured header field", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc, { actionHeader: "X-Action" });
	try {
		const handler = sinon.spy();
		router.registerAction("DO", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: JSON.stringify({ ok: true }),
				pcpFields: { "X-Action": "DO" },
			}),
		);
		assert.ok(handler.calledOnce, "handler routed via custom header");
		assert.deepEqual(handler.firstCall.args[0], { ok: true });
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"PCP inbound: default 'action' field is ignored when a custom header is configured",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc, { actionHeader: "X-Action" });
		try {
			const handler = sinon.spy();
			router.registerAction("DO", handler);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, {
					data: JSON.stringify({ ok: true }),
					pcpFields: { action: "DO" },
				}),
			);
			assert.ok(handler.notCalled, "default field does not reach a custom-header router");
		} finally {
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test("PCP sendAction emits the configured header field", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc, { actionHeader: "messageType" });
	try {
		const sock = installFakePcpSocket(svc);
		router.sendAction("DO", { x: 1 });
		assert.ok(sock.send.calledOnce);
		const headers = sock.send.firstCall.args[1] as Record<string, string>;
		assert.strictEqual(headers.messageType, "DO");
		assert.notOk("action" in headers, "default field is not emitted");
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"plain-mode wire format is unchanged when actionHeader is overridden",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc, { actionHeader: "X-Action" });
		try {
			const sock = installFakePlainSocket(svc);
			router.sendAction("DO", { x: 1 });
			assert.deepEqual(JSON.parse(sock.send.firstCall.args[0] as string), {
				action: "DO",
				data: { x: 1 },
			});
		} finally {
			svcInternals(svc)._socket = null;
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.module("WebSocketActionRouter - lifecycle guards");

QUnit.test("post-destroy registerAction and sendAction are no-ops", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const sock = installFakePlainSocket(svc);
		router.destroy();
		router.destroy(); // idempotent

		router.registerAction("AFTER", sinon.spy());
		router.sendAction("AFTER", { ok: true });

		const registry = (router as unknown as { _registry: Map<string, unknown> })._registry;
		assert.strictEqual(registry.size, 0, "registerAction does not mutate registry after destroy()");
		assert.ok(sock.send.notCalled, "sendAction does not send after destroy()");
	} finally {
		svcInternals(svc)._socket = null;
		svc.destroy();
	}
});

QUnit.test("destroy() is safe when WebSocketService was destroyed first", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	const detachSpy = sinon.spy(svc, "detachMessage");

	svc.destroy();
	router.destroy();

	assert.ok(detachSpy.notCalled, "router skips detachMessage when service is already destroyed");
});
