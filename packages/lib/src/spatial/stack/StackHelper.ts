import Log from "sap/base/Log";
import type StackLimitMode from "./StackLimitMode";
import type StackOrientation from "./StackOrientation";
import type StackShape from "./StackShape";
import type StackItem from "./StackItem";

const LOG_COMPONENT = "ui5.misc.util.spatial.stack.StackHelper";
const LAYER_Z_TOLERANCE = 1e-3;
const LIMIT_RELATIVE_EPSILON = 1e-9;
const SAFE_CATEGORY_TOKEN_RE = /^[A-Za-z0-9_-]+$/;

/**
 * Default Euro-pallet carrier length in world units when `baseLength` is non-positive.
 *
 * @internal
 */
export const DEFAULT_BASE_LENGTH = 1200;

/**
 * Default Euro-pallet carrier width in world units when `baseWidth` is non-positive.
 *
 * @internal
 */
export const DEFAULT_BASE_WIDTH = 800;

/**
 * Raw 3D item geometry passed into `StackHelper` functions.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackBoxInput {
	/** Stable item identifier. Use a unique key for selection and collision reports. */
	key: string;
	/** Offset of the left edge along the carrier's length, in world units. */
	x: number;
	/** Offset of the back edge along the carrier's width, in world units. */
	y: number;
	/** Height of the bottom face above the deck. Negative values clamp to zero. */
	z: number;
	/** Positive extent along the carrier's X axis, in world units. */
	length: number;
	/** Positive extent along the carrier's Y axis, in world units. */
	width: number;
	/** Positive extent above the bottom face, in world units. */
	height: number;
	/** Optional item weight in the view's `weightUnit` (defaults to `0`). */
	weight?: number;
	/** One-based seat layer. Use `0` to group items by their bottom elevation. */
	layer: number;
	/** Built-in shape or the registered name of a custom renderer. */
	shape: StackShape;
	/** Packaging category used as a CSS class suffix. Use letters, digits, underscores or hyphens. */
	category: string;
	/** Primary label. The view falls back to the item key when empty. */
	title: string;
	/** Secondary text included in the accessible description and tooltip. */
	subtitle: string;
	/** Semantic state or a custom styling token for the item. */
	state: string;
	/** Packing step shown when sequence labels are enabled. Use `0` to omit the step. */
	sequence: number;
	/** Set to `false` to omit the item from the snapshot and diagnostics. */
	visible: boolean;
	/** Optional passthrough reference to the owning `StackItem` element. */
	ref?: StackItem;
}

/**
 * Normalized, validated 3D item with resolved layer index and structural diagnostics.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface NormalizedStackBox {
	/** Input identifier used in selection and collision reports. */
	key: string;
	/** Left edge in carrier coordinates. A negative value denotes overhang. */
	x: number;
	/** Back edge in carrier coordinates. A negative value denotes overhang. */
	y: number;
	/** Bottom elevation above the carrier deck, clamped to at least zero. */
	z: number;
	/** Extent along the original X axis before view rotation. */
	length: number;
	/** Extent along the original Y axis before view rotation. */
	width: number;
	/** Vertical extent. The top face is at `z + height`. */
	height: number;
	/** Sanitized non-negative item weight (`0` when unset). */
	weight: number;
	/** Occupied bounding-box volume (`length * width * height`) in cubic world units. */
	volume: number;
	/** Resolved 1-based seat layer: the layer the item stands in. */
	layer: number;
	/**
	 * Every layer the item occupies, ordered by seat elevation, starting at its own layer.
	 * Explicit layer IDs can be out of numerical order. Includes each higher layer whose
	 * seat level lies strictly inside the item's vertical extent (e.g. a tall case standing
	 * beside two tiers of cartons occupies both tiers). Layer focus, slicing, and band
	 * extents use this set; use {@link isInLayer} rather than comparing `layer`.
	 */
	layers: number[];
	/** Trimmed shape name, defaulting to `"Box"` when empty. */
	shape: StackShape;
	/** Validated safe CSS token for packaging category, or `""`. */
	category: string;
	/** Primary label before the view applies its key fallback. */
	title: string;
	/** Secondary label supplied by the item. */
	subtitle: string;
	/** Item state before the renderer resolves its CSS classes. */
	state: string;
	/** Whole packing step, or zero when no step will be shown. */
	sequence: number;
	/** `true` when the item footprint extends beyond `[0, baseLength] x [0, baseWidth]`. */
	overhang: boolean;
	/** `true` when `maxHeight > 0` and `z + height` exceeds `effectiveMaxLoadHeight` (or `baseHeight > maxHeight` in `"Total"` mode). */
	exceedsMaxHeight: boolean;
	/** `true` when upper visible items cover at least 50% of this item's top face (exact 2D union area). */
	isTopCovered: boolean;
	/** Optional passthrough reference to the owning `StackItem` element. */
	ref?: StackItem;
}

/**
 * Pair of visible items whose 3D bounding volumes intersect.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackCollision {
	/** Key of the earlier item in snapshot order. */
	keyA: string;
	/** Key of the later item overlapping it in all three dimensions. */
	keyB: string;
}

/**
 * Read-only placement evaluation returned by `checkStackPlacement` and
 * `StackViewBase#checkPlacement`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackPlacementCheck {
	/** `true` when dimensions are positive and there is no overhang, height violation, or 3D collision. */
	fits: boolean;
	/** `true` when the candidate footprint extends beyond `[0, baseLength] x [0, baseWidth]`. */
	overhang: boolean;
	/** `true` when `maxHeight > 0` and `z + height` exceeds `effectiveMaxLoadHeight` (or `baseHeight > maxHeight` in `"Total"` mode). */
	exceedsMaxHeight: boolean;
	/** Keys of existing visible items whose 3D volumes intersect the candidate box. */
	collidingKeys: string[];
}

/**
 * Aggregated layer band metadata for elevation steppers and layer selectors.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackLayerSummary {
	/** One-based identifier used by `activeLayer`, independent of elevation order. */
	layer: number;
	/** Band bottom: the layer's seat level. */
	minZ: number;
	/** Band top; an item reaching into a higher layer contributes only up to that layer's seat. */
	maxZ: number;
	/** Items seated in this layer. Items continuing from a lower layer are not counted. */
	itemCount: number;
	/** Sum of footprint areas (`length * width`) of items occupying this layer (including continuing items). */
	usedArea: number;
	/** Ratio `usedArea / (baseLength * baseWidth)` (`0..1+`). */
	areaUtilization: number;
	/** Sum of item slice volumes within this layer's vertical band (including continuing items). */
	usedVolume: number;
	/** Sum of weights of items seated in this layer (continuing items are not double-counted). */
	weight: number;
	/** Whether any item occupying this layer extends beyond the deck. */
	hasOverhang: boolean;
	/** Whether this layer contains the top segment of an item above the height limit. */
	exceedsMaxHeight: boolean;
}

/**
 * Optional carrier tare, height/weight limit basis, and capacity inputs for
 * {@link buildStackSnapshot}.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackSnapshotOptions {
	/** Effective carrier deck thickness in world units (`0` for deckless carriers). Default `0`. */
	baseHeight?: number;
	/** Reference basis for `maxHeight`: `"Load"` (from deck `z = 0`, default) or `"Total"` (from floor `z = -baseHeight`). */
	maxHeightMode?: StackLimitMode;
	/** Explicit maximum loading volume capacity in cubic world units (`0` = derive from carrier or envelope). */
	maxVolume?: number;
	/** Carrier-reported interior capacity volume in cubic world units (`0` = rectangular envelope fallback). */
	carrierCapacityVolume?: number;
	/** Empty carrier tare weight (`0` when unset). */
	tareWeight?: number;
	/** Optional maximum weight limit (`0` = no limit). */
	maxWeight?: number;
	/** Reference basis for `maxWeight`: `"Total"` (gross = tare + net, default) or `"Load"` (net cargo only). */
	maxWeightMode?: StackLimitMode;
}

