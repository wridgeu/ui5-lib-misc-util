sap.ui.define(
	["ui5/misc/util/dialog/DialogManager", "ui5/misc/util/dialog/DialogProvider"],
	(
		DialogManager: typeof import("ui5/misc/util/dialog/DialogManager").default,
		DialogProvider: typeof import("ui5/misc/util/dialog/DialogProvider").default,
	) => {
		"use strict";

		const { test, module } = QUnit;

		type Component = import("sap/ui/core/Component").default;
		type View = import("sap/ui/core/mvc/View").default;
		type IDialogProvider = import("ui5/misc/util/dialog/types").IDialogProvider;

		// ---------------------------------------------------------------------
		// Typed mock shapes. DialogManager only touches a tiny slice of the
		// Component and View APIs in tests; we declare that slice and funnel
		// the mocks through a single `unknown` cast at the boundary.
		// ---------------------------------------------------------------------

		interface MockComponent {
			getManifestEntry(path?: string): string | undefined;
		}

		interface MockRootView {
			getId(): string;
			createId(id: string): string;
		}

		interface DialogManagerInternals {
			dialogs: Map<string, InstanceType<typeof DialogProvider>>;
			resolveModuleId(name: string, basePath: string): string;
		}

		interface DialogProviderFireEvent {
			fireEvent(name: string): void;
		}

		type AnyProvider = InstanceType<typeof DialogProvider> | IDialogProvider;

		const internals = (m: InstanceType<typeof DialogManager>) =>
			m as unknown as DialogManagerInternals;

		const providerInternals = (p: AnyProvider) => p as unknown as DialogProviderFireEvent;

		const asComponent = (c: MockComponent) => c as unknown as Component;
		const asView = (v: MockRootView) => v as unknown as View;

		// Shared mock helpers for the open()-related test modules below.
		const makeMockComponent = (): Component =>
			asComponent({
				getManifestEntry: () => "com.example.myapp",
			});

		const makeMockRootView = (): View =>
			asView({
				getId: () => "viewId",
				createId: (id: string) => `viewId--${id}`,
			});

		module("DialogManager", () => {
			test("should be loadable", (assert) => {
				assert.ok(DialogManager, "Module is loaded");
			});

			test("resolves fragment module ID from component namespace", (assert) => {
				const mockComponent = asComponent({
					getManifestEntry: (path?: string) => {
						if (path === "/sap.app/id") return "com.example.myapp";
						return undefined;
					},
				});

				const manager = new DialogManager(mockComponent);
				const resolved = internals(manager).resolveModuleId("CreateItem", "view/dialogs");
				assert.strictEqual(
					resolved,
					"com.example.myapp.view.dialogs.CreateItem",
					"Fragment module ID resolved correctly",
				);

				manager.destroy();
			});

			test("resolves controller module ID from component namespace", (assert) => {
				const mockComponent = asComponent({
					getManifestEntry: (path?: string) => {
						if (path === "/sap.app/id") return "com.example.myapp";
						return undefined;
					},
				});

				const manager = new DialogManager(mockComponent);
				const resolved = internals(manager).resolveModuleId(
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
				const mockComponent = asComponent({
					getManifestEntry: () => "com.example.myapp",
				});

				const manager = new DialogManager(mockComponent, {
					fragmentBasePath: "fragments",
					controllerBasePath: "controllers",
				});

				const resolved = internals(manager).resolveModuleId("MyDialog", "fragments");
				assert.strictEqual(
					resolved,
					"com.example.myapp.fragments.MyDialog",
					"Custom base path used",
				);

				manager.destroy();
			});

			test("destroy completes without error", (assert) => {
				const mockComponent = asComponent({
					getManifestEntry: () => "com.example.myapp",
				});

				const manager = new DialogManager(mockComponent);
				manager.destroy();
				assert.ok(true, "Destroy completes");
			});
		});

		// ---------------------------------------------------------------------
		// Regression: double-open guard in "destroy" cache mode
		// ---------------------------------------------------------------------

		module("DialogManager - regression: destroy-mode double-open guard", (hooks) => {
			let sandbox: sinon.SinonSandbox;
			let manager: InstanceType<typeof DialogManager>;

			hooks.beforeEach(() => {
				sandbox = sinon.createSandbox();
				sandbox.stub(DialogProvider.prototype, "open").resolves();
				manager = new DialogManager(makeMockComponent());
			});

			hooks.afterEach(() => {
				manager.destroy();
				sandbox.restore();
			});

			test("two rapid open() calls return the same provider instance", (assert) => {
				// Track every DialogProvider construction. `createDialogId` is
				// invoked inside the constructor, so its call count is a lower
				// bound on construction count. DialogManager.open() also calls
				// it once directly per invocation.
				const createIdSpy = sandbox.spy(DialogProvider, "createDialogId");

				const props = {
					id: "editDialog",
					rootView: makeMockRootView(),
					data: { orderId: "4711" },
					configuration: {
						fragmentName: "EditOrder",
						controllerName: "EditOrder",
						cacheMode: "destroy" as const,
					},
				};

				const first = manager.open(props);
				const second = manager.open(props);

				assert.strictEqual(
					second,
					first,
					"Second open() returns the cached provider instance",
				);
				assert.strictEqual(
					internals(manager).dialogs.size,
					1,
					"Only one provider is tracked in the internal map",
				);

				// Without the fix, the second open() would construct a second
				// provider (+1 createDialogId call from the constructor) and
				// leak it. Expected counts with the fix:
				//   open() call #1: 1 (manager) + 1 (ctor) = 2
				//   open() call #2: 1 (manager) + 0         = 3
				assert.strictEqual(
					createIdSpy.callCount,
					3,
					"DialogProvider constructor ran exactly once (no orphaned second provider)",
				);
			});
		});

		// ---------------------------------------------------------------------
		// open() with cacheMode "reuse"
		// ---------------------------------------------------------------------

		module("DialogManager - open() with cacheMode reuse", (hooks) => {
			let sandbox: sinon.SinonSandbox;
			let manager: InstanceType<typeof DialogManager>;

			hooks.beforeEach(() => {
				sandbox = sinon.createSandbox();
				sandbox.stub(DialogProvider.prototype, "open").resolves();
				manager = new DialogManager(makeMockComponent());
			});

			hooks.afterEach(() => {
				manager.destroy();
				sandbox.restore();
			});

			test("returns same provider and calls updateData on second open", (assert) => {
				const updateDataSpy = sandbox.spy(DialogProvider.prototype, "updateData");

				const rootView = makeMockRootView();
				const first = manager.open({
					id: "filterDialog",
					rootView,
					data: { filter: "A" },
					configuration: {
						fragmentName: "Filter",
						controllerName: "Filter",
						cacheMode: "reuse",
					},
				});

				const second = manager.open({
					id: "filterDialog",
					rootView,
					data: { filter: "B" },
					configuration: {
						fragmentName: "Filter",
						controllerName: "Filter",
						cacheMode: "reuse",
					},
				});

				assert.strictEqual(second, first, "Second open() returns the cached provider");
				assert.strictEqual(
					internals(manager).dialogs.size,
					1,
					"Only one provider is tracked",
				);
				assert.ok(
					updateDataSpy.calledOnce,
					"updateData is invoked exactly once on the cached provider",
				);
				assert.deepEqual(
					updateDataSpy.firstCall.args[0],
					{ filter: "B" },
					"updateData receives the new data payload",
				);
			});
		});

		// ---------------------------------------------------------------------
		// open() in destroy mode: initial call
		// ---------------------------------------------------------------------

		module(
			"DialogManager - open() creates new provider in destroy mode initial call",
			(hooks) => {
				let sandbox: sinon.SinonSandbox;
				let manager: InstanceType<typeof DialogManager>;

				hooks.beforeEach(() => {
					sandbox = sinon.createSandbox();
					sandbox.stub(DialogProvider.prototype, "open").resolves();
					manager = new DialogManager(makeMockComponent());
				});

				hooks.afterEach(() => {
					manager.destroy();
					sandbox.restore();
				});

				test("creates, stores, opens and wires one-shot close handlers", (assert) => {
					const attachOnceSpy = sandbox.spy(DialogProvider.prototype, "attachEventOnce");
					const attachSpy = sandbox.spy(DialogProvider.prototype, "attachEvent");
					const openStub = DialogProvider.prototype.open as sinon.SinonStub;

					const provider = manager.open({
						id: "editDialog",
						rootView: makeMockRootView(),
						data: { id: 1 },
						configuration: {
							fragmentName: "EditOrder",
							controllerName: "EditOrder",
							cacheMode: "destroy",
						},
					});

					assert.ok(provider instanceof DialogProvider, "Returns a DialogProvider");
					assert.strictEqual(
						internals(manager).dialogs.size,
						1,
						"Provider is stored in the internal map",
					);
					assert.strictEqual(
						internals(manager).dialogs.get("viewId--editDialog"),
						provider,
						"Provider is keyed by the scoped dialog ID",
					);
					assert.ok(openStub.calledOnce, "provider.open() is invoked");

					const onceEvents = attachOnceSpy.getCalls().map((c) => c.args[0] as string);
					assert.ok(
						onceEvents.includes("CLOSE"),
						"attachEventOnce('CLOSE') registered for destroy-mode close cleanup",
					);
					assert.ok(
						onceEvents.includes("INTERNAL_CLOSE"),
						"attachEventOnce('INTERNAL_CLOSE') registered for destroy-mode close cleanup",
					);
					assert.notOk(
						attachSpy
							.getCalls()
							.some((c) => c.args[0] === "CLOSE" || c.args[0] === "INTERNAL_CLOSE"),
						"Persistent attachEvent is NOT used for close events in destroy mode",
					);
				});
			},
		);

		// ---------------------------------------------------------------------
		// onDialogClose cleanup semantics
		// ---------------------------------------------------------------------

		module("DialogManager - onDialogClose cleans up destroy-mode providers", (hooks) => {
			let sandbox: sinon.SinonSandbox;
			let manager: InstanceType<typeof DialogManager>;

			hooks.beforeEach(() => {
				sandbox = sinon.createSandbox();
				sandbox.stub(DialogProvider.prototype, "open").resolves();
				manager = new DialogManager(makeMockComponent());
			});

			hooks.afterEach(() => {
				manager.destroy();
				sandbox.restore();
			});

			test("destroy-mode provider is removed from the map on CLOSE", (assert) => {
				const provider = manager.open({
					id: "editDialog",
					rootView: makeMockRootView(),
					configuration: {
						fragmentName: "EditOrder",
						controllerName: "EditOrder",
						cacheMode: "destroy",
					},
				});

				assert.strictEqual(
					internals(manager).dialogs.size,
					1,
					"Provider tracked before close",
				);

				// Fire the CLOSE event directly from the provider to trigger
				// the manager's onDialogClose handler.
				providerInternals(provider).fireEvent("CLOSE");

				assert.strictEqual(
					internals(manager).dialogs.size,
					0,
					"Provider was removed from the map after CLOSE in destroy mode",
				);
			});

			test("reuse-mode provider is NOT removed from the map on CLOSE", (assert) => {
				const provider = manager.open({
					id: "filterDialog",
					rootView: makeMockRootView(),
					configuration: {
						fragmentName: "Filter",
						controllerName: "Filter",
						cacheMode: "reuse",
					},
				});

				assert.strictEqual(
					internals(manager).dialogs.size,
					1,
					"Provider tracked before close",
				);

				providerInternals(provider).fireEvent("CLOSE");

				assert.strictEqual(
					internals(manager).dialogs.size,
					1,
					"Reuse-mode provider stays cached after CLOSE",
				);
				assert.strictEqual(
					internals(manager).dialogs.get("viewId--filterDialog"),
					provider,
					"Same provider instance remains in the map",
				);
			});
		});

		// ---------------------------------------------------------------------
		// destroy() disposes all managed providers
		// ---------------------------------------------------------------------

		module("DialogManager - destroy() disposes all providers", (hooks) => {
			let sandbox: sinon.SinonSandbox;

			hooks.beforeEach(() => {
				sandbox = sinon.createSandbox();
				sandbox.stub(DialogProvider.prototype, "open").resolves();
			});

			hooks.afterEach(() => {
				sandbox.restore();
			});

			test("all opened providers are destroyed and the map is cleared", (assert) => {
				const destroySpy = sandbox.spy(DialogProvider.prototype, "destroy");
				const manager = new DialogManager(makeMockComponent());
				const rootView = makeMockRootView();

				const providerA = manager.open({
					id: "dialogA",
					rootView,
					configuration: {
						fragmentName: "DialogA",
						cacheMode: "destroy",
					},
				});
				const providerB = manager.open({
					id: "dialogB",
					rootView,
					configuration: {
						fragmentName: "DialogB",
						cacheMode: "reuse",
					},
				});

				assert.strictEqual(
					internals(manager).dialogs.size,
					2,
					"Two providers tracked before destroy",
				);

				manager.destroy();

				assert.strictEqual(
					internals(manager).dialogs.size,
					0,
					"Internal map is cleared after destroy",
				);
				assert.ok(destroySpy.calledOn(providerA), "providerA.destroy() was invoked");
				assert.ok(destroySpy.calledOn(providerB), "providerB.destroy() was invoked");
			});
		});
	},
);
