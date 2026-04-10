import Controller from "sap/ui/core/mvc/Controller";
import Fragment from "sap/ui/core/Fragment";
import Lib from "sap/ui/core/Lib";
import DialogProvider from "ui5/misc/util/dialog/DialogProvider";

import type Component from "sap/ui/core/Component";
import type Dialog from "sap/m/Dialog";
import type Popover from "sap/m/Popover";
import type View from "sap/ui/core/mvc/View";
import type AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

/**
 * Sinon-qunit-bridge injects `stub`, `spy`, `mock` onto the QUnit test
 * context (`this`) via a per-test sandbox that is auto-restored in afterEach.
 */
interface SinonTestContext {
	stub: sinon.SinonStubStatic;
	spy: sinon.SinonSpyStatic;
}

// ---------------------------------------------------------------------
// Test-internal mock shapes. These capture exactly the subset of the
// real UI5 APIs that DialogProvider touches in tests, so we can build
// minimal typed fakes and forward them through a single `unknown` cast
// at the boundary where they enter the strictly-typed constructor.
// ---------------------------------------------------------------------

interface MockView {
	getId(): string;
	createId(id: string): string;
	addDependent?: sinon.SinonSpy;
	removeDependent?: sinon.SinonSpy;
}

interface MockDialog {
	open: sinon.SinonSpy;
	close: sinon.SinonSpy;
	attachEvent: sinon.SinonSpy;
	attachEventOnce: sinon.SinonSpy;
	destroy: sinon.SinonSpy;
	addDependent: sinon.SinonSpy;
	isDestroyed(): boolean;
	openBy?: sinon.SinonSpy;
}

interface MockController {
	setOwnerComponent: sinon.SinonSpy;
	setFragmentId: sinon.SinonSpy;
	onInit: sinon.SinonSpy;
	onData: sinon.SinonStub;
	onBeforeRendering: sinon.SinonSpy;
	onAfterRendering: sinon.SinonSpy;
	onExit: sinon.SinonSpy;
}

// DialogProvider reaches into private state during a handful of
// regression tests. We expose that via a typed accessor rather than
// scattering untyped casts across the file.
interface DialogProviderInternals {
	isOpening: boolean;
	cancelPending: boolean;
	isOpened: boolean;
	_needsFocusRestore: boolean;
	data: object | null;
	fireEvent(name: string): void;
}

const internals = (p: InstanceType<typeof DialogProvider>) =>
	p as unknown as DialogProviderInternals;

// Shape of the fake UI5 Event passed to handlers in the once() tests.
interface FakeEvent {
	getParameter(key: string): unknown;
}

const asComponent = (c: object = {}) => c as unknown as Component;
const asView = (v: MockView) => v as unknown as View;
const asDialog = (d: MockDialog) => d as unknown as Dialog;
const asController = (c: MockController) => c as unknown as AbstractDialogController;

const createMockView = (): View => {
	const mock: MockView = {
		getId: () => "view",
		createId: (id: string) => `view--${id}`,
		addDependent: sinon.spy(),
		removeDependent: sinon.spy(),
	};
	return asView(mock);
};

const createMockDialog = (extras?: Partial<MockDialog>): MockDialog => ({
	open: sinon.spy(),
	close: sinon.spy(),
	attachEvent: sinon.spy(),
	attachEventOnce: sinon.spy(),
	destroy: sinon.spy(),
	addDependent: sinon.spy(),
	isDestroyed: () => false,
	...extras,
});

const createMockPopover = (): MockDialog => createMockDialog({ openBy: sinon.spy() });

const createMockController = (): MockController => ({
	setOwnerComponent: sinon.spy(),
	setFragmentId: sinon.spy(),
	onInit: sinon.spy(),
	onData: sinon.stub().resolves(),
	onBeforeRendering: sinon.spy(),
	onAfterRendering: sinon.spy(),
	onExit: sinon.spy(),
});

// ============================================================
// Module: DialogProvider
// ============================================================
QUnit.module("DialogProvider");

QUnit.test("should be loadable", function (assert: Assert) {
	assert.ok(DialogProvider, "Module is loaded");
});