/**
 * Complete normalized snapshot of a stack carrier and its visible items.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackSnapshot {
	/** Effective carrier length along the X axis, in world units. */
	baseLength: number;
	/** Effective carrier width along the Y axis, in world units. */
	baseWidth: number;
	/** Effective carrier deck thickness (`0` for deckless carriers). */
	baseHeight: number;
	/** Configured height limit (`0` = no limit). */
	maxHeight: number;
	/** Reference basis for `maxHeight` (`"Load"` from deck top or `"Total"` from floor). */
	maxHeightMode: StackLimitMode;
	/** Effective load-height limit above the deck (`z = 0`), accounting for `maxHeightMode` and `baseHeight`. */
	effectiveMaxLoadHeight: number;
	/** Net cargo stack height above the carrier deck (`max(z + height)`, `0` when empty). */
	totalHeight: number;
	/** Overall HU height from floor to top (`totalHeight + baseHeight`). */
	overallHeight: number;
	/** Whether the load, including the carrier in `"Total"` mode, exceeds the height limit. */
	exceedsMaxHeight: boolean;
	/** Empty carrier deck volume (`baseLength * baseWidth * baseHeight`, `0` for deckless carriers). */
	tareVolume: number;
	/** Sum of visible item bounding volumes (`Σ length * width * height`, net loading volume). */
	usedVolume: number;
	/** Gross volume (`tareVolume + usedVolume`). */
	grossVolume: number;
	/** Rectangular cargo envelope volume up to current stack height (`baseLength * baseWidth * totalHeight`). */
	boundingVolume: number;
	/** Available loading volume capacity (`maxVolume`, carrier capacity, or `baseLength * baseWidth * effectiveMaxLoadHeight`). */
	capacityVolume: number;
	/** Ratio `usedVolume / capacityVolume`, or `null` when `capacityVolume === 0`. */
	volumeUtilization: number | null;
	/** Ratio `usedVolume / boundingVolume`, or `null` when `boundingVolume === 0`. */
	packingEfficiency: number | null;
	/** `true` when `capacityVolume > 0` and `usedVolume > capacityVolume`. */
	exceedsMaxVolume: boolean;
	/** Empty carrier tare weight (`0` when unset). */
	tareWeight: number;
	/** Net cargo weight (`Σ box.weight`). */
	netWeight: number;
	/** Gross HU weight (`tareWeight + netWeight`). */
	grossWeight: number;
	/** Configured weight limit (`0` = no limit). */
	maxWeight: number;
	/** Reference basis for `maxWeight` (`"Total"` for gross weight or `"Load"` for net cargo weight). */
	maxWeightMode: StackLimitMode;
	/** Effective cargo weight limit (`maxWeight` in `"Load"` mode, `max(0, maxWeight - tareWeight)` in `"Total"` mode). */
	effectiveMaxLoadWeight: number;
	/** Ratio of active weight (`grossWeight` or `netWeight`) to `maxWeight`, or `null` when `maxWeight === 0`. */
	weightUtilization: number | null;
	/** `true` when `maxWeight > 0` and the active weight exceeds `maxWeight`. */
	exceedsMaxWeight: boolean;
	/** Whether any visible item's footprint extends beyond the carrier bounds. */
	hasOverhang: boolean;
	/** Whether at least one pair of boxes overlaps in all three dimensions. */
	hasCollisions: boolean;
	/** Overlapping item pairs. Touching faces alone do not count as a collision. */
	collisions: StackCollision[];
	/** Visible items with valid dimensions, normalized in input order. */
	boxes: NormalizedStackBox[];
	/** Occupied layer summaries sorted by layer number. */
	layers: StackLayerSummary[];
}

/**
 * Box coordinates transformed into a rotated viewing frame.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface OrientedStackBox {
	/** Original item in carrier coordinates, before view rotation. */
	box: NormalizedStackBox;
	/** Rotated X coordinate in `[0 .. orientedLength]` (may exceed on overhang). */
	rx: number;
	/** Rotated Y coordinate in `[0 .. orientedWidth]` (may exceed on overhang). */
	ry: number;
	/** Extent along the rotated X axis, in world units. */
	rLength: number;
	/** Extent along the rotated Y axis, in world units. */
	rWidth: number;
}

/**
 * Coordinates returned by a projection or a layer's forward or inverse transform.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface Point2D {
	/** Horizontal SVG coordinate, or the oriented carrier X coordinate after `fromSvg`. */
	x: number;
	/** Vertical SVG coordinate, or the oriented carrier Y coordinate after `fromSvg`. */
	y: number;
}

/**
 * Strategy interface for projecting 3D stack coordinates into 2D SVG space.
 * Implement this interface to plug in custom axonometric or dimetric projections
 * without modifying the core renderer.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackProjectionStrategy {
	/** Projects oriented 3D coordinates `(x, y, z)` into 2D SVG viewBox coordinates. */
	project(x: number, y: number, z: number): Point2D;
}

/**
 * Computed 2D layout transform for `StackLayerView` and custom subclasses.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackLayerLayout {
	/** SVG viewBox width in pixels. */
	vw: number;
	/** SVG viewBox height in pixels. */
	vh: number;
	/** Carrier origin X in SVG viewBox coordinates. */
	ox: number;
	/** Carrier origin Y in SVG viewBox coordinates. */
	oy: number;
	/** Uniform pixels-per-world-unit scale factor. */
	scale: number;
	/** Carrier length along the oriented X axis. */
	orientedLength: number;
	/** Carrier width along the oriented Y axis. */
	orientedWidth: number;
	/** Maps oriented carrier coordinates `(rx, ry)` into SVG viewBox coordinates. */
	toSvg(x: number, y: number): Point2D;
	/** Inverse of `toSvg`: maps SVG viewBox coordinates back into oriented carrier units. */
	fromSvg(sx: number, sy: number): Point2D;
}

/**
 * Computed 2D layout transform for `StackElevationView` and custom subclasses.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export interface StackElevationLayout {
	/** SVG viewBox width in pixels. */
	vw: number;
	/** SVG viewBox height in pixels. */
	vh: number;
	/** Left plot margin in SVG pixels (reserves space for layer stepper pills). */
	padL: number;
	/** Right plot margin in SVG pixels. */
	padR: number;
	/** Uniform pixels-per-world-unit scale factor (isotropic: `sx === sz === scale`). */
	scale: number;
	/** Horizontal pixels-per-world-unit scale factor (equal to `scale`). */
	sx: number;
	/** Vertical pixels-per-world-unit scale factor (equal to `scale`). */
	sz: number;
	/** SVG Y coordinate of the carrier deck top (`z = 0`). */
	baseY: number;
	/** Carrier deck thickness in world units (`0` for deckless carriers). */
	baseDepth: number;
	/** Carrier length along the oriented viewing face. */
	orientedLength: number;
	/** Carrier depth perpendicular to the oriented viewing face. */
	orientedWidth: number;
	/** Maps an oriented horizontal coordinate `rx` into SVG X. */
	toX(x: number): number;
	/** Maps a vertical elevation `z` into SVG Y (grows upward from `baseY`). */
	toY(z: number): number;
}

const ORIENTATION_ORDER: readonly StackOrientation[] = ["Front", "Right", "Back", "Left"];

function defaultWarn(message: string): void {
	Log.warning(message, undefined, LOG_COMPONENT);
}

