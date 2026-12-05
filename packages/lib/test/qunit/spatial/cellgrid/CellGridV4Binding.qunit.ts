// V4 binding round-trip coverage for CellGrid. The lib QUnit harness
// has no V4 mock server, so a JSONModel stands in for ODataModel on the same
// binding contract: TwoWay property bindings on column/row plus an aggregation
// binding on items. The point of these tests is the binding wiring itself,
// that CellGrid's internal position writes propagate back through TwoWay
// bindings, and that a vetoing dropRequested handler leaves the model untouched.
//
// The fixture mirrors the V4 EWM mockserver shape: HandlingUnitItem rows carry
// only domain fields, while spatial coordinates live on a sibling
// HandlingUnitItemLayoutPosition entity reached through the _LayoutPosition
// navigation. JSONModel embeds the navigated object inline so the same property
// paths used in the demo view (`_LayoutPosition/Column` etc.) resolve.
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import JSONModel from "sap/ui/model/json/JSONModel";
import CellGrid, {
	type $CellGridSettings,
	type CellGridDragResult,
	type DisplacementPlacement,
} from "ui5/misc/util/spatial/cellgrid/CellGrid";
import CellGridItem, {
	type $CellGridItemSettings,
} from "ui5/misc/util/spatial/cellgrid/CellGridItem";

interface UpdatePositionsInternals {
	_updateItemPositions(
		draggedItem: CellGridItem,
		targetCol: number,
		targetRow: number,
		displacedPlacements: DisplacementPlacement[],
	): void;
}

interface LayoutPositionFixture {
	Column: number;
	Row: number;
	ColumnSpan: number;
	RowSpan: number;
}

interface HuItemFixture {
	HandlingUnitNestedExternalID: string;
	_LayoutPosition: LayoutPositionFixture;
}

function makeModel(rows: HuItemFixture[]): JSONModel {
	return new JSONModel({ HandlingUnitItem: rows });
}

function makeRow(
	id: string,
	column: number,
	row: number,
	columnSpan = 1,
	rowSpan = 1,
): HuItemFixture {
	return {
		HandlingUnitNestedExternalID: id,
		_LayoutPosition: {
			Column: column,
			Row: row,
			ColumnSpan: columnSpan,
			RowSpan: rowSpan,
		},
	};
}

function bindV4(model: JSONModel, settings?: $CellGridSettings): CellGrid {
	const cellGrid = new CellGrid({
		columns: 4,
		rows: 4,
		dragDropEnabled: true,
		swapMode: "Single",
		autoUpdate: true,
		...settings,
	});
	cellGrid.setModel(model);
	const templateSettings: $CellGridItemSettings = {
		key: { path: "HandlingUnitNestedExternalID" },
		column: { path: "_LayoutPosition/Column", mode: "TwoWay" },
		row: { path: "_LayoutPosition/Row", mode: "TwoWay" },
		columnSpan: { path: "_LayoutPosition/ColumnSpan", mode: "TwoWay" },
		rowSpan: { path: "_LayoutPosition/RowSpan", mode: "TwoWay" },
	};
	cellGrid.bindAggregation("items", {
		path: "/HandlingUnitItem",
		template: new CellGridItem(templateSettings),
		templateShareable: false,
	});
	return cellGrid;
}

async function keyboardDropRight(item: CellGridItem): Promise<void> {
	for (const key of [" ", "ArrowRight", " "]) {
		const dom = item.getDomRef() as HTMLElement;
		dom.focus();
		await nextUIUpdate();
		dom.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
		await nextUIUpdate();
	}
}

// ============================================================
// Module: aggregation binding
// ============================================================
QUnit.module("CellGrid V4 binding - aggregation");

QUnit.test("items aggregation populates from a JSONModel array", (assert: Assert) => {
	const model = makeModel([
		makeRow("HU-1000001", 1, 1),
		makeRow("HU-1000002", 2, 1, 2, 1),
		makeRow("HU-1000003", 1, 2),
	]);
	const cellGrid = bindV4(model);

	const items = cellGrid.getItems();
	assert.strictEqual(items.length, 3, "Three items materialised from the model");
	assert.strictEqual(items[0].getKey(), "HU-1000001", "First item key");
	assert.strictEqual(items[1].getColumn(), 2, "Second item column");
	assert.strictEqual(items[1].getColumnSpan(), 2, "Second item columnSpan");
	assert.strictEqual(items[2].getRow(), 2, "Third item row");

	cellGrid.destroy();
	model.destroy();
});

QUnit.test("model array changes flow through to the items aggregation", (assert: Assert) => {
	const model = makeModel([makeRow("HU-A", 1, 1)]);
	const cellGrid = bindV4(model);
	assert.strictEqual(cellGrid.getItems().length, 1, "Initial single row");

	model.setProperty("/HandlingUnitItem", [makeRow("HU-A", 1, 1), makeRow("HU-B", 2, 1)]);
	const items = cellGrid.getItems();
	assert.strictEqual(items.length, 2, "Aggregation re-bound to two rows");
	assert.strictEqual(items[1].getKey(), "HU-B", "Second row key");

	cellGrid.destroy();
	model.destroy();
});

