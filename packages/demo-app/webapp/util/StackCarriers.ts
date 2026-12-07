/**
 * Demo-app load carriers registered through `registerStackCarrier`. Nothing here
 * ships with the library: each carrier is a consumer-side extension showing one
 * kind of geometry, ready to copy into an app.
 */

// #region doc:stackvis-rollcage
import type RenderManager from "sap/ui/core/RenderManager";
import { StackCarrier } from "ui5/misc/util/library";
import { formatSvgPoints, type Point2D } from "ui5/misc/util/spatial/stack/StackHelper";
import {
	getStackCarrier,
	type ElevationCarrierContext,
	type IsoCarrierContext,
	type StackCarrierRenderer,
	type TopCarrierContext,
} from "ui5/misc/util/spatial/stack/StackCarrierRegistry";

function polyline(rm: RenderManager, cls: string, pts: readonly Point2D[], closed = false): void {
	rm.openStart(closed ? "polygon" : "polyline")
		.class(cls)
		.attr("points", formatSvgPoints(pts))
		.openEnd()
		.close(closed ? "polygon" : "polyline");
}

function rimRect(rm: RenderManager, ctx: TopCarrierContext, cls: string): void {
	const { layout } = ctx;
	polyline(
		rm,
		cls,
		[
			layout.toSvg(0, 0),
			layout.toSvg(layout.orientedLength, 0),
			layout.toSvg(layout.orientedLength, layout.orientedWidth),
			layout.toSvg(0, layout.orientedWidth),
		],
		true,
	);
}

/** Cage height above the deck; fixed hardware, independent of `maxHeight`. */
const ROLL_CAGE_HEIGHT = 1800;
const ROLL_CAGE_RAILS = [0.25, 0.5, 0.75, 1];

/** Posts at `posts`, horizontal mesh rails along the wall run `wall`. */
function renderCageIso(
	rm: RenderManager,
	ctx: IsoCarrierContext,
	posts: readonly (readonly [number, number])[],
	wall: readonly (readonly [number, number])[],
): void {
	const p = ctx.projection;
	const h = ctx.wallHeight;
	for (const [x, y] of posts) {
		polyline(rm, "demoCarrier__post", [p.project(x, y, 0), p.project(x, y, h)]);
	}
	for (const ratio of ROLL_CAGE_RAILS) {
		polyline(
			rm,
			"demoCarrier__rail",
			wall.map(([x, y]) => p.project(x, y, h * ratio)),
		);
	}
}

function renderCageElevationPosts(rm: RenderManager, ctx: ElevationCarrierContext): void {
	const { layout, wallHeight: h, length } = ctx;
	for (const x of [0, length]) {
		polyline(rm, "demoCarrier__post", [
			{ x: layout.toX(x), y: layout.toY(0) },
			{ x: layout.toX(x), y: layout.toY(h) },
		]);
	}
}

function renderCageElevation(rm: RenderManager, ctx: ElevationCarrierContext): void {
	const { layout, wallHeight: h, length } = ctx;
	renderCageElevationPosts(rm, ctx);
	for (const ratio of ROLL_CAGE_RAILS) {
		const y = layout.toY(h * ratio);
		polyline(rm, "demoCarrier__rail", [
			{ x: layout.toX(0), y },
			{ x: layout.toX(length), y },
		]);
	}
}

/**
 * Roll cage (wire container): a platform deck, four corner posts, and mesh rails.
 * In 3D iso, far walls render behind the load and near walls over it. In 2D elevation,
 * the back pass draws the full posts and rails behind the items while the front pass
 * draws only the outer left/right posts so horizontal rails never cut across solid boxes.
 */
