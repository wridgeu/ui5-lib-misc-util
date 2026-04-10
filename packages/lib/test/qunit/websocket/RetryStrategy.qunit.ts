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

		// ---------------------------------------------------------------------------
		// maxAttemptsReached event
		// ---------------------------------------------------------------------------

		module("RetryStrategy - maxAttemptsReached event", (hooks) => {
			let strategy: InstanceType<typeof RetryStrategy>;

			hooks.beforeEach(() => {
				strategy = new RetryStrategy({
					maxAttempts: 3,
					initialDelay: 10,
					maxJitter: 0,
				});
			});

			hooks.afterEach(() => {
				strategy.destroy();
			});

			test("regression: 'maxAttemptsReached' fires with correct attempts count", (assert) => {
				const done = assert.async();
				// Burn through the first 3 successful schedules.
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(
					strategy.getAttempts(),
					3,
					"3 attempts recorded before exceeding max",
				);

				// Attach listener BEFORE the 4th call so we can observe the event.
				strategy.attachEvent("maxAttemptsReached", (event: InstanceType<typeof Event>) => {
					const params = event.getParameters() as { attempts: number };
					assert.strictEqual(
						params.attempts,
						3,
						"event payload reports 3 attempts (the number it took)",
					);
					done();
				});

				const result = strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(result, false, "4th schedule() returns false");
			});

			test("after maxAttemptsReached, attempts counter is reset internally", (assert) => {
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(
					strategy.getAttempts(),
					0,
					"_reset() has cleared the attempts counter",
				);
			});

			test("after maxAttemptsReached, scheduling can restart from attempt 1", (assert) => {
				// Exhaust.
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				strategy.schedule(() => {
					/* noop */
				});
				// New schedule should be a fresh attempt 1.
				const result = strategy.schedule(() => {
					/* noop */
				});
				assert.strictEqual(result, true, "schedule succeeds after internal reset");
				assert.strictEqual(strategy.getAttempts(), 1, "attempts restarts at 1");
			});
		});

		// ---------------------------------------------------------------------------
		// Exponential backoff growth
		// ---------------------------------------------------------------------------

		module("RetryStrategy - exponential backoff", (hooks) => {
			let strategy: InstanceType<typeof RetryStrategy>;

			hooks.afterEach(() => {
				strategy.destroy();
			});

			test("delay grows exponentially when jitter is 0", (assert) => {
				// Formula (from source):
				//   delay = currentDelay + jitter
				//   currentDelay = min(currentDelay * 2, maxDelay)
				// With initialDelay=10, maxJitter=0, maxDelay=1000:
				// delays are 10, 20, 40, 80, 160.
				strategy = new RetryStrategy({
					maxAttempts: 10,
					initialDelay: 10,
					maxJitter: 0,
					maxDelay: 1000,
				});

				const delays: number[] = [];
				strategy.attachEvent("scheduled", (event: InstanceType<typeof Event>) => {
					const params = event.getParameters() as { attempt: number; delay: number };
					delays.push(params.delay);
				});

				for (let i = 0; i < 5; i++) {
					strategy.schedule(() => {
						/* noop */
					});
				}

				assert.deepEqual(
					delays,
					[10, 20, 40, 80, 160],
					"delays doubled each attempt (no jitter)",
				);
			});

			test("delay is capped at maxDelay", (assert) => {
				strategy = new RetryStrategy({
					maxAttempts: 10,
					initialDelay: 10,
					maxJitter: 0,
					maxDelay: 50,
				});

				const delays: number[] = [];
				strategy.attachEvent("scheduled", (event: InstanceType<typeof Event>) => {
					const params = event.getParameters() as { attempt: number; delay: number };
					delays.push(params.delay);
				});

				for (let i = 0; i < 5; i++) {
					strategy.schedule(() => {
						/* noop */
					});
				}

				// initial 10 -> 20 -> 40 -> capped at 50 -> 50 -> 50
				assert.deepEqual(
					delays,
					[10, 20, 40, 50, 50],
					"delays cap at maxDelay after reaching it",
				);
			});

			test("delays stay within [base, base+maxJitter] bounds", (assert) => {
				strategy = new RetryStrategy({
					maxAttempts: 5,
					initialDelay: 100,
					maxJitter: 50,
					maxDelay: 10000,
				});

				const delays: number[] = [];
				strategy.attachEvent("scheduled", (event: InstanceType<typeof Event>) => {
					const params = event.getParameters() as { attempt: number; delay: number };
					delays.push(params.delay);
				});

				for (let i = 0; i < 4; i++) {
					strategy.schedule(() => {
						/* noop */
					});
				}

				// Expected base delays (without jitter): 100, 200, 400, 800.
				// With maxJitter=50, actual delay is in [base, base+50).
				const bases = [100, 200, 400, 800];
				for (let i = 0; i < bases.length; i++) {
					assert.ok(
						delays[i] >= bases[i] && delays[i] < bases[i] + 50,
						`delay[${i}] = ${delays[i]} within [${bases[i]}, ${bases[i] + 50})`,
					);
				}
			});
		});
	},
);
