import JSONModel from "sap/ui/model/json/JSONModel";
import Log from "sap/base/Log";
import type { ListBase$ItemPressEvent } from "sap/m/ListBase";
import type Select from "sap/m/Select";
import type {
	DynamicGrid$ItemPressEvent,
	DynamicGrid$PlaceholderPressEvent,
} from "ui5/misc/util/spatial/dynamicgrid/DynamicGrid";
import type { PlaygroundItem } from "demo/util/app/model/dynamicGrid";
import GridvisDynamicGrid from "demo/util/app/controller/GridvisDynamicGrid.controller";

const CONTROLLER_NAME = "demo.util.app.controller.GridvisDynamicGrid";

type Item = Pick<PlaygroundItem, "gridX" | "gridY" | "spanX" | "spanY" | "present">;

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
		columns: 5,
		rows: 5,
		stash: [],
		items,
		selectedKeys: [],
		mergeError: "",
		editor: { present: true, fillDirection: "Row", fillScope: "All" },
	});
	sandbox
		.stub(controller, "getView")
		.returns({ getModel: () => model, byId: () => undefined } as never);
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

QUnit.test(
	"pressing the placeholder of a selected absent cell selects the new cell and loads the editor",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: the editor kept the absent cell's values (Present off, old title).
		const { controller, model } = stubController(this, [item(3, 3, false)]);
		controller.onItemPress(pressEvent("3-3"));
		assert.strictEqual(
			model.getProperty("/editor/present"),
			false,
			"Editor shows the absent cell",
		);

		controller.onPlaceholderPress({
			getParameter: () => 3,
		} as unknown as DynamicGrid$PlaceholderPressEvent);

		assert.deepEqual(model.getProperty("/selectedKeys"), ["3-3"], "The new cell is selected");
		assert.strictEqual(model.getProperty("/editor/present"), true, "Editor shows it present");
		assert.strictEqual(model.getProperty("/editor/title"), "new", "Editor shows its title");
		assert.strictEqual(model.getProperty("/editor/fillDirection"), "Row", "And its fill");
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - presets");

QUnit.test(
	"pressing a preset card loads that preset",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, [item(1, 1)]);
		model.setProperty("/selectedKeys", ["1-1"]);
		const preset = { name: "P", hint: "H", cols: 3, rows: 2, items: [item(1, 1), item(2, 1)] };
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
		assert.strictEqual(
			model.getProperty("/loadedPreset"),
			"P",
			"The loaded preset is recorded",
		);
		assert.strictEqual(model.getProperty("/loadedHint"), "H", "Its hint is recorded");
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - merging");

QUnit.test(
	"a merge round trip preserves pre-existing gaps and their fill rules",
	function (this: sinon.SinonSandbox, assert) {
		const gap = { ...item(2, 1, false), fillDirection: "Row", fillScope: "Neighbors" };
		const cells = [item(1, 1), gap, item(3, 1)];
		const { controller, model } = stubController(this, cells);
		model.setProperty("/selectedKeys", ["1-1", "3-1"]);
		controller.onMerge();
		assert.strictEqual(model.getProperty("/items/0/spanX"), 3, "the anchor covers the gap");
		controller.onUnmerge();
		assert.deepEqual(
			model.getProperty("/items"),
			cells,
			"including the original fill rule and the absorbed cell",
		);
		controller.destroy();
	},
);

QUnit.test(
	"unmerging a merge that absorbed an earlier merge restores 1x1 cells",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: an absorbed anchor kept its span, so the unmerge made
		// it present again as a 2x2 item overlapping its neighbours.
		const items: Item[] = [];
		for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) items.push(item(x, y));
		const { controller, model } = stubController(this, items);

		model.setProperty("/selectedKeys", ["2-2", "3-2", "2-3", "3-3"]);
		controller.onMerge();
		assert.strictEqual(model.getProperty("/mergeError"), "", "The first merge is accepted");
		model.setProperty("/selectedKeys", ["1-1", "2-1", "3-1", "1-2", "1-3", "2-2"]);
		controller.onMerge();
		assert.strictEqual(model.getProperty("/mergeError"), "", "The second merge is accepted");
		controller.onUnmerge();

		const oversized = (model.getProperty("/items") as Item[])
			.filter((it) => it.spanX !== 1 || it.spanY !== 1 || !it.present)
			.map((it) => `${it.gridX}-${it.gridY}`);
		assert.deepEqual(oversized, [], "Every cell is a present 1x1 item again");
		controller.destroy();
	},
);

