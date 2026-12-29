import {
	calculateLayout,
	type EngineItem,
	type EngineLayout,
	type EngineRect,
} from "ui5/misc/util/spatial/dynamicgrid/GridEngine";

// Engine rules the snapshot and fuzz suites do not pin down, one rule per test.

const TOLERANCE = 0.01;

/** A row-fill gap with neighbors scope; spread into items with their position. */
const NEIGHBORS: Partial<EngineItem> = {
	present: false,
	fillDirection: "Row",
	fillScope: "Neighbors",
};

function rectOf(rects: EngineRect[], item: EngineItem): EngineRect {
	const rect = rects.find((r) => r.item === item);
	if (!rect) throw new Error("no rect for item");
	return rect;
}

function assertLayout(
	assert: Assert,
	layout: EngineLayout | null,
	expected: Partial<EngineLayout>,
	message: string,
): void {
	if (!layout) {
		assert.ok(false, `${message}: not placed`);
		return;
	}
	for (const [key, value] of Object.entries(expected) as Array<[keyof EngineLayout, number]>) {
		assert.ok(
			Math.abs(layout[key] - value) < TOLERANCE,
			`${message}: ${key} ${layout[key]} ~ ${value}`,
		);
	}
}

QUnit.module("GridEngine - input guards");

QUnit.test("missing items or a zero dimension yields unplaced rects", (assert: Assert) => {
	const item: EngineItem = { gridX: 1, gridY: 1 };
	const unplaced = [{ item, layout: null, redistributed: false }];

	assert.deepEqual(calculateLayout(null, 2, 2), [], "null items");
	assert.deepEqual(calculateLayout(undefined, 2, 2), [], "undefined items");
	assert.deepEqual(calculateLayout([item], 0, 2), unplaced, "zero columns");
	assert.deepEqual(calculateLayout([item], 2, 0), unplaced, "zero rows");
});

QUnit.test("an absent item outside the rows is rejected", (assert: Assert) => {
	const above: EngineItem = { gridX: 1, gridY: 0, present: false, fillDirection: "Row" };
	const below: EngineItem = { gridX: 1, gridY: 3, present: false, fillDirection: "Row" };
	const inside: EngineItem = { gridX: 1, gridY: 1 };

	const rects = calculateLayout([above, below, inside], 1, 2);

	assert.strictEqual(rectOf(rects, above).redistributed, false, "gridY 0 rejected");
	assert.strictEqual(rectOf(rects, below).redistributed, false, "gridY beyond maxRows rejected");
	assertLayout(assert, rectOf(rects, inside).layout, { top: 0, height: 50 }, "valid item");
});

QUnit.test("an item claims only its own footprint", (assert: Assert) => {
	// Each later item sits directly above or left of an earlier one; the clash
	// checks must not look one row or column past the item's footprint.
	const lower: EngineItem = { gridX: 1, gridY: 2 };
	const upper: EngineItem = { gridX: 1, gridY: 1 };
	const rects = calculateLayout([lower, upper], 1, 2);
	assert.ok(rectOf(rects, upper).layout, "present item above a present item");

	const gapBelow: EngineItem = { gridX: 2, gridY: 2, present: false, fillDirection: "Row" };
	const gapAbove: EngineItem = { gridX: 2, gridY: 1, present: false, fillDirection: "Row" };
	const gapRight: EngineItem = { gridX: 4, gridY: 1, present: false, fillDirection: "Row" };
	const gapLeft: EngineItem = { gridX: 3, gridY: 1, present: false, fillDirection: "Row" };
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const b: EngineItem = { gridX: 1, gridY: 2 };
	const gaps = calculateLayout([gapBelow, gapAbove, gapRight, gapLeft, a, b], 4, 2);
	assert.strictEqual(
		rectOf(gaps, gapAbove).redistributed,
		true,
		"absent item above an absent item",
	);
	assert.strictEqual(
		rectOf(gaps, gapLeft).redistributed,
		true,
		"absent item left of an absent item",
	);
});

QUnit.test("a None cell is claimed: a later present item on it is rejected", (assert: Assert) => {
	const none: EngineItem = { gridX: 1, gridY: 1, present: false, fillDirection: "None" };
	const late: EngineItem = { gridX: 1, gridY: 1 };
	const other: EngineItem = { gridX: 2, gridY: 1 };

	const rects = calculateLayout([none, late, other], 2, 1);

	assert.strictEqual(rectOf(rects, late).layout, null, "present item on a None cell rejected");
});

