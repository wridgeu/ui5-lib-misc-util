import DialogManager, {
	type CacheMode,
	type DependentTarget,
} from "ui5/misc/util/dialog/DialogManager";
import DialogProvider, { type DialogHandle } from "ui5/misc/util/dialog/DialogProvider";

import type Component from "sap/ui/core/Component";
import type Control from "sap/ui/core/Control";
import type View from "sap/ui/core/mvc/View";

// ---------------------------------------------------------------------
// Typed mock shapes. DialogManager only touches a tiny slice of the
// Component and View APIs in tests; we declare that slice and funnel
// the mocks through a single `unknown` cast at the boundary.
// ---------------------------------------------------------------------

interface MockComponent {
	getManifestEntry(path?: string): string | undefined;
}

interface MockOwner {
	getId(): string;
	createId(id: string): string;
	getLocalId(sId: string): string | null;
}

interface DialogManagerInternals {
	_dialogs: Map<string, InstanceType<typeof DialogProvider>>;
	_openOrder: string[];
	_resolveModuleId(name: string, basePath: string): string;
}

interface DialogProviderInternals {
	fireEvent(name: string): void;
	_dialogModuleId: string;
	_controllerModuleId?: string;
	_data: unknown;
}

type AnyProvider = InstanceType<typeof DialogProvider> | DialogHandle;

const internals = (m: InstanceType<typeof DialogManager>) => m as unknown as DialogManagerInternals;

const providerInternals = (p: AnyProvider) => p as unknown as DialogProviderInternals;

const asComponent = (c: MockComponent) => c as unknown as Component;
const asView = (v: MockOwner) => v as unknown as View;

// Shared mock helpers for the open()-related test modules below.
const makeMockComponent = (): Component =>
	asComponent({
		getManifestEntry: () => "com.example.myapp",
	});

const makeMockOwner = (): View =>
	asView({
		getId: () => "viewId",
		createId: (id: string) => `viewId--${id}`,
		getLocalId: (sId: string) =>
			sId.startsWith("viewId--") ? sId.slice("viewId--".length) : null,
	} satisfies MockOwner);

// ============================================================
// Module: DialogManager
// ============================================================
QUnit.module("DialogManager");

QUnit.test(
	"resolves module IDs from component namespace for both fragment and controller base paths",
	(assert: Assert) => {
		// Fragment and controller paths both flow through the same
		// _resolveModuleId logic: `<appId>.<basePath>.<name>` with slashes
		// converted to dots.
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

QUnit.test(
	"uses custom base paths when provided",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(DialogProvider.prototype, "open").resolves();
		const manager = new DialogManager(makeMockComponent(), {
			fragmentBasePath: "fragments",
			controllerBasePath: "controllers",
		});

		const provider = providerInternals(
			manager.open({
				id: "myDialog",
				owner: makeMockOwner(),
				fragmentName: "MyDialog",
				controllerName: "MyController",
			}),
		);

		assert.strictEqual(
			provider._dialogModuleId,
			"com.example.myapp.fragments.MyDialog",
			"Custom fragment base path used",
		);
		assert.strictEqual(
			provider._controllerModuleId,
			"com.example.myapp.controllers.MyController",
			"Custom controller base path used",
		);

		manager.destroy();
	},
);

QUnit.test(
	"falls back to getMetadata().getComponentName() when /sap.app/id is absent",
	(assert: Assert) => {
		const mockComponent = {
			getManifestEntry: () => undefined,
			getMetadata: () => ({ getComponentName: () => "com.example.fallback" }),
		} as unknown as Component;
		const manager = new DialogManager(mockComponent);

		assert.strictEqual(
			internals(manager)._resolveModuleId("Confirm", "view/dialogs"),
			"com.example.fallback.view.dialogs.Confirm",
			"resolves namespace from component metadata when sap.app.id is absent",
		);

		manager.destroy();
	},
);

QUnit.test(
	"absoluteModuleNames passes fragmentName and controllerName through unmodified",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(DialogProvider.prototype, "open").resolves();
		const cacheMode: CacheMode = "destroy";
		const dependentTarget: DependentTarget = "owner";
		const manager = new DialogManager(makeMockComponent());

		const provider = providerInternals(
			manager.open({
				id: "sharedDialog",
				owner: makeMockOwner(),
				fragmentName: "other.reuse.lib.view.SharedConfirm",
				controllerName: "other.reuse.lib.controller.SharedConfirm",
				absoluteModuleNames: true,
				cacheMode,
				dependentTarget,
			}),
		);

		assert.strictEqual(
			provider._dialogModuleId,
			"other.reuse.lib.view.SharedConfirm",
			"fragmentName kept verbatim",
		);
		assert.strictEqual(
			provider._controllerModuleId,
			"other.reuse.lib.controller.SharedConfirm",
			"controllerName kept verbatim",
		);

		manager.destroy();
	},
);

