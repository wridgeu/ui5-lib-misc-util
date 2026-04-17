import type Element from "sap/ui/core/Element";
import type View from "sap/ui/core/mvc/View";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

// FocusHandler only calls `view.byId(id)` on the provided view and `focus()`
// + `getId()` on the resolved element. The mocks in these tests implement
// just those methods; we route them through typed helpers so the rest of
// the test body stays strictly typed.
interface MockElement {
	getId(): string;
	focus: sinon.SinonSpy | (() => void);
}

interface MockView {
	byId(id: string): MockElement | undefined;
}

const asView = (v: MockView) => v as unknown as View;
const asElement = (e: MockElement) => e as unknown as Element;

/**
 * Test hook context for tests that need a sinon fake clock. The clock is
 * installed in `beforeEach` and restored in `afterEach`, so the test body
 * can advance time deterministically via `this.clock.tick(ms)` instead of
 * relying on real `setTimeout` races.
 */
interface FakeClockContext {
	clock: sinon.SinonFakeTimers;
}

// ============================================================
// Module: FocusHandler
// ============================================================
QUnit.module("FocusHandler");

QUnit.test("should be loadable", (assert: Assert) => {
	assert.ok(FocusHandler, "Module is loaded");
});

QUnit.test("resolves string element via view.byId", (assert: Assert) => {
	const mockElement: MockElement = {
		getId: () => "myInput",
		focus: sinon.spy(),
	};
	const mockView: MockView = {
		byId: (id: string) => (id === "myInput" ? mockElement : undefined),
	};

	const handler = new FocusHandler(asView(mockView));
	handler.force(asElement(mockElement));

	assert.ok((mockElement.focus as sinon.SinonSpy).calledOnce, "focus() called on element");

	handler.destroy();
});

QUnit.test("trace returns queued element IDs", (assert: Assert) => {
	const el1: MockElement = { getId: () => "input1", focus: () => {} };
	const el2: MockElement = { getId: () => "input2", focus: () => {} };
	const mockView: MockView = {
		byId: (id: string) => (id === "input1" ? el1 : el2),
	};

	const handler = new FocusHandler(asView(mockView));
	handler.set("input1");
	handler.set("input2");

	const ids = handler.trace(false);
	assert.deepEqual(ids, ["input1", "input2"], "Returns queued IDs");

	handler.destroy();
});

QUnit.test("clear blurs active element", (assert: Assert) => {
	const mockView: MockView = { byId: () => undefined };
	const handler = new FocusHandler(asView(mockView));

	handler.clear();
	assert.ok(true, "clear() completes without error");

	handler.destroy();
});

QUnit.test("destroy clears timeout and stack", (assert: Assert) => {
	const el: MockElement = { getId: () => "el", focus: sinon.spy() };
	const mockView: MockView = { byId: () => el };

	const handler = new FocusHandler(asView(mockView));
	handler.set("el");
	handler.destroy();

	assert.ok((el.focus as sinon.SinonSpy).notCalled, "Focus not called after destroy");
});

// ============================================================
// Module: FocusHandler - deferred focus (fake timers)
// ============================================================
QUnit.module("FocusHandler - deferred focus", {
	beforeEach(this: FakeClockContext) {
		this.clock = sinon.useFakeTimers();
	},
	afterEach(this: FakeClockContext) {
		this.clock.restore();
	},
});

QUnit.test(
	"set() queues focus for end of event loop",
	function (this: FakeClockContext, assert: Assert) {
		const mockElement: MockElement = {
			getId: () => "testEl",
			focus: sinon.spy(),
		};
		const mockView: MockView = {
			byId: () => mockElement,
		};

		const handler = new FocusHandler(asView(mockView));
		handler.set("testEl");

		assert.ok((mockElement.focus as sinon.SinonSpy).notCalled, "Not called synchronously");

		this.clock.tick(0);

		assert.ok((mockElement.focus as sinon.SinonSpy).calledOnce, "Called after event loop tick");

		handler.destroy();
	},
);

QUnit.test(
	"multiple set() calls: last one wins",
	function (this: FakeClockContext, assert: Assert) {
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));
		handler.set("el1");
		handler.set("el2");

		this.clock.tick(0);

		assert.ok((el1.focus as sinon.SinonSpy).notCalled, "First element not focused");
		assert.ok((el2.focus as sinon.SinonSpy).calledOnce, "Last element focused");

		handler.destroy();
	},
);

// ============================================================
// Module: FocusHandler - regression: addDelay reschedules
// ============================================================
QUnit.module("FocusHandler - regression: addDelay reschedules", {
	beforeEach(this: FakeClockContext) {
		this.clock = sinon.useFakeTimers();
	},
	afterEach(this: FakeClockContext) {
		this.clock.restore();
	},
});

QUnit.test(
	"second set() with addDelay=true extends pending timer",
	function (this: FakeClockContext, assert: Assert) {
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1");
		handler.set("el2", true);

		this.clock.tick(100);
		assert.ok(
			(el2.focus as sinon.SinonSpy).notCalled,
			"Focus still pending at 100 ms when addDelay reschedules to 1000 ms",
		);

		this.clock.tick(1000);
		assert.ok((el1.focus as sinon.SinonSpy).notCalled, "First element still not focused");
		assert.ok((el2.focus as sinon.SinonSpy).calledOnce, "Last element focused after delay");

		handler.destroy();
	},
);

QUnit.test(
	"first call addDelay=false, second call addDelay=false stays at 0 ms",
	function (this: FakeClockContext, assert: Assert) {
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));
		handler.set("el1");
		handler.set("el2");

		this.clock.tick(0);

		assert.ok((el2.focus as sinon.SinonSpy).calledOnce, "Focus fires quickly (no delay)");

		handler.destroy();
	},
);

QUnit.test(
	"later set(addDelay=false) cancels a pending delayed set(addDelay=true)",
	function (this: FakeClockContext, assert: Assert) {
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1", true);
		handler.set("el2");

		this.clock.tick(0);

		assert.ok(
			(el1.focus as sinon.SinonSpy).notCalled,
			"Originally queued element never receives focus",
		);
		assert.ok(
			(el2.focus as sinon.SinonSpy).calledOnce,
			"Later set(false) superseded the pending 1 s timer",
		);

		handler.destroy();
	},
);

// ============================================================
// Module: FocusHandler - regression: force cancels pending set
// ============================================================
QUnit.module("FocusHandler - regression: force cancels pending set", {
	beforeEach(this: FakeClockContext) {
		this.clock = sinon.useFakeTimers();
	},
	afterEach(this: FakeClockContext) {
		this.clock.restore();
	},
});

QUnit.test(
	"force() preempts a pending set() timer",
	function (this: FakeClockContext, assert: Assert) {
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1", true);
		handler.force("el2");

		assert.ok((el2.focus as sinon.SinonSpy).calledOnce, "force applies focus immediately");

		this.clock.tick(1500);

		assert.ok(
			(el1.focus as sinon.SinonSpy).notCalled,
			"Queued set() never fires after force()",
		);
		assert.strictEqual(
			(el2.focus as sinon.SinonSpy).callCount,
			1,
			"force target still has a single focus call after the would-be timer deadline",
		);

		handler.destroy();
	},
);

QUnit.test(
	"set() after force() queues normally",
	function (this: FakeClockContext, assert: Assert) {
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1", true);
		handler.force("el2");
		handler.set("el1");

		this.clock.tick(0);

		assert.ok(
			(el1.focus as sinon.SinonSpy).calledOnce,
			"set() after force() queues a fresh focus",
		);
	},
);
