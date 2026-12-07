import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

import Button from "sap/m/Button";
import Dialog from "sap/m/Dialog";
import type Event from "sap/ui/base/Event";
import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import Fragment from "sap/ui/core/Fragment";

// ---------------------------------------------------------------------
// Typed accessors for private-field access in tests. AbstractDialogController
// exposes a small amount of private state that the tests poke at directly;
// we funnel that through a single `unknown` cast here rather than sprinkling
// `as any` across the file.
// ---------------------------------------------------------------------

interface AbstractDialogControllerInternals {
	fireDialogEvent(
		control: Control,
		options: {
			eventId: string;
			parameters?: Record<string, unknown>;
			allowPreventDefault?: boolean;
			enableEventBubbling?: boolean;
		},
	): boolean;
	getResourceBundle(): Promise<{ getText(key: string): string }>;
}

const internals = (c: InstanceType<typeof AbstractDialogController>) =>
	c as unknown as AbstractDialogControllerInternals;

interface MockControl {
	fireEvent: sinon.SinonSpy;
}

const asControl = (c: MockControl) => c as unknown as Control;

const ConcreteController = AbstractDialogController.extend("test.ConcreteDialogController", {
	onData() {},
}) as unknown as new () => InstanceType<typeof AbstractDialogController>;

// ============================================================
// Module: AbstractDialogController
// ============================================================
QUnit.module("AbstractDialogController");

QUnit.test(
	"getOwnerComponent returns the stored component on a controller without a view",
	(assert: Assert) => {
		const ctrl = new ConcreteController();
		const mockComponent = { getId: () => "testComponent" } as unknown as Component;

		ctrl.setOwnerComponent(mockComponent);
		assert.strictEqual(
			ctrl.getOwnerComponent(),
			mockComponent,
			"Component stored and retrieved",
		);
	},
);

QUnit.test("fireDialogEvent delegates to control.fireEvent", (assert: Assert) => {
	const ctrl = new ConcreteController();
	const mockControlShape: MockControl = {
		fireEvent: sinon.spy(),
	};
	const mockControl = asControl(mockControlShape);

	const returned = internals(ctrl).fireDialogEvent(mockControl, {
		eventId: "TEST",
		parameters: { key: "val" },
	});

	assert.ok(mockControlShape.fireEvent.calledOnce, "fireEvent called");
	assert.strictEqual(mockControlShape.fireEvent.firstCall.args[0], "TEST", "Correct event");
	assert.strictEqual(returned, true, "returns true when not prevented");
});

QUnit.test(
	"fireDialogEvent returns false when allowPreventDefault is true and a listener calls preventDefault",
	(assert: Assert) => {
		const ctrl = new ConcreteController();
		const button = new Button();
		try {
			button.attachEvent("BEFORE_CLOSE", (e: Event) => e.preventDefault());
			const prevented = internals(ctrl).fireDialogEvent(button, {
				eventId: "BEFORE_CLOSE",
				allowPreventDefault: true,
			});
			assert.strictEqual(prevented, false, "returns false when default was prevented");

			const allowed = internals(ctrl).fireDialogEvent(button, {
				eventId: "OTHER_EVENT",
				allowPreventDefault: true,
			});
			assert.strictEqual(allowed, true, "returns true when default was not prevented");
		} finally {
			button.destroy();
		}
	},
);

QUnit.test(
	"getResourceBundle resolves the owner component's i18n bundle and rejects when absent",
	async (assert: Assert) => {
		const ctrl = new ConcreteController();
		const fakeBundle = { getText: (key: string) => `T:${key}` };
		const mockComponentWithI18n = {
			getModel: (name?: string) =>
				name === "i18n"
					? { getResourceBundle: () => Promise.resolve(fakeBundle) }
					: undefined,
		} as unknown as Component;
		ctrl.setOwnerComponent(mockComponentWithI18n);

		const bundle = await internals(ctrl).getResourceBundle();
		assert.strictEqual(bundle, fakeBundle, "resolves the ResourceModel bundle");

		const mockComponentWithoutI18n = {
			getModel: () => undefined,
		} as unknown as Component;
		ctrl.setOwnerComponent(mockComponentWithoutI18n);
		let rejectedMessage = "";
		try {
			await internals(ctrl).getResourceBundle();
		} catch (error) {
			rejectedMessage = (error as Error).message;
		}
		assert.ok(
			/No "i18n" model found/.test(rejectedMessage),
			"rejects with descriptive error when i18n model is missing",
		);
	},
);

// ============================================================
// Module: AbstractDialogController - typed lookups (#122)
// ============================================================

QUnit.module("AbstractDialogController - typed lookups", {
	beforeEach(this: { controls: Control[] }) {
		this.controls = [];
	},
	afterEach(this: { controls: Control[] }) {
		for (const control of this.controls) control.destroy();
	},
});

QUnit.test(
	"getRootControl(Type) returns the root control when it is a Type",
	function (this: { controls: Control[] }, assert: Assert) {
		const ctrl = new ConcreteController();
		assert.strictEqual(
			ctrl.getRootControl(Dialog),
			undefined,
			"undefined before setRootControl",
		);

		const dialog = new Dialog();
		this.controls.push(dialog);
		ctrl.setRootControl(dialog);
		assert.strictEqual(
			ctrl.getRootControl(Dialog),
			dialog,
			"returns the matching root control",
		);
		ctrl.setRootControl(undefined);
		assert.strictEqual(ctrl.getRootControl(Dialog), undefined, "undefined after clearing");

		// @ts-expect-error - a bare type argument is the unchecked generic #122 removed
		ctrl.getRootControl<Dialog>();
	},
);

QUnit.test(
	"getRootControl(Type) throws when the root control is another class",
	function (this: { controls: Control[] }, assert: Assert) {
		const ctrl = new ConcreteController();
		const button = new Button();
		this.controls.push(button);
		ctrl.setRootControl(button);

		assert.throws(
			() => ctrl.getRootControl(Dialog),
			/^TypeError: .*expected sap\.m\.Dialog, got sap\.m\.Button$/,
			"TypeError names the expected and the actual class",
		);
	},
);

QUnit.test(
	"fragmentById(id, Type) checks the fragment control",
	function (this: { controls: Control[] }, assert: Assert) {
		const ctrl = new ConcreteController();
		ctrl.setFragmentId("frag");
		const button = new Button();
		this.controls.push(button);
		const byId = sinon.stub(Fragment, "byId").returns(button);
		try {
			assert.strictEqual(
				ctrl.fragmentById("ok", Button),
				button,
				"returns the matching control",
			);
			assert.deepEqual(byId.firstCall.args, ["frag", "ok"], "looks up inside the fragment");
			assert.strictEqual(ctrl.fragmentById("ok"), button, "untyped lookup returns it as is");
			assert.throws(
				() => ctrl.fragmentById("ok", Dialog),
				/^TypeError: .*expected sap\.m\.Dialog, got sap\.m\.Button$/,
				"throws when the control is another class",
			);
			byId.returns(undefined);
			assert.strictEqual(
				ctrl.fragmentById("missing", Button),
				undefined,
				"undefined when absent",
			);
		} finally {
			byId.restore();
		}
	},
);