QUnit.test(
	"open() throws after destroy() so a stale Promise continuation cannot load a fragment against a torn-down component",
	(assert: Assert) => {
		const manager = new DialogManager(makeMockComponent());
		assert.strictEqual(manager.isDestroyed(), false, "isDestroyed() is false initially");
		manager.destroy();
		assert.strictEqual(manager.isDestroyed(), true, "isDestroyed() is true after destroy()");

		assert.throws(
			() =>
				manager.open({
					id: "stale",
					owner: makeMockOwner(),
					fragmentName: "Stale",
					cacheMode: "destroy",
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
			owner: makeMockOwner(),
			data: { orderId: "4711" },
			fragmentName: "EditOrder",
			controllerName: "EditOrder",
			cacheMode: "destroy" as const,
		};

		const first = doubleOpenManager.open(props);
		const second = doubleOpenManager.open(props);

		assert.strictEqual(second, first, "Second open() returns the cached provider instance");
		assert.strictEqual(
			internals(doubleOpenManager)._dialogs.size,
			1,
			"Only one provider is tracked in the internal map",
		);

		// Expected createDialogId calls:
		//   open() call #1: 1 (manager) + 1 (ctor) = 2
		//   open() call #2: 1 (manager) + 0         = 3
		// A second provider would add a ctor call.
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
			owner: makeMockOwner(),
			fragmentName: "Failing",
			cacheMode: "destroy" as const,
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
			owner: makeMockOwner(),
			fragmentName: "Retry",
			cacheMode: "destroy" as const,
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
			owner: makeMockOwner(),
			fragmentName: "ReuseFailing",
			cacheMode: "reuse" as const,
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
			owner: makeMockOwner(),
			fragmentName: "ReuseRejoin",
			cacheMode: "reuse" as const,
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

		const owner = makeMockOwner();
		const first = reuseManager.open({
			id: "filterDialog",
			owner,
			data: { filter: "A" },
			fragmentName: "Filter",
			controllerName: "Filter",
			cacheMode: "reuse",
		});

		const second = reuseManager.open({
			id: "filterDialog",
			owner,
			data: { filter: "B" },
			fragmentName: "Filter",
			controllerName: "Filter",
			cacheMode: "reuse",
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

QUnit.test("a reopen without data keeps the data set through updateData()", (assert: Assert) => {
	const props = {
		id: "filterDialog",
		owner: makeMockOwner(),
		fragmentName: "Filter",
		cacheMode: "reuse" as const,
	};

	const provider = reuseManager.open({ ...props, data: { filter: "A" } });
	provider.updateData({ filter: "B" });
	reuseManager.open(props);

	assert.deepEqual(
		providerInternals(provider)._data,
		{ filter: "B" },
		"The updateData() payload survives a reopen that passes no data",
	);
});

QUnit.test(
	"a reuse provider the consumer destroyed is replaced on the next open",
	(assert: Assert) => {
		const owner = makeMockOwner();
		const props = {
			id: "filterDialog",
			owner,
			fragmentName: "Filter",
			cacheMode: "reuse" as const,
		};

		const first = reuseManager.open(props);
		first.destroy();
		const second = reuseManager.open(props);

		assert.notStrictEqual(second, first, "A destroyed provider is not handed out again");
		assert.deepEqual(
			[...internals(reuseManager)._dialogs.values()],
			[second],
			"Only the new provider is cached",
		);
	},
);

QUnit.test(
	"a destroyed provider's late open() rejection keeps its replacement cached",
	async (assert: Assert) => {
		const openStub = DialogProvider.prototype.open as sinon.SinonStub;
		let rejectFirstOpen: (reason: Error) => void = () => undefined;
		openStub.onFirstCall().returns(
			new Promise<void>((_resolve, reject) => {
				rejectFirstOpen = reject;
			}),
		);
		const props = {
			id: "filterDialog",
			owner: makeMockOwner(),
			fragmentName: "Filter",
			cacheMode: "reuse" as const,
		};

		const first = reuseManager.open(props);
		first.destroy();
		const second = reuseManager.open(props);
		rejectFirstOpen(new Error("onData failed after destroy"));
		await Promise.resolve();
		await Promise.resolve();

		assert.deepEqual(
			[...internals(reuseManager)._dialogs.values()],
			[second],
			"The replacement stays cached",
		);
	},
);

QUnit.test(
	"a repeat open without cacheMode re-opens a cached reuse provider with the new data",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const openStub = DialogProvider.prototype.open as sinon.SinonStub;
		const updateDataSpy = this.spy(DialogProvider.prototype, "updateData");
		const owner = makeMockOwner();

		const first = reuseManager.open({
			id: "filterDialog",
			owner,
			data: { filter: "A" },
			fragmentName: "Filter",
			cacheMode: "reuse",
		});
		providerInternals(first).fireEvent("CLOSE");

		const second = reuseManager.open({
			id: "filterDialog",
			owner,
			data: { filter: "B" },
			fragmentName: "Filter",
		});

		assert.ok(second === first, "Second open() returns the cached provider");
		assert.strictEqual(openStub.callCount, 2, "The cached provider is re-opened");
		assert.strictEqual(updateDataSpy.callCount, 1, "updateData is invoked once");
		assert.deepEqual(
			updateDataSpy.firstCall.args[0],
			{ filter: "B" },
			"updateData receives the new data payload",
		);
	},
);

QUnit.test(
	"a repeat open with cacheMode reuse does not re-open a cached destroy provider",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const openStub = DialogProvider.prototype.open as sinon.SinonStub;
		const updateDataSpy = this.spy(DialogProvider.prototype, "updateData");
		const owner = makeMockOwner();

		const first = reuseManager.open({
			id: "orderDetails",
			owner,
			fragmentName: "Order",
			cacheMode: "destroy",
		});
		const second = reuseManager.open({
			id: "orderDetails",
			owner,
			fragmentName: "Order",
			cacheMode: "reuse",
		});

		assert.ok(second === first, "Second open() returns the cached provider");
		assert.strictEqual(
			openStub.callCount,
			1,
			"The open destroy-mode provider is not re-opened",
		);
		assert.strictEqual(updateDataSpy.callCount, 0, "updateData is not invoked");
		assert.strictEqual(
			internals(reuseManager)._dialogs.size,
			1,
			"Only one provider is tracked",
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
			owner: makeMockOwner(),
			data: { id: 1 },
			fragmentName: "EditOrder",
			controllerName: "EditOrder",
			cacheMode: "destroy",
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
		owner: makeMockOwner(),
		fragmentName: "EditOrder",
		controllerName: "EditOrder",
		cacheMode: "destroy",
	});

	assert.strictEqual(internals(onCloseManager)._dialogs.size, 1, "Provider tracked before close");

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
		owner: makeMockOwner(),
		fragmentName: "Filter",
		controllerName: "Filter",
		cacheMode: "reuse",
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
		disposeAllManager?.destroy();
		disposeAllManager = undefined;
	},
});

QUnit.test(
	"all opened providers are destroyed and the map is cleared",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const destroySpy = this.spy(DialogProvider.prototype, "destroy");
		disposeAllManager = new DialogManager(makeMockComponent());
		const manager = disposeAllManager;
		const owner = makeMockOwner();

		const providerA = manager.open({
			id: "dialogA",
			owner,
			fragmentName: "DialogA",
			cacheMode: "destroy",
		});
		const providerB = manager.open({
			id: "dialogB",
			owner,
			fragmentName: "DialogB",
			cacheMode: "reuse",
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
	owner: View,
	id: string,
): DialogHandle =>
	manager.open({
		id,
		owner,
		fragmentName: id,
		cacheMode: "destroy",
	});

const openReuseDialog = (
	manager: InstanceType<typeof DialogManager>,
	owner: View,
	id: string,
): DialogHandle =>
	manager.open({
		id,
		owner,
		fragmentName: id,
		cacheMode: "reuse",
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
});

QUnit.test(
	"closes the most recently opened dialog and returns true",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const owner = makeMockOwner();

		const first = openDestroyDialog(closeLatestManager, owner, "first");
		const second = openDestroyDialog(closeLatestManager, owner, "second");
		const third = openDestroyDialog(closeLatestManager, owner, "third");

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
		const owner = makeMockOwner();

		const first = openDestroyDialog(closeLatestManager, owner, "first");
		const second = openDestroyDialog(closeLatestManager, owner, "second");
		const third = openDestroyDialog(closeLatestManager, owner, "third");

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
		const owner = makeMockOwner();

		const first = openDestroyDialog(closeLatestManager, owner, "first");
		const second = openDestroyDialog(closeLatestManager, owner, "second");
		const third = openDestroyDialog(closeLatestManager, owner, "third");

		// Out-of-order close: dismissing the middle dialog must splice its id
		// at index 1 (a pop() would remove the top id), leaving [first, third].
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
		const owner = makeMockOwner();

		const firstInstance = openDestroyDialog(closeLatestManager, owner, "destroyDialog");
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

		const secondInstance = openDestroyDialog(closeLatestManager, owner, "destroyDialog");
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
		const owner = makeMockOwner();

		const firstInstance = openReuseDialog(closeLatestManager, owner, "reuseDialog");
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

		const secondInstance = openReuseDialog(closeLatestManager, owner, "reuseDialog");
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
		const owner = makeMockOwner();

		openDestroyDialog(closeLatestManager, owner, "first");
		openDestroyDialog(closeLatestManager, owner, "second");
		openReuseDialog(closeLatestManager, owner, "third");

		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			3,
			"Three dialogs tracked before destroy",
		);

		closeLatestManager.destroy();

		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"Stack is empty after destroy",
		);
	},
);

// ============================================================
// Module: DialogManager - openPopover()
// ============================================================

interface MockNode {
	getId(): string;
	getParent(): MockNode | null;
	isA(type: string): boolean;
	createId?(localId: string): string;
	getLocalId?(sId: string): string | null;
}

const asControl = (n: MockNode) => n as unknown as Control;

const makeMockControl = (id: string, parent: MockNode | null): MockNode => ({
	getId: () => id,
	getParent: () => parent,
	isA: () => false,
});

const makeMockViewNode = (id: string, parent: MockNode | null): MockNode => ({
	getId: () => id,
	getParent: () => parent,
	isA: (type: string) => type === "sap.ui.core.mvc.View",
	createId: (localId: string) => `${id}--${localId}`,
	getLocalId: (sId: string) => (sId.startsWith(`${id}--`) ? sId.slice(id.length + 2) : null),
});

let openPopoverManager: InstanceType<typeof DialogManager>;

QUnit.module("DialogManager - openPopover()", {
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").resolves();
		openPopoverManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		openPopoverManager.destroy();
	},
});

