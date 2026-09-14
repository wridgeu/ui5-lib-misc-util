import { calculateLayout, type EngineItem } from "ui5/misc/util/gridvis/dynamicgrid/GridEngine";

QUnit.module("GridEngine - Phase 0 input validation");

QUnit.test("two overlapping absent items: second is rejected, first wins", (assert: Assert) => {
	const a: EngineItem = {
		gridX: 1,
		gridY: 1,
		spanX: 2,
		spanY: 1,
		present: false,
		fillDirection: "Row",
	};
	const b: EngineItem = {
		gridX: 2,
		gridY: 1,
		spanX: 1,
		spanY: 1,
		present: false,
		fillDirection: "Column",
	};
	const c: EngineItem = { gridX: 3, gridY: 1, spanX: 1, spanY: 1 };

	const rects = calculateLayout([a, b, c], 4, 1);

	// All three input items get an EngineRect entry (engine returns one per
	// input item, in order).
	assert.strictEqual(rects.length, 3, "Three rects returned for three inputs");

	// The first absent item is processed normally.
	assert.strictEqual(rects[0].item, a, "rects[0] is item a (input order preserved)");
	assert.strictEqual(rects[0].layout, null, "Absent items always have null layout");

	// The overlapping second absent item is rejected; in particular, its
	// fillDirection must NOT have replaced item a's redistribution rule.
	// Pin the consequence at the present item: with item a's "Row" rule
	// surviving across cells (1,1) and (2,1), and the default "Row" rule at
	// the empty cell (4,1), c is the sole flex cell in the row and absorbs
	// every column -- width 100%. If b's "Column" rule had overwritten cell
	// (2,1), the row pass would treat that cell as a barrier spacer, leaving
	// c with at most ~50% width. The width assertion is what distinguishes
	// "first rule wins" from "second rule wins"; without it the test admits
	// both outcomes.
	const cRect = rects.find((r) => r.item === c);
	assert.ok(cRect?.layout, "Present item c was placed");
	assert.ok(
		cRect?.layout && Math.abs(cRect.layout.width - 100) < 0.01,
		`Item c absorbed full row width under item a's "Row" rule (got ${cRect?.layout?.width})`,
	);
});

QUnit.test(
	"absent item overlapping a present item is allowed (redundant declaration)",
	(assert: Assert) => {
		// Some consumers enumerate every grid cell as `present | absent`. An
		// absent declaration that lands inside a present span is legitimately
		// redundant (the cell is already covered) but still propagates its
		// fillDirection hint to the redistribution phases. Phase 0 must
		// accept this pattern without rejecting the absent item.
		const present: EngineItem = { gridX: 1, gridY: 1, spanX: 2, spanY: 1 };
		const absent: EngineItem = {
			gridX: 1,
			gridY: 1,
			spanX: 1,
			spanY: 1,
			present: false,
			fillDirection: "Row",
		};
		const rects = calculateLayout([present, absent], 3, 1);
		assert.strictEqual(rects.length, 2, "Two rects returned");
		assert.ok(rects[0].layout, "Present item placed");
		assert.strictEqual(rects[1].layout, null, "Absent item has null layout");
		// Rejected items report `redistributed: false`; an accepted absent item
		// whose cell sits inside the present span is absorbed.
		assert.strictEqual(rects[1].redistributed, true, "Absent item accepted (gap absorbed)");
	},
);

QUnit.test(
	"present item sharing an anchor with an accepted present item is rejected (null layout)",
	(assert: Assert) => {
		const rects = calculateLayout(
			[
				{ gridX: 1, gridY: 1 },
				{ gridX: 1, gridY: 1, spanX: 2 },
			],
			3,
			1,
		);
		assert.ok(rects[0].layout, "First item placed");
		assert.strictEqual(
			rects[1].layout,
			null,
			"Rejected item does not inherit the anchor's rect",
		);
	},
);

QUnit.test("rejected absent items report redistributed: false", (assert: Assert) => {
	const clashing = calculateLayout(
		[
			{ gridX: 1, gridY: 1 },
			{ gridX: 2, gridY: 1, present: false, fillDirection: "None" },
			{ gridX: 2, gridY: 1, present: false, fillDirection: "Row" },
			{ gridX: 3, gridY: 1 },
		],
		3,
		1,
	);
	assert.strictEqual(clashing[1].redistributed, false, "Accepted None item keeps its gap");
	assert.strictEqual(
		clashing[2].redistributed,
		false,
		"Clashing absent item is not redistributed",
	);

	const outOfRange = calculateLayout(
		[{ gridX: 9, gridY: 1, present: false, fillDirection: "Row" }],
		3,
		1,
	);
	assert.strictEqual(
		outOfRange[0].redistributed,
		false,
		"Out-of-range absent item is not redistributed",
	);
});

QUnit.test("present item overlapping an absent item is rejected", (assert: Assert) => {
	// Reverse order: absent item lands first, present item collides with the
	// gap rule.
	const absent: EngineItem = {
		gridX: 1,
		gridY: 1,
		spanX: 2,
		spanY: 1,
		present: false,
		fillDirection: "Row",
	};
	const present: EngineItem = { gridX: 1, gridY: 1, spanX: 1, spanY: 1 };
	const rects = calculateLayout([absent, present], 3, 1);
	assert.strictEqual(rects.length, 2, "Two rects returned");
	assert.strictEqual(rects[1].layout, null, "Colliding present item rejected (no layout)");
});

QUnit.module("GridEngine - mutation contract");

QUnit.test("Phase 0 may clamp spanX/spanY on input items, including absent", (assert: Assert) => {
	// The contract documented on `calculateLayout` says Phase 0 may write
	// back clamped spans to the input item objects.
	const oversized: EngineItem = { gridX: 2, gridY: 2, spanX: 99, spanY: 99 };
	const oversizedAbsent: EngineItem = {
		gridX: 4,
		gridY: 4,
		spanX: 99,
		spanY: 99,
		present: false,
		fillDirection: "Row",
	};
	calculateLayout([oversized, oversizedAbsent], 4, 4);
	assert.strictEqual(
		oversized.spanX,
		3,
		"Present spanX clamped to grid remainder (4 - 2 + 1 = 3)",
	);
	assert.strictEqual(oversized.spanY, 3, "Present spanY clamped to grid remainder");
	assert.strictEqual(oversizedAbsent.spanX, 1, "Absent spanX clamped to grid remainder");
	assert.strictEqual(oversizedAbsent.spanY, 1, "Absent spanY clamped to grid remainder");
});
