// @ts-expect-error -- sap/ui/qunit/utils/nextUIUpdate has no type declaration in @openui5/types
import nextUIUpdate from "sap/ui/qunit/utils/nextUIUpdate";
import BinVis, { type $BinVisSettings } from "ui5/misc/util/gridvis/binvis/BinVis";
import BinVisSegment, {
	type $BinVisSegmentSettings,
} from "ui5/misc/util/gridvis/binvis/BinVisSegment";
import * as types from "ui5/misc/util/gridvis/binvis/types";

import type { StartCorner } from "ui5/misc/util/gridvis/binvis/types";

// The generated `$BinVisSettings` interface lists properties, aggregations
// and events, but the UI5 type generator does not emit associations. The
// `ariaLabelledBy` association (and its generated accessor methods) is
// therefore merged in locally so tests can exercise it end-to-end.
type BinVisTestSettings = $BinVisSettings & {
	ariaLabelledBy?: Array<string>;
};

declare module "ui5/misc/util/gridvis/binvis/BinVis" {
	export default interface BinVis {
		getAriaLabelledBy(): string[];
		addAriaLabelledBy(sId: string): this;
	}
}

function createBinVis(settings?: BinVisTestSettings) {
	return new BinVis(settings);
}

function createSegment(settings?: $BinVisSegmentSettings) {
	return new BinVisSegment(settings);
}

// ============================================================
// Module: BinVis
// ============================================================
QUnit.module("BinVis");

QUnit.test("should be loadable", (assert: Assert) => {
	assert.ok(BinVis, "Module loaded");
});

QUnit.test("default startCorner is TopLeft", (assert: Assert) => {
	const binVis = new BinVis();
	assert.strictEqual(binVis.getStartCorner(), "TopLeft");
	binVis.destroy();
});

QUnit.test("default columns is 2", (assert: Assert) => {
	const binVis = new BinVis();
	assert.strictEqual(binVis.getColumns(), 2, "Default columns");
	binVis.destroy();
});

QUnit.test("default rows is 2", (assert: Assert) => {
	const binVis = new BinVis();
	assert.strictEqual(binVis.getRows(), 2, "Default rows");
	binVis.destroy();
});

QUnit.test("default fillOrder is Spiral", (assert: Assert) => {
	const binVis = new BinVis();
	assert.strictEqual(binVis.getFillOrder(), "Spiral", "Default fillOrder");
	binVis.destroy();
});

QUnit.test("custom columns and rows", (assert: Assert) => {
	const binVis = createBinVis({ columns: 3, rows: 3 });
	assert.strictEqual(binVis.getColumns(), 3, "Custom columns");
	assert.strictEqual(binVis.getRows(), 3, "Custom rows");
	binVis.destroy();
});

QUnit.test("custom fillOrder", (assert: Assert) => {
	const binVis = createBinVis({ fillOrder: "Row" });
	assert.strictEqual(binVis.getFillOrder(), "Row", "Custom fillOrder");
	binVis.destroy();
});

QUnit.test("4x2 dimensions", (assert: Assert) => {
	const binVis = createBinVis({ columns: 4, rows: 2 });
	assert.strictEqual(binVis.getColumns(), 4, "4 columns");
	assert.strictEqual(binVis.getRows(), 2, "2 rows");
	binVis.destroy();
});

QUnit.test("segments aggregation", (assert: Assert) => {
	const binVis = new BinVis();
	binVis.addSegment(createSegment({ key: "s1" }));
	binVis.addSegment(createSegment({ key: "s2" }));
	assert.strictEqual(binVis.getSegments().length, 2, "Two segments");
	binVis.destroy();
});

QUnit.test("segment count can exceed 4", (assert: Assert) => {
	const binVis = createBinVis({ columns: 3, rows: 3 });
	for (let i = 0; i < 9; i++) {
		binVis.addSegment(createSegment({ key: `s${i}` }));
	}
	assert.strictEqual(binVis.getSegments().length, 9, "Nine segments");
	binVis.destroy();
});

// ============================================================
// Module: getSegmentDomOrder - spiral 2x2
// ============================================================
QUnit.module("getSegmentDomOrder - spiral 2x2");

