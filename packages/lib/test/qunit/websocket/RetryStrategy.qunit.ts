import RetryStrategy from "ui5/misc/util/websocket/RetryStrategy";

import type Event from "sap/ui/base/Event";

// ============================================================
// Module: RetryStrategy - module loading
// ============================================================
QUnit.module("RetryStrategy - module loading");

QUnit.test("RetryStrategy module is loadable", function (assert: Assert) {
	assert.ok(RetryStrategy, "RetryStrategy class is defined");
});

// ============================================================
// Module: RetryStrategy - schedule()
// ============================================================
let scheduleStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - schedule()", {
	beforeEach: function () {
		scheduleStrategy = new RetryStrategy({ maxAttempts: 3, initialDelay: 10, maxJitter: 0 });
	},
	afterEach: function () {
		scheduleStrategy.destroy();
	},
});

QUnit.test("schedule() increments attempt count", function (assert: Assert) {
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

QUnit.test("schedule() returns true while under maxAttempts", function (assert: Assert) {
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

QUnit.test("schedule() returns false after maxAttempts", function (assert: Assert) {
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

QUnit.test(
	"schedule() fires 'scheduled' event with attempt and delay params",
	function (assert: Assert) {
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
	},
);

// ============================================================
// Module: RetryStrategy - reset()
// ============================================================
let resetStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - reset()", {
	beforeEach: function () {
		resetStrategy = new RetryStrategy({ maxAttempts: 5, initialDelay: 10, maxJitter: 0 });
	},
	afterEach: function () {
		resetStrategy.destroy();
	},
});

QUnit.test("reset() clears attempt count", function (assert: Assert) {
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

QUnit.test("reset() fires 'reset' event", function (assert: Assert) {
	const done = assert.async();
	resetStrategy.attachEvent("reset", () => {
		assert.ok(true, "'reset' event was fired");
		done();
	});
	resetStrategy.reset();
});

// ============================================================
// Module: RetryStrategy - cancel()
// ============================================================
let cancelStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - cancel()", {
	beforeEach: function () {
		cancelStrategy = new RetryStrategy({ maxAttempts: 5, initialDelay: 10, maxJitter: 0 });
	},
	afterEach: function () {
		cancelStrategy.destroy();
	},
});

QUnit.test("cancel() does not reset attempt count", function (assert: Assert) {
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

// ============================================================
// Module: RetryStrategy - maxAttemptsReached event
// ============================================================
let maxAttemptsStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - maxAttemptsReached event", {
	beforeEach: function () {
		maxAttemptsStrategy = new RetryStrategy({
			maxAttempts: 3,
			initialDelay: 10,
			maxJitter: 0,
		});
	},
	afterEach: function () {
		maxAttemptsStrategy.destroy();
	},
});

QUnit.test(
	"regression: 'maxAttemptsReached' fires with correct attempts count",
	function (assert: Assert) {
		const done = assert.async();
		// Burn through the first 3 successful schedules.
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

		// Attach listener BEFORE the 4th call so we can observe the event.
		maxAttemptsStrategy.attachEvent("maxAttemptsReached", (event: Event) => {
			const params = event.getParameters() as { attempts: number };
			assert.strictEqual(
				params.attempts,
				3,
				"event payload reports 3 attempts (the number it took)",
			);
			done();
		});

		const result = maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		assert.strictEqual(result, false, "4th schedule() returns false");
	},
);

QUnit.test(
	"after maxAttemptsReached, attempts counter is reset internally",
	function (assert: Assert) {
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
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
			0,
			"_reset() has cleared the attempts counter",
		);
	},
);

QUnit.test(
	"after maxAttemptsReached, scheduling can restart from attempt 1",
	function (assert: Assert) {
		// Exhaust.
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		// New schedule should be a fresh attempt 1.
		const result = maxAttemptsStrategy.schedule(() => {
			/* noop */
		});
		assert.strictEqual(result, true, "schedule succeeds after internal reset");
		assert.strictEqual(maxAttemptsStrategy.getAttempts(), 1, "attempts restarts at 1");
	},
);

// ============================================================
// Module: RetryStrategy - exponential backoff
// ============================================================
let backoffStrategy: InstanceType<typeof RetryStrategy>;

QUnit.module("RetryStrategy - exponential backoff", {
	afterEach: function () {
		backoffStrategy.destroy();
	},
});

QUnit.test("delay grows exponentially when jitter is 0", function (assert: Assert) {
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

QUnit.test("delay is capped at maxDelay", function (assert: Assert) {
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

QUnit.test("delays stay within [base, base+maxJitter] bounds", function (assert: Assert) {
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
