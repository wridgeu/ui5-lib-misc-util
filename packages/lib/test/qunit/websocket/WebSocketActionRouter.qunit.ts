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
		router.unregisterAction("X", handler);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
		);
		assert.ok(handler.notCalled);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("unregisterAllActions clears one action or all actions", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const a1 = sinon.spy();
		const a2 = sinon.spy();
		const b1 = sinon.spy();
		const c1 = sinon.spy();
		router.registerAction("A", a1);
		router.registerAction("A", a2);
		router.registerAction("B", b1);
		router.registerAction("C", c1);

		router.unregisterAllActions("A");
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "A", data: 1 }) }),
		);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "B", data: 1 }) }),
		);
		assert.ok(a1.notCalled && a2.notCalled, "all handlers for A removed");
		assert.ok(b1.calledOnce, "B unaffected");

		router.unregisterAllActions();
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "B", data: 2 }) }),
		);
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: JSON.stringify({ action: "C", data: 2 }) }),
		);
		assert.strictEqual(b1.callCount, 1, "B cleared by unregisterAllActions()");
		assert.ok(c1.notCalled, "C cleared by unregisterAllActions()");
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"multiple handlers can subscribe to the same action and unsubscribe independently",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const first = sinon.spy();
			const second = sinon.spy();
			const unsubFirst = router.registerAction("X", first);
			router.registerAction("X", second);

			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 1 }) }),
			);
			assert.ok(first.calledOnce, "first handler runs");
			assert.ok(second.calledOnce, "second handler runs");

			// Unsubscribe only first via returned handle.
			unsubFirst();
			unsubFirst(); // idempotent
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 2 }) }),
			);
			assert.ok(first.calledOnce, "first handler no longer runs after unsubscribe");
			assert.strictEqual(second.callCount, 2, "second handler still runs");

			// Selective unregisterAction(name, handler) removes only the targeted handler.
			const third = sinon.spy();
			router.registerAction("X", third);
			router.unregisterAction("X", second);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "X", data: 3 }) }),
			);
			assert.strictEqual(second.callCount, 2, "second handler removed selectively");
			assert.ok(third.calledOnce, "third handler unaffected");
		} finally {
			router.destroy();
			svc.destroy();
		}
	},
);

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
				(line) =>
					line.includes("ORDER_UPDATE") && line.includes("orderId must be a string"),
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
			assert.ok(
				handler.notCalled,
				"PCP frame missing actionHeader is ignored, not plain-parsed",
			);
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
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, { data: ' \n\t{"action":"X","data":1}' }),
		);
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
		assert.strictEqual(
			registry.size,
			0,
			"registerAction does not mutate registry after destroy()",
		);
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

// ============================================================
// Module: WebSocketActionRouter - PCP headers, decoding & hooks
// ============================================================
QUnit.module("WebSocketActionRouter - PCP headers, decoding & hooks");

QUnit.test("forwards pcpFields to both unparsed and parsed handlers", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const rawHandler = sinon.spy();
		const parsedHandler = sinon.spy();
		router.registerAction("HU_SCAN", rawHandler);
		router.registerAction("ORDER_UPDATE", orderSchema(), parsedHandler);

		const headers = { action: "HU_SCAN", HU: "1800000123", BIN: "A-01-02" };
		svcInternals(svc)._onMessage(makeMessageEvent(svc, { data: "", pcpFields: headers }));
		assert.strictEqual(rawHandler.firstCall.args[0], undefined, "empty body is undefined");
		assert.deepEqual(rawHandler.firstCall.args[1], headers, "pcpFields passed as 2nd arg");

		const orderHeaders = { action: "ORDER_UPDATE", WAREHOUSE: "1710" };
		svcInternals(svc)._onMessage(
			makeMessageEvent(svc, {
				data: JSON.stringify({ orderId: "O1", qty: 5 }),
				pcpFields: orderHeaders,
			}),
		);
		assert.deepEqual(
			parsedHandler.firstCall.args[0],
			{ orderId: "O1", qty: 5, checked: true },
			"validated payload",
		);
		assert.deepEqual(
			parsedHandler.firstCall.args[1],
			orderHeaders,
			"pcpFields passed to parsed handler",
		);
	} finally {
		router.destroy();
		svc.destroy();
	}
});

QUnit.test("sendAction forwards extra pcpFields and preserves actionHeader", (assert: Assert) => {
	const svc = new WebSocketService();
	const router = new WebSocketActionRouter(svc);
	try {
		const mockSocket = installFakePcpSocket(svc);
		const sent = router.sendAction("PACK", undefined, {
			HU: "1800000123",
			action: "SPOOF",
		});
		assert.strictEqual(sent, true, "returns true when sent");
		assert.strictEqual(mockSocket.send.firstCall.args[0], "");
		assert.deepEqual(
			mockSocket.send.firstCall.args[1],
			{ HU: "1800000123", action: "PACK" },
			"extra pcpFields forwarded while actionHeader wins",
		);
	} finally {
		svcInternals(svc)._socket = null;
		router.destroy();
		svc.destroy();
	}
});

