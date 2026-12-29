import NavContainer from "sap/m/NavContainer";
import Page from "sap/m/Page";
import XMLView from "sap/ui/core/mvc/XMLView";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import Dialog from "demo/util/app/controller/Dialog.controller";
import Focus from "demo/util/app/controller/Focus.controller";
import MessageBoxSequencer from "demo/util/app/controller/MessageBoxSequencer.controller";
import FocusHandler from "ui5/misc/util/focus/FocusHandler";

QUnit.module("Navigation with cached demo views");

async function fixture(
	sandbox: sinon.SinonSandbox,
	controller: Dialog | Focus | MessageBoxSequencer,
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
	const handle = { on: sandbox.stub().returnsThis(), close: sandbox.stub() };
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageBoxSequencer: () => sequencer,
		getDialogManager: () => ({ open: () => handle }),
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
			demo.returnToDemo();
			controller.onOpenDialog();
			demo.clock.tick(2500);
			assert.ok(demo.handle.close.calledOnce, "the timer has been cancelled");
		} finally {
			demo.destroy();
		}
	},
);
