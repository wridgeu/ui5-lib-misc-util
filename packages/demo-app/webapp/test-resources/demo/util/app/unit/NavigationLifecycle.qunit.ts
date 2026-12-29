import NavContainer from "sap/m/NavContainer";
import Page from "sap/m/Page";
import XMLView from "sap/ui/core/mvc/XMLView";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import Actions from "demo/util/app/controller/Actions.controller";
import Dialog from "demo/util/app/controller/Dialog.controller";
import DialogProgrammatic from "demo/util/app/controller/DialogProgrammatic.controller";
import Focus from "demo/util/app/controller/Focus.controller";
import MessageBoxSequencer from "demo/util/app/controller/MessageBoxSequencer.controller";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

QUnit.module("Navigation with cached demo views");

async function fixture(
	sandbox: sinon.SinonSandbox,
	controller: Actions | Dialog | DialogProgrammatic | Focus | MessageBoxSequencer,
) {
	const view = await XMLView.create({
		definition:
			'<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><Input id="input4"/><Input id="busyInput"/></mvc:View>',
	});
	const destination = new Page();
	const nav = new NavContainer({ pages: [view, destination] });
	const sequencer = {
		handleMessage: sandbox.stub(),
		clear: sandbox.stub(),
		getQueueDepth: () => 0,
	};
	const handle = {
		on: sandbox.stub().returnsThis(),
		once: sandbox.stub().returns(new Promise(() => undefined)),
		close: sandbox.stub(),
		destroy: sandbox.stub(),
	};
	let lastOpenOptions: { content?: () => unknown } | undefined;
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageBoxSequencer: () => sequencer,
		getDialogManager: () => ({
			open: (options?: { content?: () => unknown }) => {
				lastOpenOptions = options;
				return handle;
			},
		}),
		getModel: () => ({ getResourceBundle: () => ({ getText: (key: string) => key }) }),
	} as never);
	sandbox.stub(controller, "getView").returns(view);
	controller.onInit();
	nav.placeAt("qunit-fixture");
	await nextUIUpdate();
	const clock = sinon.useFakeTimers();
	return {
		view,
		sequencer,
		handle,
		clock,
		lastOpenOptions: () => lastOpenOptions,
		leave() {
			nav.to(destination, "show");
		},
		returnToDemo() {
			nav.back();
		},
		destroy() {
			clock.restore();
			controller.onExit();
			controller.destroy();
			nav.destroy();
		},
	};
}

QUnit.test(
	"a hidden sequencer page cannot append to or clear the shared queue",
	async function (this: sinon.SinonSandbox, assert) {
		const controller = new MessageBoxSequencer("demo.util.app.controller.MessageBoxSequencer");
		const demo = await fixture(this, controller);
		try {
			controller.onQueueThenLate();
			controller.onQueueThenClear();
			const queued = demo.sequencer.handleMessage.callCount;
			demo.leave();
			demo.clock.tick(2500);
			assert.notOk(demo.view.isDestroyed(), "the previous view remains cached");
			assert.strictEqual(demo.sequencer.handleMessage.callCount, queued);
			assert.ok(demo.sequencer.clear.notCalled);
			demo.returnToDemo();
			controller.onQueueThenClear();
			demo.clock.tick(2500);
			assert.ok(demo.sequencer.clear.calledOnce, "the demo remains usable after returning");
		} finally {
			demo.destroy();
		}
	},
);

QUnit.test(
	"leaving the focus page cancels queued focus, busy state and delayed input creation",
	async function (this: sinon.SinonSandbox, assert) {
		const controller = new Focus("demo.util.app.controller.Focus");
		const demo = await fixture(this, controller);
		const model = demo.view.getModel("playground")!;
		const set = this.spy(FocusHandler.prototype, "set");
		const cancel = this.spy(FocusHandler.prototype, "cancel");
		try {
			controller.onCreateInput4({ getSource: () => ({ data: () => "true" }) } as never);
			controller.onBusyThenSet();
			cancel.resetHistory();
			demo.leave();
			assert.ok(cancel.called);
			assert.strictEqual(model.getProperty("/busy"), false);
			demo.clock.tick(2500);
			assert.strictEqual(model.getProperty("/input4Visible"), false);
			assert.strictEqual(set.callCount, 1, "no late request for busyInput");
			demo.returnToDemo();
			controller.onBusyThenSet();
			demo.clock.tick(1100);
			assert.ok(set.calledWith("busyInput"));
		} finally {
			demo.destroy();
		}
	},
);

