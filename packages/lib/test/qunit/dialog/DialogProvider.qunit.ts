import Button from "sap/m/Button";
import Input from "sap/m/Input";
import Popover from "sap/m/Popover";
import Log from "sap/base/Log";
import Controller from "sap/ui/core/mvc/Controller";
import Fragment from "sap/ui/core/Fragment";
import Lib from "sap/ui/core/Lib";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import DialogProvider, {
	type CacheMode,
	type DialogHandle,
} from "ui5/misc/util/dialog/DialogProvider";

import type Component from "sap/ui/core/Component";
import type Dialog from "sap/m/Dialog";
import type Control from "sap/ui/core/Control";
import type View from "sap/ui/core/mvc/View";
import type AbstractDialogController from "ui5/misc/util/dialog/AbstractDialogController";

// ---------------------------------------------------------------------
// Test-internal mock shapes. These capture exactly the subset of the
// real UI5 APIs that DialogProvider touches in tests, so we can build
// minimal typed fakes and forward them through a single `unknown` cast
// at the boundary where they enter the strictly-typed constructor.
// ---------------------------------------------------------------------

interface MockView {
	getId(): string;
	createId(id: string): string;
	getController?(): object | undefined;
	addDependent?: sinon.SinonSpy;
	removeDependent?: sinon.SinonSpy;
}

interface MockDialog {
	open: sinon.SinonSpy;
	close: sinon.SinonSpy;
	attachEvent: sinon.SinonSpy;
	detachEvent?: sinon.SinonSpy;
	destroy: sinon.SinonSpy;
	isDestroyed: () => boolean;
	openBy?: sinon.SinonSpy;
	fireEvent?: sinon.SinonSpy;
}

/**
 * Dialog mock with a real in-memory event bus backing attachEvent /
 * detachEvent so tests can verify handler leak/re-attach semantics across
 * reuse-mode open/close cycles.
 */
interface EventBusDialog extends MockDialog {
	dispatch(eventName: string, event?: FakeEvent): void;
	handlerCount(eventName: string): number;
}

const createEventBusDialog = (extras?: Partial<MockDialog>): EventBusDialog => {
	const bus = new Map<string, Array<(event?: FakeEvent) => void>>();
	const attachEvent = sinon.spy((name: string, fn: (event?: FakeEvent) => void) => {
		const arr = bus.get(name) ?? [];
		arr.push(fn);
		bus.set(name, arr);
	});
	const detachEvent = sinon.spy((name: string, fn: (event?: FakeEvent) => void) => {
		const arr = bus.get(name);
		if (!arr) return;
		const idx = arr.indexOf(fn);
		if (idx >= 0) arr.splice(idx, 1);
	});
	const base: EventBusDialog = {
		open: sinon.spy(),
		close: sinon.spy(),
		attachEvent,
		detachEvent,
		destroy: sinon.spy(),
		isDestroyed: () => false,
		fireEvent: sinon.spy(),
		dispatch(eventName: string, event?: FakeEvent) {
			// Copy the handler list so self-detach during dispatch does not
			// disturb iteration.
			const snapshot = [...(bus.get(eventName) ?? [])];
			for (const h of snapshot) h(event);
		},
		handlerCount(eventName: string) {
			return (bus.get(eventName) ?? []).length;
		},
		...extras,
	};
	return base;
};

interface MockController {
	setOwnerComponent: sinon.SinonSpy;
	setFragmentId: sinon.SinonSpy;
	setRootControl: sinon.SinonSpy;
	onInit: sinon.SinonSpy;
	onData: sinon.SinonStub;
	onBeforeRendering: sinon.SinonSpy;
	onAfterRendering: sinon.SinonSpy;
	onExit: sinon.SinonSpy;
	destroy: sinon.SinonSpy;
}

// DialogProvider reaches into private state during a handful of
// regression tests. We expose that via a typed accessor rather than
// scattering untyped casts across the file.
interface DialogProviderInternals {
	_isOpening: boolean;
	_cancelPending: boolean;
	_isOpened: boolean;
	_needsFocusRestore: boolean;
	_openerElement: HTMLElement | null;
	_dialog: unknown;
	_deferredEventHandlers: unknown[];
	_pendingOnceRegistrations: unknown[];
}

const internals = (p: InstanceType<typeof DialogProvider>) =>
	p as unknown as DialogProviderInternals;

// Shape of the fake UI5 Event passed to handlers in the once() tests.
interface FakeEvent {
	getParameter(key: string): unknown;
}

const asComponent = (c: object = { runAsOwner: (fn: () => unknown) => fn() }) =>
	c as unknown as Component;
const asView = (v: MockView) => v as unknown as View;
const asDialog = (d: MockDialog) => d as unknown as Dialog;
const asController = (c: MockController) => c as unknown as AbstractDialogController;

const createMockView = (): View => {
	const mock: MockView = {
		getId: () => "view",
		createId: (id: string) => `view--${id}`,
		getController: () => undefined,
		addDependent: sinon.spy(),
		removeDependent: sinon.spy(),
	};
	return asView(mock);
};

const createMockDialog = (extras?: Partial<MockDialog>): MockDialog => ({
	open: sinon.spy(),
	close: sinon.spy(),
	attachEvent: sinon.spy(),
	detachEvent: sinon.spy(),
	destroy: sinon.spy(),
	isDestroyed: () => false,
	fireEvent: sinon.spy(),
	...extras,
});

const createMockPopover = (): MockDialog => createMockDialog({ openBy: sinon.spy() });

const createMockController = (): MockController => ({
	setOwnerComponent: sinon.spy(),
	setFragmentId: sinon.spy(),
	setRootControl: sinon.spy(),
	onInit: sinon.spy(),
	onData: sinon.stub().resolves(),
	onBeforeRendering: sinon.spy(),
	onAfterRendering: sinon.spy(),
	onExit: sinon.spy(),
	destroy: sinon.spy(),
});

// ============================================================
// Module: DialogProvider
// ============================================================
QUnit.module("DialogProvider");

QUnit.test("createDialogId generates scoped ID", (assert: Assert) => {
	const result = DialogProvider.createDialogId({
		id: "myDialog",
		owner: asView({
			getId: () => "view",
			createId: (id: string) => `view--${id}`,
		}),
	});

	assert.strictEqual(result, "view--myDialog", "ID is scoped to view");
});

QUnit.test("createDialogId rejects empty and whitespace-only id", (assert: Assert) => {
	const owner = asView({
		getId: () => "viewId",
		createId: (id: string) => `view--${id}`,
	});
	assert.throws(
		() => DialogProvider.createDialogId({ id: "", owner }),
		/non-empty/,
		"Rejects empty id",
	);
	assert.throws(
		() => DialogProvider.createDialogId({ id: "   ", owner }),
		/non-empty/,
		"Rejects whitespace-only id",
	);
});

QUnit.test("chaining works with multiple on() calls", (assert: Assert) => {
	const provider = new DialogProvider(asComponent(), {
		id: "test",
		owner: asView({
			getId: () => "view",
			createId: (id: string) => `view--${id}`,
		}),
		fragmentName: "TestDialog",
	});

	const result = provider
		.on("SAVE", () => {})
		.on("CANCEL", () => {})
		.onPersistent("CREATE", () => {});

	assert.strictEqual(result, provider, "Chaining returns same instance");

	provider.destroy();
});

QUnit.test(
	"DialogHandle.isDestroyed() returns false initially and true after destroy()",
	(assert: Assert) => {
		const handle: DialogHandle = new DialogProvider(asComponent(), {
			id: "lifecycle",
			owner: createMockView(),
			fragmentName: "LifecycleDialog",
		});

		assert.strictEqual(handle.isDestroyed(), false, "isDestroyed() is false initially");
		handle.destroy();
		assert.strictEqual(handle.isDestroyed(), true, "isDestroyed() is true after destroy()");
	},
);

// ============================================================
// Module: DialogProvider - regression: open() try/finally resets isOpening on error
// ============================================================
QUnit.module("DialogProvider - regression: open() try/finally resets isOpening on error");

QUnit.test(
	"isOpening is reset after Fragment.load rejects",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const fragmentLoad = this.stub(Fragment, "load").rejects(new Error("load failed"));

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			fragmentName: "TestDialog",
		});

		let caught: unknown;
		try {
			await provider.open();
		} catch (e) {
			caught = e;
		}

		assert.ok(caught instanceof Error, "open() rejected with an error");
		assert.strictEqual(
			internals(provider)._isOpening,
			false,
			"isOpening flag is reset after error",
		);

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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		this.stub(Fragment, "load").resolves([] as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			fragmentName: "TestDialog",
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
			internals(provider)._isOpening,
			false,
			"isOpening flag is reset after error",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - once() rejects on failed-open cleanup
// ============================================================
QUnit.module("DialogProvider - once() rejects on failed-open cleanup");

QUnit.test(
	"once() rejects via the destroy-driven CLOSE when open path fails",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const onDataError = new Error("simulated onData rejection");
		const controller = createMockController();
		controller.onData.rejects(onDataError);
		this.stub(Controller, "create").resolves(asController(controller));
		this.stub(Fragment, "load").resolves(asDialog(createMockDialog()));

		const provider = new DialogProvider(asComponent(), {
			id: "onceFailedOpen",
			owner: createMockView(),
			fragmentName: "FailedOpen",
			controllerName: "FailedOpen",
		});

		const pending = provider.once("SAVE");
		// Mirror the manager's catch path: swallow open() rejection and
		// destroy the provider so CLOSE fires and once() rejects.
		const openOutcome = provider.open().catch(() => {
			provider.destroy();
		});

		let rejected = false;
		let errorMessage = "";
		try {
			await pending;
		} catch (error) {
			rejected = true;
			errorMessage = (error as Error).message;
		}
		await openOutcome;

		assert.ok(rejected, "once() promise rejected via the CLOSE path after destroy()");
		assert.ok(
			errorMessage.includes("closed before event was fired"),
			`rejection uses the close-before-fire message (got: "${errorMessage}")`,
		);
	},
);