QUnit.module("GridEngine - row fill");

QUnit.test("an absent item without fillDirection fills its row", (assert: Assert) => {
	// Row 2 has no present item, so a row-fill gap there stays unabsorbed.
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const b: EngineItem = { gridX: 2, gridY: 1 };
	const gap: EngineItem = { gridX: 1, gridY: 2, present: false };

	const rects = calculateLayout([a, b, gap], 2, 2);

	assert.strictEqual(
		rectOf(rects, gap).redistributed,
		false,
		"treated as a row gap in an empty row",
	);
});

QUnit.test(
	"an implicit gap defaults to row fill under the neighbors strategy",
	(assert: Assert) => {
		// 4x1: A | gap(Neighbors) | C | (no item). The implicit cell 4 is a default
		// row gap and goes to its only neighbor C.
		const a: EngineItem = { gridX: 1, gridY: 1 };
		const gap: EngineItem = { gridX: 2, gridY: 1, ...NEIGHBORS };
		const c: EngineItem = { gridX: 3, gridY: 1 };

		const rects = calculateLayout([a, gap, c], 4, 1);

		assertLayout(assert, rectOf(rects, a).layout, { left: 0, width: 37.5 }, "A");
		assertLayout(assert, rectOf(rects, c).layout, { left: 37.5, width: 62.5 }, "C");
	},
);

QUnit.test("a None cell in the last column bounds the row", (assert: Assert) => {
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const gap: EngineItem = { gridX: 2, gridY: 1, present: false, fillDirection: "Row" };
	const none: EngineItem = { gridX: 3, gridY: 1, present: false, fillDirection: "None" };

	const rects = calculateLayout([a, gap, none], 3, 1);

	assertLayout(assert, rectOf(rects, a).layout, { left: 0, width: 66.667 }, "A stops at None");
});

QUnit.test("a neighbors gap in the last column goes to its left neighbor", (assert: Assert) => {
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const b: EngineItem = { gridX: 2, gridY: 1 };
	const gap: EngineItem = { gridX: 3, gridY: 1, ...NEIGHBORS };

	const rects = calculateLayout([a, b, gap], 3, 1);

	assertLayout(assert, rectOf(rects, a).layout, { width: 33.333 }, "A keeps its column");
	assertLayout(assert, rectOf(rects, b).layout, { left: 33.333, width: 66.667 }, "B grows");
});

QUnit.test("a neighbors gap splits between both sides, down to column 1", (assert: Assert) => {
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const gap: EngineItem = { gridX: 2, gridY: 1, ...NEIGHBORS };
	const c: EngineItem = { gridX: 3, gridY: 1 };

	const rects = calculateLayout([a, gap, c], 3, 1);

	assertLayout(assert, rectOf(rects, a).layout, { left: 0, width: 50 }, "A");
	assertLayout(assert, rectOf(rects, c).layout, { left: 50, width: 50 }, "C");
});

QUnit.test("a wide neighbors gap scans across its own cells", (assert: Assert) => {
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const gap: EngineItem = { gridX: 2, gridY: 1, spanX: 3, ...NEIGHBORS };
	const e: EngineItem = { gridX: 5, gridY: 1 };

	const rects = calculateLayout([a, gap, e], 5, 1);

	assertLayout(assert, rectOf(rects, a).layout, { left: 0, width: 50 }, "A");
	assertLayout(assert, rectOf(rects, e).layout, { left: 50, width: 50 }, "E");
	assert.strictEqual(rectOf(rects, gap).redistributed, true, "every gap cell absorbed");
});

QUnit.test("a redundant neighbors gap inside a present item adds no width", (assert: Assert) => {
	// Only the real gap in column 4 is handed out; column 2 is A's own cell.
	const a: EngineItem = { gridX: 1, gridY: 1, spanX: 2 };
	const inside: EngineItem = { gridX: 2, gridY: 1, ...NEIGHBORS };
	const c: EngineItem = { gridX: 3, gridY: 1 };
	const gap: EngineItem = { gridX: 4, gridY: 1, ...NEIGHBORS };

	const rects = calculateLayout([a, inside, c, gap], 4, 1);

	assertLayout(assert, rectOf(rects, a).layout, { left: 0, width: 50 }, "A");
	assertLayout(assert, rectOf(rects, c).layout, { left: 50, width: 50 }, "C");
});