export const RollCageCarrier: StackCarrierRenderer = {
	getWallHeight: () => ROLL_CAGE_HEIGHT,
	renderIso(rm, ctx) {
		getStackCarrier(StackCarrier.Platform).renderIso(rm, ctx);
		renderCageIso(rm, ctx, [ctx.farOutline[1]], ctx.farOutline);
	},
	renderIsoFront(rm, ctx) {
		renderCageIso(rm, ctx, ctx.nearOutline, ctx.nearOutline);
	},
	renderElevation(rm, ctx) {
		getStackCarrier(StackCarrier.Platform).renderElevation(rm, ctx);
		renderCageElevation(rm, ctx);
	},
	renderElevationFront: renderCageElevationPosts,
	renderTop: (rm, ctx) => getStackCarrier(StackCarrier.Platform).renderTop(rm, ctx),
	renderTopFront: (rm, ctx) => rimRect(rm, ctx, "demoCarrier__rim"),
};
// #endregion doc:stackvis-rollcage

/** Mesh pallet box wall height above the deck. */
const MESH_BOX_HEIGHT = 800;
const MESH_COLUMNS = 8;
const MESH_ROWS = 4;

/** One mesh wall from corner `a` to corner `b`: a translucent panel plus a grid. */
function renderMeshWall(
	rm: RenderManager,
	toSvg: (x: number, y: number, z: number) => Point2D,
	a: readonly [number, number],
	b: readonly [number, number],
	h: number,
): void {
	const at = (t: number, z: number): Point2D =>
		toSvg(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z);
	polyline(rm, "demoCarrier__panel", [at(0, 0), at(1, 0), at(1, h), at(0, h)], true);
	for (let i = 1; i < MESH_COLUMNS; i++) {
		polyline(rm, "demoCarrier__mesh", [at(i / MESH_COLUMNS, 0), at(i / MESH_COLUMNS, h)]);
	}
	for (let j = 1; j <= MESH_ROWS; j++) {
		const z = (h * j) / MESH_ROWS;
		polyline(rm, j === MESH_ROWS ? "demoCarrier__rail" : "demoCarrier__mesh", [
			at(0, z),
			at(1, z),
		]);
	}
}

function renderMeshWalls(
	rm: RenderManager,
	ctx: IsoCarrierContext,
	run: readonly (readonly [number, number])[],
): void {
	const toSvg = (x: number, y: number, z: number): Point2D => ctx.projection.project(x, y, z);
	for (let i = 0; i < run.length - 1; i++) {
		renderMeshWall(rm, toSvg, run[i], run[i + 1], ctx.wallHeight);
	}
}

function renderMeshElevation(rm: RenderManager, ctx: ElevationCarrierContext): void {
	const toSvg = (x: number, _y: number, z: number): Point2D => ({
		x: ctx.layout.toX(x),
		y: ctx.layout.toY(z),
	});
	renderMeshWall(rm, toSvg, [0, 0], [ctx.length, 0], ctx.wallHeight);
}

/**
 * Mesh pallet box (Gitterbox): pallet feet and four mesh walls of a fixed
 * height. Its wall top is the load limit, so it coincides with `maxHeight`.
 */
export const MeshBoxCarrier: StackCarrierRenderer = {
	getWallHeight: () => MESH_BOX_HEIGHT,
	renderIso(rm, ctx) {
		getStackCarrier(StackCarrier.Pallet).renderIso(rm, ctx);
		renderMeshWalls(rm, ctx, ctx.farOutline);
	},
	renderIsoFront: (rm, ctx) => renderMeshWalls(rm, ctx, ctx.nearOutline),
	renderElevation(rm, ctx) {
		getStackCarrier(StackCarrier.Pallet).renderElevation(rm, ctx);
		renderMeshElevation(rm, ctx);
	},
	renderElevationFront: renderMeshElevation,
	renderTop: (rm, ctx) => getStackCarrier(StackCarrier.Pallet).renderTop(rm, ctx),
	renderTopFront: (rm, ctx) => rimRect(rm, ctx, "demoCarrier__rim"),
};

/**
 * LD3 (IATA AKE) air-freight container in its own carrier frame (x along `baseLength`).
 * Reference envelope: 2007 x 1534 x 1626 mm on a 1562 mm floor; the 445 mm overhang is
 * the sloped side. Slope heights (about 150 mm at the base rail, 500 mm where it meets
 * the side wall) are measured from a manufacturer drawing, not a published figure: check
 * your airline's ULD data before relying on them.
 */
const ULD = { length: 2007, width: 1534, floor: 1562, slopeFrom: 150, slopeTo: 500, height: 1626 };

