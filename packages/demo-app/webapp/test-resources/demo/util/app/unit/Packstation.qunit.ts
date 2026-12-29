import type JSONModel from "sap/ui/model/json/JSONModel";
import MessageType from "sap/ui/core/message/MessageType";
import Packstation from "demo/util/app/controller/Packstation.controller";
import { digitsOnly } from "demo/util/app/model/parsers";
import type { Order, PackstationAction } from "demo/util/app/model/packstation";
import type { ExecuteResult } from "ui5/misc/util/actions/ActionState";

const CONTROLLER_NAME = "demo.util.app.controller.Packstation";

const order: Order = {
	warehouse: "1710",
	orderId: "1000001",
	status: "OPEN",
	statusName: "Open",
	resource: "RES01",
	weight: "10.5",
	unit: "KG",
	etag: 'W/"OPEN-RES01-10.5"',
};

type Internals = {
	odata: {
		read(...args: unknown[]): Promise<unknown>;
		callFunction(...args: unknown[]): Promise<unknown>;
		update(...args: unknown[]): Promise<unknown>;
	};
	focusHandler: { set(...args: unknown[]): void; clear(): void };
	scan: JSONModel;
	actions: {
		getModel(): JSONModel;
		getState(): { order: Order | null; stale: boolean };
		execute(id: PackstationAction, arg?: unknown): Promise<ExecuteResult>;
	};
};

/**
 * Real `onInit` (ActionState, FocusHandler, a page-owned V2 model), with the component,
 * view, OData calls and focus target stubbed. `afterClose` is the dialog's captured handler.
 */
function setup(sandbox: sinon.SinonSandbox) {
	const controller = new Packstation(CONTROLLER_NAME);
	const internals = controller as unknown as Internals;
	const handleHttpError = sandbox.stub();
	const showSuccess = sandbox.stub();
	const showInfo = sandbox.stub();
	const close = sandbox.stub();
	const destroy = sandbox.stub();
	const dialog = { afterClose: undefined as (() => void) | undefined };
	const provider = {
		once(event: string) {
			if (event === "afterClose") {
				return new Promise<void>((resolve) => {
					dialog.afterClose = resolve;
				});
			}
			return Promise.resolve();
		},
		close,
		destroy,
	};
	const open = sandbox.stub().returns(provider);
	let routeHandler: ((event: { getParameter(name: string): string }) => void) | undefined;
	let routeThis: unknown;
	const router = {
		attachRouteMatched: sandbox.stub().callsFake((fn: typeof routeHandler, ctx: unknown) => {
			routeHandler = fn;
			routeThis = ctx;
		}),
		detachRouteMatched: sandbox.stub(),
	};
	const read = sandbox.stub();
	const callFunction = sandbox.stub();
	const update = sandbox.stub();
	sandbox.stub(controller, "getView").returns({ setModel: () => undefined } as never);
	sandbox.stub(controller, "getRouter").returns(router as never);
	sandbox.stub(controller, "getOwnerComponent").returns({
		getMessageHandler: () => ({ handleHttpError, showSuccess, showInfo }),
		getDialogManager: () => ({ open }),
		getPackstationService: () => ({ read, callFunction, update }),
	} as never);
	sandbox
		.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		)
		.resolves({ getText: (key: string, args: string[] = []) => [key, ...args].join("|") });
	controller.onInit();
	const focus = sandbox.stub(internals.focusHandler, "set");
	const clearFocus = sandbox.stub(internals.focusHandler, "clear");
	const matchRoute = (name: string) => {
		routeHandler?.call(routeThis, { getParameter: () => name });
	};
	return {
		controller,
		internals,
		handleHttpError,
		showSuccess,
		showInfo,
		close,
		destroy,
		open,
		dialog,
		read,
		callFunction,
		update,
		focus,
		clearFocus,
		matchRoute,
	};
}

/** A ScannerInput submit event carrying `rawValue` and the parsed `value`. */
function scanEvent(rawValue: string, value: string): never {
	return {
		getParameter: (name: string) => (name === "rawValue" ? rawValue : value),
	} as never;
}

/** Lets the stubbed bundle promise from setup() settle. */
function bundleLoaded(): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, 0));
}

QUnit.module("Packstation controller", {
	afterEach(this: { controller?: Packstation }) {
		this.controller?.onExit();
	},
});

