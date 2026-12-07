import RetryStrategy from "ui5/misc/util/websocket/RetryStrategy";

import Log from "sap/base/Log";
import type Event from "sap/ui/base/Event";

// ============================================================
// Module: RetryStrategy - schedule()
// ============================================================
let scheduleStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - schedule()", {
	beforeEach: () => {
		scheduleStrategy = new RetryStrategy({ maxAttempts: 3, initialDelay: 10, maxJitter: 0 });
	},
	afterEach: () => {
		scheduleStrategy.destroy();
	},
});

QUnit.test("schedule() increments attempt count", (assert: Assert) => {
	assert.strictEqual(scheduleStrategy.getAttempts(), 0, "starts at 0");
	scheduleStrategy.schedule(() => {
		/* noop */
	});
	assert.strictEqual(scheduleStrategy.getAttempts(), 1, "incremented to 1 after first schedule");
	scheduleStrategy.schedule(() => {
		/* noop */
	});
	assert.strictEqual(scheduleStrategy.getAttempts(), 2, "incremented to 2 after second schedule");
});

QUnit.test("schedule() returns true while under maxAttempts", (assert: Assert) => {
	const result1 = scheduleStrategy.schedule(() => {
		/* noop */
	});
	const result2 = scheduleStrategy.schedule(() => {
		/* noop */
	});
	const result3 = scheduleStrategy.schedule(() => {
		/* noop */
	});
	assert.strictEqual(result1, true, "first call returns true");
	assert.strictEqual(result2, true, "second call returns true");
	assert.strictEqual(result3, true, "third call returns true");
});

QUnit.test("schedule() returns false after maxAttempts", (assert: Assert) => {
	scheduleStrategy.schedule(() => {
		/* noop */
	});
	scheduleStrategy.schedule(() => {
		/* noop */
	});
	scheduleStrategy.schedule(() => {
		/* noop */
	});
	const result = scheduleStrategy.schedule(() => {
		/* noop */
	});
	assert.strictEqual(result, false, "fourth call returns false (maxAttempts=3 reached)");
});

QUnit.test("schedule() fires 'scheduled' event with attempt and delay params", (assert: Assert) => {
	const done = assert.async();
	scheduleStrategy.attachEvent("scheduled", (event: Event) => {
		const params = event.getParameters() as { attempt: number; delay: number };
		assert.strictEqual(params.attempt, 1, "attempt param is 1");
		assert.ok(typeof params.delay === "number", "delay param is a number");
		done();
	});
	scheduleStrategy.schedule(() => {
		/* noop */
	});
});

// ============================================================
// Module: RetryStrategy - reset()
// ============================================================
let resetStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - reset()", {
	beforeEach: () => {
		resetStrategy = new RetryStrategy({ maxAttempts: 5, initialDelay: 10, maxJitter: 0 });
	},
	afterEach: () => {
		resetStrategy.destroy();
	},
});

QUnit.test("reset() clears attempt count", (assert: Assert) => {
	resetStrategy.schedule(() => {
		/* noop */
	});
	resetStrategy.schedule(() => {
		/* noop */
	});
	assert.strictEqual(resetStrategy.getAttempts(), 2, "has 2 attempts before reset");
	resetStrategy.reset();
	assert.strictEqual(resetStrategy.getAttempts(), 0, "reset to 0 after reset()");
});

QUnit.test("reset() fires 'reset' event when there is state to reset", (assert: Assert) => {
	const done = assert.async();
	resetStrategy.schedule(() => {
		/* noop */
	});
	resetStrategy.attachEvent("reset", () => {
		assert.ok(true, "'reset' event was fired for the active-to-idle transition");
		done();
	});
	resetStrategy.reset();
});

QUnit.test("reset() on already-idle strategy is a silent no-op", (assert: Assert) => {
	const resetSpy = sinon.spy();
	resetStrategy.attachEvent("reset", resetSpy);
	resetStrategy.reset();
	assert.ok(resetSpy.notCalled, "no reset event when there was nothing to reset");
});

// ============================================================
// Module: RetryStrategy - cancel()
// ============================================================
let cancelStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - cancel()", {
	beforeEach: () => {
		cancelStrategy = new RetryStrategy({ maxAttempts: 5, initialDelay: 10, maxJitter: 0 });
	},
	afterEach: () => {
		cancelStrategy.destroy();
	},
});

QUnit.test("cancel() does not reset attempt count", (assert: Assert) => {
	cancelStrategy.schedule(() => {
		/* noop */
	});
	cancelStrategy.schedule(() => {
		/* noop */
	});
	assert.strictEqual(cancelStrategy.getAttempts(), 2, "has 2 attempts before cancel");
	cancelStrategy.cancel();
	assert.strictEqual(cancelStrategy.getAttempts(), 2, "attempt count unchanged after cancel()");
});

