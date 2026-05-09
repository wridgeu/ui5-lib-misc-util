import DialogManager from "ui5/misc/util/dialog/DialogManager";
import DialogProvider, { type IDialogProvider } from "ui5/misc/util/dialog/DialogProvider";

import type Component from "sap/ui/core/Component";
import type View from "sap/ui/core/mvc/View";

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
	_openOrder: string[];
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

QUnit.test(
	"resolves module IDs from component namespace for both fragment and controller base paths",
	(assert: Assert) => {
		// Fragment and controller paths both flow through the same
		// _resolveModuleId logic: `<appId>.<basePath>.<name>` with slashes
		// converted to dots. Covering both in one parameterised test locks
		// in the shared contract without duplicating boilerplate.
		const mockComponent = asComponent({
			getManifestEntry: (path?: string) => {
				if (path === "/sap.app/id") return "com.example.myapp";
				return undefined;
			},
		});
		const manager = new DialogManager(mockComponent);

		const cases: [string, string, string][] = [
			["CreateItem", "view/dialogs", "com.example.myapp.view.dialogs.CreateItem"],
			[
				"CreateItemController",
				"controller/dialogs",
				"com.example.myapp.controller.dialogs.CreateItemController",
			],
		];

		for (const [name, basePath, expected] of cases) {
			assert.strictEqual(
				internals(manager)._resolveModuleId(name, basePath),
				expected,
				`resolves "${name}" under "${basePath}"`,
			);
		}

		manager.destroy();
	},
);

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

	// `assert.expect(0)` + try/catch rather than `assert.ok(true)` so a
	// silent throw inside destroy() fails the test instead of passing
	// trivially.
	assert.expect(0);
	const manager = new DialogManager(mockComponent);
	try {
		manager.destroy();
	} catch (error) {
		assert.ok(false, `destroy() threw: ${String(error)}`);
	}
});

QUnit.test(
	"open() throws after destroy() so a stale Promise continuation cannot load a fragment against a torn-down component",
	(assert: Assert) => {
		const manager = new DialogManager(makeMockComponent());
		manager.destroy();

		assert.throws(
			() =>
				manager.open({
					id: "stale",
					rootView: makeMockRootView(),
					configuration: { fragmentName: "Stale", cacheMode: "destroy" },
				}),
			/destroyed/,
			"open() throws a 'destroyed' error mirroring ManagedObject convention",
		);
	},
);

// ============================================================
// Module: DialogManager - regression: destroy-mode double-open guard
// ============================================================
let doubleOpenManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - regression: destroy-mode double-open guard", {
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").resolves();
		doubleOpenManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		doubleOpenManager.destroy();
	},
});

QUnit.test(
	"two rapid open() calls return the same provider instance",
	function (this: sinon.SinonSandbox, assert: Assert) {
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
// Module: DialogManager - registry cleanup on open() rejection
// ============================================================
let rejectionManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - registry cleanup on open() rejection", {
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").rejects(new Error("simulated open failure"));
		rejectionManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		rejectionManager.destroy();
	},
});

QUnit.test(
	"failed first open removes the provider from the registry and stack",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const props = {
			id: "failingDialog",
			rootView: makeMockRootView(),
			configuration: {
				fragmentName: "Failing",
				cacheMode: "destroy" as const,
			},
		};

		rejectionManager.open(props);

		// The manager's catch handler runs in a microtask after open() rejects.
		// Yield twice to flush both the rejection and the catch.
		await Promise.resolve();
		await Promise.resolve();

		assert.strictEqual(
			internals(rejectionManager)._dialogs.size,
			0,
			"Registry is empty after rejection",
		);
		assert.strictEqual(
			internals(rejectionManager)._openOrder.length,
			0,
			"Open-order stack is empty after rejection",
		);
	},
);