QUnit.test(
	"TopLeft: segments 0,1,2,3 map to TL,TR,BR,BL (matches original 2x2 behavior)",
	(assert: Assert) => {
		// Expected grid:
		// 0 1
		// 3 2
		const order = types.getSegmentDomOrder(2, 2, "TopLeft", "Spiral");
		assert.strictEqual(order[0], 0, "TL = segment 0");
		assert.strictEqual(order[1], 1, "TR = segment 1");
		assert.strictEqual(order[3], 2, "BR = segment 2");
		assert.strictEqual(order[2], 3, "BL = segment 3");
	},
);

QUnit.test("TopRight: segment 0 in TR", (assert: Assert) => {
	const order = types.getSegmentDomOrder(2, 2, "TopRight", "Spiral");
	assert.strictEqual(order[1], 0, "TR = segment 0");
});

QUnit.test("BottomRight: segment 0 in BR", (assert: Assert) => {
	const order = types.getSegmentDomOrder(2, 2, "BottomRight", "Spiral");
	assert.strictEqual(order[3], 0, "BR = segment 0");
});

QUnit.test("BottomLeft: segment 0 in BL", (assert: Assert) => {
	const order = types.getSegmentDomOrder(2, 2, "BottomLeft", "Spiral");
	assert.strictEqual(order[2], 0, "BL = segment 0");
});

// ============================================================
// Module: getSegmentDomOrder - spiral 3x3
// ============================================================
QUnit.module("getSegmentDomOrder - spiral 3x3");

QUnit.test("TopLeft: clockwise spiral from top-left", (assert: Assert) => {
	// Expected grid:
	// 0 1 2
	// 7 8 3
	// 6 5 4
	const order = types.getSegmentDomOrder(3, 3, "TopLeft", "Spiral");
	assert.strictEqual(order.length, 9, "9 positions");
	assert.strictEqual(order[0], 0, "pos[0,0] = seg 0");
	assert.strictEqual(order[1], 1, "pos[1,0] = seg 1");
	assert.strictEqual(order[2], 2, "pos[2,0] = seg 2");
	assert.strictEqual(order[5], 3, "pos[2,1] = seg 3");
	assert.strictEqual(order[8], 4, "pos[2,2] = seg 4");
	assert.strictEqual(order[7], 5, "pos[1,2] = seg 5");
	assert.strictEqual(order[6], 6, "pos[0,2] = seg 6");
	assert.strictEqual(order[3], 7, "pos[0,1] = seg 7");
	assert.strictEqual(order[4], 8, "pos[1,1] = seg 8");
});

QUnit.test("TopRight: clockwise spiral from top-right", (assert: Assert) => {
	// Expected grid:
	// 2 1 0
	// 3 8 7
	// 4 5 6
	const order = types.getSegmentDomOrder(3, 3, "TopRight", "Spiral");
	assert.strictEqual(order[2], 0, "pos[2,0] = seg 0");
	assert.strictEqual(order[1], 1, "pos[1,0] = seg 1");
	assert.strictEqual(order[0], 2, "pos[0,0] = seg 2");
	assert.strictEqual(order[3], 3, "pos[0,1] = seg 3");
	assert.strictEqual(order[6], 4, "pos[0,2] = seg 4");
	assert.strictEqual(order[7], 5, "pos[1,2] = seg 5");
	assert.strictEqual(order[8], 6, "pos[2,2] = seg 6");
	assert.strictEqual(order[5], 7, "pos[2,1] = seg 7");
	assert.strictEqual(order[4], 8, "pos[1,1] = seg 8");
});

QUnit.test("BottomLeft: clockwise spiral from bottom-left", (assert: Assert) => {
	// Expected grid:
	// 6 5 4
	// 7 8 3
	// 0 1 2
	const order = types.getSegmentDomOrder(3, 3, "BottomLeft", "Spiral");
	assert.strictEqual(order[6], 0, "pos[0,2] = seg 0");
	assert.strictEqual(order[7], 1, "pos[1,2] = seg 1");
	assert.strictEqual(order[8], 2, "pos[2,2] = seg 2");
	assert.strictEqual(order[5], 3, "pos[2,1] = seg 3");
	assert.strictEqual(order[2], 4, "pos[2,0] = seg 4");
	assert.strictEqual(order[1], 5, "pos[1,0] = seg 5");
	assert.strictEqual(order[0], 6, "pos[0,0] = seg 6");
	assert.strictEqual(order[3], 7, "pos[0,1] = seg 7");
	assert.strictEqual(order[4], 8, "pos[1,1] = seg 8");
});