interface UldProfile {
	length: number;
	width: number;
	floor: number;
	slopeFrom: number;
	slopeTo: number;
	height: number;
}

/** Scales the LD3 contour to the active carrier's `baseLength` / `baseWidth` (exact at 2007x1534). */
function resolveUldProfile(ctx: { baseLength: number; baseWidth: number }): UldProfile {
	const floor = (ctx.baseLength * ULD.floor) / ULD.length;
	return { ...ULD, length: ctx.baseLength, width: ctx.baseWidth, floor };
}

/** A flat shell face: carrier-frame corners plus its outward normal. */
interface Face {
	pts: [number, number, number][];
	normal: [number, number, number];
}

/** Shell faces: the side profile is the floor, base rail, slope, outer wall, and roof. */
function uldFaces(uld: UldProfile): Face[] {
	const { length: L, width: W, floor: F, slopeFrom: s0, slopeTo: s1, height: H } = uld;
	const profile = (y: number): [number, number, number][] => [
		[0, y, 0],
		[F, y, 0],
		[F, y, s0],
		[L, y, s1],
		[L, y, H],
		[0, y, H],
	];
	const across = (x0: number, z0: number, x1: number, z1: number): Face["pts"] => [
		[x0, 0, z0],
		[x0, W, z0],
		[x1, W, z1],
		[x1, 0, z1],
	];
	return [
		{ pts: profile(0), normal: [0, -1, 0] },
		{ pts: profile(W), normal: [0, 1, 0] },
		{ pts: across(0, 0, 0, H), normal: [-1, 0, 0] },
		{ pts: across(F, 0, F, s0), normal: [1, 0, 0] },
		{ pts: across(F, s0, L, s1), normal: [s1 - s0, 0, -(L - F)] },
		{ pts: across(L, s1, L, H), normal: [1, 0, 0] },
		{ pts: across(0, H, L, H), normal: [0, 0, 1] },
	];
}

/** Lowest z a load may occupy at carrier `x`: 0 over the floor, then the rail and slope. */
function contourFloorAt(x: number): number {
	const { length: L, floor: F, slopeFrom: s0, slopeTo: s1 } = ULD;
	if (x <= F) return 0;
	return s0 + ((x - F) * (s1 - s0)) / (L - F);
}

/**
 * Whether a box (carrier frame) stays inside the LD3 contour: within the envelope, and
 * above the slope at its outer edge. The library does not check carrier geometry, so
 * the demo runs this and marks misfits with the `error` state.
 */
export function fitsUldContour(item: {
	x: number;
	z: number;
	length: number;
	height: number;
}): boolean {
	if (item.x < 0 || item.z < 0) return false;
	const outerX = item.x + item.length;
	if (outerX > ULD.length || item.z + item.height > ULD.height) return false;
	return item.z >= contourFloorAt(outerX);
}

/** Rotates a carrier-frame direction into the oriented frame. */
function orientDir(
	ctx: { orient(x: number, y: number): Point2D },
	nx: number,
	ny: number,
): Point2D {
	const o = ctx.orient(0, 0);
	const d = ctx.orient(nx, ny);
	return { x: d.x - o.x, y: d.y - o.y };
}

/** Iso camera looks from +x, +y, +z: a face is visible when its normal points that way. */
function renderUldIso(rm: RenderManager, ctx: IsoCarrierContext, facingCamera: boolean): void {
	for (const face of uldFaces(resolveUldProfile(ctx))) {
		const d = orientDir(ctx, face.normal[0], face.normal[1]);
		if (d.x + d.y + face.normal[2] > 0 !== facingCamera) continue;
		const pts = face.pts.map(([x, y, z]) => {
			const o = ctx.orient(x, y);
			return ctx.projection.project(o.x, o.y, z);
		});
		polyline(rm, "demoCarrier__shell", pts, true);
	}
}

/**
 * When the slope faces the viewer side-on, paints the area outside it with the view
 * background, so layer bands (drawn first, across the full envelope) don't suggest
 * usable space there. Items drawn later still show if they intrude.
 */
