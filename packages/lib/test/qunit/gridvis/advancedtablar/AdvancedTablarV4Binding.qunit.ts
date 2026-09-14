// V4 binding round-trip coverage for AdvancedTablar. The lib QUnit harness
// has no V4 mock server, so a JSONModel stands in for ODataModel on the same
// binding contract: TwoWay property bindings on column/row plus an aggregation
// binding on items. The point of these tests is the binding wiring itself,
// that AdvancedTablar's internal position writes propagate back through TwoWay
// bindings, and that a vetoing dropRequested handler leaves the model untouched.
//
// The fixture mirrors the V4 EWM mockserver shape: HandlingUnitItem rows carry
// only domain fields, while spatial coordinates live on a sibling
// HandlingUnitItemLayoutPosition entity reached through the _LayoutPosition
// navigation. JSONModel embeds the navigated object inline so the same property
// paths used in the demo view (`_LayoutPosition/Column` etc.) resolve.
import nextUIUpdate from "sap/ui/test/utils/nextUIUpdate";
import JSONModel from "sap/ui/model/json/JSONModel";
import AdvancedTablar, {
	type $AdvancedTablarSettings,
	type AdvancedTablarDragResult,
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
		column: { path: "_LayoutPosition/Column", mode: "TwoWay" },
		row: { path: "_LayoutPosition/Row", mode: "TwoWay" },
		columnSpan: { path: "_LayoutPosition/ColumnSpan", mode: "TwoWay" },
		rowSpan: { path: "_LayoutPosition/RowSpan", mode: "TwoWay" },
	};
	advancedtablar.bindAggregation("items", {
		path: "/HandlingUnitItem",
		template: new AdvancedTablarItem(templateSettings),
		templateShareable: false,
	});
	return advancedtablar;
}

// Keyboard drag of `item` one cell to the right: Space, ArrowRight, Space.
async function keyboardDropRight(item: AdvancedTablarItem): Promise<void> {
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
QUnit.module("AdvancedTablar V4 binding - aggregation");

QUnit.test("items aggregation populates from a JSONModel array", (assert: Assert) => {
	const model = makeModel([
		makeRow("HU-1000001", 1, 1),
		makeRow("HU-1000002", 2, 1, 2, 1),
		makeRow("HU-1000003", 1, 2),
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
	const model = makeModel([makeRow("HU-A", 1, 1)]);
	const advancedtablar = bindV4(model);
	assert.strictEqual(advancedtablar.getItems().length, 1, "Initial single row");

	model.setProperty("/HandlingUnitItem", [makeRow("HU-A", 1, 1), makeRow("HU-B", 2, 1)]);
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
	const model = makeModel([makeRow("HU-1000001", 1, 1)]);
	const advancedtablar = bindV4(model);
	const dragged = advancedtablar.getItems()[0];

	const internals = advancedtablar as unknown as UpdatePositionsInternals;
	internals._updateItemPositions(dragged, 3, 2, []);

	const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
	assert.strictEqual(row._LayoutPosition.Column, 3, "Model column updated");
	assert.strictEqual(row._LayoutPosition.Row, 2, "Model row updated");

	advancedtablar.destroy();
	model.destroy();
});

QUnit.test(
	"swap action writes displaced placements back through TwoWay binding",
	(assert: Assert) => {
		const model = makeModel([makeRow("HU-1000001", 1, 1), makeRow("HU-1000002", 2, 1)]);
		const advancedtablar = bindV4(model);
		const [dragged, displaced] = advancedtablar.getItems();

		const internals = advancedtablar as unknown as UpdatePositionsInternals;
		internals._updateItemPositions(dragged, 2, 1, [{ item: displaced, column: 1, row: 1 }]);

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
	async (assert: Assert) => {
		// When the consumer disables autoUpdate (e.g. to issue a V4 PATCH first
		// and only mutate the model on success), AdvancedTablar must not write
		// to the bound properties itself. This mirrors the V4 demo's controlled
		// update flow where drop is observed and the model is updated by the
		// consumer once the OData call returns.
		const model = makeModel([makeRow("HU-1000001", 1, 1)]);
		const advancedtablar = bindV4(model, { dragDropAutoUpdate: false });
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dragged = advancedtablar.getItems()[0];
		let result: AdvancedTablarDragResult | undefined;
		advancedtablar.attachDrop((event) => {
			result = event.getParameter("result") as AdvancedTablarDragResult;
		});

		await keyboardDropRight(dragged);

		assert.strictEqual(result?.success, true, "Drop fired as a successful move");
		const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
		assert.strictEqual(row._LayoutPosition.Column, 1, "Model column unchanged");
		assert.strictEqual(row._LayoutPosition.Row, 1, "Model row unchanged");
		assert.strictEqual(dragged.getColumn(), 1, "Item column unchanged");

		advancedtablar.destroy();
		model.destroy();
	},
);

QUnit.test(
	"vetoing dropRequested keeps the model untouched even with autoUpdate enabled",
	async (assert: Assert) => {
		const model = makeModel([makeRow("HU-1000001", 1, 1)]);
		const advancedtablar = bindV4(model);
		advancedtablar.placeAt("qunit-fixture");
		await nextUIUpdate();
		const dragged = advancedtablar.getItems()[0];

		let vetoFired = 0;
		advancedtablar.attachDropRequested((event) => {
			vetoFired++;
			event.preventDefault();
		});

		let result: AdvancedTablarDragResult | undefined;
		advancedtablar.attachDrop((event) => {
			result = event.getParameter("result") as AdvancedTablarDragResult;
		});

		await keyboardDropRight(dragged);

		assert.strictEqual(vetoFired, 1, "Veto handler fired once");
		assert.strictEqual(result?.reason, "Denied by consumer", "Drop reports the veto");

		const row = (model.getProperty("/HandlingUnitItem") as HuItemFixture[])[0];
		assert.strictEqual(row._LayoutPosition.Column, 1, "Model column unchanged after veto");
		assert.strictEqual(row._LayoutPosition.Row, 1, "Model row unchanged after veto");
		assert.strictEqual(dragged.getColumn(), 1, "Item column unchanged after veto");

		advancedtablar.destroy();
		model.destroy();
	},
);