QUnit.test("BottomRight: clockwise spiral from bottom-right", (assert: Assert) => {
	// Expected grid:
	// 4 5 6
	// 3 8 7
	// 2 1 0
	const order = types.getSegmentDomOrder(3, 3, "BottomRight", "Spiral");
	assert.strictEqual(order[8], 0, "pos[2,2] = seg 0");
	assert.strictEqual(order[7], 1, "pos[1,2] = seg 1");
	assert.strictEqual(order[6], 2, "pos[0,2] = seg 2");
	assert.strictEqual(order[3], 3, "pos[0,1] = seg 3");
	assert.strictEqual(order[0], 4, "pos[0,0] = seg 4");
	assert.strictEqual(order[1], 5, "pos[1,0] = seg 5");
	assert.strictEqual(order[2], 6, "pos[2,0] = seg 6");
	assert.strictEqual(order[5], 7, "pos[2,1] = seg 7");
	assert.strictEqual(order[4], 8, "pos[1,1] = seg 8");
});

QUnit.test("all segment indices 0-8 appear exactly once for each corner", (assert: Assert) => {
	const corners: StartCorner[] = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
	for (const corner of corners) {
		const order = types.getSegmentDomOrder(3, 3, corner, "Spiral");
		assert.strictEqual(order.length, 9, `${corner}: array length is 9`);
		const sorted = [...order].sort((a, b) => a - b);
		assert.deepEqual(
			sorted,
			[0, 1, 2, 3, 4, 5, 6, 7, 8],
			`${corner}: all segment indices 0-8 present exactly once`,
		);
	}
});

// ============================================================
// Module: getSegmentDomOrder - row 3x3
// ============================================================
QUnit.module("getSegmentDomOrder - row 3x3");

QUnit.test("TopLeft: row-major reading order", (assert: Assert) => {
	// Expected grid:
	// 0 1 2
	// 3 4 5
	// 6 7 8
	const order = types.getSegmentDomOrder(3, 3, "TopLeft", "Row");
	assert.deepEqual(order, [0, 1, 2, 3, 4, 5, 6, 7, 8], "Normal reading order");
});

QUnit.test("TopRight: right-to-left, top-to-bottom", (assert: Assert) => {
	// Expected grid:
	// 2 1 0
	// 5 4 3
	// 8 7 6
	const order = types.getSegmentDomOrder(3, 3, "TopRight", "Row");
	assert.deepEqual(order, [2, 1, 0, 5, 4, 3, 8, 7, 6], "Right-to-left rows");
});

QUnit.test("BottomLeft: left-to-right, bottom-to-top", (assert: Assert) => {
	// Expected grid:
	// 6 7 8
	// 3 4 5
	// 0 1 2
	const order = types.getSegmentDomOrder(3, 3, "BottomLeft", "Row");
	assert.deepEqual(order, [6, 7, 8, 3, 4, 5, 0, 1, 2], "Bottom-to-top rows");
});

QUnit.test("BottomRight: right-to-left, bottom-to-top", (assert: Assert) => {
	// Expected grid:
	// 8 7 6
	// 5 4 3
	// 2 1 0
	const order = types.getSegmentDomOrder(3, 3, "BottomRight", "Row");
	assert.deepEqual(order, [8, 7, 6, 5, 4, 3, 2, 1, 0], "Reversed reading order");
});

QUnit.test(
	"all segment indices 0-8 appear exactly once for each corner (Row)",
	(assert: Assert) => {
		const corners: StartCorner[] = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
		for (const corner of corners) {
			const order = types.getSegmentDomOrder(3, 3, corner, "Row");
			assert.strictEqual(order.length, 9, `${corner}: array length is 9`);
			const sorted = [...order].sort((a, b) => a - b);
			assert.deepEqual(
				sorted,
				[0, 1, 2, 3, 4, 5, 6, 7, 8],
				`${corner}: all segment indices 0-8 present exactly once`,
			);
		}
	},
);

// ============================================================
// Module: getSegmentDomOrder - row 2x2
// ============================================================
QUnit.module("getSegmentDomOrder - row 2x2");

QUnit.test("TopLeft: reading order", (assert: Assert) => {
	// 0 1
	// 2 3
	const order = types.getSegmentDomOrder(2, 2, "TopLeft", "Row");
	assert.deepEqual(order, [0, 1, 2, 3], "2x2 Row TopLeft");
});

