import { nextRotation, spanLabel, shortcutRows, tryItPatch } from "demo/util/app/model/cellGrid";
import MessageToast from "sap/m/MessageToast";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { Select$ChangeEvent } from "sap/m/Select";
import CellGrid from "ui5/misc/util/spatial/cellgrid/CellGrid";
import CellGridItem from "ui5/misc/util/spatial/cellgrid/CellGridItem";
import type {
	CellGrid$DragEndEvent,
	CellGrid$DragStartEvent,
	CellGrid$DropEvent,
	CellGrid$DropRequestedEvent,
	CellGrid$PressEvent,
	CellGrid$ResizeEvent,
	CellGrid$RotateRequestedEvent,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import GridvisCellGrid from "demo/util/app/controller/GridvisCellGrid.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisCellGrid";

/**
 * A controller over named models and unrendered grids. `onInit` is not
 * run; `byId` resolves from `grids`.
 */
function stubController(
	sandbox: sinon.SinonSandbox,
	playground: Record<string, unknown>,
	grids: Record<string, CellGrid> = {},
	models: Record<string, JSONModel> = {},
): { controller: GridvisCellGrid; playground: JSONModel } {
	const controller = new GridvisCellGrid(CONTROLLER_NAME);
	const model = new JSONModel({ eventLog: "", ...playground });
	const all: Record<string, JSONModel> = { playground: model, ...models };
	sandbox.stub(controller, "getView").returns({ getModel: (name: string) => all[name] } as never);
	sandbox.stub(controller, "byId").callsFake(((id: string) => grids[id]) as never);
	return { controller, playground: model };
}

/** An event whose `getParameter` reads from `parameters`. */
function event(parameters: Record<string, unknown>, source?: unknown): unknown {
	return {
		getParameter: (name: string) => parameters[name],
		getSource: () => source,
	};
}

QUnit.module("GridvisCellGrid - selected-item toolbar");

QUnit.test(
	"under the Content layout the toolbar edits the Content grid's item",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the lookup was `byId(default) ?? byId(custom)`. Both
		// grids always exist, so the edits went to the hidden default grid
		// and the Content tile never changed.
		const item = new CellGridItem({ key: "action-1", column: 1, row: 1 });
		const grids = {
			demoCellGrid: new CellGrid({ columns: 4, rows: 2 }),
			demoCellGridCustom: new CellGrid({ columns: 4, rows: 2, items: [item] }),
		};
		const { controller } = stubController(
			this,
			{
				activePreset: "content",
				selectedItemKey: "action-1",
				selectedItemColumnSpan: 2,
				selectedItemRowSpan: 1,
				selectedItemMovable: false,
			},
			grids,
		);
		this.stub(MessageToast, "show");

		controller.onSelectedItemSpanChange();
		controller.onSelectedItemMovableChange();

		assert.strictEqual(item.getColumnSpan(), 2, "Column span applied");
		assert.strictEqual(item.getMovable(), false, "Movable applied");
		Object.values(grids).forEach((grid) => grid.destroy());
		controller.destroy();
	},
);

