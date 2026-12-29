import JSONModel from "sap/ui/model/json/JSONModel";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import Messaging from "sap/ui/core/Messaging";
import Message from "sap/ui/core/message/Message";
import { InvisibleMessageMode } from "sap/ui/core/library";
import MessageType from "sap/ui/core/message/MessageType";
import type { ODataContextBinding$PatchCompletedEvent } from "sap/ui/model/odata/v4/ODataContextBinding";
import type { CellGrid$DropEvent } from "ui5/misc/util/spatial/cellgrid/CellGrid";
import GridvisCellGridV4 from "demo/util/app/controller/GridvisCellGridV4.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisCellGridV4";

/**
 * A controller with its JSON models installed by `onInit`, no view rendered.
 * The i18n bundle echoes `key|arg|...`, resolved before the controller is returned.
 */
async function stubController(sandbox: sinon.SinonSandbox): Promise<{
	controller: GridvisCellGridV4;
	models: Record<string, JSONModel>;
}> {
	const controller = new GridvisCellGridV4(CONTROLLER_NAME);
	const models: Record<string, JSONModel> = {};
	sandbox
		.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		)
		.resolves({ getText: (key: string, args: unknown[] = []) => [key, ...args].join("|") });
	sandbox.stub(controller, "getView").returns({
		getModel: (name: string) => models[name],
		setModel: (model: JSONModel, name: string) => {
			models[name] = model;
		},
	} as never);
	controller.onInit();
	await Promise.resolve();
	return { controller, models };
}

function dropEvent(parameters: Record<string, unknown>): CellGrid$DropEvent {
	return { getParameter: (name: string) => parameters[name] } as unknown as CellGrid$DropEvent;
}

function patchCompleted(
	success: boolean,
	resetChanges: () => Promise<void> = () => Promise.resolve(),
): ODataContextBinding$PatchCompletedEvent {
	return {
		getParameter: (name: string) => (name === "success" ? success : undefined),
		getSource: () => ({ resetChanges }),
	} as unknown as ODataContextBinding$PatchCompletedEvent;
}

QUnit.module("GridvisCellGridV4 - PATCH outcome");

QUnit.test(
	"a drop is reported as committed only once the PATCH succeeds",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the drop handler reported success before the PATCH was sent.
		const { controller, models } = await stubController(this);
		const item = { getKey: () => "HU-1", getTitle: () => "" };

		controller.onHuDrop(
			dropEvent({
				draggedItem: item,
				targetColumn: 2,
				targetRow: 1,
				result: { success: true },
			}),
		);
		assert.notStrictEqual(
			models.viewState.getProperty("/strip/type"),
			MessageType.Success,
			"No success before the back end answers",
		);
		assert.deepEqual(
			models.round.getProperty("/entries"),
			[],
			"Nothing logged as committed yet",
		);

		controller.onPatchCompleted(patchCompleted(true));
		assert.strictEqual(
			models.viewState.getProperty("/strip/type"),
			MessageType.Success,
			"Success strip",
		);
		assert.strictEqual(models.round.getProperty("/entries/0/status"), "OK", "Logged as OK");
		controller.destroy();
	},
);

QUnit.test(
	"a rejected PATCH uses the generic reason when only unrelated errors exist",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);
		models.v4hu = new JSONModel();
		const unrelated = new Message({ message: "Invalid field", type: MessageType.Error });
		Messaging.addMessages(unrelated);

		controller.onHuDrop(
			dropEvent({
				draggedItem: { getKey: () => "HU-1", getTitle: () => "" },
				targetColumn: 2,
				targetRow: 1,
				result: { success: true },
			}),
		);
		controller.onPatchCompleted(patchCompleted(false));

		assert.strictEqual(
			models.viewState.getProperty("/strip/type"),
			MessageType.Error,
			"Error strip",
		);
		assert.strictEqual(models.round.getProperty("/entries/0/status"), "ERR", "Logged as ERR");
		assert.strictEqual(
			models.viewState.getProperty("/strip/text"),
			"v4StripFailed|v4ErrorFallback",
		);
		Messaging.removeMessages(unrelated);
		models.v4hu.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a rejected PATCH is rolled back and the strip gives the back-end reason",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the grid kept showing a position the service never stored,
		// and the strip said only "failed".
		const { controller, models } = await stubController(this);
		const resetChanges = this.stub().resolves();
		models.v4hu = new JSONModel();
		const unrelated = new JSONModel();
		const error = new Message({
			message: "Slot is reserved",
			type: MessageType.Error,
			processor: models.v4hu,
		});
		const other = new Message({
			message: "Invalid form",
			type: MessageType.Error,
			processor: unrelated,
		});
		Messaging.addMessages([error, other]);

		controller.onHuDrop(
			dropEvent({
				draggedItem: { getKey: () => "HU-1", getTitle: () => "" },
				targetColumn: 2,
				targetRow: 1,
				result: { success: true },
			}),
		);
		controller.onPatchCompleted(patchCompleted(false, resetChanges));

		assert.strictEqual(resetChanges.callCount, 1, "Pending changes reset");
		assert.strictEqual(
			models.viewState.getProperty("/strip/text"),
			"v4StripFailed|Slot is reserved",
			"Strip names the reason",
		);
		Messaging.removeMessages([error, other]);
		models.v4hu.destroy();
		unrelated.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a PATCH completion with no queued drop reports nothing",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: any other PATCH on the panel binding fired a "PATCH committed." strip and announcement.
		const announce = this.stub();
		this.stub(InvisibleMessage, "getInstance").returns({ announce } as never);
		const { controller, models } = await stubController(this);
		const stripBefore = models.viewState.getProperty("/strip/text");

		controller.onPatchCompleted(patchCompleted(true));

		assert.strictEqual(
			models.viewState.getProperty("/strip/text"),
			stripBefore,
			"Strip unchanged",
		);
		assert.strictEqual(announce.callCount, 0, "Nothing announced");
		assert.deepEqual(models.round.getProperty("/entries"), [], "Nothing logged");
		controller.destroy();
	},
);

