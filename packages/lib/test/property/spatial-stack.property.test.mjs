import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as fc from "fast-check";
import {
	buildStackSnapshot,
	checkBoxCollision,
	checkStackPlacement,
	computeElevationLayout,
	computeLayerLayout,
	createIsometricProjection,
	getOrientedBaseSize,
	isInLayer,
	orientBox,
	orientPoint,
	rotateOrientationClockwise,
	rotateOrientationCounterClockwise,
	sortBoxesForIso,
	unorientPoint,
} from "../../src/spatial/stack/StackHelper.ts";

/** @import {OrientedStackBox, NormalizedStackBox, StackBoxInput} from "../../src/spatial/stack/StackHelper.ts" */
/** @type {import("../../src/spatial/stack/StackOrientation.ts").default[]} */
const ORIENTATIONS = ["Front", "Right", "Back", "Left"];
const arbOrientation = fc.constantFrom(...ORIENTATIONS);

const arbPositiveDim = fc.integer({ min: 10, max: 2000 });
const arbCoord = fc.integer({ min: -200, max: 2000 });

const arbBoxInput = fc.record({
	key: fc.string({ minLength: 1, maxLength: 12 }),
	x: arbCoord,
	y: arbCoord,
	z: fc.integer({ min: 0, max: 2000 }),
	length: fc.integer({ min: 10, max: 800 }),
	width: fc.integer({ min: 10, max: 800 }),
	height: fc.integer({ min: 10, max: 800 }),
	layer: fc.integer({ min: 0, max: 5 }),
	shape: fc.constantFrom("Box", "OpenCrate", "Cylinder", "Bag", "Sheet"),
	category: fc.constantFrom("", "carton", "klt", "drum", "invalid!token"),
	title: fc.string({ maxLength: 20 }),
	subtitle: fc.string({ maxLength: 20 }),
	state: fc.constantFrom("None", "Success", "Warning", "Error", "Information"),
	sequence: fc.integer({ min: 0, max: 20 }),
	visible: fc.constant(true),
});

/**
 * Casts an isometric ray from 2D screen point (sx, sy) back through an oriented 3D box
 * under the standard projection:
 *   px = (x - y) * cos30,  py = (x + y) * sin30 - z
 * Along any screen point, points on the ray have (x, y, z) = (x0 + t, y0 + t, z0 + t),
 * so depth s = x + y + z increases linearly with t (3*t).
 * Returns the maximum camera-facing depth s = x + y + z where the ray intersects the box,
 * or null if the ray misses the box.
 */
/** @param {OrientedStackBox} box @param {number} rawX @param {number} rawY */
function rayBoxMaxDepth(box, rawX, rawY) {
	const cos30 = Math.cos(Math.PI / 6);
	// u = x - y = rawX / cos30
	// v = (x + y) / 2 - z = rawY  (since sin30 = 0.5)
	// Parameterize by z:
	//   x + y = 2 * (rawY + z)
	//   x - y = u
	// => x(z) = rawY + z + u / 2,  y(z) = rawY + z - u / 2
	const u = rawX / cos30;
	const zMin = Math.max(box.box.z, box.rx - rawY - u / 2, box.ry - rawY + u / 2);
	const zMax = Math.min(
		box.box.z + box.box.height,
		box.rx + box.rLength - rawY - u / 2,
		box.ry + box.rWidth - rawY + u / 2,
	);
	if (zMin > zMax + 1e-6) return null;
	// Camera-facing point is at z = zMax: x + y + z = 2*(rawY + zMax) + zMax = 2*rawY + 3*zMax
	return { minDepth: 2 * rawY + 3 * zMin, maxDepth: 2 * rawY + 3 * zMax };
}

/** @param {Set<number>[]} edges */
function hasDirectedCycle(edges) {
	const color = new Uint8Array(edges.length); // 0=unvisited, 1=visiting, 2=done
	/** @param {number} u @returns {boolean} */
	const dfs = (u) => {
		color[u] = 1;
		for (const v of edges[u]) {
			if (color[v] === 1 || (color[v] === 0 && dfs(v))) return true;
		}
		color[u] = 2;
		return false;
	};
	for (let u = 0; u < edges.length; u++) {
		if (color[u] === 0 && dfs(u)) return true;
	}
	return false;
}