QUnit.test(
	"a merge moves focus to the merged cell",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: Merge disables itself, so focus fell through to the Title input.
		const { controller, model } = stubController(this, grid());
		const focus = this.spy();
		this.stub(controller, "byId").returns({
			getItems: () => [
				{ getKey: () => "1-1", focus },
				{ getKey: () => "2-1", focus: () => assert.ok(false, "wrong cell focused") },
			],
		} as never);

		model.setProperty("/selectedKeys", ["1-1", "2-1"]);
		controller.onMerge();

		assert.strictEqual(focus.callCount, 1, "The anchor cell is focused");
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - preset loading");

/** Runs `onInit` against a manifest-style presets model and returns the page model. */
async function initWithPresets(
	sandbox: sinon.SinonSandbox,
	presets: JSONModel,
	beforeLoaded?: (controller: GridvisDynamicGrid) => void,
	isDestroyed: () => boolean = () => false,
): Promise<JSONModel> {
	const controller = new GridvisDynamicGrid(CONTROLLER_NAME);
	let model: JSONModel | undefined;
	sandbox.stub(controller, "getView").returns({
		isDestroyed,
		getModel: () => model,
		setModel: (m: JSONModel) => {
			model = m;
		},
	} as never);
	sandbox.stub(controller, "getOwnerComponent").returns({ getModel: () => presets } as never);
	controller.onInit();
	beforeLoaded?.(controller);
	await presets.dataLoaded();
	await Promise.resolve();
	controller.destroy();
	return model!;
}

QUnit.test(
	"late presets leave an edited or destroyed grid alone",
	async function (this: sinon.SinonSandbox, assert) {
		const presets = new JSONModel({
			presets: [{ name: "Late", cols: 2, rows: 1, items: [item(1, 1)] }],
		});
		const edited = await initWithPresets(this, presets, (c) => c.onReset());
		assert.strictEqual(edited.getProperty("/items").length, 25, "the user's reset wins");
		assert.strictEqual(
			edited.getProperty("/presets/0/name"),
			"Late",
			"cards are still offered",
		);
		const destroyed = await initWithPresets(this, presets, undefined, () => true);
		assert.deepEqual(destroyed.getProperty("/presets"), [], "no late update after teardown");
	},
);

QUnit.test(
	"the presets model's presets are installed and the first one is applied",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const presets = new JSONModel({
			presets: [
				{
					name: "A",
					category: "c",
					critical: false,
					cols: 3,
					rows: 2,
					hint: "",
					items: [item(1, 1)],
				},
				{
					name: "B",
					category: "c",
					critical: false,
					cols: 4,
					rows: 4,
					hint: "",
					items: [],
				},
			],
		});

		const model = await initWithPresets(this, presets);

		const installed = model.getProperty("/presets") as Array<{
			name: string;
			thumbnailHtml?: string;
		}>;
		assert.deepEqual(
			installed.map((p) => p.name),
			["A", "B"],
			"Both presets are installed",
		);
		assert.ok(
			installed.every((p) => p.thumbnailHtml),
			"Each preset carries a thumbnail",
		);
		assert.strictEqual(model.getProperty("/columns"), 3, "The first preset's columns apply");
		assert.deepEqual(
			(model.getProperty("/items") as Item[]).map((it) => `${it.gridX}-${it.gridY}`),
			["1-1"],
			"The first preset's items apply",
		);
	},
);

QUnit.test(
	"a presets model that failed to load leaves the playground empty",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		// JSONModel logs the failed request itself; dataLoaded() still resolves.
		this.stub(Log, "error");
		const presets = new JSONModel(
			sap.ui.require.toUrl("demo/util/app/model/missing-presets.json"),
		);

		const model = await initWithPresets(this, presets);

		assert.deepEqual(model.getProperty("/presets"), [], "No presets are installed");
		assert.deepEqual(model.getProperty("/items"), [], "No items are installed");
	},
);

function grid(): Array<Item & Record<string, unknown>> {
	const items: Array<Item & Record<string, unknown>> = [];
	for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) items.push(item(x, y));
	return items;
}

function pressEvent(
	key: string,
	browserEvent: Record<string, boolean> = {},
): DynamicGrid$ItemPressEvent {
	return {
		getParameter: (name: string) =>
			name === "item"
				? { getKey: () => key }
				: name === "browserEvent"
					? browserEvent
					: undefined,
	} as unknown as DynamicGrid$ItemPressEvent;
}

