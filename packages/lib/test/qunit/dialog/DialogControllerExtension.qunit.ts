sap.ui.define(
	["ui5/misc/util/dialog/DialogControllerExtension"],
	(
		DialogControllerExtension: typeof import("ui5/misc/util/dialog/DialogControllerExtension").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		// ControllerExtension cannot be directly instantiated; use extend() to create a concrete subclass for testing
		function makeExtension(): InstanceType<typeof DialogControllerExtension> {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const Concrete: any = DialogControllerExtension.extend(
				"test.ConcreteDialogControllerExtension",
				{},
			);
			// eslint-disable-next-line @typescript-eslint/no-unsafe-call
			return new Concrete() as InstanceType<typeof DialogControllerExtension>;
		}

		function makeMockControl(): import("sap/ui/core/Control").default & {
			fireEvent: sinon.SinonSpy;
		} {
			return {
				fireEvent: sinon.spy(),
			} as unknown as import("sap/ui/core/Control").default & { fireEvent: sinon.SinonSpy };
		}

		module("DialogControllerExtension", () => {
			test("should be loadable", (assert) => {
				assert.ok(DialogControllerExtension, "Module is loaded");
			});

			test("fireDialogEvent fires event on control", (assert) => {
				const ext = makeExtension();
				const mockControl = makeMockControl();

				ext.fireDialogEvent(mockControl, {
					eventId: "TEST_EVENT",
					parameters: { value: 42 },
				});

				assert.ok(mockControl.fireEvent.calledOnce, "fireEvent called once");
				assert.strictEqual(
					mockControl.fireEvent.firstCall.args[0],
					"TEST_EVENT",
					"Correct event ID",
				);
				assert.deepEqual(
					mockControl.fireEvent.firstCall.args[1],
					{ value: 42 },
					"Correct parameters",
				);
			});

			test("fireCreateEvent fires CREATE with data", (assert) => {
				const ext = makeExtension();
				const mockControl = makeMockControl();

				ext.fireCreateEvent(mockControl, { name: "test" });

				assert.strictEqual(
					mockControl.fireEvent.firstCall.args[0],
					"CREATE",
					"Event is CREATE",
				);
				assert.deepEqual(
					mockControl.fireEvent.firstCall.args[1],
					{ data: { name: "test" } },
					"Data wrapped",
				);
			});

			test("fireSaveEvent fires SAVE with source and updateFields", (assert) => {
				const ext = makeExtension();
				const mockControl = makeMockControl();

				ext.fireSaveEvent(mockControl, null, { field: "value" });

				assert.strictEqual(
					mockControl.fireEvent.firstCall.args[0],
					"SAVE",
					"Event is SAVE",
				);
				assert.deepEqual(
					mockControl.fireEvent.firstCall.args[1],
					{ source: null, updateFields: { field: "value" } },
					"Parameters correct",
				);
			});

			test("fireCancelEvent fires CANCEL", (assert) => {
				const ext = makeExtension();
				const mockControl = makeMockControl();

				ext.fireCancelEvent(mockControl);

				assert.strictEqual(
					mockControl.fireEvent.firstCall.args[0],
					"CANCEL",
					"Event is CANCEL",
				);
			});

			test("fireDeleteEvent fires DELETE with data", (assert) => {
				const ext = makeExtension();
				const mockControl = makeMockControl();

				ext.fireDeleteEvent(mockControl, null);

				assert.strictEqual(
					mockControl.fireEvent.firstCall.args[0],
					"DELETE",
					"Event is DELETE",
				);
				assert.deepEqual(
					mockControl.fireEvent.firstCall.args[1],
					{ data: null },
					"Data parameter",
				);
			});

			test("fireEditEvent fires EDIT with data", (assert) => {
				const ext = makeExtension();
				const mockControl = makeMockControl();

				ext.fireEditEvent(mockControl, null);

				assert.strictEqual(
					mockControl.fireEvent.firstCall.args[0],
					"EDIT",
					"Event is EDIT",
				);
				assert.deepEqual(
					mockControl.fireEvent.firstCall.args[1],
					{ data: null },
					"Data parameter",
				);
			});
		});
	},
);
