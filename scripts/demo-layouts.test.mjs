import assert from "node:assert/strict";
import { test } from "node:test";
import boxes from "../packages/demo-app/webapp/mockdata/v2-hu/BoxSet.json" with { type: "json" };
import trays from "../packages/demo-app/webapp/mockdata/v2-hu/TraySet.json" with { type: "json" };
import items from "../packages/demo-app/webapp/mockdata/v4-hu/HandlingUnitItem.json" with { type: "json" };
import positions from "../packages/demo-app/webapp/mockdata/v4-hu/HandlingUnitItemLayoutPosition.json" with { type: "json" };
import {
	ORIGINAL_LAYOUT,
	SEED_MOVES,
} from "../packages/demo-app/webapp/model/handlingUnitLayouts.ts";

test("V2 reset places every seeded box exactly once, after its parent", () => {
	const parents = new Set(trays.map((t) => t.HandlingUnitUUID));
	const remaining = new Map(
		boxes
			.filter((b) => b.StartPositionX != null && b.StartPositionY != null)
			.map((b) => [b.HandlingUnitUUID, b]),
	);
	for (const { key, parentKey, column, row } of SEED_MOVES) {
		const box = remaining.get(key);
		assert.ok(box, key);
		assert.ok(parents.has(parentKey), `missing parent ${parentKey} for ${key}`);
		assert.deepEqual(
			[parentKey, column, row],
			[box.EWMHghstLvlHandlingUnitUUID, box.StartPositionX, box.StartPositionY],
		);
		parents.add(key);
		remaining.delete(key);
	}
	assert.deepEqual([...remaining.keys()], []);
});

test("V4 reset restores the mock positions and spans by visible tile title", () => {
	const titles = new Map(
		items.map((item) => [
			item.StockItemUUID,
			item.HandlingUnitNestedExternalID || item.Material,
		]),
	);
	const expected = positions.map((p) => {
		const title = titles.get(p.StockItemUUID);
		assert.ok(title, p.StockItemUUID);
		return [
			title,
			{ column: p.Column, row: p.Row, columnSpan: p.ColumnSpan, rowSpan: p.RowSpan },
		];
	});
	assert.equal(Object.keys(ORIGINAL_LAYOUT).length, positions.length);
	assert.deepEqual(ORIGINAL_LAYOUT, Object.fromEntries(expected));
});