QUnit.test(
	"retry after rejection produces a fresh provider instance",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const props = {
			id: "retryDialog",
			rootView: makeMockRootView(),
			configuration: {
				fragmentName: "Retry",
				cacheMode: "destroy" as const,
			},
		};

		const first = rejectionManager.open(props);
		await Promise.resolve();
		await Promise.resolve();

		const second = rejectionManager.open(props);

		assert.notStrictEqual(
			second,
			first,
			"Second open() returns a fresh provider, not the corrupt one",
		);
		assert.strictEqual(
			internals(rejectionManager)._dialogs.get("viewId--retryDialog"),
			second,
			"The fresh provider is registered under the same id",
		);
	},
);

QUnit.test(
	"failed first open of a reuse-mode provider also clears the cache",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const props = {
			id: "reuseFailingDialog",
			rootView: makeMockRootView(),
			configuration: {
				fragmentName: "ReuseFailing",
				cacheMode: "reuse" as const,
			},
		};

		const first = rejectionManager.open(props);
		await Promise.resolve();
		await Promise.resolve();

		assert.strictEqual(
			internals(rejectionManager)._dialogs.size,
			0,
			"Reuse-mode provider is not cached when its first open fails",
		);

		const second = rejectionManager.open(props);
		assert.notStrictEqual(
			second,
			first,
			"Retry produces a fresh provider instead of returning the half-built one",
		);
	},
);

// ============================================================
// Module: DialogManager - re-open rejection in reuse mode
// ============================================================
QUnit.module("DialogManager - re-open rejection in reuse mode");

QUnit.test(
	"failed re-open of a cached reuse-mode provider evicts the cache and rejects pending once() promises",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Distinct setup: first open succeeds (so the provider gets cached),
		// second open rejects (so the re-open hits the catch path under test).
		const openStub = this.stub(DialogProvider.prototype, "open");
		openStub.onFirstCall().resolves();
		openStub.onSecondCall().rejects(new Error("simulated re-open failure"));

		const manager = new DialogManager(makeMockComponent());
		const props = {
			id: "reuseRejoinDialog",
			rootView: makeMockRootView(),
			configuration: {
				fragmentName: "ReuseRejoin",
				cacheMode: "reuse" as const,
			},
		};

		const first = manager.open(props);
		await Promise.resolve();
		await Promise.resolve();
		assert.strictEqual(
			internals(manager)._dialogs.size,
			1,
			"Provider cached after successful first open",
		);

		// Second open: cached provider re-opens, fails. Pending once() must reject.
		const second = manager.open(props);
		const onceRejection = second.once("ANY").catch((err: unknown) => err);
		await Promise.resolve();
		await Promise.resolve();
		await Promise.resolve();

		assert.strictEqual(second, first, "Same cached provider returned synchronously");
		assert.strictEqual(
			internals(manager)._dialogs.size,
			0,
			"Cache evicted after re-open failure",
		);

		const rejected = await onceRejection;
		assert.ok(rejected instanceof Error, "Pending once() promise rejected, did not hang");

		manager.destroy();
	},
);

// ============================================================
// Module: DialogManager - open() with cacheMode reuse
// ============================================================
let reuseManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - open() with cacheMode reuse", {
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").resolves();
		reuseManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		reuseManager.destroy();
	},
});

QUnit.test(
	"returns same provider and calls updateData on second open",
	function (this: sinon.SinonSandbox, assert: Assert) {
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
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").resolves();
		destroyInitialManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		destroyInitialManager.destroy();
	},
});

QUnit.test(
	"creates, stores, opens and wires one-shot close handlers",
	function (this: sinon.SinonSandbox, assert: Assert) {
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
		// The provider only ever fires CLOSE; INTERNAL_CLOSE flows through
		// the dialog and is translated to CLOSE by the unified close
		// listener inside DialogProvider.open(), so the manager only needs
		// the CLOSE registration.
		const onceEvents = attachOnceSpy.getCalls().map((c) => c.args[0] as string);
		assert.ok(
			onceEvents.includes("CLOSE"),
			"attachEventOnce('CLOSE') registered for destroy-mode close cleanup",
		);
		assert.notOk(
			onceEvents.includes("INTERNAL_CLOSE"),
			"INTERNAL_CLOSE is NOT registered on the provider (provider only fires CLOSE)",
		);
	},
);

