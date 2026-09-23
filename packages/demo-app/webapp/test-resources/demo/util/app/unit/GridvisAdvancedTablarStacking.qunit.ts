import History from "sap/ui/core/routing/History";
import type Router from "sap/ui/core/routing/Router";
import AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import type { AdvancedTablar$DropEvent } from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import GridvisAdvancedTablarStacking from "demo/util/app/controller/GridvisAdvancedTablarStacking.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisAdvancedTablarStacking";

/**
 * The controller's collaborators, reached through the project's
 * internals-cast pattern rather than a test-only accessor.
 */
type StackingInternals = {
	_getService(): { callFunction: sinon.SinonStub; getModel(): { refresh: sinon.SinonStub } };
	_log(type: string, detail: string): void;
};

type FunctionImportCall = {
	urlParameters: {
		HandlingUnitUUID: string;
		TrayUUID: string;
		StartPositionX: string;
		StartPositionY: string;
	};
};

/**
 * A controller with its service and its event log stubbed out, so a handler
 * can be driven without a view, a component or a running mock server.
 * Returns the `callFunction` stub every `PackOnTray` write lands on.
 */
function stubController(sandbox: sinon.SinonSandbox): {
	controller: GridvisAdvancedTablarStacking;
	callFunction: sinon.SinonStub;
} {
	const controller = new GridvisAdvancedTablarStacking(CONTROLLER_NAME);
	const callFunction = sandbox.stub().resolves({});
	const service = { callFunction, getModel: () => ({ refresh: sandbox.stub() }) };
	sandbox.stub(controller as unknown as StackingInternals, "_getService").returns(service);
	sandbox.stub(controller as unknown as StackingInternals, "_log");
	return { controller, callFunction };
}

/** A `drop` event carrying the parameters `onDrop` reads. */
function dropEvent(parameters: Record<string, unknown>): AdvancedTablar$DropEvent {
	return {
		getParameter: (name: string) => parameters[name],
	} as unknown as AdvancedTablar$DropEvent;
}

QUnit.module("GridvisAdvancedTablarStacking - committing a drop");

QUnit.test(
	"a swap commits the displaced unit as well as the dragged one",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: only the dragged unit was written, so after a swap the
		// service still held the displaced unit at its old cell and the
		// refresh snapped it back on top of the dragged one.
		const { controller, callFunction } = stubController(this);
		const dragged = new AdvancedTablarItem({ key: "HU-A", title: "HU-A" });
		const displaced = new AdvancedTablarItem({
			key: "HU-B",
			title: "HU-B",
			stackParentKey: "TRAY-1",
		});

		controller.onDrop(
			dropEvent({
				action: "swap",
				result: { success: true },
				draggedItem: dragged,
				targetColumn: 3,
				targetRow: 1,
				targetParentKey: "TRAY-1",
				displacedPlacements: [{ item: displaced, column: 1, row: 2 }],
			}),
		);

		assert.strictEqual(callFunction.callCount, 2, "One PackOnTray call per moved unit");
		const written = callFunction
			.getCalls()
			.map((call) => (call.args[1] as FunctionImportCall).urlParameters)
			.map(
				(p) =>
					`${p.HandlingUnitUUID}@${p.TrayUUID}(${p.StartPositionX},${p.StartPositionY})`,
			);
		assert.deepEqual(
			written.toSorted(),
			["HU-A@TRAY-1(3,1)", "HU-B@TRAY-1(1,2)"],
			"Both the dragged unit's destination and the displaced unit's are written",
		);

		dragged.destroy();
		displaced.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a drop the control did not commit writes nothing",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, callFunction } = stubController(this);
		const dragged = new AdvancedTablarItem({ key: "HU-A", title: "HU-A" });

		controller.onDrop(
			dropEvent({
				action: "blocked",
				result: { success: false, reason: "vetoed" },
				draggedItem: dragged,
				targetColumn: 3,
				targetRow: 1,
				targetParentKey: "TRAY-1",
				displacedPlacements: [],
			}),
		);

		assert.strictEqual(callFunction.callCount, 0, "No PackOnTray call for a blocked drop");

		dragged.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisAdvancedTablarStacking - back navigation");

QUnit.test(
	"a deep-linked page leaves the back stack without a new entry",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: this controller overrode `onNavBack` with a plain
		// `navTo("overview")`. Without the replace flag that pushes a new
		// hash entry, so arriving by deep link and pressing back re-entered
		// the page - the loop BaseController's version exists to prevent.
		const controller = new GridvisAdvancedTablarStacking(CONTROLLER_NAME);
		this.stub(History.getInstance(), "getPreviousHash").returns(undefined);
		const navTo = this.stub();
		this.stub(controller, "getRouter").returns({ navTo } as unknown as Router);

		controller.onNavBack();

		assert.strictEqual(navTo.callCount, 1, "Navigated once");
		assert.strictEqual(navTo.firstCall.args[0], "overview", "Target route is the overview");
		assert.strictEqual(
			navTo.firstCall.args[3],
			true,
			"The hash is replaced, not pushed, so back does not return here",
		);
		controller.destroy();
	},
);

QUnit.test(
	"in-app navigation goes back through browser history",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new GridvisAdvancedTablarStacking(CONTROLLER_NAME);
		this.stub(History.getInstance(), "getPreviousHash").returns("overview");
		const navTo = this.stub();
		this.stub(controller, "getRouter").returns({ navTo } as unknown as Router);
		const go = this.stub(window.history, "go");

		controller.onNavBack();

		assert.strictEqual(go.callCount, 1, "Browser history was used");
		assert.strictEqual(go.firstCall.args[0], -1, "One step back");
		assert.strictEqual(navTo.callCount, 0, "No route navigation");
		controller.destroy();
	},
);