QUnit.test(
	"cancel() after a repeated schedule() stops every pending retry",
	async (assert: Assert) => {
		let runs = 0;
		cancelStrategy.schedule(() => runs++);
		cancelStrategy.schedule(() => runs++);
		cancelStrategy.cancel();
		await new Promise((resolve) => setTimeout(resolve, 60));
		assert.strictEqual(runs, 0, "no retry fires after cancel()");
	},
);

// ============================================================
// Module: RetryStrategy - maxAttemptsReached event
// ============================================================
let maxAttemptsStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - maxAttemptsReached event", {
	beforeEach: () => {
		maxAttemptsStrategy = new RetryStrategy({
			maxAttempts: 3,
			initialDelay: 10,
			maxJitter: 0,
		});
	},
	afterEach: () => {
		maxAttemptsStrategy.destroy();
	},
});

QUnit.test(
	"regression: 'maxAttemptsReached' fires with correct attempts count",
	(assert: Assert) => {
		const done = assert.async();
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		assert.strictEqual(
			maxAttemptsStrategy.getAttempts(),
			3,
			"3 attempts recorded before exceeding max",
		);

		maxAttemptsStrategy.attachEvent("maxAttemptsReached", (event: Event) => {
			const params = event.getParameters() as { attempts: number };
			assert.strictEqual(
				params.attempts,
				3,
				"event payload reports 3 attempts (the number it took)",
			);
			done();
		});

		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
	},
);

QUnit.test(
	"after maxAttemptsReached, attempts counter sticks at maxAttempts + 1",
	(assert: Assert) => {
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		assert.strictEqual(
			maxAttemptsStrategy.getAttempts(),
			4,
			"counter stays at maxAttempts + 1, not reset to 0",
		);
	},
);

QUnit.test(
	"after maxAttemptsReached, schedule() returns false until reset() is called",
	(assert: Assert) => {
		// Exhaust.
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});

		// Sticky: extra schedule() calls remain no-ops.
		const exhausted = maxAttemptsStrategy.schedule(() => {});
		assert.strictEqual(exhausted, false, "schedule() returns false while exhausted");
		assert.strictEqual(
			maxAttemptsStrategy.getAttempts(),
			4,
			"counter does not advance past exhausted",
		);

		// Explicit reset re-arms the strategy.
		maxAttemptsStrategy.reset();
		const afterReset = maxAttemptsStrategy.schedule(() => {});
		assert.strictEqual(afterReset, true, "schedule() succeeds after explicit reset()");
		assert.strictEqual(maxAttemptsStrategy.getAttempts(), 1, "attempts restarts at 1");
	},
);

QUnit.test(
	"maxAttemptsReached fires exactly once per exhaustion (no spam on extra schedule calls)",
	(assert: Assert) => {
		let fireCount = 0;
		maxAttemptsStrategy.attachEvent("maxAttemptsReached", () => {
			fireCount++;
		});

		// First schedule past the cap fires the event.
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		assert.strictEqual(fireCount, 1, "event fires on transition into exhausted");

		// Subsequent schedule()s while exhausted must not re-fire the event.
		maxAttemptsStrategy.schedule(() => {});
		maxAttemptsStrategy.schedule(() => {});
		assert.strictEqual(fireCount, 1, "event does not re-fire on later schedule() calls");
	},
);

QUnit.test(
	"crossing maxAttempts cancels any previously scheduled pending timer",
	(assert: Assert) => {
		const done = assert.async();
		const strat = new RetryStrategy({
			maxAttempts: 1,
			initialDelay: 25,
			maxDelay: 25,
			maxJitter: 0,
		});
		let fired = false;
		strat.schedule(() => {
			fired = true;
		});
		// Second schedule crosses maxAttempts while first timer is still pending.
		const scheduled = strat.schedule(() => {});
		assert.strictEqual(scheduled, false, "exhausted schedule returns false");
		setTimeout(() => {
			assert.strictEqual(fired, false, "prior pending timer was cancelled on exhaustion");
			strat.destroy();
			done();
		}, 60);
	},
);

// ============================================================
// Module: RetryStrategy - exponential backoff
// ============================================================
let backoffStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - exponential backoff", {
	afterEach: () => {
		backoffStrategy.destroy();
	},
});

QUnit.test("delay grows exponentially when jitter is 0", (assert: Assert) => {
	// Formula (from source):
	//   delay = currentDelay + jitter
	//   currentDelay = min(currentDelay * 2, maxDelay)
	// With initialDelay=10, maxJitter=0, maxDelay=1000:
	// delays are 10, 20, 40, 80, 160.
	backoffStrategy = new RetryStrategy({
		maxAttempts: 10,
		initialDelay: 10,
		maxJitter: 0,
		maxDelay: 1000,
	});

	const delays: number[] = [];
	backoffStrategy.attachEvent("scheduled", (event: Event) => {
		const params = event.getParameters() as { attempt: number; delay: number };
		delays.push(params.delay);
	});

	for (let i = 0; i < 5; i++) {
		backoffStrategy.schedule(() => {
			/* noop */
		});
	}

	assert.deepEqual(delays, [10, 20, 40, 80, 160], "delays doubled each attempt (no jitter)");
});

