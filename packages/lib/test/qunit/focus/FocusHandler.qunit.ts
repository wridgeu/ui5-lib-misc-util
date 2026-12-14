import Log from "sap/base/Log";
import Bar from "sap/m/Bar";
import Dialog from "sap/m/Dialog";
import Input from "sap/m/Input";
import Page from "sap/m/Page";
import Panel from "sap/m/Panel";
import ConfirmAction from "ui5/misc/util/actions/ConfirmAction";
import VBox from "sap/m/VBox";
import SaveAction from "sap/m/semantic/SaveAction";
import ComponentContainer from "sap/ui/core/ComponentContainer";
import Control from "sap/ui/core/Control";
import Element from "sap/ui/core/Element";
import HTML from "sap/ui/core/HTML";
import type RenderManager from "sap/ui/core/RenderManager";
import UIComponent from "sap/ui/core/UIComponent";
import type View from "sap/ui/core/mvc/View";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

// FocusHandler calls these methods on the resolved element. Mocks below
// implement just this surface; everything else is routed through typed
// helpers so test bodies stay strictly typed.
type RenderDelegate = {
	onAfterRendering(this: MockElement, event?: { srcControl: MockElement }): void;
};

interface MockElement {
	getId(): string;
	applyFocusInfo: sinon.SinonSpy;
	isFocusable(): boolean;
	addEventDelegate(d: RenderDelegate): void;
	removeEventDelegate: sinon.SinonSpy | ((d: RenderDelegate) => void);
}

interface MockView {
	byId(id: string): MockElement | undefined;
	getDomRef?(): HTMLElement | null;
}

const asView = (v: MockView) => v as unknown as View;

/**
 * Builds a mock element. By default the element is focusable and
 * `addEventDelegate`/`removeEventDelegate` are spies. Pass
 * `captureDelegate` to record the `onAfterRendering` delegate that
 * FocusHandler attaches, so the test body can fire it on demand to
 * simulate a render completion.
 */
function makeMockElement(
	id: string,
	options: {
		focusable?: boolean;
		captureDelegate?: (d: RenderDelegate) => void;
	} = {},
): MockElement {
	const focusable = options.focusable ?? true;
	return {
		getId: () => id,
		applyFocusInfo: sinon.spy(),
		isFocusable: () => focusable,
		addEventDelegate: (d: RenderDelegate) => {
			options.captureDelegate?.(d);
		},
		removeEventDelegate: sinon.spy(),
	};
}

/**
 * Asserts the element was focused: i.e. `applyFocusInfo` was called.
 * FocusHandler routes through the control's protected `applyFocusInfo`
 * hook instead of raw `focus()` so InputBase descendants get
 * select-all-on-focus.
 */
function assertFocused(assert: Assert, el: MockElement, msg: string): void {
	assert.ok(el.applyFocusInfo.calledOnce, msg);
}

function assertNotFocused(assert: Assert, el: MockElement, msg: string): void {
	assert.ok(el.applyFocusInfo.notCalled, msg);
}

/**
 * Test hook context for tests that need a sinon fake clock. The clock is
 * installed in `beforeEach` and restored in `afterEach`.
 */
interface FakeClockContext {
	clock: sinon.SinonFakeTimers;
}

// ============================================================
// Module: FocusHandler
// ============================================================
// QUnit needs real timers to resume async tests after the render microtask.
function finishTimerPhase(clock: FakeClockContext["clock"], ms: number): void {
	clock.tick(ms);
	clock.restore();
}

QUnit.module("FocusHandler");

QUnit.test("resolves string element via view.byId", (assert: Assert) => {
	const el = makeMockElement("myInput");
	const mockView: MockView = {
		byId: (id: string) => (id === "myInput" ? el : undefined),
	};

	const handler = new FocusHandler(asView(mockView));
	handler.force("myInput");

	assertFocused(assert, el, "applyFocusInfo called on forced element");

	handler.destroy();
});

QUnit.test("trace returns queued element IDs", (assert: Assert) => {
	const el1 = makeMockElement("input1");
	const el2 = makeMockElement("input2");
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

QUnit.test("clear blurs active element inside the view", (assert: Assert) => {
	const viewRoot = document.createElement("div");
	const input = document.createElement("input");
	viewRoot.appendChild(input);
	document.body.appendChild(viewRoot);
	try {
		input.focus();
		assert.strictEqual(document.activeElement, input, "Precondition: input is focused");
		const mockView: MockView = {
			byId: () => undefined,
			getDomRef: () => viewRoot,
		};
		const handler = new FocusHandler(asView(mockView));

		handler.clear();
		assert.notStrictEqual(
			document.activeElement,
			input,
			"clear() blurred the focused input inside the view",
		);

		handler.destroy();
	} finally {
		viewRoot.remove();
	}
});

QUnit.test("clear does not blur an active element outside the view", (assert: Assert) => {
	const viewRoot = document.createElement("div");
	const outsideInput = document.createElement("input");
	document.body.appendChild(viewRoot);
	document.body.appendChild(outsideInput);
	try {
		outsideInput.focus();
		assert.strictEqual(
			document.activeElement,
			outsideInput,
			"Precondition: external input (e.g. FLP shell bar) is focused",
		);
		const mockView: MockView = {
			byId: () => undefined,
			getDomRef: () => viewRoot,
		};
		const handler = new FocusHandler(asView(mockView));

		handler.clear();
		assert.strictEqual(
			document.activeElement,
			outsideInput,
			"clear() left focus outside the view untouched",
		);

		handler.destroy();
	} finally {
		viewRoot.remove();
		outsideInput.remove();
	}
});

QUnit.test(
	"clear does not blur when view has no DOM ref, but still cancels pending set()",
	(assert: Assert) => {
		const clock = sinon.useFakeTimers();
		const outsideInput = document.createElement("input");
		document.body.appendChild(outsideInput);
		try {
			outsideInput.focus();
			const el = makeMockElement("pending");
			const mockView: MockView = {
				byId: () => el,
				getDomRef: () => null,
			};
			const handler = new FocusHandler(asView(mockView));
			handler.set("pending");
			handler.clear();
			clock.tick(10);

			assertNotFocused(assert, el, "pending set() was cancelled");
			assert.strictEqual(
				document.activeElement,
				outsideInput,
				"active element untouched when view has no DOM ref",
			);
			handler.destroy();
		} finally {
			clock.restore();
			outsideInput.remove();
		}
	},
);

QUnit.test(
	"force() on an unknown id is a no-op and logs a warning",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Contract guard: set()/force() accept either a UI5 Element or an
		// ID that resolves via view.byId or Element.getElementById. When
		// neither lookup succeeds, nothing must focus and the caller
		// should get a diagnostic log line instead of a silent failure.
		const warn = this.stub(Log, "warning");
		// Stub the global fallback so the unknown id is truly unresolvable.
		this.stub(Element, "getElementById").returns(undefined);
		const mockView: MockView = { byId: () => undefined };

		const handler = new FocusHandler(asView(mockView));
		handler.force("nonExistent");

		assert.ok(
			warn.calledWithMatch(sinon.match(/could not resolve element "nonExistent"/)),
			"force() logged a warning for the unresolvable id",
		);

		handler.destroy();
	},
);

QUnit.test(
	"set() on an unknown id is a no-op and logs a warning",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		this.stub(Element, "getElementById").returns(undefined);
		const mockView: MockView = { byId: () => undefined };

		const handler = new FocusHandler(asView(mockView));
		handler.set("alsoUnknown");

		assert.ok(
			warn.calledWithMatch(sinon.match(/could not resolve element "alsoUnknown"/)),
			"set() logged a warning for the unresolvable id",
		);

		handler.destroy();
	},
);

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
		const el = makeMockElement("testEl");
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("testEl");

		assertNotFocused(assert, el, "Not called synchronously");

		this.clock.tick(0);

		assertFocused(assert, el, "Focus applied after event loop tick");

		handler.destroy();
	},
);