QUnit.test(
	"the overflow toast judges a rotated item by its rotated spans",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the overflow check used the unrotated spans, so on a
		// 90° item it warned about spans that fit and missed ones that did
		// not.
		const item = new CellGridItem({ key: "rotated90", column: 5, row: 1, rotation: 90 });
		const grid = new CellGrid({ columns: 6, rows: 4, items: [item] });
		const { controller, playground } = stubController(
			this,
			{ activePreset: "resize", selectedItemKey: "rotated90" },
			{ demoCellGrid: grid },
		);
		const show = this.stub(MessageToast, "show");

		playground.setData({ selectedItemColumnSpan: 1, selectedItemRowSpan: 3 }, true);
		controller.onSelectedItemSpanChange();
		assert.strictEqual(show.callCount, 1, "1x3 rotated is 3 columns wide from column 5: toast");

		playground.setData({ selectedItemColumnSpan: 4, selectedItemRowSpan: 2 }, true);
		controller.onSelectedItemSpanChange();
		assert.strictEqual(show.callCount, 1, "4x2 rotated is 2x4 and fits: no new toast");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a grip resize of the selected item updates the toolbar spans",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the toolbar kept the pre-resize spans, so the next +
		// on Col span started from them and shrank the item.
		const item = new CellGridItem({ key: "primary", columnSpan: 3, rowSpan: 2 });
		const { controller, playground } = stubController(this, {
			selectedItemKey: "primary",
			selectedItemColumnSpan: 1,
			selectedItemRowSpan: 1,
		});

		controller.onResizeLog(
			event({ item, newColumnSpan: 3, newRowSpan: 2 }) as CellGrid$ResizeEvent,
		);

		assert.strictEqual(playground.getProperty("/selectedItemColumnSpan"), 3, "Column span");
		assert.strictEqual(playground.getProperty("/selectedItemRowSpan"), 2, "Row span");
		item.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a swap that displaces the selected item updates the toolbar position",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: only a drag of the selected item itself updated the
		// toolbar, so moving it by dropping another item on it left the old
		// coordinates.
		const selected = new CellGridItem({ key: "a", column: 2, row: 1 });
		const dragged = new CellGridItem({ key: "b", column: 1, row: 1 });
		const grid = new CellGrid({ columns: 3, rows: 3, items: [selected, dragged] });
		const { controller, playground } = stubController(this, {
			selectedItemKey: "a",
			selectedItemColumn: 1,
			selectedItemRow: 3,
		});

		controller.onCellDrop(
			event({ result: { success: true }, draggedItem: dragged }, grid) as CellGrid$DropEvent,
		);

		assert.strictEqual(playground.getProperty("/selectedItemColumn"), 2, "Column");
		assert.strictEqual(playground.getProperty("/selectedItemRow"), 1, "Row");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"the toolbar writes a bound item's settings into its model row",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const data = new JSONModel({
			items: [
				{
					key: "a",
					column: 1,
					row: 1,
					columnSpan: 1,
					rowSpan: 1,
					movable: true,
					displaceable: true,
					resizable: true,
				},
			],
		});
		const grid = new CellGrid({ columns: 4, rows: 2 });
		grid.setModel(data, "cellgrid");
		grid.bindAggregation("items", {
			path: "cellgrid>/items",
			template: new CellGridItem({
				key: "{cellgrid>key}",
				column: "{cellgrid>column}",
				row: "{cellgrid>row}",
				columnSpan: "{cellgrid>columnSpan}",
				rowSpan: "{cellgrid>rowSpan}",
				movable: "{cellgrid>movable}",
				displaceable: "{cellgrid>displaceable}",
				resizable: "{cellgrid>resizable}",
			}),
		});
		const { controller } = stubController(
			this,
			{
				activePreset: "default",
				selectedItemKey: "a",
				selectedItemColumnSpan: 2,
				selectedItemRowSpan: 2,
				selectedItemMovable: false,
				selectedItemDisplaceable: false,
				selectedItemResizable: false,
			},
			{ demoCellGrid: grid },
		);
		this.stub(MessageToast, "show");

		controller.onSelectedItemSpanChange();
		controller.onSelectedItemMovableChange();
		controller.onSelectedItemDisplaceableChange();
		controller.onSelectedItemResizableChange();

		assert.deepEqual(
			data.getProperty("/items/0"),
			{
				key: "a",
				column: 1,
				row: 1,
				columnSpan: 2,
				rowSpan: 2,
				movable: false,
				displaceable: false,
				resizable: false,
			},
			"The model row holds the new settings",
		);
		grid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisCellGrid - layout presets");

QUnit.test(
	"Reset cannot overwrite a later preset or its no-drop cells",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const initial = { columns: 4, rows: 3, items: [{ key: "original", column: 1, row: 1 }] };
		const sparse = { columns: 5, rows: 3, items: [{ key: "chosen", column: 2, row: 1 }] };
		const layouts = new JSONModel({ default: initial, sparse });
		const model = new JSONModel({ items: [] });
		const loadData = this.stub(model, "loadData").callsFake(async () => {
			await Promise.resolve();
			model.setData(initial);
		});
		const grids = { demoCellGrid: new CellGrid(), demoCellGridCustom: new CellGrid() };
		const { controller, playground } = stubController(this, {}, grids, {
			cellGridLayouts: layouts,
			cellgrid: model,
		});
		controller.onResetLayout();
		assert.ok(loadData.notCalled, "Reset uses the preloaded preset without async loadData");
		assert.strictEqual(model.getProperty("/items/0/key"), "original", "Reset is synchronous");
		controller.onLayoutPresetChange({
			getParameter: () => ({ getKey: () => "sparse" }),
		} as unknown as Select$ChangeEvent);
		playground.setProperty("/noDropZoneMode", "placeholder");
		controller.onNoDropZonesChange();
		await Promise.resolve();
		assert.strictEqual(model.getProperty("/items/0/key"), "chosen", "New preset is current");
		assert.strictEqual(model.getProperty("/items").length, 3, "Both placeholders remain");
		assert.strictEqual(sparse.items.length, 1, "Preset data left intact");
		Object.values(grids).forEach((grid) => grid.destroy());
		controller.destroy();
	},
);

