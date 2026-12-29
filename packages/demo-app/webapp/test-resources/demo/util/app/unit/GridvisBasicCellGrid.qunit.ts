import type { Select$ChangeEvent } from "sap/m/Select";
import JSONModel from "sap/ui/model/json/JSONModel";
import BasicCellGrid from "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid";
import BasicCellGridItem from "ui5/misc/util/spatial/basiccellgrid/BasicCellGridItem";
import type {
	BasicCellGrid$DragEndEvent,
	BasicCellGrid$DragStartEvent,
	BasicCellGrid$DropEvent,
	BasicCellGrid$DropRequestedEvent,
} from "ui5/misc/util/spatial/basiccellgrid/BasicCellGrid";
import GridvisBasicCellGrid from "demo/util/app/controller/GridvisBasicCellGrid.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisBasicCellGrid";

/** A controller over a playground model and unrendered grids; `onInit` is not run. */
function stubController(
	sandbox: sinon.SinonSandbox,
	playground: Record<string, unknown>,
	grids: Record<string, BasicCellGrid> = {},
	models: Record<string, JSONModel> = {},
): { controller: GridvisBasicCellGrid; playground: JSONModel } {
	const controller = new GridvisBasicCellGrid(CONTROLLER_NAME);
	const model = new JSONModel({ eventLog: "", ...playground });
	sandbox
		.stub(controller, "getView")
		.returns({ getModel: (name: string) => models[name] ?? model } as never);
	sandbox.stub(controller, "byId").callsFake(((id: string) => grids[id]) as never);
	return { controller, playground: model };
}

QUnit.module("GridvisBasicCellGrid - selected-item toolbar");

QUnit.test(
	"under the Content layout the toolbar edits the Content grid's item",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the edits always went to the hidden default grid.
		const item = new BasicCellGridItem({ key: "action-1", column: 1, row: 1 });
		const grids = {
			demoBasicCellGrid: new BasicCellGrid({ columns: 4, rows: 2 }),
			demoBasicCellGridCustom: new BasicCellGrid({ columns: 4, rows: 2, items: [item] }),
		};
		const { controller } = stubController(
			this,
			{
				activePreset: "content",
				selectedItemKey: "action-1",
				selectedItemColumnSpan: 2,
				selectedItemRowSpan: 1,
				selectedItemMovable: false,
				selectedItemDisplaceable: false,
			},
			grids,
		);

		controller.onSelectedItemSpanChange();
		controller.onSelectedItemMovableChange();
		controller.onSelectedItemDisplaceableChange();

		assert.strictEqual(item.getColumnSpan(), 2, "Column span applied");
		assert.strictEqual(item.getMovable(), false, "Movable applied");
		assert.strictEqual(item.getDisplaceable(), false, "Displaceable applied");
		Object.values(grids).forEach((grid) => grid.destroy());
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
				},
			],
		});
		const grid = new BasicCellGrid({ columns: 4, rows: 2 });
		grid.setModel(data, "basiccellgrid");
		grid.bindAggregation("items", {
			path: "basiccellgrid>/items",
			template: new BasicCellGridItem({
				key: "{basiccellgrid>key}",
				column: "{basiccellgrid>column}",
				row: "{basiccellgrid>row}",
				columnSpan: "{basiccellgrid>columnSpan}",
				rowSpan: "{basiccellgrid>rowSpan}",
				movable: "{basiccellgrid>movable}",
				displaceable: "{basiccellgrid>displaceable}",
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
			},
			{ demoBasicCellGrid: grid },
		);

		controller.onSelectedItemSpanChange();
		controller.onSelectedItemMovableChange();
		controller.onSelectedItemDisplaceableChange();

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
			},
			"The model row holds the new settings",
		);
		grid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisBasicCellGrid - no-drop zones");

