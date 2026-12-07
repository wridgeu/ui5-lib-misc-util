import type RenderManager from "sap/ui/core/RenderManager";
import Log from "sap/base/Log";
import {
	formatSvgPoints,
	type Point2D,
	type StackElevationLayout,
	type StackLayerLayout,
	type StackProjectionStrategy,
} from "./StackHelper";
import type StackCarrier from "./StackCarrier";
import type StackLimitMode from "./StackLimitMode";
import type StackOrientation from "./StackOrientation";
import type StackViewBase from "./StackViewBase";

const LOG_COMPONENT = "ui5.misc.util.spatial.stack.StackCarrierRegistry";

/**
 * Carrier geometry shared by every carrier render context. All sizes are in
 * world units and already oriented: `length` runs along the viewed face.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export interface StackCarrierGeometry {
	/** Owning control ID (prefix for control-scoped `<defs>` references). */
	controlId: string;
	/** Owning control, for custom properties, unit label, or texts. */
	control: StackViewBase;
	/** Active 4-way viewing orientation. */
	orientation: StackOrientation;
	/** Unoriented, sanitized carrier length along the carrier X axis (matches `orient(x, y)`). */
	baseLength: number;
	/** Unoriented, sanitized carrier width along the carrier Y axis (matches `orient(x, y)`). */
	baseWidth: number;
	/** Oriented carrier length (x axis). */
	length: number;
	/** Oriented carrier width (y axis). */
	width: number;
	/** Effective deck thickness (matches `baseHeight`, or `0` for carriers with `hasDeck: false`). */
	deckHeight: number;
	/** Bindable physical carrier wall/container height above the deck (`0` when unset). */
	carrierHeight: number;
	/** Configured control `maxHeight` (`0` when unset). */
	maxHeight: number;
	/** Reference basis for `maxHeight` (`"Load"` from deck top or `"Total"` from floor). */
	maxHeightMode: StackLimitMode;
	/** Effective load-height limit above the deck (`z = 0`), accounting for `maxHeightMode` and `deckHeight`. */
	effectiveMaxLoadHeight: number;
	/**
	 * Maps a carrier-frame point (`x` along `baseLength`, `y` along `baseWidth`, like
	 * item coordinates) into this oriented frame. Symmetric carriers can ignore it;
	 * asymmetric ones (a ULD's sloped side) describe their geometry once and orient it.
	 */
	orient(x: number, y: number): Point2D;
}

/**
 * Context passed to `StackCarrierRenderer.renderIso` / `renderIsoFront`.
 *
 * The iso camera is fixed: oriented corner `(0, 0)` is the far corner and
 * `(length, width)` the near one. `farOutline` and `nearOutline` list the wall
 * corners as world `[x, y]` pairs, so carriers never need to know the camera.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export interface IsoCarrierContext extends StackCarrierGeometry {
	/** Resolved wall height (`carrierHeight` when `> 0`, otherwise `getWallHeight()`; `0` for wall-less carriers). */
	wallHeight: number;
	/** Active 3D-to-2D projection strategy. */
	projection: StackProjectionStrategy;
	/** Projection pixels-per-world-unit scale factor. */
	scale: number;
	/** Corner run of the two far walls: `[[0, width], [0, 0], [length, 0]]`. */
	farOutline: readonly (readonly [number, number])[];
	/** Corner run of the two near walls: `[[length, 0], [length, width], [0, width]]`. */
	nearOutline: readonly (readonly [number, number])[];
}

/**
 * Context passed to `StackCarrierRenderer.renderElevation` / `renderElevationFront`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export interface ElevationCarrierContext extends StackCarrierGeometry {
	/** Resolved wall height (`carrierHeight` when `> 0`, otherwise `getWallHeight()`; `0` for wall-less carriers). */
	wallHeight: number;
	/** Elevation layout transform (`toX`, `toY`, `baseY`, scale). */
	layout: StackElevationLayout;
}

