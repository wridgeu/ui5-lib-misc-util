import DialogControllerExtension from "ui5/misc/util/dialog/DialogControllerExtension";

import type Control from "sap/ui/core/Control";

// ControllerExtension cannot be directly instantiated; use extend() to create
// a concrete subclass for testing.
function makeExtension(): InstanceType<typeof DialogControllerExtension> {
	const Concrete = DialogControllerExtension.extend(
		"test.ConcreteDialogControllerExtension",
		{},
	) as unknown as new () => InstanceType<typeof DialogControllerExtension>;
	return new Concrete();
}

type MockControl = Control & { fireEvent: sinon.SinonSpy };

function makeMockControl(): MockControl {
	return {
		fireEvent: sinon.spy(),
	} as unknown as MockControl;
}

// ============================================================
// Module: DialogControllerExtension
// ============================================================
QUnit.module("DialogControllerExtension");

QUnit.test("should be loadable", function (assert: Assert) {
	assert.ok(DialogControllerExtension, "Module is loaded");
});

QUnit.test("fireDialogEvent fires event on control", function (assert: Assert) {
	const ext = makeExtension();
	const mockControl = makeMockControl();

	ext.fireDialogEvent(mockControl, {
		eventId: "TEST_EVENT",
		parameters: { value: 42 },
	});

	assert.ok(mockControl.fireEvent.calledOnce, "fireEvent called once");
	assert.strictEqual(mockControl.fireEvent.firstCall.args[0], "TEST_EVENT", "Correct event ID");
	assert.deepEqual(mockControl.fireEvent.firstCall.args[1], { value: 42 }, "Correct parameters");
});

QUnit.test("fireCreateEvent fires CREATE with data", function (assert: Assert) {
	const ext = makeExtension();
	const mockControl = makeMockControl();

	ext.fireCreateEvent(mockControl, { name: "test" });

	assert.strictEqual(mockControl.fireEvent.firstCall.args[0], "CREATE", "Event is CREATE");
	assert.deepEqual(
		mockControl.fireEvent.firstCall.args[1],
		{ data: { name: "test" } },
		"Data wrapped",
	);
});

QUnit.test("fireSaveEvent fires SAVE with source and updateFields", function (assert: Assert) {
	const ext = makeExtension();
	const mockControl = makeMockControl();

	ext.fireSaveEvent(mockControl, null, { field: "value" });

	assert.strictEqual(mockControl.fireEvent.firstCall.args[0], "SAVE", "Event is SAVE");
	assert.deepEqual(
		mockControl.fireEvent.firstCall.args[1],
		{ source: null, updateFields: { field: "value" } },
		"Parameters correct",
	);
});

QUnit.test("fireCancelEvent fires CANCEL", function (assert: Assert) {
	const ext = makeExtension();
	const mockControl = makeMockControl();

	ext.fireCancelEvent(mockControl);

	assert.strictEqual(mockControl.fireEvent.firstCall.args[0], "CANCEL", "Event is CANCEL");
});

QUnit.test("fireDeleteEvent fires DELETE with data", function (assert: Assert) {
	const ext = makeExtension();
	const mockControl = makeMockControl();

	ext.fireDeleteEvent(mockControl, null);

	assert.strictEqual(mockControl.fireEvent.firstCall.args[0], "DELETE", "Event is DELETE");
	assert.deepEqual(mockControl.fireEvent.firstCall.args[1], { data: null }, "Data parameter");
});

QUnit.test("fireEditEvent fires EDIT with data", function (assert: Assert) {
	const ext = makeExtension();
	const mockControl = makeMockControl();

	ext.fireEditEvent(mockControl, null);

	assert.strictEqual(mockControl.fireEvent.firstCall.args[0], "EDIT", "Event is EDIT");
	assert.deepEqual(mockControl.fireEvent.firstCall.args[1], { data: null }, "Data parameter");
});