QUnit.test(
	"the dropFilter mode reaches the Content grid too",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: only the default grid received the filter.
		const grids = {
			demoBasicCellGrid: new BasicCellGrid({ columns: 4, rows: 3 }),
			demoBasicCellGridCustom: new BasicCellGrid({ columns: 4, rows: 3 }),
		};
		const { controller, playground } = stubController(
			this,
			{ noDropZoneMode: "filter" },
			grids,
		);

		controller.onNoDropZonesChange();

		assert.ok(
			grids.demoBasicCellGridCustom.getDropFilter(),
			"The Content grid has a dropFilter",
		);

		playground.setProperty("/noDropZoneMode", "");
		controller.onNoDropZonesChange();
		assert.strictEqual(
			grids.demoBasicCellGridCustom.getDropFilter(),
			null,
			"Clearing reaches it too",
		);
		Object.values(grids).forEach((grid) => grid.destroy());
		controller.destroy();
	},
);

QUnit.test(
	"placeholder mode respects item spans, grid bounds and repeated changes",
	function (this: sinon.SinonSandbox, assert) {
		const grids = {
			demoBasicCellGrid: new BasicCellGrid(),
			demoBasicCellGridCustom: new BasicCellGrid(),
		};
		const item = { key: "wide", column: 2, row: 2, columnSpan: 2, rowSpan: 2 };
		const basiccellgrid = new JSONModel({ items: [item] });
		const { controller, playground } = stubController(
			this,
			{ noDropZoneMode: "placeholder", columns: 4, rows: 3 },
			grids,
			{ basiccellgrid },
		);
		controller.onNoDropZonesChange();
		controller.onNoDropZonesChange();
		assert.strictEqual(basiccellgrid.getProperty("/items").length, 2, "only one free zone");
		assert.strictEqual(basiccellgrid.getProperty("/items/1/column"), 4);
		assert.strictEqual(basiccellgrid.getProperty("/items/1/displaceable"), false);
		playground.setProperty("/columns", 3);
		controller.onNoDropZonesChange();
		assert.deepEqual(basiccellgrid.getProperty("/items"), [item], "no in-bounds free zone");
		Object.values(grids).forEach((grid) => grid.destroy());
		basiccellgrid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisBasicCellGrid - layout presets");

for (const disposed of [false, true]) {
	QUnit.test(
		disposed
			? "a disposed view ignores delayed presets"
			: "the current selection wins while presets load",
		async function (this: sinon.SinonSandbox, assert) {
			const controller = new GridvisBasicCellGrid(CONTROLLER_NAME);
			const layouts = new JSONModel();
			const models: Record<string, JSONModel> = { basicCellGridLayouts: layouts };
			const view = {
				getModel: (name: string) => models[name],
				setModel: (model: JSONModel, name: string) => {
					models[name] = model;
				},
				isDestroyed: () => disposed,
			};
			const grid = new BasicCellGrid();
			this.stub(controller, "getOwnerComponent").returns(view as never);
			this.stub(controller, "getView").returns(view as never);
			this.stub(controller, "byId").returns(grid);
			this.stub(
				controller as unknown as { initIntro(): Promise<void> },
				"initIntro",
			).resolves();

			controller.onInit();
			models.playground.setProperty("/activePreset", "sparse");
			models.playground.setProperty("/noDropZoneMode", "placeholder");
			layouts.setData({
				sparse: { columns: 5, rows: 4, items: [{ key: "chosen", column: 1, row: 1 }] },
			});
			await layouts.dataLoaded();
			assert.strictEqual(models.basiccellgrid.getProperty("/items").length, disposed ? 0 : 3);
			assert.strictEqual(models.playground.getProperty("/columns"), disposed ? 4 : 5);
			grid.destroy();
			controller.destroy();
		},
	);
}

QUnit.test(
	"leaving Content restores the default grid tracks",
	function (this: sinon.SinonSandbox, assert) {
		const layout = { columns: 4, rows: 3, items: [] };
		const { controller, playground } = stubController(
			this,
			{},
			{},
			{
				basiccellgrid: new JSONModel({ items: [] }),
				basicCellGridLayouts: new JSONModel({ content: layout, default: layout }),
			},
		);
		this.stub(controller as unknown as { applyNoDropMode(): void }, "applyNoDropMode");
		this.stub(controller as unknown as { restoreContentItems(): void }, "restoreContentItems");
		const load = (key: string) =>
			controller.onLayoutPresetChange({
				getParameter: () => ({ getKey: () => key }),
			} as unknown as Select$ChangeEvent);
		load("content");
		assert.strictEqual(playground.getProperty("/cellWidth"), "8rem");
		load("default");
		assert.strictEqual(playground.getProperty("/cellWidth"), "1fr");
		assert.strictEqual(playground.getProperty("/cellHeight"), "5rem");
		controller.destroy();
	},
);

QUnit.test(
	"moving an item does not change the preset it was loaded from",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const controller = new GridvisBasicCellGrid(CONTROLLER_NAME);
		const models: Record<string, JSONModel> = {
			playground: new JSONModel({ eventLog: "" }),
			basiccellgrid: new JSONModel({ items: [] }),
			basicCellGridLayouts: new JSONModel({
				sparse: { columns: 5, rows: 4, items: [{ key: "item1", column: 1, row: 1 }] },
			}),
		};
		this.stub(controller, "getView").returns({
			getModel: (name: string) => models[name],
		} as never);
		this.stub(controller as unknown as { applyNoDropMode(): void }, "applyNoDropMode");

		controller.onLayoutPresetChange({
			getParameter: () => ({ getKey: () => "sparse" }),
		} as unknown as Select$ChangeEvent);
		models.basiccellgrid.setProperty("/items/0/column", 3);

		assert.strictEqual(
			models.basicCellGridLayouts.getProperty("/sparse/items/0/column"),
			1,
			"Preset unchanged",
		);
		controller.destroy();
	},
);

QUnit.module("GridvisBasicCellGrid - event log");

QUnit.test(
	"Reset keeps the log and appends its own line",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: eventLog was part of the reset defaults, so Reset wiped it.
		const basiccellgrid = new JSONModel({ items: [] });
		const basicCellGridLayouts = new JSONModel({ default: { columns: 4, rows: 3, items: [] } });
		const grids = {
			demoBasicCellGrid: new BasicCellGrid(),
			demoBasicCellGridCustom: new BasicCellGrid(),
		};
		const { controller, playground } = stubController(
			this,
			{ eventLog: "[10:00:00] Drop: earlier\n" },
			grids,
			{ basiccellgrid, basicCellGridLayouts },
		);

		controller.onResetLayout();

		const log = playground.getProperty("/eventLog") as string;
		assert.ok(log.includes("Drop: earlier"), "The earlier line survived");
		assert.ok(log.includes("Layout reset to defaults"), "The reset is logged");
		Object.values(grids).forEach((grid) => grid.destroy());
		controller.destroy();
	},
);