/**
 * Returns the next orientation 90° clockwise (`Front -> Right -> Back -> Left -> Front`).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function rotateOrientationClockwise(current: StackOrientation): StackOrientation {
	const idx = ORIENTATION_ORDER.indexOf(current);
	return ORIENTATION_ORDER[((idx < 0 ? 0 : idx) + 1) % 4];
}

/**
 * Returns the next orientation 90° counter-clockwise (`Front -> Left -> Back -> Right -> Front`).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function rotateOrientationCounterClockwise(current: StackOrientation): StackOrientation {
	const idx = ORIENTATION_ORDER.indexOf(current);
	return ORIENTATION_ORDER[((idx < 0 ? 0 : idx) + 3) % 4];
}

/**
 * Validates a packaging/HU category token for safe CSS class emission.
 * Returns `""` (with a `Log.warning`) when invalid characters are present.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function normalizeCategoryToken(
	category: string,
	onWarning: (message: string) => void = defaultWarn,
): string {
	const trimmed = category.trim();
	if (!trimmed) return "";
	if (!SAFE_CATEGORY_TOKEN_RE.test(trimmed)) {
		onWarning(
			`Ignoring invalid stackvis category CSS token "${category}"; only [A-Za-z0-9_-] characters are allowed.`,
		);
		return "";
	}
	return trimmed;
}

/**
 * Computes whether two 3D axis-aligned boxes overlap in volume (positive intersection on all 3 axes).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function checkBoxCollision(
	a: Pick<NormalizedStackBox, "x" | "y" | "z" | "length" | "width" | "height">,
	b: Pick<NormalizedStackBox, "x" | "y" | "z" | "length" | "width" | "height">,
	epsilon = 1e-3,
): boolean {
	const ox = Math.min(a.x + a.length, b.x + b.length) - Math.max(a.x, b.x);
	const oy = Math.min(a.y + a.width, b.y + b.width) - Math.max(a.y, b.y);
	const oz = Math.min(a.z + a.height, b.z + b.height) - Math.max(a.z, b.z);
	return ox > epsilon && oy > epsilon && oz > epsilon;
}

/**
 * Tests whether a 2D point lies inside a simple polygon (ray-casting).
 * Used to suppress isometric labels that are visually covered by boxes in front.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function isPointInPolygon(pt: Point2D, poly: readonly Point2D[]): boolean {
	let inside = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const xi = poly[i].x;
		const yi = poly[i].y;
		const xj = poly[j].x;
		const yj = poly[j].y;
		const intersect =
			yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
		if (intersect) inside = !inside;
	}
	return inside;
}

interface Rect2D {
	x0: number;
	x1: number;
	y0: number;
	y1: number;
}

/**
 * Computes the exact 2D union area of axis-aligned rectangles via X-coordinate
 * sweep-line interval merging (used to evaluate top-face coverage without
 * double-counting overlapping upper items).
 */
function unionRectArea(rects: readonly Rect2D[]): number {
	if (rects.length === 0) return 0;
	if (rects.length === 1) {
		return Math.max(0, rects[0].x1 - rects[0].x0) * Math.max(0, rects[0].y1 - rects[0].y0);
	}
	const xs = Array.from(new Set(rects.flatMap((r) => [r.x0, r.x1]))).toSorted((a, b) => a - b);
	let total = 0;

	for (let i = 0; i < xs.length - 1; i++) {
		const dx = xs[i + 1] - xs[i];
		const midX = (xs[i] + xs[i + 1]) / 2;
		const intervals: [number, number][] = [];
		for (const r of rects) {
			if (r.x0 <= midX && r.x1 >= midX) {
				intervals.push([r.y0, r.y1]);
			}
		}
		if (intervals.length === 0) continue;
		intervals.sort((a, b) => a[0] - b[0]);
		let [curStart, curEnd] = intervals[0];
		let ySpan = 0;
		for (let j = 1; j < intervals.length; j++) {
			const [s, e] = intervals[j];
			if (s <= curEnd) {
				curEnd = Math.max(curEnd, e);
			} else {
				ySpan += curEnd - curStart;
				curStart = s;
				curEnd = e;
			}
		}
		ySpan += curEnd - curStart;
		total += dx * ySpan;
	}
	return total;
}