QUnit.test("only uncovered row gaps select the neighbors strategy", (assert: Assert) => {
	// The sole Neighbors rule sits on (1,1), which T's column fill covers, so
	// row 1 uses the all-scope spread: B and C share columns 2 to 4.
	const t: EngineItem = { gridX: 1, gridY: 1 };
	const covered: EngineItem = { gridX: 1, gridY: 1, ...NEIGHBORS };
	const colGap: EngineItem = { gridX: 1, gridY: 2, present: false, fillDirection: "Column" };
	const b: EngineItem = { gridX: 2, gridY: 1 };
	const c: EngineItem = { gridX: 3, gridY: 1 };
	const row2: EngineItem = { gridX: 2, gridY: 2, spanX: 3 };

	const rects = calculateLayout([t, covered, colGap, b, c, row2], 4, 2);

	assertLayout(assert, rectOf(rects, b).layout, { left: 25, width: 37.5 }, "B");
	assertLayout(assert, rectOf(rects, c).layout, { left: 62.5, width: 37.5 }, "C");
});

QUnit.test("a column gap's fillScope does not select the neighbors strategy", (assert: Assert) => {
	// Column 4 has no bins, so its column gap stays unabsorbed and becomes a
	// spacer; its Neighbors scope is ignored and A, B spread over columns 1-3.
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const b: EngineItem = { gridX: 2, gridY: 1 };
	const rowGap: EngineItem = { gridX: 3, gridY: 1, present: false, fillDirection: "Row" };
	const colGap: EngineItem = {
		gridX: 4,
		gridY: 1,
		present: false,
		fillDirection: "Column",
		fillScope: "Neighbors",
	};

	const rects = calculateLayout([a, b, rowGap, colGap], 4, 1);

	assertLayout(assert, rectOf(rects, a).layout, { left: 0, width: 37.5 }, "A");
	assertLayout(assert, rectOf(rects, b).layout, { left: 37.5, width: 37.5 }, "B");
});

QUnit.test("a row gap on a column-filled cell is left to the column", (assert: Assert) => {
	// Column 1: T grows over the column gap below it, so (1,1) is column
	// coverage. A redundant row gap declared on (1,1) must neither feed B nor
	// count as unabsorbed.
	const t: EngineItem = { gridX: 1, gridY: 1 };
	const rowGap: EngineItem = { gridX: 1, gridY: 1, ...NEIGHBORS };
	const colGap: EngineItem = { gridX: 1, gridY: 2, present: false, fillDirection: "Column" };
	const b: EngineItem = { gridX: 2, gridY: 1 };
	const neighborsGap: EngineItem = { gridX: 3, gridY: 1, ...NEIGHBORS };
	const c: EngineItem = { gridX: 2, gridY: 2, spanX: 2 };

	const rects = calculateLayout([t, rowGap, colGap, b, neighborsGap, c], 3, 2);

	assertLayout(assert, rectOf(rects, t).layout, { top: 0, height: 100 }, "T fills its column");
	assertLayout(assert, rectOf(rects, b).layout, { left: 33.333, width: 66.667 }, "B");
	assert.strictEqual(rectOf(rects, rowGap).redistributed, true, "the row gap is not unabsorbed");
});

QUnit.test("a fixed span selects all-scope fill only in the rows it crosses", (assert) => {
	// The leading gap wants Neighbors. In the first two rows the rigid
	// anchor divides off the trailing gap and forces proportional fill.
	const anchor: EngineItem = { gridX: 4, gridY: 1, spanX: 2, spanY: 2 };
	const rows = [1, 2, 3].map((gridY) => ({
		leading: { gridX: 1, gridY, ...NEIGHBORS },
		first: { gridX: 2, gridY },
		second: { gridX: 3, gridY },
		trailing: { gridX: 6, gridY, present: false },
	}));
	const items = rows.flatMap(({ leading, first, second, trailing }) => [
		trailing,
		second,
		first,
		leading,
	]);
	const rects = calculateLayout([...items, anchor], 6, 3);
	assertLayout(
		assert,
		rectOf(rects, anchor).layout,
		{
			left: 50,
			top: 0,
			width: 100 / 3,
			height: 200 / 3,
		},
		"the two-column anchor stays fixed",
	);
	for (const { first, second, trailing } of rows.slice(0, 2)) {
		assertLayout(assert, rectOf(rects, first).layout, { left: 0, width: 25 }, "left half");
		assertLayout(assert, rectOf(rects, second).layout, { left: 25, width: 25 }, "right half");
		assert.strictEqual(rectOf(rects, trailing).redistributed, false, "isolated gap");
	}
	const last = rows[2];
	assertLayout(
		assert,
		rectOf(rects, last.first).layout,
		{ left: 0, width: 100 / 3 },
		"nearest left",
	);
	assert.strictEqual(rectOf(rects, last.trailing).redistributed, true, "last row has no barrier");
});

