import Log from "sap/base/Log";
import Dialog from "sap/m/Dialog";
import InstanceManager from "sap/m/InstanceManager";
import MessageBox from "sap/m/MessageBox";
import Element from "sap/ui/core/Element";
import MessageBoxSequencer, {
	type MessageBoxSequencerOptions,
} from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

// ---------------------------------------------------------------------
// Test-internal typed mock shapes and accessors.
// ---------------------------------------------------------------------

interface QueuedMessage {
	message: string;
	options?: object;
}

interface MessageBoxSequencerInternals {
	_dialogId: string;
	_messageQueue: QueuedMessage[];
	_destroyed: boolean;
	_afterCloseHandler(): void;
}

const internals = (s: InstanceType<typeof MessageBoxSequencer>): MessageBoxSequencerInternals =>
	s as unknown as MessageBoxSequencerInternals;

interface MockDialog {
	getId(): string;
	attachAfterClose: sinon.SinonSpy | ((fn: () => void, listener: object) => void);
	detachAfterClose: sinon.SinonSpy;
	close?: sinon.SinonSpy;
	isDestroyed: () => boolean;
}

const asDialog = (d: MockDialog) => d as unknown as Dialog;

// ============================================================
// Module: MessageBoxSequencer
// ============================================================
QUnit.module("MessageBoxSequencer");

QUnit.test("creates unique dialog ID per instance", (assert: Assert) => {
	const seq1 = new MessageBoxSequencer();
	const seq2 = new MessageBoxSequencer();

	const id1 = internals(seq1)._dialogId;
	const id2 = internals(seq2)._dialogId;

	assert.ok(id1.startsWith("__MessageBoxSequencer-"), "ID has correct prefix");
	assert.notStrictEqual(id1, id2, "IDs are unique across instances");

	seq1.destroy();
	seq2.destroy();
});

QUnit.test("destroy clears queue", (assert: Assert) => {
	const seq = new MessageBoxSequencer();
	internals(seq)._messageQueue = [{ message: "msg1" }, { message: "msg2" }];

	seq.destroy();

	assert.strictEqual(internals(seq)._messageQueue.length, 0, "Queue cleared on destroy");
});

// ============================================================
// Module: MessageBoxSequencer - handleMessage
// ============================================================
QUnit.module("MessageBoxSequencer - handleMessage");

QUnit.test(
	"handleMessage displays message immediately when no dialog open",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		// No dialog currently belongs to this sequencer
		this.stub(InstanceManager, "getOpenDialogs").returns([]);

		const seq = new MessageBoxSequencer();
		seq.handleMessage("first message");

		assert.ok(showStub.calledOnce, "MessageBox.show called once");
		assert.strictEqual(
			showStub.firstCall.args[0],
			"first message",
			"Called with the correct message",
		);
		const passedOptions = showStub.firstCall.args[1] as { id: string };
		assert.strictEqual(
			passedOptions.id,
			internals(seq)._dialogId,
			"Dialog ID forwarded to MessageBox.show",
		);
		assert.strictEqual(
			internals(seq)._messageQueue.length,
			0,
			"Queue is empty (message is active, not queued)",
		);

		seq.destroy();
	},
);

QUnit.test(
	"handleMessage queues subsequent messages in FIFO order when dialog is open",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		// _showAndAttach queries InstanceManager once after MessageBox.show
		// to find the just-created dialog and cache it in _currentDialog.
		// All subsequent handleMessage calls short-circuit on the cached
		// reference and never query the registry again, so a single stub
		// return is enough for the whole test.
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);

		const showStub = this.stub(MessageBox, "show");

		seq.handleMessage("msg 1");
		seq.handleMessage("msg 2");
		seq.handleMessage("msg 3");

		assert.ok(showStub.calledOnce, "MessageBox.show called exactly once");
		assert.strictEqual(showStub.firstCall.args[0], "msg 1", "First message passed to show");
		assert.strictEqual(internals(seq)._messageQueue.length, 2, "Two messages are queued");
		assert.strictEqual(
			internals(seq)._messageQueue[0].message,
			"msg 2",
			"First queued message is msg 2",
		);
		assert.strictEqual(
			internals(seq)._messageQueue[1].message,
			"msg 3",
			"Second queued message is msg 3",
		);

		seq.destroy();
	},
);

