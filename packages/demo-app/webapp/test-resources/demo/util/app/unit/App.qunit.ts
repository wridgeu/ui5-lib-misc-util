import App from "demo/util/app/controller/App.controller";
import AppControl from "sap/m/App";
import Page from "sap/m/Page";
import FlexBox from "sap/m/FlexBox";
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import type JSONModel from "sap/ui/model/json/JSONModel";

const CONTROLLER_NAME = "demo.util.app.controller.App";

type Handler = (...args: unknown[]) => void;

/** A router that records handlers by event, so a test can fire them and check the detach. */
function fakeRouter(sandbox: sinon.SinonSandbox) {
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
			attachRouteMatched: bind("routeMatched"),
			detachRouteMatched: unbind("routeMatched"),
			navTo: sandbox.spy(),
			getTargets: () => ({
				attachDisplay: bind("display"),
				detachDisplay: unbind("display"),
			}),
		},
	};
}

/** `shellService` stands in for the launchpad's ShellUIService; omitted, getService rejects as standalone does. */
function setup(
	sandbox: sinon.SinonSandbox,
	{ density = "", shellService = undefined as unknown } = {},
) {
	const controller = new App(CONTROLLER_NAME);
	const { router, handlers, detached } = fakeRouter(sandbox);
	const app = { attachEventOnce: sandbox.spy() };
	const pageHost = { setBusy: sandbox.spy() };
	const models: Record<string, JSONModel> = {};
	const view = {
		addStyleClass: sandbox.spy(),
		setModel: (model: JSONModel, name: string) => {
			models[name] = model;
		},
	};
	const service = shellService
		? Promise.resolve(shellService)
		: Promise.reject(new Error("not in the launchpad"));
	sandbox.stub(controller, "getRouter").returns(router as never);
	const byId = sandbox.stub(controller, "byId");
	byId.withArgs("app").returns(app as never);
	byId.withArgs("pageHost").returns(pageHost as never);
	sandbox.stub(controller, "getView").returns(view as never);
	sandbox.stub(controller, "getOwnerComponent").returns({
		getContentDensityClass: () => density,
		getService: () => service,
	} as never);
	const fire = (event: string, parameters: Record<string, unknown> = {}) =>
		handlers.get(event)?.fn.call(handlers.get(event)?.listener, {
			getParameter: (name: string) => parameters[name],
		});
	// Lets the getService promise settle.
	const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
	return { controller, pageHost, byId, router, view, models, handlers, detached, fire, settle };
}

QUnit.module("App - busy indicator");

for (const rendered of [false, true]) {
	QUnit.test(
		`the first route becomes the root ${rendered ? "after" : "before"} the initial render`,
		async function (this: sinon.SinonSandbox, assert: Assert) {
			const { controller, byId, fire } = setup(this);
			const root = new FlexBox({ fitContainer: true, busyIndicatorDelay: 0 });
			byId.withArgs("pageHost").returns(root);
			const startup = new Page();
			const target = new Page();
			const app = new AppControl({ pages: [startup], defaultTransitionName: "fade" });
			root.addDependent(app);
			byId.withArgs("app").returns(app);
			byId.withArgs("startup").returns(startup);
			const events: string[] = [];
			const renderedTarget = this.spy();
			target.addEventDelegate({
				onAfterRendering: renderedTarget,
				onBeforeFirstShow: () => events.push("beforeFirstShow"),
				onBeforeShow: () => events.push("beforeShow"),
				onAfterShow: () => events.push("afterShow"),
			});
			try {
				controller.onInit();
				fire("beforeRouteMatched");
				assert.ok(root.getBusy(), "the page host owns the initial busy indicator");
				assert.notOk(app.getBusy(), "the container does not show a second indicator");
				if (rendered) {
					root.placeAt("qunit-fixture");
					await nextUIUpdate();
				}
				app.addPage(target);
				app.to(target);
				fire("display");
				if (!rendered) root.placeAt("qunit-fixture");
				await nextUIUpdate();
				assert.notOk(root.getBusy(), "the page host is ready");
				assert.strictEqual(renderedTarget.callCount, 1, "the route is rendered once");
				assert.deepEqual(events, ["beforeFirstShow", "beforeShow", "afterShow"]);
				assert.strictEqual(app.getCurrentPage(), target);
				assert.notOk(app.getPreviousPage());
				assert.ok(startup.isDestroyed(), "startup is no longer aggregated or registered");
				app.back();
				app.backToTop();
				assert.strictEqual(
					app.getCurrentPage(),
					target,
					"Back at the root stays on the deep link",
				);
				assert.strictEqual(
					app.getDefaultTransitionName(),
					"fade",
					"later navigation keeps its transition",
				);
			} finally {
				root.destroy();
				controller.destroy();
			}
		},
	);
}