QUnit.test(
	"the timed dialog closes with its page and cannot close a reused handle later",
	async function (this: sinon.SinonSandbox, assert) {
		const controller = new Dialog("demo.util.app.controller.Dialog");
		const demo = await fixture(this, controller);
		try {
			controller.onTimedProviderClose();
			demo.leave();
			assert.ok(demo.handle.close.calledOnce, "the current dialog leaves with its page");
			// Advance past the timer while still hidden so onOpenDialog() cannot mask a leaked timer.
			demo.clock.tick(2500);
			assert.ok(demo.handle.close.calledOnce, "the timer was cancelled on hide");
			demo.returnToDemo();
			controller.onOpenDialog();
			demo.clock.tick(2500);
			assert.ok(demo.handle.close.calledOnce, "reopening after return stays open");
		} finally {
			demo.destroy();
		}
	},
);

QUnit.test(
	"hiding DialogProgrammatic destroys in-flight reuse opens before settling their timer",
	async function (this: sinon.SinonSandbox, assert) {
		const controller = new DialogProgrammatic("demo.util.app.controller.DialogProgrammatic");
		const demo = await fixture(this, controller);
		const setTimeoutSpy = sinon.spy(window, "setTimeout");
		const clearTimeoutSpy = sinon.spy(window, "clearTimeout");
		try {
			controller.onPromiseReuseOpen();
			const content = demo.lastOpenOptions()?.content;
			assert.strictEqual(
				typeof content,
				"function",
				"open received an async content factory",
			);
			const pendingContent = Promise.resolve(content!());
			assert.ok(setTimeoutSpy.calledOnce, "delayed content timer is scheduled");
			demo.leave();
			assert.ok(
				demo.handle.destroy.calledOnce,
				"in-flight reuse handle is destroyed so no empty dialog is cached",
			);
			assert.ok(clearTimeoutSpy.calledOnce, "delayed content timer was cleared");
			assert.ok(
				demo.handle.destroy.calledBefore(clearTimeoutSpy),
				"handle.destroy() runs before the delayed content timer is cleared and settled",
			);
			assert.deepEqual(
				await pendingContent,
				[],
				"cancelled content factory resolves empty without leaking a Text control",
			);
		} finally {
			clearTimeoutSpy.restore();
			setTimeoutSpy.restore();
			demo.destroy();
		}
	},
);

QUnit.test(
	"hiding Actions cancels active work and skips queued follow-up actions",
	async function (this: sinon.SinonSandbox, assert) {
		const controller = new Actions("demo.util.app.controller.Actions");
		const demo = await fixture(this, controller);
		try {
			const packing = demo.view.getModel("packing")!;
			const open = controller.onAction("openHu");
			await Promise.resolve();
			demo.clock.tick(600);
			await open;
			assert.strictEqual(packing.getProperty("/step"), "packing", "HU opened before test");

			const first = controller.onAction("packItem");
			const second = controller.onAction("packItem");
			await Promise.resolve();
			demo.leave();
			await Promise.all([first, second]);
			demo.clock.tick(2000);
			assert.strictEqual(
				packing.getProperty("/itemsPacked"),
				0,
				"neither active nor queued action commits while hidden",
			);

			demo.returnToDemo();
			demo.clock.tick(1000);
			const resumed = controller.onAction("packItem");
			await Promise.resolve();
			demo.clock.tick(600);
			await resumed;
			assert.strictEqual(
				packing.getProperty("/itemsPacked"),
				1,
				"actions work again after returning to the cached view",
			);
		} finally {
			demo.destroy();
		}
	},
);