for (const [success, mode] of [
	[true, InvisibleMessageMode.Polite],
	[false, InvisibleMessageMode.Assertive],
] as const) {
	QUnit.test(
		`the ${success ? "committed" : "failed"} PATCH outcome is announced ${mode}`,
		async function (this: sinon.SinonSandbox, assert: Assert) {
			// The outcome lands after the drop gesture, so a screen reader only learns it through a live region.
			const announce = this.stub();
			this.stub(InvisibleMessage, "getInstance").returns({ announce } as never);
			const { controller, models } = await stubController(this);
			controller.onHuDrop(
				dropEvent({
					draggedItem: { getKey: () => "HU-1", getTitle: () => "" },
					targetColumn: 2,
					targetRow: 1,
					result: { success: true },
				}),
			);

			controller.onPatchCompleted(patchCompleted(success));

			assert.deepEqual(
				announce.lastCall?.args,
				[models.viewState.getProperty("/strip/text"), mode],
				"The strip text is announced",
			);
			controller.destroy();
		},
	);
}

function fakeItem(key: string, title: string) {
	return { getKey: () => key, getTitle: () => title };
}

function event(parameters: Record<string, unknown>) {
	return { getParameter: (name: string) => parameters[name] } as never;
}

QUnit.module("GridvisCellGridV4 - messages and log");

QUnit.test(
	"the live strip starts empty so the intro is never written to the status path",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the documentation text lived in the status strip and was overwritten by the first status.
		const { controller, models } = await stubController(this);
		assert.strictEqual(models.viewState.getProperty("/strip/text"), "", "No status yet");
		controller.destroy();
	},
);

QUnit.test(
	"messages name a tile by its title, not its UUID",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: labels used getKey(), i.e. the StockItemUUID.
		const { controller, models } = await stubController(this);
		const uuid = "5b1f2d4c-3a96-4f38-9a72-2c0f4a5b8e11";
		const dragged = fakeItem(uuid, "HU-1000002");

		controller.onHuDrop(
			dropEvent({
				draggedItem: dragged,
				targetColumn: 3,
				targetRow: 2,
				displacedPlacements: [{ item: fakeItem("other-uuid", "HU-1000001") }],
				result: { success: true },
			}),
		);
		controller.onPatchCompleted(patchCompleted(true));

		const text = `${models.round.getProperty("/entries/0/label")} ${models.round.getProperty("/entries/0/detail")}`;
		assert.ok(text.includes("HU-1000002") && text.includes("HU-1000001"), "Titles shown");
		assert.notOk(text.includes(uuid) || text.includes("other-uuid"), "No UUID shown");
		controller.destroy();
	},
);

