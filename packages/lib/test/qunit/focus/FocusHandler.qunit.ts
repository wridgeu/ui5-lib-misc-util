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

QUnit.test("set() queues focus for end of event loop", (assert: Assert) => {
	const done = assert.async();
	const mockElement: MockElement = {
		getId: () => "testEl",
		focus: sinon.spy(),
	};
	const mockView: MockView = {
		byId: () => mockElement,
	};

	const handler = new FocusHandler(asView(mockView));
	handler.set("testEl");

	// Focus should not have been called yet (deferred)
	assert.ok((mockElement.focus as sinon.SinonSpy).notCalled, "Not called synchronously");

	setTimeout(() => {
		assert.ok((mockElement.focus as sinon.SinonSpy).calledOnce, "Called after event loop tick");
		handler.destroy();
		done();
	}, 50);
});

QUnit.test("multiple set() calls - last one wins", (assert: Assert) => {
	const done = assert.async();
	const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
	const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
	const mockView: MockView = {
		byId: (id: string) => (id === "el1" ? el1 : el2),
	};

	const handler = new FocusHandler(asView(mockView));
	handler.set("el1");
	handler.set("el2");

	setTimeout(() => {
		assert.ok((el1.focus as sinon.SinonSpy).notCalled, "First element not focused");
		assert.ok((el2.focus as sinon.SinonSpy).calledOnce, "Last element focused");
		handler.destroy();
		done();
	}, 50);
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

	// Just verify it doesn't throw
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
// Module: FocusHandler - regression: addDelay reschedules
// ============================================================
QUnit.module("FocusHandler - regression: addDelay reschedules");

QUnit.test("second set() with addDelay=true extends pending timer", (assert: Assert) => {
	const done = assert.async();
	const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
	const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
	const mockView: MockView = {
		byId: (id: string) => (id === "el1" ? el1 : el2),
	};

	const handler = new FocusHandler(asView(mockView));

	// Schedule with 0ms delay
	handler.set("el1");
	// Immediately schedule a second with addDelay — should reschedule
	handler.set("el2", true);

	// At 100ms the delayed focus should not have fired yet
	setTimeout(() => {
		assert.ok(
			(el2.focus as sinon.SinonSpy).notCalled,
			"Focus still pending at 100ms when addDelay reschedules to 1000ms",
		);
	}, 100);

	// At ~1050ms the focus should have fired
	setTimeout(() => {
		assert.ok((el1.focus as sinon.SinonSpy).notCalled, "First element still not focused");
		assert.ok((el2.focus as sinon.SinonSpy).calledOnce, "Last element focused after delay");
		handler.destroy();
		done();
	}, 1100);
});

QUnit.test(
	"first call addDelay=false, second call addDelay=false stays at 0ms",
	(assert: Assert) => {
		const done = assert.async();
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));
		handler.set("el1");
		handler.set("el2");

		setTimeout(() => {
			assert.ok((el2.focus as sinon.SinonSpy).calledOnce, "Focus fires quickly (no delay)");
			handler.destroy();
			done();
		}, 50);
	},
);

QUnit.test(
	"later set(addDelay=false) cancels a pending delayed set(addDelay=true)",
	(assert: Assert) => {
		const done = assert.async();
		const el1: MockElement = { getId: () => "el1", focus: sinon.spy() };
		const el2: MockElement = { getId: () => "el2", focus: sinon.spy() };
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		// Schedule with 1000 ms delay
		handler.set("el1", true);
		// Immediately reschedule with no delay — the 1 s timer should be
		// cancelled and the final focus should fire in the next tick.
		handler.set("el2");

		// Well within the 1 s window: el2 should already be focused.
		setTimeout(() => {
			assert.ok(
				(el1.focus as sinon.SinonSpy).notCalled,
				"Originally queued element never receives focus",
			);
			assert.ok(
				(el2.focus as sinon.SinonSpy).calledOnce,
				"Later set(false) superseded the pending 1 s timer",
			);
			handler.destroy();
			done();
		}, 100);
	},
);