QUnit.test(
	"onInit preserves the initial busy state from the view",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, pageHost } = setup(this);

		controller.onInit();

		assert.ok(pageHost.setBusy.notCalled, "only routing events change the busy state");
		controller.destroy();
	},
);

QUnit.test(
	"a page display clears the busy state and the next navigation sets it again",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, pageHost, fire } = setup(this);
		controller.onInit();

		fire("display");
		assert.ok(pageHost.setBusy.lastCall.calledWithExactly(false), "display clears busy");

		fire("beforeRouteMatched");
		assert.ok(pageHost.setBusy.lastCall.calledWithExactly(true), "a new route is busy again");

		fire("bypassed");
		assert.ok(
			pageHost.setBusy.lastCall.calledWithExactly(false),
			"an unknown hash does not stay busy",
		);
	},
);

QUnit.test(
	"onExit detaches exactly what onInit attached",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, handlers, detached } = setup(this);
		controller.onInit();
		assert.strictEqual(handlers.size, 4, "four handlers attached");

		controller.onExit();

		assert.strictEqual(handlers.size, 0, "none left behind");
		assert.deepEqual(
			detached.toSorted(),
			["beforeRouteMatched", "bypassed", "display", "routeMatched"],
			"each one detached with the same function and listener",
		);
	},
);

QUnit.test(
	"onExit tolerates missing router during FLP Component.destroy() teardown",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const shellService = { setBackNavigation: this.spy() };
		const { controller, settle } = setup(this, { shellService });
		controller.onInit();
		await settle();
		shellService.setBackNavigation.resetHistory();

		// During FLP app close, UIComponent destroys its router and services before the root view.
		(controller.getRouter as unknown as sinon.SinonStub).returns(undefined);

		controller.onExit();
		assert.ok(
			shellService.setBackNavigation.notCalled,
			"does not call into already-destroyed ShellUIService when router is gone",
		);
	},
);

QUnit.module("App - unknown hash");

QUnit.test(
	"an unknown hash is replaced by the overview's",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, router, fire } = setup(this);
		controller.onInit();

		fire("bypassed");

		assert.ok(
			router.navTo.calledOnceWithExactly("overview", {}, undefined, true),
			"navigates to the overview without a new history entry",
		);
		controller.destroy();
	},
);

QUnit.module("App - launchpad shell");

QUnit.test(
	"standalone: the pages keep their own back button",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models, settle } = setup(this);
		controller.onInit();
		await settle();

		assert.strictEqual(models.app.getProperty("/inShell"), false, "app>/inShell stays false");
		controller.destroy();
	},
);

QUnit.test(
	"in the launchpad the shell back button runs onNavBack on every page but the overview",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const shellService = { setBackNavigation: this.spy() };
		const { controller, models, fire, settle } = setup(this, { shellService });
		const onNavBack = this.stub(controller, "onNavBack");
		controller.onInit();
		fire("routeMatched", { name: "dialog" });
		await settle();

		assert.strictEqual(
			models.app.getProperty("/inShell"),
			true,
			"app>/inShell hides page back buttons",
		);
		const callback = shellService.setBackNavigation.lastCall.args[0] as () => void;
		callback();
		assert.ok(onNavBack.calledOnce, "shell back on a sub-page runs onNavBack");

		fire("routeMatched", { name: "overview" });
		assert.strictEqual(
			shellService.setBackNavigation.lastCall.args[0],
			undefined,
			"overview restores the shell's default back",
		);
		controller.destroy();
	},
);

QUnit.module("App - content density");

QUnit.test(
	"onInit applies owner component content density class to the root view when non-empty",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, view } = setup(this, { density: "sapUiSizeCompact" });

		controller.onInit();

		assert.ok(
			view.addStyleClass.calledOnceWithExactly("sapUiSizeCompact"),
			"density class applied to root view instead of document.body",
		);
		controller.destroy();
	},
);

QUnit.test(
	"onInit skips addStyleClass when FLP already supplies density (empty string)",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, view } = setup(this);

		controller.onInit();

		assert.ok(view.addStyleClass.notCalled, "no class added when FLP already sets density");
		controller.destroy();
	},
);