QUnit.test("a row gap under a span-above item is covered by it", (assert: Assert) => {
	const a: EngineItem = { gridX: 1, gridY: 1, spanY: 2 };
	const under: EngineItem = { gridX: 1, gridY: 2, present: false, fillDirection: "Row" };
	const b: EngineItem = { gridX: 2, gridY: 1 };
	const c: EngineItem = { gridX: 2, gridY: 2 };

	const rects = calculateLayout([a, under, b, c], 2, 2);

	assertLayout(assert, rectOf(rects, c).layout, { left: 50, width: 50 }, "C stays beside A");
	assert.strictEqual(rectOf(rects, under).redistributed, true, "covered by A");
});

QUnit.module("GridEngine - column fill");

QUnit.test("a column gap in a row without present items is absorbed", (assert: Assert) => {
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const gap: EngineItem = { gridX: 1, gridY: 2, present: false, fillDirection: "Column" };

	const rects = calculateLayout([a, gap], 1, 2);

	assertLayout(assert, rectOf(rects, a).layout, { top: 0, height: 100 }, "A");
	assert.strictEqual(rectOf(rects, gap).redistributed, true, "not a row gap");
});

QUnit.test(
	"a multi-cell gap is redistributed only if every cell in its footprint is covered",
	(assert) => {
		const horizontal: EngineItem = {
			gridX: 1,
			gridY: 1,
			spanX: 2,
			present: false,
			fillDirection: "Column",
		};
		const vertical: EngineItem = {
			gridX: 1,
			gridY: 1,
			spanY: 2,
			present: false,
			fillDirection: "Row",
		};
		const lower = { gridX: 1, gridY: 2 };
		const right = { gridX: 2, gridY: 1 };
		const corner = { gridX: 2, gridY: 2 };
		for (const [gap, neighbor] of [
			[horizontal, lower],
			[vertical, right],
		] as const) {
			assert.strictEqual(calculateLayout([gap, neighbor], 2, 2)[0].redistributed, false);
			assert.strictEqual(
				calculateLayout([gap, neighbor, corner], 2, 2)[0].redistributed,
				true,
			);
		}
	},
);

QUnit.test("a column gap under another column's span stays a barrier", (assert: Assert) => {
	// P spans both columns of row 2, so the column gap at (2,2) is occupied:
	// T must not grow into it.
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const t: EngineItem = { gridX: 2, gridY: 1 };
	const p: EngineItem = { gridX: 1, gridY: 2, spanX: 2 };
	const gap: EngineItem = { gridX: 2, gridY: 2, present: false, fillDirection: "Column" };

	const rects = calculateLayout([a, t, p, gap], 2, 2);

	assertLayout(assert, rectOf(rects, t).layout, { top: 0, height: 50 }, "T keeps its row");
});

QUnit.test("an empty column's gap under another column's span is not a gap", (assert: Assert) => {
	const p: EngineItem = { gridX: 1, gridY: 1, spanX: 2 };
	const gap: EngineItem = { gridX: 2, gridY: 1, present: false, fillDirection: "Column" };

	const rects = calculateLayout([p, gap], 2, 1);

	assertLayout(assert, rectOf(rects, p).layout, { left: 0, width: 100 }, "P");
	assert.strictEqual(rectOf(rects, gap).redistributed, true, "covered by P");
});

QUnit.test("a bin above a wide anchor grows into the gap above it", (assert: Assert) => {
	// Column 1: gap, T, W (spanX 2). W is rigid, so T absorbs the gap alone.
	const gap: EngineItem = { gridX: 1, gridY: 1, present: false, fillDirection: "Column" };
	const t: EngineItem = { gridX: 1, gridY: 2 };
	const w: EngineItem = { gridX: 1, gridY: 3, spanX: 2 };
	const x: EngineItem = { gridX: 2, gridY: 1 };
	const y: EngineItem = { gridX: 2, gridY: 2 };

	const rects = calculateLayout([gap, t, w, x, y], 2, 3);

	assertLayout(assert, rectOf(rects, t).layout, { top: 0, height: 66.667 }, "T");
	assertLayout(assert, rectOf(rects, w).layout, { top: 66.667, height: 33.333 }, "W");
});