QUnit.test(
	"a tile without a title falls back to its key",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);
		controller.onHuDragEnd(event({ draggedItem: fakeItem("KEY-1", "") }));
		assert.ok(
			(models.round.getProperty("/entries/0/label") as string).includes("KEY-1"),
			"Key used",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a rejected drop logs one REJECTED row, a vetoed drop only its BLOCKED row",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the early return for !result.success logged nothing for a drop onto an occupied tile.
		const { controller, models } = await stubController(this);
		const rejected = { success: false };
		const params = { draggedItem: fakeItem("k", "HU-1"), targetColumn: 2, targetRow: 1 };

		controller.onHuDrop(dropEvent({ ...params, result: rejected }));
		assert.deepEqual(
			(models.round.getProperty("/entries") as { status: string }[]).map((e) => e.status),
			["REJECTED"],
			"One REJECTED row",
		);

		const preventDefault = this.stub();
		controller.onHuDropRequested({
			getParameter: (name: string) =>
				({
					draggedItem: params.draggedItem,
					occupyingItems: [{ ...fakeItem("b", "HU-3"), getDisplaceable: () => false }],
				})[name],
			preventDefault,
		} as never);
		controller.onHuDrop(dropEvent({ ...params, result: rejected }));
		assert.deepEqual(
			(models.round.getProperty("/entries") as { status: string }[]).map((e) => e.status),
			["BLOCKED", "REJECTED"],
			"The veto adds BLOCKED only; no second row for the same drop",
		);
		controller.destroy();
	},
);

QUnit.test(
	"press, drag and rotate events are logged as INFO rows",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: none of these events were wired, so R and plain interaction left no trace.
		const { controller, models } = await stubController(this);
		const item = fakeItem("k", "HU-1");

		controller.onHuRotateRequested(
			event({ item, oldRotation: 0, newRotation: 90, newColumn: 2, newRow: 1 }),
		);
		controller.onHuPress(event({ item, column: 2, row: 1 }));
		controller.onHuDragStart(event({ draggedItem: item, sourceColumn: 2, sourceRow: 1 }));

		const entries = models.round.getProperty("/entries") as { label: string; status: string }[];
		assert.deepEqual(
			entries.map((e) => e.status),
			["INFO", "INFO", "INFO"],
			"Three INFO rows",
		);
		assert.ok(entries[2].label.includes("0° → 90°"), "Rotation change in the label");
		controller.destroy();
	},
);

QUnit.test(
	"a resize is reported as a PATCH of the spans once the back end answers",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);

		controller.onHuResize(
			event({
				item: fakeItem("k", "HU-1000004"),
				oldColumnSpan: 2,
				oldRowSpan: 1,
				newColumnSpan: 3,
				newRowSpan: 1,
			}),
		);
		assert.deepEqual(
			models.round.getProperty("/entries"),
			[],
			"Nothing logged before the answer",
		);
		controller.onPatchCompleted(patchCompleted(true));

		const label = models.round.getProperty("/entries/0/label") as string;
		assert.ok(
			label.includes("ColumnSpan=3") && label.includes("RowSpan=1"),
			"Spans in the label",
		);
		assert.strictEqual(models.round.getProperty("/entries/0/status"), "OK", "Logged as OK");
		controller.destroy();
	},
);

QUnit.module("GridvisCellGridV4 - reset and drop filter");

QUnit.test(
	"layoutChanges lists tiles off their original layout, spans included",
	(assert: Assert) => {
		const at = (title: string, column: number, row: number, columnSpan = 1, rowSpan = 1) => ({
			title,
			column,
			row,
			columnSpan,
			rowSpan,
		});
		const changes = GridvisCellGridV4.layoutChanges([
			at("HU-1000001", 1, 1),
			at("HU-1000002", 3, 2),
			at("HU-1000004", 1, 2, 3, 1),
			at("MAT-COFFEE-100", 4, 2, 1, 2),
			at("UNKNOWN", 9, 9),
			at("toString", 9, 9),
		]);

		assert.deepEqual(
			changes.map((c) => c.tile.title),
			["HU-1000002", "HU-1000004", "MAT-COFFEE-100"],
			"Moved and span-only changes found; unchanged and unknown skipped",
		);
		assert.strictEqual(changes[1].target.columnSpan, 2, "Target carries the original span");
	},
);

QUnit.test("the row filter vetoes only the filtered row", (assert: Assert) => {
	assert.strictEqual(GridvisCellGridV4.rowFilter(null, 1, 2), false, "Row 2 rejected");
	assert.strictEqual(GridvisCellGridV4.rowFilter(null, 2, 1), true, "Row 1 allowed");
});

QUnit.module("GridvisCellGridV4 - options and queued strip");

QUnit.test(
	"the options start with swap on and resize off",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);
		assert.strictEqual(
			models.viewState.getProperty("/options/swapMode"),
			"Single",
			"Swap mode Single",
		);
		assert.strictEqual(models.viewState.getProperty("/options/resize"), false, "Resize off");
		controller.destroy();
	},
);

