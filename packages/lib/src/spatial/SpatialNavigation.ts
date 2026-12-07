/**
 * @file Shared 2D directional spatial focus-picking algorithm for spatial grid controls.
 * @internal
 */

/** Cardinal navigation direction in visual grid coordinates. @internal */
export type SpatialDirection = "up" | "down" | "left" | "right";

/** Axis-aligned rectangle in visual grid coordinates. @internal */
export interface SpatialRect {
	x: number;
	y: number;
	spanX: number;
	spanY: number;
}

/** Candidate item paired with its visual rectangle. @internal */
export interface SpatialCandidate<T> {
	target: T;
	rect: SpatialRect;
}

/** Optional tolerances and tie-breaking for {@link findSpatialNeighbor}. @internal */
export interface SpatialNavigationOptions<T> {
	/**
	 * Floating-point slack for edge and overlap comparisons. Defaults to `0`
	 * for integer grid coordinates; `DynamicGrid` passes `1e-3` to absorb
	 * percentage quantization.
	 */
	eps?: number;
	/** Optional final comparator when two candidates tie on primary and cross axes. */
	tieBreak?: (a: T, b: T) => number;
}

/**
 * Picks the nearest candidate overlapping the current rectangle on the
 * perpendicular axis in `direction`, or `null` when none exists.
 *
 * @internal
 */
export function findSpatialNeighbor<T>(
	currentRect: SpatialRect,
	candidates: readonly SpatialCandidate<T>[],
	direction: SpatialDirection,
	options?: SpatialNavigationOptions<T>,
): T | null {
	const eps = options?.eps ?? 0;
	const tieBreak = options?.tieBreak;

	const rowOverlap = (a: SpatialRect, b: SpatialRect): boolean =>
		a.y < b.y + b.spanY - eps && b.y < a.y + a.spanY - eps;
	const colOverlap = (a: SpatialRect, b: SpatialRect): boolean =>
		a.x < b.x + b.spanX - eps && b.x < a.x + a.spanX - eps;

	let filtered: SpatialCandidate<T>[];
	if (direction === "right") {
		filtered = candidates.filter(
			(c) =>
				c.rect.x >= currentRect.x + currentRect.spanX - eps &&
				rowOverlap(c.rect, currentRect),
		);
		filtered.sort(
			(a, b) =>
				a.rect.x - b.rect.x || a.rect.y - b.rect.y || (tieBreak?.(a.target, b.target) ?? 0),
		);
	} else if (direction === "left") {
		filtered = candidates.filter(
			(c) =>
				c.rect.x + c.rect.spanX <= currentRect.x + eps && rowOverlap(c.rect, currentRect),
		);
		filtered.sort(
			(a, b) =>
				b.rect.x + b.rect.spanX - (a.rect.x + a.rect.spanX) ||
				a.rect.y - b.rect.y ||
				(tieBreak?.(a.target, b.target) ?? 0),
		);
	} else if (direction === "down") {
		filtered = candidates.filter(
			(c) =>
				c.rect.y >= currentRect.y + currentRect.spanY - eps &&
				colOverlap(c.rect, currentRect),
		);
		filtered.sort(
			(a, b) =>
				a.rect.y - b.rect.y || a.rect.x - b.rect.x || (tieBreak?.(a.target, b.target) ?? 0),
		);
	} else {
		filtered = candidates.filter(
			(c) =>
				c.rect.y + c.rect.spanY <= currentRect.y + eps && colOverlap(c.rect, currentRect),
		);
		filtered.sort(
			(a, b) =>
				b.rect.y + b.rect.spanY - (a.rect.y + a.rect.spanY) ||
				a.rect.x - b.rect.x ||
				(tieBreak?.(a.target, b.target) ?? 0),
		);
	}

	return filtered[0]?.target ?? null;
}