QUnit.test(
	"multiple set() calls: last one wins",
	function (this: FakeClockContext, assert: Assert) {
		const el1 = makeMockElement("el1");
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));
		handler.set("el1");
		handler.set("el2");

		this.clock.tick(0);

		assertNotFocused(assert, el1, "First element not focused");
		assertFocused(assert, el2, "Last element focused");

		handler.destroy();
	},
);

QUnit.test(
	"set() flush does not blur the currently focused element before applying focus",
	function (this: FakeClockContext, assert: Assert) {
		// Blurring first runs a focusout/focusin cycle on an input that
		// already holds focus (value-state message flicker, re-fired suggest).
		const input = document.createElement("input");
		document.body.appendChild(input);
		input.focus();
		assert.strictEqual(document.activeElement, input, "Precondition: input is focused");
		const blur = sinon.spy(input, "blur");
		const el = makeMockElement("el");
		const handler = new FocusHandler(asView({ byId: () => el }));

		handler.set("el");
		this.clock.tick(0);

		assertFocused(assert, el, "focus applied");
		assert.ok(blur.notCalled, "focused element was not blurred");

		handler.destroy();
		blur.restore();
		input.remove();
	},
);

QUnit.test(
	"applyFocusInfo carries select-all range when element has text",
	function (this: FakeClockContext, assert: Assert) {
		const el = makeMockElement("input");
		(el as MockElement & { getValue(): string }).getValue = () => "hello";
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("input");
		this.clock.tick(0);

		const call = el.applyFocusInfo.firstCall;
		assert.deepEqual(
			call.args[0],
			{ selectionStart: 0, selectionEnd: 5 },
			"selectionStart=0, selectionEnd=value.length",
		);

		handler.destroy();
	},
);

QUnit.test(
	"applyFocusInfo uses zero range when element has no getValue",
	function (this: FakeClockContext, assert: Assert) {
		const el = makeMockElement("button");
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("button");
		this.clock.tick(0);

		const call = el.applyFocusInfo.firstCall;
		assert.deepEqual(
			call.args[0],
			{ selectionStart: 0, selectionEnd: 0 },
			"non-input controls get a zero-length range (no-op in InputBase.applyFocusInfo)",
		);

		handler.destroy();
	},
);

QUnit.test("destroy clears timeout and stack", function (this: FakeClockContext, assert: Assert) {
	const el = makeMockElement("el");
	const mockView: MockView = { byId: () => el };

	const handler = new FocusHandler(asView(mockView));
	handler.set("el");
	handler.destroy();
	this.clock.tick(0);

	assertNotFocused(assert, el, "Focus not applied after destroy");
});

// ============================================================
// Module: FocusHandler - explicit delay (environment/timing escape hatch)
// ============================================================
// Regression coverage for the real-world scenarios that `{ delay }`
// exists for: CSS transitions on an opening dialog, mobile virtual
// keyboards sliding in, barcode scanner / USB HID keyboard init. All
// of these happen AFTER onAfterRendering has fired, so the automatic
// render delegate cannot cover them; only an explicit time-based
// wait does.
QUnit.module("FocusHandler - explicit delay", {
	beforeEach(this: FakeClockContext) {
		this.clock = sinon.useFakeTimers();
	},
	afterEach(this: FakeClockContext) {
		this.clock.restore();
	},
});

QUnit.test(
	"set() with { delay } shifts the flush by that many milliseconds",
	function (this: FakeClockContext, assert: Assert) {
		const el = makeMockElement("scanInput");
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("scanInput", { delay: 300 });

		this.clock.tick(299);
		assertNotFocused(assert, el, "focus pending until delay elapses");

		this.clock.tick(1);
		assertFocused(assert, el, "focus applied after the requested delay");

		handler.destroy();
	},
);

QUnit.test(
	"a later set() reschedules; second call's delay wins over first call's pending timer",
	function (this: FakeClockContext, assert: Assert) {
		const el1 = makeMockElement("el1");
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1");
		handler.set("el2", { delay: 1000 });

		this.clock.tick(100);
		assertNotFocused(
			assert,
			el2,
			"Focus still pending at 100 ms: second set()'s 1000 ms delay overrode el1's 0 ms timer",
		);

		this.clock.tick(900);
		assertNotFocused(assert, el1, "First element never received focus");
		assertFocused(assert, el2, "Last element focused after its own delay elapsed");

		handler.destroy();
	},
);

QUnit.test(
	"a later set() with no delay supersedes a pending delayed set()",
	function (this: FakeClockContext, assert: Assert) {
		// Reverse transition: first call asked for 1 s, second call wants
		// immediate. The immediate caller's preference must win; without
		// timer cancellation the user would have to wait out the first
		// call's delay.
		const el1 = makeMockElement("el1");
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1", { delay: 1000 });
		handler.set("el2");

		this.clock.tick(0);

		assertNotFocused(assert, el1, "Originally delayed element never receives focus");
		assertFocused(assert, el2, "Later set() with no delay preempts the pending 1 s timer");

		handler.destroy();
	},
);

QUnit.test(
	"force() preempts a pending delayed set()",
	function (this: FakeClockContext, assert: Assert) {
		const el1 = makeMockElement("el1");
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1", { delay: 1000 });
		handler.force("el2");

		assertFocused(assert, el2, "force applies focus immediately");

		this.clock.tick(1500);

		assertNotFocused(
			assert,
			el1,
			"Pending delayed set() never fires once force() has cancelled it",
		);

		handler.destroy();
	},
);

QUnit.test(
	"delayed set() on non-focusable element: delay elapses, then render delegate takes over",
	async function (this: FakeClockContext, assert: Assert) {
		// Stacking semantics: explicit delay handles environment timing;
		// when that elapses but the element STILL isn't focusable (DOM
		// not ready), the automatic render delegate picks up the slack.
		let captured: RenderDelegate | undefined;
		const el = makeMockElement("late", {
			focusable: false,
			captureDelegate: (d) => {
				captured = d;
			},
		});
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("late", { delay: 200 });

		finishTimerPhase(this.clock, 200);
		assertNotFocused(assert, el, "delay elapsed, but element still not focusable");
		assert.ok(captured, "render delegate attached after the delay");

		el.isFocusable = () => true;
		captured?.onAfterRendering.call(el);
		await Promise.resolve();
		assertFocused(assert, el, "focus applied once the render completes");

		handler.destroy();
	},
);

QUnit.test(
	"set() and force() are no-ops after destroy()",
	function (this: FakeClockContext, assert: Assert) {
		const el = makeMockElement("late");
		const mockView: MockView = { byId: () => el };
		const handler = new FocusHandler(asView(mockView));
		handler.destroy();

		handler.set("late", { delay: 10 });
		this.clock.tick(20);
		handler.force("late");

		assertNotFocused(assert, el, "destroyed FocusHandler never focuses elements");
	},
);