/** Returns `value` when finite and `> 0`, otherwise `0`. */
function positiveFinite(value: number): number {
	return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Returns `true` when the item's 2D footprint extends past `[0, baseLength] x [0, baseWidth]`
 * beyond `LAYER_Z_TOLERANCE`.
 */
function isOverhanging(
	x: number,
	y: number,
	length: number,
	width: number,
	baseLength: number,
	baseWidth: number,
): boolean {
	return (
		x < -LAYER_Z_TOLERANCE ||
		y < -LAYER_Z_TOLERANCE ||
		x + length > baseLength + LAYER_Z_TOLERANCE ||
		y + width > baseWidth + LAYER_Z_TOLERANCE
	);
}

/**
 * Collects distinct ascending Z elevations from items without an explicit `layer >= 1`,
 * clustering elevations within `LAYER_Z_TOLERANCE` into a single auto-inferred layer.
 */
function collectAutoZLevels(validItems: readonly StackBoxInput[]): number[] {
	const rawZs = validItems
		.filter((it) => !(Number.isFinite(it.layer) && it.layer >= 1))
		.map((it) => (Number.isFinite(it.z) ? Math.max(0, it.z) : 0))
		.toSorted((a, b) => a - b);

	const levels: number[] = [];
	for (const z of rawZs) {
		if (levels.length === 0 || Math.abs(levels[levels.length - 1] - z) > LAYER_Z_TOLERANCE) {
			levels.push(z);
		}
	}
	return levels;
}

/** Resolves an item's 1-based seat layer from its explicit `layer` or clustered Z level. */
function resolveLayerIndex(
	explicitLayer: number,
	z: number,
	autoZLevels: readonly number[],
): number {
	if (Number.isFinite(explicitLayer) && explicitLayer >= 1) return Math.floor(explicitLayer);
	const idx = autoZLevels.findIndex((lv) => Math.abs(lv - z) <= LAYER_Z_TOLERANCE);
	return idx >= 0 ? idx + 1 : 1;
}

/** Sanitizes a coordinate axis value, logging a warning and defaulting non-finite values to `0`. */
function sanitizeCoord(
	value: number,
	axis: string,
	key: string,
	onWarning: (msg: string) => void,
): number {
	if (Number.isFinite(value)) return value;
	onWarning(`StackView: non-finite ${axis} coordinate on item '${key}'; defaulting to 0.`);
	return 0;
}

/** Sanitizes an item weight, warning and clamping negative or non-finite values to `0`. */
function sanitizeBoxWeight(
	rawWeight: number | undefined,
	key: string,
	onWarning: (msg: string) => void,
): number {
	const value = rawWeight ?? 0;
	if (!Number.isFinite(value) || value < 0) {
		onWarning(`StackView: invalid weight (${value}) on item '${key}'; clamping to 0.`);
		return 0;
	}
	return value;
}

/** Formats the deduplicated `maxHeight` violation warning for `"Load"` or `"Total"` mode. */
function formatExceedsHeightWarning(
	key: string,
	top: number,
	maxHeight: number,
	maxHeightMode: StackLimitMode,
	effectiveMaxLoadHeight: number,
): string {
	const limitDesc =
		maxHeightMode === "Total"
			? `effective load height (${Math.round(effectiveMaxLoadHeight)}) for total maxHeight (${Math.round(maxHeight)})`
			: `maxHeight (${Math.round(effectiveMaxLoadHeight)})`;
	return `StackView: item '${key}' top (${Math.round(top)}) exceeds ${limitDesc}.`;
}

type StackGeometry = Pick<
	StackSnapshot,
	| "baseLength"
	| "baseWidth"
	| "baseHeight"
	| "maxHeight"
	| "maxHeightMode"
	| "effectiveMaxLoadHeight"
>;

/** Use the same height limit for proposed placements, occupied layers and an empty carrier. */
function exceedsHeightLimit(geometry: StackGeometry, top: number): boolean {
	if (!(geometry.maxHeight > 0)) return false;
	const deckTooHigh =
		geometry.maxHeightMode === "Total" &&
		geometry.baseHeight > geometry.maxHeight + LAYER_Z_TOLERANCE;
	return deckTooHigh || top > geometry.effectiveMaxLoadHeight + LAYER_Z_TOLERANCE;
}

/**
 * Normalizes one validated `StackBoxInput` into a `NormalizedStackBox`, clamping
 * coordinates/weights, resolving seat layer, computing overhang and height-limit flags,
 * and emitting diagnostic warnings.
 */
function normalizeBoxInput(
	it: StackBoxInput,
	autoZLevels: readonly number[],
	geometry: StackGeometry,
	onWarning: (msg: string) => void,
): NormalizedStackBox {
	const x = sanitizeCoord(it.x, "x", it.key, onWarning);
	const y = sanitizeCoord(it.y, "y", it.key, onWarning);
	let z = sanitizeCoord(it.z, "z", it.key, onWarning);
	if (z < 0) {
		onWarning(`StackView: clamping negative z (${z}) on item '${it.key}' to 0.`);
		z = 0;
	}
	const weight = sanitizeBoxWeight(it.weight, it.key, onWarning);
	if (!Number.isFinite(it.layer) || it.layer < 0) {
		onWarning(
			`StackView: invalid layer (${it.layer}) on item '${it.key}'; auto-inferring layer.`,
		);
	}
	if (!Number.isFinite(it.sequence) || it.sequence < 0) {
		onWarning(
			`StackView: invalid sequence (${it.sequence}) on item '${it.key}'; omitting badge.`,
		);
	}

	const { baseLength, baseWidth, maxHeight, maxHeightMode, effectiveMaxLoadHeight } = geometry;
	const overhang = isOverhanging(x, y, it.length, it.width, baseLength, baseWidth);
	const exceedsMaxHeight = exceedsHeightLimit(geometry, z + it.height);

	if (overhang) {
		onWarning(
			`StackView: item '${it.key}' overhangs carrier bounds (${baseLength}x${baseWidth}).`,
		);
	}
	if (exceedsMaxHeight) {
		onWarning(
			formatExceedsHeightWarning(
				it.key,
				z + it.height,
				maxHeight,
				maxHeightMode,
				effectiveMaxLoadHeight,
			),
		);
	}

	return {
		key: it.key,
		x,
		y,
		z,
		length: it.length,
		width: it.width,
		height: it.height,
		weight,
		volume: it.length * it.width * it.height,
		layer: resolveLayerIndex(it.layer, z, autoZLevels),
		layers: [],
		shape: it.shape.trim() || "Box",
		category: normalizeCategoryToken(it.category, onWarning),
		title: it.title,
		subtitle: it.subtitle,
		state: it.state,
		sequence: Math.floor(positiveFinite(it.sequence)),
		overhang,
		exceedsMaxHeight,
		isTopCovered: false,
		ref: it.ref,
	};
}

/** Collects pairwise 3D AABB collisions across normalized items and logs overlap warnings. */
function collect3DCollisions(
	boxes: readonly NormalizedStackBox[],
	onWarning: (msg: string) => void,
): StackCollision[] {
	const collisions: StackCollision[] = [];
	for (let i = 1; i < boxes.length; i++) {
		let overlapCount = 0;
		for (let j = 0; j < i; j++) {
			if (checkBoxCollision(boxes[i], boxes[j])) {
				overlapCount++;
				collisions.push({ keyA: boxes[j].key, keyB: boxes[i].key });
			}
		}
		if (overlapCount > 0) {
			onWarning(
				`StackView: item '${boxes[i].key}' overlaps ${overlapCount} prior item(s) in 3D space.`,
			);
		}
	}
	return collisions;
}

/** Allows negative x/y for overhang checks and tolerates rounding at deck level. */
function hasValidPlacementDims(
	x: number,
	y: number,
	z: number,
	length: number,
	width: number,
	height: number,
): boolean {
	return (
		Number.isFinite(x) &&
		Number.isFinite(y) &&
		Number.isFinite(z) &&
		z >= -LAYER_Z_TOLERANCE &&
		positiveFinite(length) > 0 &&
		positiveFinite(width) > 0 &&
		positiveFinite(height) > 0
	);
}

/**
 * Evaluates whether a candidate 3D box fits on the carrier without overhang,
 * max-height violation, or 3D collision against existing snapshot items.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function checkStackPlacement(
	snapshot: StackSnapshot,
	x: number,
	y: number,
	z: number,
	length: number,
	width: number,
	height: number,
	excludeKey?: string,
): StackPlacementCheck {
	if (!hasValidPlacementDims(x, y, z, length, width, height)) {
		return { fits: false, overhang: true, exceedsMaxHeight: true, collidingKeys: [] };
	}
	const candidate = { x, y, z: Math.max(0, z), length, width, height };
	const overhang = isOverhanging(x, y, length, width, snapshot.baseLength, snapshot.baseWidth);
	const exceedsMaxHeight = exceedsHeightLimit(snapshot, candidate.z + height);
	const collidingKeys = snapshot.boxes
		.filter(
			(box) => (!excludeKey || box.key !== excludeKey) && checkBoxCollision(candidate, box),
		)
		.map((box) => box.key);
	return {
		fits: !overhang && !exceedsMaxHeight && collidingKeys.length === 0,
		overhang,
		exceedsMaxHeight,
		collidingKeys,
	};
}

/**
 * Flags `box.isTopCovered = true` for each item whose top face is at least 50% covered
 * by the exact 2D union of non-`Sheet` items resting at or above `box.z + box.height`.
 */
function markTopCoverage(boxes: NormalizedStackBox[]): void {
	for (const box of boxes) {
		const area = box.length * box.width;
		if (area <= 0) continue;
		const topZ = box.z + box.height;
		const overlaps: Rect2D[] = [];
		for (const other of boxes) {
			if (other === box || other.shape === "Sheet" || other.z < topZ - LAYER_Z_TOLERANCE)
				continue;
			const x0 = Math.max(box.x, other.x);
			const x1 = Math.min(box.x + box.length, other.x + other.length);
			const y0 = Math.max(box.y, other.y);
			const y1 = Math.min(box.y + box.width, other.y + other.width);
			if (x1 > x0 && y1 > y0) {
				overlaps.push({ x0, x1, y0, y1 });
			}
		}
		box.isTopCovered = unionRectArea(overlaps) >= area * 0.5;
	}
}

/** Lowest item z per seat layer: where each layer starts. */
function collectSeatLevels(boxes: readonly NormalizedStackBox[]): Map<number, number> {
	const seats = new Map<number, number>();
	for (const box of boxes) seats.set(box.layer, Math.min(seats.get(box.layer) ?? box.z, box.z));
	return seats;
}

/**
 * Collect seats in physical height order for slicing. Explicit layer numbers
 * need not increase with elevation.
 */
function assignOccupiedLayers(
	boxes: NormalizedStackBox[],
	seats: ReadonlyMap<number, number>,
): void {
	const sortedSeats = Array.from(seats).toSorted((a, b) => a[1] - b[1] || a[0] - b[0]);
	for (const box of boxes) {
		const top = box.z + box.height - LAYER_Z_TOLERANCE;
		const minZ = box.z + LAYER_Z_TOLERANCE;
		const layers: number[] = [];
		for (const [l, z] of sortedSeats) {
			if (l === box.layer || (z > minZ && z < top)) {
				layers.push(l);
			}
		}
		box.layers = layers;
	}
}

/** Adds one box's share of each layer it occupies: from the layer's seat to the next one it crosses. */
function addLayerSegments(
	layerMap: Map<number, StackLayerSummary>,
	box: NormalizedStackBox,
	seats: ReadonlyMap<number, number>,
): void {
	const footprint = box.length * box.width;
	box.layers.forEach((layer, i) => {
		const isSeat = layer === box.layer;
		const isTopSegment = i === box.layers.length - 1;
		const minZ = isSeat ? box.z : seats.get(layer)!;
		const maxZ = Math.max(
			minZ,
			isTopSegment ? box.z + box.height : seats.get(box.layers[i + 1])!,
		);
		const sliceVolume = footprint * (maxZ - minZ);
		const seatedWeight = isSeat ? box.weight : 0;
		const exceedsMaxHeight = isTopSegment && box.exceedsMaxHeight;
		const existing = layerMap.get(layer);
		if (!existing) {
			layerMap.set(layer, {
				layer,
				minZ,
				maxZ,
				itemCount: isSeat ? 1 : 0,
				usedArea: footprint,
				areaUtilization: 0,
				usedVolume: sliceVolume,
				weight: seatedWeight,
				hasOverhang: box.overhang,
				exceedsMaxHeight,
			});
			return;
		}
		existing.minZ = Math.min(existing.minZ, minZ);
		existing.maxZ = Math.max(existing.maxZ, maxZ);
		if (isSeat) existing.itemCount += 1;
		existing.usedArea += footprint;
		existing.usedVolume += sliceVolume;
		existing.weight += seatedWeight;
		existing.hasOverhang ||= box.overhang;
		existing.exceedsMaxHeight ||= exceedsMaxHeight;
	});
}

/**
 * Aggregates per-layer summaries (`minZ`, `maxZ`, seat-based `itemCount` and `weight`,
 * occupancy-based `usedArea`/`areaUtilization`/`usedVolume`, and segment flags) plus
 * stack-wide `totalHeight`, `hasOverhang`, and `exceedsMaxHeight`.
 */
function aggregateLayers(
	boxes: NormalizedStackBox[],
	baseArea: number,
): {
	layers: StackLayerSummary[];
	totalHeight: number;
	hasOverhang: boolean;
	exceedsMaxHeight: boolean;
} {
	const seats = collectSeatLevels(boxes);
	assignOccupiedLayers(boxes, seats);
	const layerMap = new Map<number, StackLayerSummary>();
	let totalHeight = 0;
	let hasOverhang = false;
	let exceedsMaxHeight = false;

	for (const box of boxes) {
		totalHeight = Math.max(totalHeight, box.z + box.height);
		hasOverhang ||= box.overhang;
		exceedsMaxHeight ||= box.exceedsMaxHeight;
		addLayerSegments(layerMap, box, seats);
	}

	const layers = Array.from(layerMap.values()).toSorted((a, b) => a.layer - b.layer);
	for (const layer of layers) {
		layer.areaUtilization = baseArea > 0 ? layer.usedArea / baseArea : 0;
	}

	return {
		layers,
		totalHeight,
		hasOverhang,
		exceedsMaxHeight,
	};
}

/**
 * Whether a normalized item is in focus for `activeLayer`: always when `activeLayer <= 0`
 * (all layers), otherwise when the item occupies that layer (see `NormalizedStackBox.layers`).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function isInLayer(box: NormalizedStackBox, activeLayer: number): boolean {
	return activeLayer <= 0 || box.layers.includes(activeLayer);
}

/** Filters out hidden or non-positive-dimension items and warns on skipped items or duplicate keys. */
function filterValidVisibleItems(
	items: readonly StackBoxInput[],
	onWarning: (msg: string) => void,
): StackBoxInput[] {
	const valid: StackBoxInput[] = [];
	const seenKeys = new Set<string>();
	for (const it of items) {
		if (!it.visible) continue;
		if (
			positiveFinite(it.length) === 0 ||
			positiveFinite(it.width) === 0 ||
			positiveFinite(it.height) === 0
		) {
			onWarning(
				`StackView: skipping item '${it.key}' with non-positive dimensions (${it.length}x${it.width}x${it.height}).`,
			);
			continue;
		}
		if (it.key && seenKeys.has(it.key)) {
			onWarning(
				`StackView: duplicate StackItem key '${it.key}' detected; keep keys unique within a view.`,
			);
		} else if (it.key) {
			seenKeys.add(it.key);
		}
		valid.push(it);
	}
	return valid;
}

/** Validates an optional non-negative numeric option, warning and clamping invalid values to `0`. */
function sanitizeNonNegative(
	raw: number | undefined,
	name: string,
	onWarning: (msg: string) => void,
): number {
	if (raw === undefined) return 0;
	if (!Number.isFinite(raw) || raw < 0) {
		onWarning(`StackView: invalid ${name} (${raw}); treating as 0.`);
		return 0;
	}
	return raw;
}

/** Weight and volume limits use the same relative tolerance, with an absolute floor. */
function exceedsMetricLimit(value: number, limit: number): boolean {
	return limit > 0 && value > limit + Math.max(1, limit) * LIMIT_RELATIVE_EPSILON;
}

/**
 * Computes tare, net (`usedVolume`), gross, bounding, and capacity volumes plus
 * `volumeUtilization`, `packingEfficiency`, and `exceedsMaxVolume`.
 *
 * Capacity precedence: explicit `maxVolume` > carrier `getCapacityVolume()` >
 * rectangular envelope `baseArea * effectiveMaxLoadHeight` > `0` (unlimited).
 */
function computeVolumeMetrics(
	boxes: readonly NormalizedStackBox[],
	baseArea: number,
	baseHeight: number,
	totalHeight: number,
	effectiveMaxLoadHeight: number,
	maxVolume: number,
	carrierCapacityVolume: number,
): Pick<
	StackSnapshot,
	| "tareVolume"
	| "usedVolume"
	| "grossVolume"
	| "boundingVolume"
	| "capacityVolume"
	| "volumeUtilization"
	| "packingEfficiency"
	| "exceedsMaxVolume"
> {
	const tareVolume = baseArea * baseHeight;
	let usedVolume = 0;
	for (const box of boxes) {
		usedVolume += box.volume;
	}
	const grossVolume = tareVolume + usedVolume;
	const boundingVolume = baseArea * totalHeight;
	const capacityVolume =
		maxVolume > 0
			? maxVolume
			: carrierCapacityVolume > 0
				? carrierCapacityVolume
				: effectiveMaxLoadHeight > 0
					? baseArea * effectiveMaxLoadHeight
					: 0;
	const volumeUtilization = capacityVolume > 0 ? usedVolume / capacityVolume : null;
	const packingEfficiency = boundingVolume > 0 ? usedVolume / boundingVolume : null;
	const exceedsMaxVolume = exceedsMetricLimit(usedVolume, capacityVolume);
	return {
		tareVolume,
		usedVolume,
		grossVolume,
		boundingVolume,
		capacityVolume,
		volumeUtilization,
		packingEfficiency,
		exceedsMaxVolume,
	};
}

/**
 * Computes `netWeight`, `grossWeight`, `effectiveMaxLoadWeight`, `weightUtilization`,
 * and `exceedsMaxWeight` according to `maxWeightMode` (`"Total"` evaluates gross weight
 * against `maxWeight`; `"Load"` evaluates net cargo weight only).
 */
function computeWeightMetrics(
	boxes: readonly NormalizedStackBox[],
	tareWeight: number,
	maxWeight: number,
	maxWeightMode: StackLimitMode,
): Pick<
	StackSnapshot,
	| "tareWeight"
	| "netWeight"
	| "grossWeight"
	| "maxWeight"
	| "maxWeightMode"
	| "effectiveMaxLoadWeight"
	| "weightUtilization"
	| "exceedsMaxWeight"
> {
	let netWeight = 0;
	for (const box of boxes) {
		netWeight += box.weight;
	}
	const grossWeight = tareWeight + netWeight;
	const effectiveMaxLoadWeight =
		maxWeight > 0
			? maxWeightMode === "Total"
				? Math.max(0, maxWeight - tareWeight)
				: maxWeight
			: 0;
	const activeWeight = maxWeightMode === "Total" ? grossWeight : netWeight;
	const weightUtilization = maxWeight > 0 ? activeWeight / maxWeight : null;
	const exceedsMaxWeight = exceedsMetricLimit(activeWeight, maxWeight);
	return {
		tareWeight,
		netWeight,
		grossWeight,
		maxWeight,
		maxWeightMode,
		effectiveMaxLoadWeight,
		weightUtilization,
		exceedsMaxWeight,
	};
}

/**
 * Converts `maxHeight` into the available cargo height above the deck (`z = 0`):
 * subtracts `safeBaseHeight` in `"Total"` mode (clamped to `>= 0`), or passes through
 * unchanged in `"Load"` mode.
 */
function resolveEffectiveMaxLoadHeight(
	safeMaxHeight: number,
	safeBaseHeight: number,
	mode: StackLimitMode,
): number {
	if (safeMaxHeight <= 0) return 0;
	return mode === "Total" ? Math.max(0, safeMaxHeight - safeBaseHeight) : safeMaxHeight;
}

/**
 * Sanitizes carrier dimensions, height/volume/weight limits, and mode options for
 * `buildStackSnapshot`, emitting warnings for invalid inputs and applying Euro-pallet
 * defaults (`1200 x 800`) when base dimensions are non-positive.
 */
function sanitizeSnapshotInputs(
	baseLength: number,
	baseWidth: number,
	maxHeight: number,
	options: StackSnapshotOptions,
	onWarning: (msg: string) => void,
) {
	const safeBaseLength = positiveFinite(baseLength) || DEFAULT_BASE_LENGTH;
	const safeBaseWidth = positiveFinite(baseWidth) || DEFAULT_BASE_WIDTH;
	const safeBaseHeight = positiveFinite(options.baseHeight ?? 0);
	const safeMaxHeight = positiveFinite(maxHeight);
	const maxHeightMode: StackLimitMode = options.maxHeightMode === "Total" ? "Total" : "Load";
	const effectiveMaxLoadHeight = resolveEffectiveMaxLoadHeight(
		safeMaxHeight,
		safeBaseHeight,
		maxHeightMode,
	);

	if (positiveFinite(baseLength) === 0 || positiveFinite(baseWidth) === 0) {
		onWarning(
			`StackView: invalid carrier dimensions (${baseLength}x${baseWidth}); falling back to ${safeBaseLength}x${safeBaseWidth}.`,
		);
	}
	if (!Number.isFinite(maxHeight) || maxHeight < 0) {
		onWarning(`StackView: invalid maxHeight (${maxHeight}); treating as 0 (no limit).`);
	}

	return {
		geometry: {
			baseLength: safeBaseLength,
			baseWidth: safeBaseWidth,
			baseHeight: safeBaseHeight,
			maxHeight: safeMaxHeight,
			maxHeightMode,
			effectiveMaxLoadHeight,
		},
		safeMaxVolume: sanitizeNonNegative(options.maxVolume, "maxVolume", onWarning),
		safeCarrierCapVol: positiveFinite(options.carrierCapacityVolume ?? 0),
		safeTareWeight: sanitizeNonNegative(options.tareWeight, "tareWeight", onWarning),
		safeMaxWeight: sanitizeNonNegative(options.maxWeight, "maxWeight", onWarning),
		maxWeightMode: (options.maxWeightMode === "Load" ? "Load" : "Total") as StackLimitMode,
	};
}

/**
 * Normalizes raw stack items, infers layers where `layer <= 0`, and computes
 * overhang, max-height, volume, weight, 3D collision warnings, top-coverage,
 * and per-layer summaries.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function buildStackSnapshot(
	items: readonly StackBoxInput[],
	baseLength: number,
	baseWidth: number,
	maxHeight: number,
	onWarning: (message: string) => void = defaultWarn,
	options: StackSnapshotOptions = {},
): StackSnapshot {
	const cfg = sanitizeSnapshotInputs(baseLength, baseWidth, maxHeight, options, onWarning);
	const { geometry } = cfg;
	const validItems = filterValidVisibleItems(items, onWarning);
	const autoZLevels = collectAutoZLevels(validItems);
	const boxes = validItems.map((it) => normalizeBoxInput(it, autoZLevels, geometry, onWarning));

	const collisions = collect3DCollisions(boxes, onWarning);
	markTopCoverage(boxes);
	const baseArea = geometry.baseLength * geometry.baseWidth;
	const summary = aggregateLayers(boxes, baseArea);

	const volume = computeVolumeMetrics(
		boxes,
		baseArea,
		geometry.baseHeight,
		summary.totalHeight,
		geometry.effectiveMaxLoadHeight,
		cfg.safeMaxVolume,
		cfg.safeCarrierCapVol,
	);
	const weight = computeWeightMetrics(
		boxes,
		cfg.safeTareWeight,
		cfg.safeMaxWeight,
		cfg.maxWeightMode,
	);

	return {
		...geometry,
		totalHeight: summary.totalHeight,
		overallHeight: summary.totalHeight + geometry.baseHeight,
		exceedsMaxHeight: summary.exceedsMaxHeight || exceedsHeightLimit(geometry, 0),
		...volume,
		...weight,
		hasOverhang: summary.hasOverhang,
		hasCollisions: collisions.length > 0,
		collisions,
		boxes,
		layers: summary.layers,
	};
}

/**
 * Returns the oriented carrier dimensions `(orientedLength, orientedWidth)` for a given viewing side.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function getOrientedBaseSize(
	baseLength: number,
	baseWidth: number,
	orientation: StackOrientation,
): { orientedLength: number; orientedWidth: number } {
	if (orientation === "Right" || orientation === "Left") {
		return { orientedLength: baseWidth, orientedWidth: baseLength };
	}
	return { orientedLength: baseLength, orientedWidth: baseWidth };
}

/**
 * Transforms a normalized box into the rotated viewing frame for `orientation`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function orientBox(
	box: NormalizedStackBox,
	baseLength: number,
	baseWidth: number,
	orientation: StackOrientation,
): OrientedStackBox {
	if (orientation === "Right") {
		return {
			box,
			rx: baseWidth - (box.y + box.width),
			ry: box.x,
			rLength: box.width,
			rWidth: box.length,
		};
	}
	if (orientation === "Back") {
		return {
			box,
			rx: baseLength - (box.x + box.length),
			ry: baseWidth - (box.y + box.width),
			rLength: box.length,
			rWidth: box.width,
		};
	}
	if (orientation === "Left") {
		return {
			box,
			rx: box.y,
			ry: baseLength - (box.x + box.length),
			rLength: box.width,
			rWidth: box.length,
		};
	}
	return {
		box,
		rx: box.x,
		ry: box.y,
		rLength: box.length,
		rWidth: box.width,
	};
}

/**
 * Inverse of `orientBox` for a 2D point: converts oriented carrier coordinates `(rx, ry)`
 * back into world carrier coordinates `(x, y)` for the given `orientation`.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function unorientPoint(
	rx: number,
	ry: number,
	baseLength: number,
	baseWidth: number,
	orientation: StackOrientation,
): Point2D {
	switch (orientation) {
		case "Right":
			return { x: ry, y: baseWidth - rx };
		case "Back":
			return { x: baseLength - rx, y: baseWidth - ry };
		case "Left":
			return { x: baseLength - ry, y: rx };
		default:
			return { x: rx, y: ry };
	}
}

/**
 * Inverse of `unorientPoint`: maps a carrier-frame point (`x` along `baseLength`,
 * `y` along `baseWidth`, the same frame as item `x`/`y`) into oriented coordinates
 * for `orientation`. Use it for carrier geometry that is not symmetric (e.g. a
 * ULD's sloped side).
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function orientPoint(
	x: number,
	y: number,
	baseLength: number,
	baseWidth: number,
	orientation: StackOrientation,
): Point2D {
	switch (orientation) {
		case "Right":
			return { x: baseWidth - y, y: x };
		case "Back":
			return { x: baseLength - x, y: baseWidth - y };
		case "Left":
			return { x: y, y: baseLength - x };
		default:
			return { x, y };
	}
}

/**
 * Orients every box in a snapshot into the viewer's coordinate frame.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function orientSnapshotBoxes(
	snapshot: StackSnapshot,
	orientation: StackOrientation,
): OrientedStackBox[] {
	return snapshot.boxes.map((b) =>
		orientBox(b, snapshot.baseLength, snapshot.baseWidth, orientation),
	);
}

/**
 * Compares two oriented 3D boxes along the `(1, 1, 1)` isometric viewing ray.
 * Returns `-1` when `a` must paint before `b`, `1` when `b` must paint before `a`,
 * or `0` when their screen projections do not overlap (or their 3D volumes intersect).
 */
function compareIsoPair(a: OrientedStackBox, b: OrientedStackBox, eps: number): -1 | 0 | 1 {
	const tMin = Math.max(
		b.rx - (a.rx + a.rLength),
		b.ry - (a.ry + a.rWidth),
		b.box.z - (a.box.z + a.box.height),
	);
	const tMax = Math.min(
		b.rx + b.rLength - a.rx,
		b.ry + b.rWidth - a.ry,
		b.box.z + b.box.height - a.box.z,
	);
	if (tMin >= tMax - eps) return 0;

	if (a.box.z + a.box.height <= b.box.z + eps) return -1;
	if (b.box.z + b.box.height <= a.box.z + eps) return 1;
	if (a.rx + a.rLength <= b.rx + eps) return -1;
	if (b.rx + b.rLength <= a.rx + eps) return 1;
	if (a.ry + a.rWidth <= b.ry + eps) return -1;
	if (b.ry + b.rWidth <= a.ry + eps) return 1;
	return 0;
}

/**
 * Sorts oriented axis-aligned boxes in exact back-to-front painter's order
 * for isometric projection (where +X goes down-right, +Y goes down-left, +Z goes up).
 * Uses Kahn's topological sort with a `1e-3` tolerance; on cyclic 3D occlusion
 * graphs (Penrose pinwheels), remaining boxes fall back to centroid depth order.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function sortBoxesForIso(oriented: readonly OrientedStackBox[]): OrientedStackBox[] {
	const n = oriented.length;
	if (n <= 1) return [...oriented];

	const eps = 1e-3;
	const inDegree = new Int32Array(n);
	const adj: number[][] = Array.from({ length: n }, () => []);

	for (let i = 0; i < n; i++) {
		for (let j = i + 1; j < n; j++) {
			const cmp = compareIsoPair(oriented[i], oriented[j], eps);
			if (cmp < 0) {
				adj[i].push(j);
				inDegree[j]++;
			} else if (cmp > 0) {
				adj[j].push(i);
				inDegree[i]++;
			}
		}
	}

	const depthScores = oriented.map(
		(o) => o.rx + o.rLength / 2 + (o.ry + o.rWidth / 2) + (o.box.z + o.box.height / 2),
	);

	const ready: number[] = [];
	for (let i = 0; i < n; i++) {
		if (inDegree[i] === 0) ready.push(i);
	}
	ready.sort((a, b) => depthScores[a] - depthScores[b]);

	const result: OrientedStackBox[] = [];
	const visited = new Uint8Array(n);

	while (ready.length > 0) {
		const curr = ready.shift()!;
		visited[curr] = 1;
		result.push(oriented[curr]);
		let pushed = false;
		for (const next of adj[curr]) {
			inDegree[next]--;
			if (inDegree[next] === 0) {
				ready.push(next);
				pushed = true;
			}
		}
		if (pushed) {
			ready.sort((a, b) => depthScores[a] - depthScores[b]);
		}
	}

	if (result.length < n) {
		const remaining = Array.from({ length: n }, (_, i) => i)
			.filter((i) => !visited[i])
			.toSorted((a, b) => depthScores[a] - depthScores[b]);
		for (const idx of remaining) {
			result.push(oriented[idx]);
		}
	}

	return result;
}

/**
 * Fit the projected bounds with a single scale for both axes. Margins belong
 * to the SVG, never to the carrier's unit of measure. An axis too short for
 * its margins uses the full extent. UI5 controls already clamp their viewBox,
 * but direct callers can supply smaller or fractional dimensions.
 */
function fitStackBounds(
	{ minX, maxX, minY, maxY }: { minX: number; maxX: number; minY: number; maxY: number },
	viewWidth: number,
	viewHeight: number,
	margins: { left: number; right: number; top: number; bottom: number },
	alignY: "center" | "bottom",
) {
	let vw = positiveFinite(viewWidth);
	let vh = positiveFinite(viewHeight);
	let { left, right, top, bottom } = margins;
	if (!(left >= 0 && right >= 0 && left + right < vw)) {
		left = 0;
		right = 0;
	}
	if (!(top >= 0 && bottom >= 0 && top + bottom < vh)) {
		top = 0;
		bottom = 0;
	}
	const spanX = maxX - minX;
	const spanY = maxY - minY;
	// Only measured axes with nonzero content constrain the scale. Fit an
	// unmeasured axis to the result, using natural size if neither constrains it.
	const maxScale = Math.min(
		vw ? (vw - left - right) / spanX : Infinity,
		vh ? (vh - top - bottom) / spanY : Infinity,
	);
	const scale = positiveFinite(maxScale) || 1;
	vw ||= spanX * scale;
	vh ||= spanY * scale;
	const width = vw - left - right;
	const height = vh - top - bottom;
	const ox = left + (width - spanX * scale) / 2 - minX * scale;
	const oy =
		alignY === "bottom"
			? vh - bottom - maxY * scale
			: top + (height - spanY * scale) / 2 - minY * scale;
	return { vw, vh, scale, ox, oy, padL: left, padR: right };
}

/**
 * Visible height above the deck, including walls and an optional height limit.
 * Keep a quarter of the visible base span above an empty or shallow load.
 * @internal
 */
export function getStackVisualHeight(
	snapshot: StackSnapshot,
	baseSpan: number,
	showMaxHeight: boolean,
	wallHeight: number,
): number {
	return Math.max(
		snapshot.totalHeight,
		showMaxHeight ? snapshot.effectiveMaxLoadHeight : 0,
		wallHeight,
		baseSpan / 4,
	);
}

/**
 * Default isometric projection strategy fitting the oriented carrier, stack
 * height, and any overhanging items inside an SVG viewBox. Padding applies
 * to both edges of an axis when it leaves positive drawing space.
 * Only finite, positive viewport dimensions constrain the projection.
 * With neither axis measured, projected coordinates retain their natural scale.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function createIsometricProjection(
	orientedLength: number,
	orientedWidth: number,
	maxVisualZ: number,
	baseDepth: number,
	viewWidth: number,
	viewHeight: number,
	padding = 30,
	orientedBoxes: readonly OrientedStackBox[] = [],
): { strategy: StackProjectionStrategy; scale: number } {
	const cos30 = Math.sqrt(3) / 2;
	const sin30 = 0.5;

	const rawProject = (x: number, y: number, z: number): Point2D => ({
		x: (x - y) * cos30,
		y: (x + y) * sin30 - z,
	});

	let minPx = Infinity;
	let maxPx = -Infinity;
	let minPy = Infinity;
	let maxPy = -Infinity;

	const includePoint = (x: number, y: number, z: number): void => {
		const p = rawProject(x, y, z);
		if (p.x < minPx) minPx = p.x;
		if (p.x > maxPx) maxPx = p.x;
		if (p.y < minPy) minPy = p.y;
		if (p.y > maxPy) maxPy = p.y;
	};

	for (const x of [0, orientedLength]) {
		for (const y of [0, orientedWidth]) {
			includePoint(x, y, -baseDepth);
			includePoint(x, y, maxVisualZ);
		}
	}

	for (const ob of orientedBoxes) {
		for (const x of [ob.rx, ob.rx + ob.rLength]) {
			for (const y of [ob.ry, ob.ry + ob.rWidth]) {
				includePoint(x, y, ob.box.z);
				includePoint(x, y, ob.box.z + ob.box.height);
			}
		}
	}

	const { scale, ox, oy } = fitStackBounds(
		{ minX: minPx, maxX: maxPx, minY: minPy, maxY: maxPy },
		viewWidth,
		viewHeight,
		{ left: padding, right: padding, top: padding, bottom: padding },
		"center",
	);

	const strategy: StackProjectionStrategy = {
		project(x: number, y: number, z: number): Point2D {
			const p = rawProject(x, y, z);
			return {
				x: ox + p.x * scale,
				y: oy + p.y * scale,
			};
		},
	};

	return { strategy, scale };
}

/**
 * Computes the 2D top-down layout transform for `StackLayerView` and subclasses.
 * A non-positive or non-finite dimension uses the scaled footprint as its
 * extent so that `fromSvg` remains invertible before measurement.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function computeLayerLayout(
	snapshot: StackSnapshot,
	orientation: StackOrientation,
	orientedBoxes: readonly OrientedStackBox[],
	viewWidth: number,
	viewHeight: number,
	padX = 24,
	padY = 26,
): StackLayerLayout {
	const { orientedLength, orientedWidth } = getOrientedBaseSize(
		snapshot.baseLength,
		snapshot.baseWidth,
		orientation,
	);
	let minX = 0;
	let minY = 0;
	let maxX = orientedLength;
	let maxY = orientedWidth;
	for (const ob of orientedBoxes) {
		minX = Math.min(minX, ob.rx);
		minY = Math.min(minY, ob.ry);
		maxX = Math.max(maxX, ob.rx + ob.rLength);
		maxY = Math.max(maxY, ob.ry + ob.rWidth);
	}
	const { vw, vh, scale, ox, oy } = fitStackBounds(
		{ minX, maxX, minY, maxY },
		viewWidth,
		viewHeight,
		{ left: padX, right: padX, top: padY, bottom: padY },
		"center",
	);

	return {
		vw,
		vh,
		ox,
		oy,
		scale,
		orientedLength,
		orientedWidth,
		toSvg: (x: number, y: number): Point2D => ({ x: ox + x * scale, y: oy + y * scale }),
		fromSvg: (sx: number, sy: number): Point2D => ({
			x: (sx - ox) / scale,
			y: (sy - oy) / scale,
		}),
	};
}

/**
 * Computes the 2D side-elevation layout transform for `StackElevationView`.
 * The vertical fit covers the load, `maxHeight` (when shown), and the carrier's
 * `wallHeight`.
 * Non-positive or non-finite viewport dimensions follow the scaled bounds
 * of the visible face, including the deck.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function computeElevationLayout(
	snapshot: StackSnapshot,
	orientation: StackOrientation,
	orientedBoxes: readonly OrientedStackBox[],
	baseDepth: number,
	showMaxHeight: boolean,
	viewWidth: number,
	viewHeight: number,
	wallHeight = 0,
): StackElevationLayout {
	const { orientedLength, orientedWidth } = getOrientedBaseSize(
		snapshot.baseLength,
		snapshot.baseWidth,
		orientation,
	);
	let minX = 0;
	let maxX = orientedLength;
	for (const ob of orientedBoxes) {
		minX = Math.min(minX, ob.rx);
		maxX = Math.max(maxX, ob.rx + ob.rLength);
	}
	const maxZ = getStackVisualHeight(snapshot, orientedLength, showMaxHeight, wallHeight);
	// SVG Y points down. Leave room above the load for labels and anchor the
	// underside of the deck at the bottom of the plot.
	const {
		vw,
		vh,
		scale,
		ox,
		oy: baseY,
		padL,
		padR,
	} = fitStackBounds(
		{ minX, maxX, minY: -maxZ * 1.08, maxY: baseDepth },
		viewWidth,
		viewHeight,
		{ left: 38, right: 14, top: 24, bottom: 34 },
		"bottom",
	);

	return {
		vw,
		vh,
		padL,
		padR,
		scale,
		sx: scale,
		sz: scale,
		baseY,
		baseDepth,
		orientedLength,
		orientedWidth,
		toX: (x: number): number => ox + x * scale,
		toY: (z: number): number => baseY - z * scale,
	};
}

/**
 * Formats an array of 2D points as an SVG `points` attribute string.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function formatSvgPoints(points: readonly Point2D[]): string {
	return points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

/**
 * Supported linear dimension units for {@link convertStackVolume}.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export type StackLinearUnit = "mm" | "cm" | "m" | "in" | "ft";

/**
 * Supported target volume units for {@link convertStackVolume}.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export type StackVolumeUnit = "mm3" | "cm3" | "dm3" | "L" | "m3" | "in3" | "ft3";

const LINEAR_UNIT_TO_MM: Readonly<Record<StackLinearUnit, number>> = {
	mm: 1,
	cm: 10,
	m: 1000,
	in: 25.4,
	ft: 304.8,
};

const VOLUME_UNIT_TO_MM3: Readonly<Record<StackVolumeUnit, number>> = {
	mm3: 1,
	cm3: 1e3,
	dm3: 1e6,
	L: 1e6,
	m3: 1e9,
	in3: 25.4 ** 3,
	ft3: 304.8 ** 3,
};

/**
 * Converts a volume expressed in cubic linear units (such as `StackSnapshot.usedVolume`
 * or `capacityVolume` in `mm³` or `in³`) into a target display volume unit (`m³`, `L`, `ft³`, ...).
 * Returns `0` for non-finite inputs.
 *
 * @namespace ui5.misc.util.spatial.stack
 * @since 0.1.0
 */
export function convertStackVolume(
	cubicValue: number,
	fromLinearUnit: StackLinearUnit,
	toVolumeUnit: StackVolumeUnit,
): number {
	if (
		!Number.isFinite(cubicValue) ||
		!Object.hasOwn(LINEAR_UNIT_TO_MM, fromLinearUnit) ||
		!Object.hasOwn(VOLUME_UNIT_TO_MM3, toVolumeUnit)
	) {
		return 0;
	}
	const linearFactor = LINEAR_UNIT_TO_MM[fromLinearUnit];
	const targetFactor = VOLUME_UNIT_TO_MM3[toVolumeUnit];
	return cubicValue * (linearFactor ** 3 / targetFactor);
}