/**
 * Context passed to `StackCarrierRenderer.renderTop` / `renderTopFront`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export interface TopCarrierContext extends StackCarrierGeometry {
	/** Top-down layout transform (`toSvg`, `ox`, `oy`, scale). */
	layout: StackLayerLayout;
}

/**
 * Pluggable load carrier renderer for the stack views.
 *
 * Each view has a back method, drawn before the items (deck, far walls), and an
 * optional front method, drawn after them (near walls). The views wrap each call
 * in an `aria-hidden`, click-through `<g>` (`.ui5MiscUtilStackCarrier`,
 * `.ui5MiscUtilStackCarrier--back|front`, `data-carrier="{name}"`); front groups
 * get the control's `carrierFrontOpacity`. Register with {@link registerStackCarrier}.
 *
 * CSS contract: custom carriers can reuse `.ui5MiscUtilStackBase__top`,
 * `.ui5MiscUtilStackBase__front`, `.ui5MiscUtilStackBase__side`,
 * `.ui5MiscUtilStackBase__cutout`, and `.ui5MiscUtilStackBase__outline` (or
 * delegate deck drawing to `getStackCarrier("Pallet" | "Platform")`) so theme
 * tokens and high-contrast styles apply automatically.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export interface StackCarrierRenderer {
	/** `false` for deckless carriers: deck thickness becomes `0`. Default `true`. */
	hasDeck?: boolean;
	/**
	 * Height of carrier hardware above the deck in world units (walls, posts).
	 * Included in auto-fit so the carrier is never clipped. Default `0`.
	 */
	getWallHeight?(geometry: StackCarrierGeometry): number;
	/**
	 * Optional interior loading volume capacity of the carrier in cubic world units
	 * (e.g. a sloped ULD's exact interior volume, smaller than `baseLength * baseWidth * effectiveMaxLoadHeight`).
	 * Used by `getStackSnapshot()` when `maxVolume` is not explicitly set on the view.
	 */
	getCapacityVolume?(geometry: StackCarrierGeometry): number;
	/** Optional control-scoped `<defs>` (mesh patterns, gradients), called once per render. */
	renderDefs?(rm: RenderManager, controlId: string): void;
	/** `StackIsoView`: deck and far walls, behind the items. */
	renderIso(rm: RenderManager, ctx: IsoCarrierContext): void;
	/** `StackIsoView`: near walls, in front of the items. */
	renderIsoFront?(rm: RenderManager, ctx: IsoCarrierContext): void;
	/** `StackElevationView`: deck and rear wall, behind the items. */
	renderElevation(rm: RenderManager, ctx: ElevationCarrierContext): void;
	/** `StackElevationView`: near wall, in front of the items. */
	renderElevationFront?(rm: RenderManager, ctx: ElevationCarrierContext): void;
	/** `StackLayerView`: floor outline, behind the items. */
	renderTop(rm: RenderManager, ctx: TopCarrierContext): void;
	/** `StackLayerView`: wall rim, in front of the items. */
	renderTopFront?(rm: RenderManager, ctx: TopCarrierContext): void;
}

function emitPolygon(
	rm: RenderManager,
	cssClass: string,
	pts: Parameters<typeof formatSvgPoints>[0],
): void {
	rm.openStart("polygon")
		.class(cssClass)
		.attr("points", formatSvgPoints(pts))
		.openEnd()
		.close("polygon");
}

function emitRect(
	rm: RenderManager,
	cssClass: string,
	x: number,
	y: number,
	width: number,
	height: number,
	rx: string,
): void {
	rm.openStart("rect")
		.class(cssClass)
		.attr("x", x.toFixed(1))
		.attr("y", y.toFixed(1))
		.attr("width", width.toFixed(1))
		.attr("height", height.toFixed(1))
		.attr("rx", rx)
		.openEnd()
		.close("rect");
}