QUnit.test(
	"once() called after destroy() rejects instead of staying pending",
	async (assert: Assert) => {
		const provider = new DialogProvider(asComponent(), {
			id: "onceAfterDestroy",
			owner: createMockView(),
			fragmentName: "OnceAfterDestroy",
		});
		provider.destroy();

		const outcome = await Promise.race([
			provider.once("SAVE").then(
				() => "resolved",
				(error: Error) => error.message,
			),
			new Promise((resolve) => setTimeout(() => resolve("pending"), 0)),
		]);

		assert.ok(
			String(outcome).includes("closed before event was fired"),
			`once() rejects with the close-before-fire message (got: "${String(outcome)}")`,
		);
	},
);

// ============================================================
// Module: DialogProvider - regression: factories run inside the owner component
// ============================================================
QUnit.module("DialogProvider - regression: factories run inside the owner component");

QUnit.test(
	"Controller.create and Fragment.load run inside ownerComponent.runAsOwner",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		let inOwner = false;
		const component = asComponent({
			runAsOwner: (fn: () => unknown) => {
				inOwner = true;
				try {
					return fn();
				} finally {
					inOwner = false;
				}
			},
		});
		let controllerInOwner = false;
		let fragmentInOwner = false;
		this.stub(Controller, "create").callsFake(() => {
			controllerInOwner = inOwner;
			return Promise.resolve(asController(createMockController()));
		});
		this.stub(Fragment, "load").callsFake(() => {
			fragmentInOwner = inOwner;
			return Promise.resolve(asDialog(createMockDialog()));
		});

		const provider = new DialogProvider(component, {
			id: "ownerScope",
			owner: createMockView(),
			fragmentName: "OwnerScope",
			controllerName: "OwnerScope",
		});

		await provider.open();

		assert.ok(controllerInOwner, "Controller.create ran inside runAsOwner");
		assert.ok(fragmentInOwner, "Fragment.load ran inside runAsOwner");

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: controller-less fragments
// ============================================================
QUnit.module("DialogProvider - regression: controller-less fragments");

QUnit.test(
	"Fragment.load receives the root view's controller when no controllerName is set",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const rootController = { onConfirm: sinon.spy() };
		const fragmentLoad = this.stub(Fragment, "load").resolves(asDialog(createMockDialog()));

		const provider = new DialogProvider(asComponent(), {
			id: "noController",
			owner: asView({
				getId: () => "view",
				createId: (id: string) => `view--${id}`,
				getController: () => rootController,
				addDependent: sinon.spy(),
				removeDependent: sinon.spy(),
			}),
			fragmentName: "NoController",
		});

		await provider.open();

		assert.strictEqual(
			(fragmentLoad.firstCall.args[0] as { controller?: object }).controller,
			rootController,
			"fragment event handlers resolve against the root view's controller",
		);
		assert.strictEqual(
			provider.getController(),
			undefined,
			"the root view's controller is not adopted as the dialog controller",
		);

		provider.destroy();
	},
);

QUnit.test(
	"reuse-mode re-open without controllerName keeps the cached fragment",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		const fragmentLoad = this.stub(Fragment, "load").resolves(asDialog(dialog));

		const provider = new DialogProvider(asComponent(), {
			id: "reuseNoController",
			owner: createMockView(),
			fragmentName: "NoController",
			cacheMode: "reuse",
		});

		await provider.open();
		dialog.dispatch("afterClose");
		await provider.open();

		assert.strictEqual(fragmentLoad.callCount, 1, "Fragment.load ran only on the first open");
		assert.strictEqual(dialog.open.callCount, 2, "the cached dialog opened again");

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: focus restoration flag
// ============================================================
QUnit.module("DialogProvider - regression: focus restoration flag");

QUnit.test(
	"_needsFocusRestore is true for Popover-like control (has openBy)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const popover = createMockPopover();
		this.stub(Fragment, "load").resolves(popover as unknown as Popover);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			dockingControl: { id: "anchor" } as unknown as Control,
			fragmentName: "TestPopover",
			closeEvents: ["afterClose"],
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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createMockDialog(); // no openBy
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			fragmentName: "TestDialog",
			closeEvents: ["afterClose"],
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

QUnit.test(
	"opener element receives focus() after a Popover-like overlay closes",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Simulate a real opener button in the DOM. document.body.contains()
		// is called by the close path to guard against removed elements, so
		// we must actually attach and detach the element.
		const opener = document.createElement("button");
		opener.id = "focus-restore-opener";
		opener.textContent = "Open";
		document.body.appendChild(opener);
		opener.focus();
		assert.strictEqual(
			document.activeElement,
			opener,
			"Precondition: opener is document.activeElement",
		);

		const focusSpy = this.spy(opener, "focus");

		const popover = createEventBusDialog({ openBy: sinon.spy() });
		this.stub(Fragment, "load").resolves(popover as unknown as Popover);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			dockingControl: { id: "anchor" } as unknown as Control,
			fragmentName: "TestPopover",
			closeEvents: ["afterClose"],
		});

		await provider.open();

		// Simulate the overlay closing by dispatching afterClose through the
		// mock event bus, which actually invokes any attached handlers. The
		// blur models focus falling to body when the focused overlay goes away.
		opener.blur();
		popover.dispatch("afterClose");

		assert.ok(
			focusSpy.calledOnce,
			"opener.focus() was invoked exactly once during the close path",
		);

		provider.destroy();
		document.body.removeChild(opener);
	},
);

QUnit.test(
	"focus is not pulled back to the opener after a light dismiss moved it elsewhere",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const opener = document.createElement("button");
		const other = document.createElement("button");
		document.body.append(opener, other);
		opener.focus();

		const focusSpy = this.spy(opener, "focus");

		const popover = createEventBusDialog({ openBy: sinon.spy() });
		this.stub(Fragment, "load").resolves(popover as unknown as Popover);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			dockingControl: { id: "anchor" } as unknown as Control,
			fragmentName: "TestPopover",
			closeEvents: ["afterClose"],
		});

		await provider.open();

		// Autoclose on blur: the user clicked another control, then afterClose fires.
		other.focus();
		popover.dispatch("afterClose");

		assert.ok(focusSpy.notCalled, "opener.focus() was NOT called");
		assert.strictEqual(document.activeElement, other, "focus stays on the clicked control");

		provider.destroy();
		opener.remove();
		other.remove();
	},
);

QUnit.test(
	"open() rejects for a Popover-like overlay without a dockingControl",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const popover = createMockPopover();
		// Real sap.m.Popover / ResponsivePopover have no open() method.
		delete (popover as { open?: sinon.SinonSpy }).open;
		this.stub(Fragment, "load").resolves(popover as unknown as Popover);

		const provider = new DialogProvider(asComponent(), {
			id: "noDockingControl",
			owner: createMockView(),
			fragmentName: "TestPopover",
		});

		let caught: Error | undefined;
		try {
			await provider.open();
		} catch (e) {
			caught = e as Error;
		}

		assert.ok(
			caught && /dockingControl/.test(caught.message),
			`open() rejects with a dockingControl error (got: "${caught?.message}")`,
		);
		assert.ok(popover.openBy?.notCalled, "openBy() was not called");
		assert.strictEqual(internals(provider)._isOpened, false, "provider is not tracked as open");

		provider.destroy();
	},
);

QUnit.test(
	"focus restore is skipped when the opener has been removed from the DOM",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const opener = document.createElement("button");
		opener.id = "focus-restore-opener-removed";
		document.body.appendChild(opener);
		opener.focus();

		const focusSpy = this.spy(opener, "focus");

		const popover = createEventBusDialog({ openBy: sinon.spy() });
		this.stub(Fragment, "load").resolves(popover as unknown as Popover);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			dockingControl: { id: "anchor" } as unknown as Control,
			fragmentName: "TestPopover",
			closeEvents: ["afterClose"],
		});

		await provider.open();

		// Remove the opener before the overlay closes; the restore path must
		// not call focus() on a detached element.
		document.body.removeChild(opener);

		popover.dispatch("afterClose");

		assert.ok(
			focusSpy.notCalled,
			"opener.focus() was NOT called because the element was detached",
		);

		provider.destroy();
	},
);

// The mock tests above assume how a real sap.m.Popover orders focus and
// afterClose. These use the real control so a framework timing change fails here.
const openRealPopover = async (
	sandbox: sinon.SinonSandbox,
	assert: Assert,
	cacheMode?: CacheMode,
) => {
	const opener = new Button({ text: "Open" });
	const outside = new Input();
	opener.placeAt("qunit-fixture");
	outside.placeAt("qunit-fixture");
	await nextUIUpdate();

	const popover = new Popover({ content: new Button({ text: "Inside" }) });
	sandbox.stub(Fragment, "load").resolves(popover);
	const provider = new DialogProvider(asComponent(), {
		id: "realPopover",
		owner: createMockView(),
		dockingControl: opener,
		fragmentName: "RealPopover",
		cacheMode,
	});

	opener.focus();
	const opened = new Promise((resolve) => popover.attachEventOnce("afterOpen", resolve));
	await provider.open();
	await opened;
	assert.ok(
		popover.getDomRef()?.contains(document.activeElement),
		"precondition: focus is inside",
	);

	const closed = new Promise((resolve) => provider.attachEventOnce("CLOSE", resolve));
	const cleanup = () => {
		provider.destroy();
		opener.destroy();
		outside.destroy();
	};
	return { opener, outside, provider, closed, cleanup };
};