QUnit.test(
	"sendAction in PCP mode coalesces non-JSON-serializable values to empty string",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const mockSocket = installFakePcpSocket(svc);
			router.sendAction("FN", () => {});
			router.sendAction("TOJSON", { toJSON: () => undefined });
			assert.strictEqual(
				mockSocket.send.firstCall.args[0],
				"",
				"function becomes empty string",
			);
			assert.strictEqual(
				mockSocket.send.secondCall.args[0],
				"",
				"toJSON => undefined becomes empty string",
			);
		} finally {
			svcInternals(svc)._socket = null;
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test(
	"pcpBodyDecoding 'structured' and 'raw' preserve 18-digit SSCCs as strings",
	(assert: Assert) => {
		const sscc = "340123450000000017";
		const svc = new WebSocketService();
		const structured = new WebSocketActionRouter(svc, { pcpBodyDecoding: "structured" });
		const raw = new WebSocketActionRouter(svc, { pcpBodyDecoding: "raw" });
		try {
			const structuredSpy = sinon.spy();
			const rawSpy = sinon.spy();
			structured.registerAction("SSCC", structuredSpy);
			raw.registerAction("SSCC", rawSpy);

			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: sscc, pcpFields: { action: "SSCC" } }),
			);
			assert.strictEqual(
				structuredSpy.firstCall.args[0],
				sscc,
				"structured keeps SSCC string",
			);
			assert.strictEqual(rawSpy.firstCall.args[0], sscc, "raw keeps SSCC string");

			// JSON objects still decode in 'structured', stay raw in 'raw'.
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: '{"hu":"1"}', pcpFields: { action: "SSCC" } }),
			);
			assert.deepEqual(
				structuredSpy.secondCall.args[0],
				{ hu: "1" },
				"structured parses JSON object",
			);
			assert.strictEqual(
				rawSpy.secondCall.args[0],
				'{"hu":"1"}',
				"raw keeps JSON object raw",
			);
		} finally {
			structured.destroy();
			raw.destroy();
			svc.destroy();
		}
	},
);