function byKey(model: JSONModel, key: string): Item & Record<string, unknown> {
	return (model.getProperty("/items") as Array<Item & Record<string, unknown>>).find(
		(it) => `${it.gridX}-${it.gridY}` === key,
	)!;
}

QUnit.module("GridvisDynamicGrid - shrinking and growing");

QUnit.test(
	"cells clipped by a smaller grid return with their span when it grows",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const items = grid();
		items.find((it) => it.gridX === 4 && it.gridY === 1)!.spanX = 2;
		const { controller, model } = stubController(this, items);

		model.setProperty("/columns", 3);
		controller.onDimChange();
		assert.strictEqual(
			(model.getProperty("/items") as Item[]).some((it) => it.gridX > 3),
			false,
			"Shrinking removes the cells from the grid",
		);
		model.setProperty("/columns", 5);
		controller.onDimChange();

		assert.strictEqual(
			byKey(model, "4-1").spanX,
			2,
			"The cell at column 4 is back with its span",
		);
		assert.strictEqual(
			(model.getProperty("/items") as Item[]).length,
			25,
			"All cells are back",
		);
		controller.destroy();
	},
);

QUnit.test(
	"partly clipped spans return on each axis and preserve edits made while small",
	function (this: sinon.SinonSandbox, assert) {
		const anchor = { ...item(3, 3), spanX: 3, spanY: 3 };
		const { controller, model } = stubController(this, [anchor]);
		const resize = (columns: number, rows: number) => {
			model.setProperty("/columns", columns);
			model.setProperty("/rows", rows);
			controller.onDimChange();
			const { spanX, spanY } = byKey(model, "3-3");
			return [spanX, spanY];
		};
		assert.deepEqual(resize(3, 4), [1, 2]);
		byKey(model, "3-3").title = "edited";
		assert.deepEqual(resize(4, 3), [2, 1]);
		assert.deepEqual(resize(5, 5), [3, 3]);
		assert.strictEqual(byKey(model, "3-3").title, "edited");
		assert.strictEqual(
			(model.getProperty("/items") as Item[]).length,
			17,
			"No extra placeholders under the span",
		);
		controller.destroy();
	},
);

QUnit.test(
	"splitting a clipped merge also restores its cells outside the current grid",
	function (this: sinon.SinonSandbox, assert) {
		const { controller, model } = stubController(this, [item(1, 1), item(2, 1), item(3, 1)]);
		model.setProperty("/selectedKeys", ["1-1", "2-1", "3-1"]);
		controller.onMerge();
		model.setProperty("/columns", 2);
		controller.onDimChange();
		model.setProperty("/selectedKeys", ["1-1"]);
		controller.onUnmerge();
		model.setProperty("/columns", 3);
		controller.onDimChange();
		assert.strictEqual(byKey(model, "1-1").spanX, 1, "The old span is gone");
		assert.ok(byKey(model, "3-1").present, "The hidden item has been restored");
		controller.destroy();
	},
);

QUnit.test(
	"a new merge replaces the clipped footprint and releases its hidden cells",
	function (this: sinon.SinonSandbox, assert) {
		const { controller, model } = stubController(this, [
			item(1, 1),
			item(2, 1),
			item(3, 1),
			item(1, 2),
			item(2, 2),
		]);
		model.setProperty("/selectedKeys", ["1-1", "2-1", "3-1"]);
		controller.onMerge();
		model.setProperty("/columns", 2);
		controller.onDimChange();
		model.setProperty("/selectedKeys", ["1-1", "1-2", "2-2"]);
		controller.onMerge();
		model.setProperty("/columns", 3);
		controller.onDimChange();
		const anchor = byKey(model, "1-1");
		assert.deepEqual([anchor.spanX, anchor.spanY], [2, 2], "Latest merge kept");
		assert.ok(byKey(model, "3-1").present, "The old merge releases the hidden cell");
		controller.destroy();
	},
);