QUnit.test("an explicit owner and id win over the derived popover id", (assert: Assert) => {
	const ctrl = asControl(makeMockControl("btn", null));
	openPopoverManager.openPopover(ctrl, "popover content", {
		owner: makeMockOwner(),
		id: "myPopover",
	});
	assert.deepEqual(
		[...internals(openPopoverManager)._dialogs.keys()],
		["viewId--myPopover"],
		"the provider is keyed by the explicit id scoped to the explicit owner",
	);
});

QUnit.test(
	"throws when no view is found in parent chain and owner is not provided",
	(assert: Assert) => {
		const ctrl = asControl(makeMockControl("btn", null));
		assert.throws(
			() => openPopoverManager.openPopover(ctrl, "content"),
			/openPopover: cannot derive owner view/,
			"throws with descriptive message",
		);
	},
);

QUnit.test("derives owner from the control's parent chain", (assert: Assert) => {
	const viewNode = makeMockViewNode("viewId", null);
	const containerNode = makeMockControl("viewId--panel", viewNode);
	const ctrl = asControl(makeMockControl("viewId--btn", containerNode));

	const provider = openPopoverManager.openPopover(ctrl, "content");
	assert.ok(
		provider instanceof DialogProvider,
		"returns a provider when owner is found via parent chain",
	);
	// The derived owner must also drive the derived id: asserting only the
	// return type let a crash inside _popoverId go unnoticed.
	assert.ok(
		internals(openPopoverManager)._dialogs.has("viewId--btn--popover"),
		"the parent-chain owner scopes the auto-generated id",
	);
});