QUnit.test(
	"runParser rejects non-native thenables and suppresses rejected async Standard Schemas",
	async (assert: Assert) => {
		const svc = new WebSocketService();
		const errors: unknown[] = [];
		const router = new WebSocketActionRouter(svc, {
			onError: (err) => errors.push(err),
		});
		const logError = sinon.stub(Log, "error");
		try {
			const thenableSchema: StandardSchemaV1<string> = {
				"~standard": {
					version: 1,
					vendor: "test",
					validate: () =>
						({
							// oxlint-disable-next-line unicorn/no-thenable -- intentionally testing non-native PromiseLike rejection handling
							then: (_resolve: unknown, reject?: (e: unknown) => void) => {
								reject?.(new Error("async boom"));
							},
						}) as unknown as Promise<StandardSchemaV1.Result<string>>,
				},
			};
			const rejectedPromiseSchema: StandardSchemaV1<string> = {
				"~standard": {
					version: 1,
					vendor: "test",
					validate: () => Promise.reject(new Error("rejected async schema")),
				},
			};

			const h1 = sinon.spy();
			const h2 = sinon.spy();
			router.registerAction("A", thenableSchema, h1);
			router.registerAction("B", rejectedPromiseSchema, h2);

			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "A", data: "x" }) }),
			);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "B", data: "x" }) }),
			);

			// Allow microtask queue to flush to ensure no unhandled rejection occurs.
			await new Promise((resolve) => setTimeout(resolve, 0));

			assert.ok(h1.notCalled && h2.notCalled, "neither handler ran");
			assert.strictEqual(errors.length, 2, "both async schemas reported to onError");
			assert.ok(
				errors[0] instanceof TypeError && errors[1] instanceof TypeError,
				"both TypeError",
			);
		} finally {
			logError.restore();
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test(
	"onUnhandledAction and onError hooks receive diagnostics and stay isolated",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const unhandled = sinon.spy();
		const onError = sinon.spy();
		const router = new WebSocketActionRouter(svc, {
			onUnhandledAction: unhandled,
			onError,
		});
		const logError = sinon.stub(Log, "error");
		try {
			// Unregistered action -> onUnhandledAction
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, {
					data: '{"k":1}',
					pcpFields: { action: "UNKNOWN", HU: "H1" },
				}),
			);
			assert.ok(unhandled.calledOnce, "onUnhandledAction called");
			assert.strictEqual(unhandled.firstCall.args[0], "UNKNOWN");
			assert.deepEqual(unhandled.firstCall.args[1], { k: 1 });
			assert.deepEqual(unhandled.firstCall.args[2], { action: "UNKNOWN", HU: "H1" });

			// Malformed / unroutable frame -> onError
			svcInternals(svc)._onMessage(makeMessageEvent(svc, { data: "not-json" }));
			assert.strictEqual(onError.callCount, 1, "onError called for unroutable frame");
			assert.strictEqual(onError.firstCall.args[1].action, undefined);

			// Throwing handler -> onError AND sibling handler still runs
			const sibling = sinon.spy();
			router.registerAction("MIXED", () => {
				throw new Error("boom");
			});
			router.registerAction("MIXED", sibling);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "MIXED", data: 7 }) }),
			);
			assert.strictEqual(onError.callCount, 2, "onError called for throwing handler");
			assert.strictEqual(onError.secondCall.args[1].action, "MIXED");
			assert.ok(sibling.calledOnce, "sibling handler still ran after first handler threw");
		} finally {
			logError.restore();
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test(
	"re-entrant unsubscribe during dispatch skips removed sibling handlers",
	(assert: Assert) => {
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const second = sinon.spy();
			let removeSecond: (() => void) | undefined;
			router.registerAction("EVICT", () => {
				removeSecond?.();
			});
			removeSecond = router.registerAction("EVICT", second);

			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "EVICT", data: 1 }) }),
			);
			assert.ok(second.notCalled, "unsubscribed sibling skipped during dispatch");

			const clearedSibling = sinon.spy();
			router.registerAction("CLEAR_ALL", () => {
				router.unregisterAllActions("CLEAR_ALL");
			});
			router.registerAction("CLEAR_ALL", clearedSibling);

			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "CLEAR_ALL", data: 1 }) }),
			);
			assert.ok(
				clearedSibling.notCalled,
				"sibling skipped after unregisterAllActions(action)",
			);
		} finally {
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test(
	"warns on pcpFields with plain socket, unroutable frames without onError, and post-destroy calls",
	(assert: Assert) => {
		const warnStub = sinon.stub(Log, "warning");
		const svc = new WebSocketService();
		const router = new WebSocketActionRouter(svc);
		try {
			const sock = installFakePlainSocket(svc);
			router.sendAction("PING", { ok: true }, { extra: "ignored" });
			assert.ok(sock.send.calledOnce, "plain frame still sent");
			assert.ok(
				warnStub
					.getCalls()
					.some((c) =>
						String(c.args[0]).includes("pcpFields ignored on a plain WebSocket"),
					),
				"warns when pcpFields passed on a plain socket",
			);

			svcInternals(svc)._onMessage(makeMessageEvent(svc, { data: "unroutable-frame" }));
			assert.ok(
				warnStub
					.getCalls()
					.some((c) => String(c.args[0]).includes("frame could not be routed")),
				"warns on unroutable frame when onError is unset",
			);

			assert.strictEqual(router.isDestroyed(), false, "isDestroyed() is false initially");
			router.destroy();
			assert.strictEqual(router.isDestroyed(), true, "isDestroyed() is true after destroy()");
			router.registerAction("AFTER", sinon.spy());
			router.sendAction("AFTER", { ok: true });
			assert.ok(
				warnStub
					.getCalls()
					.some((c) =>
						String(c.args[0]).includes("registerAction: called after destroy()"),
					),
				"warns on post-destroy registerAction",
			);
			assert.ok(
				warnStub
					.getCalls()
					.some((c) => String(c.args[0]).includes("sendAction: called after destroy()")),
				"warns on post-destroy sendAction",
			);
		} finally {
			warnStub.restore();
			svcInternals(svc)._socket = null;
			router.destroy();
			svc.destroy();
		}
	},
);

QUnit.test(
	"runParser rejects asynchronous custom parser functions and suppresses rejections",
	async (assert: Assert) => {
		const svc = new WebSocketService();
		const errors: unknown[] = [];
		const router = new WebSocketActionRouter(svc, {
			onError: (err) => errors.push(err),
		});
		const logError = sinon.stub(Log, "error");
		try {
			const handler = sinon.spy();
			router.registerAction(
				"ASYNC_FN",
				async () => Promise.reject(new Error("async parser boom")),
				handler,
			);
			svcInternals(svc)._onMessage(
				makeMessageEvent(svc, { data: JSON.stringify({ action: "ASYNC_FN", data: 1 }) }),
			);
			await new Promise((resolve) => setTimeout(resolve, 0));

			assert.ok(handler.notCalled, "handler skipped for async parser function");
			assert.strictEqual(errors.length, 1, "reported to onError");
			assert.ok(errors[0] instanceof TypeError, "throws TypeError");
		} finally {
			logError.restore();
			router.destroy();
			svc.destroy();
		}
	},
);
