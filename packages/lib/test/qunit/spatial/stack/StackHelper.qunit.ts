import {
	buildStackSnapshot,
	checkBoxCollision,
	checkStackPlacement,
	computeElevationLayout,
	computeLayerLayout,
	createIsometricProjection,
	formatSvgPoints,
	getOrientedBaseSize,
	isPointInPolygon,
	normalizeCategoryToken,
	orientBox,
	orientPoint,
	orientSnapshotBoxes,
	rotateOrientationClockwise,
	rotateOrientationCounterClockwise,
	sortBoxesForIso,
	unorientPoint,
	type StackBoxInput,
} from "ui5/misc/util/spatial/stack/StackHelper";

function makeBox(overrides: Partial<StackBoxInput> = {}): StackBoxInput {
	return {
		key: "B1",
		x: 0,
		y: 0,
		z: 0,
		length: 600,
		width: 400,
		height: 400,
		layer: 0,
		shape: "Box",
		category: "",
		title: "B1",
		subtitle: "",
		state: "",
		sequence: 0,
		visible: true,
		...overrides,
	};
}

QUnit.module("spatial/stack/StackHelper");

QUnit.test(
	"an item taller than its layer occupies every layer its vertical extent crosses",
	(assert) => {
		const snap = buildStackSnapshot(
			[
				makeBox({ key: "TALL", x: 600, y: 0, z: 0, length: 500, height: 1100 }),
				makeBox({ key: "L1", x: 0, y: 0, z: 0, length: 500, height: 500 }),
				makeBox({ key: "L2", x: 0, y: 0, z: 500, length: 500, height: 500 }),
				makeBox({ key: "L3", x: 0, y: 0, z: 1000, length: 500, height: 200 }),
				makeBox({ key: "FLUSH", x: 0, y: 400, z: 0, length: 500, width: 300, height: 500 }),
			],
			1200,
			800,
			0,
		);
		const byKey = new Map(snap.boxes.map((b) => [b.key, b]));
		assert.strictEqual(byKey.get("TALL")!.layer, 1, "seat layer stays the bottom layer");
		assert.deepEqual(byKey.get("TALL")!.layers, [1, 2, 3], "spans every crossed layer");
		assert.deepEqual(byKey.get("FLUSH")!.layers, [1], "top flush with the next seat does not span");
		assert.deepEqual(byKey.get("L2")!.layers, [2], "regular item occupies its own layer");
		assert.deepEqual(
			snap.layers.map((l) => [l.layer, l.minZ, l.maxZ, l.itemCount]),
			[
				[1, 0, 500, 3],
				[2, 500, 1000, 1],
				[3, 1000, 1200, 1],
			],
			"bands do not overlap; counts stay seat-based",
		);
	},
);

QUnit.test(
	"buildStackSnapshot infers layers from z and computes height/overhang/maxHeight",
	(assert) => {
		const snap = buildStackSnapshot(
			[
				makeBox({ key: "L1-A", x: 0, y: 0, z: 0, height: 400 }),
				makeBox({ key: "L1-B", x: 600, y: 0, z: 0, height: 400 }),
				makeBox({ key: "L2-A", x: 0, y: 0, z: 400, height: 500 }),
				makeBox({ key: "OVER", x: 900, y: 400, z: 400, length: 400, height: 700 }),
				makeBox({ key: "INVALID", length: 0, height: 0, z: 0 }),
				makeBox({ key: "HIDDEN", visible: false, z: 2000 }),
			],
			1200,
			800,
			1000,
		);

		assert.strictEqual(snap.boxes.length, 4, "invisible and zero-dim items excluded");
		assert.strictEqual(snap.layers.length, 2, "two distinct z elevations inferred as 2 layers");
		assert.strictEqual(snap.boxes[0].layer, 1);
		assert.strictEqual(snap.boxes[2].layer, 2);
		assert.strictEqual(snap.totalHeight, 1100);
		assert.strictEqual(snap.exceedsMaxHeight, true, "1100 > 1000 flags exceedsMaxHeight");
		assert.strictEqual(snap.hasOverhang, true, "OVER extends to x=1300 > 1200");
		assert.strictEqual(snap.boxes[0].isTopCovered, true, "L1-A is covered by L2-A");
		assert.strictEqual(snap.boxes[1].isTopCovered, false, "L1-B is not covered from above");
	},
);