QUnit.test("Clear log empties the log", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, playground } = stubController(this, { eventLog: "a\nb\n" });

	controller.onClearLog();

	assert.strictEqual(playground.getProperty("/eventLog"), "", "Log is empty");
	controller.destroy();
});

QUnit.test(
	"dragStart, dragEnd and span changes are logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: Escape-cancelling a drag and span edits left no log line.
		const item = new BasicCellGridItem({ key: "item1", column: 1, row: 1 });
		const grid = new BasicCellGrid({ columns: 4, rows: 2, items: [item] });
		const { controller, playground } = stubController(
			this,
			{
				activePreset: "default",
				selectedItemKey: "item1",
				selectedItemColumnSpan: 2,
				selectedItemRowSpan: 1,
			},
			{ demoBasicCellGrid: grid },
		);
		const dragged = { getParameter: () => item };

		controller.onDragStart(dragged as unknown as BasicCellGrid$DragStartEvent);
		controller.onDragEnd(dragged as unknown as BasicCellGrid$DragEndEvent);
		controller.onSelectedItemSpanChange();

		const log = playground.getProperty("/eventLog") as string;
		assert.ok(log.includes("DragStart: item1"), "dragStart");
		assert.ok(log.includes("DragEnd: item1"), "dragEnd");
		assert.ok(log.includes("Span changed: item1 -> 2x1"), "span");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a scenario change logs the properties it set",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = stubController(this, {});

		controller.onScenarioPresetChange({
			getParameter: () => ({ getKey: () => "pegboard" }),
		} as unknown as Select$ChangeEvent);

		assert.ok(
			(playground.getProperty("/eventLog") as string).includes(
				'Scenario pegboard set: columns=4, rows=3, cellWidth="8rem"',
			),
			"Logged with the patched values",
		);
		controller.destroy();
	},
);

