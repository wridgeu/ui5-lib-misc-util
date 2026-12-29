import { InvisibleMessageMode } from "sap/ui/core/library";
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

/** Controller with a stubbed view model and DialogManager; `open` returns the providers in order. */
function setup(sandbox: sinon.SinonSandbox, providers: unknown[] = []) {
	const controller = new Dialog(CONTROLLER_NAME);
	const model = new JSONModel({
		dataToPass: "payload",
		cacheMode: "destroy",
		popoverTarget: "owner",
		lastEvent: "",
		eventLog: "",
	});
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	const open = sandbox.stub();
	providers.forEach((p, i) => open.onCall(i).returns(p));
	const closeLatest = sandbox.stub().returns(true);
	sandbox.stub(controller, "getOwnerComponent").returns({
		getDialogManager: () => ({ open, closeLatest }),
	} as never);
	const announce = sandbox.stub(
		controller as unknown as { announce(text: string, mode: InvisibleMessageMode): void },
		"announce",
	);
	const log = () => model.getProperty("/eventLog") as string;
	return { controller, model, open, closeLatest, announce, log };
}

function richProvider(sandbox: sinon.SinonSandbox) {
	const { provider, fire } = fakeProvider();
	const extras = {
		once: sandbox.stub().resolves({}),
		open: sandbox.stub().resolves(),
		close: sandbox.stub(),
		destroy: sandbox.stub(),
		updateData: sandbox.stub(),
		getId: () => "sampleDlg-destroy",
		getCacheMode: () => "destroy",
		getController: () => undefined,
	};
	return { provider: Object.assign(provider as object, extras), fire, extras };
}

QUnit.module("Dialog - sample dialog reporting");

QUnit.test(
	"Escape is reported through afterClose",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { provider, fire } = richProvider(this);
		const { controller, log } = setup(this, [provider]);

		controller.onOpenDialog();
		fire("afterClose");

		assert.ok(log().includes("dialog.log.afterClose"), "afterClose is logged");
		controller.destroy();
	},
);

QUnit.test(
	"SAVE sets Last event, logs and announces it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { provider, fire } = richProvider(this);
		const { controller, model, announce, log } = setup(this, [provider]);
		model.setProperty("/cacheMode", "reuse");

		controller.onOpenDialog();
		fire("SAVE");

		assert.strictEqual(model.getProperty("/lastEvent"), "SAVE (reuse)");
		assert.ok(log().includes("dialog.log.eventReceived"));
		assert.deepEqual(
			announce.firstCall.args,
			["SAVE (reuse)", InvisibleMessageMode.Polite],
			"The result is announced politely",
		);
		controller.destroy();
	},
);

QUnit.test(
	"the data carries cacheMode and a growing open count",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { provider } = richProvider(this);
		const { controller, open } = setup(this, [provider, provider]);

		controller.onOpenDialog();
		controller.onOpenDialog();

		assert.deepEqual(open.firstCall.args[0].data, {
			message: "payload",
			cacheMode: "destroy",
			openCount: 1,
		});
		assert.strictEqual(open.secondCall.args[0].data.openCount, 2);
		controller.destroy();
	},
);

QUnit.test(
	"a preset sets cacheMode and dataToPass",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = setup(this);

		controller.onPreset("reuse");

		assert.strictEqual(model.getProperty("/cacheMode"), "reuse");
		assert.strictEqual(model.getProperty("/dataToPass"), "dialog.preset.reuse");
		controller.destroy();
	},
);

QUnit.module("Dialog - provider API buttons");

QUnit.test(
	"once() resolution and rejection are logged",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const ok = richProvider(this);
		const first = setup(this, [ok.provider]);
		first.controller.onOpenAwaitSave();
		await new Promise((resolve) => setTimeout(resolve));
		assert.ok(first.log().includes("dialog.log.onceResolved"), "resolved");

		const bad = richProvider(this);
		bad.extras.once.rejects(new Error("closed"));
		const second = setup(this, [bad.provider]);
		second.controller.onOpenAwaitSave();
		await new Promise((resolve) => setTimeout(resolve));
		assert.ok(second.log().includes("dialog.log.onceRejected"), "rejected");
		first.controller.destroy();
		second.controller.destroy();
	},
);

QUnit.test(
	"provider buttons act on the kept handle and survive a throwing call",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { provider, extras } = richProvider(this);
		const { controller, log } = setup(this, [provider]);
		controller.onOpenDialog();

		controller.onProviderUpdateData();
		controller.onProviderInfo();
		extras.close.throws(new Error("dead"));
		controller.onProviderClose();

		assert.strictEqual(extras.updateData.callCount, 1, "updateData forwarded");
		assert.ok(log().includes("dialog.log.providerInfo"), "id and mode are logged");
		assert.ok(
			log().includes("dialog.log.providerFailed"),
			"a throwing call is logged, not thrown",
		);
		controller.destroy();
	},
);

