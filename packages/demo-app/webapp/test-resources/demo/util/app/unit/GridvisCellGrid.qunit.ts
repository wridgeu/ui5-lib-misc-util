import MessageToast from "sap/m/MessageToast";
import JSONModel from "sap/ui/model/json/JSONModel";
import type { Select$ChangeEvent } from "sap/m/Select";
import CellGrid, { type $CellGridSettings } from "ui5/misc/util/gridvis/cellgrid/CellGrid";
import CellGridItem from "ui5/misc/util/gridvis/cellgrid/CellGridItem";
import type {
	CellGrid$DropEvent,
	CellGrid$ResizeEvent,
} from "ui5/misc/util/gridvis/cellgrid/CellGrid";
import GridvisCellGrid from "demo/util/app/controller/GridvisCellGrid.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisCellGrid";

/** CellGrid declares no typed constructor overloads, unlike its items. */
function createCellGrid(settings: $CellGridSettings): CellGrid {
	return new CellGrid(settings);
}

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
function event<T>(parameters: Record<string, unknown>, source?: unknown): T {
	return {
		getParameter: (name: string) => parameters[name],
		getSource: () => source,
	} as unknown as T;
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
			demoCellGrid: createCellGrid({ columns: 4, rows: 2 }),
			demoCellGridCustom: createCellGrid({ columns: 4, rows: 2, items: [item] }),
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
		const grid = createCellGrid({ columns: 6, rows: 4, items: [item] });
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
			event<CellGrid$ResizeEvent>({ item, newColumnSpan: 3, newRowSpan: 2 }),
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
		const grid = createCellGrid({ columns: 3, rows: 3, items: [selected, dragged] });
		const { controller, playground } = stubController(this, {
			selectedItemKey: "a",
			selectedItemColumn: 1,
			selectedItemRow: 1,
		});

		controller.onCellDrop(
			event<CellGrid$DropEvent>({ result: { success: true }, draggedItem: dragged }, grid),
		);

		assert.strictEqual(playground.getProperty("/selectedItemColumn"), 2, "Column");
		grid.destroy();
		controller.destroy();
	},
);

QUnit.module("GridvisCellGrid - layout presets");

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
			event<Select$ChangeEvent>({ selectedItem: { getKey: () => "sparse" } }),
		);
		cellgrid.setProperty("/items/0/column", 3);

		assert.strictEqual(layouts.getProperty("/sparse/items/0/column"), 1, "Preset unchanged");
		controller.destroy();
	},
);