QUnit.test(
	"a scan reads the order, opens it, and closing the dialog refocuses the scanner",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		t.read.resolves(order);

		await t.internals.actions.execute("lookup", "1000001");

		assert.strictEqual(
			t.read.firstCall.args[0],
			"/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')",
			"reads the scanned order",
		);
		assert.ok(t.open.calledOnce, "dialog opened");
		assert.strictEqual(t.internals.actions.getModel().getProperty("/complete/enabled"), true);

		t.dialog.afterClose?.();
		await bundleLoaded();
		assert.ok(t.focus.calledWith("scanInput"), "afterClose refocuses the scanner");
		assert.strictEqual(
			t.internals.actions.getState().order,
			null,
			"order cleared for the next scan",
		);
	},
);

QUnit.test(
	"an unknown order shows the not-found text and refocuses when the box closes",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		const error = Object.assign(new Error("HTTP request failed"), { statusCode: "404" });
		t.read.rejects(error);

		await t.internals.actions.execute("lookup", "1000999");

		assert.ok(t.open.notCalled, "no dialog");
		const [passed, text, options] = t.handleHttpError.firstCall.args;
		assert.strictEqual(passed, error, "the error goes to handleHttpError for categorizing");
		assert.strictEqual(text, "packstation.error.notFound|1000999");
		assert.notOk(t.focus.called, "focus waits for the box to close");
		options.onClose();
		assert.ok(t.focus.calledWith("scanInput"), "closing the box refocuses the scanner");
	},
);

QUnit.test(
	"complete sends the ETag; a 412 blocks completing until reload",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		t.read.resolves(order);
		await t.internals.actions.execute("lookup", "1000001");
		t.callFunction.rejects(
			Object.assign(new Error("HTTP request failed"), { statusCode: "412" }),
		);

		await t.internals.actions.execute("complete");

		const [name, params] = t.callFunction.firstCall.args as [string, Record<string, unknown>];
		assert.strictEqual(name, "/CompleteWarehouseOrder");
		assert.strictEqual(params.eTag, order.etag, "If-Match carries the ETag from the read");
		assert.deepEqual(params.urlParameters, { Warehouse: "1710", WarehouseOrder: "1000001" });
		const [, text, options] = t.handleHttpError.firstCall.args;
		assert.strictEqual(text, "packstation.error.conflict|1000001");
		assert.strictEqual(options.type, MessageType.Warning, "a conflict is a warning");
		assert.strictEqual(
			t.internals.actions.getModel().getProperty("/complete/reason"),
			"packstation.reason.reloadFirst",
		);
		assert.notOk(t.close.called, "the dialog stays open for Reload");
		t.focus.resetHistory();
		options.onClose();
		assert.ok(
			t.focus.calledOnceWith("packstationOrder--reloadOrderButton"),
			"closing the conflict box moves focus to Reload",
		);

		const freshOrder: Order = { ...order, etag: 'W/"OPEN-RES99-10.5"' };
		t.read.resolves(freshOrder);
		await t.internals.actions.execute("reload");
		assert.strictEqual(t.internals.actions.getState().stale, false, "reload clears stale");
		assert.strictEqual(
			t.internals.actions.getModel().getProperty("/complete/reason"),
			"",
			"reload clears the disabled reason on complete",
		);
		assert.strictEqual(
			t.internals.actions.getState().order?.etag,
			freshOrder.etag,
			"reload updates the stored ETag",
		);
	},
);

QUnit.test(
	"a successful complete confirms and closes the dialog",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		t.read.resolves(order);
		await t.internals.actions.execute("lookup", "1000001");
		t.callFunction.resolves({});

		await t.internals.actions.execute("complete");

		assert.ok(t.showSuccess.calledWith("packstation.completed|1000001"));
		assert.ok(t.close.calledOnce, "dialog closed; its afterClose refocuses");
		assert.ok(t.handleHttpError.notCalled);
	},
);

QUnit.test(
	"parsers.digitsOnly strips non-digits; onScan ignores empty Enter and flags scans without digits",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		t.read.resolves(order);

		assert.strictEqual(digitsOnly("WO-1000001!"), "1000001");
		assert.strictEqual(digitsOnly("abc"), "");

		t.controller.onScan(scanEvent("", ""));
		await bundleLoaded();
		assert.ok(t.read.notCalled, "empty scan triggers no lookup");
		assert.strictEqual(
			t.internals.scan.getProperty("/error"),
			"",
			"an empty Enter stays silent",
		);

		t.controller.onScan(scanEvent("abc", ""));
		await bundleLoaded();
		assert.ok(t.read.notCalled, "a scan without digits triggers no lookup");
		assert.strictEqual(
			t.internals.scan.getProperty("/error"),
			"packstation.error.notAnOrder",
			"a scan without digits says it is not an order",
		);

		t.controller.onScan(scanEvent("WO-1000001", "1000001"));
		await bundleLoaded();
		assert.ok(t.read.calledOnce, "non-empty scan triggers lookup");
		assert.strictEqual(
			t.internals.scan.getProperty("/error"),
			"",
			"a valid scan clears the error",
		);
	},
);

