import AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";

// ---------------------------------------------------------------------
// Typed accessors for private-field access in tests. AbstractDialogController
// exposes a small amount of private state that the tests poke at directly;
// we funnel that through a single `unknown` cast here rather than sprinkling
// `as any` across the file.
// ---------------------------------------------------------------------

interface AbstractDialogControllerInternals {
	fragmentId: string;
	fireDialogEvent(
		control: Control,
		options: { eventId: string; parameters?: Record<string, unknown> },
	): void;
}

const internals = (c: InstanceType<typeof AbstractDialogController>) =>
	c as unknown as AbstractDialogControllerInternals;

interface MockControl {
	fireEvent: sinon.SinonSpy;
}

const asControl = (c: MockControl) => c as unknown as Control;

// ============================================================
// Module: AbstractDialogController
// ============================================================
QUnit.module("AbstractDialogController");

QUnit.test("should be loadable", (assert: Assert) => {
	assert.ok(AbstractDialogController, "Module is loaded");
});

QUnit.test("setOwnerComponent and getOwnerComponent", (assert: Assert) => {
	const ConcreteController = AbstractDialogController.extend("test.ConcreteDialogController", {
		onData() {},
	}) as unknown as new () => InstanceType<typeof AbstractDialogController>;

	const ctrl = new ConcreteController();
	const mockComponent = { getId: () => "testComponent" } as unknown as Component;

	ctrl.setOwnerComponent(mockComponent);
	assert.strictEqual(ctrl.getOwnerComponent(), mockComponent, "Component stored and retrieved");
});

QUnit.test("setFragmentId stores fragment ID", (assert: Assert) => {
	const ConcreteController = AbstractDialogController.extend("test.ConcreteDialogController2", {
		onData() {},
	}) as unknown as new () => InstanceType<typeof AbstractDialogController>;

	const ctrl = new ConcreteController();
	ctrl.setFragmentId("myFragment");
	assert.strictEqual(internals(ctrl).fragmentId, "myFragment", "Fragment ID stored");
});

QUnit.test("setRootControl and getRootControl", (assert: Assert) => {
	const ConcreteController = AbstractDialogController.extend("test.ConcreteDialogController4", {
		onData() {},
	}) as unknown as new () => InstanceType<typeof AbstractDialogController>;

	const ctrl = new ConcreteController();

	assert.strictEqual(ctrl.getRootControl(), undefined, "undefined before setRootControl");

	const mockControl = { getId: () => "rootCtrl" } as unknown as Control;
	ctrl.setRootControl(mockControl);
	assert.strictEqual(ctrl.getRootControl(), mockControl, "returns the root control after set");

	ctrl.setRootControl(undefined);
	assert.strictEqual(ctrl.getRootControl(), undefined, "undefined after clearing");
});

QUnit.test("fireDialogEvent delegates to control.fireEvent", (assert: Assert) => {
	const ConcreteController = AbstractDialogController.extend("test.ConcreteDialogController3", {
		onData() {},
	}) as unknown as new () => InstanceType<typeof AbstractDialogController>;

	const ctrl = new ConcreteController();
	const mockControlShape: MockControl = {
		fireEvent: sinon.spy(),
	};
	const mockControl = asControl(mockControlShape);

	internals(ctrl).fireDialogEvent(mockControl, {
		eventId: "TEST",
		parameters: { key: "val" },
	});

	assert.ok(mockControlShape.fireEvent.calledOnce, "fireEvent called");
	assert.strictEqual(mockControlShape.fireEvent.firstCall.args[0], "TEST", "Correct event");
});