QUnit.test(
	"a throwing consumer onClose is contained so MessageBox can still destroy the dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		const showStub = this.stub(MessageBox, "show");
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);

		seq.handleMessage("boom", {
			onClose: () => {
				throw new Error("consumer boom");
			},
		});

		const passed = showStub.firstCall.args[1] as { onClose: (action: string) => void };
		let threw = false;
		try {
			passed.onClose("OK");
		} catch {
			threw = true;
		}
		assert.strictEqual(threw, false, "wrapped onClose swallows the consumer's throw");

		seq.destroy();
	},
);

QUnit.test(
	"afterCloseHandler advances to next queued message",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		let attachedHandler: (() => void) | undefined;
		let attachedListener: object | undefined;
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: (fn: () => void, listener: object) => {
				attachedHandler = fn;
				attachedListener = listener;
			},
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};

		const openDialogsStub = this.stub(InstanceManager, "getOpenDialogs");
		// msg 1's _showAndAttach finds the fake dialog and attaches. msg 2
		// and msg 3 short-circuit on the cached _currentDialog and queue
		// without touching the stub again.
		openDialogsStub.returns([asDialog(fakeDialog)]);

		const showStub = this.stub(MessageBox, "show");

		seq.handleMessage("msg 1");
		seq.handleMessage("msg 2");
		seq.handleMessage("msg 3");

		assert.ok(showStub.calledOnce, "MessageBox.show called exactly once initially");
		assert.ok(attachedHandler, "afterClose handler was attached");

		// Simulate dialog closing and msg 2 opening its own dialog in InstanceManager.
		const secondFakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		openDialogsStub.returns([asDialog(secondFakeDialog)]);
		attachedHandler?.call(attachedListener);

		assert.ok(showStub.calledTwice, "MessageBox.show called again for next message");
		assert.strictEqual(showStub.secondCall.args[0], "msg 2", "Second call used msg 2 (FIFO)");
		assert.strictEqual(
			internals(seq)._messageQueue.length,
			1,
			"One message still queued (msg 3)",
		);
		assert.strictEqual(
			internals(seq)._messageQueue[0].message,
			"msg 3",
			"msg 3 remains queued",
		);

		seq.destroy();
	},
);

QUnit.test(
	"afterCloseHandler dequeues next message while InstanceManager still reports the closing dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Locks in the listener-order-independent dequeue invariant:
		// _afterCloseHandler must show msg 2 even if InstanceManager
		// still reports the just-closed dialog.
		const seq = new MessageBoxSequencer();
		let attachedHandler: (() => void) | undefined;
		let attachedListener: object | undefined;
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: (fn: () => void, listener: object) => {
				attachedHandler = fn;
				attachedListener = listener;
			},
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};

		const openDialogsStub = this.stub(InstanceManager, "getOpenDialogs");
		openDialogsStub.returns([asDialog(fakeDialog)]);

		const showStub = this.stub(MessageBox, "show");

		seq.handleMessage("msg 1");
		seq.handleMessage("msg 2");

		assert.ok(showStub.calledOnce, "msg 1 shown on the first call");
		assert.strictEqual(
			internals(seq)._messageQueue.length,
			1,
			"msg 2 is queued because _currentDialog is set after msg 1",
		);
		assert.ok(attachedHandler, "afterClose handler attached to the cached dialog");

		// Simulate sap.m running our listener while InstanceManager is
		// still reporting the (about to be destroyed) dialog as open.
		// _afterCloseHandler must dequeue msg 2 and show it regardless,
		// because it consults only _currentDialog (which it just cleared)
		// and never queries the registry itself.
		attachedHandler?.call(attachedListener);

		assert.ok(
			showStub.calledTwice,
			"msg 2 shown despite InstanceManager still reporting the closing dialog",
		);
		assert.strictEqual(
			showStub.secondCall.args[0],
			"msg 2",
			"Second show uses msg 2 (FIFO preserved)",
		);
		assert.strictEqual(
			internals(seq)._messageQueue.length,
			0,
			"Queue is drained after the dequeue",
		);

		seq.destroy();
	},
);

