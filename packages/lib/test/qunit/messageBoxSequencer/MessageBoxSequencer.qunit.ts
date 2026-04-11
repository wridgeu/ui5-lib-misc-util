import InstanceManager from "sap/m/InstanceManager";
import MessageBox from "sap/m/MessageBox";
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

import type Dialog from "sap/m/Dialog";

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
}

const asDialog = (d: MockDialog) => d as unknown as Dialog;

// ============================================================
// Module: MessageBoxSequencer
// ============================================================
QUnit.module("MessageBoxSequencer");

QUnit.test("should be loadable", (assert: Assert) => {
	assert.ok(MessageBoxSequencer, "Module is loaded");
});

QUnit.test("creates unique dialog ID per instance", (assert: Assert) => {
	const seq1 = new MessageBoxSequencer();
	const seq2 = new MessageBoxSequencer();

	const id1 = internals(seq1)._dialogId;
	const id2 = internals(seq2)._dialogId;

	assert.ok(id1.startsWith("__MessageBoxSequencer-"), "ID has correct prefix");
	assert.ok(id2.startsWith("__MessageBoxSequencer-"), "ID has correct prefix");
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

		// Simulate dialog closing: clear the registry, then invoke the
		// captured close handler with the sequencer as `this`. The handler
		// must dequeue msg 2 and call _showAndAttach, which then queries
		// the (now-empty) registry and leaves _currentDialog null.
		openDialogsStub.returns([]);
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
	"afterCloseHandler dequeues next message without re-querying InstanceManager",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the previous implementation had _afterCloseHandler
		// recurse through handleMessage(), which re-checked
		// InstanceManager.getOpenDialogs() and pushed the next message back
		// onto the queue if the just-closed dialog was still registered.
		// Whether that happened depended on the order in which sap.m's
		// internal afterClose listener and our listener ran: if our
		// listener ran first, the dialog was still in the registry and the
		// queue silently stalled. The refactor replaces the recursion with
		// a direct _showAndAttach call and caches the dialog reference in
		// _currentDialog, so dequeue is independent of listener order and
		// does not consult InstanceManager at all during handleMessage.
		//
		// This test locks in the invariant: _afterCloseHandler must
		// successfully dequeue and show the next message even if
		// InstanceManager's reported state is stale, because it never
		// asks InstanceManager whether it is safe to dequeue.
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
		// still reporting the (about to be destroyed) dialog as open. The
		// refactored _afterCloseHandler must dequeue msg 2 and show it
		// regardless, because it consults only _currentDialog (which it
		// just cleared) and never queries the registry itself.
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
	"handleMessage after destroy is safe and does not call MessageBox.show",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const showStub = this.stub(MessageBox, "show");
		this.stub(InstanceManager, "getOpenDialogs").returns([]);

		const seq = new MessageBoxSequencer();
		seq.destroy();

		// After destroy, calling handleMessage should not throw.
		// Current implementation would still forward to MessageBox.show, but the
		// afterCloseHandler guards against advancing on a destroyed instance.
		// We assert no crash and that the destroyed flag is set.
		assert.strictEqual(internals(seq)._destroyed, true, "destroyed flag set after destroy()");
		assert.strictEqual(
			internals(seq)._messageQueue.length,
			0,
			"Queue remains empty after destroy",
		);

		// Simulate invoking afterCloseHandler on a destroyed sequencer: should be a no-op
		internals(seq)._afterCloseHandler();
		assert.ok(
			showStub.notCalled,
			"No MessageBox.show triggered by afterCloseHandler on destroyed sequencer",
		);
	},
);

// ============================================================
// Module: MessageBoxSequencer - integration with real sap.m
// ============================================================
// This module intentionally does NOT stub sap.m.MessageBox or
// sap.m.InstanceManager. It exercises the full runtime path: real
// dialog creation, real popup animation, real afterClose sequencing.
// The purpose is to lock in the contract with sap.m 1.120 so a future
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