// ============================================================
// Module: DialogManager - onDialogClose cleans up destroy-mode providers
// ============================================================
let onCloseManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - onDialogClose cleans up destroy-mode providers", {
	beforeEach: function (this: sinon.SinonSandbox) {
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
let disposeAllManager: InstanceType<typeof DialogManager> | undefined;

QUnit.module("DialogManager - destroy() disposes all providers", {
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").resolves();
	},
	afterEach: () => {
		// Safety net in case a failing assertion prevents the test from
		// reaching its own destroy() call. destroy() is idempotent.
		if (disposeAllManager) {
			try {
				disposeAllManager.destroy();
			} catch {
				/* already disposed */
			}
			disposeAllManager = undefined;
		}
	},
});

QUnit.test(
	"all opened providers are destroyed and the map is cleared",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const destroySpy = this.spy(DialogProvider.prototype, "destroy");
		disposeAllManager = new DialogManager(makeMockComponent());
		const manager = disposeAllManager;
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

// ============================================================
// Module: DialogManager - closeLatest()
// ============================================================
let closeLatestManager: InstanceType<typeof DialogManager>;

const openDestroyDialog = (
	manager: InstanceType<typeof DialogManager>,
	rootView: View,
	id: string,
): IDialogProvider =>
	manager.open({
		id,
		rootView,
		configuration: {
			fragmentName: id,
			cacheMode: "destroy",
		},
	});

const openReuseDialog = (
	manager: InstanceType<typeof DialogManager>,
	rootView: View,
	id: string,
): IDialogProvider =>
	manager.open({
		id,
		rootView,
		configuration: {
			fragmentName: id,
			cacheMode: "reuse",
		},
	});

QUnit.module("DialogManager - closeLatest()", {
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").resolves();
		// Stub close() to fire CLOSE so the manager's close-event listener
		// runs and the splice-by-id stack maintenance can be observed.
		this.stub(DialogProvider.prototype, "close").callsFake(function (this: DialogProvider) {
			providerInternals(this).fireEvent("CLOSE");
		});
		closeLatestManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		closeLatestManager.destroy();
	},
});

QUnit.test("returns false and is a no-op when no dialog is open", (assert: Assert) => {
	assert.notOk(closeLatestManager.closeLatest(), "returns false on empty stack");
	assert.strictEqual(
		internals(closeLatestManager)._openOrder.length,
		0,
		"Open-order stack remains empty",
	);
});

QUnit.test(
	"closes the most recently opened dialog and returns true",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const rootView = makeMockRootView();

		const first = openDestroyDialog(closeLatestManager, rootView, "first");
		const second = openDestroyDialog(closeLatestManager, rootView, "second");
		const third = openDestroyDialog(closeLatestManager, rootView, "third");

		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			3,
			"Three dialogs are tracked in open order",
		);

		const result = closeLatestManager.closeLatest();

		assert.ok(result, "closeLatest() returns true");
		assert.strictEqual(closeStub.callCount, 1, "Exactly one close() call was made");
		assert.ok(closeStub.calledOn(third), "close() targeted the third (topmost) provider");
		assert.notOk(closeStub.calledOn(first), "first provider was not closed");
		assert.notOk(closeStub.calledOn(second), "second provider was not closed");
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			2,
			"Stack length decreased to two after the close-event splice",
		);
	},
);

QUnit.test(
	"successive closeLatest() calls dismiss dialogs in LIFO order",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const rootView = makeMockRootView();

		const first = openDestroyDialog(closeLatestManager, rootView, "first");
		const second = openDestroyDialog(closeLatestManager, rootView, "second");
		const third = openDestroyDialog(closeLatestManager, rootView, "third");

		closeLatestManager.closeLatest();
		closeLatestManager.closeLatest();

		assert.strictEqual(closeStub.callCount, 2, "Two providers were closed");
		assert.ok(closeStub.getCall(0).calledOn(third), "First closeLatest() closed the third");
		assert.ok(closeStub.getCall(1).calledOn(second), "Second closeLatest() closed the second");
		assert.notOk(closeStub.calledOn(first), "first provider remains open");
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			1,
			"One dialog remains in the stack",
		);
	},
);