QUnit.test(
	"real Popover: focus stays on the outside control after an autoclose",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { outside, closed, cleanup } = await openRealPopover(this, assert);

		outside.focus();
		await closed;

		assert.strictEqual(document.activeElement, outside.getFocusDomRef(), "focus stays outside");
		cleanup();
	},
);

QUnit.test(
	"real Popover: close() returns focus to the opener",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { opener, provider, closed, cleanup } = await openRealPopover(this, assert);

		provider.close();
		await closed;

		assert.strictEqual(
			document.activeElement,
			opener.getFocusDomRef(),
			"focus is on the opener",
		);
		cleanup();
	},
);

QUnit.test(
	"reuse re-open while a real Popover is open keeps the original focus-restore target",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { opener, provider, cleanup } = await openRealPopover(this, assert, "reuse");

		await provider.open();

		assert.strictEqual(
			internals(provider)._openerElement === opener.getFocusDomRef(),
			true,
			"focus-restore target is still the opener",
		);
		cleanup();
	},
);

QUnit.test(
	"real Popover: destroy() while open returns focus to the opener",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { opener, provider, cleanup } = await openRealPopover(this, assert);

		provider.destroy();

		assert.strictEqual(
			document.activeElement,
			opener.getFocusDomRef(),
			"focus is on the opener",
		);
		cleanup();
	},
);

// ============================================================
// Module: DialogProvider - open() in reuse mode with existing dialog
// ============================================================
QUnit.module("DialogProvider - open() in reuse mode with existing dialog");

QUnit.test(
	"second open() reuses cached dialog and calls onData with latest data",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		const controller = createMockController();
		const fragmentLoad = this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			data: { foo: 0 },
			fragmentName: "TestDialog",
			controllerName: "TestController",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});

		await provider.open();

		assert.strictEqual(fragmentLoad.callCount, 1, "Fragment.load called once on first open");
		assert.ok(controller.onData.calledOnce, "onData called once on first open");

		// Update data and reset spies/stubs to track second invocation cleanly.
		provider.updateData({ foo: 1 });
		controller.onData.resetHistory();
		fragmentLoad.resetHistory();

		// Simulate a real close via the event bus: this invokes the
		// afterClose listener that DialogProvider attached during the
		// first open(), which calls the real `onClose()` and naturally
		// resets the internal open state. Avoids coupling the test to
		// any specific internal flag name.
		dialog.dispatch("afterClose");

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
// Module: DialogProvider - close() while still opening (cancelPending path)
// ============================================================
QUnit.module("DialogProvider - close() while still opening (cancelPending path)");

QUnit.test(
	"close() during open cancels the open and fires CLOSE without showing the overlay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createMockDialog();
		let resolveLoad!: (value: unknown) => void;
		const pending = new Promise((resolve) => {
			resolveLoad = resolve;
		});
		this.stub(Fragment, "load").returns(pending as unknown as ReturnType<typeof Fragment.load>);

		const provider = new DialogProvider(asComponent(), {
			id: "test",
			owner: createMockView(),
			fragmentName: "TestDialog",
			closeEvents: ["afterClose"],
		});

		let closeEventFired = false;
		provider.attachEvent("CLOSE", () => {
			closeEventFired = true;
		});

		const openPromise = provider.open();

		// Immediately call close while still opening
		provider.close();
		assert.strictEqual(
			internals(provider)._cancelPending,
			true,
			"cancelPending is set while opening",
		);
		assert.notOk(closeEventFired, "CLOSE event has not fired yet (open still pending)");

		// Resolve the deferred Fragment.load and let open() complete.
		resolveLoad(dialog);
		await openPromise;

		assert.ok(closeEventFired, "CLOSE event fires after open() completes");
		assert.strictEqual(
			internals(provider)._cancelPending,
			false,
			"cancelPending is reset after CLOSE fires",
		);
		assert.strictEqual(dialog.open.callCount, 0, "The overlay was never shown");
		assert.ok(dialog.destroy.calledOnce, "Destroy-mode teardown still ran");

		provider.destroy();
	},
);

QUnit.test(
	"reuse mode: close() during the first load ends the cycle without opening the cached overlay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		let resolveLoad!: (value: unknown) => void;
		const pending = new Promise((resolve) => {
			resolveLoad = resolve;
		});
		this.stub(Fragment, "load").returns(pending as unknown as ReturnType<typeof Fragment.load>);

		const provider = new DialogProvider(asComponent(), {
			id: "reuseCancelFirstLoad",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			cacheMode: "reuse",
		});

		let closeFired = 0;
		provider.attachEvent("CLOSE", () => {
			closeFired += 1;
		});

		const openPromise = provider.open();
		provider.close();
		resolveLoad(dialog);
		await openPromise;

		assert.strictEqual(dialog.open.callCount, 0, "The overlay was never shown");
		assert.strictEqual(dialog.close.callCount, 0, "Nothing to close, so close() is not called");
		assert.strictEqual(closeFired, 1, "CLOSE fires as the cancelled cycle ends");
		assert.notOk(dialog.destroy.called, "Reuse mode keeps the built overlay");
		assert.strictEqual(internals(provider)._isOpened, false, "isOpened stays false");

		// The kept overlay is still wired: it opens on the next open(), and the
		// cancelled cycle does not leak a second CLOSE into it.
		await provider.open();

		assert.strictEqual(dialog.open.callCount, 1, "The cached overlay opens on the next open()");
		assert.strictEqual(closeFired, 1, "No extra CLOSE from the re-open");

		provider.destroy();
	},
);

QUnit.test(
	"close() during a controller's onData skips onAfterRendering and still runs onExit",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		let resolveOnData!: () => void;
		const pendingOnData = new Promise<void>((resolve) => {
			resolveOnData = resolve;
		});
		const controller = createMockController();
		controller.onData.returns(pendingOnData);
		this.stub(Fragment, "load").resolves(asDialog(dialog));
		this.stub(Controller, "create").resolves(asController(controller));

		const provider = new DialogProvider(asComponent(), {
			id: "cancelDuringOnData",
			owner: createMockView(),
			fragmentName: "TestDialog",
			controllerName: "TestController",
		});

		const openPromise = provider.open();
		provider.close();
		resolveOnData();
		await openPromise;

		assert.ok(
			controller.onBeforeRendering.calledOnce,
			"onBeforeRendering ran before the cancel",
		);
		assert.notOk(
			controller.onAfterRendering.called,
			"onAfterRendering skipped: nothing rendered",
		);
		assert.ok(controller.onExit.calledOnce, "onExit ran through onClose()");
		assert.strictEqual(dialog.open.callCount, 0, "The overlay was never shown");

		provider.destroy();
	},
);

QUnit.test(
	"close() from inside the overlay's own open() closes it instead of tearing it down mid-open",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// sap.m ignores close() while the popup is still CLOSED (during
		// beforeOpen), so this cancel can only be honoured after open() returns:
		// the post-_openOverlay branch routes it through the dialog's own close.
		let providerRef: InstanceType<typeof DialogProvider> | undefined;
		const dialog = createEventBusDialog({
			open: sinon.spy(() => providerRef?.close()),
		});
		this.stub(Fragment, "load").resolves(asDialog(dialog));

		const provider = new DialogProvider(asComponent(), {
			id: "cancelFromInsideOpen",
			owner: createMockView(),
			fragmentName: "TestDialog",
		});
		providerRef = provider;

		let closeFired = 0;
		provider.attachEvent("CLOSE", () => {
			closeFired += 1;
		});

		await provider.open();

		assert.ok(dialog.close.calledOnce, "The overlay closes through its own close()");
		assert.notOk(dialog.destroy.called, "Not destroyed before afterClose");
		assert.strictEqual(closeFired, 0, "CLOSE waits for the dialog's afterClose");

		dialog.dispatch("afterClose");

		assert.strictEqual(closeFired, 1, "CLOSE fires once via the unified close listener");
		assert.ok(dialog.destroy.calledOnce, "Destroy-mode teardown runs on afterClose");

		provider.destroy();
	},
);