QUnit.test(
	"auto-generates a stable scoped id from the docking control's local id",
	(assert: Assert) => {
		const ctrl = asControl(makeMockControl("viewId--btn", null));
		openPopoverManager.openPopover(ctrl, "content", { owner: makeMockOwner() });

		assert.ok(
			internals(openPopoverManager)._dialogs.has("viewId--btn--popover"),
			"dialog is keyed as owner-scoped local-id--popover",
		);
	},
);

QUnit.test("throws when manager has been destroyed", (assert: Assert) => {
	const ctrl = asControl(makeMockControl("viewId--btn", null));
	openPopoverManager.destroy();

	assert.throws(
		() => openPopoverManager.openPopover(ctrl, "content", { owner: makeMockOwner() }),
		/destroyed/,
		"throws after manager.destroy()",
	);
});

QUnit.module("DialogManager - close-animation, sync-close & closeLatest edge cases (#174)");

QUnit.test(
	"open() on a destroy-mode dialog during close animation replaces it with a fresh provider",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(DialogProvider.prototype, "open").resolves();
		const manager = new DialogManager(makeMockComponent());
		const owner = makeMockOwner();

		const first = openDestroyDialog(manager, owner, "animDialog") as DialogProvider;
		// Simulate close animation in progress (between beforeClose and afterClose).
		this.stub(first, "isClosing").returns(true);

		const second = openDestroyDialog(manager, owner, "animDialog") as DialogProvider;
		assert.notStrictEqual(
			second,
			first,
			"creates a fresh provider instead of returning the closing one",
		);
		assert.ok(first.isDestroyed(), "closing provider was destroyed");
		assert.strictEqual(
			internals(manager)._dialogs.get("viewId--animDialog"),
			second,
			"fresh provider owns the cache slot",
		);
		manager.destroy();
	},
);