QUnit.test(
	"markTopCoverage computes exact 2D union area without double-counting stacked upper boxes",
	(assert) => {
		const snap = buildStackSnapshot(
			[
				makeBox({ key: "BASE", x: 0, y: 0, z: 0, length: 400, width: 400, height: 200 }),
				// Two 200x200 boxes stacked directly above the SAME 25% corner (union area = 25%, not 50%)
				makeBox({ key: "UP1", x: 0, y: 0, z: 200, length: 200, width: 200, height: 200 }),
				makeBox({ key: "UP2", x: 0, y: 0, z: 400, length: 200, width: 200, height: 200 }),
			],
			1200,
			800,
			0,
		);
		assert.strictEqual(
			snap.boxes[0].isTopCovered,
			false,
			"25% corner covered twice still leaves 75% exposed",
		);
	},
);

QUnit.test("sortBoxesForIso avoids false cycles on brick and multi-layer patterns", (assert) => {
	const snap = buildStackSnapshot(
		[
			makeBox({ key: "A", x: 0, y: 400, z: 0, length: 200, width: 200, height: 200 }),
			makeBox({ key: "B", x: 200, y: 0, z: 0, length: 400, width: 200, height: 200 }),
			makeBox({ key: "C", x: 150, y: 300, z: 0, length: 350, width: 100, height: 200 }),
		],
		1200,
		800,
		0,
	);
	const oriented = snap.boxes.map((b) => orientBox(b, 1200, 800, "Front"));
	const sorted = sortBoxesForIso(oriented).map((o) => o.box.key);

	assert.ok(
		sorted.indexOf("C") < sorted.indexOf("A"),
		"C (y=300..400) paints behind A (y=400..600)",
	);
	assert.ok(sorted.indexOf("B") < sorted.indexOf("C"), "B (y=0..200) paints behind C (y=300..400)");
});

QUnit.test("orientBox and getOrientedBaseSize rotate coordinates across all 4 sides", (assert) => {
	const snap = buildStackSnapshot(
		[makeBox({ key: "A", x: 0, y: 0, length: 600, width: 400 })],
		1200,
		800,
		0,
	);
	const box = snap.boxes[0];

	assert.deepEqual(getOrientedBaseSize(1200, 800, "Front"), {
		orientedLength: 1200,
		orientedWidth: 800,
	});
	assert.deepEqual(getOrientedBaseSize(1200, 800, "Right"), {
		orientedLength: 800,
		orientedWidth: 1200,
	});

	const right = orientBox(box, 1200, 800, "Right");
	assert.strictEqual(right.rx, 400);
	assert.strictEqual(right.ry, 0);
	assert.strictEqual(right.rLength, 400);
	assert.strictEqual(right.rWidth, 600);

	const back = orientBox(box, 1200, 800, "Back");
	assert.strictEqual(back.rx, 600);
	assert.strictEqual(back.ry, 400);

	const left = orientBox(box, 1200, 800, "Left");
	assert.strictEqual(left.rx, 0);
	assert.strictEqual(left.ry, 600);

	// orientPoint matches orientBox's corner mapping and round-trips through unorientPoint
	for (const o of ["Front", "Right", "Back", "Left"] as const) {
		const ob = orientBox(box, 1200, 800, o);
		const corners = [orientPoint(0, 0, 1200, 800, o), orientPoint(600, 400, 1200, 800, o)];
		assert.strictEqual(Math.min(corners[0].x, corners[1].x), ob.rx, `${o}: x matches orientBox`);
		assert.strictEqual(Math.min(corners[0].y, corners[1].y), ob.ry, `${o}: y matches orientBox`);
		assert.deepEqual(
			unorientPoint(corners[1].x, corners[1].y, 1200, 800, o),
			{ x: 600, y: 400 },
			`${o}: round-trips`,
		);
	}
});