function renderUldOutsideMask(
	rm: RenderManager,
	ctx: ElevationCarrierContext,
	uld: UldProfile,
): void {
	if (Math.abs(orientDir(ctx, 1, 0).x) < 0.5) return;
	const { length: L, floor: F, slopeFrom: s0, slopeTo: s1 } = uld;
	const pts = [
		[F, 0],
		[L, 0],
		[L, s1],
		[F, s0],
	].map(([x, z]) => ({ x: ctx.layout.toX(ctx.orient(x, 0).x), y: ctx.layout.toY(z) }));
	polyline(rm, "demoCarrier__mask", pts, true);
}

/** Elevation looks from +y: near faces point to +y in the oriented frame. */
function renderUldElevation(rm: RenderManager, ctx: ElevationCarrierContext, near: boolean): void {
	const uld = resolveUldProfile(ctx);
	if (!near) renderUldOutsideMask(rm, ctx, uld);
	for (const face of uldFaces(uld)) {
		if (orientDir(ctx, face.normal[0], face.normal[1]).y > 0 !== near) continue;
		const pts = face.pts.map(([x, y, z]) => ({
			x: ctx.layout.toX(ctx.orient(x, y).x),
			y: ctx.layout.toY(z),
		}));
		polyline(rm, "demoCarrier__shell", pts, true);
	}
}

function renderUldFloor(rm: RenderManager, ctx: TopCarrierContext): void {
	const uld = resolveUldProfile(ctx);
	const pts = [
		[0, 0],
		[uld.floor, 0],
		[uld.floor, uld.width],
		[0, uld.width],
	].map(([x, y]) => {
		const o = ctx.orient(x, y);
		return ctx.layout.toSvg(o.x, o.y);
	});
	polyline(rm, "ui5MiscUtilStackBase__top", pts, true);
}

/**
 * Air-freight ULD (LD3) contour: deckless, with a sloped side. The shell is not
 * symmetric, so geometry is described once in the carrier frame and mapped with
 * `ctx.orient`; faces are split into back and front by which way they face.
 * Use with `baseLength` 2007 and `baseWidth` 1534.
 */
export const UldContourCarrier: StackCarrierRenderer = {
	hasDeck: false,
	getWallHeight: () => ULD.height,
	// Subtract the sloped lower-corner cut-off from the bounding box (capped to effectiveMaxLoadHeight when lower).
	getCapacityVolume(ctx) {
		const uld = resolveUldProfile(ctx);
		const h =
			ctx.effectiveMaxLoadHeight > 0
				? Math.min(uld.height, ctx.effectiveMaxLoadHeight)
				: uld.height;
		const dx = uld.length - uld.floor;
		const cutArea =
			h >= uld.slopeTo
				? dx * ((uld.slopeFrom + uld.slopeTo) / 2)
				: dx * Math.min(h, uld.slopeFrom) +
					(h > uld.slopeFrom
						? dx *
							(h - uld.slopeFrom) *
							(1 - (h - uld.slopeFrom) / (2 * (uld.slopeTo - uld.slopeFrom)))
						: 0);
		return Math.max(0, uld.length * h - cutArea) * uld.width;
	},
	renderIso: (rm, ctx) => renderUldIso(rm, ctx, false),
	renderIsoFront: (rm, ctx) => renderUldIso(rm, ctx, true),
	renderElevation: (rm, ctx) => renderUldElevation(rm, ctx, false),
	renderElevationFront: (rm, ctx) => renderUldElevation(rm, ctx, true),
	renderTop: renderUldFloor,
	renderTopFront: (rm, ctx) => rimRect(rm, ctx, "demoCarrier__rim"),
};

/** Typed demo carrier names shared between `DEMO_CARRIERS` and scenarios. */
export const DemoCarrier = {
	RollCage: "RollCage",
	MeshBox: "MeshBox",
	UldContour: "UldContour",
} as const;

/** Demo carrier names, in Carrier select order. */
export const DEMO_CARRIERS: Record<string, StackCarrierRenderer> = {
	[DemoCarrier.RollCage]: RollCageCarrier,
	[DemoCarrier.MeshBox]: MeshBoxCarrier,
	[DemoCarrier.UldContour]: UldContourCarrier,
};