QUnit.test(
	"open() cleans up _dialogs and _openOrder when provider fires CLOSE synchronously during open()",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(DialogProvider.prototype, "open").callsFake(function (this: DialogProvider) {
			providerInternals(this).fireEvent("CLOSE");
			return Promise.resolve();
		});
		const manager = new DialogManager(makeMockComponent());
		const owner = makeMockOwner();

		openDestroyDialog(manager, owner, "syncClose");

		assert.strictEqual(
			internals(manager)._dialogs.size,
			0,
			"_dialogs does not leak after synchronous close in open()",
		);
		assert.strictEqual(
			internals(manager)._openOrder.length,
			0,
			"_openOrder does not leak after synchronous close in open()",
		);
		manager.destroy();
	},
);

QUnit.test(
	"closeLatest() skips orphaned, destroyed reuse, and already-closing entries to close the next live dialog",
	function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(DialogProvider.prototype, "open").resolves();
		// Deliberately do NOT fire CLOSE synchronously (simulates async close animation).
		const closeStub = this.stub(DialogProvider.prototype, "close");
		const manager = new DialogManager(makeMockComponent());
		const owner = makeMockOwner();

		const bottom = openDestroyDialog(manager, owner, "bottom") as DialogProvider;
		const destroyedReuse = openReuseDialog(manager, owner, "deadReuse") as DialogProvider;
		const closingTop = openDestroyDialog(manager, owner, "closingTop") as DialogProvider;
		const liveTop = openDestroyDialog(manager, owner, "liveTop") as DialogProvider;

		// Simulate: (1) orphan id on top, (2) destroyed reuse provider still on _openOrder,
		// and (3) a topmost dialog whose close animation is already running (isClosing() === true).
		destroyedReuse.destroy();
		internals(manager)._openOrder.splice(1, 0, "viewId--deadReuse");
		this.stub(closingTop, "isClosing").returns(true);
		internals(manager)._openOrder.push("viewId--orphan");

		// First closeLatest() skips orphan and closes `liveTop`.
		assert.strictEqual(manager.closeLatest(), true, "first closeLatest closes liveTop");
		assert.ok(closeStub.firstCall.calledOn(liveTop), "targeted liveTop dialog");

		// Second closeLatest() skips already-closing `closingTop` and destroyed `deadReuse`, closing `bottom`.
		assert.strictEqual(manager.closeLatest(), true, "second closeLatest closes bottom");
		assert.ok(closeStub.secondCall.calledOn(bottom), "targeted bottom dialog underneath");
		assert.notOk(
			closeStub.calledOn(closingTop),
			"did not call close() on already-closing dialog",
		);
		assert.notOk(
			internals(manager)._dialogs.has("viewId--deadReuse"),
			"evicted destroyed reuse provider from _dialogs",
		);

		// Third closeLatest() returns false.
		assert.strictEqual(
			manager.closeLatest(),
			false,
			"returns false when no open dialogs remain",
		);
		manager.destroy();
	},
);