QUnit.test("BottomRight: reversed reading order", (assert: Assert) => {
	// 3 2
	// 1 0
	const order = types.getSegmentDomOrder(2, 2, "BottomRight", "Row");
	assert.deepEqual(order, [3, 2, 1, 0], "2x2 Row BottomRight");
});

// =================================================================
// Comprehensive additional tests
// =================================================================

// ============================================================
// Module: BinVis - property defaults and setters
// ============================================================
QUnit.module("BinVis - property defaults and setters");

QUnit.test("startCorner default is TopLeft", (assert: Assert) => {
	const bv = createBinVis();
	assert.strictEqual(bv.getStartCorner(), "TopLeft", "Default startCorner");
	bv.destroy();
});

QUnit.test("startCorner can be set to TopRight", (assert: Assert) => {
	const bv = createBinVis({ startCorner: "TopRight" });
	assert.strictEqual(bv.getStartCorner(), "TopRight", "TopRight");
	bv.destroy();
});

QUnit.test("startCorner can be set to BottomLeft", (assert: Assert) => {
	const bv = createBinVis({ startCorner: "BottomLeft" });
	assert.strictEqual(bv.getStartCorner(), "BottomLeft", "BottomLeft");
	bv.destroy();
});

QUnit.test("startCorner can be set to BottomRight", (assert: Assert) => {
	const bv = createBinVis({ startCorner: "BottomRight" });
	assert.strictEqual(bv.getStartCorner(), "BottomRight", "BottomRight");
	bv.destroy();
});

QUnit.test("startCorner can be updated via setProperty", (assert: Assert) => {
	const bv = createBinVis();
	assert.strictEqual(bv.getStartCorner(), "TopLeft", "Initial");
	bv.setProperty("startCorner", "BottomRight");
	assert.strictEqual(bv.getStartCorner(), "BottomRight", "Updated");
	bv.destroy();
});

QUnit.test("columns can be updated via setProperty", (assert: Assert) => {
	const bv = createBinVis();
	assert.strictEqual(bv.getColumns(), 2, "Initial");
	bv.setProperty("columns", 5);
	assert.strictEqual(bv.getColumns(), 5, "Updated");
	bv.destroy();
});

QUnit.test("rows can be updated via setProperty", (assert: Assert) => {
	const bv = createBinVis();
	assert.strictEqual(bv.getRows(), 2, "Initial");
	bv.setProperty("rows", 4);
	assert.strictEqual(bv.getRows(), 4, "Updated");
	bv.destroy();
});

QUnit.test("fillOrder can be updated via setProperty", (assert: Assert) => {
	const bv = createBinVis();
	assert.strictEqual(bv.getFillOrder(), "Spiral", "Initial");
	bv.setProperty("fillOrder", "Row");
	assert.strictEqual(bv.getFillOrder(), "Row", "Updated");
	bv.destroy();
});

// ============================================================
// Module: BinVis - segments aggregation operations
// ============================================================
QUnit.module("BinVis - segments aggregation operations");

QUnit.test("getSegments returns empty array when no segments", (assert: Assert) => {
	const bv = createBinVis();
	const segs = bv.getSegments();
	assert.ok(Array.isArray(segs), "Returns an array");
	assert.strictEqual(segs.length, 0, "Empty array");
	bv.destroy();
});

QUnit.test("addSegment adds segments incrementally", (assert: Assert) => {
	const bv = createBinVis();
	bv.addSegment(createSegment({ key: "s1" }));
	assert.strictEqual(bv.getSegments().length, 1, "After first add");

	bv.addSegment(createSegment({ key: "s2" }));
	assert.strictEqual(bv.getSegments().length, 2, "After second add");
	bv.destroy();
});

QUnit.test("removeSegment removes specific segment", (assert: Assert) => {
	const bv = createBinVis();
	const s1 = createSegment({ key: "s1" });
	const s2 = createSegment({ key: "s2" });
	bv.addSegment(s1);
	bv.addSegment(s2);

	bv.removeSegment(s1);
	assert.strictEqual(bv.getSegments().length, 1, "One segment remaining");
	assert.strictEqual(bv.getSegments()[0].getKey(), "s2", "Correct segment remains");

	s1.destroy();
	bv.destroy();
});

