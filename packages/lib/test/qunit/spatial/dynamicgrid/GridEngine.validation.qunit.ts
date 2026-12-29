import Log from "sap/base/Log";
import {
	calculateLayout,
	MAX_GRID_CELLS,
	type EngineItem,
} from "ui5/misc/util/spatial/dynamicgrid/GridEngine";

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

	assert.strictEqual(rects.length, 3, "Three rects returned for three inputs");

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

QUnit.test("rejects grids exceeding MAX_GRID_CELLS or non-positive/non-integer dims", (assert) => {
	const item: EngineItem = { gridX: 1, gridY: 1 };
	const huge = calculateLayout([item], MAX_GRID_CELLS + 1, 1);
	assert.strictEqual(huge[0].layout, null, "oversized grid returns unplaced rect");
	assert.strictEqual(huge[0].redistributed, false, "oversized grid does not mark redistributed");

	const exactCap = calculateLayout([item], 100, 100);
	assert.ok(exactCap[0].layout, "grid at exact MAX_GRID_CELLS boundary (100x100) is accepted");

	assert.strictEqual(calculateLayout([item], -3, 2)[0].layout, null, "negative maxCols rejected");
	assert.strictEqual(calculateLayout([item], 2, -3)[0].layout, null, "negative maxRows rejected");
	assert.strictEqual(
		calculateLayout([item], 2.5, 2)[0].layout,
		null,
		"fractional maxCols rejected",
	);
	assert.strictEqual(
		calculateLayout([item], 2, 2.5)[0].layout,
		null,
		"fractional maxRows rejected",
	);
});

QUnit.test("fractional spans are floored to safe integers", (assert) => {
	const a: EngineItem = { gridX: 1, gridY: 1, spanX: 1.7, spanY: 1.9 };
	const b: EngineItem = { gridX: 2, gridY: 1 };
	const rects = calculateLayout([a, b], 2, 2);
	assert.strictEqual(a.spanX, 1, "fractional spanX floored to 1");
	assert.strictEqual(a.spanY, 1, "fractional spanY floored to 1");
	assert.ok(
		rects[0].layout && rects[1].layout,
		"both items placed without fractional index corruption",
	);
});

QUnit.test("unknown runtime fillDirection and fillScope fall back to Row / All", (assert) => {
	const present: EngineItem = { gridX: 1, gridY: 1 };
	const bogus: EngineItem = {
		gridX: 2,
		gridY: 1,
		present: false,
		fillDirection: "Diagonal" as EngineItem["fillDirection"],
		fillScope: "Everyone" as EngineItem["fillScope"],
	};
	const rects = calculateLayout([present, bogus], 2, 1);
	assert.ok(
		rects[0].layout && Math.abs(rects[0].layout.width - 100) < 0.01,
		"present item absorbs row gap",
	);
	assert.strictEqual(rects[1].redistributed, true, "normalized Row gap absorbed");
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

QUnit.test(
	"spans clamp to the remaining grid for infinity and reset on invalid inputs",
	(assert) => {
		for (const [raw, width, height] of [
			[undefined, 1, 1],
			[NaN, 1, 1],
			[0, 1, 1],
			[-Infinity, 1, 1],
			[2.9, 2, 2],
			[Infinity, 4, 3],
		] as const) {
			const item = { gridX: 2, gridY: 2, spanX: raw, spanY: raw };
			const [rect] = calculateLayout([item], 5, 4);
			assert.deepEqual([item.spanX, item.spanY], [width, height], String(raw));
			assert.strictEqual(rect.layout?.height, height * 25, `height for ${String(raw)}`);
		}
		const stringItem = { gridX: 2, gridY: 2, spanX: "3", spanY: "2" };
		// @ts-expect-error JavaScript callers can supply string spans at runtime.
		const [rect] = calculateLayout([stringItem], 5, 4);
		assert.deepEqual([rect.item.spanX, rect.item.spanY], [1, 1], "numeric strings ignored");
	},
);

QUnit.test("unknown fill settings warn and use the same layout as omitted settings", (assert) => {
	const warnings: string[] = [];
	const warning = Log.warning;
	Log.warning = ((message: string) => warnings.push(message)) as typeof Log.warning;
	try {
		const cells = (gap: Partial<EngineItem>) =>
			calculateLayout(
				[
					{ gridX: 1, gridY: 1 },
					{ gridX: 2, gridY: 1, present: false, ...gap },
					{ gridX: 3, gridY: 1 },
				],
				3,
				1,
			).map((entry) => entry.layout);
		const defaults = cells({});
		assert.deepEqual(cells({ fillDirection: "Row", fillScope: "All" }), defaults);
		assert.deepEqual(warnings, []);
		assert.deepEqual(
			// @ts-expect-error Values arriving from JSON can lie outside the static unions.
			cells({ fillDirection: "Diagonal", fillScope: "Invalid" }),
			defaults,
		);
		assert.ok(warnings.some((m) => m.includes("invalid fillDirection")));
		assert.ok(warnings.some((m) => m.includes("invalid fillScope")));
	} finally {
		Log.warning = warning;
	}
});

QUnit.test("invalid grid dimensions and span 0 emit Log.warning", (assert: Assert) => {
	const messages: string[] = [];
	const origWarning = Log.warning;
	Log.warning = ((msg: string) => {
		messages.push(msg);
	}) as typeof Log.warning;
	try {
		calculateLayout([{ gridX: 1, gridY: 1 }], 0, 3);
		assert.ok(
			messages.some((m) => m.includes("invalid grid dimensions")),
			"logs warning for maxCols <= 0",
		);
		messages.length = 0;

		calculateLayout([{ gridX: 1, gridY: 1, spanX: 0, spanY: 1 }], 3, 3);
		assert.ok(
			messages.some((m) => m.includes("clamping span") && m.includes("0x1")),
			"logs clamping warning for spanX: 0",
		);
	} finally {
		Log.warning = origWarning;
	}
});

QUnit.test(
	"reports the rejected item and conflicting cell, even inside a present span",
	(assert: Assert) => {
		const calls: Array<[string, string | undefined, string | undefined]> = [];
		const origWarning = Log.warning;
		Log.warning = ((message: string, details?: string, component?: string) => {
			calls.push([message, details, component]);
		}) as typeof Log.warning;
		try {
			const items: EngineItem[] = [
				{ gridX: 1, gridY: 1, spanX: 2 },
				{ gridX: 2, gridY: 1, present: false },
				{ gridX: 2, gridY: 1, present: false, label: "second gap" },
				{ gridX: 2, gridY: 1, label: "overlap" },
				{ gridX: 0, gridY: 3 },
			];
			const rects = calculateLayout(items, 2, 1);
			assert.ok(rects[0].layout);
			assert.strictEqual(rects[1].redistributed, true);
			for (const { layout, redistributed } of rects.slice(2)) {
				assert.strictEqual(layout, null);
				assert.strictEqual(redistributed, false);
			}
			calculateLayout([], MAX_GRID_CELLS + 1, 1);
			assert.deepEqual(
				calls.map(([, label]) => label),
				["second gap", "overlap", "", ""],
			);
			assert.ok(calls[0][0].includes("cell (2,1)"));
			assert.ok(calls[1][0].includes("cell (2,1)"));
			assert.ok(calls[2][0].includes("(0,3)"));
			assert.ok(calls[3][0].includes(String(MAX_GRID_CELLS)));
			for (const [, , component] of calls) {
				assert.strictEqual(component, "ui5.misc.util.spatial.dynamicgrid.GridEngine");
			}
		} finally {
			Log.warning = origWarning;
		}
	},
);
