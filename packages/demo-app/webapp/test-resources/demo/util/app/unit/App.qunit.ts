import App from "demo/util/app/controller/App.controller";

const CONTROLLER_NAME = "demo.util.app.controller.App";

type Handler = (...args: unknown[]) => void;

/** A router that records handlers by event, so a test can fire them and check the detach. */
function fakeRouter() {
	const handlers = new Map<string, { fn: Handler; listener: unknown }>();
	const detached: string[] = [];
	const bind = (event: string) => (fn: Handler, listener: unknown) => {
		handlers.set(event, { fn, listener });
	};
	const unbind = (event: string) => (fn: Handler, listener: unknown) => {
		const attached = handlers.get(event);
		if (attached?.fn === fn && attached.listener === listener) {
			handlers.delete(event);
			detached.push(event);
		}
	};
	return {
		handlers,
		detached,
		router: {
			attachBeforeRouteMatched: bind("beforeRouteMatched"),
			detachBeforeRouteMatched: unbind("beforeRouteMatched"),
			attachBypassed: bind("bypassed"),
			detachBypassed: unbind("bypassed"),
			getTargets: () => ({
				attachDisplay: bind("display"),
				detachDisplay: unbind("display"),
			}),
		},
	};
}

function setup(sandbox: sinon.SinonSandbox, pages: unknown[] = []) {
	const controller = new App(CONTROLLER_NAME);
	const { router, handlers, detached } = fakeRouter();
	const app = {
		setBusy: sandbox.spy(),
		setBusyIndicatorDelay: sandbox.spy(),
		getPages: () => pages,
	};
	sandbox.stub(controller, "getRouter").returns(router as never);
	sandbox.stub(controller, "byId").returns(app as never);
	const fire = (event: string) => handlers.get(event)?.fn.call(handlers.get(event)?.listener);
	return { controller, app, handlers, detached, fire };
}

QUnit.module("App - busy indicator");

QUnit.test(
	"the app is busy from the start, with a short indicator delay",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, app } = setup(this);

		controller.onInit();

		assert.ok(app.setBusyIndicatorDelay.calledOnceWithExactly(200), "short delay");
		assert.ok(app.setBusy.lastCall.calledWithExactly(true), "busy until the first page shows");
	},
);

QUnit.test(
	"onInit skips initial busy state when a page is already rendered",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, app } = setup(this, [{}]);

		controller.onInit();

		assert.ok(app.setBusy.notCalled, "does not stick busy when a page is already displayed");
		controller.destroy();
	},
);

QUnit.test(
	"a page display clears the busy state and the next navigation sets it again",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, app, fire } = setup(this);
		controller.onInit();

		fire("display");
		assert.ok(app.setBusy.lastCall.calledWithExactly(false), "display clears busy");

		fire("beforeRouteMatched");
		assert.ok(app.setBusy.lastCall.calledWithExactly(true), "a new route is busy again");

		fire("bypassed");
		assert.ok(app.setBusy.lastCall.calledWithExactly(false), "an unknown hash does not stay busy");
	},
);

QUnit.test(
	"onExit detaches exactly what onInit attached",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handlers, detached } = setup(this);
		controller.onInit();
		assert.strictEqual(handlers.size, 3, "three handlers attached");

		controller.onExit();

		assert.strictEqual(handlers.size, 0, "none left behind");
		assert.deepEqual(
			detached.toSorted(),
			["beforeRouteMatched", "bypassed", "display"],
			"each one detached with the same function and listener",
		);
	},
);

QUnit.module("App - content density");

QUnit.test(
	"onInit applies owner component content density class to the root view when non-empty",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = setup(this);
		const addStyleClass = this.spy();
		this.stub(controller, "getOwnerComponent").returns({
			getContentDensityClass: () => "sapUiSizeCompact",
		} as never);
		this.stub(controller, "getView").returns({ addStyleClass } as never);

		controller.onInit();

		assert.ok(
			addStyleClass.calledOnceWithExactly("sapUiSizeCompact"),
			"density class applied to root view instead of document.body",
		);
		controller.destroy();
	},
);

QUnit.test(
	"onInit skips addStyleClass when FLP already supplies density (empty string)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = setup(this);
		const addStyleClass = this.spy();
		this.stub(controller, "getOwnerComponent").returns({
			getContentDensityClass: () => "",
		} as never);
		this.stub(controller, "getView").returns({ addStyleClass } as never);

		controller.onInit();

		assert.ok(addStyleClass.notCalled, "no class added when FLP already sets density");
		controller.destroy();
	},
);