QUnit.test(
	"a drop and a resize queue their PATCH in the strip",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);

		controller.onHuDrop(
			dropEvent({
				draggedItem: fakeItem("k", "HU-1"),
				targetColumn: 2,
				targetRow: 1,
				result: { success: true },
			}),
		);
		assert.strictEqual(
			models.viewState.getProperty("/strip/text"),
			"v4StripSaving|v4SummaryMove|HU-1|2|1",
			"Drop queued",
		);
		assert.strictEqual(
			models.viewState.getProperty("/strip/type"),
			MessageType.Information,
			"Drop strip type",
		);

		controller.onHuResize(
			event({
				item: fakeItem("k", "HU-1"),
				oldColumnSpan: 1,
				oldRowSpan: 1,
				newColumnSpan: 3,
				newRowSpan: 2,
			}),
		);
		assert.strictEqual(
			models.viewState.getProperty("/strip/text"),
			"v4StripSaving|v4SummaryResize|HU-1|3|2",
			"Resize queued",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a veto is suppressed for one drop only",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);
		const params = { draggedItem: fakeItem("k", "HU-1"), targetColumn: 2, targetRow: 1 };
		controller.onHuDropRequested({
			getParameter: (name: string) =>
				({
					draggedItem: params.draggedItem,
					occupyingItems: [{ ...fakeItem("b", "HU-3"), getDisplaceable: () => false }],
				})[name],
			preventDefault: this.stub(),
		} as never);

		controller.onHuDrop(dropEvent({ ...params, result: { success: false } }));
		controller.onHuDrop(dropEvent({ ...params, result: { success: false } }));

		assert.deepEqual(
			(models.round.getProperty("/entries") as { status: string }[]).map((e) => e.status),
			["REJECTED", "BLOCKED"],
			"The next unrelated rejection is logged again",
		);
		controller.destroy();
	},
);

QUnit.module("GridvisCellGridV4 - reset layout");

/** A grid of fake tiles whose setters are stubs, so a reset can be observed. */
function fakeTile(
	sandbox: sinon.SinonSandbox,
	title: string,
	layout: [number, number, number, number],
	rotation = 0,
) {
	const [column, row, columnSpan, rowSpan] = layout;
	return {
		getTitle: () => title,
		getColumn: () => column,
		getRow: () => row,
		getColumnSpan: () => columnSpan,
		getRowSpan: () => rowSpan,
		getRotation: () => rotation,
		setColumn: sandbox.stub(),
		setRow: sandbox.stub(),
		setColumnSpan: sandbox.stub(),
		setRowSpan: sandbox.stub(),
		setRotation: sandbox.stub(),
	};
}

QUnit.test(
	"Reset writes the original layout back and queues one PATCH",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);
		const moved = fakeTile(this, "HU-1000004", [3, 3, 1, 2]);
		const untouched = fakeTile(this, "HU-1000001", [1, 1, 1, 1]);
		this.stub(controller, "byId").returns({ getItems: () => [moved, untouched] } as never);

		controller.onResetLayout();

		assert.deepEqual(
			[moved.setColumn, moved.setRow, moved.setColumnSpan, moved.setRowSpan].map(
				(setter) => setter.firstCall?.args[0],
			),
			[1, 2, 2, 1],
			"Original column, row and spans restored",
		);
		assert.strictEqual(untouched.setColumn.callCount, 0, "Unchanged tile left alone");
		assert.strictEqual(
			models.viewState.getProperty("/strip/text"),
			"v4StripSaving|v4SummaryReset",
			"Strip names the queued reset",
		);

		controller.onPatchCompleted(patchCompleted(true));
		assert.strictEqual(
			models.round.getProperty("/entries/0/detail"),
			"Original positions restored",
			"The reset PATCH is reported once answered",
		);
		controller.destroy();
	},
);

QUnit.test(
	"Reset on the original layout only logs that it is original",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);
		const tile = fakeTile(this, "HU-1000001", [1, 1, 1, 1]);
		this.stub(controller, "byId").returns({ getItems: () => [tile] } as never);

		controller.onResetLayout();

		assert.strictEqual(
			models.round.getProperty("/entries/0/detail"),
			"Already original",
			"Logged",
		);
		assert.strictEqual(models.viewState.getProperty("/strip/text"), "", "Nothing queued");
		controller.destroy();
	},
);

QUnit.test(
	"Reset restores a rotated tile's rotation to 0",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, models } = await stubController(this);
		const rotated = fakeTile(this, "HU-1000001", [1, 1, 1, 1], 90);
		this.stub(controller, "byId").returns({ getItems: () => [rotated] } as never);

		controller.onResetLayout();

		assert.strictEqual(rotated.setRotation.firstCall?.args[0], 0, "Rotation reset to 0");
		assert.strictEqual(
			models.round.getProperty("/entries/0/detail"),
			"Rotation reset to 0°",
			"Logged rotation reset",
		);
		controller.destroy();
	},
);