QUnit.test(
	"handleMessage after destroy is a no-op and does not call MessageBox.show",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Locks in the invariant: a late caller (resolved promise,
		// delayed timer, cross-app intent firing after Component.exit) must
		// not be able to pop a stray dialog from a torn-down sequencer.
		const showStub = this.stub(MessageBox, "show");
		this.stub(InstanceManager, "getOpenDialogs").returns([]);

		const seq = new MessageBoxSequencer();
		seq.destroy();

		assert.strictEqual(internals(seq)._destroyed, true, "destroyed flag set after destroy()");

		seq.handleMessage("late message");
		assert.ok(
			showStub.notCalled,
			"handleMessage on a destroyed sequencer does not call MessageBox.show",
		);
		assert.strictEqual(
			internals(seq)._messageQueue.length,
			0,
			"Queue is not appended to on a destroyed sequencer",
		);

		internals(seq)._afterCloseHandler();
		assert.ok(
			showStub.notCalled,
			"No MessageBox.show triggered by afterCloseHandler on destroyed sequencer",
		);
	},
);

QUnit.test(
	"destroy closes the in-flight dialog and detaches the afterClose listener",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Locks in the invariant: an FLP app close (Component.exit
		// calling destroy) must not strand the active sequencer dialog on
		// screen for the next app to inherit. The detach must happen before
		// close so MessageBox's own onclose still destroys the dialog while
		// our afterClose listener no longer sees the close event.
		const seq = new MessageBoxSequencer();
		const closeSpy = this.spy();
		const detachSpy = this.spy();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: detachSpy,
			close: closeSpy,
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		this.stub(MessageBox, "show");

		seq.handleMessage("active");
		seq.handleMessage("queued behind active");

		assert.strictEqual(
			internals(seq)._messageQueue.length,
			1,
			"second message is queued behind the active dialog",
		);

		seq.destroy();

		assert.ok(detachSpy.calledOnce, "afterClose listener detached on destroy");
		assert.ok(closeSpy.calledOnce, "in-flight dialog closed on destroy");
		assert.ok(
			detachSpy.calledBefore(closeSpy),
			"detach runs before close so afterClose does not dequeue into a destroyed sequencer",
		);
		assert.strictEqual(internals(seq)._messageQueue.length, 0, "queue is cleared on destroy");
		assert.strictEqual(internals(seq)._destroyed, true, "destroyed flag set");
	},
);

QUnit.test(
	"destroy settles active options.onClose once with null and suppresses late dialog callback",
	function (this: sinon.SinonSandbox, assert: Assert) {
		let capturedOnClose: ((action: string | null) => void) | undefined;
		this.stub(MessageBox, "show").callsFake((_msg, opts) => {
			capturedOnClose = opts?.onClose as ((action: string | null) => void) | undefined;
		});

		const onCloseSpy = this.spy();
		const seq = new MessageBoxSequencer();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		seq.handleMessage("active", { onClose: onCloseSpy });
		seq.destroy();

		assert.deepEqual(onCloseSpy.args, [[null]], "destroy() settles active onClose with null");
		capturedOnClose?.("OK");
		assert.strictEqual(
			onCloseSpy.callCount,
			1,
			"late dialog onClose after destroy() is suppressed",
		);
	},
);

// ============================================================
// Module: MessageBoxSequencer - getQueueDepth / clear
// ============================================================
QUnit.module("MessageBoxSequencer - getQueueDepth / clear");

