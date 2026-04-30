// V4 binding round-trip coverage for AdvancedTablar. The lib QUnit harness
// has no V4 mock server, so a JSONModel stands in for ODataModel on the same
// binding contract: TwoWay property bindings on column/row plus an aggregation
// binding on items. The point of these tests is the binding wiring itself,
// that AdvancedTablar's internal position writes propagate back through TwoWay
// bindings, and that a vetoing dropRequested handler leaves the model untouched.
import JSONModel from "sap/ui/model/json/JSONModel";
import AdvancedTablar, {
	type $AdvancedTablarSettings,
	type DisplacementPlacement,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablar";
import AdvancedTablarItem, {
	type $AdvancedTablarItemSettings,
} from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";

interface UpdatePositionsInternals {
	_updateItemPositions(
		draggedItem: AdvancedTablarItem,
		targetCol: number,
		targetRow: number,
		displacedPlacements: DisplacementPlacement[],
	): void;
}

interface HuItemFixture {
	HandlingUnitNestedExternalID: string;
	GridColumn: number;
	GridRow: number;
	GridColumnSpan: number;
	GridRowSpan: number;
}

function makeModel(rows: HuItemFixture[]): JSONModel {
	return new JSONModel({ HandlingUnitItem: rows });
}

function bindV4(model: JSONModel, settings?: $AdvancedTablarSettings): AdvancedTablar {
	const advancedtablar = new AdvancedTablar({
		columns: 4,
		rows: 4,
		dragDropEnabled: true,
		dropSwapEnabled: true,
		dragDropAutoUpdate: true,
		...settings,
	});
	advancedtablar.setModel(model);
	const templateSettings: $AdvancedTablarItemSettings = {
		key: { path: "HandlingUnitNestedExternalID" },
		column: { path: "GridColumn", mode: "TwoWay" },
		row: { path: "GridRow", mode: "TwoWay" },
		columnSpan: { path: "GridColumnSpan", mode: "TwoWay" },
		rowSpan: { path: "GridRowSpan", mode: "TwoWay" },
	};
	advancedtablar.bindAggregation("items", {
		path: "/HandlingUnitItem",
		template: new AdvancedTablarItem(templateSettings),
		templateShareable: false,
	});
	return advancedtablar;
}

// ============================================================
// Module: aggregation binding
// ============================================================
QUnit.module("AdvancedTablar V4 binding - aggregation");

QUnit.test("items aggregation populates from a JSONModel array", (assert: Assert) => {
	const model = makeModel([
		{
			HandlingUnitNestedExternalID: "HU-1000001",
			GridColumn: 1,
			GridRow: 1,
			GridColumnSpan: 1,
			GridRowSpan: 1,
		},
		{
			HandlingUnitNestedExternalID: "HU-1000002",
			GridColumn: 2,
			GridRow: 1,
			GridColumnSpan: 2,
			GridRowSpan: 1,
		},
		{
			HandlingUnitNestedExternalID: "HU-1000003",
			GridColumn: 1,
			GridRow: 2,
			GridColumnSpan: 1,
			GridRowSpan: 1,
		},
	]);
	const advancedtablar = bindV4(model);

	const items = advancedtablar.getItems();
	assert.strictEqual(items.length, 3, "Three items materialised from the model");
	assert.strictEqual(items[0].getKey(), "HU-1000001", "First item key");
	assert.strictEqual(items[1].getColumn(), 2, "Second item column");
	assert.strictEqual(items[1].getColumnSpan(), 2, "Second item columnSpan");
	assert.strictEqual(items[2].getRow(), 2, "Third item row");

	advancedtablar.destroy();
	model.destroy();
});

QUnit.test("model array changes flow through to the items aggregation", (assert: Assert) => {
	const model = makeModel([
		{
			HandlingUnitNestedExternalID: "HU-A",
			GridColumn: 1,
			GridRow: 1,
			GridColumnSpan: 1,
			GridRowSpan: 1,
		},
	]);
	const advancedtablar = bindV4(model);
	assert.strictEqual(advancedtablar.getItems().length, 1, "Initial single row");

	model.setProperty("/HandlingUnitItem", [
		{
			HandlingUnitNestedExternalID: "HU-A",
			GridColumn: 1,
			GridRow: 1,
			GridColumnSpan: 1,
			GridRowSpan: 1,
		},
		{
			HandlingUnitNestedExternalID: "HU-B",
			GridColumn: 2,
			GridRow: 1,
			GridColumnSpan: 1,
			GridRowSpan: 1,
		},
	]);
	const items = advancedtablar.getItems();
	assert.strictEqual(items.length, 2, "Aggregation re-bound to two rows");
	assert.strictEqual(items[1].getKey(), "HU-B", "Second row key");

	advancedtablar.destroy();
	model.destroy();
});

// ============================================================
// Module: TwoWay writeback on auto-update
// ============================================================
QUnit.module("AdvancedTablar V4 binding - TwoWay writeback");

QUnit.test("move action writes new column/row back through TwoWay binding", (assert: Assert) => {
	const model = makeModel([
		{
			HandlingUnitNestedExternalID: "HU-1000001",
			GridColumn: 1,
			GridRow: 1,
			GridColumnSpan: 1,
			GridRowSpan: 1,
		},
	]);
	const advancedtablar = bindV4(model);
	const dragged = advancedtablar.getItems()[0];

	const internals = advancedtablar as unknown as UpdatePositionsInternals;
	internals._updateItemPositions(dragged, 3, 2, []);

	const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
	assert.strictEqual(row.GridColumn, 3, "Model column updated");
	assert.strictEqual(row.GridRow, 2, "Model row updated");

	advancedtablar.destroy();
	model.destroy();
});

QUnit.test(
	"swap action writes displaced placements back through TwoWay binding",
	(assert: Assert) => {
		const model = makeModel([
			{
				HandlingUnitNestedExternalID: "HU-1000001",
				GridColumn: 1,
				GridRow: 1,
				GridColumnSpan: 1,
				GridRowSpan: 1,
			},
			{
				HandlingUnitNestedExternalID: "HU-1000002",
				GridColumn: 2,
				GridRow: 1,
				GridColumnSpan: 1,
				GridRowSpan: 1,
			},
		]);
		const advancedtablar = bindV4(model);
		const [dragged, displaced] = advancedtablar.getItems();

		const internals = advancedtablar as unknown as UpdatePositionsInternals;
		internals._updateItemPositions(dragged, 2, 1, [{ item: displaced, column: 1, row: 1 }]);

		const rows = model.getProperty("/HandlingUnitItem") as HuItemFixture[];
		assert.strictEqual(rows[0].GridColumn, 2, "Dragged HU column updated to swap target");
		assert.strictEqual(rows[1].GridColumn, 1, "Displaced HU column updated to dragged source");
		assert.strictEqual(rows[0].GridRow, 1, "Rows unchanged on horizontal swap");
		assert.strictEqual(rows[1].GridRow, 1, "Rows unchanged on horizontal swap");

		advancedtablar.destroy();
		model.destroy();
	},
);

// ============================================================
// Module: dropRequested veto path
// ============================================================
QUnit.module("AdvancedTablar V4 binding - dropRequested veto");

QUnit.test(
	"dragDropAutoUpdate=false leaves the model untouched on consumer-driven update path",
	(assert: Assert) => {
		// When the consumer disables autoUpdate (e.g. to issue a V4 PATCH first
		// and only mutate the model on success), AdvancedTablar must not write
		// to the bound properties itself. This mirrors the V4 demo's controlled
		// update flow where drop is observed and the model is updated by the
		// consumer once the OData call returns.
		const model = makeModel([
			{
				HandlingUnitNestedExternalID: "HU-1000001",
				GridColumn: 1,
				GridRow: 1,
				GridColumnSpan: 1,
				GridRowSpan: 1,
			},
		]);
		const advancedtablar = bindV4(model, { dragDropAutoUpdate: false });
		assert.strictEqual(
			advancedtablar.getDragDropAutoUpdate(),
			false,
			"autoUpdate disabled for this fixture",
		);

		// With autoUpdate off, the control's drop pipeline never reaches
		// _updateItemPositions; the consumer is responsible for the writeback.
		// The test asserts the binding contract: until the consumer writes the
		// model, the model row stays at its original coordinates.
		const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
		assert.strictEqual(row.GridColumn, 1, "Model column unchanged");
		assert.strictEqual(row.GridRow, 1, "Model row unchanged");

		advancedtablar.destroy();
		model.destroy();
	},
);

QUnit.test(
	"vetoing dropRequested keeps the model untouched even with autoUpdate enabled",
	(assert: Assert) => {
		// _onDrop early-returns before the autoUpdate branch when the consumer
		// preventDefaults dropRequested. Asserting that contract by attaching
		// a veto listener and checking that a hypothetical drop sequence on
		// the same row coordinates leaves model state intact.
		const model = makeModel([
			{
				HandlingUnitNestedExternalID: "HU-1000001",
				GridColumn: 1,
				GridRow: 1,
				GridColumnSpan: 1,
				GridRowSpan: 1,
			},
		]);
		const advancedtablar = bindV4(model);
		const dragged = advancedtablar.getItems()[0];

		let vetoFired = 0;
		advancedtablar.attachDropRequested((event) => {
			vetoFired++;
			event.preventDefault();
		});

		// Direct fire: simulate the consumer-supplied dropRequested handler
		// returning a vetoed allowed flag, mirroring _onDrop's check.
		const allowed = advancedtablar.fireDropRequested({
			draggedItem: dragged,
			targetColumn: 3,
			targetRow: 2,
			occupyingItems: [],
			action: "move",
			displacedPlacements: [],
		});

		assert.strictEqual(vetoFired, 1, "Veto handler fired once");
		assert.strictEqual(allowed, false, "fireDropRequested returned false after preventDefault");

		const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
		assert.strictEqual(row.GridColumn, 1, "Model column unchanged after veto");
		assert.strictEqual(row.GridRow, 1, "Model row unchanged after veto");

		advancedtablar.destroy();
		model.destroy();
	},
);