QUnit.test(
	"a restored span is re-clipped when the grid only grows partway",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const items = grid();
		items.find((it) => it.gridX === 4 && it.gridY === 1)!.spanX = 2;
		const { controller, model } = stubController(this, items);

		model.setProperty("/columns", 3);
		controller.onDimChange();
		model.setProperty("/columns", 4);
		controller.onDimChange();

		assert.strictEqual(byKey(model, "4-1").spanX, 1, "The span stops at the new edge");
		model.setProperty("/columns", 5);
		controller.onDimChange();
		assert.strictEqual(byKey(model, "5-1").gridX, 5, "Column 5 still returns from the stash");
		controller.destroy();
	},
);

QUnit.test(
	"onReset clears /stash so growing the grid does not resurrect stashed items",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, grid());
		model.setProperty("/columns", 3);
		controller.onDimChange();
		assert.ok((model.getProperty("/stash") as Item[]).length > 0, "stash populated on shrink");

		controller.onReset();
		assert.deepEqual(model.getProperty("/stash"), [], "onReset clears /stash");

		model.setProperty("/columns", 6);
		controller.onDimChange();
		assert.strictEqual(
			(model.getProperty("/items") as Item[]).some((it) => it.present),
			false,
			"no stale stashed items resurrected",
		);
		controller.destroy();
	},
);

QUnit.test(
	"Clear grid seeds every position with an absent None item, so placeholders add one cell each",
	function (this: sinon.SinonSandbox, assert: Assert) {
		// Regression: an empty item list made every position a missing (Row-fill)
		// position, so the first added cell swallowed its whole row.
		const { controller, model } = stubController(this, grid());

		controller.onReset();

		const items = model.getProperty("/items") as Array<Item & Record<string, unknown>>;
		assert.strictEqual(items.length, 25, "One item per position of the 5 x 5 grid");
		assert.ok(
			items.every((it) => !it.present && it.fillDirection === "None"),
			"All absent with fillDirection None",
		);
		controller.onPlaceholderPress({
			getParameter: (name: string) => (name === "gridX" ? 2 : 1),
		} as unknown as DynamicGrid$PlaceholderPressEvent);
		const after = model.getProperty("/items") as Item[];
		assert.strictEqual(after.length, 25, "The press replaces the absent item");
		assert.strictEqual(after.filter((it) => it.present).length, 1, "One present cell");
		controller.destroy();
	},
);

QUnit.test(
	"growing the grid seeds the new positions with absent None items",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, grid());

		model.setProperty("/columns", 6);
		model.setProperty("/rows", 6);
		controller.onDimChange();

		const added = (model.getProperty("/items") as Array<Item & Record<string, unknown>>).filter(
			(it) => it.gridX === 6 || it.gridY === 6,
		);
		assert.strictEqual(added.length, 11, "Column 6 and row 6 are seeded");
		assert.ok(
			added.every((it) => !it.present && it.fillDirection === "None"),
			"Seeded items are absent with fillDirection None",
		);
		controller.destroy();
	},
);

QUnit.test(
	"growing the grid does not seed positions covered by a span",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const items = grid().filter((it) => !(it.gridX === 5 && it.gridY === 1));
		items.find((it) => it.gridX === 4 && it.gridY === 1)!.spanX = 3;
		const { controller, model } = stubController(this, items);
		model.setProperty("/columns", 3);
		controller.onDimChange();

		model.setProperty("/columns", 6);
		controller.onDimChange();

		const row1 = (model.getProperty("/items") as Item[]).filter((it) => it.gridY === 1);
		assert.deepEqual(
			row1.map((it) => it.gridX).toSorted(),
			[1, 2, 3, 4],
			"Columns 5 and 6 of row 1 stay covered by the restored span",
		);
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - selection");

QUnit.test(
	"Ctrl and Cmd add to the selection like Shift",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, grid());

		controller.onItemPress(pressEvent("1-1"));
		controller.onItemPress(pressEvent("2-1", { ctrlKey: true }));
		controller.onItemPress(pressEvent("3-1", { metaKey: true }));
		assert.deepEqual(
			model.getProperty("/selectedKeys"),
			["1-1", "2-1", "3-1"],
			"Modifiers add",
		);

		controller.onItemPress(pressEvent("4-1"));
		assert.deepEqual(model.getProperty("/selectedKeys"), ["4-1"], "A plain press replaces");
		controller.destroy();
	},
);

QUnit.test(
	"Unmerge applies only to a selected cell that spans more than one",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const items = grid();
		items.find((it) => it.gridX === 1 && it.gridY === 1)!.spanX = 2;
		const { controller, model } = stubController(this, items);

		controller.onItemPress(pressEvent("1-1"));
		assert.strictEqual(model.getProperty("/editor/canUnmerge"), true, "A 2x1 cell can unmerge");
		controller.onItemPress(pressEvent("3-3"));
		assert.strictEqual(model.getProperty("/editor/canUnmerge"), false, "A 1x1 cell cannot");
		controller.destroy();
	},
);