QUnit.test(
	"rotateOrientationClockwise and CounterClockwise cycle through all 4 sides",
	(assert) => {
		assert.strictEqual(rotateOrientationClockwise("Front"), "Right");
		assert.strictEqual(rotateOrientationClockwise("Right"), "Back");
		assert.strictEqual(rotateOrientationClockwise("Back"), "Left");
		assert.strictEqual(rotateOrientationClockwise("Left"), "Front");

		assert.strictEqual(rotateOrientationCounterClockwise("Front"), "Left");
		assert.strictEqual(rotateOrientationCounterClockwise("Left"), "Back");
	},
);

QUnit.test("checkBoxCollision detects 3D overlap and ignores touching faces", (assert) => {
	const a = { x: 0, y: 0, z: 0, length: 400, width: 400, height: 400 };
	const touching = { x: 400, y: 0, z: 0, length: 400, width: 400, height: 400 };
	const overlapping = { x: 200, y: 200, z: 100, length: 400, width: 400, height: 400 };

	assert.strictEqual(checkBoxCollision(a, touching), false);
	assert.strictEqual(checkBoxCollision(a, overlapping), true);
});

QUnit.test("normalizeCategoryToken and formatSvgPoints", (assert) => {
	assert.strictEqual(normalizeCategoryToken("  euro_klt-1 "), "euro_klt-1");
	assert.strictEqual(normalizeCategoryToken("bad token!"), "");
	assert.strictEqual(
		formatSvgPoints([
			{ x: 1.25, y: 2.5 },
			{ x: 10, y: 20.04 },
		]),
		"1.3,2.5 10.0,20.0",
	);
});

QUnit.test("createIsometricProjection fits overhanging boxes inside viewBox", (assert) => {
	const snap = buildStackSnapshot(
		[makeBox({ key: "OVER", x: -200, y: 0, z: 0, length: 1600, width: 800, height: 1400 })],
		1200,
		800,
		1400,
	);
	const oriented = snap.boxes.map((b) => orientBox(b, 1200, 800, "Front"));
	const { strategy, scale } = createIsometricProjection(
		1200,
		800,
		1400,
		144,
		440,
		300,
		28,
		oriented,
	);
	assert.ok(scale > 0);
	const pLeft = strategy.project(-200, 800, 0);
	const pRight = strategy.project(1400, 0, 1400);
	assert.ok(pLeft.x >= 0 && pRight.x <= 440, "overhanging X corners remain inside viewBox width");
	assert.ok(
		pRight.y >= 0 && pLeft.y <= 300,
		"overhanging Y/Z corners remain inside viewBox height",
	);
});

QUnit.test(
	"buildStackSnapshot handles fractional layers, empty items, and NaN/negative inputs",
	(assert) => {
		const empty = buildStackSnapshot([], 1200, 800, 1600);
		assert.strictEqual(empty.boxes.length, 0);
		assert.strictEqual(empty.layers.length, 0);

		const warnings: string[] = [];
		const snap = buildStackSnapshot(
			[
				makeBox({ key: "FRAC", layer: 0.5, z: 0 }),
				makeBox({ key: "BAD_COORD", x: Number.NaN, y: Number.POSITIVE_INFINITY, z: -20 }),
				makeBox({ key: "ZERO_DIM", length: 0, width: 400, height: 400 }),
			],
			1200,
			800,
			1600,
			(msg) => warnings.push(msg),
		);
		assert.strictEqual(snap.boxes.length, 2, "zero-dimension item filtered out");
		assert.strictEqual(
			snap.boxes[0].layer,
			1,
			"fractional layer < 1 falls back to 1-based auto layer",
		);
		assert.strictEqual(snap.boxes[1].x, 0, "NaN x sanitized to 0");
		assert.strictEqual(snap.boxes[1].y, 0, "Infinity y sanitized to 0");
		assert.strictEqual(snap.boxes[1].z, 0, "negative z clamped to 0");
		assert.ok(warnings.length >= 3, "soft warnings reported for invalid inputs");
	},
);