QUnit.test("destroySegments removes and destroys all", (assert: Assert) => {
	const bv = createBinVis();
	bv.addSegment(createSegment({ key: "s1" }));
	bv.addSegment(createSegment({ key: "s2" }));
	bv.addSegment(createSegment({ key: "s3" }));
	assert.strictEqual(bv.getSegments().length, 3, "Three segments");

	bv.destroySegments();
	assert.strictEqual(bv.getSegments().length, 0, "All segments destroyed");
	bv.destroy();
});

QUnit.test("0 segments", (assert: Assert) => {
	const bv = createBinVis();
	assert.strictEqual(bv.getSegments().length, 0, "Zero segments");
	bv.destroy();
});

QUnit.test("1 segment", (assert: Assert) => {
	const bv = createBinVis();
	bv.addSegment(createSegment({ key: "only" }));
	assert.strictEqual(bv.getSegments().length, 1, "One segment");
	assert.strictEqual(bv.getSegments()[0].getKey(), "only", "Correct key");
	bv.destroy();
});

QUnit.test("2 segments", (assert: Assert) => {
	const bv = createBinVis();
	bv.addSegment(createSegment({ key: "a" }));
	bv.addSegment(createSegment({ key: "b" }));
	assert.strictEqual(bv.getSegments().length, 2, "Two segments");
	bv.destroy();
});

QUnit.test("3 segments", (assert: Assert) => {
	const bv = createBinVis();
	bv.addSegment(createSegment({ key: "a" }));
	bv.addSegment(createSegment({ key: "b" }));
	bv.addSegment(createSegment({ key: "c" }));
	assert.strictEqual(bv.getSegments().length, 3, "Three segments");
	bv.destroy();
});

QUnit.test("4 segments (full 2x2)", (assert: Assert) => {
	const bv = createBinVis();
	bv.addSegment(createSegment({ key: "a" }));
	bv.addSegment(createSegment({ key: "b" }));
	bv.addSegment(createSegment({ key: "c" }));
	bv.addSegment(createSegment({ key: "d" }));
	assert.strictEqual(bv.getSegments().length, 4, "Four segments");
	const keys = bv.getSegments().map((s) => s.getKey());
	assert.deepEqual(keys, ["a", "b", "c", "d"], "Order preserved");
	bv.destroy();
});

QUnit.test("9 segments (full 3x3)", (assert: Assert) => {
	const bv = createBinVis({ columns: 3, rows: 3 });
	for (let i = 0; i < 9; i++) {
		bv.addSegment(createSegment({ key: `seg${i}` }));
	}
	assert.strictEqual(bv.getSegments().length, 9, "Nine segments");
	bv.destroy();
});

QUnit.test("constructor with segments via settings", (assert: Assert) => {
	const bv = createBinVis({
		startCorner: "TopRight",
		columns: 3,
		rows: 3,
		fillOrder: "Row",
		segments: [createSegment({ key: "x" }), createSegment({ key: "y" })],
	});
	assert.strictEqual(bv.getSegments().length, 2, "Two segments from constructor");
	assert.strictEqual(bv.getStartCorner(), "TopRight", "startCorner from constructor");
	assert.strictEqual(bv.getColumns(), 3, "columns from constructor");
	assert.strictEqual(bv.getRows(), 3, "rows from constructor");
	assert.strictEqual(bv.getFillOrder(), "Row", "fillOrder from constructor");
	bv.destroy();
});

// ============================================================
// Module: getSegmentDomOrder - comprehensive corner verification (spiral 2x2)
// ============================================================
QUnit.module("getSegmentDomOrder - comprehensive corner verification (spiral 2x2)");

// DOM positions in 2x2 grid: 0=TL, 1=TR, 2=BL, 3=BR
// Spiral walks the perimeter from the start corner, mirroring the
// canonical top-left spiral to reach the other corners.

QUnit.test("TopLeft: all 4 DOM positions verified", (assert: Assert) => {
	// Spiral from TL: right->down->left->up => TL,TR,BR,BL
	const order = types.getSegmentDomOrder(2, 2, "TopLeft", "Spiral");
	assert.strictEqual(order[0], 0, "DOM 0 (TL) = segment 0");
	assert.strictEqual(order[1], 1, "DOM 1 (TR) = segment 1");
	assert.strictEqual(order[3], 2, "DOM 3 (BR) = segment 2");
	assert.strictEqual(order[2], 3, "DOM 2 (BL) = segment 3");
});