// ============================================================
// Module: FocusHandler - defer until element is focusable
// ============================================================
// A non-focusable target (e.g. DOM not yet rendered) is held until the
// element's next `onAfterRendering` via a one-shot delegate.
QUnit.module("FocusHandler - defer until focusable", {
	beforeEach(this: FakeClockContext) {
		this.clock = sinon.useFakeTimers();
	},
	afterEach(this: FakeClockContext) {
		this.clock.restore();
	},
});

QUnit.test(
	"set() on a non-focusable element attaches an onAfterRendering delegate instead of focusing",
	function (this: FakeClockContext, assert: Assert) {
		let captured: RenderDelegate | undefined;
		const el = makeMockElement("late", {
			focusable: false,
			captureDelegate: (d) => {
				captured = d;
			},
		});
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("late");
		this.clock.tick(0);

		assertNotFocused(assert, el, "focus is deferred while element is not focusable");
		assert.ok(captured, "onAfterRendering delegate attached on the element");

		handler.destroy();
	},
);

QUnit.test(
	"render delegate fires once the element becomes focusable and then focuses it",
	async function (this: FakeClockContext, assert: Assert) {
		let captured: RenderDelegate | undefined;
		const el = makeMockElement("late", {
			focusable: false,
			captureDelegate: (d) => {
				captured = d;
			},
		});
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("late");
		finishTimerPhase(this.clock, 0);

		// Public addEventDelegate may also invoke the callback on a clone.
		el.isFocusable = () => true;
		const clone = makeMockElement("clone");
		captured?.onAfterRendering.call(clone, { srcControl: clone });
		await Promise.resolve();
		assertNotFocused(assert, el, "clone rendering cannot consume the original request");
		assert.ok(
			(clone.removeEventDelegate as sinon.SinonSpy).calledOnceWith(captured),
			"clone drops its callback",
		);
		captured?.onAfterRendering.call(el, { srcControl: el });
		await Promise.resolve();

		assertFocused(assert, el, "focus applied after render completion");
		assert.ok(
			(el.removeEventDelegate as sinon.SinonSpy).calledOnce,
			"the one-shot delegate was removed after it fired",
		);

		handler.destroy();
	},
);

QUnit.test(
	"a new set() cancels a pending render delegate from an earlier non-focusable set()",
	async function (this: FakeClockContext, assert: Assert) {
		let el1Delegate: RenderDelegate | undefined;
		const el1 = makeMockElement("el1", {
			focusable: false,
			captureDelegate: (d) => {
				el1Delegate = d;
			},
		});
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));
		handler.set("el1");
		this.clock.tick(0);

		assert.ok(el1Delegate, "el1 non-focusable: delegate attached");

		handler.set("el2");
		finishTimerPhase(this.clock, 0);

		assert.ok(
			(el1.removeEventDelegate as sinon.SinonSpy).calledOnce,
			"el1 render delegate removed when superseded",
		);
		el1.isFocusable = () => true;
		el1Delegate?.onAfterRendering.call(el1); // already queued by UI5 before cancellation
		await Promise.resolve();
		assertNotFocused(assert, el1, "stale render cannot restore a cancelled request");
		assertFocused(assert, el2, "el2 (the last call) was focused instead");

		handler.destroy();
	},
);

QUnit.test(
	"destroy removes a pending render delegate",
	function (this: FakeClockContext, assert: Assert) {
		const el = makeMockElement("el", { focusable: false });
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("el");
		this.clock.tick(0);

		handler.destroy();

		assert.ok(
			(el.removeEventDelegate as sinon.SinonSpy).calledOnce,
			"pending render delegate removed on destroy",
		);
	},
);

QUnit.test(
	"cancel during a parent render suppresses the queued focus retry",
	async function (this: FakeClockContext, assert: Assert) {
		let delegate: RenderDelegate | undefined;
		const el = makeMockElement("late", {
			focusable: false,
			captureDelegate: (d) => {
				delegate = d;
			},
		});
		const handler = new FocusHandler(asView({ byId: () => el }));
		handler.set("late");
		finishTimerPhase(this.clock, 0);
		el.isFocusable = () => true;
		assert.ok(delegate, "retry was armed");
		delegate?.onAfterRendering.call(el);
		handler.cancel();
		await Promise.resolve();
		assertNotFocused(assert, el, "cancelled before the render cycle finished");
		handler.destroy();
	},
);

QUnit.test(
	"consecutive render cycles on a still-non-focusable element: each cycle removes the previous delegate before attaching a new one",
	async function (this: FakeClockContext, assert: Assert) {
		// Verifies the no-accumulation invariant. If the element keeps
		// rendering but stays non-focusable (e.g. long CSS transition),
		// re-entering `_attachRenderDelegate` must remove its predecessor
		// first; otherwise the element accumulates delegates on each
		// cycle and leaks both memory and redundant render work.
		const attachedDelegates: RenderDelegate[] = [];
		const removedDelegates: RenderDelegate[] = [];
		const el = makeMockElement("slow", {
			focusable: false,
			captureDelegate: (d) => {
				attachedDelegates.push(d);
			},
		});
		// Override the default spy so we can actually inspect which
		// delegate was removed in which order.
		el.removeEventDelegate = (d: RenderDelegate) => {
			removedDelegates.push(d);
		};
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.set("slow");
		finishTimerPhase(this.clock, 0);

		assert.strictEqual(attachedDelegates.length, 1, "first delegate attached after flush");

		// Simulate render: element still not focusable → re-attach.
		attachedDelegates[0].onAfterRendering.call(el);
		await Promise.resolve();
		assert.strictEqual(
			attachedDelegates.length,
			2,
			"second delegate attached after first render",
		);
		assert.strictEqual(
			removedDelegates.length,
			1,
			"first delegate was removed before the second was attached",
		);
		assert.strictEqual(
			removedDelegates[0],
			attachedDelegates[0],
			"the removal targeted the first delegate, not the new one",
		);

		// Simulate another render: still not focusable → re-attach again.
		attachedDelegates[1].onAfterRendering.call(el);
		await Promise.resolve();
		assert.strictEqual(attachedDelegates.length, 3, "third delegate attached");
		assert.strictEqual(
			removedDelegates.length,
			2,
			"second delegate was removed before the third was attached",
		);
		assert.strictEqual(
			removedDelegates[1],
			attachedDelegates[1],
			"second-cycle removal is exact",
		);

		// Now the element becomes focusable and the next render completes.
		el.isFocusable = () => true;
		attachedDelegates[2].onAfterRendering.call(el);
		await Promise.resolve();
		assertFocused(assert, el, "focus applied once the element becomes focusable");
		assert.strictEqual(
			removedDelegates.length,
			3,
			"third delegate was removed in the final cycle; no lingering listener on the element",
		);

		handler.destroy();
	},
);

// ============================================================
// Module: FocusHandler - force() semantics
// ============================================================
QUnit.module("FocusHandler - force() semantics", {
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
		const el1 = makeMockElement("el1");
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1");
		handler.force("el2");

		assertFocused(assert, el2, "force applies focus immediately");

		this.clock.tick(50);

		assertNotFocused(assert, el1, "Queued set() never fires after force()");
		assert.strictEqual(
			el2.applyFocusInfo.callCount,
			1,
			"force target still has a single focus call after the would-be timer deadline",
		);

		handler.destroy();
	},
);