QUnit.test(
	"a span that overlaps or leaves the grid is refused with an error on the steppers",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: any span was applied, stacking Item 1 under its neighbors.
		const item = new BasicCellGridItem({ key: "a", column: 1, row: 1 });
		const neighbor = new BasicCellGridItem({ key: "b", column: 2, row: 1 });
		const grid = new BasicCellGrid({ columns: 3, rows: 2, items: [item, neighbor] });
		const { controller, playground } = stubController(
			this,
			{ activePreset: "default", selectedItemKey: "a", selectedItemRowSpan: 1 },
			{ demoBasicCellGrid: grid },
		);
		const span = (columnSpan: number, rowSpan = 1) => {
			playground.setData(
				{ selectedItemColumnSpan: columnSpan, selectedItemRowSpan: rowSpan },
				true,
			);
			controller.onSelectedItemSpanChange();
			return [item.getColumnSpan(), playground.getProperty("/spanValueState")];
		};

		assert.deepEqual(span(2), [1, "Error"], "Overlap refused");
		assert.ok(
			(playground.getProperty("/spanValueStateText") as string).includes("overlaps b"),
			"Error names the neighbor",
		);
		assert.deepEqual(span(1, 3), [1, "Error"], "Off the grid refused");
		assert.deepEqual(span(1, 2), [1, "None"], "A free span applies and clears the error");
		assert.strictEqual(item.getRowSpan(), 2, "Row span applied");

		span(2);
		controller.onDeselectItem();
		assert.deepEqual(
			[
				playground.getProperty("/selectedItemColumnSpan"),
				playground.getProperty("/spanValueState"),
			],
			[1, "None"],
			"Deselect resets the steppers and their error",
		);
		grid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisBasicCellGrid - drop handling");

QUnit.test(
	"dropRequested is vetoed only for a reserved cell and only when the flag is on",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = stubController(this, { vetoDrops: true });
		const request = (col: number, row: number) => {
			const preventDefault = this.spy();
			const parameters: Record<string, unknown> = {
				action: "Move",
				targetColumn: col,
				targetRow: row,
			};
			controller.onDropRequested({
				getParameter: (name: string) => parameters[name],
				preventDefault,
			} as unknown as BasicCellGrid$DropRequestedEvent);
			return preventDefault.callCount;
		};

		assert.strictEqual(request(3, 3), 1, "Reserved cell vetoed");
		assert.strictEqual(request(4, 3), 1, "Second reserved cell vetoed");
		assert.strictEqual(request(3, 1), 0, "Reserved column, other row untouched");
		assert.strictEqual(request(1, 3), 0, "Reserved row, other column untouched");
		assert.strictEqual(request(1, 1), 0, "Other cell untouched");
		playground.setProperty("/vetoDrops", false);
		assert.strictEqual(request(3, 3), 0, "Flag off: no veto");
		controller.destroy();
	},
);

