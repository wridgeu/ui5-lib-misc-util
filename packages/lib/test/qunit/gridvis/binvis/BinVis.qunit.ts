sap.ui.define(
	[
		"ui5/misc/util/gridvis/binvis/BinVis",
		"ui5/misc/util/gridvis/binvis/BinVisSegment",
		"ui5/misc/util/gridvis/binvis/types",
	],
	(
		BinVis: typeof import("ui5/misc/util/gridvis/binvis/BinVis").default,
		BinVisSegment: typeof import("ui5/misc/util/gridvis/binvis/BinVisSegment").default,
		types: typeof import("ui5/misc/util/gridvis/binvis/types"),
	) => {
		"use strict";

		const { test, module } = QUnit;

		const createBinVis = (settings?: Record<string, unknown>) =>
			new (BinVis as any)(settings) as InstanceType<typeof BinVis>;
		const createSegment = (settings?: Record<string, unknown>) =>
			new (BinVisSegment as any)(settings) as InstanceType<typeof BinVisSegment>;

		module("BinVis", () => {
			test("should be loadable", (assert) => {
				assert.ok(BinVis, "Module loaded");
			});

			test("default startCorner is topLeft", (assert) => {
				const binVis = new BinVis();
				assert.strictEqual(binVis.getStartCorner(), "topLeft");
				binVis.destroy();
			});

			test("default columns is 2", (assert) => {
				const binVis = new BinVis();
				assert.strictEqual(binVis.getColumns(), 2, "Default columns");
				binVis.destroy();
			});

			test("default rows is 2", (assert) => {
				const binVis = new BinVis();
				assert.strictEqual(binVis.getRows(), 2, "Default rows");
				binVis.destroy();
			});

			test("default fillOrder is spiral", (assert) => {
				const binVis = new BinVis();
				assert.strictEqual(binVis.getFillOrder(), "spiral", "Default fillOrder");
				binVis.destroy();
			});

			test("custom columns and rows", (assert) => {
				const binVis = createBinVis({ columns: 3, rows: 3 });
				assert.strictEqual(binVis.getColumns(), 3, "Custom columns");
				assert.strictEqual(binVis.getRows(), 3, "Custom rows");
				binVis.destroy();
			});

			test("custom fillOrder", (assert) => {
				const binVis = createBinVis({ fillOrder: "row" });
				assert.strictEqual(binVis.getFillOrder(), "row", "Custom fillOrder");
				binVis.destroy();
			});

			test("4x2 dimensions", (assert) => {
				const binVis = createBinVis({ columns: 4, rows: 2 });
				assert.strictEqual(binVis.getColumns(), 4, "4 columns");
				assert.strictEqual(binVis.getRows(), 2, "2 rows");
				binVis.destroy();
			});

			test("segments aggregation", (assert) => {
				const binVis = new BinVis() as any;
				binVis.addSegment(new BinVisSegment({ key: "s1" } as any));
				binVis.addSegment(new BinVisSegment({ key: "s2" } as any));
				assert.strictEqual(binVis.getSegments().length, 2, "Two segments");
				binVis.destroy();
			});

			test("segment count can exceed 4", (assert) => {
				const binVis = createBinVis({ columns: 3, rows: 3 });
				for (let i = 0; i < 9; i++) {
					(binVis as any).addSegment(createSegment({ key: `s${i}` }));
				}
				assert.strictEqual(binVis.getSegments().length, 9, "Nine segments");
				binVis.destroy();
			});
		});

		module("getSegmentDomOrder - spiral 2x2", () => {
			test("topLeft: segments 0,1,2,3 map to TL,TR,BR,BL (matches original 2x2 behavior)", (assert) => {
				// Expected grid:
				// 0 1
				// 3 2
				const order = types.getSegmentDomOrder(2, 2, "topLeft", "spiral");
				assert.strictEqual(order[0], 0, "TL = segment 0");
				assert.strictEqual(order[1], 1, "TR = segment 1");
				assert.strictEqual(order[3], 2, "BR = segment 2");
				assert.strictEqual(order[2], 3, "BL = segment 3");
			});

			test("topRight: segment 0 in TR", (assert) => {
				const order = types.getSegmentDomOrder(2, 2, "topRight", "spiral");
				assert.strictEqual(order[1], 0, "TR = segment 0");
			});

			test("bottomRight: segment 0 in BR", (assert) => {
				const order = types.getSegmentDomOrder(2, 2, "bottomRight", "spiral");
				assert.strictEqual(order[3], 0, "BR = segment 0");
			});

			test("bottomLeft: segment 0 in BL", (assert) => {
				const order = types.getSegmentDomOrder(2, 2, "bottomLeft", "spiral");
				assert.strictEqual(order[2], 0, "BL = segment 0");
			});
		});

		module("getSegmentDomOrder - spiral 3x3", () => {
			test("topLeft: clockwise spiral from top-left", (assert) => {
				// Expected grid:
				// 0 1 2
				// 7 8 3
				// 6 5 4
				const order = types.getSegmentDomOrder(3, 3, "topLeft", "spiral");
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

			test("topRight: clockwise spiral from top-right", (assert) => {
				// Expected grid:
				// 2 1 0
				// 3 8 7
				// 4 5 6
				const order = types.getSegmentDomOrder(3, 3, "topRight", "spiral");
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

			test("bottomLeft: clockwise spiral from bottom-left", (assert) => {
				// Expected grid:
				// 6 5 4
				// 7 8 3
				// 0 1 2
				const order = types.getSegmentDomOrder(3, 3, "bottomLeft", "spiral");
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

			test("bottomRight: clockwise spiral from bottom-right", (assert) => {
				// Expected grid:
				// 4 5 6
				// 3 8 7
				// 2 1 0
				const order = types.getSegmentDomOrder(3, 3, "bottomRight", "spiral");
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

			test("all segment indices 0-8 appear exactly once for each corner", (assert) => {
				const corners: Array<import("ui5/misc/util/gridvis/binvis/types").StartCorner> = [
					"topLeft",
					"topRight",
					"bottomRight",
					"bottomLeft",
				];
				for (const corner of corners) {
					const order = types.getSegmentDomOrder(3, 3, corner, "spiral");
					assert.strictEqual(order.length, 9, `${corner}: array length is 9`);
					const sorted = [...order].sort((a, b) => a - b);
					assert.deepEqual(
						sorted,
						[0, 1, 2, 3, 4, 5, 6, 7, 8],
						`${corner}: all segment indices 0-8 present exactly once`,
					);
				}
			});
		});

		module("getSegmentDomOrder - row 3x3", () => {
			test("topLeft: row-major reading order", (assert) => {
				// Expected grid:
				// 0 1 2
				// 3 4 5
				// 6 7 8
				const order = types.getSegmentDomOrder(3, 3, "topLeft", "row");
				assert.deepEqual(order, [0, 1, 2, 3, 4, 5, 6, 7, 8], "Normal reading order");
			});

			test("topRight: right-to-left, top-to-bottom", (assert) => {
				// Expected grid:
				// 2 1 0
				// 5 4 3
				// 8 7 6
				const order = types.getSegmentDomOrder(3, 3, "topRight", "row");
				assert.deepEqual(order, [2, 1, 0, 5, 4, 3, 8, 7, 6], "Right-to-left rows");
			});

			test("bottomLeft: left-to-right, bottom-to-top", (assert) => {
				// Expected grid:
				// 6 7 8
				// 3 4 5
				// 0 1 2
				const order = types.getSegmentDomOrder(3, 3, "bottomLeft", "row");
				assert.deepEqual(order, [6, 7, 8, 3, 4, 5, 0, 1, 2], "Bottom-to-top rows");
			});

			test("bottomRight: right-to-left, bottom-to-top", (assert) => {
				// Expected grid:
				// 8 7 6
				// 5 4 3
				// 2 1 0
				const order = types.getSegmentDomOrder(3, 3, "bottomRight", "row");
				assert.deepEqual(order, [8, 7, 6, 5, 4, 3, 2, 1, 0], "Reversed reading order");
			});

			test("all segment indices 0-8 appear exactly once for each corner", (assert) => {
				const corners: Array<import("ui5/misc/util/gridvis/binvis/types").StartCorner> = [
					"topLeft",
					"topRight",
					"bottomRight",
					"bottomLeft",
				];
				for (const corner of corners) {
					const order = types.getSegmentDomOrder(3, 3, corner, "row");
					assert.strictEqual(order.length, 9, `${corner}: array length is 9`);
					const sorted = [...order].sort((a, b) => a - b);
					assert.deepEqual(
						sorted,
						[0, 1, 2, 3, 4, 5, 6, 7, 8],
						`${corner}: all segment indices 0-8 present exactly once`,
					);
				}
			});
		});

		module("getSegmentDomOrder - row 2x2", () => {
			test("topLeft: reading order", (assert) => {
				// 0 1
				// 2 3
				const order = types.getSegmentDomOrder(2, 2, "topLeft", "row");
				assert.deepEqual(order, [0, 1, 2, 3], "2x2 row topLeft");
			});

			test("bottomRight: reversed reading order", (assert) => {
				// 3 2
				// 1 0
				const order = types.getSegmentDomOrder(2, 2, "bottomRight", "row");
				assert.deepEqual(order, [3, 2, 1, 0], "2x2 row bottomRight");
			});
		});

		// =================================================================
		// Comprehensive additional tests
		// =================================================================

		module("BinVis - property defaults and setters", () => {
			test("startCorner default is topLeft", (assert) => {
				const bv = createBinVis();
				assert.strictEqual(bv.getStartCorner(), "topLeft", "Default startCorner");
				bv.destroy();
			});

			test("startCorner can be set to topRight", (assert) => {
				const bv = createBinVis({ startCorner: "topRight" });
				assert.strictEqual(bv.getStartCorner(), "topRight", "topRight");
				bv.destroy();
			});

			test("startCorner can be set to bottomLeft", (assert) => {
				const bv = createBinVis({ startCorner: "bottomLeft" });
				assert.strictEqual(bv.getStartCorner(), "bottomLeft", "bottomLeft");
				bv.destroy();
			});

			test("startCorner can be set to bottomRight", (assert) => {
				const bv = createBinVis({ startCorner: "bottomRight" });
				assert.strictEqual(bv.getStartCorner(), "bottomRight", "bottomRight");
				bv.destroy();
			});

			test("startCorner can be updated via setProperty", (assert) => {
				const bv = createBinVis();
				assert.strictEqual(bv.getStartCorner(), "topLeft", "Initial");
				bv.setProperty("startCorner", "bottomRight");
				assert.strictEqual(bv.getStartCorner(), "bottomRight", "Updated");
				bv.destroy();
			});

			test("columns can be updated via setProperty", (assert) => {
				const bv = createBinVis();
				assert.strictEqual(bv.getColumns(), 2, "Initial");
				bv.setProperty("columns", 5);
				assert.strictEqual(bv.getColumns(), 5, "Updated");
				bv.destroy();
			});

			test("rows can be updated via setProperty", (assert) => {
				const bv = createBinVis();
				assert.strictEqual(bv.getRows(), 2, "Initial");
				bv.setProperty("rows", 4);
				assert.strictEqual(bv.getRows(), 4, "Updated");
				bv.destroy();
			});

			test("fillOrder can be updated via setProperty", (assert) => {
				const bv = createBinVis();
				assert.strictEqual(bv.getFillOrder(), "spiral", "Initial");
				bv.setProperty("fillOrder", "row");
				assert.strictEqual(bv.getFillOrder(), "row", "Updated");
				bv.destroy();
			});
		});

		module("BinVis - segments aggregation operations", () => {
			test("getSegments returns empty array when no segments", (assert) => {
				const bv = createBinVis();
				const segs = bv.getSegments();
				assert.ok(Array.isArray(segs), "Returns an array");
				assert.strictEqual(segs.length, 0, "Empty array");
				bv.destroy();
			});

			test("addSegment adds segments incrementally", (assert) => {
				const bv = createBinVis();
				(bv as any).addSegment(createSegment({ key: "s1" }));
				assert.strictEqual(bv.getSegments().length, 1, "After first add");

				(bv as any).addSegment(createSegment({ key: "s2" }));
				assert.strictEqual(bv.getSegments().length, 2, "After second add");
				bv.destroy();
			});

			test("removeSegment removes specific segment", (assert) => {
				const bv = createBinVis();
				const s1 = createSegment({ key: "s1" });
				const s2 = createSegment({ key: "s2" });
				(bv as any).addSegment(s1);
				(bv as any).addSegment(s2);

				(bv as any).removeSegment(s1);
				assert.strictEqual(bv.getSegments().length, 1, "One segment remaining");
				assert.strictEqual(bv.getSegments()[0].getKey(), "s2", "Correct segment remains");

				s1.destroy();
				bv.destroy();
			});

			test("destroySegments removes and destroys all", (assert) => {
				const bv = createBinVis();
				(bv as any).addSegment(createSegment({ key: "s1" }));
				(bv as any).addSegment(createSegment({ key: "s2" }));
				(bv as any).addSegment(createSegment({ key: "s3" }));
				assert.strictEqual(bv.getSegments().length, 3, "Three segments");

				(bv as any).destroySegments();
				assert.strictEqual(bv.getSegments().length, 0, "All segments destroyed");
				bv.destroy();
			});

			test("0 segments", (assert) => {
				const bv = createBinVis();
				assert.strictEqual(bv.getSegments().length, 0, "Zero segments");
				bv.destroy();
			});

			test("1 segment", (assert) => {
				const bv = createBinVis();
				(bv as any).addSegment(createSegment({ key: "only" }));
				assert.strictEqual(bv.getSegments().length, 1, "One segment");
				assert.strictEqual(bv.getSegments()[0].getKey(), "only", "Correct key");
				bv.destroy();
			});

			test("2 segments", (assert) => {
				const bv = createBinVis();
				(bv as any).addSegment(createSegment({ key: "a" }));
				(bv as any).addSegment(createSegment({ key: "b" }));
				assert.strictEqual(bv.getSegments().length, 2, "Two segments");
				bv.destroy();
			});

			test("3 segments", (assert) => {
				const bv = createBinVis();
				(bv as any).addSegment(createSegment({ key: "a" }));
				(bv as any).addSegment(createSegment({ key: "b" }));
				(bv as any).addSegment(createSegment({ key: "c" }));
				assert.strictEqual(bv.getSegments().length, 3, "Three segments");
				bv.destroy();
			});

			test("4 segments (full 2x2)", (assert) => {
				const bv = createBinVis();
				(bv as any).addSegment(createSegment({ key: "a" }));
				(bv as any).addSegment(createSegment({ key: "b" }));
				(bv as any).addSegment(createSegment({ key: "c" }));
				(bv as any).addSegment(createSegment({ key: "d" }));
				assert.strictEqual(bv.getSegments().length, 4, "Four segments");
				const keys = bv.getSegments().map((s) => s.getKey());
				assert.deepEqual(keys, ["a", "b", "c", "d"], "Order preserved");
				bv.destroy();
			});

			test("9 segments (full 3x3)", (assert) => {
				const bv = createBinVis({ columns: 3, rows: 3 });
				for (let i = 0; i < 9; i++) {
					(bv as any).addSegment(createSegment({ key: `seg${i}` }));
				}
				assert.strictEqual(bv.getSegments().length, 9, "Nine segments");
				bv.destroy();
			});

			test("constructor with segments via settings", (assert) => {
				const bv = createBinVis({
					startCorner: "topRight",
					columns: 3,
					rows: 3,
					fillOrder: "row",
					segments: [createSegment({ key: "x" }), createSegment({ key: "y" })],
				});
				assert.strictEqual(bv.getSegments().length, 2, "Two segments from constructor");
				assert.strictEqual(bv.getStartCorner(), "topRight", "startCorner from constructor");
				assert.strictEqual(bv.getColumns(), 3, "columns from constructor");
				assert.strictEqual(bv.getRows(), 3, "rows from constructor");
				assert.strictEqual(bv.getFillOrder(), "row", "fillOrder from constructor");
				bv.destroy();
			});
		});

		module("getSegmentDomOrder - comprehensive corner verification (spiral 2x2)", () => {
			// DOM positions in 2x2 grid: 0=TL, 1=TR, 2=BL, 3=BR
			// Spiral walks the perimeter from the start corner, mirroring the
			// canonical top-left spiral to reach the other corners.

			test("topLeft: all 4 DOM positions verified", (assert) => {
				// Spiral from TL: right->down->left->up => TL,TR,BR,BL
				const order = types.getSegmentDomOrder(2, 2, "topLeft", "spiral");
				assert.strictEqual(order[0], 0, "DOM 0 (TL) = segment 0");
				assert.strictEqual(order[1], 1, "DOM 1 (TR) = segment 1");
				assert.strictEqual(order[3], 2, "DOM 3 (BR) = segment 2");
				assert.strictEqual(order[2], 3, "DOM 2 (BL) = segment 3");
			});

			test("topRight: all 4 DOM positions verified", (assert) => {
				// Horizontal mirror of TL spiral: TR,TL,BL,BR
				const order = types.getSegmentDomOrder(2, 2, "topRight", "spiral");
				assert.strictEqual(order[1], 0, "DOM 1 (TR) = segment 0");
				assert.strictEqual(order[0], 1, "DOM 0 (TL) = segment 1");
				assert.strictEqual(order[2], 2, "DOM 2 (BL) = segment 2");
				assert.strictEqual(order[3], 3, "DOM 3 (BR) = segment 3");
			});

			test("bottomLeft: all 4 DOM positions verified", (assert) => {
				// Vertical mirror of TL spiral: BL,BR,TR,TL
				const order = types.getSegmentDomOrder(2, 2, "bottomLeft", "spiral");
				assert.strictEqual(order[2], 0, "DOM 2 (BL) = segment 0");
				assert.strictEqual(order[3], 1, "DOM 3 (BR) = segment 1");
				assert.strictEqual(order[1], 2, "DOM 1 (TR) = segment 2");
				assert.strictEqual(order[0], 3, "DOM 0 (TL) = segment 3");
			});

			test("bottomRight: all 4 DOM positions verified", (assert) => {
				// Both-axes mirror of TL spiral: BR,BL,TL,TR
				const order = types.getSegmentDomOrder(2, 2, "bottomRight", "spiral");
				assert.strictEqual(order[3], 0, "DOM 3 (BR) = segment 0");
				assert.strictEqual(order[2], 1, "DOM 2 (BL) = segment 1");
				assert.strictEqual(order[0], 2, "DOM 0 (TL) = segment 2");
				assert.strictEqual(order[1], 3, "DOM 1 (TR) = segment 3");
			});

			test("each corner: every DOM position has exactly one segment", (assert) => {
				const corners: Array<import("ui5/misc/util/gridvis/binvis/types").StartCorner> = [
					"topLeft",
					"topRight",
					"bottomRight",
					"bottomLeft",
				];
				for (const corner of corners) {
					const order = types.getSegmentDomOrder(2, 2, corner, "spiral");
					assert.strictEqual(order.length, 4, `${corner}: array length is 4`);

					for (let dom = 0; dom < 4; dom++) {
						assert.ok(
							order[dom] >= 0 && order[dom] <= 3,
							`${corner}: DOM ${dom} has valid segment index ${order[dom]}`,
						);
					}
				}
			});

			test("each corner: every segment index (0-3) appears exactly once", (assert) => {
				const corners: Array<import("ui5/misc/util/gridvis/binvis/types").StartCorner> = [
					"topLeft",
					"topRight",
					"bottomRight",
					"bottomLeft",
				];
				for (const corner of corners) {
					const order = types.getSegmentDomOrder(2, 2, corner, "spiral");
					const sorted = [...order].sort();
					assert.deepEqual(
						sorted,
						[0, 1, 2, 3],
						`${corner}: all segment indices 0-3 present exactly once`,
					);
				}
			});

			test("segment 0 always occupies the start corner", (assert) => {
				const tlOrder = types.getSegmentDomOrder(2, 2, "topLeft", "spiral");
				assert.strictEqual(tlOrder[0], 0, "topLeft: seg0 at TL (dom 0)");

				const trOrder = types.getSegmentDomOrder(2, 2, "topRight", "spiral");
				assert.strictEqual(trOrder[1], 0, "topRight: seg0 at TR (dom 1)");

				const blOrder = types.getSegmentDomOrder(2, 2, "bottomLeft", "spiral");
				assert.strictEqual(blOrder[2], 0, "bottomLeft: seg0 at BL (dom 2)");

				const brOrder = types.getSegmentDomOrder(2, 2, "bottomRight", "spiral");
				assert.strictEqual(brOrder[3], 0, "bottomRight: seg0 at BR (dom 3)");
			});
		});

		// =================================================================
		// Regression tests for comprehensive review fixes
		// =================================================================

		module("BinVis - regression: metadata associations", () => {
			test("ariaLabelledBy association is declared", (assert) => {
				const metadata = (BinVis as any).getMetadata();
				const assoc = metadata.getAssociation("ariaLabelledBy");
				assert.ok(assoc, "ariaLabelledBy association exists");
				assert.strictEqual(assoc.multiple, true, "ariaLabelledBy is multiple");
				assert.strictEqual(
					assoc.type,
					"sap.ui.core.Control",
					"ariaLabelledBy targets sap.ui.core.Control",
				);
			});

			test("ariaLabelledBy can be set and retrieved", (assert) => {
				const bv = createBinVis({ ariaLabelledBy: ["titleLabel"] });
				const ids = (bv as any).getAriaLabelledBy() as string[];
				assert.deepEqual(ids, ["titleLabel"], "Association set via constructor");
				(bv as any).addAriaLabelledBy("descLabel");
				assert.deepEqual(
					(bv as any).getAriaLabelledBy(),
					["titleLabel", "descLabel"],
					"Second label appended",
				);
				bv.destroy();
			});
		});

		module("BinVis - regression: ItemNavigation delegate", (hooks) => {
			let bv: InstanceType<typeof BinVis>;
			hooks.afterEach(() => {
				if (bv && !bv.isDestroyed()) bv.destroy();
			});

			test("ItemNavigation delegate is created in init()", (assert) => {
				bv = createBinVis();
				const nav = bv.getItemNavigation();
				assert.ok(nav, "ItemNavigation instance exists after init()");
				assert.strictEqual(
					typeof (nav as any).setColumns,
					"function",
					"ItemNavigation has setColumns method",
				);
			});

			test("ItemNavigation is registered as event delegate", (assert) => {
				bv = createBinVis();
				const nav = bv.getItemNavigation();
				// Private UI5 field — aDelegates is an array of delegate entries
				const delegates = ((bv as any).aDelegates ?? []) as Array<{ oDelegate: unknown }>;
				const found = delegates.some((d) => d.oDelegate === nav);
				assert.ok(found, "ItemNavigation appears in the control's aDelegates list");
			});

			test("onAfterRendering configures root DOM ref, items, and columns", (assert) => {
				bv = createBinVis({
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
				(bv as any).placeAt("qunit-fixture");
				sap.ui.getCore().applyChanges();

				const nav = bv.getItemNavigation() as any;
				assert.strictEqual(
					nav.getRootDomRef(),
					bv.getDomRef(),
					"Root DOM ref is the control root",
				);
				const itemRefs = nav.getItemDomRefs() as HTMLElement[];
				assert.strictEqual(itemRefs.length, 6, "All 6 cells are registered as items");
				// iColumns is a private field used by table-mode navigation
				assert.strictEqual(nav.iColumns, 3, "Columns set on delegate");
			});

			test("destroy() tears down the ItemNavigation delegate", (assert) => {
				bv = createBinVis();
				const nav = bv.getItemNavigation() as any;
				assert.ok(nav, "Delegate exists before destroy");
				const destroySpy = sinon.spy(nav, "destroy");
				bv.destroy();
				assert.ok(destroySpy.calledOnce, "ItemNavigation.destroy was called");
				assert.strictEqual(bv.getItemNavigation(), undefined, "Delegate reference cleared");
			});

			test("segment cells are rendered with tabindex=-1 so they are :sapFocusable", (assert) => {
				bv = createBinVis({
					columns: 2,
					rows: 2,
					segments: [
						createSegment({ key: "a", title: "A" }),
						createSegment({ key: "b", title: "B" }),
					],
				});
				(bv as any).placeAt("qunit-fixture");
				sap.ui.getCore().applyChanges();

				const segmentCells = (bv.getDomRef() as HTMLElement).querySelectorAll(
					"[data-binvis-key]",
				);
				assert.strictEqual(segmentCells.length, 2, "Two segment cells rendered");
				// ItemNavigation will have set one to 0 and the other to -1 in onAfterRendering
				const tabIndices = Array.from(segmentCells).map((el) =>
					el.getAttribute("tabindex"),
				);
				assert.ok(
					tabIndices.includes("0") || tabIndices.every((t) => t === "-1"),
					"At least one segment is focusable (tabindex 0 or managed by delegate)",
				);
				// None of the segment cells should be missing tabindex
				assert.ok(
					tabIndices.every((t) => t === "0" || t === "-1"),
					"All segment cells have tabindex attribute",
				);
			});
		});

		module("BinVis - regression: accessibility in labels", (hooks) => {
			let bv: InstanceType<typeof BinVis>;
			hooks.afterEach(() => {
				if (bv && !bv.isDestroyed()) bv.destroy();
			});

			test("state is included in aria-label alongside title", (assert) => {
				bv = createBinVis({
					columns: 2,
					rows: 2,
					segments: [createSegment({ key: "a", title: "Bin A", state: "full" })],
				});
				(bv as any).placeAt("qunit-fixture");
				sap.ui.getCore().applyChanges();

				const segDom = bv.getSegments()[0].getDomRef() as HTMLElement;
				const label = segDom.getAttribute("aria-label") ?? "";
				assert.ok(label.includes("Bin A"), "Label contains title");
				assert.ok(label.includes("full"), "Label contains state");
			});

			test("aria-label omitted entirely when title and state are empty", (assert) => {
				bv = createBinVis({
					columns: 2,
					rows: 2,
					segments: [createSegment({ key: "a" })],
				});
				(bv as any).placeAt("qunit-fixture");
				sap.ui.getCore().applyChanges();

				const segDom = bv.getSegments()[0].getDomRef() as HTMLElement;
				assert.notOk(
					segDom.hasAttribute("aria-label"),
					"No aria-label when no title or state",
				);
			});
		});
	},
);