QUnit.test(
	"force() does not blur the currently focused element before applying focus",
	function (this: FakeClockContext, assert: Assert) {
		const input = document.createElement("input");
		document.body.appendChild(input);
		input.focus();
		assert.strictEqual(document.activeElement, input, "Precondition: input is focused");
		const blur = sinon.spy(input, "blur");
		const el = makeMockElement("el");
		const handler = new FocusHandler(asView({ byId: () => el }));

		handler.force("el");

		assertFocused(assert, el, "focus applied");
		assert.ok(blur.notCalled, "focused element was not blurred");

		handler.destroy();
		blur.restore();
		input.remove();
	},
);

QUnit.test(
	"set() after force() queues normally",
	function (this: FakeClockContext, assert: Assert) {
		const el1 = makeMockElement("el1");
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));

		handler.set("el1");
		handler.force("el2");
		handler.set("el1");

		this.clock.tick(0);

		assertFocused(assert, el1, "set() after force() queues a fresh focus");

		handler.destroy();
	},
);

QUnit.test(
	"force() on a non-focusable element is a no-op and logs a warning",
	function (this: FakeClockContext & sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const el = makeMockElement("hidden", { focusable: false });
		const mockView: MockView = { byId: () => el };

		const handler = new FocusHandler(asView(mockView));
		handler.force("hidden");

		assertNotFocused(assert, el, "not focused when isFocusable() returns false");
		assert.ok(warn.called, "logged a warning so the caller can diagnose silent no-ops");

		handler.destroy();
	},
);

QUnit.test(
	"force() also cancels a pending render delegate",
	function (this: FakeClockContext, assert: Assert) {
		const el1 = makeMockElement("el1", { focusable: false });
		const el2 = makeMockElement("el2");
		const mockView: MockView = {
			byId: (id: string) => (id === "el1" ? el1 : el2),
		};

		const handler = new FocusHandler(asView(mockView));
		handler.set("el1");
		this.clock.tick(0);

		handler.force("el2");

		assert.ok(
			(el1.removeEventDelegate as sinon.SinonSpy).calledOnce,
			"pending render delegate for el1 removed when force() supersedes it",
		);
		assertFocused(assert, el2, "force target focused");

		handler.destroy();
	},
);

QUnit.test("clear() after destroy() does not blur the active element", (assert: Assert) => {
	const input = document.createElement("input");
	document.body.appendChild(input);
	try {
		input.focus();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		handler.destroy();
		handler.clear();
		assert.strictEqual(
			document.activeElement,
			input,
			"destroyed FocusHandler.clear() leaves activeElement untouched",
		);
	} finally {
		input.remove();
	}
});

// ============================================================
// Module: FocusHandler - non-invalidating blockers (real UI5 controls)
// ============================================================
function nextTick(): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

QUnit.module("FocusHandler - public render delegates");

for (const Target of [Input, ConfirmAction]) {
	QUnit.test(
		Target.getMetadata().getName() + " waits through a collapsed panel header update",
		async (assert) => {
			const host = document.body.appendChild(document.createElement("div"));
			const target = new Target();
			const other = new Input();
			const panel = new Panel({
				expandable: true,
				expanded: false,
				expandAnimation: false,
				content: [target],
			});
			const handler = new FocusHandler(asView({ byId: () => undefined }));
			try {
				panel.placeAt(host);
				other.placeAt(host);
				await nextUIUpdate();
				other.focus();
				handler.set(target);
				await nextTick();
				panel.setHeaderText("Updated");
				await nextUIUpdate();
				assert.notOk(target.isFocusable(), "panel stayed collapsed");
				assert.strictEqual(
					document.activeElement,
					other.getFocusDomRef(),
					"header update leaves focus alone",
				);
				other.focus();
				panel.setExpanded(true);
				await nextUIUpdate();
				assert.strictEqual(
					document.activeElement,
					target.getFocusDomRef(),
					"expansion satisfies the request",
				);
			} finally {
				handler.destroy();
				panel.destroy();
				other.destroy();
				host.remove();
			}
		},
	);
}

QUnit.test(
	"a parent reveal satisfies deferred v4 focus without stealing it later",
	async (assert) => {
		const host = document.body.appendChild(document.createElement("div"));
		const target = new ConfirmAction({ text: "Save" });
		const other = new Input();
		const panel = new Panel({
			expandable: true,
			expanded: false,
			expandAnimation: false,
			content: [target],
		});
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			panel.placeAt(host);
			other.placeAt(host);
			await nextUIUpdate();
			assert.ok(target.getDomRef(), "collapsed panel already rendered its child");
			assert.notOk(target.isFocusable());
			handler.set(target);
			await nextTick();
			panel.setExpanded(true);
			await nextUIUpdate();
			assert.strictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"focused on reveal",
			);
			other.focus();
			target.setText("Changed");
			await nextUIUpdate();
			assert.strictEqual(document.activeElement, other.getFocusDomRef(), "request consumed");
		} finally {
			handler.destroy();
			panel.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"semantic proxy deferral warns without registering on its inner control",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const target = new SaveAction();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		const register = this.spy(target, "addEventDelegate");
		const warn = this.stub(Log, "warning");
		try {
			handler.set(target);
			await nextTick();
			assert.ok(
				warn.calledWithMatch(sinon.match(/cannot defer focus on non-control element/)),
			);
			assert.ok(register.notCalled);
		} finally {
			handler.destroy();
			target.destroy();
		}
	},
);

QUnit.test(
	"template clones cannot consume a deferred request",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const original = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		const register = this.spy(original, "addEventDelegate");
		const apply = this.spy(original, "applyFocusInfo");
		const clones: Input[] = [];
		try {
			handler.set(original);
			await nextTick();
			assert.ok(register.calledOnce, "registered through the public delegate API");
			const delegate = register.firstCall.args[0];
			const first = original.clone();
			const last = original.clone();
			clones.push(first, last);
			const detach = this.spy(first, "removeEventDelegate");
			first.placeAt(host);
			await nextUIUpdate();
			assert.ok(detach.calledWith(delegate), "the rendered clone detaches the copy");
			assert.ok(apply.notCalled, "the original is still waiting");
			original.placeAt(host);
			await nextUIUpdate();
			assert.ok(apply.calledOnce, "original receives focus exactly once");
			assert.strictEqual(document.activeElement, original.getFocusDomRef());
			// Move focus away so UI5's normal focus restoration cannot mask a replay.
			first.focus();
			last.placeAt(host);
			await nextUIUpdate();
			assert.ok(apply.calledOnce, "late clone cannot replay the request");
			assert.strictEqual(document.activeElement, first.getFocusDomRef());
		} finally {
			handler.destroy();
			for (const clone of clones) clone.destroy();
			original.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"destroy cancels a request before the original or its clone renders",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const host = document.createElement("div");
		document.body.appendChild(host);
		const original = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		let clone: Input | undefined;
		try {
			handler.set(original);
			await nextTick();
			clone = original.clone();
			const originalFocus = this.spy(original, "applyFocusInfo");
			const cloneFocus = this.spy(clone, "applyFocusInfo");
			handler.destroy();
			clone.placeAt(host);
			original.placeAt(host);
			await nextUIUpdate();
			assert.ok(
				originalFocus.notCalled && cloneFocus.notCalled,
				"neither instance receives stale focus",
			);
		} finally {
			handler.destroy();
			clone?.destroy();
			original.destroy();
			host.remove();
		}
	},
);

QUnit.module("FocusHandler - non-invalidating blockers");