QUnit.test("on() defers handlers when dialog not yet opened", function (assert: Assert) {
	const provider = new DialogProvider(asComponent(), {
		id: "test",
		rootView: asView({
			getId: () => "view",
			createId: (id: string) => `view--${id}`,
		}),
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

QUnit.test("onPersistent() defers persistent handlers", function (assert: Assert) {
	const provider = new DialogProvider(asComponent(), {
		id: "test",
		rootView: asView({
			getId: () => "view",
			createId: (id: string) => `view--${id}`,
		}),
		configuration: {
			fragmentName: "TestDialog",
		},
	});

	const handler = sinon.spy();
	const result = provider.onPersistent("CREATE", handler);

	assert.strictEqual(result, provider, "Returns this for chaining");

	provider.destroy();
});

QUnit.test("createDialogId generates scoped ID", function (assert: Assert) {
	const result = DialogProvider.createDialogId({
		id: "myDialog",
		rootView: asView({
			getId: () => "view",
			createId: (id: string) => `view--${id}`,
		}),
	});

	assert.strictEqual(result, "view--myDialog", "ID is scoped to view");
});

QUnit.test("createDialogId falls back to view ID when no id given", function (assert: Assert) {
	const result = DialogProvider.createDialogId({
		id: "",
		rootView: asView({
			getId: () => "viewId",
			createId: (id: string) => `view--${id}`,
		}),
	});

	assert.strictEqual(result, "viewId", "Falls back to view ID");
});

QUnit.test("chaining works with multiple on() calls", function (assert: Assert) {
	const provider = new DialogProvider(asComponent(), {
		id: "test",
		rootView: asView({
			getId: () => "view",
			createId: (id: string) => `view--${id}`,
		}),
		configuration: { fragmentName: "TestDialog" },
	});

	const result = provider
		.on("SAVE", () => {})
		.on("CANCEL", () => {})
		.onPersistent("CREATE", () => {});

	assert.strictEqual(result, provider, "Chaining returns same instance");

	provider.destroy();
});

// ============================================================
// Module: DialogProvider - regression: open() try/finally resets isOpening on error
// ============================================================
QUnit.module("DialogProvider - regression: open() try/finally resets isOpening on error");

QUnit.test(
	"isOpening is reset after Fragment.load rejects",
	async function (this: SinonTestContext, assert: Assert) {
		const fragmentLoad = this.stub(Fragment, "load").rejects(new Error("load failed"));

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			rootView: createMockView(),
			configuration: { fragmentName: "TestDialog" },
		});

		let caught: unknown;
		try {
			await provider.open();
		} catch (e) {
			caught = e;
		}

		assert.ok(caught instanceof Error, "open() rejected with an error");
		assert.strictEqual(
			internals(provider).isOpening,
			false,
			"isOpening flag is reset after error",
		);

		// A subsequent call to open() should attempt to run again (not be blocked).
		let secondCaught: unknown;
		try {
			await provider.open();
		} catch (e) {
			secondCaught = e;
		}
		assert.ok(
			secondCaught instanceof Error,
			"Subsequent open() is not blocked and attempts to run again",
		);
		assert.ok(
			fragmentLoad.callCount >= 2,
			"Fragment.load was invoked again on the second open() call",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: array fragment throws but doesn't leave isOpening stuck
// ============================================================
QUnit.module(
	"DialogProvider - regression: array fragment throws but doesn't leave isOpening stuck",
);

QUnit.test(
	"array return from Fragment.load throws with descriptive error",
	async function (this: SinonTestContext, assert: Assert) {
		this.stub(Fragment, "load").resolves([] as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			rootView: createMockView(),
			configuration: { fragmentName: "TestDialog" },
		});

		let caught: Error | undefined;
		try {
			await provider.open();
		} catch (e) {
			caught = e as Error;
		}

		assert.ok(caught instanceof Error, "open() rejected");
		assert.ok(
			caught && /single root control/i.test(caught.message),
			"error message mentions 'single root control'",
		);
		assert.strictEqual(
			internals(provider).isOpening,
			false,
			"isOpening flag is reset after error",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: focus restoration flag
// ============================================================
QUnit.module("DialogProvider - regression: focus restoration flag");

QUnit.test(
	"_needsFocusRestore is true for Popover-like control (has openBy)",
	async function (this: SinonTestContext, assert: Assert) {
		const popover = createMockPopover();
		this.stub(Fragment, "load").resolves(popover as unknown as Popover);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			rootView: createMockView(),
			configuration: {
				fragmentName: "TestPopover",
				closeEvents: ["afterClose"],
			},
		});

		await provider.open();

		assert.strictEqual(
			internals(provider)._needsFocusRestore,
			true,
			"_needsFocusRestore is true for Popover-like control",
		);

		provider.destroy();
	},
);

QUnit.test(
	"_needsFocusRestore is false for Dialog-like control (no openBy)",
	async function (this: SinonTestContext, assert: Assert) {
		const dialog = createMockDialog(); // no openBy
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			rootView: createMockView(),
			configuration: {
				fragmentName: "TestDialog",
				closeEvents: ["afterClose"],
			},
		});

		await provider.open();

		assert.strictEqual(
			internals(provider)._needsFocusRestore,
			false,
			"_needsFocusRestore is false for Dialog-like control",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - open() in reuse mode with existing dialog
// ============================================================
QUnit.module("DialogProvider - open() in reuse mode with existing dialog");

QUnit.test(
	"second open() reuses cached dialog and calls onData with latest data",
	async function (this: SinonTestContext, assert: Assert) {
		const dialog = createMockDialog();
		const controller = createMockController();
		const fragmentLoad = this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			rootView: createMockView(),
			data: { foo: 0 },
			configuration: {
				fragmentName: "TestDialog",
				controllerName: "TestController",
				cacheMode: "reuse",
				closeEvents: ["afterClose"],
			},
		});

		await provider.open();

		assert.strictEqual(fragmentLoad.callCount, 1, "Fragment.load called once on first open");
		assert.ok(controller.onData.calledOnce, "onData called once on first open");

		// Update data and reset spies/stubs to track second invocation cleanly.
		provider.updateData({ foo: 1 });
		controller.onData.resetHistory();
		fragmentLoad.resetHistory();

		// Simulate the dialog being closed so isOpened is false before reopening.
		internals(provider).isOpened = false;

		await provider.open();

		assert.ok(controller.onData.calledOnce, "onData called again on second open");
		assert.deepEqual(
			controller.onData.firstCall.args[0],
			{ foo: 1 },
			"onData called with latest data",
		);
		assert.strictEqual(
			fragmentLoad.callCount,
			0,
			"Fragment.load NOT called a second time (cached path)",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - close() deferred when still opening (cancelPending path)
// ============================================================
QUnit.module("DialogProvider - close() deferred when still opening (cancelPending path)");

QUnit.test(
	"close() during open sets cancelPending and CLOSE fires after open completes",
	async function (this: SinonTestContext, assert: Assert) {
		const dialog = createMockDialog();
		let resolveLoad!: (value: unknown) => void;
		const pending = new Promise((resolve) => {
			resolveLoad = resolve;
		});
		this.stub(Fragment, "load").returns(pending as unknown as ReturnType<typeof Fragment.load>);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			rootView: createMockView(),
			configuration: {
				fragmentName: "TestDialog",
				closeEvents: ["afterClose"],
			},
		});

		let closeEventFired = false;
		provider.attachEvent("CLOSE", () => {
			closeEventFired = true;
		});

		// Fire-and-forget open()
		const openPromise = provider.open();

		// Immediately call close while still opening
		provider.close();
		assert.strictEqual(
			internals(provider).cancelPending,
			true,
			"cancelPending is set while opening",
		);
		assert.notOk(closeEventFired, "CLOSE event has not fired yet (open still pending)");

		// Resolve the deferred Fragment.load and let open() complete.
		resolveLoad(dialog);
		await openPromise;

		assert.ok(closeEventFired, "CLOSE event fires after open() completes");
		assert.strictEqual(
			internals(provider).cancelPending,
			false,
			"cancelPending is reset after CLOSE fires",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - getController/getCacheMode/updateData accessors
// ============================================================
QUnit.module("DialogProvider - getController/getCacheMode/updateData accessors");

QUnit.test("getCacheMode returns configured cacheMode", function (assert: Assert) {
	const providerDefault = new DialogProvider(asComponent(), {
		id: "test",
		rootView: createMockView(),
		configuration: { fragmentName: "TestDialog" },
	});
	assert.strictEqual(providerDefault.getCacheMode(), "destroy", "Default cacheMode is 'destroy'");
	providerDefault.destroy();

	const providerReuse = new DialogProvider(asComponent(), {
		id: "test",
		rootView: createMockView(),
		configuration: {
			fragmentName: "TestDialog",
			cacheMode: "reuse",
		},
	});
	assert.strictEqual(
		providerReuse.getCacheMode(),
		"reuse",
		"Configured cacheMode 'reuse' is returned",
	);
	providerReuse.destroy();
});

QUnit.test("updateData replaces internal data payload", function (assert: Assert) {
	const provider = new DialogProvider(asComponent(), {
		id: "test",
		rootView: createMockView(),
		data: { initial: true },
		configuration: { fragmentName: "TestDialog" },
	});

	const next = { foo: 1 };
	provider.updateData(next);

	assert.strictEqual(internals(provider).data, next, "Internal data matches updated payload");

	provider.destroy();
});

QUnit.test("getController returns undefined before open()", function (assert: Assert) {
	const provider = new DialogProvider(asComponent(), {
		id: "test",
		rootView: createMockView(),
		configuration: {
			fragmentName: "TestDialog",
			controllerName: "TestController",
		},
	});

	assert.strictEqual(
		provider.getController(),
		undefined,
		"getController() returns undefined before open()",
	);

	provider.destroy();
});

// ============================================================
// Module: DialogProvider - regression: INTERNAL_CLOSE flows through unified cleanup
// ============================================================
QUnit.module("DialogProvider - regression: INTERNAL_CLOSE flows through unified cleanup");

QUnit.test(
	"open() with no-close overlay registers INTERNAL_CLOSE as a close event",
	async function (this: SinonTestContext, assert: Assert) {
		// Create a fake overlay that does NOT have a close() method — this is
		// the code path where INTERNAL_CLOSE matters. We also omit `open` so the
		// openOverlay() branch is a no-op in tests.
		const noCloseOverlay = {
			attachEvent: sinon.spy(),
			attachEventOnce: sinon.spy(),
			destroy: sinon.spy(),
			addDependent: sinon.spy(),
			isDestroyed: () => false,
			fireEvent: sinon.spy(),
		};
		this.stub(Fragment, "load").resolves(noCloseOverlay as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "noCloseDialog",
			rootView: createMockView(),
			configuration: { fragmentName: "NoClose" },
		});

		await provider.open();

		// The first positional argument to attachEvent(...) is the event name.
		const attachedEvents = noCloseOverlay.attachEvent
			.getCalls()
			.map((c) => c.args[0] as string);

		assert.ok(
			attachedEvents.includes("INTERNAL_CLOSE"),
			"INTERNAL_CLOSE listener is attached when the overlay has no close() method",
		);
		assert.notOk(
			attachedEvents.includes("afterClose"),
			"afterClose is NOT attached for overlays without a close() method",
		);

		provider.destroy();
	},
);

QUnit.test(
	"close() fires INTERNAL_CLOSE on the dialog, triggering the unified cleanup path",
	async function (this: SinonTestContext, assert: Assert) {
		// Capture the INTERNAL_CLOSE listener when it's attached so we can
		// simulate the dialog's own fireEvent() bubbling back into the
		// closeEvents.forEach callback that calls onClose() + fireEvent("CLOSE").
		let capturedInternalCloseHandler: (() => void) | undefined;

		const noCloseOverlay = {
			attachEvent: sinon.spy((eventName: string, handler: () => void) => {
				if (eventName === "INTERNAL_CLOSE") {
					capturedInternalCloseHandler = handler;
				}
			}),
			attachEventOnce: sinon.spy(),
			destroy: sinon.spy(),
			addDependent: sinon.spy(),
			isDestroyed: () => false,
			fireEvent: sinon.spy((eventName: string) => {
				// Mirror real UI5 EventProvider semantics — firing dispatches to
				// attached listeners. For this test we only care about the
				// INTERNAL_CLOSE listener wired by DialogProvider.open().
				if (eventName === "INTERNAL_CLOSE" && capturedInternalCloseHandler) {
					capturedInternalCloseHandler();
				}
			}),
		};
		this.stub(Fragment, "load").resolves(noCloseOverlay as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "noCloseDialog2",
			rootView: createMockView(),
			configuration: { fragmentName: "NoClose" },
		});

		await provider.open();
		assert.ok(capturedInternalCloseHandler, "INTERNAL_CLOSE handler was captured");

		const providerCloseSpy = sinon.spy();
		provider.attachEvent("CLOSE", providerCloseSpy);

		provider.close();

		assert.ok(
			noCloseOverlay.fireEvent.calledWith("INTERNAL_CLOSE"),
			"close() fires INTERNAL_CLOSE on the dialog, not on the provider",
		);
		assert.ok(
			providerCloseSpy.calledOnce,
			"Provider CLOSE event fires once via the unified cleanup listener",
		);
		assert.strictEqual(
			internals(provider).isOpened,
			false,
			"isOpened reset to false via onClose() — unified cleanup ran",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - getId()
// ============================================================
QUnit.module("DialogProvider - getId()");

QUnit.test("returns the view-scoped dialog ID", function (assert: Assert) {
	const provider = new DialogProvider(asComponent(), {
		id: "editDialog",
		rootView: createMockView(),
		configuration: { fragmentName: "Edit" },
	});

	assert.strictEqual(provider.getId(), "view--editDialog", "getId returns the scoped dialog ID");

	provider.destroy();
});

QUnit.test("falls back to view ID when no id is provided", function (assert: Assert) {
	const provider = new DialogProvider(asComponent(), {
		id: "",
		rootView: createMockView(),
		configuration: { fragmentName: "Edit" },
	});

	assert.strictEqual(
		provider.getId(),
		"view",
		"getId falls back to the raw view ID when no dialog id is given",
	);

	provider.destroy();
});

// ============================================================
// Module: DialogProvider - once() — promise-based single-event await
// ============================================================
QUnit.module("DialogProvider - once()");

QUnit.test(
	"resolves with the event when it fires after open()",
	async function (this: SinonTestContext, assert: Assert) {
		// Build a dialog mock whose attachEventOnce captures the handler so
		// the test can invoke it with a fake Event object.
		const capturedHandlers: Record<string, (event: FakeEvent) => void> = {};
		const dialogMock = createMockDialog({
			attachEventOnce: sinon.spy((eventName: string, handler: (event: FakeEvent) => void) => {
				capturedHandlers[eventName] = handler;
			}),
		});
		this.stub(Fragment, "load").resolves(asDialog(dialogMock));
		this.stub(Controller, "create").resolves(asController(createMockController()));

		const provider = new DialogProvider(asComponent(), {
			id: "saveDialog",
			rootView: createMockView(),
			configuration: { fragmentName: "SaveDialog" },
		});

		await provider.open();

		const fakeEvent: FakeEvent = {
			getParameter: (key: string) => (key === "data" ? { id: 1 } : undefined),
		};

		const promise = provider.once("SAVE");
		// Now simulate the dialog firing SAVE
		capturedHandlers.SAVE?.(fakeEvent);

		const event = (await promise) as unknown as FakeEvent;
		assert.deepEqual(
			event.getParameter("data"),
			{ id: 1 },
			"once() resolves with the event payload",
		);

		provider.destroy();
	},
);

QUnit.test(
	"resolves with the event when the handler is deferred (pre-open)",
	async function (this: SinonTestContext, assert: Assert) {
		const capturedHandlers: Record<string, (event: FakeEvent) => void> = {};
		const dialogMock = createMockDialog({
			attachEvent: sinon.spy((eventName: string, handler: (event: FakeEvent) => void) => {
				capturedHandlers[eventName] = handler;
			}),
			attachEventOnce: sinon.spy((eventName: string, handler: (event: FakeEvent) => void) => {
				capturedHandlers[eventName] = handler;
			}),
		});
		this.stub(Fragment, "load").resolves(asDialog(dialogMock));
		this.stub(Controller, "create").resolves(asController(createMockController()));

		const provider = new DialogProvider(asComponent(), {
			id: "confirmDialog",
			rootView: createMockView(),
			configuration: { fragmentName: "Confirm" },
		});

		// Queue the once() BEFORE open() so the handler is deferred
		const promise = provider.once("CONFIRM");
		await provider.open();

		// Now the deferred handler should be attached to the dialog
		const fakeEvent: FakeEvent = {
			getParameter: (key: string) => (key === "reason" ? "user-confirmed" : undefined),
		};
		capturedHandlers.CONFIRM?.(fakeEvent);

		const event = (await promise) as unknown as FakeEvent;
		assert.strictEqual(
			event.getParameter("reason"),
			"user-confirmed",
			"once() resolves for pre-open (deferred) subscriptions too",
		);

		provider.destroy();
	},
);

QUnit.test(
	"rejects when the dialog closes before the event fires",
	async function (this: SinonTestContext, assert: Assert) {
		const capturedHandlers: Record<string, (event?: FakeEvent) => void> = {};
		const dialogMock = createMockDialog({
			attachEvent: sinon.spy((eventName: string, handler: (event?: FakeEvent) => void) => {
				capturedHandlers[eventName] = handler;
			}),
			attachEventOnce: sinon.spy(
				(eventName: string, handler: (event?: FakeEvent) => void) => {
					capturedHandlers[eventName] = handler;
				},
			),
		});
		this.stub(Fragment, "load").resolves(asDialog(dialogMock));
		this.stub(Controller, "create").resolves(asController(createMockController()));

		const provider = new DialogProvider(asComponent(), {
			id: "cancelDialog",
			rootView: createMockView(),
			configuration: { fragmentName: "Cancel" },
		});

		await provider.open();

		const promise = provider.once("SAVE");
		// Simulate the dialog closing — triggers the closeEvents listener
		// which fires CLOSE on the provider.
		capturedHandlers.afterClose?.();

		try {
			await promise;
			assert.ok(false, "once() promise should have rejected");
		} catch (error) {
			assert.ok(
				(error as Error).message.includes("closed before event was fired"),
				"once() rejects with a close-before-fire error",
			);
		}

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - lazyLibraries escape hatch
// ============================================================
QUnit.module("DialogProvider - lazyLibraries");

QUnit.test(
	"awaits Lib.load() for each configured library before Fragment.load()",
	async function (this: SinonTestContext, assert: Assert) {
		const libLoadSpy = this.stub(Lib, "load").resolves();
		const fragmentLoadStub = this.stub(Fragment, "load").resolves(asDialog(createMockDialog()));
		this.stub(Controller, "create").resolves(asController(createMockController()));

		const provider = new DialogProvider(asComponent(), {
			id: "richTextDialog",
			rootView: createMockView(),
			configuration: {
				fragmentName: "RichTextDialog",
				lazyLibraries: ["sap.ui.richtexteditor", "sap.ui.layout"],
			},
		});

		await provider.open();

		assert.strictEqual(
			libLoadSpy.callCount,
			2,
			"Lib.load called once per configured lazy library",
		);
		assert.deepEqual(
			libLoadSpy.getCalls().map((c) => c.args[0] as { name: string }),
			[{ name: "sap.ui.richtexteditor" }, { name: "sap.ui.layout" }],
			"Lib.load called with the configured library names",
		);
		assert.ok(
			libLoadSpy.getCall(0).calledBefore(fragmentLoadStub.getCall(0)),
			"Lib.load completes before Fragment.load starts",
		);

		provider.destroy();
	},
);

QUnit.test(
	"does not call Lib.load when no lazyLibraries configured",
	async function (this: SinonTestContext, assert: Assert) {
		const libLoadSpy = this.spy(Lib, "load");
		this.stub(Fragment, "load").resolves(asDialog(createMockDialog()));
		this.stub(Controller, "create").resolves(asController(createMockController()));

		const provider = new DialogProvider(asComponent(), {
			id: "plainDialog",
			rootView: createMockView(),
			configuration: { fragmentName: "Plain" },
		});

		await provider.open();

		assert.ok(
			libLoadSpy.notCalled,
			"Lib.load is never called for dialogs without lazyLibraries",
		);

		provider.destroy();
	},
);
