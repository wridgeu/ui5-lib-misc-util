import Theming from "sap/ui/core/Theming";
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

function setup(sandbox: sinon.SinonSandbox) {
	const controller = new App(CONTROLLER_NAME);
	const { router, handlers, detached } = fakeRouter();
	const app = { setBusy: sandbox.spy(), setBusyIndicatorDelay: sandbox.spy() };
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

QUnit.module("App - embed mode");

function withEmbedQuery<T>(fn: () => T): T {
	const original = window.location.href;
	const url = new URL(original);
	url.searchParams.set("embed", "true");
	window.history.replaceState(null, "", url.toString());
	try {
		return fn();
	} finally {
		window.history.replaceState(null, "", original);
	}
}

QUnit.test(
	"embed=true hides the displayed page nav button and syncs allowed same-origin themes until onExit",
	function (this: sinon.SinonSandbox, assert: Assert) {
		withEmbedQuery(() => {
			const { controller, handlers } = setup(this);
			const setTheme = this.stub(Theming, "setTheme");
			controller.onInit();

			const setShowNavButton = this.spy();
			const setShowHeader = this.spy();
			const displayEntry = handlers.get("display")!;
			displayEntry.fn.call(displayEntry.listener, {
				getParameter: (name: string) =>
					name === "view"
						? {
								getContent: () => [{ setShowNavButton, setShowHeader, getHeaderContent: () => [] }],
							}
						: undefined,
			});
			assert.ok(
				setShowNavButton.calledOnceWithExactly(false),
				"page back button hidden in embed mode",
			);
			assert.ok(
				setShowHeader.calledOnceWithExactly(false),
				"page header hidden in embed mode when page has no headerContent",
			);

			const setShowHeaderWithActions = this.spy();
			displayEntry.fn.call(displayEntry.listener, {
				getParameter: (name: string) =>
					name === "view"
						? {
								getContent: () => [
									{
										setShowNavButton: this.spy(),
										setShowHeader: setShowHeaderWithActions,
										getHeaderContent: () => [{}],
									},
								],
							}
						: undefined,
			});
			assert.ok(
				setShowHeaderWithActions.notCalled,
				"page header preserved when headerContent carries actions",
			);

			// Allowed same-origin theme message applies theme.
			window.dispatchEvent(
				new MessageEvent("message", {
					origin: window.location.origin,
					data: { type: "ui5-docs-theme", theme: "sap_horizon_dark" },
				}),
			);
			assert.ok(setTheme.calledOnceWithExactly("sap_horizon_dark"), "allowed theme applied");

			// Disallowed theme and cross-origin messages are ignored.
			window.dispatchEvent(
				new MessageEvent("message", {
					origin: window.location.origin,
					data: { type: "ui5-docs-theme", theme: "sap_belize" },
				}),
			);
			window.dispatchEvent(
				new MessageEvent("message", {
					origin: "https://evil.example",
					data: { type: "ui5-docs-theme", theme: "sap_horizon" },
				}),
			);
			assert.strictEqual(setTheme.callCount, 1, "disallowed and cross-origin messages ignored");

			// onExit removes the window message listener.
			controller.onExit();
			window.dispatchEvent(
				new MessageEvent("message", {
					origin: window.location.origin,
					data: { type: "ui5-docs-theme", theme: "sap_horizon" },
				}),
			);
			assert.strictEqual(setTheme.callCount, 1, "listener detached on onExit");
			controller.destroy();
		});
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
