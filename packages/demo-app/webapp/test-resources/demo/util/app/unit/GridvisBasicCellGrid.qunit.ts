import JSONModel from "sap/ui/model/json/JSONModel";
import BasicCellGrid from "ui5/misc/util/gridvis/basiccellgrid/BasicCellGrid";
import BasicCellGridItem from "ui5/misc/util/gridvis/basiccellgrid/BasicCellGridItem";
import type { BasicCellGrid$DropEvent } from "ui5/misc/util/gridvis/basiccellgrid/BasicCellGrid";
import GridvisBasicCellGrid from "demo/util/app/controller/GridvisBasicCellGrid.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisBasicCellGrid";

/** A controller over a playground model and unrendered grids; `onInit` is not run. */
function stubController(
	sandbox: sinon.SinonSandbox,
	playground: Record<string, unknown>,
	grids: Record<string, BasicCellGrid> = {},
): { controller: GridvisBasicCellGrid; playground: JSONModel } {
	const controller = new GridvisBasicCellGrid(CONTROLLER_NAME);
	const model = new JSONModel({ eventLog: "", ...playground });
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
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
	"a swap that displaces the selected item updates the toolbar position",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: only a drag of the selected item itself updated the
		// toolbar position.
		const selected = new BasicCellGridItem({ key: "item4", column: 2, row: 2 });
		const dragged = new BasicCellGridItem({ key: "item5", column: 1, row: 2 });
		const grid = new BasicCellGrid({ columns: 3, rows: 3, items: [selected, dragged] });
		const { controller, playground } = stubController(this, {
			selectedItemKey: "item4",
			selectedItemColumn: 1,
			selectedItemRow: 2,
		});
		const parameters: Record<string, unknown> = {
			result: { success: true },
			draggedItem: dragged,
		};

		controller.onCellDrop({
			getParameter: (name: string) => parameters[name],
			getSource: () => grid,
		} as unknown as BasicCellGrid$DropEvent);

		assert.strictEqual(playground.getProperty("/selectedItemColumn"), 2, "Column");
		grid.destroy();
		controller.destroy();
	},
);