function renderIsoDeck(rm: RenderManager, ctx: IsoCarrierContext, pallet: boolean): void {
	const { length: W, width: D, deckHeight: baseDepth, projection: proj } = ctx;
	const topPts = [
		proj.project(0, 0, 0),
		proj.project(W, 0, 0),
		proj.project(W, D, 0),
		proj.project(0, D, 0),
	];
	if (baseDepth <= 0) {
		emitPolygon(rm, "ui5MiscUtilStackBase__outline", topPts);
		return;
	}
	emitPolygon(rm, "ui5MiscUtilStackBase__front", [
		proj.project(0, D, 0),
		proj.project(W, D, 0),
		proj.project(W, D, -baseDepth),
		proj.project(0, D, -baseDepth),
	]);
	emitPolygon(rm, "ui5MiscUtilStackBase__side", [
		proj.project(W, 0, 0),
		proj.project(W, D, 0),
		proj.project(W, D, -baseDepth),
		proj.project(W, 0, -baseDepth),
	]);
	if (pallet) {
		const deckT = baseDepth * 0.26;
		const cutoutZ0 = -baseDepth + deckT * 0.7;
		const cutoutZ1 = -deckT;
		for (const [s0, s1] of [
			[0.14, 0.42],
			[0.58, 0.86],
		]) {
			emitPolygon(rm, "ui5MiscUtilStackBase__cutout", [
				proj.project(W * s0, D, cutoutZ1),
				proj.project(W * s1, D, cutoutZ1),
				proj.project(W * s1, D, cutoutZ0),
				proj.project(W * s0, D, cutoutZ0),
			]);
			emitPolygon(rm, "ui5MiscUtilStackBase__cutout", [
				proj.project(W, D * s0, cutoutZ1),
				proj.project(W, D * s1, cutoutZ1),
				proj.project(W, D * s1, cutoutZ0),
				proj.project(W, D * s0, cutoutZ0),
			]);
		}
	}
	emitPolygon(rm, "ui5MiscUtilStackBase__top", topPts);
}

function renderElevationDeck(
	rm: RenderManager,
	ctx: ElevationCarrierContext,
	pallet: boolean,
): void {
	const { layout } = ctx;
	const x = layout.toX(0);
	const y = layout.baseY;
	const width = layout.orientedLength * layout.sx;
	const height = ctx.deckHeight * layout.sz;

	if (height <= 0) {
		rm.openStart("line")
			.class("ui5MiscUtilStackBase__outline")
			.attr("x1", x.toFixed(1))
			.attr("y1", y.toFixed(1))
			.attr("x2", (x + width).toFixed(1))
			.attr("y2", y.toFixed(1))
			.openEnd()
			.close("line");
		return;
	}
	const h = Math.max(8, height);
	if (!pallet || h < 10) {
		emitRect(rm, "ui5MiscUtilStackBase__front", x, y, width, h, "2");
		return;
	}
	const topH = Math.max(3, h * 0.28);
	const botH = Math.max(2.5, h * 0.22);
	const blockY = y + topH;
	const blockH = Math.max(2, h - topH - botH);
	// Top deck board, left/center/right stringer blocks, bottom deck board
	emitRect(rm, "ui5MiscUtilStackBase__top", x, y, width, topH, "1.5");
	for (const [bStart, bEnd] of [
		[0, 0.14],
		[0.42, 0.58],
		[0.86, 1],
	]) {
		rm.openStart("rect")
			.class("ui5MiscUtilStackBase__front")
			.attr("x", (x + width * bStart).toFixed(1))
			.attr("y", blockY.toFixed(1))
			.attr("width", (width * (bEnd - bStart)).toFixed(1))
			.attr("height", blockH.toFixed(1))
			.openEnd()
			.close("rect");
	}
	emitRect(rm, "ui5MiscUtilStackBase__front", x, y + h - botH, width, botH, "1.5");
}