QUnit.test(
	"getQueueDepth reports zero on a fresh sequencer and excludes the active dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		this.stub(MessageBox, "show");

		assert.strictEqual(seq.getQueueDepth(), 0, "Fresh sequencer reports depth 0");

		seq.handleMessage("active");
		assert.strictEqual(
			seq.getQueueDepth(),
			0,
			"Depth stays 0 when the only message is the active dialog (queue excludes it)",
		);

		seq.handleMessage("queued 1");
		seq.handleMessage("queued 2");
		assert.strictEqual(seq.getQueueDepth(), 2, "Depth reflects queued messages");

		seq.destroy();
	},
);

QUnit.test(
	"clear drops queued messages without closing the active dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		const closeSpy = this.spy();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: closeSpy,
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		this.stub(MessageBox, "show");

		seq.handleMessage("active");
		seq.handleMessage("queued 1");
		seq.handleMessage("queued 2");
		assert.strictEqual(seq.getQueueDepth(), 2, "Two messages queued before clear");

		seq.clear();

		assert.strictEqual(seq.getQueueDepth(), 0, "Queue drained by clear()");
		assert.ok(closeSpy.notCalled, "clear() does NOT close the active dialog");
		assert.strictEqual(
			internals(seq)._destroyed,
			false,
			"clear() does NOT mark the sequencer destroyed",
		);

		// Sequencer is still usable after clear: a fresh enqueue lands in the queue.
		seq.handleMessage("after-clear");
		assert.strictEqual(
			seq.getQueueDepth(),
			1,
			"Sequencer continues to accept messages after clear()",
		);

		seq.destroy();
	},
);

// ============================================================
// Module: MessageBoxSequencer - integration with real sap.m
// ============================================================
// This module intentionally does NOT stub sap.m.MessageBox or
// sap.m.InstanceManager. It exercises the full runtime path: real
// dialog creation, real popup animation, real afterClose sequencing.
// The purpose is to lock in the contract with sap.m 1.127 so a future
// sap.m change that alters listener order, destroy timing, or the
// synchronous-registration invariant would fail here loudly instead
// of silently breaking the sequencer in production.
//
// The unit tests above verify the sequencer's internal control flow
// in isolation; this test verifies that the assumptions the unit
// tests rely on (synchronous InstanceManager registration after
// MessageBox.show returns, FIFO afterClose listener ordering with
// sap.m's internal onclose running first, dialog destroy releasing
// the id before our handler fires) still hold against the real
// framework code.
QUnit.module("MessageBoxSequencer - integration with real sap.m");