QUnit.test(
	"busy control: skips focus with warning and does not hijack focus on a later unrelated re-render",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const target = new Input({ busyIndicatorDelay: 0 });
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(host);
			other.placeAt(host);
			await nextUIUpdate();

			target.setBusy(true);
			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"logs a warning instead of deferring on a busy control",
			);

			// Clear busy, move focus elsewhere, then force an unrelated re-render of target.
			target.setBusy(false);
			other.focus();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"user moved focus to another input",
			);

			target.invalidate();
			await nextUIUpdate();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"no dormant render delegate hijacks focus on a later unrelated re-render",
			);
		} finally {
			handler.destroy();
			target.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"busy ancestor Panel: skips focus with warning and does not hijack on later re-render",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const target = new Input();
		const panel = new Panel({ busyIndicatorDelay: 0, content: [target] });
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			panel.placeAt(host);
			other.placeAt(host);
			await nextUIUpdate();

			panel.setBusy(true);
			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"logs a warning when an ancestor Panel is busy",
			);

			panel.setBusy(false);
			other.focus();
			target.invalidate();
			await nextUIUpdate();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"later re-render does not steal focus back from the user",
			);
		} finally {
			handler.destroy();
			panel.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test("same-tick set() followed by setBusy(false) focuses cleanly", async (assert: Assert) => {
	const host = document.createElement("div");
	document.body.appendChild(host);
	const target = new Input();
	const panel = new Panel({ busyIndicatorDelay: 0, content: [target] });
	const handler = new FocusHandler(asView({ byId: () => undefined }));
	try {
		panel.placeAt(host);
		await nextUIUpdate();

		panel.setBusy(true);
		handler.set(target);
		panel.setBusy(false);
		await nextTick();

		assert.strictEqual(
			document.activeElement,
			target.getFocusDomRef(),
			"set() flushes after same-tick setBusy(false) and focuses the target",
		);
	} finally {
		handler.destroy();
		panel.destroy();
		host.remove();
	}
});

QUnit.test(
	"inert DOM subtree: skips focus with warning and does not hijack after inert is removed",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		const inertHost = document.createElement("div");
		inertHost.inert = true;
		const otherHost = document.createElement("div");
		host.appendChild(inertHost);
		host.appendChild(otherHost);
		document.body.appendChild(host);
		const target = new Input();
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(inertHost);
			other.placeAt(otherHost);
			await nextUIUpdate();

			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"logs a warning when target sits inside an inert subtree",
			);

			inertHost.inert = false;
			other.focus();
			target.invalidate();
			await nextUIUpdate();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"later re-render does not steal focus",
			);
		} finally {
			handler.destroy();
			target.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"modal block layer (.sapUiBLy) covering rendered control skips focus without parking a delegate",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		host.style.cssText = "position:fixed;top:0;left:0;z-index:10;";
		document.body.appendChild(host);
		const blockLayer = document.createElement("div");
		blockLayer.className = "sapUiBLy";
		blockLayer.style.cssText = "position:fixed;inset:0;z-index:100;";
		const target = new Input();
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(host);
			other.placeAt(host);
			await nextUIUpdate();

			document.body.appendChild(blockLayer);
			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"logs a warning when covered by a modal block layer",
			);

			blockLayer.remove();
			other.focus();
			target.invalidate();
			await nextUIUpdate();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"later re-render does not steal focus after modal closes",
			);
		} finally {
			blockLayer.remove();
			handler.destroy();
			target.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"disabled control (invalidating state) still defers and focuses once re-enabled",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const target = new Input({ enabled: false });
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(host);
			await nextUIUpdate();

			handler.set(target);
			await nextTick();

			assert.ok(
				warn.notCalled,
				"disabled control is not treated as a non-invalidating blocker",
			);

			target.setEnabled(true);
			await nextUIUpdate();
			assert.strictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"focus applied when re-enabling triggers onAfterRendering",
			);
		} finally {
			handler.destroy();
			target.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"force() skips a busy control even during default busyIndicatorDelay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const target = new Input();
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(host);
			other.placeAt(host);
			await nextUIUpdate();

			other.focus();
			// Default busyIndicatorDelay (1000ms): block layer has not mounted yet.
			target.setBusy(true);
			handler.force(target);

			assert.ok(warn.calledOnce, "force() logs a warning for a busy control");
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"focus stays on the previous element instead of moving to the busy target",
			);
		} finally {
			handler.destroy();
			target.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"control rendered above a modal block layer (.sapUiBLy) still receives focus",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const blockLayer = document.createElement("div");
		blockLayer.className = "sapUiBLy";
		blockLayer.style.cssText = "position:fixed;inset:0;z-index:100;";
		const overlayHost = document.createElement("div");
		overlayHost.style.cssText = "position:fixed;top:0;left:0;z-index:200;";
		document.body.appendChild(blockLayer);
		document.body.appendChild(overlayHost);
		const target = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(overlayHost);
			await nextUIUpdate();

			handler.set(target);
			await nextTick();

			assert.ok(warn.notCalled, "no warning for a control sitting above .sapUiBLy");
			assert.strictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"control above the modal block layer receives focus normally",
			);
		} finally {
			handler.destroy();
			target.destroy();
			overlayHost.remove();
			blockLayer.remove();
		}
	},
);

QUnit.test(
	"off-viewport control behind a modal block layer (.sapUiBLy) skips focus",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		host.style.cssText = "position:fixed;top:99999px;left:0;";
		const blockLayer = document.createElement("div");
		blockLayer.className = "sapUiBLy";
		blockLayer.style.cssText = "position:fixed;inset:0;z-index:100;";
		document.body.appendChild(host);
		document.body.appendChild(blockLayer);
		const target = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(host);
			await nextUIUpdate();

			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"off-viewport control behind a visible modal block layer is skipped",
			);
			assert.notStrictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"off-viewport control did not steal focus behind the modal",
			);
		} finally {
			handler.destroy();
			target.destroy();
			host.remove();
			blockLayer.remove();
		}
	},
);

QUnit.test(
	"off-viewport control inside #sap-ui-static still receives focus while .sapUiBLy covers viewport",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const existingStatic = document.getElementById("sap-ui-static");
		const staticArea = existingStatic ?? document.createElement("div");
		if (!existingStatic) {
			staticArea.id = "sap-ui-static";
			document.body.appendChild(staticArea);
		}
		const dialogShell = document.createElement("div");
		dialogShell.style.cssText = "position:fixed;inset:0;z-index:200;overflow:hidden;";
		const host = document.createElement("div");
		host.style.cssText = "margin-top:99999px;";
		dialogShell.appendChild(host);
		staticArea.appendChild(dialogShell);
		const blockLayer = document.createElement("div");
		blockLayer.className = "sapUiBLy";
		blockLayer.style.cssText = "position:fixed;inset:0;z-index:100;";
		document.body.appendChild(blockLayer);
		const target = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(host);
			await nextUIUpdate();

			handler.set(target);
			await nextTick();

			assert.ok(warn.notCalled, "no warning for off-viewport control inside #sap-ui-static");
			assert.strictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"control inside #sap-ui-static receives focus",
			);
		} finally {
			handler.destroy();
			target.destroy();
			dialogShell.remove();
			blockLayer.remove();
			if (!existingStatic) staticArea.remove();
		}
	},
);

