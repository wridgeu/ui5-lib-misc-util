import DialogManager from "ui5/misc/util/dialog/DialogManager";
import DialogProvider from "ui5/misc/util/dialog/DialogProvider";

import type Component from "sap/ui/core/Component";
import type View from "sap/ui/core/mvc/View";
import type { IDialogProvider } from "ui5/misc/util/dialog/types";

/**
 * Sinon-qunit-bridge injects `stub`, `spy`, `mock` onto the QUnit test
 * context (`this`) via a per-test sandbox that is auto-restored in afterEach.
 */
interface SinonTestContext {
	stub: sinon.SinonStubStatic;
	spy: sinon.SinonSpyStatic;
}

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
	_dialogs: Map<string, InstanceType<typeof DialogProvider>>;
	_resolveModuleId(name: string, basePath: string): string;
}

interface DialogProviderFireEvent {
	fireEvent(name: string): void;
}

type AnyProvider = InstanceType<typeof DialogProvider> | IDialogProvider;

const internals = (m: InstanceType<typeof DialogManager>) => m as unknown as DialogManagerInternals;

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

// ============================================================
// Module: DialogManager
// ============================================================
QUnit.module("DialogManager");

QUnit.test("should be loadable", (assert: Assert) => {
	assert.ok(DialogManager, "Module is loaded");
});

QUnit.test("resolves fragment module ID from component namespace", (assert: Assert) => {
	const mockComponent = asComponent({
		getManifestEntry: (path?: string) => {
			if (path === "/sap.app/id") return "com.example.myapp";
			return undefined;
		},
	});

	const manager = new DialogManager(mockComponent);
	const resolved = internals(manager)._resolveModuleId("CreateItem", "view/dialogs");
	assert.strictEqual(
		resolved,
		"com.example.myapp.view.dialogs.CreateItem",
		"Fragment module ID resolved correctly",
	);

	manager.destroy();
});

QUnit.test("resolves controller module ID from component namespace", (assert: Assert) => {
	const mockComponent = asComponent({
		getManifestEntry: (path?: string) => {
			if (path === "/sap.app/id") return "com.example.myapp";
			return undefined;
		},
	});

	const manager = new DialogManager(mockComponent);
	const resolved = internals(manager)._resolveModuleId(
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

QUnit.test("uses custom base paths when provided", (assert: Assert) => {
	const mockComponent = asComponent({
		getManifestEntry: () => "com.example.myapp",
	});

	const manager = new DialogManager(mockComponent, {
		fragmentBasePath: "fragments",
		controllerBasePath: "controllers",
	});

	const resolved = internals(manager)._resolveModuleId("MyDialog", "fragments");
	assert.strictEqual(resolved, "com.example.myapp.fragments.MyDialog", "Custom base path used");

	manager.destroy();
});

QUnit.test("destroy completes without error", (assert: Assert) => {
	const mockComponent = asComponent({
		getManifestEntry: () => "com.example.myapp",
	});

	const manager = new DialogManager(mockComponent);
	manager.destroy();
	assert.ok(true, "Destroy completes");
});

// ============================================================
// Module: DialogManager - regression: destroy-mode double-open guard
// ============================================================
let doubleOpenManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - regression: destroy-mode double-open guard", {
	beforeEach: function (this: SinonTestContext) {
		this.stub(DialogProvider.prototype, "open").resolves();
		doubleOpenManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		doubleOpenManager.destroy();
	},
});

QUnit.test(
	"two rapid open() calls return the same provider instance",
	function (this: SinonTestContext, assert: Assert) {
		// Track every DialogProvider construction. `createDialogId` is
		// invoked inside the constructor, so its call count is a lower
		// bound on construction count. DialogManager.open() also calls
		// it once directly per invocation.
		const createIdSpy = this.spy(DialogProvider, "createDialogId");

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

		const first = doubleOpenManager.open(props);
		const second = doubleOpenManager.open(props);

		assert.strictEqual(second, first, "Second open() returns the cached provider instance");
		assert.strictEqual(
			internals(doubleOpenManager)._dialogs.size,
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
	},
);

// ============================================================
// Module: DialogManager - open() with cacheMode reuse
// ============================================================
let reuseManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - open() with cacheMode reuse", {
	beforeEach: function (this: SinonTestContext) {
		this.stub(DialogProvider.prototype, "open").resolves();
		reuseManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		reuseManager.destroy();
	},
});

QUnit.test(
	"returns same provider and calls updateData on second open",
	function (this: SinonTestContext, assert: Assert) {
		const updateDataSpy = this.spy(DialogProvider.prototype, "updateData");

		const rootView = makeMockRootView();
		const first = reuseManager.open({
			id: "filterDialog",
			rootView,
			data: { filter: "A" },
			configuration: {
				fragmentName: "Filter",
				controllerName: "Filter",
				cacheMode: "reuse",
			},
		});

		const second = reuseManager.open({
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
			internals(reuseManager)._dialogs.size,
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
	},
);

// ============================================================
// Module: DialogManager - open() creates new provider in destroy mode initial call
// ============================================================
let destroyInitialManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - open() creates new provider in destroy mode initial call", {
	beforeEach: function (this: SinonTestContext) {
		this.stub(DialogProvider.prototype, "open").resolves();
		destroyInitialManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		destroyInitialManager.destroy();
	},
});