QUnit.test(
	"reuse mode: close() during onData of a re-open while still open closes the overlay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		let resolveSecondOnData!: () => void;
		const secondOnData = new Promise<void>((resolve) => {
			resolveSecondOnData = resolve;
		});
		const controller = createMockController();
		controller.onData.onFirstCall().resolves().onSecondCall().returns(secondOnData);
		this.stub(Fragment, "load").resolves(asDialog(dialog));
		this.stub(Controller, "create").resolves(asController(controller));

		const provider = new DialogProvider(asComponent(), {
			id: "reuseCancelReopenWhileOpen",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
		});

		let closeFired = 0;
		provider.attachEvent("CLOSE", () => {
			closeFired += 1;
		});

		await provider.open();
		const secondOpen = provider.open();
		provider.close();
		resolveSecondOnData();
		await secondOpen;

		assert.ok(dialog.close.calledOnce, "dialog.close() hides the still-open overlay");
		assert.strictEqual(closeFired, 0, "CLOSE waits for the dialog's afterClose");

		dialog.dispatch("afterClose");

		assert.strictEqual(closeFired, 1, "CLOSE fires once via the unified close listener");

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: reuse-mode close-during-onData
// ============================================================
// Reuse-mode reentry path 1: a consumer calls close() while the second
// `await onData(...)` is in flight. The cancelPending check immediately
// after onData() must short-circuit, fire CLOSE, and skip _openOverlay so
// the cached dialog never re-opens.
QUnit.module("DialogProvider - regression: reuse-mode close-during-onData");

QUnit.test(
	"close() during reuse-mode onData fires CLOSE without re-opening the cached dialog",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		// onData on the second cycle returns a deferred promise so the test
		// can call provider.close() while it is still pending.
		let resolveSecondOnData!: () => void;
		const secondOnData = new Promise<void>((resolve) => {
			resolveSecondOnData = resolve;
		});
		const controller = createMockController();
		controller.onData.onFirstCall().resolves().onSecondCall().returns(secondOnData);

		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "reuseCloseDuringOnData",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});

		let closeFired = 0;
		provider.attachEvent("CLOSE", () => {
			closeFired += 1;
		});

		// First open: establish the cached dialog + controller.
		await provider.open();
		dialog.dispatch("afterClose");
		assert.strictEqual(closeFired, 1, "First cycle CLOSE fired normally");

		// Second open: onData stays pending; dialog.open spy count baseline.
		const openCallsBefore = dialog.open.callCount;
		const secondOpen = provider.open();

		// Now close while the second onData is still pending. Provider is
		// `_isOpening`, so close() flips `_cancelPending` and returns.
		provider.close();
		assert.strictEqual(
			internals(provider)._cancelPending,
			true,
			"cancelPending set while second onData is pending",
		);

		// Resolve onData; the cancelPending branch must fire CLOSE and skip
		// the openOverlay path entirely.
		resolveSecondOnData();
		await secondOpen;

		assert.strictEqual(
			closeFired,
			2,
			"CLOSE fired again from the cancelPending-after-onData branch",
		);
		assert.strictEqual(
			dialog.open.callCount,
			openCallsBefore,
			"Cached dialog.open() was NOT called a second time",
		);
		assert.strictEqual(
			internals(provider)._cancelPending,
			false,
			"cancelPending reset after CLOSE fired",
		);
		assert.strictEqual(
			internals(provider)._isOpened,
			false,
			"isOpened stays false because openOverlay was skipped",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: reuse-mode close-during-openOverlay
// ============================================================
// Reuse-mode reentry path 2: a synchronous close() during _openOverlay()
// (e.g. an open hook that immediately decides to abort). cancelPending
// stays false through the post-onData check, then is set during open(),
// and the post-_openOverlay branch must route through the dialog's own
// close machinery so the visible overlay actually disappears. The unified
// close listener (afterClose) then fires onClose() + CLOSE.
QUnit.module("DialogProvider - regression: reuse-mode close-during-openOverlay");

QUnit.test(
	"close() during reuse-mode _openOverlay invokes dialog.close() and fires CLOSE via the unified listener",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = createMockController();
		// Trip the post-_openOverlay branch by calling provider.close() from
		// inside dialog.open() on the SECOND cycle only. We need a handle to
		// the provider before the spy is attached, so the spy resolves it
		// from a closure variable filled after construction.
		let providerRef: InstanceType<typeof DialogProvider> | undefined;
		let openCallCount = 0;
		const dialog = createEventBusDialog({
			open: sinon.spy(() => {
				openCallCount += 1;
				if (openCallCount === 2 && providerRef) {
					// While inside _openOverlay, _isOpening is still true so
					// close() takes the cancelPending path.
					providerRef.close();
				}
			}),
		});

		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "reuseCloseDuringOpenOverlay",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});
		providerRef = provider;

		let closeFired = 0;
		provider.attachEvent("CLOSE", () => {
			closeFired += 1;
		});

		// First cycle: normal open + close.
		await provider.open();
		dialog.dispatch("afterClose");
		assert.strictEqual(closeFired, 1, "First-cycle CLOSE fires via afterClose");

		const closeCallsBefore = dialog.close.callCount;

		// Second cycle: dialog.open synchronously calls provider.close(),
		// which sets cancelPending while _isOpening. The post-_openOverlay
		// branch must invoke dialog.close() so the overlay disappears.
		await provider.open();

		assert.strictEqual(
			openCallCount,
			2,
			"Cached dialog.open() was invoked a second time (we DID enter _openOverlay)",
		);
		assert.strictEqual(
			dialog.close.callCount - closeCallsBefore,
			1,
			"dialog.close() was invoked from the post-_openOverlay cancelPending branch",
		);
		assert.strictEqual(
			internals(provider)._cancelPending,
			false,
			"cancelPending reset after triggering dialog.close()",
		);

		// Real Dialog.close() asynchronously fires afterClose. Simulate that
		// here so the unified close listener attached during the first open
		// translates it to the provider-level CLOSE event.
		dialog.dispatch("afterClose");

		assert.strictEqual(
			closeFired,
			2,
			"Provider CLOSE fires exactly once after the cancel-during-open path completes",
		);
		assert.strictEqual(
			internals(provider)._isOpened,
			false,
			"isOpened reset by the unified close listener calling onClose()",
		);

		provider.destroy();
	},
);