QUnit.test("TopRight: all 4 DOM positions verified", (assert: Assert) => {
	// Horizontal mirror of TL spiral: TR,TL,BL,BR
	const order = types.getSegmentDomOrder(2, 2, "TopRight", "Spiral");
	assert.strictEqual(order[1], 0, "DOM 1 (TR) = segment 0");
	assert.strictEqual(order[0], 1, "DOM 0 (TL) = segment 1");
	assert.strictEqual(order[2], 2, "DOM 2 (BL) = segment 2");
	assert.strictEqual(order[3], 3, "DOM 3 (BR) = segment 3");
});

QUnit.test("BottomLeft: all 4 DOM positions verified", (assert: Assert) => {
	// Vertical mirror of TL spiral: BL,BR,TR,TL
	const order = types.getSegmentDomOrder(2, 2, "BottomLeft", "Spiral");
	assert.strictEqual(order[2], 0, "DOM 2 (BL) = segment 0");
	assert.strictEqual(order[3], 1, "DOM 3 (BR) = segment 1");
	assert.strictEqual(order[1], 2, "DOM 1 (TR) = segment 2");
	assert.strictEqual(order[0], 3, "DOM 0 (TL) = segment 3");
});

QUnit.test("BottomRight: all 4 DOM positions verified", (assert: Assert) => {
	// Both-axes mirror of TL spiral: BR,BL,TL,TR
	const order = types.getSegmentDomOrder(2, 2, "BottomRight", "Spiral");
	assert.strictEqual(order[3], 0, "DOM 3 (BR) = segment 0");
	assert.strictEqual(order[2], 1, "DOM 2 (BL) = segment 1");
	assert.strictEqual(order[0], 2, "DOM 0 (TL) = segment 2");
	assert.strictEqual(order[1], 3, "DOM 1 (TR) = segment 3");
});

QUnit.test("each corner: every DOM position has exactly one segment", (assert: Assert) => {
	const corners: StartCorner[] = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
	for (const corner of corners) {
		const order = types.getSegmentDomOrder(2, 2, corner, "Spiral");
		assert.strictEqual(order.length, 4, `${corner}: array length is 4`);

		for (let dom = 0; dom < 4; dom++) {
			assert.ok(
				order[dom] >= 0 && order[dom] <= 3,
				`${corner}: DOM ${dom} has valid segment index ${order[dom]}`,
			);
		}
	}
});

QUnit.test("each corner: every segment index (0-3) appears exactly once", (assert: Assert) => {
	const corners: StartCorner[] = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
	for (const corner of corners) {
		const order = types.getSegmentDomOrder(2, 2, corner, "Spiral");
		const sorted = [...order].sort();
		assert.deepEqual(
			sorted,
			[0, 1, 2, 3],
			`${corner}: all segment indices 0-3 present exactly once`,
		);
	}
});

QUnit.test("segment 0 always occupies the start corner", (assert: Assert) => {
	const tlOrder = types.getSegmentDomOrder(2, 2, "TopLeft", "Spiral");
	assert.strictEqual(tlOrder[0], 0, "TopLeft: seg0 at TL (dom 0)");

	const trOrder = types.getSegmentDomOrder(2, 2, "TopRight", "Spiral");
	assert.strictEqual(trOrder[1], 0, "TopRight: seg0 at TR (dom 1)");

	const blOrder = types.getSegmentDomOrder(2, 2, "BottomLeft", "Spiral");
	assert.strictEqual(blOrder[2], 0, "BottomLeft: seg0 at BL (dom 2)");

	const brOrder = types.getSegmentDomOrder(2, 2, "BottomRight", "Spiral");
	assert.strictEqual(brOrder[3], 0, "BottomRight: seg0 at BR (dom 3)");
});

// =================================================================
// Regression tests for comprehensive review fixes
// =================================================================

// ============================================================
// Module: BinVis - regression: metadata associations
// ============================================================
QUnit.module("BinVis - regression: metadata associations");

QUnit.test("ariaLabelledBy association is declared", (assert: Assert) => {
	const metadata = BinVis.getMetadata();
	const assoc = metadata.getAssociation("ariaLabelledBy");
	assert.ok(assoc, "ariaLabelledBy association exists");
	assert.strictEqual(assoc?.multiple, true, "ariaLabelledBy is multiple");
	assert.strictEqual(
		assoc?.type,
		"sap.ui.core.Control",
		"ariaLabelledBy targets sap.ui.core.Control",
	);
});