QUnit.test(
	"creates, stores, opens and wires one-shot close handlers",
	function (this: SinonTestContext, assert: Assert) {
		const attachOnceSpy = this.spy(DialogProvider.prototype, "attachEventOnce");
		const openStub = DialogProvider.prototype.open as sinon.SinonStub;

		const provider = destroyInitialManager.open({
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
			internals(destroyInitialManager)._dialogs.size,
			1,
			"Provider is stored in the internal map",
		);
		assert.strictEqual(
			internals(destroyInitialManager)._dialogs.get("viewId--editDialog"),
			provider,
			"Provider is keyed by the scoped dialog ID",
		);
		assert.ok(openStub.calledOnce, "provider.open() is invoked");

		// In destroy mode DialogManager must use the one-shot listener path
		// (attachEventOnce) so providers are cleaned up on first close and
		// not kept alive across subsequent opens. Note that UI5's
		// attachEventOnce internally delegates to attachEvent with a
		// self-detaching wrapper, so spying on attachEvent does not
		// distinguish direct from delegated calls. We rely on
		// attachEventOnce being invoked directly by DialogManager instead.
		const onceEvents = attachOnceSpy.getCalls().map((c) => c.args[0] as string);
		assert.ok(
			onceEvents.includes("CLOSE"),
			"attachEventOnce('CLOSE') registered for destroy-mode close cleanup",
		);
		assert.ok(
			onceEvents.includes("INTERNAL_CLOSE"),
			"attachEventOnce('INTERNAL_CLOSE') registered for destroy-mode close cleanup",
		);
	},
);

// ============================================================
// Module: DialogManager - onDialogClose cleans up destroy-mode providers
// ============================================================
let onCloseManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - onDialogClose cleans up destroy-mode providers", {
	beforeEach: function (this: SinonTestContext) {
		this.stub(DialogProvider.prototype, "open").resolves();
		onCloseManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		onCloseManager.destroy();
	},
});

QUnit.test("destroy-mode provider is removed from the map on CLOSE", (assert: Assert) => {
	const provider = onCloseManager.open({
		id: "editDialog",
		rootView: makeMockRootView(),
		configuration: {
			fragmentName: "EditOrder",
			controllerName: "EditOrder",
			cacheMode: "destroy",
		},
	});

	assert.strictEqual(internals(onCloseManager)._dialogs.size, 1, "Provider tracked before close");

	// Fire the CLOSE event directly from the provider to trigger
	// the manager's onDialogClose handler.
	providerInternals(provider).fireEvent("CLOSE");

	assert.strictEqual(
		internals(onCloseManager)._dialogs.size,
		0,
		"Provider was removed from the map after CLOSE in destroy mode",
	);
});

QUnit.test("reuse-mode provider is NOT removed from the map on CLOSE", (assert: Assert) => {
	const provider = onCloseManager.open({
		id: "filterDialog",
		rootView: makeMockRootView(),
		configuration: {
			fragmentName: "Filter",
			controllerName: "Filter",
			cacheMode: "reuse",
		},
	});

	assert.strictEqual(internals(onCloseManager)._dialogs.size, 1, "Provider tracked before close");

	providerInternals(provider).fireEvent("CLOSE");

	assert.strictEqual(
		internals(onCloseManager)._dialogs.size,
		1,
		"Reuse-mode provider stays cached after CLOSE",
	);
	assert.strictEqual(
		internals(onCloseManager)._dialogs.get("viewId--filterDialog"),
		provider,
		"Same provider instance remains in the map",
	);
});

// ============================================================
// Module: DialogManager - destroy() disposes all providers
// ============================================================
QUnit.module("DialogManager - destroy() disposes all providers", {
	beforeEach: function (this: SinonTestContext) {
		this.stub(DialogProvider.prototype, "open").resolves();
	},
});

QUnit.test(
	"all opened providers are destroyed and the map is cleared",
	function (this: SinonTestContext, assert: Assert) {
		const destroySpy = this.spy(DialogProvider.prototype, "destroy");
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
			internals(manager)._dialogs.size,
			2,
			"Two providers tracked before destroy",
		);

		manager.destroy();

		assert.strictEqual(
			internals(manager)._dialogs.size,
			0,
			"Internal map is cleared after destroy",
		);
		assert.ok(destroySpy.calledOn(providerA), "providerA.destroy() was invoked");
		assert.ok(destroySpy.calledOn(providerB), "providerB.destroy() was invoked");
	},
);