QUnit.test(
	"close() during reuse-mode _openOverlay on a non-Dialog overlay fires INTERNAL_CLOSE and CLOSE via the unified listener",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = createMockController();
		// Popover-style overlay: no close() method, openBy instead. The
		// post-_openOverlay cancelPending branch must dispatch
		// INTERNAL_CLOSE on the dialog so the unified listener (which
		// includes INTERNAL_CLOSE in _closeEvents for non-Dialog overlays)
		// runs onClose() + CLOSE synchronously.
		let providerRef: InstanceType<typeof DialogProvider> | undefined;
		let openByCallCount = 0;
		const dialog = createEventBusDialog({
			openBy: sinon.spy(() => {
				openByCallCount += 1;
				if (openByCallCount === 2 && providerRef) {
					providerRef.close();
				}
			}),
		});
		delete (dialog as { close?: sinon.SinonSpy }).close;
		// Real UI5 Element.fireEvent dispatches synchronously to attached
		// listeners. The base mock's fireEvent is a no-op spy; route it
		// through the bus so the unified close listener fires when the
		// production code dispatches INTERNAL_CLOSE.
		const fireEventSpy = sinon.spy((name: string) => {
			dialog.dispatch(name);
		});
		(dialog as { fireEvent: sinon.SinonSpy }).fireEvent = fireEventSpy;

		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "reuseCloseDuringOpenOverlayPopover",
			owner: createMockView(),
			dockingControl: { id: "anchor" } as unknown as Control,
			fragmentName: "ReusePopover",
			controllerName: "ReuseController",
			cacheMode: "reuse",
		});
		providerRef = provider;

		let closeFired = 0;
		provider.attachEvent("CLOSE", () => {
			closeFired += 1;
		});

		// First cycle: normal open. INTERNAL_CLOSE on the dialog drives the
		// CLOSE listener since there is no afterClose for a non-Dialog
		// overlay.
		await provider.open();
		dialog.dispatch("INTERNAL_CLOSE");
		assert.strictEqual(closeFired, 1, "First-cycle CLOSE fires via INTERNAL_CLOSE");

		const fireEventCallsBefore = fireEventSpy.callCount;

		// Second cycle: openBy synchronously calls provider.close(),
		// which sets cancelPending. Post-_openOverlay branch must fire
		// INTERNAL_CLOSE on the dialog. INTERNAL_CLOSE dispatch is
		// synchronous, so the unified listener fires CLOSE before
		// provider.open() resolves.
		await provider.open();

		assert.strictEqual(
			openByCallCount,
			2,
			"Cached dialog.openBy() was invoked a second time (we DID enter _openOverlay)",
		);
		const internalCloseFires = fireEventSpy
			.getCalls()
			.slice(fireEventCallsBefore)
			.filter((c) => c.args[0] === "INTERNAL_CLOSE").length;
		assert.strictEqual(
			internalCloseFires,
			1,
			"INTERNAL_CLOSE fired once from the post-_openOverlay cancelPending branch",
		);
		assert.strictEqual(
			internals(provider)._cancelPending,
			false,
			"cancelPending reset after triggering INTERNAL_CLOSE",
		);
		assert.strictEqual(
			closeFired,
			2,
			"Provider CLOSE fires exactly once after the cancel-during-open path completes",
		);
		assert.strictEqual(
			internals(provider)._isOpened,
			false,
			"isOpened reset by the unified close listener calling onClose()",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - getController/getCacheMode/updateData accessors
// ============================================================
QUnit.module("DialogProvider - getController/getCacheMode/updateData accessors");

QUnit.test("getCacheMode returns configured cacheMode", (assert: Assert) => {
	const providerDefault = new DialogProvider(asComponent(), {
		id: "test",
		owner: createMockView(),
		fragmentName: "TestDialog",
	});
	assert.strictEqual(providerDefault.getCacheMode(), "destroy", "Default cacheMode is 'destroy'");
	providerDefault.destroy();

	const providerReuse = new DialogProvider(asComponent(), {
		id: "test",
		owner: createMockView(),
		fragmentName: "TestDialog",
		cacheMode: "reuse",
	});
	assert.strictEqual(
		providerReuse.getCacheMode(),
		"reuse",
		"Configured cacheMode 'reuse' is returned",
	);
	providerReuse.destroy();
});

QUnit.test("getController returns undefined before open()", (assert: Assert) => {
	const provider = new DialogProvider(asComponent(), {
		id: "test",
		owner: createMockView(),
		fragmentName: "TestDialog",
		controllerName: "TestController",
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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Create a fake overlay that does NOT have a close() method. This is
		// the code path where INTERNAL_CLOSE matters. We also omit `open` so the
		// openOverlay() branch is a no-op in tests.
		const noCloseOverlay = {
			attachEvent: sinon.spy(),
			detachEvent: sinon.spy(),
			destroy: sinon.spy(),
			isDestroyed: () => false,
			fireEvent: sinon.spy(),
		};
		this.stub(Fragment, "load").resolves(noCloseOverlay as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "noCloseDialog",
			owner: createMockView(),
			fragmentName: "NoClose",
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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Capture the INTERNAL_CLOSE listener when it's attached so we can
		// simulate the dialog's own fireEvent() bubbling back into the
		// close-event listener that calls onClose() + fireEvent("CLOSE").
		let capturedInternalCloseHandler: (() => void) | undefined;

		const noCloseOverlay = {
			attachEvent: sinon.spy((eventName: string, handler: () => void) => {
				if (eventName === "INTERNAL_CLOSE") {
					capturedInternalCloseHandler = handler;
				}
			}),
			detachEvent: sinon.spy(),
			destroy: sinon.spy(),
			isDestroyed: () => false,
			fireEvent: sinon.spy((eventName: string) => {
				// Mirror real UI5 EventProvider semantics: firing dispatches to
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
			owner: createMockView(),
			fragmentName: "NoClose",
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
			internals(provider)._isOpened,
			false,
			"isOpened reset to false via onClose(); unified cleanup ran",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: user `.on()` on a close event
// ============================================================
// When a consumer registers `.on("CANCEL", cb)` and the provider is
// configured with `closeEvents: ["CANCEL"]`, the unified close listener
// (which nulls `_dialog` via onClose) is attached before the wrapped user
// listener, so FIFO dispatch runs `wrapped` with `_dialog === null`; without
// a guard it throws `Cannot read properties of null (reading
// 'detachEvent')`. The guard inside `wrapped` skips the detach when
// `_dialog` is already gone and still invokes the user callback.
QUnit.module("DialogProvider - regression: on() + closeEvents collision");

QUnit.test(
	"user `.on(CLOSE_EVENT, cb)` fires cleanly when the same event is a closeEvent",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const bus = createEventBusDialog();
		this.stub(Fragment, "load").resolves(asDialog(bus));

		const provider = new DialogProvider(asComponent(), {
			id: "collidingDialog",
			owner: createMockView(),
			fragmentName: "Colliding",
			closeEvents: ["CANCEL"],
		});

		const userCancel = sinon.spy();
		provider.on("CANCEL", userCancel);

		await provider.open();

		// Dispatch CANCEL: the close listener runs first (nulls _dialog),
		// then the wrapped user listener runs. Without the null guard the
		// wrapped call throws and `userCancel` never fires.
		assert.ok(!userCancel.called, "sanity check: user handler not called before dispatch");
		bus.dispatch("CANCEL");
		assert.ok(
			userCancel.calledOnce,
			"user CANCEL handler still fires exactly once after the close listener runs first",
		);

		provider.destroy();
	},
);

QUnit.test(
	"once(CLOSE_EVENT) resolves when the same event is a closeEvent (pre- and post-open)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const fakeEvent: FakeEvent = { getParameter: () => undefined };
		const settle = (p: Promise<unknown>) =>
			p.then(
				(event) => event,
				(error: Error) => error.message,
			);

		const fragmentLoad = this.stub(Fragment, "load");
		for (const registration of ["pre-open", "post-open"]) {
			const bus = createEventBusDialog();
			fragmentLoad.resolves(asDialog(bus));

			const provider = new DialogProvider(asComponent(), {
				id: "collidingOnce",
				owner: createMockView(),
				fragmentName: "Colliding",
				closeEvents: ["CANCEL"],
			});

			let outcome: Promise<unknown> | undefined;
			if (registration === "pre-open") outcome = settle(provider.once("CANCEL"));
			await provider.open();
			if (registration === "post-open") outcome = settle(provider.once("CANCEL"));

			bus.dispatch("CANCEL", fakeEvent);

			assert.strictEqual(
				await outcome,
				fakeEvent,
				`${registration}: once() resolves with the event`,
			);

			provider.destroy();
		}
	},
);

// ============================================================
// Module: DialogProvider - getId()
// ============================================================
QUnit.module("DialogProvider - getId()");

QUnit.test("returns the view-scoped dialog ID", (assert: Assert) => {
	const provider = new DialogProvider(asComponent(), {
		id: "editDialog",
		owner: createMockView(),
		fragmentName: "Edit",
	});

	assert.strictEqual(provider.getId(), "view--editDialog", "getId returns the scoped dialog ID");

	provider.destroy();
});

QUnit.test("constructor rejects empty or whitespace-only id", (assert: Assert) => {
	assert.throws(
		() =>
			new DialogProvider(asComponent(), {
				id: "",
				owner: createMockView(),
				fragmentName: "Edit",
			}),
		/non-empty/,
		"empty id throws in constructor",
	);
	assert.throws(
		() =>
			new DialogProvider(asComponent(), {
				id: " \t ",
				owner: createMockView(),
				fragmentName: "Edit",
			}),
		/non-empty/,
		"whitespace-only id throws in constructor",
	);
});

// ============================================================
// Module: DialogProvider - once(); promise-based single-event await
// ============================================================
QUnit.module("DialogProvider - once()");

QUnit.test(
	"resolves with the event when it fires after open()",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Capture handlers from attachEvent. Post-open once() routes through
		// `_attachDeferredHandler`, which calls `attachEvent` with a
		// self-detaching wrapper; the test invokes the captured handler with
		// a fake Event.
		const capturedHandlers: Record<string, (event: FakeEvent) => void> = {};
		const dialogMock = createMockDialog({
			attachEvent: sinon.spy((eventName: string, handler: (event: FakeEvent) => void) => {
				capturedHandlers[eventName] = handler;
			}),
		});
		this.stub(Fragment, "load").resolves(asDialog(dialogMock));

		const provider = new DialogProvider(asComponent(), {
			id: "saveDialog",
			owner: createMockView(),
			fragmentName: "SaveDialog",
		});

		await provider.open();

		const fakeEvent: FakeEvent = {
			getParameter: (key: string) => (key === "data" ? { id: 1 } : undefined),
		};

		const promise = provider.once("SAVE");
		capturedHandlers.SAVE(fakeEvent);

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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const capturedHandlers: Record<string, (event: FakeEvent) => void> = {};
		const dialogMock = createMockDialog({
			attachEvent: sinon.spy((eventName: string, handler: (event: FakeEvent) => void) => {
				capturedHandlers[eventName] = handler;
			}),
		});
		this.stub(Fragment, "load").resolves(asDialog(dialogMock));

		const provider = new DialogProvider(asComponent(), {
			id: "confirmDialog",
			owner: createMockView(),
			fragmentName: "Confirm",
		});

		// Queue the once() BEFORE open() so the handler is deferred
		const promise = provider.once("CONFIRM");
		await provider.open();

		// Now the deferred handler should be attached to the dialog
		const fakeEvent: FakeEvent = {
			getParameter: (key: string) => (key === "reason" ? "user-confirmed" : undefined),
		};
		capturedHandlers.CONFIRM(fakeEvent);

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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const capturedHandlers: Record<string, (event?: FakeEvent) => void> = {};
		const dialogMock = createMockDialog({
			attachEvent: sinon.spy((eventName: string, handler: (event?: FakeEvent) => void) => {
				capturedHandlers[eventName] = handler;
			}),
		});
		this.stub(Fragment, "load").resolves(asDialog(dialogMock));

		const provider = new DialogProvider(asComponent(), {
			id: "cancelDialog",
			owner: createMockView(),
			fragmentName: "Cancel",
		});

		await provider.open();

		const promise = provider.once("SAVE");
		// Simulate the dialog closing; triggers the closeEvents listener
		// which fires CLOSE on the provider.
		capturedHandlers.afterClose();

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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const libLoadSpy = this.stub(Lib, "load").resolves();
		const fragmentLoadStub = this.stub(Fragment, "load").resolves(asDialog(createMockDialog()));

		const provider = new DialogProvider(asComponent(), {
			id: "richTextDialog",
			owner: createMockView(),
			fragmentName: "RichTextDialog",
			lazyLibraries: ["sap.ui.richtexteditor", "sap.ui.layout"],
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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const libLoadSpy = this.spy(Lib, "load");
		this.stub(Fragment, "load").resolves(asDialog(createMockDialog()));

		const provider = new DialogProvider(asComponent(), {
			id: "plainDialog",
			owner: createMockView(),
			fragmentName: "Plain",
		});

		await provider.open();

		assert.ok(
			libLoadSpy.notCalled,
			"Lib.load is never called for dialogs without lazyLibraries",
		);

		provider.destroy();
	},
);

QUnit.test(
	"open() rejects and resets isOpening when Lib.load() fails",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const loadError = new Error("simulated library load failure");
		this.stub(Lib, "load").rejects(loadError);
		const fragmentLoadStub = this.stub(Fragment, "load").resolves(asDialog(createMockDialog()));

		const provider = new DialogProvider(asComponent(), {
			id: "broken",
			owner: createMockView(),
			fragmentName: "BrokenDialog",
			lazyLibraries: ["nonexistent.lib"],
		});

		let caught: unknown;
		try {
			await provider.open();
		} catch (err) {
			caught = err;
		}

		assert.strictEqual(caught, loadError, "open() rejects with the Lib.load error");
		assert.ok(
			fragmentLoadStub.notCalled,
			"Fragment.load is not called when the library preload fails",
		);
		assert.strictEqual(
			internals(provider)._isOpening,
			false,
			"isOpening is reset by the try/finally after a Lib.load failure",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - destroy() settles pending once() promises
// Regression: destroy() must fire CLOSE before tearing down the
// EventProvider bus, or any `await provider.once(...)` hangs forever.
// ============================================================
QUnit.module("DialogProvider - destroy() settles pending once() promises");

QUnit.test(
	"destroy() rejects pending once() promise with the close-before-fire error",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "destroyWhilePending",
			owner: createMockView(),
			fragmentName: "DestroyDialog",
		});

		await provider.open();

		const pending = provider.once("SAVE");

		// Destroy WITHOUT firing SAVE. destroy() fires CLOSE before tearing
		// down, so the once() promise rejects instead of hanging forever.
		provider.destroy();

		let rejected = false;
		let errorMessage = "";
		try {
			await pending;
		} catch (error) {
			rejected = true;
			errorMessage = (error as Error).message;
		}

		assert.ok(rejected, "once() promise rejected after destroy()");
		assert.ok(
			errorMessage.includes("closed before event was fired"),
			`rejection carries the close-before-fire reason (got: "${errorMessage}")`,
		);
	},
);

QUnit.test(
	"destroy() on a never-opened provider is safe and fires CLOSE exactly once",
	(assert: Assert) => {
		const provider = new DialogProvider(asComponent(), {
			id: "neverOpened",
			owner: createMockView(),
			fragmentName: "NeverOpenedDialog",
		});

		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});

		let threw = false;
		try {
			provider.destroy();
		} catch {
			threw = true;
		}

		assert.strictEqual(threw, false, "destroy() on a never-opened provider does not throw");
		assert.strictEqual(
			closeCount,
			1,
			"CLOSE fires exactly once on destroy of a never-opened provider",
		);
	},
);

QUnit.test(
	"destroy() does not double-fire CLOSE when already closed normally",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "normalClose",
			owner: createMockView(),
			fragmentName: "NormalCloseDialog",
		});

		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});

		await provider.open();

		// Simulate a normal close through the unified close-event handler.
		dialog.dispatch("afterClose");
		assert.strictEqual(closeCount, 1, "CLOSE fires once for the normal close path");

		provider.destroy();
		assert.strictEqual(
			closeCount,
			1,
			"CLOSE is NOT re-fired by destroy() because closeFired is already set",
		);
	},
);