QUnit.test("ariaLabelledBy can be set and retrieved", (assert: Assert) => {
	const bv = createBinVis({ ariaLabelledBy: ["titleLabel"] });
	const ids = bv.getAriaLabelledBy();
	assert.deepEqual(ids, ["titleLabel"], "Association set via constructor");
	bv.addAriaLabelledBy("descLabel");
	assert.deepEqual(bv.getAriaLabelledBy(), ["titleLabel", "descLabel"], "Second label appended");
	bv.destroy();
});

// ============================================================
// Module: BinVis - regression: ItemNavigation delegate
// ============================================================
let itemNavBv: InstanceType<typeof BinVis> | undefined;
const itemNavHooks = {
	afterEach: () => {
		if (itemNavBv && !itemNavBv.isDestroyed()) itemNavBv.destroy();
		itemNavBv = undefined;
	},
};
QUnit.module("BinVis - regression: ItemNavigation delegate", itemNavHooks);

QUnit.test("ItemNavigation delegate is created in init()", (assert: Assert) => {
	itemNavBv = createBinVis();
	const nav = itemNavBv.getItemNavigation();
	assert.ok(nav, "ItemNavigation instance exists after init()");
	assert.strictEqual(typeof nav?.setColumns, "function", "ItemNavigation has setColumns method");
});

QUnit.test("ItemNavigation is registered as event delegate", (assert: Assert) => {
	itemNavBv = createBinVis();
	const nav = itemNavBv.getItemNavigation();
	// Private UI5 field — aDelegates is an array of delegate entries
	const delegates =
		(itemNavBv as unknown as { aDelegates?: Array<{ oDelegate: unknown }> }).aDelegates ?? [];
	const found = delegates.some((d) => d.oDelegate === nav);
	assert.ok(found, "ItemNavigation appears in the control's aDelegates list");
});

QUnit.test(
	"onAfterRendering configures root DOM ref, items, and columns",
	async (assert: Assert) => {
		itemNavBv = createBinVis({
			columns: 3,
			rows: 2,
			segments: [
				createSegment({ key: "a", title: "A" }),
				createSegment({ key: "b", title: "B" }),
				createSegment({ key: "c", title: "C" }),
				createSegment({ key: "d", title: "D" }),
				createSegment({ key: "e", title: "E" }),
				createSegment({ key: "f", title: "F" }),
			],
		});
		itemNavBv.placeAt("qunit-fixture");
		await nextUIUpdate();

		const nav = itemNavBv.getItemNavigation();
		assert.ok(nav, "ItemNavigation delegate exists");
		assert.strictEqual(
			nav?.getRootDomRef(),
			itemNavBv.getDomRef(),
			"Root DOM ref is the control root",
		);
		const itemRefs = (nav?.getItemDomRefs() ?? []) as HTMLElement[];
		assert.strictEqual(itemRefs.length, 6, "All 6 cells are registered as items");
		// iColumns is a private field used by table-mode navigation
		assert.strictEqual(
			(nav as unknown as { iColumns: number }).iColumns,
			3,
			"Columns set on delegate",
		);
	},
);

QUnit.test(
	"destroy() tears down the ItemNavigation delegate",
	function (this: sinon.SinonSandbox, assert: Assert) {
		itemNavBv = createBinVis();
		const nav = itemNavBv.getItemNavigation();
		assert.ok(nav, "Delegate exists before destroy");
		const destroySpy = this.spy(nav!, "destroy");
		itemNavBv.destroy();
		assert.ok(destroySpy.calledOnce, "ItemNavigation.destroy was called");
		assert.strictEqual(itemNavBv.getItemNavigation(), undefined, "Delegate reference cleared");
	},
);