QUnit.test(
	"moving an item does not change the preset it was loaded from",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the preset's item objects went into the grid model as
		// is, so TwoWay bindings wrote every drag back into the preset and
		// re-picking it restored the dragged layout.
		const layouts = new JSONModel({
			sparse: { columns: 5, rows: 4, items: [{ key: "hu1", column: 1, row: 1 }] },
		});
		const cellgrid = new JSONModel({ items: [] });
		const { controller } = stubController(this, {}, {}, { cellGridLayouts: layouts, cellgrid });
		this.stub(controller as unknown as { applyNoDropMode(): void }, "applyNoDropMode");

		controller.onLayoutPresetChange(
			event({ selectedItem: { getKey: () => "sparse" } }) as Select$ChangeEvent,
		);
		cellgrid.setProperty("/items/0/column", 3);

		assert.strictEqual(layouts.getProperty("/sparse/items/0/column"), 1, "Preset unchanged");
		controller.destroy();
	},
);

/** A resource bundle whose texts echo the key and arguments, so tests can read what was asked for. */
function echoBundle(controller: GridvisCellGrid): void {
	Object.assign(controller, {
		bundle: { getText: (key: string, args: unknown[] = []) => [key, ...args].join("|") },
	});
}

const LAYOUTS = {
	resize: { columns: 6, rows: 4, items: [] },
	multiSwap: { columns: 5, rows: 3, items: [] },
	default: { columns: 4, rows: 3, items: [] },
	content: { columns: 4, rows: 2, items: [] },
};

function presetController(
	sandbox: sinon.SinonSandbox,
	playground: Record<string, unknown> = {},
): { controller: GridvisCellGrid; playground: JSONModel } {
	const stub = stubController(
		sandbox,
		playground,
		{},
		{ cellGridLayouts: new JSONModel(LAYOUTS), cellgrid: new JSONModel({ items: [] }) },
	);
	sandbox.stub(stub.controller as unknown as { applyNoDropMode(): void }, "applyNoDropMode");
	return stub;
}

QUnit.module("GridvisCellGrid - layout preset side effects");

QUnit.test(
	"the Resize preset turns resizing on with 6rem cells; Multi-swap selects Multi",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = presetController(this, {
			resizeEnabled: false,
			swapMode: "Single",
		});

		controller.onLayoutPresetChange(
			event({ selectedItem: { getKey: () => "resize" } }) as Select$ChangeEvent,
		);
		assert.strictEqual(playground.getProperty("/resizeEnabled"), true, "Resize on");
		assert.strictEqual(playground.getProperty("/cellWidth"), "6rem", "Cell width");
		assert.strictEqual(playground.getProperty("/cellHeight"), "6rem", "Cell height");
		assert.strictEqual(
			playground.getProperty("/swapMode"),
			"Single",
			"Single outside Multi-swap",
		);

		controller.onLayoutPresetChange(
			event({ selectedItem: { getKey: () => "multiSwap" } }) as Select$ChangeEvent,
		);
		assert.strictEqual(playground.getProperty("/swapMode"), "Multi", "Multi-swap");
		controller.destroy();
	},
);