/** @param {OrientedStackBox[]} sorted */
function collectRayOcclusion(sorted) {
	const bounds = sorted.map(projectRawBoxBounds);
	/** @type {Set<number>[]} */
	const rayEdges = Array.from({ length: sorted.length }, () => new Set());
	const violations = [];

	for (let i = 0; i < sorted.length; i++) {
		for (let j = i + 1; j < sorted.length; j++) {
			const ox0 = Math.max(bounds[i].minX, bounds[j].minX);
			const ox1 = Math.min(bounds[i].maxX, bounds[j].maxX);
			const oy0 = Math.max(bounds[i].minY, bounds[j].minY);
			const oy1 = Math.min(bounds[i].maxY, bounds[j].maxY);
			if (ox1 <= ox0 + 1e-3 || oy1 <= oy0 + 1e-3) continue;

			for (let sx = 1; sx <= 3; sx++) {
				for (let sy = 1; sy <= 3; sy++) {
					const px = ox0 + ((ox1 - ox0) * sx) / 4;
					const py = oy0 + ((oy1 - oy0) * sy) / 4;
					const hitI = rayBoxMaxDepth(sorted[i], px, py);
					const hitJ = rayBoxMaxDepth(sorted[j], px, py);
					if (!hitI || !hitJ) continue;
					if (hitJ.minDepth >= hitI.maxDepth - 1e-3) {
						rayEdges[i].add(j);
					} else if (hitI.minDepth >= hitJ.maxDepth - 1e-3) {
						rayEdges[j].add(i);
						violations.push(
							`${sorted[j].box.key} painted after ${sorted[i].box.key} ` +
								`with ray depth [${hitJ.minDepth.toFixed(1)}, ${hitJ.maxDepth.toFixed(1)}] ` +
								`behind [${hitI.minDepth.toFixed(1)}, ${hitI.maxDepth.toFixed(1)}]`,
						);
					}
				}
			}
		}
	}
	return { rayEdges, violations };
}

/** @param {OrientedStackBox} ob */
function projectRawBoxBounds(ob) {
	const cos30 = Math.cos(Math.PI / 6);
	const sin30 = 0.5;
	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;
	for (const x of [ob.rx, ob.rx + ob.rLength]) {
		for (const y of [ob.ry, ob.ry + ob.rWidth]) {
			for (const z of [ob.box.z, ob.box.z + ob.box.height]) {
				const px = (x - y) * cos30;
				const py = (x + y) * sin30 - z;
				if (px < minX) minX = px;
				if (px > maxX) maxX = px;
				if (py < minY) minY = py;
				if (py > maxY) maxY = py;
			}
		}
	}
	return { minX, maxX, minY, maxY };
}