QUnit.test(
	"onExit during an in-flight read suppresses spurious error boxes",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		const started = Promise.withResolvers<void>();
		const read = Promise.withResolvers<Order>();
		t.read.callsFake(() => {
			started.resolve();
			return read.promise;
		});

		const pending = t.internals.actions.execute("lookup", "1000001");
		await started.promise;
		assert.ok(t.read.calledOnce, "the lookup is in flight before teardown");
		t.controller.onExit();
		this.controller = undefined;
		read.reject(new Error("ODataV2ModelPromisifier destroyed"));
		await pending;

		assert.ok(t.handleHttpError.notCalled, "teardown rejection does not pop an error box");
	},
);

QUnit.test(
	"onEscapeOrder resolves when idle and rejects while an action is in flight",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();

		const resolveIdle = this.stub();
		const rejectIdle = this.stub();
		t.controller.onEscapeOrder({ resolve: resolveIdle, reject: rejectIdle });
		assert.ok(resolveIdle.calledOnce, "resolves when idle");
		assert.ok(rejectIdle.notCalled);

		let finishRead!: (value: unknown) => void;
		t.read.returns(
			new Promise((resolve) => {
				finishRead = resolve;
			}),
		);
		const pending = t.internals.actions.execute("lookup", "1000001");
		await bundleLoaded();

		const resolveBusy = this.stub();
		const rejectBusy = this.stub();
		t.controller.onEscapeOrder({ resolve: resolveBusy, reject: rejectBusy });
		assert.ok(rejectBusy.calledOnce, "rejects while busy");
		assert.ok(resolveBusy.notCalled);

		finishRead(order);
		await pending;
	},
);

QUnit.test(
	"simulateChange updates ExecutingResource via ActionState and reload failure keeps stale",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		t.read.resolves(order);
		t.update.resolves({});
		await t.internals.actions.execute("lookup", "1000001");

		await t.internals.actions.execute("simulateChange");
		assert.ok(
			t.update.calledWith("/WarehouseOrderSet(Warehouse='1710',WarehouseOrder='1000001')", {
				ExecutingResource: "RES99",
			}),
			"toggles ExecutingResource on the server",
		);
		assert.ok(t.showInfo.calledWith("packstation.simulated|1000001"));

		t.callFunction.rejects(
			Object.assign(new Error("HTTP request failed"), { statusCode: "412" }),
		);
		await t.internals.actions.execute("complete");
		assert.strictEqual(t.internals.actions.getState().stale, true);

		t.read.rejects(Object.assign(new Error("HTTP request failed"), { statusCode: "500" }));
		await t.internals.actions.execute("reload");
		assert.strictEqual(
			t.internals.actions.getState().stale,
			true,
			"failed reload keeps stale=true",
		);
		assert.ok(t.handleHttpError.calledTwice, "reload failure forwarded to handleHttpError");
	},
);

QUnit.test(
	"route leave destroys open dialog, clears focus/state, and discards stale in-flight reads on re-enter",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();

		let resolveRead!: (value: unknown) => void;
		t.read.returns(
			new Promise((resolve) => {
				resolveRead = resolve;
			}),
		);

		const pending = t.internals.actions.execute("lookup", "1000001");
		await bundleLoaded();
		t.matchRoute("overview");
		assert.ok(t.clearFocus.calledOnce, "leaving route clears focus handler");

		t.matchRoute("packstation");
		assert.ok(t.focus.calledWith("scanInput"), "re-entering route focuses scanInput");

		resolveRead(order);
		await pending;
		assert.ok(
			t.open.notCalled,
			"stale read from previous visit does not open a phantom dialog",
		);
		assert.strictEqual(
			t.internals.actions.getState().order,
			null,
			"stale read does not mutate state after visitEpoch advanced",
		);
	},
);

QUnit.test(
	"route leave destroys an open order dialog",
	async function (this: sinon.SinonSandbox & { controller?: Packstation }, assert: Assert) {
		const t = setup(this);
		this.controller = t.controller;
		await bundleLoaded();
		t.read.resolves(order);

		await t.internals.actions.execute("lookup", "1000001");
		assert.ok(t.open.calledOnce, "lookup opened the order dialog");

		t.matchRoute("overview");
		assert.ok(t.destroy.calledOnce, "leaving the route destroys the open dialog");
	},
);