QUnit.module("DialogManager - P0 correctness regressions");

QUnit.test(
	"openPopover does not let extra option fields overwrite overlayType, id, owner, dockingControl, or content",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const manager = new DialogManager(makeMockComponent());
		const openSpy = this.stub(manager, "open").returns({} as DialogHandle);
		const owner = makeMockOwner();
		const ctrl = asControl(makeMockControl("viewId--btn", null));
		const otherCtrl = asControl(makeMockControl("viewId--other", null));

		manager.openPopover(ctrl, "real content", {
			owner,
			id: "realPopover",
			// Simulate a JS caller or cast passing fields that openPopover owns.
			...({
				overlayType: "Dialog",
				dockingControl: otherCtrl,
				content: "spoofed",
				placement: "Bottom",
			} as Record<string, unknown>),
		});

		assert.ok(openSpy.calledOnce, "delegated to open()");
		const passed = openSpy.firstCall.args[0] as unknown as Record<string, unknown>;
		assert.strictEqual(passed.overlayType, "Popover", "overlayType remains 'Popover'");
		assert.strictEqual(passed.id, "realPopover", "id preserved");
		assert.strictEqual(passed.owner, owner, "owner preserved");
		assert.strictEqual(passed.dockingControl, ctrl, "dockingControl preserved");
		assert.strictEqual(passed.content, "real content", "content preserved");
		assert.strictEqual(passed.placement, "Bottom", "legitimate extra option preserved");

		manager.destroy();
	},
);