QUnit.test(
	"leaving the Resize preset drops its cell size and resizing",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: Resize -> Default kept 6rem cells and Resize on.
		const { controller, playground } = presetController(this);
		const pick = (key: string) =>
			controller.onLayoutPresetChange(
				event({ selectedItem: { getKey: () => key } }) as Select$ChangeEvent,
			);

		pick("resize");
		pick("default");
		assert.deepEqual(
			[
				playground.getProperty("/cellWidth"),
				playground.getProperty("/cellHeight"),
				playground.getProperty("/resizeEnabled"),
			],
			["1fr", "5rem", false],
			"Default sizes, Resize off",
		);

		pick("resize");
		pick("content");
		assert.strictEqual(playground.getProperty("/resizeEnabled"), false, "Content: Resize off");
		assert.strictEqual(playground.getProperty("/cellWidth"), "8rem", "Content keeps its cells");
		controller.destroy();
	},
);

QUnit.test(
	"clearing the selection resets the disabled span steppers",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the disabled steppers kept showing the last item's spans.
		const { controller, playground } = presetController(this, {
			selectedItemKey: "a",
			selectedItemColumnSpan: 2,
			selectedItemRowSpan: 3,
		});
		const spans = () => [
			playground.getProperty("/selectedItemKey"),
			playground.getProperty("/selectedItemColumnSpan"),
			playground.getProperty("/selectedItemRowSpan"),
		];

		controller.onDeselectItem();
		assert.deepEqual(spans(), ["", 1, 1], "Deselect");

		playground.setData({ selectedItemKey: "a", selectedItemColumnSpan: 2 }, true);
		controller.onLayoutPresetChange(
			event({ selectedItem: { getKey: () => "default" } }) as Select$ChangeEvent,
		);
		assert.deepEqual(spans(), ["", 1, 1], "Layout change");
		controller.destroy();
	},
);

QUnit.test(
	"an R the grid refused is shown; a granted or resize-mode R is not",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// The grid only announces a refused R to screen readers.
		const { controller, playground } = stubController(this, {});
		echoBundle(controller);
		const toast = this.stub(MessageToast, "show");
		const key = (stopped: boolean) =>
			controller.onGridKeyDown({
				key: "r",
				isPropagationStopped: () => stopped,
			} as unknown as jQuery.Event);

		key(true);
		assert.strictEqual(toast.callCount, 1, "Refused R shown");
		assert.ok(logOf(playground).includes("cellGrid.toastRotateKeyBlocked"), "and logged");

		controller.onRotateRequested(
			event({
				item: { getKey: () => "a", getTitle: () => "A" },
			}) as CellGrid$RotateRequestedEvent,
		);
		key(true);
		assert.strictEqual(toast.callCount, 1, "Granted R: no toast");

		key(false);
		assert.strictEqual(toast.callCount, 1, "Resize mode swallows R: no toast");
		controller.destroy();
	},
);

QUnit.module("GridvisCellGrid - Try this");

QUnit.test("each button patches the settings it names", function (assert: Assert) {
	const patch = (key: string) => tryItPatch(key)!;

	assert.strictEqual(patch("swap").activePreset, "default", "swap preset");
	assert.strictEqual(patch("multiSwap").swapMode, "Multi", "multi-swap mode");
	assert.strictEqual(patch("resize").activePreset, "resize", "resize preset");
	assert.strictEqual(patch("resize").resizeEnabled, true, "resize switched on");
	assert.strictEqual(patch("swap").resizeEnabled, false, "others switch resize off");
	assert.strictEqual(patch("multiSwap").resizeEnabled, false, "multi-swap switches resize off");
	assert.strictEqual(patch("block").resizeEnabled, false, "block switches resize off");
	assert.strictEqual(patch("content").resizeEnabled, false, "content switches resize off");
	assert.strictEqual(patch("block").noDropZoneMode, "placeholder", "block uses placeholders");
	assert.strictEqual(patch("swap").noDropZoneMode, "", "others clear the no-drop mode");
	assert.strictEqual(patch("content").activePreset, "content", "content preset");
	assert.strictEqual(tryItPatch("nope"), undefined, "unknown key");
	assert.strictEqual(tryItPatch("constructor"), undefined, "Inherited key");
});

