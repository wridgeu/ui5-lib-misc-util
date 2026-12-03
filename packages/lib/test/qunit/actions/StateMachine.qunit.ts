import { can, next, type StateMachine } from "ui5/misc/util/actions/StateMachine";

type Step = "idle" | "working" | "done";
type Event = "start" | "finish" | "reset";

const machine: StateMachine<Step, Event> = {
	idle: { start: "working" },
	working: { finish: "done", reset: "idle" },
	done: { reset: "idle" },
};

QUnit.module("actions/StateMachine");

QUnit.test("can() follows the transition table", (assert) => {
	assert.strictEqual(can(machine, "idle", "start"), true, "idle accepts start");
	assert.strictEqual(can(machine, "idle", "finish"), false, "idle does not accept finish");
	assert.strictEqual(can(machine, "done", "reset"), true, "done accepts reset");
	assert.strictEqual(can(machine, "done", "start"), false, "done does not accept start");
});

QUnit.test("next() returns the target step", (assert) => {
	assert.strictEqual(next(machine, "idle", "start"), "working", "idle --start--> working");
	assert.strictEqual(next(machine, "working", "reset"), "idle", "working --reset--> idle");
});

QUnit.test("next() throws for an event the step does not accept", (assert) => {
	assert.throws(
		() => next(machine, "idle", "finish"),
		/does not accept "finish"/,
		"names the event",
	);
});

QUnit.test("an unknown step is not a crash", (assert) => {
	const unknown = "onHold" as Step; // e.g. a new backend status cast to the step type
	assert.strictEqual(can(machine, unknown, "start"), false, "can() says no");
	assert.throws(
		() => next(machine, unknown, "start"),
		/step "onHold" does not accept "start"/,
		"next() names the step",
	);
});

QUnit.test("Object.prototype keys are not treated as valid steps or events", (assert) => {
	assert.strictEqual(can(machine, "idle", "toString" as Event), false, "proto event rejected");
	assert.strictEqual(can(machine, "constructor" as Step, "start"), false, "proto step rejected");
	assert.throws(
		() => next(machine, "idle", "toString" as Event),
		/does not accept "toString"/,
		"next() throws for proto event",
	);
});

QUnit.test("a null transition map entry is treated as no transitions", (assert) => {
	const sparse = { idle: null } as unknown as StateMachine<Step, Event>;
	assert.strictEqual(can(sparse, "idle", "start"), false, "can() returns false for null entry");
	assert.throws(
		() => next(sparse, "idle", "start"),
		/step "idle" does not accept "start"/,
		"next() throws StateMachine error instead of TypeError",
	);
});
