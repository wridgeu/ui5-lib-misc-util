import {
	buildStackSnapshot,
	checkBoxCollision,
	checkStackPlacement,
	computeElevationLayout,
	computeLayerLayout,
	convertStackVolume,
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

for (const [low, mid, high] of [
	[1, 3, 2],
	[3, 1, 2],
	[2, 3, 1],
]) {
	QUnit.test(
		`slice a tall item by seat elevation for layer IDs ${low}, ${mid}, ${high}`,
		(assert) => {
			const snapshot = buildStackSnapshot(
				[
					makeBox({ key: "TALL", layer: low, z: 0, height: 900 }),
					makeBox({ key: "MID", layer: mid, z: 300, x: 600, height: 300 }),
					makeBox({ key: "TOP", layer: high, z: 600, x: 600, height: 300 }),
				],
				1200,
				800,
				900,
			);
			assert.deepEqual(snapshot.boxes[0].layers, [low, mid, high]);
			assert.deepEqual(
				snapshot.layers.map(({ layer }) => layer),
				[1, 2, 3],
				"summary stays in ID order",
			);
			const ordered = snapshot.layers.toSorted((a, b) => a.minZ - b.minZ);
			assert.deepEqual(
				ordered.map(({ layer, minZ, maxZ, usedVolume }) => [layer, minZ, maxZ, usedVolume]),
				[
					[low, 0, 300, 600 * 400 * 300],
					[mid, 300, 600, 1200 * 400 * 300],
					[high, 600, 900, 1200 * 400 * 300],
				],
				"slices include the occupied space at each height",
			);
		},
	);
}

QUnit.test(
	"preview and committed bounds agree at each edge, including the total height limit",
	(assert) => {
		for (const [mode, baseHeight, limit, allowed] of [
			["Load", 250, 400, 400],
			["Total", 250, 650, 400],
		] as const) {
			const options = { baseHeight, maxHeightMode: mode };
			const empty = buildStackSnapshot([], 600, 400, limit, undefined, options);
			for (const [x, y, height, overhang, tooHigh] of [
				[0, 0, allowed, false, false],
				[-0.001, -0.001, allowed + 0.001, false, false],
				[0.001, 0.001, allowed, false, false],
				[-0.01, 0, allowed, true, false],
				[0, -0.01, allowed, true, false],
				[0.01, 0, allowed, true, false],
				[0, 0.01, allowed, true, false],
				[0, 0, allowed + 0.01, false, true],
			] as const) {
				const warnings: string[] = [];
				const stack = buildStackSnapshot(
					[makeBox({ x, y, height })],
					600,
					400,
					limit,
					(msg) => warnings.push(msg),
					options,
				);
				const preview = checkStackPlacement(empty, x, y, 0, 600, 400, height);
				const label = `${mode} ${x}/${y} height ${height}`;
				assert.deepEqual(
					[preview.overhang, preview.exceedsMaxHeight, preview.fits],
					[overhang, tooHigh, !overhang && !tooHigh],
					label,
				);
				assert.deepEqual(
					[stack.hasOverhang, stack.exceedsMaxHeight],
					[overhang, tooHigh],
					label,
				);
				assert.strictEqual(warnings.length, overhang || tooHigh ? 1 : 0, label);
				if (overhang) assert.ok(warnings[0].includes("overhangs"));
				if (tooHigh)
					assert.ok(
						warnings[0].includes(
							mode === "Total" ? "total maxHeight" : "exceeds maxHeight",
						),
					);
			}
		}
	},
);

QUnit.test(
	"an empty deck can exceed a total height limit but never a load-only or disabled limit",
	(assert) => {
		for (const [maxHeightMode, maxHeight, exceeded] of [
			["Total", 100, true],
			["Total", 149.999, false],
			["Total", 150, false],
			["Total", 0, false],
			["Load", 100, false],
		] as const) {
			const snap = buildStackSnapshot([], 600, 400, maxHeight, undefined, {
				baseHeight: 150,
				maxHeightMode,
			});
			assert.strictEqual(snap.exceedsMaxHeight, exceeded);
			assert.strictEqual(
				checkStackPlacement(snap, 0, 0, 0, 1, 1, 0.0001).exceedsMaxHeight,
				exceeded,
			);
		}
	},
);

QUnit.test(
	"zero limits disable warnings and ratios, and rounding noise at a positive limit is tolerated",
	(assert) => {
		for (const [limit, delta, exceeded] of [
			[0, 0, false],
			[100, 0, false],
			[100, 5e-8, false],
			[100, 1e-7, false],
			[100, 2e-7, true],
		] as const) {
			const value = 100 + delta;
			const snap = buildStackSnapshot(
				[makeBox({ length: 1, width: 1, height: value, weight: value })],
				100,
				100,
				0,
				undefined,
				{ maxVolume: limit, maxWeight: limit },
			);
			assert.strictEqual(snap.exceedsMaxVolume, exceeded);
			assert.strictEqual(snap.exceedsMaxWeight, exceeded);
			assert.strictEqual(snap.volumeUtilization, limit ? value / limit : null);
			assert.strictEqual(snap.weightUtilization, limit ? value / limit : null);
		}
	},
);

QUnit.test("invalid inputs report the affected fields, while valid zeroes stay quiet", (assert) => {
	for (const bad of [NaN, -1]) {
		const warnings: string[] = [];
		const snapshot = buildStackSnapshot(
			[
				makeBox({ layer: bad, sequence: bad, weight: bad, x: NaN, y: Infinity, z: -1 }),
				makeBox({ x: 600, weight: 0 }),
				makeBox({ key: "", y: 400 }),
				makeBox({ key: "", y: 400, x: 600 }),
			],
			0,
			800,
			bad,
			(msg) => warnings.push(msg),
			{ maxVolume: bad, maxWeight: bad, tareWeight: bad },
		);
		const box = snapshot.boxes[0];
		assert.deepEqual(
			[box.x, box.y, box.z, box.layer, box.sequence, box.weight],
			[0, 0, 0, 1, 0, 0],
		);
		for (const field of [
			"carrier dimensions",
			"maxHeight",
			"maxVolume",
			"maxWeight",
			"tareWeight",
			"invalid layer",
			"invalid sequence",
			"invalid weight",
			"x coordinate",
			"y coordinate",
			"negative z",
			"duplicate StackItem key 'B1'",
		]) {
			assert.strictEqual(warnings.filter((m) => m.includes(field)).length, 1, field);
		}
		assert.strictEqual(
			warnings.length,
			12,
			"no duplicate warnings for blank keys or zero defaults",
		);
	}
});

QUnit.test(
	"an item taller than its layer occupies every layer its vertical extent crosses",
	(assert) => {
		const snap = buildStackSnapshot(
			[
				makeBox({ key: "TALL", x: 800, y: 0, z: 0, length: 500, height: 1100 }),
				makeBox({ key: "L1", x: 0, y: 0, z: 0, length: 500, height: 500 }),
				makeBox({ key: "L2", x: 0, y: 0, z: 500, length: 500, height: 500 }),
				makeBox({ key: "L3", x: 0, y: 0, z: 1000, length: 500, height: 200 }),
				makeBox({ key: "FLUSH", x: 0, y: 400, z: 0, length: 500, width: 300, height: 500 }),
			],
			1200,
			800,
			1150,
		);
		const byKey = new Map(snap.boxes.map((b) => [b.key, b]));
		assert.strictEqual(byKey.get("TALL")!.layer, 1, "seat layer stays the bottom layer");
		assert.deepEqual(byKey.get("TALL")!.layers, [1, 2, 3], "spans every crossed layer");
		assert.deepEqual(
			byKey.get("FLUSH")!.layers,
			[1],
			"top flush with the next seat does not span",
		);
		assert.deepEqual(byKey.get("L2")!.layers, [2], "regular item occupies its own layer");
		assert.deepEqual(
			snap.layers.map((l) => [
				l.layer,
				l.minZ,
				l.maxZ,
				l.itemCount,
				l.hasOverhang,
				l.exceedsMaxHeight,
			]),
			[
				[1, 0, 500, 3, true, false],
				[2, 500, 1000, 1, true, false],
				[3, 1000, 1200, 1, true, true],
			],
			"bands do not overlap; counts stay seat-based and segment flags match crossed layers",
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
	"automatic levels group nearby seats independently of input order and explicit IDs",
	(assert) => {
		const items = [
			makeBox({ key: "upper", z: 300, x: 0 }),
			makeBox({ key: "manual", z: 100, x: 600, layer: 1 }),
			makeBox({ key: "near", z: 0.001, x: 1200 }),
			makeBox({ key: "base", z: 0, x: 1800 }),
			makeBox({ key: "next", z: 0.002, x: 2400 }),
		];
		for (const order of [items, items.toReversed()]) {
			const snap = buildStackSnapshot(order, 3000, 400, 0);
			assert.deepEqual(Object.fromEntries(snap.boxes.map(({ key, layer }) => [key, layer])), {
				base: 1,
				near: 1,
				next: 2,
				manual: 1,
				upper: 3,
			});
			assert.deepEqual(
				snap.layers.map(({ minZ }) => minZ),
				[0, 0.002, 300],
			);
			assert.strictEqual(snap.hasCollisions, false);
		}
	},
);

QUnit.test("a tall box occupies seats strictly between its bottom and top tolerances", (assert) => {
	const snap = buildStackSnapshot(
		[
			makeBox({ key: "tall", layer: 1, height: 100 }),
			makeBox({ key: "bottom", layer: 2, z: 0.001, x: 600 }),
			makeBox({ key: "middle", layer: 3, z: 50, x: 1200 }),
			makeBox({ key: "top", layer: 4, z: 99.999, x: 1800 }),
		],
		2400,
		400,
		0,
	);
	assert.deepEqual(snap.boxes[0].layers, [1, 3]);
});

QUnit.test(
	"top coverage counts half a footprint, excluding sheets and boxes below the seat",
	(assert) => {
		for (const [length, z, shape, expectedShape, covered, collision] of [
			[300, 400, "Box", "Box", true, false],
			[299, 400, "Box", "Box", false, false],
			[300, 399.999, "  ", "Box", true, false],
			[600, 399.998, "Box", "Box", false, true],
			[600, 400, " Sheet ", "Sheet", false, false],
		] as const) {
			const warnings: string[] = [];
			const { boxes } = buildStackSnapshot(
				[makeBox({ key: "base" }), makeBox({ key: "cover", z, shape, length })],
				600,
				400,
				0,
				(message) => warnings.push(message),
			);
			assert.strictEqual(boxes[1].shape, expectedShape);
			assert.strictEqual(boxes[0].isTopCovered, covered, `${length} at ${z}, '${shape}'`);
			assert.strictEqual(boxes[1].isTopCovered, false);
			if (collision)
				assert.ok(warnings.some((message) => message.includes("'cover' overlaps 1")));
			else assert.deepEqual(warnings, []);
		}
	},
);

QUnit.test("thin items cannot cover themselves and disjoint footprints add no area", (assert) => {
	const snap = buildStackSnapshot(
		[
			makeBox({ key: "thin", height: 0.0005 }),
			makeBox({ key: "right", x: 650, z: 1 }),
			makeBox({ key: "below", y: 450, z: 1 }),
		],
		1250,
		850,
		0,
	);
	assert.strictEqual(snap.boxes[0].isTopCovered, false);
});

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
	assert.ok(
		sorted.indexOf("B") < sorted.indexOf("C"),
		"B (y=0..200) paints behind C (y=300..400)",
	);
});

QUnit.test(
	"a small box in front of a long face is drawn last even when its centroid is nearer the origin",
	(assert) => {
		for (const [axis, extent] of [
			["x", "length"],
			["y", "width"],
			["z", "height"],
		] as const) {
			const snap = buildStackSnapshot(
				[
					makeBox({ key: "wall", [extent]: 10 }),
					makeBox({ key: "front", [axis]: 10, length: 20, width: 20, height: 20 }),
				],
				600,
				400,
				0,
			);
			const [wall, front] = orientSnapshotBoxes(snap, "Front");
			assert.deepEqual(sortBoxesForIso([front, wall]), [wall, front], axis);
			assert.deepEqual(sortBoxesForIso([wall, front]), [wall, front], axis);
			assert.deepEqual(sortBoxesForIso([front]), [front]);
		}
	},
);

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
		assert.strictEqual(
			Math.min(corners[0].x, corners[1].x),
			ob.rx,
			`${o}: x matches orientBox`,
		);
		assert.strictEqual(
			Math.min(corners[0].y, corners[1].y),
			ob.ry,
			`${o}: y matches orientBox`,
		);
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

QUnit.test(
	"collision requires overlap beyond the tolerance on all three axes, in either order",
	(assert) => {
		const base = makeBox({ length: 10, width: 10, height: 10 });
		for (const axis of ["x", "y", "z"] as const) {
			for (const [position, collision] of [
				[9, true],
				[9.5, false],
				[9.75, false],
				[11, false],
			] as const) {
				const other = makeBox({ [axis]: position, length: 2, width: 2, height: 2 });
				assert.strictEqual(
					checkBoxCollision(base, other, 0.5),
					collision,
					`${axis}=${position}`,
				);
				assert.strictEqual(
					checkBoxCollision(other, base, 0.5),
					collision,
					`reversed ${axis}=${position}`,
				);
			}
		}
	},
);

QUnit.test(
	"placement rejects invalid extents before testing collisions and tolerates small Z drift",
	(assert) => {
		const snap = buildStackSnapshot([makeBox()], 1200, 400, 0);
		const invalid = { fits: false, overhang: true, exceedsMaxHeight: true, collidingKeys: [] };
		for (const value of [0, -1, NaN, Infinity]) {
			assert.deepEqual(checkStackPlacement(snap, 0, 0, 0, value, 100, 100), invalid);
			assert.deepEqual(checkStackPlacement(snap, 0, 0, 0, 100, value, 100), invalid);
			assert.deepEqual(checkStackPlacement(snap, 0, 0, 0, 100, 100, value), invalid);
		}
		assert.deepEqual(checkStackPlacement(snap, 600, 0, -0.002, 100, 100, 100), invalid);
		assert.strictEqual(checkStackPlacement(snap, 600, 0, -0.001, 100, 100, 100).fits, true);
	},
);

QUnit.test(
	"a horizontal ray through polygon vertices counts each crossing once in either winding",
	(assert) => {
		const diamond = [
			{ x: 4, y: 8 },
			{ x: 10, y: 2 },
			{ x: 16, y: 8 },
			{ x: 10, y: 14 },
		];
		for (const polygon of [diamond, diamond.toReversed()]) {
			for (const [x, y, inside] of [
				[5, 8, true],
				[3, 8, false],
				[17, 8, false],
				[10, 3, true],
				[7, 4, false],
				[6, 9.5, true],
				[6, 10.5, false],
			] as const) {
				assert.strictEqual(isPointInPolygon({ x, y }, polygon), inside, `(${x}, ${y})`);
			}
		}
	},
);

QUnit.test("category tokens distinguish blank input from an invalid prefix or suffix", (assert) => {
	const warnings: string[] = [];
	const warn = (message: string): void => {
		warnings.push(message);
	};
	assert.strictEqual(normalizeCategoryToken("  ", warn), "");
	assert.strictEqual(normalizeCategoryToken("  euro_klt-1 ", warn), "euro_klt-1");
	assert.deepEqual(warnings, []);
	for (const invalid of ["!prefix", "bad token!"]) {
		assert.strictEqual(normalizeCategoryToken(invalid, warn), "");
		assert.ok(warnings.at(-1)?.includes(invalid) === true);
	}
});

QUnit.test("formatSvgPoints rounds coordinates to a tenth", (assert) => {
	assert.strictEqual(
		formatSvgPoints([
			{ x: 1.25, y: 2.5 },
			{ x: 10, y: 20.04 },
		]),
		"1.3,2.5 10.0,20.0",
	);
});

QUnit.test(
	"isometric unit axes have equal scale and the viewing ray projects to a point",
	(assert) => {
		const { strategy, scale } = createIsometricProjection(1200, 800, 1400, 144, 440, 300);
		const origin = strategy.project(0, 0, 0);
		const x = strategy.project(1, 0, 0);
		const y = strategy.project(0, 1, 0);
		const z = strategy.project(0, 0, 1);
		assert.ok(x.x > origin.x && x.y > origin.y);
		assert.ok(y.x < origin.x && y.y > origin.y);
		assert.ok(z.x === origin.x && z.y < origin.y);
		for (const point of [x, y, z]) {
			assert.ok(Math.abs(Math.hypot(point.x - origin.x, point.y - origin.y) - scale) < 1e-12);
		}
		assert.deepEqual(strategy.project(1, 1, 1), origin);
	},
);

QUnit.test(
	"isometric framing respects both margins, including zero padding and the underside of the deck",
	(assert) => {
		for (const [size, padding] of [
			[200, 0],
			[200, 16],
			[36, 2],
			[0.25, 0],
			[1, 0.4],
		]) {
			const tall = createIsometricProjection(
				1200,
				800,
				400,
				144,
				size,
				600,
				padding,
			).strategy;
			assert.ok(Math.abs(tall.project(0, 800, 0).x - padding) < 1e-9);
			assert.ok(Math.abs(tall.project(1200, 0, 0).x - (size - padding)) < 1e-9);
			const wide = createIsometricProjection(
				1200,
				800,
				400,
				144,
				600,
				size,
				padding,
			).strategy;
			assert.ok(Math.abs(wide.project(0, 0, 400).y - padding) < 1e-9);
			assert.ok(Math.abs(wide.project(1200, 800, -144).y - (size - padding)) < 1e-9);
		}
	},
);

QUnit.test("changing world units from millimetres to metres preserves the projection", (assert) => {
	const mm = createIsometricProjection(400, 200, 300, 50, 440, 300).strategy;
	const m = createIsometricProjection(0.4, 0.2, 0.3, 0.05, 440, 300).strategy;
	const corner = mm.project(400, 200, -50);
	const converted = m.project(0.4, 0.2, -0.05);
	assert.ok(Math.abs(corner.x - converted.x) < 1e-9);
	assert.ok(Math.abs(corner.y - converted.y) < 1e-9);
});

QUnit.test("a vertical line still fills the available height", (assert) => {
	const { strategy, scale } = createIsometricProjection(0, 0, 100, 0, 440, 300);
	assert.strictEqual(scale, 2.4);
	assert.deepEqual(strategy.project(0, 0, 100), { x: 220, y: 30 });
	assert.deepEqual(strategy.project(0, 0, 0), { x: 220, y: 270 });
});

QUnit.test("a degenerate carrier projects to the center of the viewport", (assert) => {
	const { strategy, scale } = createIsometricProjection(0, 0, 0, 0, 440, 300);
	assert.strictEqual(scale, 1);
	assert.deepEqual(strategy.project(0, 0, 0), { x: 220, y: 150 });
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
	"the layer and elevation fit physical dimensions independently of the unit",
	(assert) => {
		for (const showMaxHeight of [false, true]) {
			const [mm, metres] = [1, 0.001].map((factor) => {
				const length = 1200 * factor;
				const width = 600 * factor;
				const deck = 140 * factor;
				const height = 700 * factor;
				const snap = buildStackSnapshot([], length, width, height);
				const plan = computeLayerLayout(snap, "Left", [], 440, 300);
				const side = computeElevationLayout(
					snap,
					"Front",
					[],
					deck,
					showMaxHeight,
					1200,
					300,
				);
				return [
					plan.toSvg(0, 0).x,
					plan.toSvg(width, length).y,
					side.toX(length),
					side.toY(0),
					side.toY(-deck),
					side.toY(height),
				];
			});
			for (const [index, value] of mm.entries()) {
				assert.ok(Math.abs(value - metres[index]) < 1e-9, "matching coordinate " + index);
			}
		}
	},
);

QUnit.test(
	"oversized margins give way to a small viewport without clipping the stack",
	(assert) => {
		const snap = buildStackSnapshot([], 400, 200, 0);
		const plan = computeLayerLayout(snap, "Front", [], 32, 24);
		assert.deepEqual(plan.toSvg(0, 0), { x: 0, y: 4 });
		assert.deepEqual(plan.toSvg(400, 200), { x: 32, y: 20 });
		assert.deepEqual(plan.fromSvg(32, 20), { x: 400, y: 200 });
		const side = computeElevationLayout(snap, "Front", [], 50, false, 32, 24);
		assert.strictEqual(side.toX(0), 0);
		assert.strictEqual(side.toX(400), 32);
		assert.strictEqual(side.toY(-50), 24);
		const iso = createIsometricProjection(400, 200, 300, 50, 32, 24).strategy;
		assert.ok(Math.abs(iso.project(0, 0, 300).y) < 1e-9);
		assert.ok(Math.abs(iso.project(400, 200, -50).y - 24) < 1e-9);
	},
);

QUnit.test(
	"unmeasured axes follow the fitted stack and preserve invertible coordinates",
	(assert) => {
		const snap = buildStackSnapshot([], 400, 200, 0);
		for (const missing of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
			const plan = computeLayerLayout(snap, "Front", [], missing, 152);
			assert.strictEqual(plan.scale, 0.5, "height determines scale");
			assert.deepEqual([plan.vw, plan.vh], [200, 152]);
			assert.deepEqual(plan.toSvg(400, 200), { x: 200, y: 126 });
			assert.deepEqual(plan.fromSvg(125, 51), { x: 250, y: 50 });

			const horizontal = computeLayerLayout(snap, "Front", [], 248, missing);
			assert.deepEqual([horizontal.vw, horizontal.vh], [248, 100]);
			assert.deepEqual(horizontal.fromSvg(149, 25), { x: 250, y: 50 });

			const side = computeElevationLayout(snap, "Front", [], 50, false, 252, missing);
			assert.strictEqual(side.scale, 0.5, "width determines scale");
			assert.strictEqual(side.vw, 252);
			assert.strictEqual(side.vh, 79, "a quarter-height load with headroom and the deck");
			assert.strictEqual(side.toY(-50), side.vh);

			const iso = createIsometricProjection(100, 100, 50, 10, missing, 100, 10);
			assert.strictEqual(iso.scale, 0.5);
			assert.strictEqual(iso.strategy.project(0, 100, 0).x, 0);
			assert.strictEqual(iso.strategy.project(0, 0, 50).y, 10);
		}
		const natural = computeLayerLayout(snap, "Front", [], 0, 0);
		assert.deepEqual([natural.vw, natural.vh, natural.scale], [400, 200, 1]);
		assert.deepEqual(natural.fromSvg(15, 20), { x: 15, y: 20 });
	},
);

QUnit.test("each axis keeps its own usable margins", (assert) => {
	const snap = buildStackSnapshot([], 400, 200, 0);
	const vertical = computeLayerLayout(snap, "Front", [], 100, 30, 50, 5);
	assert.deepEqual(vertical.toSvg(0, 0), { x: 30, y: 5 });
	assert.deepEqual(vertical.toSvg(400, 200), { x: 70, y: 25 });
	const horizontal = computeLayerLayout(snap, "Front", [], 100, 100, 10, 50);
	assert.deepEqual(horizontal.toSvg(0, 0), { x: 10, y: 30 });
	assert.deepEqual(horizontal.toSvg(400, 200), { x: 90, y: 70 });
	const noInset = computeLayerLayout(snap, "Front", [], 100, 100, -10, -10);
	assert.deepEqual(noInset.toSvg(0, 0), { x: 0, y: 25 });
	assert.deepEqual(noInset.toSvg(400, 200), { x: 100, y: 75 });
});

QUnit.test("layer layout centers the rotated deck and uses the limiting margin", (assert) => {
	const snap = buildStackSnapshot([], 400, 200, 0);
	const wide = computeLayerLayout(snap, "Left", [], 600, 448, 10, 24);
	assert.deepEqual(wide.toSvg(0, 0), { x: 200, y: 24 });
	assert.deepEqual(wide.toSvg(200, 400), { x: 400, y: 424 });
	const tall = computeLayerLayout(snap, "Front", [], 420, 600, 10, 24);
	assert.deepEqual(tall.toSvg(0, 0), { x: 10, y: 200 });
	assert.deepEqual(tall.fromSvg(410, 400), { x: 400, y: 200 });
});

QUnit.test(
	"elevation reserves space only for visible limits and includes taller walls",
	(assert) => {
		const snap = buildStackSnapshot([], 400, 200, 700, undefined, {
			maxHeightMode: "Total",
			baseHeight: 100,
		});
		const hidden = computeElevationLayout(snap, "Front", [], 100, false, 1200, 300);
		const visible = computeElevationLayout(snap, "Front", [], 100, true, 1200, 300);
		assert.ok(visible.scale < hidden.scale);
		assert.strictEqual(
			visible.scale,
			computeElevationLayout(snap, "Front", [], 100, false, 1200, 300, 600).scale,
		);
		assert.ok(
			computeElevationLayout(snap, "Front", [], 100, true, 1200, 300, 800).scale <
				visible.scale,
		);
		assert.strictEqual(
			hidden.scale,
			computeElevationLayout(snap, "Front", [], 100, false, 1200, 300, 100).scale,
		);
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
	},
);

QUnit.test("maxHeightMode Load vs Total, overallHeight, and checkStackPlacement", (assert) => {
	const items = [makeBox({ key: "A", x: 0, y: 0, z: 0, length: 600, width: 400, height: 1500 })];

	// Load mode (default): 1500 <= 1600 -> fits
	const loadSnap = buildStackSnapshot(items, 1200, 800, 1600, () => {}, {
		baseHeight: 144,
		maxHeightMode: "Load",
	});
	assert.strictEqual(loadSnap.baseHeight, 144);
	assert.strictEqual(loadSnap.maxHeightMode, "Load");
	assert.strictEqual(loadSnap.effectiveMaxLoadHeight, 1600);
	assert.strictEqual(loadSnap.totalHeight, 1500);
	assert.strictEqual(loadSnap.overallHeight, 1644);
	assert.strictEqual(loadSnap.exceedsMaxHeight, false);

	// Total mode: 1600 total - 144 base = 1456 effective load limit -> 1500 exceeds!
	const totalSnap = buildStackSnapshot(items, 1200, 800, 1600, () => {}, {
		baseHeight: 144,
		maxHeightMode: "Total",
	});
	assert.strictEqual(totalSnap.maxHeightMode, "Total");
	assert.strictEqual(totalSnap.effectiveMaxLoadHeight, 1456);
	assert.strictEqual(totalSnap.overallHeight, 1644);
	assert.strictEqual(totalSnap.exceedsMaxHeight, true);
	assert.strictEqual(totalSnap.boxes[0].exceedsMaxHeight, true);

	// checkStackPlacement respects effectiveMaxLoadHeight in Total mode
	const okPlace = checkStackPlacement(totalSnap, 600, 0, 0, 400, 400, 1456);
	assert.strictEqual(okPlace.exceedsMaxHeight, false, "1456 fits inside 1600 total - 144 base");
	const tallPlace = checkStackPlacement(totalSnap, 600, 0, 0, 400, 400, 1460);
	assert.strictEqual(tallPlace.exceedsMaxHeight, true, "1460 exceeds 1456 effective load height");
	assert.strictEqual(tallPlace.fits, false);

	// Edge case: baseHeight > maxHeight in Total mode flags even ultra-thin candidates
	const deckTooTall = buildStackSnapshot([], 1200, 800, 100, () => {}, {
		baseHeight: 144,
		maxHeightMode: "Total",
	});
	assert.strictEqual(deckTooTall.effectiveMaxLoadHeight, 0);
	assert.strictEqual(deckTooTall.overallHeight, 144);
	assert.strictEqual(deckTooTall.exceedsMaxHeight, true);
	const thinPlace = checkStackPlacement(deckTooTall, 0, 0, 0, 100, 100, 0.0005);
	assert.strictEqual(
		thinPlace.exceedsMaxHeight,
		true,
		"ultra-thin candidate still exceeds when deck > maxHeight",
	);
	assert.strictEqual(thinPlace.fits, false);
});

QUnit.test(
	"volume, packingEfficiency, capacity precedence, and per-layer area/volume",
	(assert) => {
		const items = [
			makeBox({ key: "L1", x: 0, y: 0, z: 0, length: 600, width: 400, height: 500 }),
			makeBox({ key: "L2", x: 0, y: 0, z: 500, length: 600, width: 400, height: 500 }),
			makeBox({ key: "TALL", x: 600, y: 0, z: 0, length: 600, width: 400, height: 1000 }),
		];

		// Default capacity from envelope: 1200 * 800 * 1000 = 960_000_000
		const snap = buildStackSnapshot(items, 1200, 800, 1000, () => {}, { baseHeight: 144 });
		const expectedUsed = 600 * 400 * 500 * 2 + 600 * 400 * 1000; // 480_000_000
		assert.strictEqual(snap.tareVolume, 1200 * 800 * 144);
		assert.strictEqual(snap.usedVolume, expectedUsed);
		assert.strictEqual(snap.grossVolume, snap.tareVolume + expectedUsed);
		assert.strictEqual(snap.boundingVolume, 1200 * 800 * 1000);
		assert.strictEqual(snap.capacityVolume, 1200 * 800 * 1000);
		assert.strictEqual(snap.volumeUtilization, 0.5);
		assert.strictEqual(snap.packingEfficiency, 0.5);
		assert.strictEqual(snap.exceedsMaxVolume, false);

		// Per-layer area & volume include continuing tall item (TALL occupies L1 and L2)
		assert.strictEqual(snap.layers.length, 2);
		assert.strictEqual(snap.layers[0].usedArea, 600 * 400 * 2);
		assert.strictEqual(snap.layers[0].areaUtilization, 0.5);
		assert.strictEqual(snap.layers[0].usedVolume, 600 * 400 * 500 * 2);
		assert.strictEqual(snap.layers[1].usedArea, 600 * 400 * 2);
		assert.strictEqual(snap.layers[1].usedVolume, 600 * 400 * 500 * 2);

		// Carrier capacity volume overrides rectangular envelope
		const carrierCapSnap = buildStackSnapshot(items, 1200, 800, 1000, () => {}, {
			carrierCapacityVolume: 600_000_000,
		});
		assert.strictEqual(carrierCapSnap.capacityVolume, 600_000_000);
		assert.strictEqual(carrierCapSnap.volumeUtilization, 0.8);

		// Explicit maxVolume overrides carrierCapacityVolume and triggers exceedsMaxVolume
		const maxVolSnap = buildStackSnapshot(items, 1200, 800, 1000, () => {}, {
			carrierCapacityVolume: 600_000_000,
			maxVolume: 400_000_000,
		});
		assert.strictEqual(maxVolSnap.capacityVolume, 400_000_000);
		assert.strictEqual(maxVolSnap.exceedsMaxVolume, true);

		// No height or volume limit -> capacityVolume 0, volumeUtilization null, packingEfficiency still computed
		const unlimited = buildStackSnapshot(items, 1200, 800, 0, () => {});
		assert.strictEqual(unlimited.capacityVolume, 0);
		assert.strictEqual(unlimited.volumeUtilization, null);
		assert.strictEqual(unlimited.packingEfficiency, 0.5);
	},
);

QUnit.test(
	"weight metrics: tare, net, gross, Load vs Total mode, and per-layer weight",
	(assert) => {
		const warnings: string[] = [];
		const items = [
			makeBox({
				key: "A",
				x: 0,
				y: 0,
				z: 0,
				length: 500,
				width: 400,
				height: 500,
				weight: 30,
			}),
			makeBox({
				key: "B",
				x: 0,
				y: 0,
				z: 500,
				length: 500,
				width: 400,
				height: 500,
				weight: 20,
			}),
			makeBox({
				key: "TALL",
				x: 500,
				y: 0,
				z: 0,
				length: 500,
				width: 400,
				height: 1000,
				weight: 50,
			}),
			makeBox({
				key: "NEG",
				x: 500,
				y: 400,
				z: 0,
				length: 200,
				width: 200,
				height: 200,
				weight: -5,
			}),
		];

		// Total mode (default): tare 25 + net 100 = 125 gross > 120 maxWeight
		const grossSnap = buildStackSnapshot(items, 1200, 800, 0, (m) => warnings.push(m), {
			tareWeight: 25,
			maxWeight: 120,
			maxWeightMode: "Total",
		});
		assert.strictEqual(grossSnap.tareWeight, 25);
		assert.strictEqual(grossSnap.netWeight, 100);
		assert.strictEqual(grossSnap.grossWeight, 125);
		assert.strictEqual(grossSnap.effectiveMaxLoadWeight, 95);
		assert.strictEqual(grossSnap.exceedsMaxWeight, true);
		assert.ok(
			warnings.some((w) => w.includes("invalid weight (-5)")),
			"negative item weight logs warning and clamps to 0",
		);
		// Per-layer weight is seat-based (TALL counted in L1 only, not double-counted in L2)
		assert.strictEqual(grossSnap.layers[0].weight, 80, "L1 seated weight = 30 + 50 + 0");
		assert.strictEqual(grossSnap.layers[1].weight, 20, "L2 seated weight = 20");

		// Load mode: net 100 <= 120 maxWeight -> does not exceed
		const netSnap = buildStackSnapshot(items, 1200, 800, 0, () => {}, {
			tareWeight: 25,
			maxWeight: 120,
			maxWeightMode: "Load",
		});
		assert.strictEqual(netSnap.effectiveMaxLoadWeight, 120);
		assert.strictEqual(netSnap.exceedsMaxWeight, false);
		assert.ok(Math.abs((netSnap.weightUtilization ?? 0) - 100 / 120) < 1e-9);
	},
);

QUnit.test(
	"metric validation edge cases: negative/NaN inputs, tareWeight > maxWeight, empty stack, keyless checkStackPlacement",
	(assert) => {
		const warnings: string[] = [];
		const emptySnap = buildStackSnapshot([], 1200, 800, 0, (m) => warnings.push(m), {
			maxVolume: -100,
			tareWeight: Number.NaN,
			maxWeight: -50,
		});
		assert.strictEqual(emptySnap.capacityVolume, 0, "negative maxVolume clamps to 0");
		assert.strictEqual(emptySnap.tareWeight, 0, "NaN tareWeight clamps to 0");
		assert.strictEqual(emptySnap.maxWeight, 0, "negative maxWeight clamps to 0");
		assert.strictEqual(
			emptySnap.packingEfficiency,
			null,
			"empty stack packingEfficiency is null",
		);
		assert.ok(
			warnings.length >= 3,
			"logs warnings for invalid maxVolume, tareWeight, maxWeight",
		);

		const heavyTareSnap = buildStackSnapshot([], 1200, 800, 0, () => {}, {
			tareWeight: 30,
			maxWeight: 20,
			maxWeightMode: "Total",
		});
		assert.strictEqual(
			heavyTareSnap.effectiveMaxLoadWeight,
			0,
			"effectiveMaxLoadWeight floors at 0",
		);
		assert.strictEqual(
			heavyTareSnap.exceedsMaxWeight,
			true,
			"tareWeight > maxWeight exceeds limit",
		);

		// checkStackPlacement with excludeKey === "" must still detect collision with keyless items
		const keylessSnap = buildStackSnapshot(
			[makeBox({ key: "", x: 0, y: 0, z: 0, length: 400, width: 400, height: 300 })],
			1200,
			800,
			0,
			() => {},
		);
		const check = checkStackPlacement(keylessSnap, 100, 100, 0, 200, 200, 200, "");
		assert.strictEqual(
			check.fits,
			false,
			"empty excludeKey does not skip keyless item collision",
		);
	},
);

QUnit.test("convertStackVolume converts cubic linear units to display volume units", (assert) => {
	assert.strictEqual(convertStackVolume(1_000_000_000, "mm", "m3"), 1, "1e9 mm3 = 1 m3");
	assert.strictEqual(convertStackVolume(1_000_000, "mm", "L"), 1, "1e6 mm3 = 1 L");
	assert.strictEqual(convertStackVolume(1_000, "cm", "dm3"), 1, "1000 cm3 = 1 dm3");
	assert.ok(Math.abs(convertStackVolume(1728, "in", "ft3") - 1) < 1e-12, "1728 in3 = 1 ft3");
	assert.strictEqual(convertStackVolume(Number.NaN, "mm", "m3"), 0, "NaN returns 0");
});

QUnit.test(
	"multi-layer occupancy respects seat tolerance and orders out-of-order layer IDs by elevation",
	(assert) => {
		// Layer 10 sits at z=0, layer 3 sits at z=100 (out-of-order ID), layer 5 sits at z=200.
		// Tall box starts at z=0 with height=200.0005 (within 1e-3mm of layer 5's seat -> excluded),
		// while Crossing box reaches z=200.01 (past 1e-3mm tolerance -> includes layer 5).
		const snap = buildStackSnapshot(
			[
				makeBox({
					key: "tall",
					x: 0,
					y: 0,
					z: 0,
					length: 200,
					width: 200,
					height: 200.0005,
					layer: 10,
				}),
				makeBox({
					key: "crossing",
					x: 200,
					y: 0,
					z: 0,
					length: 200,
					width: 200,
					height: 200.01,
					layer: 10,
				}),
				makeBox({
					key: "mid",
					x: 400,
					y: 0,
					z: 100,
					length: 200,
					width: 200,
					height: 100,
					layer: 3,
				}),
				makeBox({
					key: "top",
					x: 400,
					y: 0,
					z: 200,
					length: 200,
					width: 200,
					height: 100,
					layer: 5,
				}),
			],
			1200,
			800,
			0,
		);
		const byKey = new Map(snap.boxes.map((b) => [b.key, b]));
		assert.deepEqual(
			byKey.get("tall")?.layers,
			[10, 3],
			"excludes layer 5 when top touches seat within 1e-3mm tolerance",
		);
		assert.deepEqual(
			byKey.get("crossing")?.layers,
			[10, 3, 5],
			"includes layer 5 once top crosses seat beyond tolerance, sorted by elevation",
		);
		assert.deepEqual(byKey.get("mid")?.layers, [3]);
		assert.deepEqual(byKey.get("top")?.layers, [5]);
	},
);
