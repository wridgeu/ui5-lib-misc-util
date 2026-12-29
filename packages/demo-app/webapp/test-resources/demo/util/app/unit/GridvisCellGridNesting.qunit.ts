import MessageToast from "sap/m/MessageToast";
import History from "sap/ui/core/routing/History";
import type Router from "sap/ui/core/routing/Router";
import JSONModel from "sap/ui/model/json/JSONModel";
import CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import type {
	CellGrid$DragEndEvent,
	CellGrid$DragStartEvent,
	CellGrid$DropEvent,
	CellGrid$DropRequestedEvent,
	CellGrid$PressEvent,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import GridvisCellGridNesting from "demo/util/app/controller/GridvisCellGridNesting.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisCellGridNesting";

/**
 * The controller's collaborators, reached through the project's
 * internals-cast pattern rather than a test-only accessor.
 */
type NestingInternals = {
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
	controller: GridvisCellGridNesting;
	callFunction: sinon.SinonStub;
	refresh: sinon.SinonStub;
} {
	const controller = new GridvisCellGridNesting(CONTROLLER_NAME);
	const callFunction = sandbox.stub().resolves({});
	sandbox
		.stub(controller, "getView")
		.returns({ isDestroyed: () => false, getModel: () => undefined } as never);
	const refresh = sandbox.stub();
	const service = { callFunction, getModel: () => ({ refresh }) };
	sandbox.stub(controller as unknown as NestingInternals, "_getService").returns(service);
	sandbox.stub(controller as unknown as NestingInternals, "_log");
	return { controller, callFunction, refresh };
}

/** A `drop` event carrying the parameters `onDrop` reads. */
function dropEvent(parameters: Record<string, unknown>): CellGrid$DropEvent {
	return {
		getParameter: (name: string) => parameters[name],
	} as unknown as CellGrid$DropEvent;
}

/**
 * A `dropRequested` event plus the `preventDefault` stub the veto lands on,
 * so a test can tell a refused drop from an admitted one.
 */
function dropRequestedEvent(
	sandbox: sinon.SinonSandbox,
	parameters: Record<string, unknown>,
): { event: CellGrid$DropRequestedEvent; preventDefault: sinon.SinonStub } {
	const preventDefault = sandbox.stub();
	const event = {
		getParameter: (name: string) => parameters[name],
		preventDefault,
	} as unknown as CellGrid$DropRequestedEvent;
	return { event, preventDefault };
}

QUnit.module("GridvisCellGridNesting - committing a drop");

QUnit.test(
	"a failed swap refreshes once after both independent writes settle",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, callFunction, refresh } = stubController(this);
		const second = Promise.withResolvers<void>();
		callFunction.onFirstCall().rejects(new Error("Blocked"));
		callFunction.onSecondCall().returns(second.promise);
		const dragged = new CellGridItem({ key: "A" });
		const displaced = new CellGridItem({ key: "B" });
		const pending = controller.onDrop(
			dropEvent({
				action: "Swap",
				result: { success: true },
				draggedItem: dragged,
				targetColumn: 3,
				targetRow: 1,
				sourceParentKey: "TRAY",
				targetParentKey: "TRAY",
				displacedPlacements: [{ item: displaced, column: 1, row: 1, parent: null }],
			}),
		);
		await new Promise((resolve) => setTimeout(resolve));
		assert.strictEqual(callFunction.callCount, 2, "both writes are submitted together");
		assert.strictEqual(refresh.callCount, 0, "the second write can still change server state");
		second.resolve();
		await pending;
		assert.strictEqual(refresh.callCount, 1);
		dragged.destroy();
		displaced.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a swap commits the displaced unit as well as the dragged one",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: only the dragged unit was written, so after a swap the
		// service still held the displaced unit at its old cell and the
		// refresh snapped it back on top of the dragged one.
		const { controller, callFunction } = stubController(this);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const displaced = new CellGridItem({
			key: "HU-B",
			title: "HU-B",
			parentKey: "TRAY-1",
		});

		await controller.onDrop(
			dropEvent({
				action: "Swap",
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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the displaced unit was written back under its own old
		// parent. An unnest onto a taken root cell moves the occupant into
		// the container the dragged unit left, so after the refresh the
		// occupant sat on a root cell overlapping that container.
		const { controller, callFunction } = stubController(this);
		const carton = new CellGridItem({ key: "CARTON", title: "CARTON" });
		const tote = new CellGridItem({
			key: "TOTE",
			title: "TOTE",
			parentKey: "CARTON",
		});
		const pallet = new CellGridItem({
			key: "PALLET",
			title: "PALLET",
			parentKey: "TRAY-1",
		});

		await controller.onDrop(
			dropEvent({
				action: "Unnest",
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
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, callFunction } = stubController(this);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });

		await controller.onDrop(
			dropEvent({
				action: "Blocked",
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
	"a nest commits the dragged unit into the container's frame",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// `onDrop` keys the write off `result.success`, not off `action`, so
		// what makes this a nest is the destination frame the control
		// reports: the container's key rather than the tray's.
		const { controller, callFunction } = stubController(this);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });

		await controller.onDrop(
			dropEvent({
				action: "Nest",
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
	"a move back onto the unit's own cell writes nothing",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: dropping a carton on its own tote resolves to a Move onto
		// the carton's own cell, and that no-op still called PackOnTray.
		const { controller, callFunction } = stubController(this);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const drop = (overrides: Record<string, unknown>) =>
			controller.onDrop(
				dropEvent({
					action: "Move",
					result: { success: true },
					draggedItem: dragged,
					sourceParentKey: "HU-PALLET",
					sourceColumn: 1,
					sourceRow: 1,
					targetParentKey: "HU-PALLET",
					targetColumn: 1,
					targetRow: 1,
					displacedPlacements: [],
					...overrides,
				}),
			);

		await drop({});
		assert.strictEqual(callFunction.callCount, 0, "Same frame, same cell: no write");

		await drop({ targetParentKey: "TRAY-1" });
		assert.strictEqual(callFunction.callCount, 1, "Same cell in another frame is a real move");

		dragged.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"an unnest commits the dragged unit back to the tray frame",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, callFunction } = stubController(this);
		const dragged = new CellGridItem({
			key: "HU-A",
			title: "HU-A",
			parentKey: "HU-PALLET",
		});

		await controller.onDrop(
			dropEvent({
				action: "Unnest",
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
			"The tray is the destination frame; the stale parentKey is not read",
		);
		assert.strictEqual(written.StartPositionX, "4", "Column is the root-frame column");
		assert.strictEqual(written.StartPositionY, "2", "Row is the root-frame row");

		dragged.destroy();
		controller.destroy();
	},
);

/** Makes the controller read the depth-cap checkbox as `enabled`, without a view. */
function sandboxDepthCap(
	sandbox: sinon.SinonSandbox,
	controller: GridvisCellGridNesting,
	enabled: boolean,
): void {
	sandbox
		.stub(controller as unknown as { _depthCapEnabled(): boolean }, "_depthCapEnabled")
		.returns(enabled);
}

QUnit.module("GridvisCellGridNesting - vetoing a drop");

QUnit.test(
	"the sealed unit is refused as a destination container",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		const toast = this.stub(MessageToast, "show");
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const sealed = new CellGridItem({ key: "HU-X-UUID", title: "HU-X" });
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "Nest",
			draggedItem: dragged,
			targetParent: sealed,
			targetColumn: 1,
			targetRow: 1,
			occupyingItems: [],
		});

		controller.onDropRequested(event);

		assert.ok(preventDefault.calledOnce, "A nest into the sealed unit is vetoed");
		// Regression: the veto only reached the (truncated) log row.
		assert.ok(toast.calledOnce, "The veto is shown, not only logged");

		dragged.destroy();
		sealed.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"the sealed unit is refused as an occupant of the target cell",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const sealed = new CellGridItem({ key: "HU-X-UUID", title: "HU-X" });
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "Swap",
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
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const pallet = new CellGridItem({ key: "HU-PALLET-UUID", title: "HU-PALLET" });
		const occupant = new CellGridItem({ key: "HU-B-UUID", title: "HU-B" });
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "Nest",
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

QUnit.test(
	"the depth cap vetoes a drop into an already nested container when on",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		sandboxDepthCap(this, controller, true);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const carton = new CellGridItem({ key: "CARTON", title: "CARTON" });
		this.stub(carton, "getAncestorItems").returns([new CellGridItem({ key: "PALLET" })]);
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "Nest",
			draggedItem: dragged,
			targetParent: carton,
			occupyingItems: [],
		});

		controller.onDropRequested(event);

		assert.ok(preventDefault.calledOnce, "A nest into a nested container is vetoed");
		dragged.destroy();
		carton.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"the depth cap admits a drop into a root-level container",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		sandboxDepthCap(this, controller, true);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const pallet = new CellGridItem({ key: "PALLET", title: "PALLET" });
		this.stub(pallet, "getAncestorItems").returns([]);
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "Nest",
			draggedItem: dragged,
			targetParent: pallet,
			occupyingItems: [],
		});

		controller.onDropRequested(event);

		assert.strictEqual(preventDefault.callCount, 0, "A root-level container stays open");
		dragged.destroy();
		pallet.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a nested container is admitted when the depth cap is off",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this);
		sandboxDepthCap(this, controller, false);
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const carton = new CellGridItem({ key: "CARTON", title: "CARTON" });
		this.stub(carton, "getAncestorItems").returns([new CellGridItem({ key: "PALLET" })]);
		const { event, preventDefault } = dropRequestedEvent(this, {
			action: "Nest",
			draggedItem: dragged,
			targetParent: carton,
			occupyingItems: [],
		});

		controller.onDropRequested(event);

		assert.strictEqual(preventDefault.callCount, 0, "The cap is opt-in");
		dragged.destroy();
		carton.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisCellGridNesting - reset");

QUnit.test(
	"reset replays one PackOnTray per seeded unit",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression guard: without the reset, moves persisted in the mock
		// service and the page instructions stopped matching the board.
		const { controller, callFunction } = stubController(this);

		const first = Promise.withResolvers<void>();
		callFunction.onFirstCall().returns(first.promise);
		const pending = controller.onReset();
		assert.strictEqual(
			callFunction.callCount,
			1,
			"wait for the parent before replaying its contents",
		);
		first.resolve();
		await pending;

		assert.strictEqual(
			callFunction.callCount,
			9,
			"HU-4001 has no seeded cell, the other nine do",
		);
		const written = callFunction
			.getCalls()
			.map((call) => (call.args[1] as FunctionImportCall).urlParameters)
			.map(
				(p) =>
					`${p.HandlingUnitUUID.slice(0, 8)}@${p.TrayUUID.slice(0, 8)}(${p.StartPositionX},${p.StartPositionY})`,
			);
		assert.deepEqual(
			written,
			[
				"530156a9@67ad5142(1,1)",
				"553d2068@67ad5142(3,1)",
				"14196db2@67ad5142(5,1)",
				"a9c321b5@67ad5142(1,3)",
				"c93264ec@530156a9(1,1)",
				"1d3b127a@530156a9(2,1)",
				"51843264@530156a9(3,1)",
				"88429c15@c93264ec(1,1)",
				"9353eca5@c93264ec(2,1)",
			],
			"Each unit goes back to its seeded frame and cell, containers before contents",
		);
		controller.destroy();
	},
);

QUnit.test(
	"leaving during reset stops further writes and skips the refresh",
	async function (this: sinon.SinonSandbox, assert) {
		const { controller, callFunction, refresh } = stubController(this);
		const view = controller.getView()!;
		const pending = controller.onReset();
		this.stub(view, "isDestroyed").returns(true);
		await pending;
		await Promise.resolve();
		assert.strictEqual(callFunction.callCount, 1);
		assert.strictEqual(refresh.callCount, 0);
		controller.destroy();
	},
);

QUnit.module("GridvisCellGridNesting - back navigation");

QUnit.test(
	"a deep-linked page leaves the back stack without a new entry",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: this controller overrode `onNavBack` with a plain
		// `navTo("overview")`. Without the replace flag that pushes a new
		// hash entry, so arriving by deep link and pressing back re-entered
		// the page - the loop BaseController's version exists to prevent.
		const controller = new GridvisCellGridNesting(CONTROLLER_NAME);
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
		const controller = new GridvisCellGridNesting(CONTROLLER_NAME);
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

/**
 * A controller whose real `_log` writes into a playground model, so a test can
 * read what the handlers logged. The service answers every write.
 */
function loggingController(
	sandbox: sinon.SinonSandbox,
	playground: Record<string, unknown> = { eventLog: [], depthCap: false },
): { controller: GridvisCellGridNesting; model: JSONModel } {
	const controller = new GridvisCellGridNesting(CONTROLLER_NAME);
	const model = new JSONModel(playground);
	sandbox
		.stub(controller, "getView")
		.returns({ getModel: () => model, isDestroyed: () => false } as never);
	const service = {
		callFunction: sandbox.stub().resolves({}),
		getModel: () => ({ refresh: sandbox.stub() }),
	};
	sandbox.stub(controller as unknown as NestingInternals, "_getService").returns(service);
	return { controller, model };
}

/** The log as `type: detail` lines, newest first. */
function loggedLines(model: JSONModel): string[] {
	return (model.getProperty("/eventLog") as { type: string; detail: string }[]).map(
		(entry) => `${entry.type}: ${entry.detail}`,
	);
}

QUnit.module("GridvisCellGridNesting - event log");

QUnit.test(
	"the playground starts with an empty log and the depth cap off",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new GridvisCellGridNesting(CONTROLLER_NAME);
		const setModel = this.stub();
		this.stub(controller, "getView").returns({ setModel } as never);

		controller.onInit();

		const model = setModel.firstCall.args[0] as JSONModel;
		assert.strictEqual(setModel.firstCall.args[1], "playground", "Named playground");
		assert.strictEqual(model.getProperty("/depthCap"), false, "Cap off");
		assert.strictEqual((model.getProperty("/eventLog") as unknown[]).length, 0, "Log empty");
		controller.destroy();
	},
);

QUnit.test(
	"the depth cap is off when the playground model has no flag",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = loggingController(this, { eventLog: [] });
		const dragged = new CellGridItem({ key: "HU-A", title: "HU-A" });
		const carton = new CellGridItem({ key: "CARTON", title: "CARTON" });
		this.stub(carton, "getAncestorItems").returns([new CellGridItem({ key: "PALLET" })]);
		const { event, preventDefault } = dropRequestedEvent(this, {
			draggedItem: dragged,
			targetParent: carton,
			occupyingItems: [],
		});

		controller.onDropRequested(event);

		assert.strictEqual(preventDefault.callCount, 0, "No flag means no cap");
		dragged.destroy();
		carton.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"dropRequested names the occupants, or a dash when there are none",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = loggingController(this);
		const dragged = new CellGridItem({ key: "A", title: "HU-A" });
		const b = new CellGridItem({ key: "B", title: "HU-B" });
		const c = new CellGridItem({ key: "C", title: "HU-C" });
		const request = (occupyingItems: CellGridItem[]) => {
			controller.onDropRequested(
				dropRequestedEvent(this, { draggedItem: dragged, occupyingItems }).event,
			);
			return loggedLines(model)[0];
		};

		assert.ok(request([b, c]).includes("occupants=HU-B,HU-C "), "Occupants joined");
		assert.ok(request([]).includes("occupants=- "), "Dash for an empty cell");
		dragged.destroy();
		b.destroy();
		c.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"press, dragStart and dragEnd are logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = loggingController(this);
		const item = new CellGridItem({ key: "A", title: "HU-A" });
		const params = (parameters: Record<string, unknown>) =>
			({ getParameter: (name: string) => parameters[name] }) as never;

		controller.onPress(params({ item, column: 2, row: 1 }) as CellGrid$PressEvent);
		controller.onPress(params({ column: 4, row: 3 }) as CellGrid$PressEvent);
		controller.onDragStart(params({ draggedItem: item }) as CellGrid$DragStartEvent);
		controller.onDragEnd(params({ draggedItem: item }) as CellGrid$DragEndEvent);

		assert.deepEqual(
			loggedLines(model).toReversed(),
			["press: HU-A@(2,1)", "press: empty cell@(4,3)", "dragStart: HU-A", "dragEnd: HU-A"],
			"Each handler logged its line",
		);
		item.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a committed literal drop moves the item and logs it",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = loggingController(this);
		const item = new CellGridItem({ key: "A", title: "HU-A", column: 1, row: 1 });

		await controller.onLiteralDrop(
			dropEvent({
				draggedItem: item,
				result: { success: true },
				targetParentKey: "TRAY-2",
				targetColumn: 3,
				targetRow: 2,
			}),
		);

		assert.deepEqual(
			[item.getParentKey(), item.getColumn(), item.getRow()],
			["TRAY-2", 3, 2],
			"Item moved",
		);
		assert.deepEqual(loggedLines(model), ["literal drop: HU-A -> TRAY-2@(3,2)"], "Logged");
		item.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"leaving during a literal drop skips the deferred move and log",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = loggingController(this);
		const item = new CellGridItem({ key: "A", column: 1, row: 1 });
		const pending = controller.onLiteralDrop(
			dropEvent({
				draggedItem: item,
				result: { success: true },
				targetParentKey: "TRAY-2",
				targetColumn: 3,
				targetRow: 2,
			}),
		);
		this.stub(controller.getView()!, "isDestroyed").returns(true);
		await pending;
		assert.deepEqual([item.getColumn(), item.getRow()], [1, 1]);
		assert.deepEqual(loggedLines(model), []);
		item.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a literal drop the control did not commit leaves the item alone",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = loggingController(this);
		const item = new CellGridItem({ key: "A", title: "HU-A", column: 1, row: 1 });

		await controller.onLiteralDrop(
			dropEvent({
				draggedItem: item,
				result: { success: false },
				targetParentKey: "TRAY-2",
				targetColumn: 3,
				targetRow: 2,
			}),
		);

		assert.deepEqual([item.getColumn(), item.getRow()], [1, 1], "Item stayed");
		assert.strictEqual(loggedLines(model).length, 0, "Nothing logged");
		item.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"reset logs that it replays the seeded positions",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = loggingController(this);

		await controller.onReset();

		assert.ok(
			loggedLines(model).includes("reset: Replaying the seeded positions"),
			"Reset logged",
		);
		controller.destroy();
	},
);