QUnit.test(
	"dependent control rendered outside a busy owning Panel still receives focus",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const panelHost = document.createElement("div");
		document.body.appendChild(panelHost);
		const panel = new Panel({ busyIndicatorDelay: 0 });
		const first = new Input();
		const target = new Input();
		// Dialog added via addDependent(): getParent() chain reaches the Panel, DOM renders in #sap-ui-static.
		const dialog = new Dialog({ content: [first, target], initialFocus: first });
		panel.addDependent(dialog);
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			panel.placeAt(panelHost);
			await nextUIUpdate();
			await new Promise<void>((resolve) => {
				dialog.attachEventOnce("afterOpen", () => resolve());
				dialog.open();
			});
			assert.strictEqual(dialog.getParent(), panel, "busy Panel stays in the parent chain");

			panel.setBusy(true);
			handler.set(target);
			await nextTick();

			assert.ok(warn.notCalled, "dependent rendered outside busy Panel DOM is not blocked");
			assert.strictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"dependent control receives focus cleanly",
			);
		} finally {
			handler.destroy();
			panel.destroy();
			panelHost.remove();
		}
	},
);

/**
 * Minimal UI5 Control whose focus target is an `<input>` inside an open ShadowRoot,
 * mirroring UI5 Web Components wrappers (`getFocusDomRef()` returning a shadow child).
 */
const ShadowInputControl = Control.extend("test.focus.ShadowInputControl", {
	renderer: {
		apiVersion: 2,
		render(rm: RenderManager, control: Control): void {
			rm.openStart("div", control).style("display", "inline-block").openEnd();
			rm.close("div");
		},
	},
	onAfterRendering(this: Control & { _shadowInput?: HTMLInputElement | null }): void {
		const domRef = this.getDomRef();
		if (!domRef) return;
		const shadow = domRef.shadowRoot ?? domRef.attachShadow({ mode: "open" });
		let input = shadow.querySelector("input");
		if (!input) {
			input = document.createElement("input");
			input.type = "text";
			shadow.appendChild(input);
		}
		this._shadowInput = input;
	},
	getFocusDomRef(this: Control & { _shadowInput?: HTMLInputElement | null }): HTMLElement | null {
		return this._shadowInput ?? null;
	},
}) as unknown as new () => Control;

QUnit.module("FocusHandler - Shadow DOM controls (real Chrome)");

QUnit.test(
	"Shadow DOM control above modal .sapUiBLy receives focus inside its ShadowRoot",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const blockLayer = document.createElement("div");
		blockLayer.className = "sapUiBLy";
		blockLayer.style.cssText = "position:fixed;inset:0;z-index:100;";
		const overlayHost = document.createElement("div");
		overlayHost.style.cssText = "position:fixed;top:0;left:0;z-index:200;";
		document.body.appendChild(blockLayer);
		document.body.appendChild(overlayHost);
		const target = new ShadowInputControl();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(overlayHost);
			await nextUIUpdate();

			handler.set(target);
			await nextTick();

			assert.ok(warn.notCalled, "Shadow DOM control above .sapUiBLy is not falsely blocked");
			assert.strictEqual(
				target.getDomRef()?.shadowRoot?.activeElement,
				target.getFocusDomRef(),
				"inner shadow <input> received focus",
			);
		} finally {
			handler.destroy();
			target.destroy();
			overlayHost.remove();
			blockLayer.remove();
		}
	},
);

QUnit.test(
	"Shadow DOM control inside an inert light-DOM ancestor skips focus with warning",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const inertHost = document.createElement("div");
		inertHost.inert = true;
		document.body.appendChild(inertHost);
		const target = new ShadowInputControl();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(inertHost);
			await nextUIUpdate();

			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"composedClosest detects light-DOM [inert] across ShadowRoot boundary",
			);
			assert.notStrictEqual(
				target.getDomRef()?.shadowRoot?.activeElement,
				target.getFocusDomRef(),
				"shadow <input> was not focused while inert",
			);
		} finally {
			handler.destroy();
			target.destroy();
			inertHost.remove();
		}
	},
);

QUnit.test(
	"Shadow DOM control inside a busy Panel skips focus and does not hijack on later re-render",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const target = new ShadowInputControl();
		const panel = new Panel({ busyIndicatorDelay: 0, content: [target] });
		const other = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			panel.placeAt(host);
			other.placeAt(host);
			await nextUIUpdate();

			panel.setBusy(true);
			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"composedContains detects busy Panel wrapping Shadow DOM host",
			);

			panel.setBusy(false);
			other.focus();
			target.invalidate();
			await nextUIUpdate();
			assert.strictEqual(
				document.activeElement,
				other.getFocusDomRef(),
				"later re-render does not steal focus from the user",
			);
		} finally {
			handler.destroy();
			panel.destroy();
			other.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"clear() blurs active focus inside an open ShadowRoot within the view",
	async (assert: Assert) => {
		const viewRoot = document.createElement("div");
		document.body.appendChild(viewRoot);
		const target = new ShadowInputControl();
		const handler = new FocusHandler(
			asView({ byId: () => undefined, getDomRef: () => viewRoot }),
		);
		try {
			target.placeAt(viewRoot);
			await nextUIUpdate();

			handler.force(target);
			assert.strictEqual(
				target.getDomRef()?.shadowRoot?.activeElement,
				target.getFocusDomRef(),
				"precondition: inner shadow <input> holds focus",
			);

			handler.clear();
			assert.strictEqual(
				target.getDomRef()?.shadowRoot?.activeElement,
				null,
				"clear() blurred the focused element inside the ShadowRoot",
			);
		} finally {
			handler.destroy();
			target.destroy();
			viewRoot.remove();
		}
	},
);

QUnit.test(
	"local .sapUiBlockLayer blocks target inside its parent, but not a sibling in another container",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const hostA = document.createElement("div");
		hostA.style.cssText = "position:fixed;top:0;left:0;width:200px;height:60px;";
		const hostB = document.createElement("div");
		hostB.style.cssText = "position:fixed;top:0;left:220px;width:200px;height:60px;";
		document.body.appendChild(hostA);
		document.body.appendChild(hostB);

		const blockedLayerA = document.createElement("div");
		blockedLayerA.className = "sapUiBlockLayer";
		blockedLayerA.style.cssText = "position:absolute;inset:0;z-index:50;";

		const siblingLayerB = document.createElement("div");
		siblingLayerB.className = "sapUiBlockLayer";
		siblingLayerB.style.cssText = "position:absolute;inset:0;z-index:60;";

		const target = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(hostA);
			await nextUIUpdate();

			// Same-parent .sapUiBlockLayer covers target -> skipped with warning.
			hostA.appendChild(blockedLayerA);
			handler.set(target);
			await nextTick();
			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked by a busy, inert, or modal layer/)),
				"same-parent .sapUiBlockLayer blocks focus",
			);

			// Remove same-parent layer; an unrelated .sapUiBlockLayer inside hostB (beside hostA, not over it) must not block.
			blockedLayerA.remove();
			warn.resetHistory();
			hostB.appendChild(siblingLayerB);
			handler.set(target);
			await nextTick();
			assert.ok(
				warn.notCalled,
				"unrelated .sapUiBlockLayer inside sibling hostB does not falsely block target in hostA",
			);
			assert.strictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"target focused cleanly",
			);
		} finally {
			handler.destroy();
			target.destroy();
			hostA.remove();
			hostB.remove();
		}
	},
);

QUnit.module("FocusHandler - framework edge cases (real Chrome)");