// ============================================================
// Module: TwoWay writeback on auto-update
// ============================================================
QUnit.module("CellGrid V4 binding - TwoWay writeback");

QUnit.test("move action writes new column/row back through TwoWay binding", (assert: Assert) => {
	const model = makeModel([makeRow("HU-1000001", 1, 1)]);
	const cellGrid = bindV4(model);
	const dragged = cellGrid.getItems()[0];

	const internals = cellGrid as unknown as UpdatePositionsInternals;
	internals._updateItemPositions(dragged, 3, 2, []);

	const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
	assert.strictEqual(row._LayoutPosition.Column, 3, "Model column updated");
	assert.strictEqual(row._LayoutPosition.Row, 2, "Model row updated");

	cellGrid.destroy();
	model.destroy();
});

QUnit.test(
	"swap action writes displaced placements back through TwoWay binding",
	(assert: Assert) => {
		const model = makeModel([makeRow("HU-1000001", 1, 1), makeRow("HU-1000002", 2, 1)]);
		const cellGrid = bindV4(model);
		const [dragged, displaced] = cellGrid.getItems();

		const internals = cellGrid as unknown as UpdatePositionsInternals;
		internals._updateItemPositions(dragged, 2, 1, [
			{
				item: displaced,
				itemKey: displaced.getKey(),
				column: 1,
				row: 1,
				parent: null,
				parentKey: "",
			},
		]);

		const rows = model.getProperty("/HandlingUnitItem") as HuItemFixture[];
		assert.strictEqual(
			rows[0]._LayoutPosition.Column,
			2,
			"Dragged HU column updated to swap target",
		);
		assert.strictEqual(
			rows[1]._LayoutPosition.Column,
			1,
			"Displaced HU column updated to dragged source",
		);
		assert.strictEqual(rows[0]._LayoutPosition.Row, 1, "Rows unchanged on horizontal swap");
		assert.strictEqual(rows[1]._LayoutPosition.Row, 1, "Rows unchanged on horizontal swap");

		cellGrid.destroy();
		model.destroy();
	},
);

// ============================================================
// Module: dropRequested veto path
// ============================================================
QUnit.module("CellGrid V4 binding - dropRequested veto");

QUnit.test(
	"autoUpdate=false leaves the model untouched on consumer-driven update path",
	async (assert: Assert) => {
		// When the consumer disables autoUpdate (e.g. to issue a V4 PATCH first
		// and only mutate the model on success), CellGrid must not write
		// to the bound properties itself. This mirrors the V4 demo's controlled
		// update flow where drop is observed and the model is updated by the
		// consumer once the OData call returns.
		const model = makeModel([makeRow("HU-1000001", 1, 1)]);
		const cellGrid = bindV4(model, { autoUpdate: false });
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dragged = cellGrid.getItems()[0];
		let result: CellGridDragResult | undefined;
		cellGrid.attachDrop((event) => {
			result = event.getParameter("result");
		});

		await keyboardDropRight(dragged);

		assert.strictEqual(result?.success, true, "Drop fired as a successful move");
		const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
		assert.strictEqual(row._LayoutPosition.Column, 1, "Model column unchanged");
		assert.strictEqual(row._LayoutPosition.Row, 1, "Model row unchanged");
		assert.strictEqual(dragged.getColumn(), 1, "Item column unchanged");

		cellGrid.destroy();
		model.destroy();
	},
);

QUnit.test(
	"vetoing dropRequested keeps the model untouched even with autoUpdate enabled",
	async (assert: Assert) => {
		const model = makeModel([makeRow("HU-1000001", 1, 1)]);
		const cellGrid = bindV4(model);
		cellGrid.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dragged = cellGrid.getItems()[0];

		let vetoFired = 0;
		cellGrid.attachDropRequested((event) => {
			vetoFired++;
			event.preventDefault();
		});

		let result: CellGridDragResult | undefined;
		cellGrid.attachDrop((event) => {
			result = event.getParameter("result");
		});

		await keyboardDropRight(dragged);

		assert.strictEqual(vetoFired, 1, "Veto handler fired once");
		assert.strictEqual(result?.reason, "Denied by consumer", "Drop reports the veto");

		const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
		assert.strictEqual(row._LayoutPosition.Column, 1, "Model column unchanged after veto");
		assert.strictEqual(row._LayoutPosition.Row, 1, "Model row unchanged after veto");
		assert.strictEqual(dragged.getColumn(), 1, "Item column unchanged after veto");

		cellGrid.destroy();
		model.destroy();
	},
);