QUnit.test(
	"destroy() calls the controller's onExit before destroying the dialog",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		const controller = createMockController();
		let destroyedAtExit: boolean | undefined;
		controller.onExit = sinon.spy(() => {
			destroyedAtExit = dialog.destroy.called;
		});
		this.stub(Fragment, "load").resolves(asDialog(dialog));
		this.stub(Controller, "create").resolves(asController(controller));

		const provider = new DialogProvider(asComponent(), {
			id: "destroyExitOrder",
			owner: createMockView(),
			fragmentName: "ExitOrder",
			controllerName: "ExitOrder",
		});

		await provider.open();
		provider.destroy();

		assert.ok(controller.onExit.calledOnce, "onExit runs once");
		assert.strictEqual(destroyedAtExit, false, "dialog is still alive when onExit runs");
	},
);

QUnit.test(
	"destroy() destroys the controller it created, after onExit",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = createMockController();
		this.stub(Fragment, "load").resolves(asDialog(createEventBusDialog()));
		this.stub(Controller, "create").resolves(asController(controller));
		const provider = new DialogProvider(asComponent(), {
			id: "destroyController",
			owner: createMockView(),
			fragmentName: "DestroyController",
			controllerName: "DestroyController",
		});

		await provider.open();
		provider.destroy();

		assert.ok(controller.destroy.calledOnce, "controller destroyed once");
		assert.ok(controller.destroy.calledAfter(controller.onExit), "after its onExit hook");
	},
);

QUnit.test(
	"a controller created while destroy() runs is destroyed, not leaked",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = createMockController();
		let resolveController!: (value: AbstractDialogController) => void;
		this.stub(Controller, "create").returns(
			new Promise<AbstractDialogController>((resolve) => {
				resolveController = resolve;
			}) as never,
		);
		const loadFragment = this.stub(Fragment, "load");
		const provider = new DialogProvider(asComponent(), {
			id: "destroyDuringCreate",
			owner: createMockView(),
			fragmentName: "DestroyDuringCreate",
			controllerName: "DestroyDuringCreate",
		});

		const opening = provider.open();
		provider.destroy();
		resolveController(asController(controller));
		await opening;

		assert.ok(controller.destroy.calledOnce, "the late controller is destroyed");
		assert.notOk(controller.onExit.called, "its onExit never runs, onInit never did");
		assert.notOk(loadFragment.called, "the fragment is not loaded for a destroyed provider");
	},
);

QUnit.test(
	"a controller is destroyed when its fragment load fails or returns several roots",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controllers = [createMockController(), createMockController()];
		this.stub(Controller, "create")
			.onFirstCall()
			.resolves(asController(controllers[0]))
			.onSecondCall()
			.resolves(asController(controllers[1]));
		this.stub(Fragment, "load")
			.onFirstCall()
			.rejects(new Error("load failed"))
			.onSecondCall()
			.resolves([createEventBusDialog(), createEventBusDialog()] as never);
		const open = async (id: string) => {
			const provider = new DialogProvider(asComponent(), {
				id,
				owner: createMockView(),
				fragmentName: "Broken",
				controllerName: "Broken",
			});
			try {
				await provider.open();
			} catch {
				// the failure itself is covered elsewhere; only the cleanup matters here
			}
		};

		await open("failingLoad");
		await open("severalRoots");

		assert.ok(controllers[0].destroy.calledOnce, "destroyed after a rejected load");
		assert.ok(controllers[1].destroy.calledOnce, "destroyed after a multi-root fragment");
	},
);

QUnit.test(
	"closing a destroy-mode provider destroys its controller, a reuse-mode one keeps it",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialogs = [createEventBusDialog(), createEventBusDialog()];
		const controllers = [createMockController(), createMockController()];
		this.stub(Fragment, "load")
			.onFirstCall()
			.resolves(asDialog(dialogs[0]))
			.onSecondCall()
			.resolves(asDialog(dialogs[1]));
		this.stub(Controller, "create")
			.onFirstCall()
			.resolves(asController(controllers[0]))
			.onSecondCall()
			.resolves(asController(controllers[1]));
		const open = async (
			id: string,
			cacheMode: "destroy" | "reuse",
			dialog: (typeof dialogs)[0],
		) => {
			const provider = new DialogProvider(asComponent(), {
				id,
				owner: createMockView(),
				fragmentName: id,
				controllerName: id,
				cacheMode,
			});
			await provider.open();
			dialog.dispatch("afterClose");
			return provider;
		};

		const destroyMode = await open("closeDestroyMode", "destroy", dialogs[0]);
		const reuseMode = await open("closeReuseMode", "reuse", dialogs[1]);

		assert.ok(controllers[0].destroy.calledOnce, "destroy mode: controller destroyed on close");
		assert.ok(
			controllers[1].destroy.notCalled,
			"reuse mode: controller kept for the next open",
		);
		destroyMode.destroy();
		reuseMode.destroy();
	},
);

QUnit.test(
	"destroy-mode provider re-opened after a close runs cleanup and fires CLOSE again",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const first = createEventBusDialog();
		const second = createEventBusDialog();
		this.stub(Fragment, "load")
			.onFirstCall()
			.resolves(asDialog(first))
			.onSecondCall()
			.resolves(asDialog(second));
		const secondController = createMockController();
		this.stub(Controller, "create")
			.onFirstCall()
			.resolves(asController(createMockController()))
			.onSecondCall()
			.resolves(asController(secondController));

		const provider = new DialogProvider(asComponent(), {
			id: "destroyModeReopen",
			owner: createMockView(),
			fragmentName: "Reopen",
			controllerName: "Reopen",
		});

		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});

		await provider.open();
		first.dispatch("afterClose");
		await provider.open();
		second.dispatch("afterClose");

		assert.strictEqual(closeCount, 2, "CLOSE fires for both cycles");
		assert.ok(second.destroy.calledOnce, "second cycle's dialog is destroyed on close");
		assert.ok(secondController.onExit.calledOnce, "second cycle's controller gets onExit");

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - on() handler leak across reuse cycles
// Regression: in reuse mode, a non-persistent on() handler attached in
// cycle N but never fired must not stay bound to the reused dialog
// instance, or on cycle N+1 the stale handler fires alongside new handlers
// with a frozen closure from the previous cycle.
// ============================================================
QUnit.module("DialogProvider - on() handler leak across reuse cycles");

QUnit.test(
	"unfired non-persistent handlers are detached before the next reuse cycle",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		const controller = createMockController();
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "reuseLeak",
			owner: createMockView(),
			data: { cycle: 1 },
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});

		const firstCycleCalls: Array<{ cycle: string }> = [];
		const firstHandler = (_event?: FakeEvent) => {
			firstCycleCalls.push({ cycle: "first" });
		};

		// Attach the first-cycle handler BEFORE open so it goes through the
		// deferred path.
		provider.on("SAVE", firstHandler);

		await provider.open();

		// After the first open, the SAVE handler is attached to the dialog
		// event bus. Confirm it is there, so the rest of the test is
		// meaningful.
		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			1,
			"cycle 1: non-persistent SAVE handler is attached",
		);

		// Close the dialog WITHOUT firing SAVE. In reuse mode the dialog
		// survives, so a stale handler would too. The afterClose dispatch
		// runs DialogProvider's real `onClose()` listener, which resets the
		// internal open state naturally.
		dialog.dispatch("afterClose");

		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			0,
			"cycle 1 close: leaked SAVE handler has been detached",
		);

		// Cycle 2: attach a fresh handler for the same event.
		const secondCycleCalls: Array<{ cycle: string }> = [];
		const secondHandler = (_event?: FakeEvent) => {
			secondCycleCalls.push({ cycle: "second" });
		};
		provider.on("SAVE", secondHandler);

		await provider.open();

		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			1,
			"cycle 2: only the fresh handler is attached, no leak from cycle 1",
		);

		// Fire SAVE. Only the second-cycle handler should see it.
		dialog.dispatch("SAVE");

		assert.deepEqual(
			firstCycleCalls,
			[],
			"first-cycle handler does NOT fire in the second cycle",
		);
		assert.deepEqual(
			secondCycleCalls,
			[{ cycle: "second" }],
			"second-cycle handler fires exactly once",
		);

		// After firing, self-detach removes the handler, so the bus is empty.
		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			0,
			"after fire, the non-persistent handler self-detaches",
		);

		provider.destroy();
	},
);