/** Minimal UIComponent whose root control is passed in via componentData. */
const ContentComponent = UIComponent.extend("test.focus.ContentComponent", {
	metadata: { manifest: { "sap.app": { id: "test.focus.ContentComponent" } } },
	createContent(this: UIComponent) {
		return (this.getComponentData() as { content: Control }).content;
	},
}) as unknown as new (settings: { componentData: { content: Control } }) => UIComponent;

function openDialog(dialog: Dialog): Promise<void> {
	return new Promise((resolve) => {
		dialog.attachEventOnce("afterOpen", () => resolve());
		dialog.open();
	});
}

QUnit.test(
	"Page with contentOnlyBusy keeps a subHeader field focusable",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const target = new Input();
		const page = new Page({
			contentOnlyBusy: true,
			busyIndicatorDelay: 0,
			subHeader: new Bar({ contentLeft: [target] }),
			content: [new Input()],
		});
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			page.placeAt(host);
			await nextUIUpdate();
			page.setBusy(true);
			handler.set(target);
			await nextTick();

			assert.ok(warn.notCalled, "busy content section does not block the subHeader");
			assert.strictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"subHeader field focused",
			);
		} finally {
			handler.destroy();
			page.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"busy ComponentContainer blocks focus inside its component during busyIndicatorDelay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const target = new Input();
		const component = new ContentComponent({ componentData: { content: target } });
		const container = new ComponentContainer({ component });
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			container.placeAt(host);
			await nextUIUpdate();
			container.setBusy(true);
			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked/)),
				"busy container outside the getParent() chain is detected",
			);
			assert.notStrictEqual(
				document.activeElement,
				target.getFocusDomRef(),
				"target not focused",
			);
		} finally {
			handler.destroy();
			container.destroy();
			component.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"off-viewport field in a lower dialog under a second modal is skipped, not deferred",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const target = new Input();
		const lower = new Dialog({
			contentHeight: "150px",
			// The leading Input takes the dialog's initial focus, so opening does not scroll target into view.
			content: [new Input(), new VBox({ height: "4000px" }), target],
		});
		const upper = new Dialog({ content: [new Input()] });
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			await openDialog(lower);
			await openDialog(upper);
			assert.ok(
				(target.getDomRef() as HTMLElement).getBoundingClientRect().top >
					window.innerHeight,
				`precondition: target is below the viewport (top=${(target.getDomRef() as HTMLElement).getBoundingClientRect().top}, vh=${window.innerHeight})`,
			);
			const register = this.spy(target, "addEventDelegate");
			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked/)),
				"covered target is reported as blocked",
			);
			assert.ok(register.notCalled, "no dormant render delegate parked");
		} finally {
			handler.destroy();
			upper.destroy();
			lower.destroy();
		}
	},
);

QUnit.test(
	"field scrolled out of view inside the topmost dialog still receives focus",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const target = new Input();
		const dialog = new Dialog({
			contentHeight: "80px",
			// The leading Input takes the dialog's initial focus, so opening does not scroll target into view.
			content: [new Input(), new VBox({ height: "100px" }), target],
		});
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			await openDialog(dialog);
			const rect = (target.getDomRef() as HTMLElement).getBoundingClientRect();
			const content = (dialog.getDomRef("cont") as HTMLElement).getBoundingClientRect();
			assert.ok(
				rect.top >= content.bottom && rect.bottom <= window.innerHeight,
				`precondition: clipped but in viewport (top=${rect.top}, bottom=${rect.bottom}, contBottom=${content.bottom}, vh=${window.innerHeight})`,
			);
			handler.set(target);
			await nextTick();

			assert.ok(warn.notCalled, "clipped target is not reported as blocked");
			assert.strictEqual(document.activeElement, target.getFocusDomRef(), "target focused");
		} finally {
			handler.destroy();
			dialog.destroy();
		}
	},
);

QUnit.test(
	"control slotted into an inert Web Component wrapper is blocked",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		if (!window.customElements.get("test-focus-inert-slot")) {
			window.customElements.define(
				"test-focus-inert-slot",
				class extends HTMLElement {
					constructor() {
						super();
						this.attachShadow({ mode: "open" }).innerHTML =
							"<div inert><slot></slot></div>";
					}
				},
			);
		}
		const wrapper = document.createElement("test-focus-inert-slot");
		document.body.appendChild(wrapper);
		const target = new Input();
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			target.placeAt(wrapper);
			await nextUIUpdate();
			const register = this.spy(target, "addEventDelegate");
			handler.set(target);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked/)),
				"inert applied through the slot is detected",
			);
			assert.ok(register.notCalled, "no dormant render delegate parked");
		} finally {
			handler.destroy();
			target.destroy();
			wrapper.remove();
		}
	},
);

QUnit.test(
	"busy sap.ui.core.HTML control without data-sap-ui is blocked during busyIndicatorDelay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const host = document.createElement("div");
		document.body.appendChild(host);
		const html = new HTML({ content: '<div tabindex="0">focusable</div>' });
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			html.placeAt(host);
			await nextUIUpdate();
			assert.strictEqual(
				html.getDomRef()?.getAttribute("data-sap-ui"),
				null,
				"precondition: HTML root has id but no data-sap-ui",
			);
			html.setBusy(true);
			const register = this.spy(html, "addEventDelegate");
			handler.set(html);
			await nextTick();

			assert.ok(
				warn.calledWithMatch(sinon.match(/blocked/)),
				"busy HTML control is reported as blocked",
			);
			assert.ok(register.notCalled, "no dormant render delegate parked");
		} finally {
			handler.destroy();
			html.destroy();
			host.remove();
		}
	},
);

QUnit.test(
	"clipped unfocusable field does not disturb scroll position when force() fails",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const spacer = new Panel({ height: "400px" });
		const target = new Input({ enabled: false });
		const dialog = new Dialog({
			title: "Scroll",
			contentHeight: "150px",
			content: [spacer, target],
		});
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			await new Promise<void>((resolve) => {
				dialog.attachEventOnce("afterOpen", () => resolve());
				dialog.open();
			});
			const scroller = dialog.getDomRef("cont")!;
			scroller.scrollTop = 0;
			handler.force(target);

			assert.strictEqual(
				scroller.scrollTop,
				0,
				"scroll position restored after failed focus",
			);
			assert.ok(warn.called, "warning logged for unfocusable target");
		} finally {
			handler.destroy();
			dialog.destroy();
		}
	},
);

QUnit.test(
	"clipped field scroll probe uses behavior: 'instant'",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const target = new Input();
		const dialog = new Dialog({
			contentHeight: "80px",
			content: [new Input(), new VBox({ height: "100px" }), target],
		});
		const handler = new FocusHandler(asView({ byId: () => undefined }));
		try {
			await openDialog(dialog);
			const focusDom = target.getFocusDomRef() as HTMLElement;
			const scrollSpy = this.spy(focusDom, "scrollIntoView");
			handler.force(target);
			assert.ok(scrollSpy.calledOnce, "scrollIntoView invoked for clipped target");
			assert.deepEqual(
				scrollSpy.firstCall.args[0],
				{ block: "nearest", inline: "nearest", behavior: "instant" },
				"scrollIntoView uses instant behavior",
			);
		} finally {
			handler.destroy();
			dialog.destroy();
		}
	},
);

