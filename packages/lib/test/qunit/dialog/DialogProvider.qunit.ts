sap.ui.define(
	["ui5/misc/util/dialog/DialogProvider"],
	(DialogProvider: typeof import("ui5/misc/util/dialog/DialogProvider").default) => {
		"use strict";

		const { test, module } = QUnit;

		module("DialogProvider", () => {
			test("should be loadable", (assert) => {
				assert.ok(DialogProvider, "Module is loaded");
			});

			test("on() defers handlers when dialog not yet opened", (assert) => {
				const provider = new DialogProvider({} as any, {
					id: "test",
					rootView: {
						getId: () => "view",
						createId: (id: string) => `view--${id}`,
					} as any,
					configuration: {
						fragmentName: "TestDialog",
						controllerName: "TestController",
					},
				});

				const handler = sinon.spy();
				const result = provider.on("SAVE", handler);

				assert.strictEqual(result, provider, "Returns this for chaining");
				assert.ok(handler.notCalled, "Handler not called immediately");

				provider.destroy();
			});

			test("onPersistent() defers persistent handlers", (assert) => {
				const provider = new DialogProvider({} as any, {
					id: "test",
					rootView: {
						getId: () => "view",
						createId: (id: string) => `view--${id}`,
					} as any,
					configuration: {
						fragmentName: "TestDialog",
					},
				});

				const handler = sinon.spy();
				const result = provider.onPersistent("CREATE", handler);

				assert.strictEqual(result, provider, "Returns this for chaining");

				provider.destroy();
			});

			test("createDialogId generates scoped ID", (assert) => {
				const result = DialogProvider.createDialogId({
					id: "myDialog",
					rootView: { createId: (id: string) => `view--${id}` } as any,
				});

				assert.strictEqual(result, "view--myDialog", "ID is scoped to view");
			});

			test("createDialogId falls back to view ID when no id given", (assert) => {
				const result = DialogProvider.createDialogId({
					id: "",
					rootView: {
						getId: () => "viewId",
						createId: (id: string) => `view--${id}`,
					} as any,
				});

				assert.strictEqual(result, "viewId", "Falls back to view ID");
			});

			test("chaining works with multiple on() calls", (assert) => {
				const provider = new DialogProvider({} as any, {
					id: "test",
					rootView: {
						getId: () => "view",
						createId: (id: string) => `view--${id}`,
					} as any,
					configuration: { fragmentName: "TestDialog" },
				});

				const result = provider
					.on("SAVE", () => {})
					.on("CANCEL", () => {})
					.onPersistent("CREATE", () => {});

				assert.strictEqual(result, provider, "Chaining returns same instance");

				provider.destroy();
			});
		});
	},
);