QUnit.test(
	"a successful drop selects the dragged item and logs its model row",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the bar kept naming the previously pressed tile.
		const dragged = new BasicCellGridItem({ key: "item5", column: 3, row: 2 });
		const basiccellgrid = new JSONModel({ items: [{ key: "item5", column: 3, row: 2 }] });
		const { controller, playground } = stubController(
			this,
			{ selectedItemKey: "item4", selectedItemColumn: 2, selectedItemRow: 2 },
			{},
			{ basiccellgrid },
		);
		const parameters: Record<string, unknown> = {
			result: { success: true },
			draggedItem: dragged,
		};

		controller.onCellDrop({
			getParameter: (name: string) => parameters[name],
		} as unknown as BasicCellGrid$DropEvent);

		assert.strictEqual(
			playground.getProperty("/selectedItemKey"),
			"item5",
			"Dragged item selected",
		);
		assert.strictEqual(playground.getProperty("/selectedItemColumn"), 3, "Its new column");
		assert.ok(
			(playground.getProperty("/eventLog") as string).includes(
				"Model row item5: column=3, row=2",
			),
			"Model row logged",
		);
		dragged.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisBasicCellGrid - playground toggles");

QUnit.test(
	"the Themed toggle sets the demo class on both grids",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const grids = {
			demoBasicCellGrid: new BasicCellGrid(),
			demoBasicCellGridCustom: new BasicCellGrid(),
		};
		const { controller, playground } = stubController(this, { themed: true }, grids);

		controller.onThemedChange();
		assert.ok(grids.demoBasicCellGrid.hasStyleClass("demoBasicCellGridThemed"), "Default grid");
		assert.ok(
			grids.demoBasicCellGridCustom.hasStyleClass("demoBasicCellGridThemed"),
			"Content grid",
		);

		playground.setProperty("/themed", false);
		controller.onThemedChange();
		assert.notOk(
			grids.demoBasicCellGrid.hasStyleClass("demoBasicCellGridThemed"),
			"Removed again",
		);
		Object.values(grids).forEach((grid) => grid.destroy());
		controller.destroy();
	},
);

QUnit.test(
	"the Visible checkbox hides the selected item",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const item = new BasicCellGridItem({ key: "a", column: 1, row: 1 });
		const grid = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
		const { controller } = stubController(
			this,
			{ activePreset: "default", selectedItemKey: "a", selectedItemVisible: false },
			{ demoBasicCellGrid: grid },
		);

		controller.onSelectedItemVisibleChange();

		assert.notOk(item.getVisible(), "Item hidden");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisBasicCellGrid - selection and logging");

QUnit.test(
	"pressing a cell logs it and mirrors the item into the playground model",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const item = new BasicCellGridItem({
			key: "k1",
			title: "Tile",
			column: 2,
			row: 3,
			columnSpan: 2,
			rowSpan: 3,
			movable: false,
			displaceable: false,
			visible: false,
		});
		const { controller, playground } = stubController(this, {
			selectedItemKey: "",
			selectedItemColumn: 0,
			selectedItemRow: 0,
			selectedItemColumnSpan: 1,
			selectedItemRowSpan: 1,
			selectedItemMovable: true,
			selectedItemDisplaceable: true,
			selectedItemVisible: true,
		});
		const parameters: Record<string, unknown> = { column: 2, row: 3, item };

		controller.onCellPress({
			getParameter: (name: string) => parameters[name],
			getSource: () => ({ getKey: () => "g1" }),
		} as never);

		assert.ok(
			(playground.getProperty("/eventLog") as string).includes(
				"Press [g1]: cell (2, 3) - Tile",
			),
			"Press logged",
		);
		assert.deepEqual(
			[
				"Key",
				"Column",
				"Row",
				"ColumnSpan",
				"RowSpan",
				"Movable",
				"Displaceable",
				"Visible",
			].map((name) => playground.getProperty(`/selectedItem${name}`)),
			["k1", 2, 3, 2, 3, false, false, false],
			"Item mirrored",
		);
		item.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"toolbar edits to visible, movable and displaceable are logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const item = new BasicCellGridItem({ key: "a", column: 1, row: 1 });
		const grid = new BasicCellGrid({ columns: 2, rows: 2, items: [item] });
		const { controller, playground } = stubController(
			this,
			{
				activePreset: "default",
				selectedItemKey: "a",
				selectedItemVisible: false,
				selectedItemMovable: false,
				selectedItemDisplaceable: false,
			},
			{ demoBasicCellGrid: grid },
		);

		controller.onSelectedItemVisibleChange();
		controller.onSelectedItemMovableChange();
		controller.onSelectedItemDisplaceableChange();

		const log = playground.getProperty("/eventLog") as string;
		assert.ok(log.includes("Visible changed: a -> false"), "visible");
		assert.ok(log.includes("Movable changed: a -> false"), "movable");
		assert.ok(log.includes("Displaceable changed: a -> false"), "displaceable");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"a failed drop, or a drop without an item, selects nothing",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const dragged = new BasicCellGridItem({ key: "item5", column: 3, row: 2 });
		const { controller, playground } = stubController(this, { selectedItemKey: "item4" });
		const drop = (parameters: Record<string, unknown>) =>
			controller.onCellDrop({
				getParameter: (name: string) => parameters[name],
			} as unknown as BasicCellGrid$DropEvent);

		drop({ result: { success: false }, draggedItem: dragged });
		assert.strictEqual(playground.getProperty("/selectedItemKey"), "item4", "Failed drop");

		drop({ result: { success: true } });
		assert.strictEqual(playground.getProperty("/selectedItemKey"), "item4", "No dragged item");
		dragged.destroy();
		controller.destroy();
	},
);

