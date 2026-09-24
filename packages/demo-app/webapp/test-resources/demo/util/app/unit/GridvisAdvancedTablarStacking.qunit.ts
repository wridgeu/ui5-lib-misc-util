import History from "sap/ui/core/routing/History";
import type Router from "sap/ui/core/routing/Router";
import AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import type {
	AdvancedTablar$DropEvent,
	AdvancedTablar$DropRequestedEvent,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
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

/**
 * A `dropRequested` event plus the `preventDefault` stub the veto lands on,
 * so a test can tell a refused drop from an admitted one.
 */
function dropRequestedEvent(
	sandbox: sinon.SinonSandbox,
	parameters: Record<string, unknown>,
): { event: AdvancedTablar$DropRequestedEvent; preventDefault: sinon.SinonStub } {
	const preventDefault = sandbox.stub();
	const event = {
		getParameter: (name: string) => parameters[name],
		preventDefault,
	} as unknown as AdvancedTablar$DropRequestedEvent;
	return { event, preventDefault };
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
				sourceParentKey: "TRAY-1",
				targetParentKey: "TRAY-1",
				displacedPlacements: [{ item: displaced, column: 1, row: 2, parent: null }],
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
	"a cross-frame exchange commits the displaced unit into the vacated frame",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the displaced unit was written back under its own old
		// parent. An unstack onto a taken root cell moves the occupant into
		// the container the dragged unit left, so after the refresh the
		// occupant sat on a root cell overlapping that container.
		const { controller, callFunction } = stubController(this);
		const carton = new AdvancedTablarItem({ key: "CARTON", title: "CARTON" });
		const tote = new AdvancedTablarItem({
			key: "TOTE",
			title: "TOTE",
			stackParentKey: "CARTON",
		});
		const pallet = new AdvancedTablarItem({
			key: "PALLET",
			title: "PALLET",
			stackParentKey: "TRAY-1",
		});

		controller.onDrop(
			dropEvent({
				action: "unstack",
				result: { success: true },
				draggedItem: tote,
				targetColumn: 3,
				targetRow: 1,
				sourceParentKey: "CARTON",
				targetParentKey: "TRAY-1",
				displacedPlacements: [{ item: pallet, column: 2, row: 1, parent: carton }],
			}),
		);

		const written = callFunction
			.getCalls()
			.map((call) => (call.args[1] as FunctionImportCall).urlParameters)
			.map(
				(p) =>
					`${p.HandlingUnitUUID}@${p.TrayUUID}(${p.StartPositionX},${p.StartPositionY})`,
			);
		assert.deepEqual(
			written.toSorted(),
			["PALLET@CARTON(2,1)", "TOTE@TRAY-1(3,1)"],
			"The occupant is written into the carton the tote left",
		);

		carton.destroy();
		tote.destroy();
		pallet.destroy();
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

QUnit.test(
	"a stack commits the dragged unit into the container's frame",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// `onDrop` keys the write off `result.success`, not off `action`, so
		// what makes this a stack is the destination frame the control
		// reports: the container's key rather than the tray's.
		const { controller, callFunction } = stubController(this);
		const dragged = new AdvancedTablarItem({ key: "HU-A", title: "HU-A" });

		controller.onDrop(
			dropEvent({
				action: "stack",
				result: { success: true },
				draggedItem: dragged,
				targetColumn: 2,
				targetRow: 1,
				targetParentKey: "HU-PALLET",
				displacedPlacements: [],
			}),
		);

		assert.strictEqual(callFunction.callCount, 1, "One PackOnTray call for the dragged unit");
		const written = (callFunction.firstCall.args[1] as FunctionImportCall).urlParameters;
		assert.strictEqual(written.HandlingUnitUUID, "HU-A", "The dragged unit is the subject");
		assert.strictEqual(
			written.TrayUUID,
			"HU-PALLET",
			"The container is the destination frame, not the tray",
		);
		assert.strictEqual(written.StartPositionX, "2", "Column is the inner-frame column");
		assert.strictEqual(written.StartPositionY, "1", "Row is the inner-frame row");

		dragged.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"an unstack commits the dragged unit back to the tray frame",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, callFunction } = stubController(this);
		const dragged = new AdvancedTablarItem({
			key: "HU-A",
			title: "HU-A",
			stackParentKey: "HU-PALLET",
		});

		controller.onDrop(
			dropEvent({
				action: "unstack",
				result: { success: true },
				draggedItem: dragged,
				targetColumn: 4,
				targetRow: 2,
				targetParentKey: "TRAY-1",
				displacedPlacements: [],
			}),
		);

		assert.strictEqual(callFunction.callCount, 1, "One PackOnTray call");
		const written = (callFunction.firstCall.args[1] as FunctionImportCall).urlParameters;
		assert.strictEqual(
			written.TrayUUID,
			"TRAY-1",
			"The tray is the destination frame; the stale stackParentKey is not read",
		);
		assert.strictEqual(written.StartPositionX, "4", "Column is the root-frame column");
		assert.strictEqual(written.StartPositionY, "2", "Row is the root-frame row");

		dragged.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisAdvancedTablarStacking - vetoing a drop");

QUnit.test(
	"the sealed unit is refused as a destination container",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		const dragged = new AdvancedTablarItem({ key: "HU-A", title: "HU-A" });
		const sealed = new AdvancedTablarItem({ key: "HU-X-UUID", title: "HU-X" });
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "stack",
			draggedItem: dragged,
			targetParent: sealed,
			targetColumn: 1,
			targetRow: 1,
			occupyingItems: [],
		});

		controller.onDropRequested(event);

		assert.ok(preventDefault.calledOnce, "A stack into the sealed unit is vetoed");

		dragged.destroy();
		sealed.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"the sealed unit is refused as an occupant of the target cell",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		const dragged = new AdvancedTablarItem({ key: "HU-A", title: "HU-A" });
		const sealed = new AdvancedTablarItem({ key: "HU-X-UUID", title: "HU-X" });
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "swap",
			draggedItem: dragged,
			targetParent: null,
			targetColumn: 2,
			targetRow: 1,
			occupyingItems: [sealed],
		});

		controller.onDropRequested(event);

		assert.ok(preventDefault.calledOnce, "A drop displacing the sealed unit is vetoed");

		dragged.destroy();
		sealed.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a drop touching neither the sealed unit nor its frame is admitted",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		const dragged = new AdvancedTablarItem({ key: "HU-A", title: "HU-A" });
		const pallet = new AdvancedTablarItem({ key: "HU-PALLET-UUID", title: "HU-PALLET" });
		const occupant = new AdvancedTablarItem({ key: "HU-B-UUID", title: "HU-B" });
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "stack",
			draggedItem: dragged,
			targetParent: pallet,
			targetColumn: 1,
			targetRow: 1,
			occupyingItems: [occupant],
		});

		controller.onDropRequested(event);

		assert.strictEqual(preventDefault.callCount, 0, "The drop is left to the control");

		dragged.destroy();
		pallet.destroy();
		occupant.destroy();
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
