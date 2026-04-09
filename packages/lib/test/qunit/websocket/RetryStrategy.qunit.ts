sap.ui.define(
	["ui5/misc/util/websocket/RetryStrategy", "sap/ui/base/Event"],
	(
		RetryStrategy: typeof import("ui5/misc/util/websocket/RetryStrategy").default,
		Event: typeof import("sap/ui/base/Event").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		// ---------------------------------------------------------------------------
		// Module loading
		// ---------------------------------------------------------------------------

		module("RetryStrategy - module loading", () => {
			test("RetryStrategy module is loadable", (assert) => {
				assert.ok(RetryStrategy, "RetryStrategy class is defined");
			});
		});

		// ---------------------------------------------------------------------------
		// schedule()
		// ---------------------------------------------------------------------------

		module("RetryStrategy - schedule()", (hooks) => {
			let strategy: InstanceType<typeof RetryStrategy>;

			hooks.beforeEach(() => {
				strategy = new RetryStrategy({ maxAttempts: 3, initialDelay: 10, maxJitter: 0 });
			});

			hooks.afterEach(() => {
				strategy.destroy();
			});

			test("schedule() increments attempt count", (assert) => {
				assert.strictEqual(strategy.getAttempts(), 0, "starts at 0");
				strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(
					strategy.getAttempts(),
					1,
					"incremented to 1 after first schedule",
				);
				strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(
					strategy.getAttempts(),
					2,
					"incremented to 2 after second schedule",
				);
			});

			test("schedule() returns true while under maxAttempts", (assert) => {
				const result1 = strategy.schedule(() => {
					/* noop */
				});
				const result2 = strategy.schedule(() => {
					/* noop */
				});
				const result3 = strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(result1, true, "first call returns true");
				assert.strictEqual(result2, true, "second call returns true");
				assert.strictEqual(result3, true, "third call returns true");
			});

			test("schedule() returns false after maxAttempts", (assert) => {
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				const result = strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(
					result,
					false,
					"fourth call returns false (maxAttempts=3 reached)",
				);
			});

			test("schedule() fires 'scheduled' event with attempt and delay params", (assert) => {
				const done = assert.async();
				strategy.attachEvent("scheduled", (event: InstanceType<typeof Event>) => {
					const params = event.getParameters() as { attempt: number; delay: number };
					assert.strictEqual(params.attempt, 1, "attempt param is 1");
					assert.ok(typeof params.delay === "number", "delay param is a number");
					done();
				});
				strategy.schedule(() => {
					/* noop */
				});
			});
		});

		// ---------------------------------------------------------------------------
		// reset()
		// ---------------------------------------------------------------------------

		module("RetryStrategy - reset()", (hooks) => {
			let strategy: InstanceType<typeof RetryStrategy>;

			hooks.beforeEach(() => {
				strategy = new RetryStrategy({ maxAttempts: 5, initialDelay: 10, maxJitter: 0 });
			});

			hooks.afterEach(() => {
				strategy.destroy();
			});

			test("reset() clears attempt count", (assert) => {
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(strategy.getAttempts(), 2, "has 2 attempts before reset");
				strategy.reset();
				assert.strictEqual(strategy.getAttempts(), 0, "reset to 0 after reset()");
			});

			test("reset() fires 'reset' event", (assert) => {
				const done = assert.async();
				strategy.attachEvent("reset", () => {
					assert.ok(true, "'reset' event was fired");
					done();
				});
				strategy.reset();
			});
		});

		// ---------------------------------------------------------------------------
		// cancel()
		// ---------------------------------------------------------------------------

		module("RetryStrategy - cancel()", (hooks) => {
			let strategy: InstanceType<typeof RetryStrategy>;

			hooks.beforeEach(() => {
				strategy = new RetryStrategy({ maxAttempts: 5, initialDelay: 10, maxJitter: 0 });
			});

			hooks.afterEach(() => {
				strategy.destroy();
			});

			test("cancel() does not reset attempt count", (assert) => {
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(strategy.getAttempts(), 2, "has 2 attempts before cancel");
				strategy.cancel();
				assert.strictEqual(
					strategy.getAttempts(),
					2,
					"attempt count unchanged after cancel()",
				);
			});
		});
	},
);
