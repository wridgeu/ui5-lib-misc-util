sap.ui.define(
	["ui5/misc/util/dialog/AbstractDialogController"],
	(
		AbstractDialogController: typeof import("ui5/misc/util/dialog/AbstractDialogController").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		module("AbstractDialogController", () => {
			test("should be loadable", (assert) => {
				assert.ok(AbstractDialogController, "Module is loaded");
			});

			test("setOwnerComponent and getOwnerComponent", (assert) => {
				const ConcreteController = AbstractDialogController.extend(
					"test.ConcreteDialogController",
					{ onData() {} },
				) as unknown as new () => InstanceType<typeof AbstractDialogController>;

				const ctrl = new ConcreteController();
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const mockComponent = { getId: () => "testComponent" } as any;

				ctrl.setOwnerComponent(mockComponent);
				assert.strictEqual(
					ctrl.getOwnerComponent(),
					mockComponent,
					"Component stored and retrieved",
				);
			});

			test("setFragmentId stores fragment ID", (assert) => {
				const ConcreteController = AbstractDialogController.extend(
					"test.ConcreteDialogController2",
					{ onData() {} },
				) as unknown as new () => InstanceType<typeof AbstractDialogController>;

				const ctrl = new ConcreteController();
				ctrl.setFragmentId("myFragment");
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				assert.strictEqual((ctrl as any).fragmentId, "myFragment", "Fragment ID stored");
			});

			test("fireDialogEvent delegates to control.fireEvent", (assert) => {
				const ConcreteController = AbstractDialogController.extend(
					"test.ConcreteDialogController3",
					{ onData() {} },
				) as unknown as new () => InstanceType<typeof AbstractDialogController>;

				const ctrl = new ConcreteController();
				const mockControl = {
					fireEvent: sinon.spy(),
				} as unknown as import("sap/ui/core/Control").default;

				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				(ctrl as any).fireDialogEvent(mockControl, {
					eventId: "TEST",
					parameters: { key: "val" },
				});

				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				assert.ok((mockControl as any).fireEvent.calledOnce, "fireEvent called");
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				assert.strictEqual(
					(mockControl as any).fireEvent.firstCall.args[0],
					"TEST",
					"Correct event",
				);
			});
		});
	},
);