QUnit.test(
	"the merge error names the blocking cell by title, not by key",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const items = grid();
		items.find((it) => it.gridX === 2 && it.gridY === 1)!.title = "C-02";
		const { controller, model } = stubController(this, items);

		model.setProperty("/selectedKeys", ["1-1", "3-1"]);
		controller.onMerge();

		assert.strictEqual(model.getProperty("/mergeError"), "C-02 (2,1)", "Title and position");
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - editing title and state");

QUnit.test(
	"title and state changes hit only the selected cells",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, grid());
		controller.onItemPress(pressEvent("2-2"));

		controller.onTitleChange({ getParameter: () => "Renamed" } as never);
		controller.onStateChange({
			getParameter: () => ({ getKey: () => "error" }) as unknown as Select,
		} as never);

		const changed = (
			model.getProperty("/items") as Array<Item & Record<string, string>>
		).filter((it) => it.title === "Renamed" || it.state === "error");
		assert.deepEqual(
			changed.map((it) => `${it.gridX}-${it.gridY}`),
			["2-2"],
			"Only the selected cell changed",
		);
		assert.strictEqual(byKey(model, "2-2").title, "Renamed", "Title applied");
		assert.strictEqual(byKey(model, "2-2").state, "error", "State applied");
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - mutation gaps");

QUnit.test(
	"onInit starts without placeholder accent or invalid-input notice",
	async function (this: sinon.SinonSandbox, assert: Assert) {
		const model = await initWithPresets(this, new JSONModel({ presets: [] }));

		assert.strictEqual(model.getProperty("/placeholderAccent"), false, "No accent");
		assert.strictEqual(model.getProperty("/invalidShown"), false, "No invalid notice");
	},
);

QUnit.test(
	"Reset clears the selection, the editor and the invalid-input notice",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, grid());
		model.setProperty("/selectedKeys", ["1-1"]);
		model.setProperty("/invalidShown", true);
		model.setProperty("/editor/present", false);
		model.setProperty("/editor/canUnmerge", true);

		controller.onReset();

		assert.deepEqual(model.getProperty("/selectedKeys"), [], "Selection cleared");
		assert.strictEqual(model.getProperty("/invalidShown"), false, "Notice cleared");
		assert.strictEqual(model.getProperty("/editor/present"), true, "Editor present again");
		assert.strictEqual(model.getProperty("/editor/canUnmerge"), false, "Unmerge off");
		controller.destroy();
	},
);

QUnit.test(
	"loading a preset clears the invalid-input notice",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, []);
		model.setProperty("/invalidShown", true);
		const preset = { name: "P", hint: "H", cols: 3, rows: 2, items: [item(1, 1)] };
		const listItem = { getBindingContext: () => ({ getObject: () => preset }) };

		controller.onPresetPress({
			getParameter: () => listItem,
		} as unknown as ListBase$ItemPressEvent);

		assert.strictEqual(model.getProperty("/invalidShown"), false, "Notice cleared");
		controller.destroy();
	},
);

QUnit.test(
	"resizing the grid clears the selection",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, grid());
		model.setProperty("/selectedKeys", ["1-1"]);

		controller.onDimChange();

		assert.deepEqual(model.getProperty("/selectedKeys"), [], "Selection cleared");
		controller.destroy();
	},
);

QUnit.test("Shift adds to the selection", function (this: sinon.SinonSandbox, assert: Assert) {
	const { controller, model } = stubController(this, grid());

	controller.onItemPress(pressEvent("1-1"));
	controller.onItemPress(pressEvent("2-1", { shiftKey: true }));

	assert.deepEqual(model.getProperty("/selectedKeys"), ["1-1", "2-1"], "Shift adds");
	controller.destroy();
});

QUnit.test(
	"editing a selected cell refreshes the selection labels",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, grid());
		controller.onItemPress(pressEvent("2-2"));
		assert.deepEqual(model.getProperty("/selectedLabels"), ["2-2 (2,2)"], "Before the edit");

		controller.onTitleChange({ getParameter: () => "Renamed" } as never);

		assert.deepEqual(model.getProperty("/selectedLabels"), ["Renamed (2,2)"], "After the edit");
		controller.destroy();
	},
);