QUnit.test(
	"real sap.m dialogs sequence correctly across close/open cycles",
	async (assert: Assert) => {
		const seq = new MessageBoxSequencer();
		const dialogId = internals(seq)._dialogId;

		const openNow = (): Dialog | undefined =>
			(InstanceManager.getOpenDialogs() as Dialog[]).find((d) => d.getId() === dialogId);

		// Close the currently-open sequencer dialog and wait for the
		// entire afterClose chain to run. Our afterClose listener is
		// attached LAST (after sap.m.MessageBox's onclose, which
		// destroys the dialog, and after the sequencer's own
		// _afterCloseHandler, which dequeues and shows the next
		// message), so by the time the test helper's resolve fires,
		// the next message's dialog is already open in InstanceManager.
		//
		// A trailing `setTimeout(resolve, 0)` lets the afterClose
		// firing loop finish iterating over its listener slice before
		// the test continues to the next assertion.
		const closeCurrentAndWait = async (): Promise<void> => {
			const dialog = openNow();
			if (!dialog) throw new Error("closeCurrentAndWait: no sequencer dialog open");
			return new Promise<void>((resolve) => {
				dialog.attachAfterClose(() => {
					setTimeout(resolve, 0);
				});
				dialog.close();
			});
		};

		try {
			seq.handleMessage("msg 1");
			seq.handleMessage("msg 2");
			seq.handleMessage("msg 3");

			// Pins the synchronous-registration invariant: the sequencer caches
			// `_currentDialog` from `InstanceManager.getOpenDialogs()` at the
			// next line after `MessageBox.show()` returns. If `MessageBox.show`
			// ever defers the InstanceManager registration (a 1.127 contract
			// the sequencer relies on), this assertion fails immediately
			// instead of leaving the regression latent in production. Do not
			// relax to a polled / awaited check.
			assert.ok(openNow(), "msg 1 dialog is open after handleMessage('msg 1')");
			assert.strictEqual(
				internals(seq)._messageQueue.length,
				2,
				"msg 2 and msg 3 are queued behind the open dialog",
			);

			await closeCurrentAndWait();

			assert.ok(
				openNow(),
				"msg 2 dialog is open after closing msg 1 (real afterClose chain dequeued and showed it)",
			);
			assert.strictEqual(
				internals(seq)._messageQueue.length,
				1,
				"only msg 3 remains queued after msg 2 is shown",
			);

			await closeCurrentAndWait();

			assert.ok(openNow(), "msg 3 dialog is open after closing msg 2");
			assert.strictEqual(
				internals(seq)._messageQueue.length,
				0,
				"queue drained once msg 3 is shown",
			);

			await closeCurrentAndWait();

			assert.notOk(openNow(), "no sequencer dialog open after closing msg 3");
			assert.strictEqual(
				internals(seq)._messageQueue.length,
				0,
				"queue remains empty after the last message closes",
			);
		} finally {
			seq.destroy();
			// Safety net: close any sequencer-scoped dialog still open
			// (e.g. if an assertion above threw mid-sequence) so the
			// next test starts from a clean slate.
			for (const d of InstanceManager.getOpenDialogs() as Dialog[]) {
				if (d.getId() === dialogId) d.close();
			}
		}
	},
);

QUnit.test(
	"handleMessage() returns a Promise settling on close, clear(), destroy(), and post-destroy",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		const showStub = this.stub(MessageBox, "show");

		const pActive = seq.handleMessage("active");
		const clearClose = this.spy();
		const pCleared = seq.handleMessage("dropped by clear", { onClose: clearClose });

		seq.clear();
		assert.strictEqual(await pCleared, null, "clear() settles queued Promise with null");
		assert.deepEqual(clearClose.args, [[null]], "clear() invokes queued onClose with null");

		const destroyQueuedClose = this.spy();
		const pDestroyedQueued = seq.handleMessage("dropped by destroy", {
			onClose: destroyQueuedClose,
		});
		seq.destroy();

		assert.strictEqual(await pActive, null, "destroy() settles active Promise with null");
		assert.strictEqual(
			await pDestroyedQueued,
			null,
			"destroy() settles queued Promise with null",
		);
		assert.deepEqual(
			destroyQueuedClose.args,
			[[null]],
			"destroy() invokes queued onClose with null",
		);
		assert.strictEqual(
			await seq.handleMessage("after destroy"),
			null,
			"handleMessage() after destroy() resolves with null",
		);

		// Normal action resolution on a fresh sequencer.
		const seq2 = new MessageBoxSequencer();
		const fakeDialog2 = {
			getId: () => internals(seq2)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		(InstanceManager.getOpenDialogs as sinon.SinonStub).returns([asDialog(fakeDialog2)]);
		const pOk = seq2.handleMessage("choose");
		const opts = showStub.lastCall.args[1] as { onClose: (a: string | null) => void };
		opts.onClose("OK");
		assert.strictEqual(await pOk, "OK", "resolves with the selected MessageBox action");
		seq2.destroy();
	},
);

QUnit.test(
	"synchronous MessageBox.show throw settles the failed entry with null and drains the queue",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Log, "error");
		const seq = new MessageBoxSequencer();
		const showStub = this.stub(MessageBox, "show");
		let capturedSecondOnClose: ((a: string | null) => void) | undefined;
		showStub.onFirstCall().throws(new Error("boom"));
		showStub.onSecondCall().callsFake((_msg, opts) => {
			capturedSecondOnClose = opts?.onClose as ((a: string | null) => void) | undefined;
		});
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);

		const firstClose = this.spy();
		const pFirst = seq.handleMessage("bad", { onClose: firstClose });
		assert.strictEqual(await pFirst, null, "failed entry Promise settles with null");
		assert.deepEqual(firstClose.args, [[null]], "failed entry onClose invoked with null");

		// Queue is not stalled: next message displays normally.
		const pSecond = seq.handleMessage("good");
		assert.strictEqual(showStub.callCount, 2, "next message opens after sync throw");
		capturedSecondOnClose?.("OK");
		assert.strictEqual(await pSecond, "OK", "subsequent message resolves normally");
		seq.destroy();
	},
);