QUnit.test(
	"Reopen Without Data reopens the kept dialog in its mode and passes no data",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { provider } = richProvider(this);
		(provider as { getCacheMode(): string }).getCacheMode = () => "reuse";
		const { controller, model, open, log } = setup(this, [provider, provider]);
		model.setProperty("/cacheMode", "reuse");
		controller.onOpenDialog();
		model.setProperty("/cacheMode", "destroy");

		controller.onProviderReopen();

		const props = open.secondCall.args[0];
		assert.strictEqual(
			props.id,
			"sampleDlg-reuse",
			"the kept dialog's id, not the selected mode's",
		);
		assert.strictEqual(props.cacheMode, "reuse");
		assert.strictEqual(props.data, undefined, "no data, so updateData() is kept");
		assert.notOk(log().includes("dialog.log.noProvider"));
		controller.destroy();
	},
);

QUnit.test(
	"Reopen Without Data without a live handle only logs",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, open, log } = setup(this);

		controller.onProviderReopen();

		assert.strictEqual(open.callCount, 0, "nothing opens");
		assert.ok(log().includes("dialog.log.noProvider"));
		controller.destroy();
	},
);

QUnit.test(
	"destroy and a destroy-mode afterClose drop the handle",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const first = richProvider(this);
		const a = setup(this, [first.provider]);
		a.controller.onOpenDialog();
		a.controller.onProviderDestroy();
		a.controller.onProviderClose();
		assert.strictEqual(first.extras.destroy.callCount, 1);
		assert.strictEqual(first.extras.close.callCount, 0, "No call on the destroyed handle");

		const second = richProvider(this);
		const b = setup(this, [second.provider]);
		b.controller.onOpenDialog();
		second.fire("afterClose");
		b.controller.onProviderClose();
		assert.strictEqual(second.extras.close.callCount, 0, "No call on the closed handle");
		assert.ok(b.log().includes("dialog.log.noProvider"));
		a.controller.destroy();
		b.controller.destroy();
	},
);

QUnit.module("Dialog - stacked and other overlays");

QUnit.test(
	"closing the inner and outer dialogs is logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const outer = fakeProvider();
		const inner = fakeProvider();
		const { controller, log } = setup(this, [outer.provider, inner.provider]);

		controller.onOpenStackedDialogs();
		outer.fire("OPEN_INNER");
		inner.fire("afterClose");
		outer.fire("afterClose");

		const text = log();
		assert.ok(text.includes("dialog.log.innerClosed"), "inner close is logged");
		assert.ok(
			text.indexOf("dialog.log.outerClosed") < text.indexOf("dialog.log.innerClosed"),
			"outer is logged after inner (newest entry first)",
		);
		controller.destroy();
	},
);

QUnit.test(
	"the inner dialog's CLOSE_LATEST calls closeLatest and logs a throw",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// The button sits in the inner dialog: in the outer one the modal inner dialog blocked it.
		const outer = fakeProvider();
		const inner = fakeProvider();
		const second = fakeProvider();
		const { controller, closeLatest, log } = setup(this, [
			outer.provider,
			inner.provider,
			second.provider,
		]);
		controller.onOpenStackedDialogs();

		outer.fire("OPEN_INNER");
		inner.fire("CLOSE_LATEST");
		closeLatest.throws(new Error("dead provider"));
		outer.fire("OPEN_INNER");
		second.fire("CLOSE_LATEST");

		assert.strictEqual(closeLatest.callCount, 2);
		assert.ok(log().includes("dialog.log.closeLatestDone"));
		assert.ok(log().includes("dialog.log.closeLatestFailed"));
		controller.destroy();
	},
);

QUnit.test(
	"the popover docks to the pressed button with the chosen target",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, open } = setup(this, [fakeProvider().provider]);
		model.setProperty("/popoverTarget", "control");
		const button = { id: "btn" };

		controller.onOpenPopover({ getSource: () => button } as never);

		const props = open.firstCall.args[0];
		assert.strictEqual(props.dockingControl, button);
		assert.strictEqual(props.dependentTarget, "control");
		controller.destroy();
	},
);

QUnit.test(
	"the controller-less confirm reports and closes its dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model, announce } = setup(this);
		const close = this.stub();

		controller.onConfirmPress({ getSource: () => ({ getParent: () => ({ close }) }) } as never);

		assert.strictEqual(close.callCount, 1, "The dialog is closed");
		assert.strictEqual(model.getProperty("/lastEvent"), "CONFIRM");
		assert.strictEqual(announce.firstCall.args[0], "CONFIRM");
		controller.destroy();
	},
);

QUnit.module("Dialog - text lookup");

QUnit.test("a text without arguments keeps its apostrophe", (assert: Assert) => {
	const controller = new Dialog(CONTROLLER_NAME);
	(controller as unknown as { bundle: unknown }).bundle = {
		getText: (key: string, args?: string[]) =>
			key === "quoted" ? (args ? "a dialogs state" : "a dialog's state") : key,
	};
	const t = (controller as unknown as { t(key: string): string }).t.bind(controller);
	assert.strictEqual(t("quoted"), "a dialog's state", "no args array reaches getText");
});

