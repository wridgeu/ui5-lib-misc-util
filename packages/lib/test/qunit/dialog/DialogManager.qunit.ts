sap.ui.define(
	["ui5/misc/util/dialog/DialogManager"],
	(DialogManager: typeof import("ui5/misc/util/dialog/DialogManager").default) => {
		"use strict";

		const { test, module } = QUnit;

		module("DialogManager", () => {
			test("should be loadable", (assert) => {
				assert.ok(DialogManager, "Module is loaded");
			});

			test("resolves fragment module ID from component namespace", (assert) => {
				const mockComponent = {
					getManifestEntry: (path: string) => {
						if (path === "/sap.app/id") return "com.example.myapp";
						return undefined;
					},
				} as any;

				const manager = new DialogManager(mockComponent);
				const resolved = (manager as any).resolveModuleId("CreateItem", "view/dialogs");
				assert.strictEqual(
					resolved,
					"com.example.myapp.view.dialogs.CreateItem",
					"Fragment module ID resolved correctly",
				);

				manager.destroy();
			});

			test("resolves controller module ID from component namespace", (assert) => {
				const mockComponent = {
					getManifestEntry: (path: string) => {
						if (path === "/sap.app/id") return "com.example.myapp";
						return undefined;
					},
				} as any;

				const manager = new DialogManager(mockComponent);
				const resolved = (manager as any).resolveModuleId(
					"CreateItemController",
					"controller/dialogs",
				);
				assert.strictEqual(
					resolved,
					"com.example.myapp.controller.dialogs.CreateItemController",
					"Controller module ID resolved correctly",
				);

				manager.destroy();
			});

			test("uses custom base paths when provided", (assert) => {
				const mockComponent = {
					getManifestEntry: () => "com.example.myapp",
				} as any;

				const manager = new DialogManager(mockComponent, {
					fragmentBasePath: "fragments",
					controllerBasePath: "controllers",
				});

				const resolved = (manager as any).resolveModuleId("MyDialog", "fragments");
				assert.strictEqual(
					resolved,
					"com.example.myapp.fragments.MyDialog",
					"Custom base path used",
				);

				manager.destroy();
			});

			test("destroy completes without error", (assert) => {
				const mockComponent = {
					getManifestEntry: () => "com.example.myapp",
				} as any;

				const manager = new DialogManager(mockComponent);
				manager.destroy();
				assert.ok(true, "Destroy completes");
			});
		});
	},
);
