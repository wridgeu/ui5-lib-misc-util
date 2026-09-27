import JSONModel from "sap/ui/model/json/JSONModel";
import type Event from "sap/ui/base/Event";
import type { ListBase$ItemPressEvent } from "sap/m/ListBase";
import type { DynamicGrid$PlaceholderPressEvent } from "ui5/misc/util/gridvis/dynamicgrid/DynamicGrid";
import GridvisDynamicGrid from "demo/util/app/controller/GridvisDynamicGrid.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisDynamicGrid";

type Item = { gridX: number; gridY: number; spanX: number; spanY: number; present: boolean };

function item(gridX: number, gridY: number, present = true): Item & Record<string, unknown> {
	return {
		gridX,
		gridY,
		spanX: 1,
		spanY: 1,
		present,
		fillDirection: present ? "Row" : "None",
		fillScope: "All",
		title: `${gridX}-${gridY}`,
		subtitle: "",
		state: "default",
	};
}

/** A controller over its default model; `onInit` is not run, so no presets load. */
function stubController(
	sandbox: sinon.SinonSandbox,
	items: Item[],
): { controller: GridvisDynamicGrid; model: JSONModel } {
	const controller = new GridvisDynamicGrid(CONTROLLER_NAME);
	const model = new JSONModel({
		items,
		selectedKeys: [],
		selectedKeysDisplay: "",
		mergeError: "",
		editor: { present: true, fillDirection: "Row", fillScope: "All" },
	});
	sandbox.stub(controller, "getView").returns({ getModel: () => model } as never);
	return { controller, model };
}

QUnit.module("GridvisDynamicGrid - placeholders");

QUnit.test(
	"pressing a placeholder twice leaves one item on that cell",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: each press appended an item, so the cell ended up with
		// an absent item plus present duplicates, and the grid skipped all
		// but one with a 'Phase 0: skipping present item' warning.
		const { controller, model } = stubController(this, [item(3, 3, false)]);
		const press = {
			getParameter: () => 3,
		} as unknown as DynamicGrid$PlaceholderPressEvent;

		controller.onPlaceholderPress(press);
		controller.onPlaceholderPress(press);

		const items = model.getProperty("/items") as Item[];
		assert.strictEqual(items.length, 1, "One item");
		assert.strictEqual(items[0]!.present, true, "It is present");
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - presets");

QUnit.test(
	"pressing a preset card loads that preset",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, [item(1, 1)]);
		model.setProperty("/selectedKeys", ["1-1"]);
		const preset = { cols: 3, rows: 2, items: [item(1, 1), item(2, 1)] };
		const listItem = { getBindingContext: () => ({ getObject: () => preset }) };
		const press = {
			getParameter: (name: string) => (name === "listItem" ? listItem : undefined),
		} as unknown as ListBase$ItemPressEvent;

		controller.onPresetPress(press);

		assert.strictEqual(model.getProperty("/columns"), 3, "Columns come from the preset");
		assert.deepEqual(
			(model.getProperty("/items") as Item[]).map((it) => `${it.gridX}-${it.gridY}`),
			["1-1", "2-1"],
			"Items come from the preset",
		);
		assert.deepEqual(model.getProperty("/selectedKeys"), [], "The selection is cleared");
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - merging");

QUnit.test(
	"unmerging a merge that absorbed an earlier merge restores 1x1 cells",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: an absorbed anchor kept its span, so the unmerge made
		// it present again as a 2x2 item overlapping its neighbours.
		const items: Item[] = [];
		for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) items.push(item(x, y));
		const { controller, model } = stubController(this, items);
		const noEvent = null as unknown as Event;

		model.setProperty("/selectedKeys", ["2-2", "3-2", "2-3", "3-3"]);
		controller.onMerge(noEvent);
		assert.strictEqual(model.getProperty("/mergeError"), "", "The first merge is accepted");
		model.setProperty("/selectedKeys", ["1-1", "2-1", "3-1", "1-2", "1-3", "2-2"]);
		controller.onMerge(noEvent);
		assert.strictEqual(model.getProperty("/mergeError"), "", "The second merge is accepted");
		controller.onUnmerge(noEvent);

		const oversized = (model.getProperty("/items") as Item[])
			.filter((it) => it.spanX !== 1 || it.spanY !== 1 || !it.present)
			.map((it) => `${it.gridX}-${it.gridY}`);
		assert.deepEqual(oversized, [], "Every cell is a present 1x1 item again");
		controller.destroy();
	},
);