QUnit.test(
	"a column-filled column's unmoved bin still takes part in row fill",
	(assert: Assert) => {
		// Column 1 is column-filled (gap at row 3), but A's segment ends at the
		// None barrier, so A does not move vertically and widens into row 1's gap.
		const a: EngineItem = { gridX: 1, gridY: 1 };
		const none: EngineItem = { gridX: 1, gridY: 2, present: false, fillDirection: "None" };
		const colGap: EngineItem = { gridX: 1, gridY: 3, present: false, fillDirection: "Column" };
		const rowGap: EngineItem = { gridX: 2, gridY: 1, present: false, fillDirection: "Row" };
		const b: EngineItem = { gridX: 2, gridY: 2, spanY: 2 };

		const rects = calculateLayout([a, none, colGap, rowGap, b], 2, 3);

		assertLayout(
			assert,
			rectOf(rects, a).layout,
			{ top: 0, height: 33.333, left: 0, width: 100 },
			"A keeps its row and fills row 1",
		);
	},
);

QUnit.test("a right-to-left input still fills the leading row gap", (assert: Assert) => {
	const right: EngineItem = { gridX: 4, gridY: 1 };
	const left: EngineItem = { gridX: 2, gridY: 1 };
	const leading: EngineItem = { gridX: 1, gridY: 1, present: false, fillDirection: "Row" };
	const middle: EngineItem = { ...leading, gridX: 3 };
	const rects = calculateLayout([right, left, leading, middle], 4, 1);
	assert.strictEqual(
		rectOf(rects, leading).redistributed,
		true,
		"the left item covers the first column",
	);
	assert.strictEqual(
		rectOf(rects, middle).redistributed,
		true,
		"the right item covers the third column",
	);
	assertLayout(assert, rectOf(rects, left).layout, { left: 0, width: 50 }, "left");
	assertLayout(assert, rectOf(rects, right).layout, { left: 50, width: 50 }, "right");
});

QUnit.test("a gap reports absorption only inside its footprint", (assert: Assert) => {
	const wide: EngineItem = {
		gridX: 1,
		gridY: 1,
		spanX: 2,
		present: false,
		fillDirection: "Column",
	};
	const rows = calculateLayout([wide, { gridX: 1, gridY: 2 }, { gridX: 2, gridY: 2 }], 3, 2);
	assert.strictEqual(
		rectOf(rows, wide).redistributed,
		true,
		"the unused third column lies outside the gap",
	);
	const tall: EngineItem = { gridX: 1, gridY: 1, spanY: 2, present: false, fillDirection: "Row" };
	const columns = calculateLayout([tall, { gridX: 2, gridY: 1 }, { gridX: 2, gridY: 2 }], 2, 3);
	assert.strictEqual(
		rectOf(columns, tall).redistributed,
		true,
		"the unused third row lies outside the gap",
	);
});

QUnit.test("a tall absent item reports each of its rows", (assert: Assert) => {
	// Row 1 absorbs the gap, row 2 has no present item: not redistributed.
	const a: EngineItem = { gridX: 1, gridY: 1 };
	const gap: EngineItem = { gridX: 2, gridY: 1, spanY: 2, present: false, fillDirection: "Row" };
	const c: EngineItem = { gridX: 3, gridY: 1 };

	const rects = calculateLayout([a, gap, c], 3, 2);

	assert.strictEqual(rectOf(rects, gap).redistributed, false, "row 2 stays unabsorbed");
});

QUnit.module("GridEngine - redundant absent items and large-grid precision");

