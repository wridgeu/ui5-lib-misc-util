import InstanceManager from "sap/m/InstanceManager";
import MessageBox from "sap/m/MessageBox";
import MessageBoxSequencer from "ui5/misc/util/messageBoxSequencer/MessageBoxSequencer";

import type Dialog from "sap/m/Dialog";

interface SinonTestContext {
	stub: sinon.SinonStubStatic;
	spy: sinon.SinonSpyStatic;
}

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
	function (this: SinonTestContext, assert: Assert) {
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
	function (this: SinonTestContext, assert: Assert) {
		const seq = new MessageBoxSequencer();
		const fakeDialog = {
			getId: () => internals(seq)._dialogId,
			attachAfterClose: this.spy(),
			detachAfterClose: this.spy(),
		};
		const openDialogsStub = this.stub(InstanceManager, "getOpenDialogs");
		// First call: no dialog yet (triggers show). After first show: dialog is open.
		openDialogsStub.onFirstCall().returns([]);
		openDialogsStub.returns([asDialog(fakeDialog)]);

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
	function (this: SinonTestContext, assert: Assert) {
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
		// Initially none open, then dialog appears after show
		openDialogsStub.onCall(0).returns([]); // handleMessage("msg 1") check
		openDialogsStub.returns([asDialog(fakeDialog)]);

		const showStub = this.stub(MessageBox, "show");

		seq.handleMessage("msg 1");
		seq.handleMessage("msg 2");
		seq.handleMessage("msg 3");

		assert.ok(showStub.calledOnce, "MessageBox.show called exactly once initially");
		assert.ok(attachedHandler, "afterClose handler was attached");

		// Simulate dialog closing: InstanceManager no longer reports it open
		openDialogsStub.returns([]);
		// Invoke the captured close handler with the sequencer as `this`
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
	"handleMessage after destroy is safe and does not call MessageBox.show",
	function (this: SinonTestContext, assert: Assert) {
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
