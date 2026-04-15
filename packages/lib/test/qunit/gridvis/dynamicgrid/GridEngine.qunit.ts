import { calculateLayout } from "ui5/misc/util/gridvis/dynamicgrid/GridEngine";

import fixtures, {
	type SnapshotFixtureExpected,
	type SnapshotFixtureItem,
} from "./fixtures/engine-snapshots";

QUnit.module("GridEngine - snapshots");

for (const [name, fixture] of Object.entries(fixtures)) {
	QUnit.test(`fixture: ${name}`, (assert: Assert) => {
		const rects = calculateLayout(
			fixture.input.items,
			fixture.input.maxCols,
			fixture.input.maxRows,
		);
		const actual: SnapshotFixtureExpected[] = rects.map((r) => {
			const it = r.item as SnapshotFixtureItem;
			return {
				gridX: it.gridX,
				gridY: it.gridY,
				spanX: it.spanX ?? null,
				spanY: it.spanY ?? null,
				layout: r.layout,
				redistributed: r.redistributed,
			};
		});
		assert.deepEqual(actual, fixture.expected, `layout matches golden for ${name}`);
	});
}