QUnit.test(
	"explicit close of a middle dialog removes it via splice (not pop)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const rootView = makeMockRootView();

		const first = openDestroyDialog(closeLatestManager, rootView, "first");
		const second = openDestroyDialog(closeLatestManager, rootView, "second");
		const third = openDestroyDialog(closeLatestManager, rootView, "third");

		// Out-of-order close: dismiss the middle dialog directly. Pre-fix
		// PopupHandler.js bug: a blind pop() would remove the third id from
		// the top of the stack while the actual middle dialog stayed in.
		// The splice-by-id implementation must remove the second id at its
		// real index (1), leaving [first, third].
		second.close();

		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			2,
			"Stack shrank to two after the explicit middle close",
		);

		closeLatestManager.closeLatest();

		assert.strictEqual(closeStub.callCount, 2, "close() was invoked twice in total");
		assert.ok(
			closeStub.getCall(1).calledOn(third),
			"closeLatest() targeted the real top (third), not the already-closed middle",
		);
		assert.notOk(closeStub.calledOn(first), "first provider remains open");
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			1,
			"Only the first dialog remains",
		);
	},
);

QUnit.test(
	"destroy-mode: opening the same id twice (with close in between) pushes and removes correctly",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const rootView = makeMockRootView();

		const firstInstance = openDestroyDialog(closeLatestManager, rootView, "destroyDialog");
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			1,
			"Stack contains the dialog after the first open",
		);

		closeLatestManager.closeLatest();
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"Stack is empty after the close completes",
		);

		const secondInstance = openDestroyDialog(closeLatestManager, rootView, "destroyDialog");
		assert.notStrictEqual(
			secondInstance,
			firstInstance,
			"Destroy mode produces a fresh provider on the second open",
		);
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			1,
			"Stack contains the freshly opened dialog",
		);

		closeLatestManager.closeLatest();
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"Stack is empty after the second close",
		);
		assert.strictEqual(closeStub.callCount, 2, "close() was invoked twice across the cycles");
	},
);

QUnit.test(
	"reuse-mode: opening the same id twice (with close in between) pushes and removes correctly",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const rootView = makeMockRootView();

		const firstInstance = openReuseDialog(closeLatestManager, rootView, "reuseDialog");
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			1,
			"Stack contains the dialog after the first open",
		);

		closeLatestManager.closeLatest();
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"Stack is empty after the close completes",
		);

		const secondInstance = openReuseDialog(closeLatestManager, rootView, "reuseDialog");
		assert.strictEqual(
			secondInstance,
			firstInstance,
			"Reuse mode returns the cached provider on the second open",
		);
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			1,
			"Stack contains the re-opened dialog after the second push",
		);

		closeLatestManager.closeLatest();
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"Stack is empty after the second close",
		);
		assert.strictEqual(closeStub.callCount, 2, "close() was invoked twice across the cycles");
	},
);

QUnit.test(
	"destroy() clears the stack and does not error when dialogs are still open",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const rootView = makeMockRootView();

		openDestroyDialog(closeLatestManager, rootView, "first");
		openDestroyDialog(closeLatestManager, rootView, "second");
		openReuseDialog(closeLatestManager, rootView, "third");

		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			3,
			"Three dialogs tracked before destroy",
		);

		// Wrap in try/catch so a silent throw is surfaced; `_openOrder`
		// length afterwards is the main observable invariant, but the
		// "did destroy throw" bit is equally important.
		let destroyThrew = false;
		try {
			closeLatestManager.destroy();
		} catch (error) {
			destroyThrew = true;
			assert.ok(false, `destroy() with pending open dialogs threw: ${String(error)}`);
		}
		assert.notOk(destroyThrew, "destroy() with pending open dialogs completed without error");

		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"Stack is empty after destroy",
		);

		// Reassign so afterEach destroy() is a no-op on the already-disposed manager.
		closeLatestManager = new DialogManager(makeMockComponent());
	},
);