QUnit.test(
	"a button applies its patch and then loads its layout",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = presetController(this, { noDropZoneMode: "" });

		controller.onTryIt("block");

		assert.strictEqual(
			playground.getProperty("/noDropZoneMode"),
			"placeholder",
			"No-drop mode",
		);
		assert.strictEqual(playground.getProperty("/activePreset"), "default", "Preset");
		assert.strictEqual(playground.getProperty("/columns"), 4, "Layout loaded");
		controller.destroy();
	},
);

QUnit.module("GridvisCellGrid - rotate the selected item");

QUnit.test("a quarter turn swaps the spans only at 90 and 270", function (assert: Assert) {
	assert.deepEqual(nextRotation(0, 2, 1), {
		rotation: 90,
		columnSpan: 1,
		rowSpan: 2,
	});
	assert.deepEqual(nextRotation(90, 2, 1), {
		rotation: 180,
		columnSpan: 2,
		rowSpan: 1,
	});
	assert.strictEqual(nextRotation(270, 2, 1).rotation, 0, "wraps to 0");
});

QUnit.test(
	"rotation is applied only when the rotated footprint fits",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Setting rotation by property bypasses the library's NearestFit shift,
		// so an unchecked 2x1 -> 1x2 turn in a one-row grid would overflow.
		const tight = new CellGridItem({
			key: "wide",
			column: 2,
			row: 1,
			columnSpan: 2,
			rowSpan: 1,
		});
		const roomy = new CellGridItem({ key: "square", column: 1, row: 1 });
		const grid = new CellGrid({ columns: 3, rows: 1, items: [tight, roomy] });
		const { controller, playground } = stubController(
			this,
			{ activePreset: "default", selectedItemKey: "wide" },
			{ demoCellGrid: grid },
		);
		const show = this.stub(MessageToast, "show");

		controller.onRotateSelected();
		assert.strictEqual(tight.getRotation(), 0, "1x2 does not fit one row: unchanged");
		assert.strictEqual(show.callCount, 1, "toasted");

		playground.setProperty("/selectedItemKey", "square");
		controller.onRotateSelected();
		assert.strictEqual(roomy.getRotation(), 90, "a square item always fits");
		assert.strictEqual(playground.getProperty("/selectedItemRotation"), 90, "readout follows");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisCellGrid - span toast");

QUnit.test(
	"the toast names the rotated footprint, not only the requested span",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the toast printed the requested 1x3 while the overflow was
		// judged on the rotated 3x1 footprint.
		const item = new CellGridItem({ key: "rotated90", column: 5, row: 1, rotation: 90 });
		const grid = new CellGrid({ columns: 6, rows: 4, items: [item] });
		const { controller } = stubController(
			this,
			{
				activePreset: "resize",
				selectedItemKey: "rotated90",
				selectedItemColumnSpan: 1,
				selectedItemRowSpan: 3,
			},
			{ demoCellGrid: grid },
		);
		echoBundle(controller);
		const show = this.stub(MessageToast, "show");

		controller.onSelectedItemSpanChange();

		const message = show.firstCall.args[0];
		assert.ok(message.includes("1x3"), "requested span");
		assert.ok(message.includes("3x1"), "effective span after rotation");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test("an unrotated span is named once", function (assert: Assert) {
	const text = (key: string, args: Array<string | number> = []) => [key, ...args].join("|");
	assert.strictEqual(
		spanLabel(text, { columnSpan: 2, rowSpan: 1 }, { columnSpan: 2, rowSpan: 1 }),
		"2x1",
	);
});

QUnit.module("GridvisCellGrid - shortcuts and selection");

QUnit.test("the shortcut rows cover rotate-focused and resize commit", function (assert: Assert) {
	const rows = shortcutRows((key) => key);
	const has = (key: string) => rows.some((row) => row.description === key);

	assert.ok(has("cellGrid.shortcutRotate"), "R rotates the focused item");
	assert.ok(has("cellGrid.shortcutResizeCommit"), "resize commit / cancel");
	assert.ok(has("cellGrid.shortcutSelect"), "select");
});

QUnit.test(
	"pressing a tile stores its title, rotation and visibility for the toolbar",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const item = new CellGridItem({
			key: "item1",
			title: "Item 1",
			rotation: 180,
			column: 1,
			row: 1,
		});
		const { controller, playground } = stubController(this, {});

		controller.onCellPress(event({ column: 1, row: 1, item }) as CellGrid$PressEvent);

		assert.strictEqual(playground.getProperty("/selectedItemTitle"), "Item 1", "Title");
		assert.strictEqual(playground.getProperty("/selectedItemRotation"), 180, "Rotation");
		assert.strictEqual(playground.getProperty("/selectedItemVisible"), true, "Visible");
		item.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisCellGrid - drop veto and backend-gated moves");

QUnit.test(
	"dropRequested is vetoed only while Veto drops is on",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = stubController(this, { vetoDrops: false });
		const preventDefault = this.spy();
		const drop = {
			...(event({ action: "Move", targetColumn: 1, targetRow: 1 }) as object),
			preventDefault,
		} as unknown as CellGrid$DropRequestedEvent;

		controller.onDropRequested(drop);
		assert.strictEqual(preventDefault.callCount, 0, "flag off: allowed");

		playground.setProperty("/vetoDrops", true);
		controller.onDropRequested(drop);
		assert.strictEqual(preventDefault.callCount, 1, "flag on: vetoed");
		controller.destroy();
	},
);

QUnit.test(
	"with auto-update off the model row changes only when Apply last move runs",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const data = new JSONModel({
			items: [{ key: "a", column: 1, row: 1, columnSpan: 1, rowSpan: 1 }],
		});
		const grid = new CellGrid({ columns: 4, rows: 3, autoUpdate: false });
		grid.setModel(data, "cellgrid");
		grid.bindAggregation("items", {
			path: "cellgrid>/items",
			template: new CellGridItem({
				key: "{cellgrid>key}",
				column: "{cellgrid>column}",
				row: "{cellgrid>row}",
			}),
		});
		const { controller, playground } = stubController(
			this,
			{
				activePreset: "default",
				selectedItemKey: "a",
				selectedItemColumn: 1,
				selectedItemRow: 1,
			},
			{ demoCellGrid: grid },
		);
		echoBundle(controller);
		const dragged = grid.getItems()[0];

		controller.onCellDrop(
			event(
				{
					result: { success: true },
					draggedItem: dragged,
					targetColumn: 3,
					targetRow: 2,
					displacedPlacements: [],
				},
				grid,
			) as CellGrid$DropEvent,
		);
		assert.strictEqual(data.getProperty("/items/0/column"), 1, "drop alone moves nothing");
		assert.strictEqual(playground.getProperty("/hasPendingMove"), true, "move remembered");
		assert.ok(
			logOf(playground).includes("(pending: press Apply Last Move)"),
			"log says pending",
		);

		controller.onApplyLastMove();
		assert.strictEqual(data.getProperty("/items/0/column"), 3, "column written");
		assert.strictEqual(data.getProperty("/items/0/row"), 2, "row written");
		assert.strictEqual(
			playground.getProperty("/selectedItemColumn"),
			3,
			"toolbar column follows",
		);
		assert.ok(
			(playground.getProperty("/eventLog") as string).includes(
				"cellGrid.logMoveApplied|a|3|2",
			),
			"apply logged",
		);
		assert.strictEqual(playground.getProperty("/hasPendingMove"), false, "pending cleared");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisCellGrid - mutation gaps");

/** The log text of a playground model. */
function logOf(playground: JSONModel): string {
	return playground.getProperty("/eventLog") as string;
}

function resetController(sandbox: sinon.SinonSandbox, playground: Record<string, unknown>) {
	const cellgrid = new JSONModel({ items: [] });
	const grids = { demoCellGrid: new CellGrid(), demoCellGridCustom: new CellGrid() };
	const stub = stubController(sandbox, playground, grids, {
		cellgrid,
		cellGridLayouts: new JSONModel(LAYOUTS),
	});
	sandbox.stub(stub.controller as unknown as { applyNoDropMode(): void }, "applyNoDropMode");
	return { ...stub, grids };
}

QUnit.test(
	"onInit installs the playground defaults and fills the shortcut rows",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new GridvisCellGrid(CONTROLLER_NAME);
		const models: Record<string, JSONModel> = { cellGridLayouts: new JSONModel(LAYOUTS) };
		this.stub(controller, "getOwnerComponent").returns({
			getModel: (name: string) => models[name],
		} as never);
		this.stub(controller, "getView").returns({
			getModel: (name: string) => models[name],
			isDestroyed: () => false,
			setModel: (model: JSONModel, name: string) => {
				models[name] = model;
			},
		} as never);
		this.stub(controller, "byId").returns({
			getItems: () => [],
			addEventDelegate: () => undefined,
		} as never);
		this.stub(
			controller as unknown as { getResourceBundle(): Promise<unknown> },
			"getResourceBundle",
		).resolves({ getText: (key: string) => key });

		controller.onInit();
		await new Promise((resolve) => setTimeout(resolve));

		assert.deepEqual(
			[
				"vetoDrops",
				"hasPendingMove",
				"themeTokens",
				"selectedItemVisible",
				"resizeEnabled",
			].map((name) => models.playground.getProperty(`/${name}`)),
			[false, false, false, true, false],
			"Playground defaults",
		);
		assert.strictEqual(
			(models.shortcuts.getData() as unknown[]).length,
			9,
			"Shortcut rows filled once the bundle loads",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a bundle text that is empty stays empty instead of falling back to the key",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this, {});
		Object.assign(controller, { bundle: { getText: () => "" } });

		const text = (controller as unknown as { text(key: string): string }).text("some.key");

		assert.strictEqual(text, "", "Empty text kept");
		controller.destroy();
	},
);

QUnit.test(
	"Reset restores the defaults, drops the pending move and clears the themed class",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground, grids } = resetController(this, {
			vetoDrops: true,
			themeTokens: true,
			selectedItemVisible: false,
		});
		grids.demoCellGrid.addStyleClass("demoCellGridThemed");
		Object.assign(controller, { pendingMove: { key: "a", column: 1, row: 1, displaced: [] } });

		controller.onResetLayout();

		assert.deepEqual(
			["vetoDrops", "themeTokens", "selectedItemVisible"].map((name) =>
				playground.getProperty(`/${name}`),
			),
			[false, false, true],
			"Defaults restored",
		);
		assert.strictEqual(
			(controller as unknown as { pendingMove?: unknown }).pendingMove,
			undefined,
			"Pending move dropped",
		);
		assert.notOk(grids.demoCellGrid.hasStyleClass("demoCellGridThemed"), "Class removed");
		Object.values(grids).forEach((grid) => grid.destroy());
		controller.destroy();
	},
);

QUnit.test(
	"switching the layout drops a pending move",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = presetController(this, { hasPendingMove: true });
		Object.assign(controller, { pendingMove: { key: "a", column: 1, row: 1, displaced: [] } });

		controller.onLayoutPresetChange(
			event({ selectedItem: { getKey: () => "default" } }) as Select$ChangeEvent,
		);

		assert.strictEqual(playground.getProperty("/hasPendingMove"), false, "Flag cleared");
		assert.strictEqual(
			(controller as unknown as { pendingMove?: unknown }).pendingMove,
			undefined,
			"Move dropped",
		);
		controller.destroy();
	},
);