QUnit.test(
	"destroy() skips detachAfterClose and close() when active dialog is already destroyed",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		const closeSpy = this.spy();
		const detachSpy = this.spy();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: detachSpy,
			close: closeSpy,
			isDestroyed: () => true,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		this.stub(MessageBox, "show");

		seq.handleMessage("active");
		seq.destroy();

		assert.ok(detachSpy.notCalled, "detachAfterClose skipped on already-destroyed dialog");
		assert.ok(closeSpy.notCalled, "close skipped on already-destroyed dialog");
	},
);

QUnit.test(
	"afterClose drain preserves FIFO order when a failing show's onClose queues a new message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Log, "error");
		const seq = new MessageBoxSequencer();
		let afterCloseCb: (() => void) | undefined;
		let afterCloseListener: object | undefined;
		const makeDialog = () => ({
			getId: () => internals(seq)._dialogId,
			attachAfterClose: (fn: () => void, listener: object) => {
				afterCloseCb = fn;
				afterCloseListener = listener;
			},
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		});
		const openDialogsStub = this.stub(InstanceManager, "getOpenDialogs");
		const showStub = this.stub(MessageBox, "show");

		const shownOrder: string[] = [];
		const onCloseByMsg = new Map<string, (action: string | null) => void>();
		showStub.callsFake((msg, opts) => {
			shownOrder.push(String(msg));
			if (msg === "B") throw new Error("B failed to show");
			const onClose = opts?.onClose as ((a: string | null) => void) | undefined;
			if (onClose) onCloseByMsg.set(String(msg), onClose);
		});

		// A is active; B and C are queued behind A.
		openDialogsStub.returns([asDialog(makeDialog())]);
		const pA = seq.handleMessage("A");
		let pD: Promise<string | null> | undefined;
		const pB = seq.handleMessage("B", {
			onClose: () => {
				// Re-entrantly queue D when B fails and settles with null; must wait behind C (FIFO).
				pD = seq.handleMessage("D");
			},
		});
		const pC = seq.handleMessage("C");

		// Close A -> afterClose dequeues B -> B throws -> B's onClose queues D -> C shows next!
		onCloseByMsg.get("A")?.("OK");
		afterCloseCb?.call(afterCloseListener);

		assert.strictEqual(await pA, "OK", "A resolved");
		assert.strictEqual(await pB, null, "failing B settled with null");
		assert.deepEqual(shownOrder, ["A", "B", "C"], "C shows before re-entrant D (FIFO)");
		assert.strictEqual(seq.getQueueDepth(), 1, "D remains queued behind C");

		// Closing C drains D next.
		onCloseByMsg.get("C")?.("NO");
		afterCloseCb?.call(afterCloseListener);
		assert.strictEqual(await pC, "NO", "C resolved before D");
		assert.deepEqual(shownOrder, ["A", "B", "C", "D"], "D shows after C closes");

		onCloseByMsg.get("D")?.("YES");
		assert.strictEqual(await pD, "YES", "re-entrant D resolved");

		seq.destroy();
	},
);

