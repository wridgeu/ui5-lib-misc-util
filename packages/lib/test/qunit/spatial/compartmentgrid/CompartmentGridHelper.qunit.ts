import {
	applySpanAnchorShift,
	applyStartCorner,
	checkCollision,
	clampSpan,
	parseLogPos,
} from "ui5/misc/util/spatial/compartmentgrid/CompartmentGridHelper";

QUnit.module("CompartmentGridHelper - parseLogPos");

QUnit.test("out-of-range or malformed returns null", (assert: Assert) => {
	assert.strictEqual(parseLogPos(0), null);
	assert.strictEqual(parseLogPos(1), null, "< 11");
	assert.strictEqual(parseLogPos(100), null, "> 99");
	assert.strictEqual(parseLogPos(1.5), null, "non-integer");
});

QUnit.test("every logPos divisible by 10 within envelope is rejected", (assert: Assert) => {
	for (let tens = 1; tens <= 9; tens++) {
		assert.strictEqual(parseLogPos(tens * 10), null, `row ${tens}, col 0 is invalid`);
	}
});

QUnit.test("every non-zero row/col pair in 11..99 parses to matching coords", (assert: Assert) => {
	for (let row = 1; row <= 9; row++) {
		for (let col = 1; col <= 9; col++) {
			assert.deepEqual(parseLogPos(row * 10 + col), { row, col }, `logPos ${row * 10 + col}`);
		}
	}
});

QUnit.module("CompartmentGridHelper - applyStartCorner");

QUnit.test("TopLeft is identity", (assert: Assert) => {
	assert.deepEqual(applyStartCorner(2, 3, 4, 4, "TopLeft"), { row: 2, col: 3 });
});

QUnit.test("TopRight mirrors col", (assert: Assert) => {
	assert.deepEqual(applyStartCorner(1, 1, 2, 2, "TopRight"), { row: 1, col: 2 });
	assert.deepEqual(applyStartCorner(2, 2, 2, 2, "TopRight"), { row: 2, col: 1 });
});

QUnit.test("BottomLeft mirrors row", (assert: Assert) => {
	assert.deepEqual(applyStartCorner(1, 1, 2, 2, "BottomLeft"), { row: 2, col: 1 });
});

QUnit.test("BottomRight mirrors both", (assert: Assert) => {
	assert.deepEqual(applyStartCorner(1, 1, 2, 2, "BottomRight"), { row: 2, col: 2 });
});

QUnit.module("CompartmentGridHelper - clampSpan");

QUnit.test("clamp reduces overflow; never below 1", (assert: Assert) => {
	assert.deepEqual(clampSpan(1, 1, 1, 1, 2, 2), { columnSpan: 1, rowSpan: 1 });
	assert.deepEqual(clampSpan(1, 1, 3, 3, 2, 2), { columnSpan: 2, rowSpan: 2 });
	assert.deepEqual(clampSpan(2, 2, 2, 2, 2, 2), { columnSpan: 1, rowSpan: 1 });
	assert.deepEqual(clampSpan(2, 2, 0, 0, 2, 2), { columnSpan: 1, rowSpan: 1 }, "min 1");
});

QUnit.module("CompartmentGridHelper - checkCollision");

QUnit.test("empty existing list always fits", (assert: Assert) => {
	const r = checkCollision(1, 1, 1, 1, []);
	assert.strictEqual(r.fits, true);
	assert.deepEqual(r.overlapping, []);
});

QUnit.test("disjoint rects fit", (assert: Assert) => {
	const existing = [{ col: 1, row: 1, columnSpan: 1, rowSpan: 1 }];
	const r = checkCollision(2, 1, 1, 1, existing);
	assert.strictEqual(r.fits, true);
});

QUnit.test("overlap detected with single prior", (assert: Assert) => {
	const existing = [{ col: 1, row: 1, columnSpan: 2, rowSpan: 1 }];
	const r = checkCollision(2, 1, 1, 1, existing);
	assert.strictEqual(r.fits, false);
	assert.deepEqual(r.overlapping, [0]);
});

QUnit.test("overlap detected across multiple priors", (assert: Assert) => {
	const existing = [
		{ col: 1, row: 1, columnSpan: 2, rowSpan: 1 },
		{ col: 3, row: 1, columnSpan: 1, rowSpan: 2 },
	];
	const r = checkCollision(1, 1, 3, 2, existing);
	assert.strictEqual(r.fits, false);
	assert.deepEqual(r.overlapping, [0, 1]);
});

QUnit.module("CompartmentGridHelper - applySpanAnchorShift");

QUnit.test("TopLeft does not shift the visual anchor", (assert: Assert) => {
	// 2x3 span anchored at visual (col=2, row=2): no mirroring, no shift.
	assert.deepEqual(applySpanAnchorShift(2, 2, 2, 3, "TopLeft"), {
		visualCol: 2,
		visualRow: 2,
	});
});

QUnit.test("TopRight shifts col back by columnSpan - 1", (assert: Assert) => {
	// applyStartCorner mirrors a logPos (row=1, col=1) on a 4x4 grid with span 2x3
	// to visual (col=4, row=1); the helper then shifts col to 4 - 2 + 1 = 3.
	assert.deepEqual(applySpanAnchorShift(4, 1, 2, 3, "TopRight"), {
		visualCol: 3,
		visualRow: 1,
	});
});

QUnit.test("BottomLeft shifts row back by rowSpan - 1", (assert: Assert) => {
	// Visual anchor (col=1, row=4) on a 4x4 grid with span 2x3:
	// row shifts to 4 - 3 + 1 = 2; col untouched.
	assert.deepEqual(applySpanAnchorShift(1, 4, 2, 3, "BottomLeft"), {
		visualCol: 1,
		visualRow: 2,
	});
});

QUnit.test("BottomRight shifts both axes", (assert: Assert) => {
	// Visual anchor (col=4, row=4) on a 4x4 grid with span 2x3:
	// col shifts to 4 - 2 + 1 = 3; row shifts to 4 - 3 + 1 = 2.
	assert.deepEqual(applySpanAnchorShift(4, 4, 2, 3, "BottomRight"), {
		visualCol: 3,
		visualRow: 2,
	});
});

QUnit.test("1x1 span is a no-op for every corner", (assert: Assert) => {
	for (const corner of ["TopLeft", "TopRight", "BottomLeft", "BottomRight"] as const) {
		assert.deepEqual(
			applySpanAnchorShift(2, 2, 1, 1, corner),
			{ visualCol: 2, visualRow: 2 },
			`${corner} 1x1 unchanged`,
		);
	}
});