QUnit.test(
	"segment cells are rendered with tabindex=-1 so they are :sapFocusable",
	async (assert: Assert) => {
		itemNavBv = createBinVis({
			columns: 2,
			rows: 2,
			segments: [
				createSegment({ key: "a", title: "A" }),
				createSegment({ key: "b", title: "B" }),
			],
		});
		itemNavBv.placeAt("qunit-fixture");
		await nextUIUpdate();

		const segmentCells = (itemNavBv.getDomRef() as HTMLElement).querySelectorAll(
			"[data-binvis-key]",
		);
		assert.strictEqual(segmentCells.length, 2, "Two segment cells rendered");
		// ItemNavigation will have set one to 0 and the other to -1 in onAfterRendering
		const tabIndices = Array.from(segmentCells).map((el) => el.getAttribute("tabindex"));
		assert.ok(
			tabIndices.includes("0") || tabIndices.every((t) => t === "-1"),
			"At least one segment is focusable (tabindex 0 or managed by delegate)",
		);
		// None of the segment cells should be missing tabindex
		assert.ok(
			tabIndices.every((t) => t === "0" || t === "-1"),
			"All segment cells have tabindex attribute",
		);
	},
);

// ============================================================
// Module: BinVis - regression: accessibility in labels
// ============================================================
let a11yBv: InstanceType<typeof BinVis> | undefined;
const a11yHooks = {
	afterEach: () => {
		if (a11yBv && !a11yBv.isDestroyed()) a11yBv.destroy();
		a11yBv = undefined;
	},
};
QUnit.module("BinVis - regression: accessibility in labels", a11yHooks);

QUnit.test("state is included in aria-label alongside title", async (assert: Assert) => {
	a11yBv = createBinVis({
		columns: 2,
		rows: 2,
		segments: [createSegment({ key: "a", title: "Bin A", state: "full" })],
	});
	a11yBv.placeAt("qunit-fixture");
	await nextUIUpdate();

	const segDom = a11yBv.getSegments()[0].getDomRef() as HTMLElement;
	const label = segDom.getAttribute("aria-label") ?? "";
	assert.ok(label.includes("Bin A"), "Label contains title");
	assert.ok(label.includes("full"), "Label contains state");
});

QUnit.test("aria-label omitted entirely when title and state are empty", async (assert: Assert) => {
	a11yBv = createBinVis({
		columns: 2,
		rows: 2,
		segments: [createSegment({ key: "a" })],
	});
	a11yBv.placeAt("qunit-fixture");
	await nextUIUpdate();

	const segDom = a11yBv.getSegments()[0].getDomRef() as HTMLElement;
	assert.notOk(segDom.hasAttribute("aria-label"), "No aria-label when no title or state");
});

// ============================================================
// Module: BinVis - enum type validation
// ============================================================
QUnit.module("BinVis - enum type validation");

QUnit.test("StartCorner: valid values accepted", (assert: Assert) => {
	const bv = new BinVis();
	for (const value of ["TopLeft", "TopRight", "BottomLeft", "BottomRight"]) {
		bv.setProperty("startCorner", value);
		assert.strictEqual(bv.getStartCorner(), value, `accepts "${value}"`);
	}
	bv.destroy();
});

QUnit.test("StartCorner: invalid value throws", (assert: Assert) => {
	const bv = new BinVis();
	assert.throws(
		() => {
			bv.setProperty("startCorner", "diagonal");
		},
		/startCorner/,
		"rejects invalid value with property name in error",
	);
	bv.destroy();
});

QUnit.test("StartCorner: null resets to default", (assert: Assert) => {
	const bv = new BinVis();
	bv.setProperty("startCorner", "BottomRight");
	bv.setProperty("startCorner", null);
	assert.strictEqual(bv.getStartCorner(), "TopLeft", "null resets to default");
	bv.destroy();
});

QUnit.test("FillOrder: valid values accepted", (assert: Assert) => {
	const bv = new BinVis();
	for (const value of ["Spiral", "Row"]) {
		bv.setProperty("fillOrder", value);
		assert.strictEqual(bv.getFillOrder(), value, `accepts "${value}"`);
	}
	bv.destroy();
});

QUnit.test("FillOrder: invalid value throws", (assert: Assert) => {
	const bv = new BinVis();
	assert.throws(
		() => {
			bv.setProperty("fillOrder", "column");
		},
		/fillOrder/,
		"rejects invalid value with property name in error",
	);
	bv.destroy();
});

QUnit.test("FillOrder: null resets to default", (assert: Assert) => {
	const bv = new BinVis();
	bv.setProperty("fillOrder", "Row");
	bv.setProperty("fillOrder", null);
	assert.strictEqual(bv.getFillOrder(), "Spiral", "null resets to default");
	bv.destroy();
});