QUnit.test(
	"the corner-shape select is logged",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, playground } = stubController(this, {});

		controller.onCornerShapeChange({
			getParameter: () => ({ getKey: () => "Square" }),
		} as unknown as Select$ChangeEvent);

		assert.ok(
			(playground.getProperty("/eventLog") as string).includes("Corners changed to: Square"),
			"Logged",
		);
		controller.destroy();
	},
);

QUnit.test(
	"Reset restores the toggle defaults and clears the themed class",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const basiccellgrid = new JSONModel({ items: [] });
		const basicCellGridLayouts = new JSONModel({
			default: {
				columns: 4,
				rows: 3,
				items: [{ key: "original", column: 1, row: 1 }],
			},
		});
		const grids = {
			demoBasicCellGrid: new BasicCellGrid(),
			demoBasicCellGridCustom: new BasicCellGrid(),
		};
		grids.demoBasicCellGrid.addStyleClass("demoBasicCellGridThemed");
		const { controller, playground } = stubController(
			this,
			{
				autoUpdate: false,
				vetoDrops: true,
				themed: true,
				selectedItemVisible: false,
			},
			grids,
			{ basiccellgrid, basicCellGridLayouts },
		);

		controller.onResetLayout();
		assert.strictEqual(
			basiccellgrid.getProperty("/items/0/key"),
			"original",
			"Default available immediately",
		);
		playground.setProperty("/noDropZoneMode", "placeholder");
		controller.onNoDropZonesChange();
		assert.strictEqual(
			basiccellgrid.getProperty("/items").length,
			3,
			"Placeholders extend the reset layout",
		);

		assert.deepEqual(
			["autoUpdate", "vetoDrops", "themed", "selectedItemVisible"].map((name) =>
				playground.getProperty(`/${name}`),
			),
			[true, false, false, true],
			"Defaults restored",
		);
		assert.notOk(
			grids.demoBasicCellGrid.hasStyleClass("demoBasicCellGridThemed"),
			"Class removed",
		);
		Object.values(grids).forEach((grid) => grid.destroy());
		controller.destroy();
	},
);