QUnit.test(
	"a redundant None absent item inside a present cell does not inject a phantom spacer",
	(assert: Assert) => {
		// Merge-recipe pattern: anchor A spans cols 1-2, absorbed cell (2,1) is
		// marked present=false, fillDirection="None", C sits at col 3, col 4 is a Row gap.
		const a: EngineItem = { gridX: 1, gridY: 1, spanX: 2 };
		const absorbed: EngineItem = { gridX: 2, gridY: 1, present: false, fillDirection: "None" };
		const c: EngineItem = { gridX: 3, gridY: 1 };
		const gap: EngineItem = { gridX: 4, gridY: 1, present: false, fillDirection: "Row" };

		const rects = calculateLayout([a, absorbed, c, gap], 4, 1);

		assertLayout(assert, rectOf(rects, a).layout, { left: 0, width: 66.667 }, "A grows to 2/3");
		assertLayout(
			assert,
			rectOf(rects, c).layout,
			{ left: 66.667, width: 33.333 },
			"C grows to 1/3",
		);
		assert.strictEqual(rectOf(rects, absorbed).redistributed, false, "None item stays false");
		assert.strictEqual(rectOf(rects, gap).redistributed, true, "real row gap absorbed");

		// Also verify a None absent item landing directly on a present item's anchor.
		const p: EngineItem = { gridX: 1, gridY: 1 };
		const sameAnchorNone: EngineItem = {
			gridX: 1,
			gridY: 1,
			present: false,
			fillDirection: "None",
		};
		const gap2: EngineItem = { gridX: 2, gridY: 1, present: false, fillDirection: "Row" };
		const rects2 = calculateLayout([p, sameAnchorNone, gap2], 2, 1);
		assertLayout(
			assert,
			rectOf(rects2, p).layout,
			{ left: 0, width: 100 },
			"P does not vanish",
		);
	},
);

QUnit.test(
	"a redundant Neighbors absent item inside a present cell does not switch the row to Neighbors",
	(assert: Assert) => {
		// 4x1: A (col 1), B (col 2) with redundant Neighbors gap on (2,1), C (col 3),
		// and an All-scope row gap at col 4. The redundant gap must not flip the row.
		const a: EngineItem = { gridX: 1, gridY: 1 };
		const b: EngineItem = { gridX: 2, gridY: 1 };
		const redundant: EngineItem = { gridX: 2, gridY: 1, ...NEIGHBORS };
		const c: EngineItem = { gridX: 3, gridY: 1 };
		const gap: EngineItem = { gridX: 4, gridY: 1, present: false, fillDirection: "Row" };

		const rects = calculateLayout([a, b, redundant, c, gap], 4, 1);

		assertLayout(
			assert,
			rectOf(rects, a).layout,
			{ left: 0, width: 33.333 },
			"A shares All-scope",
		);
		assertLayout(
			assert,
			rectOf(rects, b).layout,
			{ left: 33.333, width: 33.333 },
			"B shares All-scope",
		);
		assertLayout(
			assert,
			rectOf(rects, c).layout,
			{ left: 66.667, width: 33.333 },
			"C shares All-scope",
		);
	},
);

QUnit.test(
	"large grids near MAX_GRID_CELLS distribute sub-0.01% column deltas and detect row coverage",
	(assert: Assert) => {
		// 1x200 column with 1 column gap at row 200: each cell grows by ~0.0025% (< 0.01%).
		// Every cell, including row 1, must be repositioned consistently.
		const colItems: EngineItem[] = [];
		for (let r = 1; r <= 199; r++) {
			colItems.push({ gridX: 1, gridY: r });
		}
		const colGap: EngineItem = {
			gridX: 1,
			gridY: 200,
			present: false,
			fillDirection: "Column",
		};
		colItems.push(colGap);

		const colRects = calculateLayout(colItems, 1, 200);
		const expectedH = 100 / 199;
		assert.ok(
			Math.abs((colRects[0].layout?.height ?? 0) - expectedH) < 1e-6,
			`row 1 height is ${expectedH} (got ${colRects[0].layout?.height})`,
		);
		assert.strictEqual(rectOf(colRects, colGap).redistributed, true, "column gap absorbed");

		// 10000x1 row (colW = 0.01%) with 1 present item and 1 explicit row gap:
		// the gap must be detected as covered rather than lost to a 0.01% threshold.
		const widePresent: EngineItem = { gridX: 1, gridY: 1 };
		const wideGap: EngineItem = { gridX: 2, gridY: 1, present: false, fillDirection: "Row" };
		const wideRects = calculateLayout([widePresent, wideGap], 10_000, 1);
		assert.ok(
			Math.abs((wideRects[0].layout?.width ?? 0) - 100) < 1e-6,
			"wide grid present item absorbs entire row",
		);
		assert.strictEqual(
			rectOf(wideRects, wideGap).redistributed,
			true,
			"wide grid gap absorbed",
		);
	},
);