QUnit.module("FocusHandler - input guards and trace lifecycle", {
	beforeEach(this: FakeClockContext) {
		this.clock = sinon.useFakeTimers();
	},
	afterEach(this: FakeClockContext) {
		this.clock.restore();
	},
});

QUnit.test(
	"clear() and force() reset pending trace(true); trace() returns [] after destroy()",
	function (this: FakeClockContext & sinon.SinonSandbox, assert: Assert) {
		const info = this.stub(Log, "info");
		const el1 = makeMockElement("el1");
		const el2 = makeMockElement("el2");
		const handler = new FocusHandler(
			asView({ byId: (id: string) => (id === "el1" ? el1 : el2) }),
		);

		// clear() resets _traceCall
		handler.set("el1");
		handler.trace(true);
		handler.clear();
		handler.set("el2");
		this.clock.tick(0);
		assert.ok(info.notCalled, "clear() reset _traceCall so subsequent flush did not log");

		// force() resets _traceCall
		handler.set("el1");
		handler.trace(true);
		handler.force("el2");
		handler.set("el1");
		this.clock.tick(0);
		assert.ok(info.notCalled, "force() reset _traceCall so subsequent flush did not log");

		// trace() after destroy() returns []
		handler.destroy();
		assert.deepEqual(handler.trace(true), [], "trace() returns empty array after destroy()");
	},
);

QUnit.test(
	"set() and force() eagerly reject destroyed elements with a warning",
	function (this: FakeClockContext & sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const el = makeMockElement("gone") as MockElement & { isDestroyed(): boolean };
		el.isDestroyed = () => true;
		const handler = new FocusHandler(asView({ byId: () => el }));

		handler.set("gone");
		assert.deepEqual(handler.trace(false), [], "destroyed element not pushed onto stack");
		assert.ok(
			warn.calledWithMatch(sinon.match(/FocusHandler\.set: element "gone" is destroyed/)),
			"set() warned eagerly for destroyed element",
		);

		warn.resetHistory();
		handler.force("gone");
		assertNotFocused(assert, el, "force() did not focus destroyed element");
		assert.ok(
			warn.calledWithMatch(sinon.match(/FocusHandler\.force: element "gone" is destroyed/)),
			"force() warned eagerly for destroyed element",
		);

		handler.destroy();
	},
);

QUnit.test(
	"set() warns and falls back to 0 delay for non-finite options.delay (NaN, Infinity)",
	function (this: FakeClockContext & sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const el = makeMockElement("el");
		const handler = new FocusHandler(asView({ byId: () => el }));

		for (const badDelay of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
			warn.resetHistory();
			el.applyFocusInfo.resetHistory();
			handler.set("el", { delay: badDelay });
			assert.ok(
				warn.calledWithMatch(sinon.match(/invalid delay/)),
				`warning logged for delay=${String(badDelay)}`,
			);
			this.clock.tick(0);
			assertFocused(assert, el, `delay=${String(badDelay)} fell back to 0ms flush`);
		}

		handler.destroy();
	},
);

QUnit.test(
	"set() and force() reject raw HTMLElement with a warning instead of crashing asynchronously",
	function (this: FakeClockContext & sinon.SinonSandbox, assert: Assert) {
		const warn = this.stub(Log, "warning");
		const rawInput = document.createElement("input");
		const handler = new FocusHandler(asView({ byId: () => undefined }));

		handler.set(rawInput as unknown as Element);
		this.clock.tick(0);
		assert.ok(
			warn.calledWithMatch(sinon.match(/FocusHandler\.set: could not resolve element/)),
			"set() warned on raw HTMLElement",
		);

		warn.resetHistory();
		handler.force(rawInput as unknown as Element);
		assert.ok(
			warn.calledWithMatch(sinon.match(/FocusHandler\.force: could not resolve element/)),
			"force() warned on raw HTMLElement",
		);

		handler.destroy();
	},
);

QUnit.test("isDestroyed reflects instance lifecycle", (assert: Assert) => {
	const handler = new FocusHandler(asView({ byId: () => undefined }));
	assert.strictEqual(handler.isDestroyed(), false, "false before destroy()");
	handler.destroy();
	assert.strictEqual(handler.isDestroyed(), true, "true after destroy()");
});

QUnit.test(
	"force() returns true when focus is applied and false when it no-ops",
	function (this: FakeClockContext & sinon.SinonSandbox, assert: Assert) {
		this.stub(Log, "warning");
		const focusable = makeMockElement("primary");
		const unfocusable = makeMockElement("hidden", { focusable: false });
		const fallback = makeMockElement("fallback");
		const map: Record<string, MockElement> = {
			primary: focusable,
			hidden: unfocusable,
			fallback,
		};
		const handler = new FocusHandler(asView({ byId: (id) => map[id] }));

		assert.strictEqual(handler.force("primary"), true, "returns true when focus is applied");
		assertFocused(assert, focusable, "primary received focus");

		assert.strictEqual(handler.force("missing"), false, "returns false for unresolvable ID");
		assert.strictEqual(handler.force("hidden"), false, "returns false for unfocusable element");

		// Fallback pattern: if (!force("hidden")) set("fallback")
		if (!handler.force("hidden")) {
			handler.set("fallback");
		}
		this.clock.tick(0);
		assertFocused(assert, fallback, "fallback focused after force() returned false");

		handler.destroy();
		assert.strictEqual(handler.force("primary"), false, "returns false after destroy()");
	},
);

QUnit.test(
	"cancel() drops pending timer, render delegate, stack, and trace without blurring document.activeElement",
	function (this: FakeClockContext & sinon.SinonSandbox, assert: Assert) {
		const info = this.stub(Log, "info");
		const viewHost = document.createElement("div");
		const activeInput = document.createElement("input");
		viewHost.appendChild(activeInput);
		document.body.appendChild(viewHost);
		const el1 = makeMockElement("el1");
		let capturedDelegate: RenderDelegate | undefined;
		const deferredEl = makeMockElement("deferred", {
			focusable: false,
			captureDelegate: (d) => {
				capturedDelegate = d;
			},
		});
		const handler = new FocusHandler(
			asView({
				byId: (id) => (id === "el1" ? el1 : id === "deferred" ? deferredEl : undefined),
				getDomRef: () => viewHost,
			}),
		);
		try {
			activeInput.focus();
			assert.strictEqual(
				document.activeElement,
				activeInput,
				"input holds focus inside view",
			);

			// Pending timer + trace
			handler.set("el1", { delay: 500 });
			assert.deepEqual(handler.trace(true), ["el1"], "el1 queued");
			handler.cancel();
			assert.deepEqual(handler.trace(false), [], "stack cleared by cancel()");
			this.clock.tick(1000);
			assert.ok(el1.applyFocusInfo.notCalled, "pending timer cancelled");
			assert.ok(info.notCalled, "pending trace log cancelled");
			assert.strictEqual(
				document.activeElement,
				activeInput,
				"cancel() does not blur activeElement inside view",
			);

			// Pending render delegate
			handler.set("deferred");
			this.clock.tick(0);
			assert.ok(capturedDelegate, "render delegate attached");
			handler.cancel();
			assert.ok(
				(deferredEl.removeEventDelegate as sinon.SinonSpy).calledOnceWithExactly(
					capturedDelegate,
				),
				"render delegate removed by cancel()",
			);
			assert.strictEqual(
				document.activeElement,
				activeInput,
				"activeElement still untouched after cancelling render delegate",
			);
		} finally {
			handler.destroy();
			viewHost.remove();
		}
	},
);