describe("StackHelper property-based verification", () => {
	it("orientation rotation forms a cyclic group of order 4 with exact inverse", () => {
		fc.assert(
			fc.property(arbOrientation, (o) => {
				assert.equal(rotateOrientationCounterClockwise(rotateOrientationClockwise(o)), o);
				assert.equal(rotateOrientationClockwise(rotateOrientationCounterClockwise(o)), o);
				let cur = o;
				for (let i = 0; i < 4; i++) cur = rotateOrientationClockwise(cur);
				assert.equal(cur, o);
			}),
		);
	});

	it("orientBox, orientPoint, and unorientPoint are exact inverses and preserve area", () => {
		fc.assert(
			fc.property(
				arbPositiveDim,
				arbPositiveDim,
				arbOrientation,
				fc.integer({ min: -500, max: 2500 }),
				fc.integer({ min: -500, max: 2500 }),
				fc.integer({ min: 10, max: 600 }),
				fc.integer({ min: 10, max: 600 }),
				(baseL, baseW, orientation, x, y, len, wid) => {
					const orientedPt = orientPoint(x, y, baseL, baseW, orientation);
					const roundTrippedPt = unorientPoint(
						orientedPt.x,
						orientedPt.y,
						baseL,
						baseW,
						orientation,
					);
					assert.ok(Math.abs(roundTrippedPt.x - x) < 1e-9);
					assert.ok(Math.abs(roundTrippedPt.y - y) < 1e-9);

					/** @type {NormalizedStackBox} */
					const normBox = {
						weight: 0,
						volume: len * wid * 100,
						layers: [1],
						key: "A",
						x,
						y,
						z: 0,
						length: len,
						width: wid,
						height: 100,
						layer: 1,
						shape: "Box",
						category: "",
						title: "",
						subtitle: "",
						state: "None",
						sequence: 0,
						overhang: false,
						exceedsMaxHeight: false,
						isTopCovered: false,
					};
					const ob = orientBox(normBox, baseL, baseW, orientation);
					// Area is preserved
					assert.equal(ob.rLength * ob.rWidth, len * wid);

					// All 4 oriented corners round-trip through unorientPoint (rules out reflections)
					const orientedCorners = [
						[ob.rx, ob.ry],
						[ob.rx + ob.rLength, ob.ry],
						[ob.rx, ob.ry + ob.rWidth],
						[ob.rx + ob.rLength, ob.ry + ob.rWidth],
					];
					const worldXs = [];
					const worldYs = [];
					for (const [cx, cy] of orientedCorners) {
						const back = unorientPoint(cx, cy, baseL, baseW, orientation);
						worldXs.push(back.x);
						worldYs.push(back.y);
					}
					assert.ok(Math.abs(Math.min(...worldXs) - x) < 1e-9);
					assert.ok(Math.abs(Math.max(...worldXs) - (x + len)) < 1e-9);
					assert.ok(Math.abs(Math.min(...worldYs) - y) < 1e-9);
					assert.ok(Math.abs(Math.max(...worldYs) - (y + wid)) < 1e-9);
				},
			),
		);
	});

	it("orientBox preserves pairwise 3D collision invariance across all 4 orientations", () => {
		fc.assert(
			fc.property(
				arbPositiveDim,
				arbPositiveDim,
				arbOrientation,
				arbBoxInput,
				arbBoxInput,
				(baseL, baseW, orientation, rawA, rawB) => {
					const snap = buildStackSnapshot([rawA, rawB], baseL, baseW, 0, () => {});
					if (snap.boxes.length < 2) return;
					const [a, b] = snap.boxes;
					const oa = orientBox(a, baseL, baseW, orientation);
					const ob = orientBox(b, baseL, baseW, orientation);
					const worldCollide = checkBoxCollision(a, b);
					const orientedCollide = checkBoxCollision(
						{
							x: oa.rx,
							y: oa.ry,
							z: oa.box.z,
							length: oa.rLength,
							width: oa.rWidth,
							height: oa.box.height,
						},
						{
							x: ob.rx,
							y: ob.ry,
							z: ob.box.z,
							length: ob.rLength,
							width: ob.rWidth,
							height: ob.box.height,
						},
					);
					assert.equal(orientedCollide, worldCollide);
				},
			),
		);
	});

	it("computeLayerLayout toSvg/fromSvg is strictly invertible and fits all boxes", () => {
		fc.assert(
			fc.property(
				arbPositiveDim,
				arbPositiveDim,
				arbOrientation,
				fc.array(arbBoxInput, { minLength: 1, maxLength: 10 }),
				fc.integer({ min: 120, max: 1200 }),
				fc.integer({ min: 120, max: 900 }),
				(baseL, baseW, orientation, items, vw, vh) => {
					const snap = buildStackSnapshot(items, baseL, baseW, 0, () => {});
					const oriented = snap.boxes.map((b) =>
						orientBox(b, snap.baseLength, snap.baseWidth, orientation),
					);
					const layout = computeLayerLayout(snap, orientation, oriented, vw, vh);
					assert.ok(Number.isFinite(layout.scale) && layout.scale > 0);
					// Carrier corners fit within viewBox
					for (const cx of [0, layout.orientedLength]) {
						for (const cy of [0, layout.orientedWidth]) {
							const cp = layout.toSvg(cx, cy);
							assert.ok(cp.x >= -1e-6 && cp.x <= vw + 1e-6);
							assert.ok(cp.y >= -1e-6 && cp.y <= vh + 1e-6);
						}
					}
					// Every box corner fits within viewBox and round-trips through fromSvg
					for (const ob of oriented) {
						for (const bx of [ob.rx, ob.rx + ob.rLength]) {
							for (const by of [ob.ry, ob.ry + ob.rWidth]) {
								const p = layout.toSvg(bx, by);
								assert.ok(p.x >= -1e-6 && p.x <= vw + 1e-6);
								assert.ok(p.y >= -1e-6 && p.y <= vh + 1e-6);
								const inv = layout.fromSvg(p.x, p.y);
								assert.ok(Math.abs(inv.x - bx) < 1e-6);
								assert.ok(Math.abs(inv.y - by) < 1e-6);
							}
						}
					}
				},
			),
		);
	});

	it("createIsometricProjection projects every box corner finitely inside viewBox", () => {
		fc.assert(
			fc.property(
				arbPositiveDim,
				arbPositiveDim,
				arbOrientation,
				fc.array(arbBoxInput, { minLength: 1, maxLength: 12 }),
				fc.integer({ min: 200, max: 1000 }),
				fc.integer({ min: 200, max: 800 }),
				fc.integer({ min: 0, max: 60 }),
				(baseL, baseW, orientation, items, vw, vh, padding) => {
					const snap = buildStackSnapshot(items, baseL, baseW, 1500, () => {});
					const oriented = snap.boxes.map((b) =>
						orientBox(b, snap.baseLength, snap.baseWidth, orientation),
					);
					const { orientedLength, orientedWidth } = getOrientedBaseSize(
						snap.baseLength,
						snap.baseWidth,
						orientation,
					);
					const maxVisualZ = Math.max(snap.totalHeight, snap.maxHeight, 100);
					const { strategy, scale } = createIsometricProjection(
						orientedLength,
						orientedWidth,
						maxVisualZ,
						144,
						vw,
						vh,
						padding,
						oriented,
					);
					assert.ok(Number.isFinite(scale) && scale > 0);
					for (const ob of oriented) {
						for (const x of [ob.rx, ob.rx + ob.rLength]) {
							for (const y of [ob.ry, ob.ry + ob.rWidth]) {
								for (const z of [ob.box.z, ob.box.z + ob.box.height]) {
									const pt = strategy.project(x, y, z);
									assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
									assert.ok(
										pt.x >= padding - 1e-9 && pt.x <= vw - padding + 1e-9,
									);
									assert.ok(
										pt.y >= padding - 1e-9 && pt.y <= vh - padding + 1e-9,
									);
								}
							}
						}
					}
				},
			),
		);
	});

	it("computeElevationLayout fits carrier and boxes, anchors baseY at z=0, and is monotonic", () => {
		fc.assert(
			fc.property(
				arbPositiveDim,
				arbPositiveDim,
				arbOrientation,
				fc.array(arbBoxInput, { minLength: 1, maxLength: 8 }),
				fc.integer({ min: 0, max: 300 }),
				fc.boolean(),
				fc.integer({ min: 0, max: 2000 }),
				fc.integer({ min: 200, max: 900 }),
				fc.integer({ min: 180, max: 700 }),
				(baseL, baseW, orientation, items, baseDepth, showMaxHeight, maxHeight, vw, vh) => {
					const snap = buildStackSnapshot(items, baseL, baseW, maxHeight, () => {});
					const oriented = snap.boxes.map((b) =>
						orientBox(b, snap.baseLength, snap.baseWidth, orientation),
					);
					const layout = computeElevationLayout(
						snap,
						orientation,
						oriented,
						baseDepth,
						showMaxHeight,
						vw,
						vh,
					);
					assert.equal(layout.sx, layout.scale);
					assert.equal(layout.sz, layout.scale);
					assert.ok(Math.abs(layout.toY(0) - layout.baseY) < 1e-9);
					assert.ok(layout.toX(100) > layout.toX(0));
					assert.ok(layout.toY(100) < layout.toY(0));
					for (const ob of oriented) {
						assert.ok(
							layout.toX(ob.rx) >= 0 && layout.toX(ob.rx + ob.rLength) <= vw + 1e-6,
						);
						assert.ok(
							layout.toY(ob.box.z + ob.box.height) >= 0 &&
								layout.toY(ob.box.z) <= vh + 1e-6,
						);
					}
				},
			),
		);
	});

	it("sortBoxesForIso satisfies the 2D isometric ray-casting painter's-order oracle on non-colliding stacks", () => {
		// Generate non-colliding integer-grid boxes on a 4x4x4 lattice (guarantees acyclic occlusion)
		const arbStack = fc
			.array(
				fc.record({
					gx: fc.integer({ min: 0, max: 3 }),
					gy: fc.integer({ min: 0, max: 3 }),
					gz: fc.integer({ min: 0, max: 3 }),
					gl: fc.integer({ min: 1, max: 2 }),
					gw: fc.integer({ min: 1, max: 2 }),
					gh: fc.integer({ min: 1, max: 2 }),
				}),
				{ minLength: 2, maxLength: 16 },
			)
			.map((specs) => {
				/** @type {StackBoxInput[]} */
				const placed = [];
				for (let i = 0; i < specs.length; i++) {
					const s = specs[i];
					const cand = {
						key: `B-${i}`,
						x: s.gx * 200,
						y: s.gy * 200,
						z: s.gz * 200,
						length: s.gl * 200,
						width: s.gw * 200,
						height: s.gh * 200,
						layer: 0,
						shape: "Box",
						category: "",
						title: "",
						subtitle: "",
						state: "None",
						sequence: 0,
						visible: true,
					};
					if (placed.every((p) => !checkBoxCollision(p, cand))) {
						placed.push(cand);
					}
				}
				return placed;
			});

		fc.assert(
			fc.property(arbStack, arbOrientation, (items, orientation) => {
				if (items.length < 2) return;
				const snap = buildStackSnapshot(items, 1200, 1200, 0, () => {});
				const oriented = snap.boxes.map((b) =>
					orientBox(b, snap.baseLength, snap.baseWidth, orientation),
				);
				const sorted = sortBoxesForIso(oriented);

				// Always an exact permutation
				assert.equal(sorted.length, oriented.length);
				assert.deepEqual(
					sorted.map((o) => o.box.key).toSorted(),
					oriented.map((o) => o.box.key).toSorted(),
				);

				// Ray-casting oracle: whenever the independent ray-occlusion graph is acyclic
				// (no 3-box Penrose pinwheel cycle), every overlapping pair (i < j) in `sorted`
				// must satisfy: box j is strictly in front of box i.
				const { rayEdges, violations } = collectRayOcclusion(sorted);
				if (!hasDirectedCycle(rayEdges)) {
					assert.deepEqual(
						violations,
						[],
						`Acyclic stack had painter violations: ${violations.join("; ")}`,
					);
				}
			}),
			{ numRuns: 200 },
		);
	});

	it("sortBoxesForIso breaks a Penrose cycle by centroid depth, regardless of insertion order", () => {
		const snap = buildStackSnapshot(
			[
				{
					key: "B-0",
					x: 200,
					y: 0,
					z: 0,
					length: 200,
					width: 200,
					height: 440,
					layer: 0,
					shape: "Box",
					category: "",
					title: "",
					subtitle: "",
					state: "None",
					sequence: 0,
					visible: true,
				},
				{
					key: "B-1",
					x: 200,
					y: 200,
					z: 0,
					length: 400,
					width: 200,
					height: 200,
					layer: 0,
					shape: "Box",
					category: "",
					title: "",
					subtitle: "",
					state: "None",
					sequence: 0,
					visible: true,
				},
				{
					key: "B-3",
					x: 400,
					y: 0,
					z: 200,
					length: 200,
					width: 360,
					height: 200,
					layer: 0,
					shape: "Box",
					category: "",
					title: "",
					subtitle: "",
					state: "None",
					sequence: 0,
					visible: true,
				},
			],
			1200,
			1200,
			0,
			() => {},
		);
		const oriented = snap.boxes.map((b) => orientBox(b, 1200, 1200, "Left"));
		// Each pair has a strict paint order along a different axis, forming a cycle.
		const [a, b, c] = oriented;
		for (const [back, front] of [
			[a, b],
			[b, c],
			[c, a],
		]) {
			assert.deepEqual(sortBoxesForIso([front, back]), [back, front]);
		}
		// After rotation the centroid depths are 1180 (c), 1200 (b), 1220 (a).
		for (const boxes of [oriented, oriented.toReversed(), [b, a, c]]) {
			assert.deepEqual(sortBoxesForIso(boxes), [c, b, a]);
		}
	});

	it("markTopCoverage matches a brute-force discrete 2D grid oracle", () => {
		// Base box is [0, 10] x [0, 10] at z=[0, 10]; upper boxes sit at z=10 with integer coords in [0..10]
		const arbUpperRects = fc.array(
			fc.record({
				x: fc.integer({ min: -2, max: 9 }),
				y: fc.integer({ min: -2, max: 9 }),
				length: fc.integer({ min: 1, max: 8 }),
				width: fc.integer({ min: 1, max: 8 }),
			}),
			{ minLength: 0, maxLength: 6 },
		);

		fc.assert(
			fc.property(arbUpperRects, (uppers) => {
				const base = {
					key: "BASE",
					x: 0,
					y: 0,
					z: 0,
					length: 10,
					width: 10,
					height: 10,
					layer: 1,
					shape: "Box",
					category: "",
					title: "",
					subtitle: "",
					state: "None",
					sequence: 0,
					visible: true,
				};
				const items = [
					base,
					...uppers.map((u, idx) => ({
						key: `U-${idx}`,
						x: u.x,
						y: u.y,
						z: 10,
						length: u.length,
						width: u.width,
						height: 10,
						layer: 2,
						shape: "Box",
						category: "",
						title: "",
						subtitle: "",
						state: "None",
						sequence: 0,
						visible: true,
					})),
				];

				const snap = buildStackSnapshot(items, 10, 10, 0, () => {});
				const baseResult = snap.boxes.find((b) => b.key === "BASE");

				// Brute-force 10x10 unit cell oracle
				let coveredCells = 0;
				for (let cx = 0; cx < 10; cx++) {
					for (let cy = 0; cy < 10; cy++) {
						const covered = uppers.some(
							(u) =>
								cx >= u.x && cx < u.x + u.length && cy >= u.y && cy < u.y + u.width,
						);
						if (covered) coveredCells++;
					}
				}
				assert.ok(baseResult);
				assert.equal(baseResult.isTopCovered, coveredCells >= 50);
			}),
			{ numRuns: 200 },
		);
	});

	it("checkStackPlacement agrees with overhang, maxHeight, 3D collision, and excludeKey", () => {
		fc.assert(
			fc.property(
				arbPositiveDim,
				arbPositiveDim,
				fc.integer({ min: 0, max: 2000 }),
				fc.array(arbBoxInput, { minLength: 1, maxLength: 8 }),
				fc.integer({ min: -100, max: 2100 }),
				fc.integer({ min: -100, max: 2100 }),
				fc.integer({ min: 0, max: 1500 }),
				fc.integer({ min: 10, max: 600 }),
				fc.integer({ min: 10, max: 600 }),
				fc.integer({ min: 10, max: 600 }),
				(baseL, baseW, maxH, items, cx, cy, cz, cl, cw, ch) => {
					const snap = buildStackSnapshot(items, baseL, baseW, maxH, () => {});
					const res = checkStackPlacement(snap, cx, cy, cz, cl, cw, ch);
					assert.equal(
						res.fits,
						!res.overhang && !res.exceedsMaxHeight && res.collidingKeys.length === 0,
					);
					// Excluding an existing box's own key removes it from collidingKeys
					if (snap.boxes.length > 0) {
						const first = snap.boxes[0];
						const selfCheck = checkStackPlacement(
							snap,
							first.x,
							first.y,
							first.z,
							first.length,
							first.width,
							first.height,
							first.key,
						);
						assert.equal(selfCheck.collidingKeys.includes(first.key), false);
					}
				},
			),
		);
	});

	it("buildStackSnapshot and checkStackPlacement never throw or emit NaN on pathological floats", () => {
		const arbEdgeFloat = fc.oneof(
			fc.double({ min: -1e12, max: 1e12, noNaN: true }),
			fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0, 0),
		);
		fc.assert(
			fc.property(
				arbEdgeFloat,
				arbEdgeFloat,
				arbEdgeFloat,
				fc.array(
					fc.record({
						key: fc.string({ maxLength: 8 }),
						x: arbEdgeFloat,
						y: arbEdgeFloat,
						z: arbEdgeFloat,
						length: arbEdgeFloat,
						width: arbEdgeFloat,
						height: arbEdgeFloat,
						layer: arbEdgeFloat,
						shape: fc.constantFrom("Box", "", "Sheet"),
						category: fc.string({ maxLength: 8 }),
						title: fc.string({ maxLength: 8 }),
						subtitle: fc.string({ maxLength: 8 }),
						state: fc.string({ maxLength: 8 }),
						sequence: arbEdgeFloat,
						visible: fc.boolean(),
					}),
					{ maxLength: 8 },
				),
				(baseL, baseW, maxH, items) => {
					const snap = buildStackSnapshot(items, baseL, baseW, maxH, () => {});
					assert.ok(Number.isFinite(snap.baseLength) && snap.baseLength > 0);
					assert.ok(Number.isFinite(snap.baseWidth) && snap.baseWidth > 0);
					assert.ok(Number.isFinite(snap.maxHeight) && snap.maxHeight >= 0);
					assert.ok(Number.isFinite(snap.totalHeight) && snap.totalHeight >= 0);
					for (const b of snap.boxes) {
						assert.ok(
							Number.isFinite(b.x) &&
								Number.isFinite(b.y) &&
								Number.isFinite(b.z) &&
								Number.isFinite(b.length) &&
								Number.isFinite(b.width) &&
								Number.isFinite(b.height),
						);
					}
					const check = checkStackPlacement(snap, baseL, baseW, maxH, baseL, baseW, maxH);
					assert.equal(typeof check.fits, "boolean");
				},
			),
			{ numRuns: 200 },
		);
	});

	it("layer membership obeys geometric bounds, ordering, and volume/seat conservation", () => {
		fc.assert(
			fc.property(fc.array(arbBoxInput, { minLength: 1, maxLength: 12 }), (items) => {
				const snap = buildStackSnapshot(items, 1200, 800, 0, () => {});
				const seatByLayer = new Map(
					snap.layers.map((summary) => [summary.layer, summary.minZ]),
				);
				for (const b of snap.boxes) {
					assert.ok(b.layers.length >= 1, `${b.key}: belongs to at least one layer`);
					assert.ok(b.layers.includes(b.layer), `${b.key}: always includes its seat`);
					assert.equal(
						new Set(b.layers).size,
						b.layers.length,
						`${b.key}: no duplicates`,
					);
					for (let i = 1; i < b.layers.length; i++) {
						const prev = b.layers[i - 1];
						const curr = b.layers[i];
						const prevZ = seatByLayer.get(prev);
						const currZ = seatByLayer.get(curr);
						assert.ok(prevZ !== undefined && currZ !== undefined, b.key);
						assert.ok(
							prevZ < currZ || (prevZ === currZ && prev < curr),
							`${b.key}: layers sorted by seat z then id`,
						);
					}
					for (const [layerId, seatZ] of seatByLayer) {
						const member = b.layers.includes(layerId);
						assert.equal(isInLayer(b, layerId), member, `${b.key}: isInLayer parity`);
						if (layerId !== b.layer) {
							if (seatZ <= b.z || seatZ >= b.z + b.height) {
								assert.equal(
									member,
									false,
									`${b.key}: cannot occupy layer ${layerId} outside [${b.z}, ${b.z + b.height}]`,
								);
							} else if (seatZ > b.z + 1e-2 && seatZ < b.z + b.height - 1e-2) {
								assert.equal(
									member,
									true,
									`${b.key}: must occupy layer ${layerId} whose seat lies strictly inside`,
								);
							}
						}
					}
					assert.equal(isInLayer(b, 0), true, "0 means all layers");
					assert.equal(isInLayer(b, -1), true, "negative means all layers");
					assert.equal(isInLayer(b, 999999), false, "unknown layer returns false");
				}
				assert.equal(
					snap.layers.reduce((n, layer) => n + layer.usedVolume, 0),
					snap.usedVolume,
					"each slice counts once",
				);
				let seated = 0;
				for (const summary of snap.layers) {
					assert.ok(summary.minZ <= summary.maxZ + 1e-9);
					seated += summary.itemCount;
				}
				assert.equal(
					seated,
					snap.boxes.length,
					"every item counts once, in its seat layer",
				);
			}),
			{ numRuns: 200 },
		);
	});
});
