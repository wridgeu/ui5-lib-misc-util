import JSONModel from "sap/ui/model/json/JSONModel";
import Dialog from "demo/util/app/controller/Dialog.controller";

const CONTROLLER_NAME = "demo.util.app.controller.Dialog";

/**
 * A provider honouring DialogProvider's listener contract: `on` listens
 * once, `onPersistent` until the dialog is destroyed.
 */
function fakeProvider(): { provider: unknown; fire(type: string): void } {
	const listeners: { type: string; cb: () => void; once: boolean }[] = [];
	const provider = {
		on(type: string, cb: () => void) {
			listeners.push({ type, cb, once: true });
			return provider;
		},
		onPersistent(type: string, cb: () => void) {
			listeners.push({ type, cb, once: false });
			return provider;
		},
	};
	return {
		provider,
		fire(type) {
			for (const l of listeners.filter((entry) => entry.type === type)) {
				if (l.once) listeners.splice(listeners.indexOf(l), 1);
				l.cb();
			}
		},
	};
}

QUnit.module("Dialog - stacked dialogs");

QUnit.test(
	"the outer dialog opens the inner one on every request",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the outer dialog listened with the one-shot `on`, so
		// after the inner dialog was closed once, 'Open Inner Dialog' did
		// nothing.
		const controller = new Dialog(CONTROLLER_NAME);
		const model = new JSONModel({ eventLog: "" });
		this.stub(controller, "getView").returns({ getModel: () => model } as never);
		const { provider, fire } = fakeProvider();
		const open = this.stub().returns(provider);
		this.stub(controller, "getOwnerComponent").returns({
			getDialogManager: () => ({ open }),
		} as never);

		controller.onOpenStackedDialogs();
		fire("OPEN_INNER");
		fire("OPEN_INNER");

		const innerOpens = open.getCalls().filter((c) => c.args[0].id === "stackedInner");
		assert.strictEqual(innerOpens.length, 2, "The inner dialog opened twice");
		controller.destroy();
	},
);