QUnit.test("delay is capped at maxDelay", (assert: Assert) => {
	backoffStrategy = new RetryStrategy({
		maxAttempts: 10,
		initialDelay: 10,
		maxJitter: 0,
		maxDelay: 50,
	});

	const delays: number[] = [];
	backoffStrategy.attachEvent("scheduled", (event: Event) => {
		const params = event.getParameters() as { attempt: number; delay: number };
		delays.push(params.delay);
	});

	for (let i = 0; i < 5; i++) {
		backoffStrategy.schedule(() => {
			/* noop */
		});
	}

	// initial 10 -> 20 -> 40 -> capped at 50 -> 50 -> 50
	assert.deepEqual(delays, [10, 20, 40, 50, 50], "delays cap at maxDelay after reaching it");
});

QUnit.test("delays stay within [base, base+maxJitter] bounds", (assert: Assert) => {
	backoffStrategy = new RetryStrategy({
		maxAttempts: 5,
		initialDelay: 100,
		maxJitter: 50,
		maxDelay: 10000,
	});

	const delays: number[] = [];
	backoffStrategy.attachEvent("scheduled", (event: Event) => {
		const params = event.getParameters() as { attempt: number; delay: number };
		delays.push(params.delay);
	});

	for (let i = 0; i < 4; i++) {
		backoffStrategy.schedule(() => {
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

// ============================================================
// Module: RetryStrategy - post-destroy guard
// ============================================================
// Regression: without the guard, schedule() after destroy() would queue a
// setTimeout that outlives the EventProvider teardown and fire its callback
// into a destroyed instance / consumer that has already dropped its refs.
QUnit.module("RetryStrategy - post-destroy guard");

QUnit.test("schedule() after destroy is a no-op and returns false", (assert: Assert) => {
	const clock = sinon.useFakeTimers();
	try {
		const strategy = new RetryStrategy({ initialDelay: 10, maxJitter: 0 });
		strategy.destroy();

		const callback = sinon.spy();
		const result = strategy.schedule(callback);

		assert.strictEqual(result, false, "schedule() returns false after destroy");
		assert.strictEqual(strategy.getAttempts(), 0, "attempt counter not incremented");

		// The callback would fire via setTimeout if the guard were missing.
		// Wait long enough for an unblocked 10ms timer to have run.
		clock.tick(1000);
		assert.ok(callback.notCalled, "callback never runs after destroy");
	} finally {
		clock.restore();
	}
});

QUnit.test("reset() after destroy is a no-op", (assert: Assert) => {
	const strategy = new RetryStrategy({ initialDelay: 10, maxJitter: 0 });
	strategy.schedule(() => {});
	strategy.destroy();

	strategy.reset();

	assert.strictEqual(
		strategy.getAttempts(),
		1,
		"reset() after destroy leaves counters untouched",
	);
});

// ============================================================
// Module: RetryStrategy - input validation & initialDelay clamping
// ============================================================
QUnit.module("RetryStrategy - input validation & clamping");

QUnit.test("initialDelay > maxDelay is clamped on attempt 1 and after reset", (assert: Assert) => {
	const strategy = new RetryStrategy({
		initialDelay: 5000,
		maxDelay: 1000,
		maxJitter: 0,
		maxAttempts: 3,
	});
	try {
		const delays: number[] = [];
		strategy.attachEvent("scheduled", (event: Event) => {
			delays.push((event.getParameters() as { delay: number }).delay);
		});
		strategy.schedule(() => {});
		strategy.reset();
		strategy.schedule(() => {});
		assert.deepEqual(
			delays,
			[1000, 1000],
			"attempt 1 and post-reset attempt 1 both clamp to maxDelay",
		);
	} finally {
		strategy.destroy();
	}
});

QUnit.test(
	"non-finite or negative constructor options fall back to defaults and log warnings",
	(assert: Assert) => {
		const warnStub = sinon.stub(Log, "warning");
		const strategy = new RetryStrategy({
			initialDelay: -100,
			maxDelay: Number.NaN,
			maxAttempts: Number.POSITIVE_INFINITY,
			maxJitter: -50,
		});
		try {
			const delays: number[] = [];
			strategy.attachEvent("scheduled", (event: Event) => {
				delays.push((event.getParameters() as { delay: number }).delay);
			});
			const scheduled = strategy.schedule(() => {});
			assert.strictEqual(scheduled, true, "falls back to default maxAttempts (10)");
			assert.strictEqual(strategy.getMaxAttempts(), 10, "getMaxAttempts reflects default 10");
			assert.ok(
				Number.isFinite(delays[0]) && delays[0] >= 1000 && delays[0] < 4000,
				`delay uses finite defaults [1000, 4000), got ${delays[0]}`,
			);
			assert.strictEqual(
				warnStub.callCount,
				4,
				"logs a warning for each invalid numeric option falling back to default",
			);
		} finally {
			warnStub.restore();
			strategy.destroy();
		}
	},
);
