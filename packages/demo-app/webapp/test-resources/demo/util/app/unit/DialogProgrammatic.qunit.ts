import type Control from "sap/ui/core/Control";
import JSONModel from "sap/ui/model/json/JSONModel";
import ResourceModel from "sap/ui/model/resource/ResourceModel";
import type SimpleForm from "sap/ui/layout/form/SimpleForm";
import type Input from "sap/m/Input";
import type Text from "sap/m/Text";
import DialogProgrammatic from "demo/util/app/controller/DialogProgrammatic.controller";

const CONTROLLER_NAME = "demo.util.app.controller.DialogProgrammatic";

type Scope = { createId: (id: string) => string; controller: undefined };
type Props = {
	content: (scope: Scope) => Control | Control[] | Promise<Control | Control[]>;
	configure?: (overlay: unknown) => void;
	onData?: (data: object) => void;
	beginButton?: { press: (event: unknown, close: () => void) => void };
	onAfterOpen?: (overlay: unknown) => void;
	onDestroy?: () => void;
};

const scope: Scope = { createId: (id) => id, controller: undefined };

/** Wires a controller to a stubbed DialogManager; `props()` returns what `open()` received. */
function setup(
	sandbox: sinon.SinonSandbox,
	provider: unknown = { once: () => Promise.resolve(), destroy: () => undefined },
) {
	const controller = new DialogProgrammatic(CONTROLLER_NAME);
	const playground = new JSONModel({ eventLog: "", result: "" });
	sandbox
		.stub(controller, "getView")
		.returns({ getModel: () => playground, addEventDelegate: () => undefined } as never);
	const open = sandbox.stub().returns(provider);
	sandbox.stub(controller, "getOwnerComponent").returns({
		getDialogManager: () => ({ open }),
	} as never);
	return { controller, playground, props: () => open.firstCall.args[0] as Props };
}

QUnit.module("DialogProgrammatic - teardown");

QUnit.test(
	"teardown settles delayed content and releases its models and busy button",
	async function (this: sinon.SinonSandbox, assert) {
		const opened = Promise.withResolvers<void>();
		const { controller, props } = setup(this, {
			once: () => opened.promise,
			destroy: () => undefined,
		});
		const setBusy = this.stub();
		let buttonDestroyed = false;
		const button = { setBusy, isDestroyed: () => buttonDestroyed };
		controller.onPromiseOpen({ getSource: () => button } as never);
		const delayed = Promise.resolve(props().content(scope));
		const owned = controller as unknown as Record<string, JSONModel>;
		const destroy = ["_orderModel", "_complexFormModel", "_xmlFormModel", "_counterModel"].map(
			(key) => this.spy(owned[key], "destroy"),
		);
		buttonDestroyed = true;
		controller.onExit();
		opened.reject(new Error("owner disposed"));
		const content = await Promise.race([delayed, settle().then(() => "timed-out")]);
		await settle();
		assert.deepEqual(
			content,
			[],
			"the content promise resolves empty without leaking a control when cancelled",
		);
		assert.ok(
			destroy.every((spy) => spy.calledOnce),
			"every dialog model released once",
		);
		assert.ok(setBusy.calledOnceWithExactly(true), "skip the destroyed button");
		controller.destroy();
	},
);

QUnit.module("DialogProgrammatic - model via configure");

QUnit.test(
	"the configure model resolves the content bindings",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the binding paths were relative ({product>label}) and
		// resolved against no context, so the text rendered ", stock: ".
		const { controller, props } = setup(this);

		controller.onInheritedModelOpen();
		const text = props().content(scope) as Text;
		// The overlay inherits the owner view's i18n model, which holds the text pattern.
		text.setModel(new ResourceModel({ bundleName: "demo.util.app.i18n.i18n" }), "i18n");
		props().configure!(text);

		assert.strictEqual(text.getText(), "Widget A, stock: 42");
		const destroyProduct = this.spy(text.getModel("product")!, "destroy");
		props().onDestroy?.();
		text.destroy();
		assert.ok(destroyProduct.calledOnce, "The dialog releases its model");
		controller.destroy();
	},
);

QUnit.module("DialogProgrammatic - event log");

QUnit.test("Submit logs the submitted name", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, playground, props } = setup(this);
	const close = this.spy();

	controller.onXmlFragmentOpen();
	props().onData!({ name: "Grace Hopper" });
	props().beginButton!.press(undefined, close);

	assert.ok(
		(playground.getProperty("/eventLog") as string).includes("Submitted: Grace Hopper"),
		"The event log shows the submitted value",
	);
	assert.strictEqual(close.callCount, 1, "The dialog closes");
	controller.destroy();
});

QUnit.module("DialogProgrammatic - complex form validation");

function openForm(sandbox: sinon.SinonSandbox, data: object) {
	const ctx = setup(sandbox);
	ctx.controller.onComplexFormOpen();
	const form = ctx.props().content(scope) as SimpleForm;
	ctx.props().onData!(data);
	const inputs = form.getContent().filter((c) => c.isA("sap.m.Input")) as Input[];
	return { ...ctx, form, inputs };
}

QUnit.test(
	"both required inputs carry an announced error text",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, form, inputs } = openForm(this, {});

		const paths = inputs.map(
			(input) =>
				(
					input.getBindingInfo("valueStateText") as
						| { parts: { path: string }[] }
						| undefined
				)?.parts[0]?.path,
		);

		assert.deepEqual(paths, [
			"dlgprog.valueState.nameRequired",
			"dlgprog.valueState.emailRequired",
		]);
		form.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"an empty name flags the field and keeps the dialog open",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, form, props } = openForm(this, { name: "", email: "a@b.c" });
		const close = this.spy();

		props().beginButton!.press(undefined, close);

		const model = form.getModel() as JSONModel;
		assert.strictEqual(model.getProperty("/nameState"), "Error");
		assert.strictEqual(model.getProperty("/emailState"), "None");
		assert.strictEqual(close.callCount, 0, "The dialog stays open");
		form.destroy();
		controller.destroy();
	},
);