QUnit.test(
	"on() handler attached AFTER open is detached on close (reuse cycle)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Same leak as the test above, but on the post-open registration path
		// rather than the deferred (pre-open) one: an on() call after open()
		// must not leave its wrapper in the dialog's event bus across reuse
		// cycles when the event never fires.
		const dialog = createEventBusDialog();
		const controller = createMockController();
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "reuseLeakPostOpen",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});

		await provider.open();

		const cycleOneCalls: Array<{ cycle: string }> = [];
		provider.on("SAVE", () => {
			cycleOneCalls.push({ cycle: "first" });
		});

		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			1,
			"cycle 1: post-open SAVE handler is attached",
		);

		// Close without firing SAVE. The handler must be detached on close,
		// not stay bound on the reused dialog.
		dialog.dispatch("afterClose");

		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			0,
			"cycle 1 close: post-open SAVE handler is detached",
		);

		await provider.open();

		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			0,
			"cycle 2: no leaked handler from cycle 1",
		);

		dialog.dispatch("SAVE");

		assert.deepEqual(cycleOneCalls, [], "cycle 1 post-open handler does NOT fire in cycle 2");

		provider.destroy();
	},
);

QUnit.test(
	"once() handler attached AFTER open is detached on close (reuse cycle)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// `once()` mirrors `on()`'s post-open registration path: the
		// once-wrapper must not stay on the reused dialog after a close route
		// that did not fire the awaited event.
		const dialog = createEventBusDialog();
		const controller = createMockController();
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "reuseLeakPostOpenOnce",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});

		await provider.open();

		const oncePromise = provider.once("CONFIRM");
		// Swallow the rejection from the close path so unhandled-rejection
		// noise does not leak into other tests.
		const onceOutcome: { resolved: boolean; rejected: boolean } = {
			resolved: false,
			rejected: false,
		};
		void oncePromise.then(
			() => {
				onceOutcome.resolved = true;
			},
			() => {
				onceOutcome.rejected = true;
			},
		);

		assert.strictEqual(
			dialog.handlerCount("CONFIRM"),
			1,
			"cycle 1: post-open CONFIRM once-handler is attached",
		);

		// Close without firing CONFIRM. The provider's CLOSE path will reject
		// the promise; the dialog-side wrapper must be detached.
		dialog.dispatch("afterClose");
		await Promise.resolve();
		await Promise.resolve();

		assert.strictEqual(
			dialog.handlerCount("CONFIRM"),
			0,
			"cycle 1 close: post-open CONFIRM once-handler is detached",
		);
		assert.ok(onceOutcome.rejected, "once() promise rejects via the CLOSE path");
		assert.notOk(onceOutcome.resolved, "once() promise does NOT resolve");

		await provider.open();

		assert.strictEqual(
			dialog.handlerCount("CONFIRM"),
			0,
			"cycle 2: no leaked CONFIRM once-handler from cycle 1",
		);

		provider.destroy();
	},
);

QUnit.test(
	"re-open while still open keeps the live cycle's on()/once() handlers attached",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		this.stub(Fragment, "load").resolves(asDialog(dialog));
		this.stub(Controller, "create").resolves(asController(createMockController()));

		const provider = new DialogProvider(asComponent(), {
			id: "reuseReopenWhileOpen",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
		});

		await provider.open();

		// DialogManager.open() on a still-open reuse provider returns it
		// synchronously; the consumer chains handlers before open() resumes.
		const reopen = provider.open();
		const saved = provider.once("SAVE").then(
			(event): unknown => event,
			() => "rejected",
		);
		const onSave = sinon.spy();
		provider.on("SAVE", onSave);
		await reopen;

		assert.strictEqual(
			dialog.handlerCount("SAVE"),
			2,
			"once() and on() handlers stay attached",
		);

		const fakeEvent: FakeEvent = { getParameter: () => undefined };
		dialog.dispatch("SAVE", fakeEvent);
		provider.destroy();

		assert.strictEqual(await saved, fakeEvent, "once() resolves with the SAVE event");
		assert.ok(onSave.calledOnce, "on() handler fires");
	},
);

// ============================================================
// Module: DialogProvider - regression: destroy() during in-flight Fragment.load
// FLP `Component.exit` race: destroy() fires while `Fragment.load` is still
// pending. The resumed continuation must bail out and tear down the freshly
// loaded fragment instead of attaching an orphaned overlay to the (now-
// disposed) view and opening it.
// ============================================================
QUnit.module("DialogProvider - regression: destroy() during in-flight Fragment.load");

QUnit.test(
	"resumed open() destroys the loaded fragment and never opens it",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createMockDialog();
		let resolveLoad!: (value: unknown) => void;
		const pending = new Promise((resolve) => {
			resolveLoad = resolve;
		});
		this.stub(Fragment, "load").returns(pending as unknown as ReturnType<typeof Fragment.load>);

		const view = createMockView();
		const provider = new DialogProvider(asComponent(), {
			id: "raceDialog",
			owner: view,
			fragmentName: "RaceDialog",
			closeEvents: ["afterClose"],
		});

		// Fire-and-forget open(); the await on Fragment.load will not resolve
		// until we explicitly resolveLoad() below.
		const openPromise = provider.open();

		// Tear the provider down while the fragment load is still pending.
		provider.destroy();

		// Now resolve Fragment.load with a freshly built dialog. The provider
		// must NOT attach it to the view, NOT open it, and MUST destroy it.
		resolveLoad(dialog);
		await openPromise;

		assert.ok(
			dialog.destroy.calledOnce,
			"loaded fragment is destroyed by the post-await guard",
		);
		assert.ok(dialog.open.notCalled, "loaded fragment is NEVER opened");
		// `_dialog` stays null (initial value); the post-await guard returns
		// before the assignment that would have captured the loaded fragment.
		assert.strictEqual(
			internals(provider)._dialog,
			null,
			"provider does not retain a reference to the loaded fragment",
		);

		const viewMock = view as unknown as { addDependent: sinon.SinonSpy };
		assert.ok(
			viewMock.addDependent.notCalled,
			"loaded fragment is NOT added as a dependent of the view",
		);
	},
);

QUnit.test(
	"destroy() while Fragment.load is pending does not call onExit on an uninitialized controller",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = createMockController();
		this.stub(Controller, "create").resolves(asController(controller));
		let resolveLoad!: (value: unknown) => void;
		const pending = new Promise((resolve) => {
			resolveLoad = resolve;
		});
		const fragmentLoad = this.stub(Fragment, "load").returns(
			pending as unknown as ReturnType<typeof Fragment.load>,
		);

		const provider = new DialogProvider(asComponent(), {
			id: "raceController",
			owner: createMockView(),
			fragmentName: "RaceDialog",
			controllerName: "RaceController",
		});

		const openPromise = provider.open();
		await new Promise((resolve) => setTimeout(resolve, 0));
		assert.ok(fragmentLoad.calledOnce, "precondition: Controller.create settled, load pending");

		provider.destroy();
		resolveLoad(createMockDialog());
		await openPromise;

		assert.ok(controller.onInit.notCalled, "onInit never ran");
		assert.ok(controller.onExit.notCalled, "onExit is not called without onInit");
		assert.ok(
			controller.destroy.calledOnce,
			"the never-initialized controller is still destroyed",
		);
	},
);

QUnit.test(
	"destroy() after a failed Fragment.load does not call onExit on an uninitialized controller",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = createMockController();
		this.stub(Controller, "create").resolves(asController(controller));
		this.stub(Fragment, "load").rejects(new Error("load failed"));

		const provider = new DialogProvider(asComponent(), {
			id: "failedLoadController",
			owner: createMockView(),
			fragmentName: "Failed",
			controllerName: "FailedController",
		});

		// Mirror DialogManager's catch path.
		await provider.open().catch(() => provider.destroy());

		assert.ok(controller.onExit.notCalled, "onExit is not called without onInit");
	},
);

QUnit.test(
	"persistent handlers survive reuse cycles (control group)",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		const controller = createMockController();
		this.stub(Fragment, "load").resolves(dialog as unknown as Dialog);
		this.stub(Controller, "create").resolves(controller as unknown as AbstractDialogController);

		const provider = new DialogProvider(asComponent(), {
			id: "reusePersistent",
			owner: createMockView(),
			fragmentName: "ReuseDialog",
			controllerName: "ReuseController",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});

		const calls: string[] = [];
		provider.onPersistent("UPDATE", () => {
			calls.push("fire");
		});

		await provider.open();
		dialog.dispatch("UPDATE");
		// Real close path via the event bus resets internal open state.
		dialog.dispatch("afterClose");

		await provider.open();
		dialog.dispatch("UPDATE");

		assert.deepEqual(
			calls,
			["fire", "fire"],
			"persistent handler fires across both open cycles",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: persistent handlers across destroy-mode rebuilds
// ============================================================
QUnit.module("DialogProvider - regression: persistent handlers across destroy-mode rebuilds");

QUnit.test(
	"onPersistent handlers are re-attached to the overlay a destroy-mode re-open builds",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const first = createEventBusDialog();
		const second = createEventBusDialog();
		this.stub(Fragment, "load")
			.onFirstCall()
			.resolves(asDialog(first))
			.onSecondCall()
			.resolves(asDialog(second));

		const provider = new DialogProvider(asComponent(), {
			id: "destroyPersistent",
			owner: createMockView(),
			fragmentName: "DestroyDialog",
			closeEvents: ["afterClose"],
		});

		const calls: string[] = [];
		provider.onPersistent("UPDATE", () => calls.push("before open"));
		await provider.open();
		provider.onPersistent("UPDATE", () => calls.push("while open"));
		first.dispatch("afterClose");

		await provider.open();
		second.dispatch("UPDATE");

		assert.deepEqual(
			calls,
			["before open", "while open"],
			"both persistent handlers fire once on the rebuilt overlay",
		);

		provider.destroy();
	},
);

// ============================================================
// Module: DialogProvider - regression: multi-root fragment
// ============================================================
QUnit.module("DialogProvider - regression: multi-root fragment");

QUnit.test(
	"the roots of a multi-root fragment are destroyed before open() rejects",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const roots = [{ destroy: sinon.spy() }, { destroy: sinon.spy() }];
		this.stub(Fragment, "load").resolves(roots as unknown as Dialog);

		const provider = new DialogProvider(asComponent(), {
			id: "multiRoot",
			owner: createMockView(),
			fragmentName: "MultiRoot",
		});

		await provider.open().catch(() => provider.destroy());

		assert.ok(roots[0].destroy.calledOnce, "first root destroyed");
		assert.ok(roots[1].destroy.calledOnce, "second root destroyed");
	},
);

