sap.ui.define(
	["ui5/misc/util/websocket/WebSocketService"],
	(WebSocketService: typeof import("ui5/misc/util/websocket/WebSocketService").default) => {
		"use strict";

		const { test, module } = QUnit;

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
				const registry = (service as any).actionRegistry as Map<string, unknown>;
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
				const registry = (service as any).actionRegistry as Map<string, unknown>;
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
				const customParser = (_rawData: string) => ({ action: "custom", data: null });
				service.setMessageParser(customParser);
				const currentParser = (service as any).messageParser as unknown;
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
	},
);