QUnit.test(
	"throw inside Dialog.prototype.open destroys leftover dialog so the next handleMessage succeeds",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Log, "error");
		const seq = new MessageBoxSequencer();
		const openStub = this.stub(Dialog.prototype, "open");
		openStub.onFirstCall().throws(new Error("open failed"));
		openStub.callThrough();

		const pFirst = seq.handleMessage("first");
		assert.strictEqual(await pFirst, null, "failing open settles with null");
		assert.strictEqual(
			Element.getElementById(internals(seq)._dialogId),
			undefined,
			"leftover dialog with scoped _dialogId was destroyed",
		);

		const pSecond = seq.handleMessage("second");
		const reopened = Element.getElementById(internals(seq)._dialogId) as Dialog | undefined;
		assert.ok(
			reopened,
			"second handleMessage creates and opens a dialog with the same scoped ID",
		);
		seq.destroy();
		assert.strictEqual(await pSecond, null, "destroy settles the reopened message");
	},
);

QUnit.module("MessageBoxSequencer - P0 correctness regressions");

QUnit.test(
	"externally destroyed active dialog settles dangling entry and does not deadlock queue",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		let firstDestroyed = false;
		const firstDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => firstDestroyed,
		};
		const secondDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		const openDialogsStub = this.stub(InstanceManager, "getOpenDialogs");
		openDialogsStub.onFirstCall().returns([asDialog(firstDialog)]);
		openDialogsStub.returns([asDialog(secondDialog)]);
		const showStub = this.stub(MessageBox, "show");

		const firstClose = this.spy();
		const p1 = seq.handleMessage("msg 1", { onClose: firstClose });
		const p2 = seq.handleMessage("msg 2");

		// Simulate dependentOn destroying the active dialog without firing afterClose.
		firstDestroyed = true;

		const p3 = seq.handleMessage("msg 3");

		assert.strictEqual(await p1, null, "dangling active entry settled with null");
		assert.deepEqual(firstClose.args, [[null]], "dangling active onClose invoked with null");
		assert.strictEqual(showStub.callCount, 2, "next message shown instead of deadlocking");
		assert.strictEqual(
			showStub.secondCall.args[0],
			"msg 2",
			"FIFO preserved: msg 2 shows before msg 3",
		);
		assert.strictEqual(seq.getQueueDepth(), 1, "msg 3 remains queued behind msg 2");

		seq.destroy();
		assert.strictEqual(await p2, null, "msg 2 settled on destroy");
		assert.strictEqual(await p3, null, "msg 3 settled on destroy");
	},
);

QUnit.test(
	"handleMessage shallow-copies options on enqueue so caller mutations do not affect queued messages",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		let afterCloseCb: (() => void) | undefined;
		let afterCloseListener: object | undefined;
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: (fn: () => void, listener: object) => {
				afterCloseCb = fn;
				afterCloseListener = listener;
			},
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		const showStub = this.stub(MessageBox, "show");

		seq.handleMessage("msg 1");
		const opts = { title: "Original Title" };
		seq.handleMessage("msg 2", opts);
		opts.title = "Mutated Title";

		afterCloseCb?.call(afterCloseListener);

		assert.strictEqual(
			(showStub.secondCall.args[1] as { title?: string }).title,
			"Original Title",
			"queued message used the shallow-copied title, not the post-enqueue mutation",
		);
		seq.destroy();
	},
);

QUnit.test(
	"async options.onClose Promise rejection is caught and logged via Log.error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logErrorStub = this.stub(Log, "error");
		const seq = new MessageBoxSequencer();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		const showStub = this.stub(MessageBox, "show");

		const p = seq.handleMessage("async onClose", {
			onClose: () => Promise.reject(new Error("async onClose boom")) as unknown as void,
		});
		const passed = showStub.firstCall.args[1] as { onClose: (a: string | null) => void };
		passed.onClose("OK");

		assert.strictEqual(await p, "OK", "handleMessage promise still resolves with action");
		await Promise.resolve();
		await Promise.resolve();

		assert.ok(
			logErrorStub
				.getCalls()
				.some(
					(c) =>
						String(c.args[0]).includes("onClose rejected") &&
						String(c.args[1]).includes("async onClose boom"),
				),
			"async onClose rejection logged via Log.error",
		);
		seq.destroy();
	},
);