// ============================================================
// Module: DialogProvider - regression: throwing controller onExit
// ============================================================
QUnit.module("DialogProvider - regression: throwing controller onExit");

const openWithThrowingExit = async (sandbox: sinon.SinonSandbox) => {
	const dialog = createEventBusDialog();
	const controller = createMockController();
	controller.onExit = sinon.stub().throws(new Error("exit boom"));
	sandbox.stub(Controller, "create").resolves(asController(controller));
	sandbox.stub(Fragment, "load").resolves(asDialog(dialog));
	const logError = sandbox.stub(Log, "error");

	const provider = new DialogProvider(asComponent(), {
		id: "throwingExit",
		owner: createMockView(),
		fragmentName: "ThrowingExit",
		controllerName: "ThrowingExit",
		closeEvents: ["afterClose"],
	});
	const closeSpy = sinon.spy();
	provider.attachEvent("CLOSE", closeSpy);
	await provider.open();
	return { dialog, provider, closeSpy, logError };
};

QUnit.test(
	"a close still destroys the overlay and fires CLOSE",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { dialog, provider, closeSpy, logError } = await openWithThrowingExit(this);

		dialog.dispatch("afterClose");

		assert.ok(dialog.destroy.calledOnce, "overlay destroyed");
		assert.ok(closeSpy.calledOnce, "CLOSE fired");
		assert.ok(logError.calledOnce, "the throw is logged");

		provider.destroy();
	},
);

QUnit.test(
	"destroy() still destroys the overlay",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { dialog, provider, logError } = await openWithThrowingExit(this);

		provider.destroy();

		assert.ok(dialog.destroy.calledOnce, "overlay destroyed");
		assert.ok(logError.calledOnce, "the throw is logged");
	},
);

QUnit.module("DialogProvider - lifecycle & listener hygiene (#174)");

QUnit.test(
	"content-mode controls and footer buttons are destroyed if _buildOverlay throws before assignment",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const created = new Input({ id: "leakedContentInput" });
		const buttonDestroySpy = this.spy(Button.prototype, "destroy");
		const provider = new DialogProvider(asComponent(), {
			id: "brokenOverlay",
			owner: createMockView(),
			overlayType: "Dialog",
			state: "INVALID_STATE" as never,
			beginButton: { text: "OK" },
			endButton: { text: "Cancel" },
			content: () => created,
		});

		let threw = false;
		try {
			await provider.open();
		} catch {
			threw = true;
		}
		assert.ok(threw, "open() rejects when _buildOverlay throws");
		assert.ok(created.isDestroyed(), "content control is destroyed on _buildOverlay failure");
		assert.strictEqual(
			buttonDestroySpy.callCount,
			2,
			"beginButton and endButton are destroyed on _buildOverlay failure",
		);
		provider.destroy();

		// Also verify beginButton is destroyed if constructing endButton throws.
		buttonDestroySpy.resetHistory();
		const created2 = new Input({ id: "leakedContentInput2" });
		const provider2 = new DialogProvider(asComponent(), {
			id: "brokenEndButton",
			owner: createMockView(),
			overlayType: "Dialog",
			beginButton: { text: "OK" },
			endButton: { text: "X", type: "Bogus" as never },
			content: () => created2,
		});
		let threw2 = false;
		try {
			await provider2.open();
		} catch {
			threw2 = true;
		}
		assert.ok(threw2, "open() rejects when endButton construction throws");
		assert.ok(created2.isDestroyed(), "content control is destroyed when endButton throws");
		assert.strictEqual(
			buttonDestroySpy.callCount,
			1,
			"beginButton is destroyed when endButton construction throws",
		);
		provider2.destroy();
	},
);

QUnit.test("on() and onPersistent() are no-ops after destroy()", (assert: Assert) => {
	const provider = new DialogProvider(asComponent(), {
		id: "destroyedListeners",
		owner: createMockView(),
		fragmentName: "Destroyed",
	});
	provider.destroy();

	assert.strictEqual(
		provider.on("SAVE", () => {}),
		provider,
		"on() returns this",
	);
	assert.strictEqual(
		provider.onPersistent("SAVE", () => {}),
		provider,
		"onPersistent() returns this",
	);
	assert.strictEqual(
		internals(provider)._deferredEventHandlers.length,
		0,
		"no deferred handlers retained on a destroyed provider",
	);
});

QUnit.test(
	"once() detaches its CLOSE listener when the awaited event resolves",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		this.stub(Fragment, "load").resolves(asDialog(dialog));

		const provider = new DialogProvider(asComponent(), {
			id: "onceNoLeak",
			owner: createMockView(),
			fragmentName: "OnceNoLeak",
			cacheMode: "reuse",
		});
		await provider.open();

		const p1 = provider.once("SAVE");
		dialog.dispatch("SAVE");
		await p1;

		assert.notOk(
			provider.hasListeners("CLOSE"),
			"CLOSE listener attached by once() is detached once SAVE resolves",
		);

		provider.destroy();
	},
);

QUnit.test(
	"once() called on a closed reuse-mode provider rejects on destroy() without double-firing CLOSE",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		this.stub(Fragment, "load").resolves(asDialog(dialog));

		const provider = new DialogProvider(asComponent(), {
			id: "closedReuseOnce",
			owner: createMockView(),
			fragmentName: "ClosedReuseOnce",
			cacheMode: "reuse",
			closeEvents: ["afterClose"],
		});

		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});

		await provider.open();
		dialog.dispatch("afterClose");
		assert.strictEqual(closeCount, 1, "initial close fires CLOSE once");

		// Attach once() while the reuse-mode provider is closed (_closeFired === true).
		const pending = provider.once("SAVE");
		provider.destroy();

		let errorMessage = "";
		try {
			await pending;
		} catch (error) {
			errorMessage = (error as Error).message;
		}
		assert.ok(
			/closed before event was fired/.test(errorMessage),
			"once() on closed reuse provider rejects on destroy() instead of hanging",
		);
		assert.strictEqual(closeCount, 1, "CLOSE is not double-fired on destroy()");
	},
);

QUnit.module("DialogProvider - P0 correctness regressions");

QUnit.test(
	"custom closeEvents in reuse mode closes the overlay visually and fires CLOSE once",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const dialog = createEventBusDialog();
		this.stub(Fragment, "load").resolves(asDialog(dialog));

		const provider = new DialogProvider(asComponent(), {
			id: "reuseCustomClose",
			owner: createMockView(),
			fragmentName: "ReuseCustomClose",
			cacheMode: "reuse",
			closeEvents: ["CANCEL"],
		});

		let closeCount = 0;
		provider.attachEvent("CLOSE", () => {
			closeCount += 1;
		});

		await provider.open();
		dialog.dispatch("CANCEL");

		assert.strictEqual(
			dialog.close.callCount,
			1,
			"overlay.close() was called to visually dismiss the reuse-mode overlay",
		);
		assert.strictEqual(closeCount, 1, "CLOSE fired once when custom close event fired");

		// Simulate the follow-up afterClose from overlay.close()
		dialog.dispatch("afterClose");
		assert.strictEqual(closeCount, 1, "subsequent afterClose does not double-fire CLOSE");
		assert.strictEqual(
			dialog.close.callCount,
			1,
			"overlay.close() was not called a second time",
		);

		provider.destroy();
	},
);

QUnit.test(
	"externally destroyed overlay in reuse mode releases controller and clears pending once registrations before rebuilding",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		let firstDestroyed = false;
		const firstDialog = createEventBusDialog({
			isDestroyed: () => firstDestroyed,
		});
		const secondDialog = createEventBusDialog();
		const firstController = createMockController();
		const secondController = createMockController();

		const fragmentStub = this.stub(Fragment, "load");
		fragmentStub.onFirstCall().resolves(asDialog(firstDialog));
		fragmentStub.onSecondCall().resolves(asDialog(secondDialog));

		const controllerStub = this.stub(Controller, "create");
		controllerStub.onFirstCall().resolves(asController(firstController));
		controllerStub.onSecondCall().resolves(asController(secondController));

		const provider = new DialogProvider(asComponent(), {
			id: "extDestroyedReuse",
			owner: createMockView(),
			fragmentName: "ExtDestroyed",
			controllerName: "ExtDestroyed",
			cacheMode: "reuse",
		});

		await provider.open();
		provider.on("UNFIRED", () => {});
		assert.strictEqual(
			internals(provider)._pendingOnceRegistrations.length,
			1,
			"precondition: one pending once registration on first overlay",
		);

		// Simulate external destruction (e.g. dependent parent torn down) without afterClose.
		firstDestroyed = true;

		await provider.open();

		assert.ok(
			firstController.setRootControl.calledWith(undefined),
			"old controller detached from destroyed root control",
		);
		assert.ok(firstController.destroy.calledOnce, "old controller was destroyed");
		assert.strictEqual(
			internals(provider)._pendingOnceRegistrations.length,
			0,
			"stale _pendingOnceRegistrations from destroyed overlay were cleared",
		);
		assert.strictEqual(
			provider.getController(),
			asController(secondController),
			"fresh controller installed for rebuilt overlay",
		);
		assert.ok(secondDialog.open.calledOnce, "rebuilt overlay opened");

		provider.destroy();
	},
);