QUnit.test("an empty translation is kept instead of falling back to the key", (assert: Assert) => {
	const controller = new Dialog(CONTROLLER_NAME);
	(controller as unknown as { bundle: unknown }).bundle = { getText: () => "" };
	const t = (controller as unknown as { t(key: string): string }).t.bind(controller);
	assert.strictEqual(t("empty"), "");
});

QUnit.module("Dialog - gaps");

QUnit.test(
	"onInit publishes the intro model once the bundle has loaded",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Dialog(CONTROLLER_NAME);
		const models: Record<string, JSONModel> = {};
		this.stub(controller, "getView").returns({
			setModel: (m: JSONModel, name: string) => (models[name] = m),
			addEventDelegate: this.stub(),
		} as never);
		this.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		).resolves({ getText: (key: string) => `<${key}>` });

		controller.onInit();
		await new Promise((resolve) => setTimeout(resolve));

		assert.strictEqual(models.intro?.getProperty("/title"), "<dialog.intro.title>");
		assert.strictEqual((models.intro.getProperty("/steps") as unknown[]).length, 3);
		controller.destroy();
	},
);

QUnit.test(
	"CANCEL and DECLINE are reported like SAVE",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { provider, fire } = richProvider(this);
		const { controller, model, log } = setup(this, [provider]);
		controller.onOpenDialog();

		fire("CANCEL");

		assert.strictEqual(model.getProperty("/lastEvent"), "CANCEL (destroy)");
		assert.ok(log().includes("dialog.log.eventReceived"));

		controller.onDeclinePress({
			getSource: () => ({ getParent: () => ({ close: () => undefined }) }),
		} as never);
		assert.strictEqual(model.getProperty("/lastEvent"), "DECLINE");
		controller.destroy();
	},
);

QUnit.test(
	"afterClose keeps the handle in reuse mode and when a newer dialog replaced it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const reuse = richProvider(this);
		const a = setup(this, [reuse.provider]);
		a.model.setProperty("/cacheMode", "reuse");
		a.controller.onOpenDialog();
		reuse.fire("afterClose");
		a.controller.onProviderClose();
		assert.strictEqual(reuse.extras.close.callCount, 1, "reuse handle survives afterClose");

		const older = richProvider(this);
		const newer = richProvider(this);
		const b = setup(this, [older.provider, newer.provider]);
		b.controller.onOpenDialog();
		b.controller.onOpenDialog();
		older.fire("afterClose");
		b.controller.onProviderClose();
		assert.strictEqual(
			newer.extras.close.callCount,
			1,
			"newer handle survives the older close",
		);
		a.controller.destroy();
		b.controller.destroy();
	},
);

QUnit.test(
	"provider info reports whether the provider has a controller",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const withController = richProvider(this);
		(withController.provider as { getController(): unknown }).getController = () => ({});
		const a = setup(this, [withController.provider]);
		const without = richProvider(this);
		const b = setup(this, [without.provider]);
		for (const { controller } of [a, b]) {
			(controller as unknown as { bundle: unknown }).bundle = {
				getText: (key: string, args?: string[]) => `${key}:${(args ?? []).join(",")}`,
			};
			controller.onOpenDialog();
			controller.onProviderInfo();
		}

		assert.ok(a.log().includes("dialog.log.providerInfo:sampleDlg-destroy,destroy,true"));
		assert.ok(b.log().includes("dialog.log.providerInfo:sampleDlg-destroy,destroy,false"));
		a.controller.destroy();
		b.controller.destroy();
	},
);

QUnit.test(
	"onOpenProgrammatic navigates to the programmatic page",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Dialog(CONTROLLER_NAME);
		const navTo = this.stub();
		this.stub(controller, "getRouter").returns({ navTo } as never);

		controller.onOpenProgrammatic();

		assert.ok(navTo.calledOnceWithExactly("dialogProgrammatic"));
		controller.destroy();
	},
);

QUnit.test(
	"once() settling after view teardown does not throw or mutate the torn-down model",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		let rejectOnce!: (reason: Error) => void;
		const deferred = new Promise<object>((_resolve, reject) => {
			rejectOnce = reject;
		});
		const { provider, extras } = richProvider(this);
		extras.once.returns(deferred);
		const { controller, log } = setup(this, [provider]);

		controller.onOpenAwaitSave();
		// Simulate view teardown before DialogManager.destroy() rejects once().
		(controller.getView as sinon.SinonStub).returns(undefined);
		rejectOnce(new Error("dialog destroyed"));
		await new Promise((resolve) => setTimeout(resolve));

		assert.strictEqual(log(), "", "torn-down view model is not mutated after teardown");
		controller.destroy();
	},
);