QUnit.test(
	"missing dialog after MessageBox.show logs a warning, settles entry with null, and drains next queued message",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const logWarnStub = this.stub(Log, "warning");
		const seq = new MessageBoxSequencer();
		let afterCloseCb: (() => void) | undefined;
		let afterCloseListener: object | undefined;
		const makeDialog = () => ({
			getId: () => internals(seq)._dialogId,
			attachAfterClose: (fn: () => void, listener: object) => {
				afterCloseCb = fn;
				afterCloseListener = listener;
			},
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => false,
		});

		const openDialogsStub = this.stub(InstanceManager, "getOpenDialogs");
		// Call 1 (msg 1): opens normally. Call 2 (msg 2): missing dialog -> returns []. Call 3 (msg 3): opens normally.
		openDialogsStub.onCall(0).returns([asDialog(makeDialog())]);
		openDialogsStub.onCall(1).returns([]);
		openDialogsStub.onCall(2).returns([asDialog(makeDialog())]);
		const showStub = this.stub(MessageBox, "show");

		const p1 = seq.handleMessage("msg 1");
		const p2 = seq.handleMessage("msg 2");
		const p3 = seq.handleMessage("msg 3");

		// Close msg 1 -> tries msg 2 (no dialog found -> warns, settles p2 with null, drains msg 3).
		(showStub.firstCall.args[1] as { onClose: (a: string | null) => void }).onClose("OK");
		afterCloseCb?.call(afterCloseListener);

		assert.strictEqual(await p1, "OK", "msg 1 resolved");
		assert.strictEqual(await p2, null, "msg 2 settled with null when dialog was missing");
		assert.ok(
			logWarnStub
				.getCalls()
				.some((c) => String(c.args[0]).includes("did not register an open dialog")),
			"warning logged for missing dialog",
		);
		assert.strictEqual(showStub.callCount, 3, "queue drained directly to msg 3");
		assert.strictEqual(showStub.thirdCall.args[0], "msg 3", "msg 3 displayed");

		seq.destroy();
		assert.strictEqual(await p3, null, "msg 3 settled on destroy");
	},
);

QUnit.module("MessageBoxSequencer - isOpen / isDestroyed");

QUnit.test(
	"isOpen reflects live dialog state and isDestroyed reflects teardown",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const seq = new MessageBoxSequencer();
		let destroyed = false;
		let afterCloseCb: (() => void) | undefined;
		let afterCloseListener: object | undefined;
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: (fn: () => void, listener: object) => {
				afterCloseCb = fn;
				afterCloseListener = listener;
			},
			detachAfterClose: this.spy(),
			close: this.spy(),
			isDestroyed: () => destroyed,
		};
		this.stub(InstanceManager, "getOpenDialogs").returns([asDialog(fakeDialog)]);
		this.stub(MessageBox, "show").callsFake(() => {
			destroyed = false;
		});

		assert.strictEqual(seq.isOpen(), false, "isOpen is false before any message is shown");
		assert.strictEqual(seq.isDestroyed(), false, "isDestroyed is false before destroy()");

		const opts: MessageBoxSequencerOptions = { title: "Info" };
		seq.handleMessage("hello", opts);
		assert.strictEqual(seq.isOpen(), true, "isOpen is true while dialog is live");

		// External destruction of dialog makes isOpen() false immediately.
		destroyed = true;
		assert.strictEqual(
			seq.isOpen(),
			false,
			"isOpen is false when dialog is externally destroyed",
		);

		// Re-open with a fresh live dialog, then close normally via afterClose.
		seq.handleMessage("again");
		assert.strictEqual(seq.isOpen(), true, "isOpen is true after re-opening");
		afterCloseCb?.call(afterCloseListener);
		assert.strictEqual(
			seq.isOpen(),
			false,
			"isOpen is false after afterClose with empty queue",
		);

		seq.destroy();
		assert.strictEqual(seq.isOpen(), false, "isOpen is false after destroy()");
		assert.strictEqual(seq.isDestroyed(), true, "isDestroyed is true after destroy()");
	},
);