QUnit.test(
	"buildStackSnapshot exposes 3D collisions and checkStackPlacement validates candidates",
	(assert) => {
		const snap = buildStackSnapshot(
			[
				makeBox({ key: "A", x: 0, y: 0, z: 0, length: 600, width: 400, height: 400 }),
				makeBox({ key: "B", x: 300, y: 0, z: 0, length: 600, width: 400, height: 400 }),
			],
			1200,
			800,
			1000,
			() => {},
		);
		assert.strictEqual(snap.hasCollisions, true, "hasCollisions is true");
		assert.deepEqual(snap.collisions, [{ keyA: "A", keyB: "B" }], "collision pair recorded");

		const okPlace = checkStackPlacement(snap, 0, 400, 0, 600, 400, 400);
		assert.strictEqual(okPlace.fits, true);
		assert.strictEqual(okPlace.overhang, false);
		assert.strictEqual(okPlace.exceedsMaxHeight, false);
		assert.deepEqual(okPlace.collidingKeys, []);

		const badPlace = checkStackPlacement(snap, 100, 0, 800, 1200, 400, 400);
		assert.strictEqual(badPlace.fits, false);
		assert.strictEqual(badPlace.overhang, true);
		assert.strictEqual(badPlace.exceedsMaxHeight, true);

		const collidePlace = checkStackPlacement(snap, 100, 0, 0, 400, 400, 400, "A");
		assert.deepEqual(collidePlace.collidingKeys, ["B"], "excludeKey skips self");

		const invalidPlace = checkStackPlacement(snap, Number.NaN, 0, 0, 400, 400, 400);
		assert.strictEqual(invalidPlace.fits, false, "NaN placement rejected");
		assert.strictEqual(invalidPlace.overhang, true);
		assert.strictEqual(invalidPlace.exceedsMaxHeight, true);
	},
);

QUnit.test(
	"isPointInPolygon, computeLayerLayout round-trip, and small-unit elevation scaling",
	(assert) => {
		const square = [
			{ x: 0, y: 0 },
			{ x: 100, y: 0 },
			{ x: 100, y: 100 },
			{ x: 0, y: 100 },
		];
		assert.strictEqual(isPointInPolygon({ x: 50, y: 50 }, square), true);
		assert.strictEqual(isPointInPolygon({ x: 120, y: 50 }, square), false);
		assert.strictEqual(isPointInPolygon({ x: 50, y: 50 }, []), false);

		// Small-unit carrier (US GMA in inches: 48 x 40, maxHeight 72) scales proportionally instead of 200 floor
		const inSnap = buildStackSnapshot(
			[makeBox({ key: "IN1", x: 0, y: 0, z: 0, length: 24, width: 20, height: 36 })],
			48,
			40,
			72,
		);
		const inOriented = orientSnapshotBoxes(inSnap, "Front");
		const layerLayout = computeLayerLayout(inSnap, "Front", inOriented, 380, 260);
		const svgPt = layerLayout.toSvg(24, 20);
		const backPt = layerLayout.fromSvg(svgPt.x, svgPt.y);
		assert.ok(
			Math.abs(backPt.x - 24) < 1e-6 && Math.abs(backPt.y - 20) < 1e-6,
			"toSvg/fromSvg round-trip",
		);

		const elevLayout = computeElevationLayout(inSnap, "Front", inOriented, 5.5, true, 320, 260);
		assert.ok(
			elevLayout.sz > 2,
			"small-unit stack scales to 72 in instead of compressing against a 200 floor",
		);

		// unorientPoint is the exact inverse of orientBox across all 4 orientations
		for (const orient of ["Front", "Right", "Back", "Left"] as const) {
			const ob = orientBox(inSnap.boxes[0], 48, 40, orient);
			const centerWorld = unorientPoint(
				ob.rx + ob.rLength / 2,
				ob.ry + ob.rWidth / 2,
				48,
				40,
				orient,
			);
			assert.ok(
				Math.abs(centerWorld.x - 12) < 1e-6 && Math.abs(centerWorld.y - 10) < 1e-6,
				`unorientPoint round-trips center in ${orient}`,
			);
		}
	},
);