QUnit.test(
	"_resolveModuleId normalizes slashes to dots in name as well as basePath",
	(assert: Assert) => {
		const manager = new DialogManager(makeMockComponent());

		assert.strictEqual(
			internals(manager)._resolveModuleId("sub/CreateItem", "view/dialogs"),
			"com.example.myapp.view.dialogs.sub.CreateItem",
			"slashes in name normalized to dots",
		);
		assert.strictEqual(
			internals(manager)._resolveModuleId("/nested/deep/Edit/", "/view/dialogs/"),
			"com.example.myapp.view.dialogs.nested.deep.Edit",
			"leading/trailing slashes trimmed and internal slashes normalized",
		);

		manager.destroy();
	},
);

QUnit.module("DialogManager - closeAll()", {
	beforeEach: function (this: sinon.SinonSandbox) {
		this.stub(DialogProvider.prototype, "open").resolves();
		this.stub(DialogProvider.prototype, "close").callsFake(function (this: DialogProvider) {
			providerInternals(this).fireEvent("CLOSE");
		});
		closeLatestManager = new DialogManager(makeMockComponent());
	},
	afterEach: () => {
		closeLatestManager.destroy();
	},
});

QUnit.test("is a no-op when no dialog is open", (assert: Assert) => {
	closeLatestManager.closeAll();
	assert.strictEqual(internals(closeLatestManager)._openOrder.length, 0, "stack remains empty");
});

QUnit.test(
	"closes all currently open dialogs in LIFO order without destroying the manager",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const owner = makeMockOwner();

		const first = openDestroyDialog(closeLatestManager, owner, "first");
		const second = openReuseDialog(closeLatestManager, owner, "second");
		const third = openDestroyDialog(closeLatestManager, owner, "third");

		closeLatestManager.closeAll();

		assert.strictEqual(closeStub.callCount, 3, "all three open dialogs were closed");
		assert.ok(closeStub.getCall(0).calledOn(third), "closed third first (LIFO)");
		assert.ok(closeStub.getCall(1).calledOn(second), "closed second next");
		assert.ok(closeStub.getCall(2).calledOn(first), "closed first last");
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"open stack is empty",
		);

		// Manager is not destroyed and reuse-mode dialog remains cached and reopenable.
		const reopened = openReuseDialog(closeLatestManager, owner, "second");
		assert.strictEqual(reopened, second, "reuse-mode provider is still cached and reopened");
		const fresh = openDestroyDialog(closeLatestManager, owner, "fourth");
		assert.ok(
			fresh instanceof DialogProvider,
			"manager can still open new dialogs after closeAll",
		);
	},
);

QUnit.test(
	"closeAll skips orphaned, destroyed, and already-closing entries",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const closeStub = DialogProvider.prototype.close as sinon.SinonStub;
		const owner = makeMockOwner();

		const live = openDestroyDialog(closeLatestManager, owner, "live") as DialogProvider;
		const closing = openDestroyDialog(closeLatestManager, owner, "closing") as DialogProvider;
		const deadReuse = openReuseDialog(closeLatestManager, owner, "deadReuse") as DialogProvider;

		this.stub(closing, "isClosing").returns(true);
		deadReuse.destroy();
		internals(closeLatestManager)._openOrder.push("viewId--deadReuse", "viewId--orphan");

		closeLatestManager.closeAll();

		assert.strictEqual(closeStub.callCount, 1, "only live dialog was closed");
		assert.ok(closeStub.firstCall.calledOn(live), "closed the live dialog");
		assert.strictEqual(
			internals(closeLatestManager)._openOrder.length,
			0,
			"stack fully cleared",
		);
		assert.notOk(
			internals(closeLatestManager)._dialogs.has("viewId--deadReuse"),
			"destroyed reuse provider evicted from cache",
		);
	},
);