function renderTopDeck(rm: RenderManager, ctx: TopCarrierContext, outline: boolean): void {
	const { layout } = ctx;
	emitRect(
		rm,
		outline ? "ui5MiscUtilStackBase__outline" : "ui5MiscUtilStackBase__top",
		layout.ox,
		layout.oy,
		layout.orientedLength * layout.scale,
		layout.orientedWidth * layout.scale,
		"4",
	);
}

/** Industrial pallet: deckboards with fork-entry cutouts. */
const PalletCarrierRenderer: StackCarrierRenderer = {
	renderIso: (rm, ctx) => renderIsoDeck(rm, ctx, true),
	renderElevation: (rm, ctx) => renderElevationDeck(rm, ctx, true),
	renderTop: (rm, ctx) => renderTopDeck(rm, ctx, false),
};

/** Solid flat slab. */
const PlatformCarrierRenderer: StackCarrierRenderer = {
	renderIso: (rm, ctx) => renderIsoDeck(rm, ctx, false),
	renderElevation: (rm, ctx) => renderElevationDeck(rm, ctx, false),
	renderTop: (rm, ctx) => renderTopDeck(rm, ctx, false),
};

/** No carrier chrome: footprint outline only. */
const NoneCarrierRenderer: StackCarrierRenderer = {
	hasDeck: false,
	renderIso: (rm, ctx) => renderIsoDeck(rm, ctx, false),
	renderElevation: (rm, ctx) => renderElevationDeck(rm, ctx, false),
	renderTop: (rm, ctx) => renderTopDeck(rm, ctx, true),
};

/** Immutable built-in carrier table; custom registrations layer on top. */
const BUILTIN_CARRIERS: ReadonlyMap<string, StackCarrierRenderer> = new Map([
	["Pallet", PalletCarrierRenderer],
	["Platform", PlatformCarrierRenderer],
	["None", NoneCarrierRenderer],
]);

/**
 * Custom carrier registrations layered over the built-ins. In FLP multi-app
 * environments, unregister in `Component.exit()` or prefer instance-scoped
 * overrides via `StackViewBase#resolveCarrierRenderer`.
 */
const customCarriers = new Map<string, StackCarrierRenderer>();

/**
 * Registers a custom carrier renderer under `name`.
 * Overriding a built-in name is reversible via {@link unregisterStackCarrier}.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export function registerStackCarrier(name: string, renderer: StackCarrierRenderer): void {
	const trimmed = name.trim();
	if (!trimmed) {
		Log.warning(
			"registerStackCarrier: carrier name must be non-empty.",
			undefined,
			LOG_COMPONENT,
		);
		return;
	}
	customCarriers.set(trimmed, renderer);
}

/**
 * Unregisters a custom carrier (or restores an overridden built-in).
 * Returns `false` if `name` has no custom registration.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export function unregisterStackCarrier(name: string): boolean {
	return customCarriers.delete(name.trim());
}

/**
 * Clears all custom carrier registrations, restoring the built-in defaults.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export function resetStackCarriers(): void {
	customCarriers.clear();
}

/**
 * Resolves a carrier renderer by name, checking custom registrations before
 * built-ins. Empty/whitespace names resolve silently to `"Pallet"`; unknown
 * non-empty names log a warning and fall back to `"Pallet"`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export function getStackCarrier(name: StackCarrier): StackCarrierRenderer {
	const trimmed = name.trim();
	if (!trimmed) return customCarriers.get("Pallet") ?? PalletCarrierRenderer;
	const found = customCarriers.get(trimmed) ?? BUILTIN_CARRIERS.get(trimmed);
	if (found) return found;
	Log.warning(
		`StackView: unknown carrier "${name}"; falling back to "Pallet".`,
		undefined,
		LOG_COMPONENT,
	);
	return customCarriers.get("Pallet") ?? PalletCarrierRenderer;
}

/**
 * Returns all currently registered carrier names (built-ins + custom).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.2.0
 */
export function listStackCarriers(): string[] {
	return Array.from(new Set([...BUILTIN_CARRIERS.keys(), ...customCarriers.keys()]));
}
