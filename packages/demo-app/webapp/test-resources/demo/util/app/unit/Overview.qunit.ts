import Overview from "demo/util/app/controller/Overview.controller";

const CONTROLLER_NAME = "demo.util.app.controller.Overview";

QUnit.module("Overview - navigation");

QUnit.test(
	"onNavTo navigates to the tile's target route",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Overview(CONTROLLER_NAME);
		const navTo = this.spy();
		this.stub(controller, "getRouter").returns({ navTo } as never);

		const ctx = { getProperty: (path: string) => (path === "target" ? "scanner" : undefined) };
		controller.onNavTo({
			getSource: () => ({
				getBindingContext: (model: string) => (model === "tiles" ? ctx : null),
			}),
		} as never);

		assert.ok(navTo.calledOnceWithExactly("scanner"), "navigates to bound target");
		controller.destroy();
	},
);

QUnit.test(
	"onNavTo is a no-op when the pressed item has no tiles binding context",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new Overview(CONTROLLER_NAME);
		const navTo = this.spy();
		this.stub(controller, "getRouter").returns({ navTo } as never);

		controller.onNavTo({
			getSource: () => ({ getBindingContext: () => undefined }),
		} as never);

		assert.strictEqual(navTo.callCount, 0, "does not navigate without context");
		controller.destroy();
	},
);