QUnit.test(
	"the Visible checkbox hides the item and logs it",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const item = new CellGridItem({ key: "a", column: 1, row: 1 });
		const grid = new CellGrid({ columns: 2, rows: 2, items: [item] });
		const { controller, playground } = stubController(
			this,
			{ activePreset: "default", selectedItemKey: "a", selectedItemVisible: false },
			{ demoCellGrid: grid },
		);
		echoBundle(controller);

		controller.onSelectedItemVisibleChange();

		assert.notOk(item.getVisible(), "Item hidden");
		assert.ok(logOf(playground).includes("cellGrid.logVisible|a|false"), "Logged");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a refused rotation and a successful one are both logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const tight = new CellGridItem({
			key: "wide",
			column: 2,
			row: 1,
			columnSpan: 2,
			rowSpan: 1,
		});
		const roomy = new CellGridItem({ key: "square", column: 1, row: 1 });
		const grid = new CellGrid({ columns: 3, rows: 1, items: [tight, roomy] });
		const { controller, playground } = stubController(
			this,
			{ activePreset: "default", selectedItemKey: "wide" },
			{ demoCellGrid: grid },
		);
		echoBundle(controller);
		this.stub(MessageToast, "show");

		controller.onRotateSelected();
		assert.ok(
			logOf(playground).includes("cellGrid.toastNoRotateSpace|wide|90"),
			"Refusal logged",
		);

		playground.setProperty("/selectedItemKey", "square");
		controller.onRotateSelected();
		assert.ok(logOf(playground).includes("cellGrid.logRotated|square|90"), "Rotation logged");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a resize of another item leaves the toolbar spans alone",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const other = new CellGridItem({ key: "other", columnSpan: 3, rowSpan: 2 });
		const { controller, playground } = stubController(this, {
			selectedItemKey: "primary",
			selectedItemColumnSpan: 1,
			selectedItemRowSpan: 1,
		});

		controller.onResizeLog(event({ item: other }) as CellGrid$ResizeEvent);
		controller.onResizeLog(event({}) as CellGrid$ResizeEvent);

		assert.deepEqual(
			[
				playground.getProperty("/selectedItemColumnSpan"),
				playground.getProperty("/selectedItemRowSpan"),
			],
			[1, 1],
			"Spans unchanged",
		);
		other.destroy();
		controller.destroy();
	},
);