QUnit.module("DialogProgrammatic - awaiting once('CONFIRM')");

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

QUnit.test(
	"the confirm button fires CONFIRM on the overlay",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// once() listens on the overlay, so firing on the provider would never resolve it.
		const { controller, props } = setup(this, { once: () => new Promise(() => undefined) });
		const overlay = { fireEvent: this.spy() };
		const close = this.spy();

		controller.onAwaitConfirmOpen();
		props().configure!(overlay);
		props().beginButton!.press(undefined, close);

		assert.strictEqual(overlay.fireEvent.firstCall.args[0], "CONFIRM");
		assert.strictEqual(close.callCount, 1);
		controller.destroy();
	},
);

QUnit.test(
	"a resolved once('CONFIRM') reports confirmed",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = setup(this, { once: () => Promise.resolve({}) });

		controller.onAwaitConfirmOpen();
		await settle();

		assert.strictEqual(playground.getProperty("/result"), "confirmed");
		controller.destroy();
	},
);

QUnit.test(
	"a rejected once('CONFIRM') reports dismissed",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = setup(this, {
			once: () => Promise.reject(new Error("dialog closed before event was fired")),
		});

		controller.onAwaitConfirmOpen();
		await settle();

		assert.strictEqual(playground.getProperty("/result"), "dismissed");
		controller.destroy();
	},
);

QUnit.module("DialogProgrammatic - lifecycle and logging");

const logOf = (playground: JSONModel) => playground.getProperty("/eventLog") as string;

QUnit.test(
	"onInit creates the playground model and onNavToDialog navigates",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new DialogProgrammatic(CONTROLLER_NAME);
		const setModel = this.spy();
		const navTo = this.spy();
		this.stub(controller, "getView").returns({
			setModel,
			addEventDelegate: () => undefined,
		} as never);
		this.stub(controller, "getRouter").returns({ navTo } as never);

		controller.onInit();
		controller.onNavToDialog();

		const model = setModel.firstCall.args[0] as JSONModel;
		assert.strictEqual(setModel.firstCall.args[1], "playground");
		assert.strictEqual(model.getProperty("/eventLog"), "");
		assert.strictEqual(model.getProperty("/result"), "");
		assert.ok(navTo.calledOnceWithExactly("dialog"));
		controller.destroy();
	},
);

QUnit.test(
	"saving the reused order logs the edited id",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground, props } = setup(this);

		controller.onReuseOpen();
		props().onData!({ orderId: "9" });
		props().beginButton!.press(undefined, this.spy());

		assert.ok(logOf(playground).includes("Saved order: 9"));
		controller.destroy();
	},
);

QUnit.test(
	"the reused counter dialog binds its text to a model that counts every open",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, props } = setup(this);

		controller.onPromiseReuseOpen();
		const text = (await props().content(scope)) as Text;
		const opens = () => text.getModel()?.getProperty("/opens");
		assert.strictEqual(opens(), 0, "the text has the counter model");
		props().onData!({});
		props().onData!({});

		assert.strictEqual(opens(), 2, "each open increments");
		text.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"the configurable dialog logs its open and destroy",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground, props } = setup(this);

		controller.onConfigureOpen();
		props().onAfterOpen!({ getId: () => "dlg1" });
		props().onDestroy!();

		assert.ok(logOf(playground).includes("Dialog opened: dlg1"));
		assert.ok(logOf(playground).includes("Dialog destroyed"));
		controller.destroy();
	},
);

QUnit.test(
	"liveChange, a valid complex submit and a settled once() are logged",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = setup(this);
		controller.onXmlContentLiveChange({ getParameter: () => "Ad" } as never);
		assert.ok(logOf(playground).includes("name liveChange: Ad"));

		const form = openForm(this, { name: " Ada ", email: "a@b.c" });
		const close = this.spy();
		form.props().beginButton!.press(undefined, close);
		assert.ok(logOf(form.playground).includes("Submitted: Ada <a@b.c>"));
		assert.strictEqual(close.callCount, 1);

		const once = setup(this, { once: () => Promise.resolve({}) });
		once.controller.onAwaitConfirmOpen();
		await settle();
		assert.ok(logOf(once.playground).includes('once("CONFIRM"): confirmed'));
		form.form.destroy();
		form.controller.destroy();
		once.controller.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"once('CONFIRM') settling after view teardown does not throw",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		let rejectOnce!: (reason: Error) => void;
		const deferred = new Promise<object>((_resolve, reject) => {
			rejectOnce = reject;
		});
		const { controller, playground } = setup(this, { once: () => deferred });

		controller.onAwaitConfirmOpen();
		(controller.getView as sinon.SinonStub).returns(undefined);
		rejectOnce(new Error("dialog destroyed"));
		await settle();

		assert.strictEqual(
			playground.getProperty("/result"),
			"",
			"torn-down view model is not mutated after teardown",
		);
		controller.destroy();
	},
);

QUnit.module("DialogProgrammatic - delete confirmation");

QUnit.test(
	"the delete confirmation focuses Cancel, not Delete",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: Delete took the initial focus, so Enter deleted the row.
		const { controller, props } = setup(this);
		const cancel = {};
		const overlay = { getEndButton: () => cancel, setInitialFocus: this.spy() };

		controller.onConfirm();
		props().configure!(overlay);

		assert.ok(overlay.setInitialFocus.calledOnceWithExactly(cancel));
		controller.destroy();
	},
);