QUnit.test(
	"a category header uses the i18n text and falls back to the raw key",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this, []);
		const texts: Record<string, string | null> = { "dynamicgrid.category.known": "Known text" };
		this.stub(controller, "getOwnerComponent").returns({
			getModel: () => ({ getProperty: (path: string) => texts[path] ?? null }),
		} as never);
		const group = (category: string) =>
			controller.categoryGroup({ getProperty: () => category });

		assert.deepEqual(group("known"), { key: "known", text: "Known text" }, "Translated");
		assert.deepEqual(group("other"), { key: "other", text: "other" }, "Raw key fallback");
		controller.destroy();
	},
);

QUnit.test(
	"invalid input appends an out-of-range and an overlapping item and shows the notice",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller, model } = stubController(this, [item(1, 1)]);

		controller.onInvalidInput();

		const items = model.getProperty("/items") as Array<Item & Record<string, unknown>>;
		assert.deepEqual(
			items.map((it) => `${it.title}@${it.gridX}-${it.gridY}:${it.present}`),
			["1-1@1-1:true", "outside@6-1:true", "overlap@1-1:true"],
			"Original, out-of-range and overlapping items",
		);
		assert.strictEqual(model.getProperty("/invalidShown"), true, "Notice shown");
		controller.destroy();
	},
);

QUnit.test(
	"the high-contrast switch toggles the focus class on the grid panel",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const { controller } = stubController(this, []);
		const toggled: Array<[string, boolean]> = [];
		this.stub(controller, "byId").returns({
			toggleStyleClass: (cls: string, on: boolean) => toggled.push([cls, on]),
		} as never);

		controller.onHighContrastChange({ getParameter: () => true } as never);
		controller.onHighContrastChange({ getParameter: () => false } as never);

		assert.deepEqual(
			toggled,
			[
				["demoHighContrastFocus", true],
				["demoHighContrastFocus", false],
			],
			"On, then off",
		);
		controller.destroy();
	},
);

QUnit.module("GridvisDynamicGrid - merge validation");

QUnit.test(
	"onMerge rejects an unselected multi-span item whose span overlaps the bounding rect",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const items = grid();
		// (1,1) spans (1,1)-(2,1): origin is outside [2..3]x[1..2], but its tail overlaps (2,1).
		items.find((it) => it.gridX === 1 && it.gridY === 1)!.spanX = 2;
		items.find((it) => it.gridX === 2 && it.gridY === 1)!.present = false;
		const { controller, model } = stubController(this, items);

		model.setProperty("/selectedKeys", ["3-1", "2-2", "3-2"]);
		controller.onMerge();

		assert.strictEqual(
			model.getProperty("/mergeError"),
			"1-1 (1,1)",
			"unselected multi-span item overlapping the bounding box is flagged",
		);
		assert.strictEqual(byKey(model, "1-1").spanX, 2, "unselected multi-span item untouched");
		assert.strictEqual(byKey(model, "2-1").present, false, "absent slot was not resurrected");
		controller.destroy();
	},
);

QUnit.test(
	"onMerge rejects and reports /mergeError when the top-left anchor is absent or missing",
	function (this: sinon.SinonSandbox, assert: Assert) {
		const items = grid();
		items.find((it) => it.gridX === 1 && it.gridY === 1)!.present = false;
		const { controller, model } = stubController(this, items);

		// Bounding box is [1..2]x[1..2], but (1,1) is absent and unselected.
		model.setProperty("/selectedKeys", ["2-1", "1-2", "2-2"]);
		controller.onMerge();

		assert.strictEqual(
			model.getProperty("/mergeError"),
			"1-1 (1,1)",
			"absent top-left anchor reports /mergeError",
		);
		assert.strictEqual(byKey(model, "1-1").present, false, "absent anchor is not resurrected");

		// Also when no item exists at (minX, minY) at all.
		const sparse = [item(2, 1), item(1, 2), item(2, 2)];
		const second = stubController(this, sparse);
		second.model.setProperty("/selectedKeys", ["2-1", "1-2", "2-2"]);
		second.controller.onMerge();
		assert.strictEqual(
			second.model.getProperty("/mergeError"),
			"(1, 1)",
			"missing top-left anchor reports coordinate in /mergeError",
		);
		controller.destroy();
		second.controller.destroy();
	},
);