QUnit.test("a vetoed drop is logged", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, playground } = stubController(this, { vetoDrops: true });
	echoBundle(controller);

	controller.onDropRequested({
		...(event({ action: "Move", targetColumn: 1, targetRow: 1 }) as object),
		preventDefault: () => {},
	} as unknown as CellGrid$DropRequestedEvent);

	assert.ok(logOf(playground).includes("cellGrid.logVetoed"), "Veto logged");
	controller.destroy();
});

QUnit.test("dragStart and dragEnd are logged", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, playground } = stubController(this, {});
	const item = { getKey: () => "k1" };

	controller.onDragStart(
		event({ draggedItem: item, sourceColumn: 2, sourceRow: 3 }) as CellGrid$DragStartEvent,
	);
	controller.onDragEnd(event({ draggedItem: item }) as CellGrid$DragEndEvent);

	const log = logOf(playground);
	assert.ok(log.includes("DragStart: k1 from (2, 3)"), "dragStart");
	assert.ok(log.includes("DragEnd: k1"), "dragEnd");
	controller.destroy();
});

QUnit.test(
	"a drop syncs the toolbar position only for a selected item that exists",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// An item with the default empty key must not be mistaken for "no selection".
		const keyless = new CellGridItem({ column: 3, row: 2 });
		const grid = new CellGrid({ columns: 4, rows: 3, items: [keyless] });
		const { controller, playground } = stubController(this, {
			selectedItemKey: "",
			selectedItemColumn: 0,
		});
		const drop = () =>
			controller.onCellDrop(event({ result: { success: true } }, grid) as CellGrid$DropEvent);

		drop();
		assert.strictEqual(
			playground.getProperty("/selectedItemColumn"),
			0,
			"No selection: untouched",
		);

		playground.setProperty("/selectedItemKey", "gone");
		drop();
		assert.strictEqual(
			playground.getProperty("/selectedItemColumn"),
			0,
			"Unknown key: untouched",
		);
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a keyboard rotation updates the toolbar only for the selected item",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = stubController(this, {
			selectedItemKey: "a",
			selectedItemRotation: 0,
		});
		const rotate = (item: unknown) =>
			controller.onRotateRequested(
				event({ item, oldRotation: 0, newRotation: 90 }) as CellGrid$RotateRequestedEvent,
			);

		rotate({ getKey: () => "b", getTitle: () => "B" });
		assert.strictEqual(
			playground.getProperty("/selectedItemRotation"),
			0,
			"Other item: untouched",
		);
		rotate(undefined);
		assert.strictEqual(
			playground.getProperty("/selectedItemRotation"),
			0,
			"No item: untouched",
		);
		rotate({ getKey: () => "a", getTitle: () => "A" });
		assert.strictEqual(
			playground.getProperty("/selectedItemRotation"),
			90,
			"Selected item follows",
		);
		controller.destroy();
	},
);
