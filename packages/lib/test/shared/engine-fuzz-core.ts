import {
	calculateLayout,
	type EngineItem,
	type EngineLayout,
	type EngineRect,
} from "ui5/misc/util/spatial/dynamicgrid/GridEngine";
import type FillDirection from "ui5/misc/util/spatial/dynamicgrid/FillDirection";
import type FillScope from "ui5/misc/util/spatial/dynamicgrid/FillScope";

/**
 * Classic mulberry32 seeded PRNG. Returns a function producing deterministic
 * pseudo-random floats in `[0, 1)`.
 *
 * @param seed - 32-bit unsigned seed.
 */
export function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function randInt(rng: () => number, min: number, max: number): number {
	return Math.floor(rng() * (max - min + 1)) + min;
}

function randChoice<T>(rng: () => number, arr: readonly T[]): T {
	return arr[Math.floor(rng() * arr.length)]!;
}

/** Generated input for a single fuzz iteration. */
export interface FuzzInput {
	items: EngineItem[];
	maxCols: number;
	maxRows: number;
}

// The Node runners cannot load the UI5 library. The browser suite compares
// these options with the registered enums.
export const FILL_DIRECTIONS = [
	"Row",
	"Column",
	"None",
] as const satisfies readonly FillDirection[];
export const FILL_SCOPES = ["All", "Neighbors"] as const satisfies readonly FillScope[];

/**
 * Generate a pseudo-random engine input.
 *
 * Algorithm:
 *   - Grid dims in `[1, 8]`; target item count in `[0, maxCols * maxRows]`.
 *   - Each item anchors on a free cell (up to 10 attempts); give up on a slot
 *     if no free cell is found (so final item count may be less than target).
 *   - Max rectangular free span from the anchor bounds `spanX`/`spanY`
 *     candidates; present items span 20% of the time, absent items 10%.
 *   - Every covered cell is reserved in `used` so no two items overlap
 *     inside the generated input (the engine's overlap invariant only
 *     holds when the input itself doesn't already place two items on
 *     the same cell).
 *   - 1% of spans reaching a grid edge extend beyond it to exercise clamping.
 *     Present items independently omit `present`, `spanX` and `spanY` 10% of the time.
 *   - Absent items always carry an explicit `fillDirection`/`fillScope`;
 *     present items leave those to the engine's defaults.
 */
export function generateInput(rng: () => number): FuzzInput {
	const maxCols = randInt(rng, 1, 8);
	const maxRows = randInt(rng, 1, 8);
	const target = randInt(rng, 0, maxCols * maxRows);

	const items: EngineItem[] = [];
	const used: Record<string, true> = {};

	for (let i = 0; i < target; i++) {
		const anchor = pickFreeAnchor(rng, maxCols, maxRows, used);
		if (!anchor) continue;
		const { gx, gy } = anchor;

		const isPresent = rng() >= 0.2;

		// Max rectangular free span anchored at (gx, gy), shrunk later.
		const free = maxFreeSpan(
			used,
			gx,
			gy,
			Math.min(3, maxCols - gx + 1),
			Math.min(3, maxRows - gy + 1),
		);

		let spanX = 1;
		let spanY = 1;
		const spanChance = isPresent ? 0.2 : 0.1;
		if (free.x >= 2 && rng() < spanChance) spanX = randInt(rng, 2, free.x);
		if (free.y >= 2 && rng() < spanChance) spanY = randInt(rng, 2, free.y);

		if (isPresent) {
			addPresentItem(rng, { items, used, gx, gy, spanX, spanY, maxCols, maxRows });
		} else {
			addAbsentItem(rng, { items, used, gx, gy, spanX, spanY });
		}
	}

	return { items, maxCols, maxRows };
}

/** Picks a free anchor cell; gives up on this slot after 10 tries. */
function pickFreeAnchor(
	rng: () => number,
	maxCols: number,
	maxRows: number,
	used: Record<string, true>,
): { gx: number; gy: number } | null {
	for (let attempt = 0; attempt < 10; attempt++) {
		const x = randInt(rng, 1, maxCols);
		const y = randInt(rng, 1, maxRows);
		if (!used[`${x}-${y}`]) return { gx: x, gy: y };
	}
	return null;
}

/** The largest free rectangle anchored at (gx, gy), capped at capX by capY. */
function maxFreeSpan(
	used: Record<string, true>,
	gx: number,
	gy: number,
	capX: number,
	capY: number,
): { x: number; y: number } {
	let maxFreeX = 1;
	while (maxFreeX < capX && !used[`${gx + maxFreeX}-${gy}`]) maxFreeX++;
	let maxFreeY = 1;
	while (maxFreeY < capY) {
		let rowFree = true;
		for (let dc = 0; dc < maxFreeX; dc++) {
			if (used[`${gx + dc}-${gy + maxFreeY}`]) {
				rowFree = false;
				break;
			}
		}
		if (!rowFree) break;
		maxFreeY++;
	}
	return { x: maxFreeX, y: maxFreeY };
}

interface ItemSlot {
	items: EngineItem[];
	used: Record<string, true>;
	gx: number;
	gy: number;
	spanX: number;
	spanY: number;
}

/**
 * Reserve the chosen free footprint before varying the declaration. An
 * oversized span clamps to the same footprint only if it reaches the edge.
 */
function addPresentItem(
	rng: () => number,
	slot: ItemSlot & { maxCols: number; maxRows: number },
): void {
	const { items, used, gx, gy, spanX, spanY, maxCols, maxRows } = slot;
	const item: EngineItem = { gridX: gx, gridY: gy };
	if (rng() >= 0.1) item.present = true;
	if (rng() >= 0.1) item.spanX = spanX;
	if (rng() >= 0.1) item.spanY = spanY;
	reserve(used, gx, gy, item.spanX ?? 1, item.spanY ?? 1);

	if ((item.spanX ?? 1) === maxCols - gx + 1 && rng() < 0.01) {
		item.spanX = randInt(rng, maxCols + 1, maxCols * 3);
	}
	if ((item.spanY ?? 1) === maxRows - gy + 1 && rng() < 0.01) {
		item.spanY = randInt(rng, maxRows + 1, maxRows * 3);
	}
	items.push(item);
}

function addAbsentItem(rng: () => number, slot: ItemSlot): void {
	const { items, used, gx, gy, spanX, spanY } = slot;
	reserve(used, gx, gy, spanX, spanY);
	items.push({
		gridX: gx,
		gridY: gy,
		spanX,
		spanY,
		present: false,
		fillDirection: randChoice(rng, FILL_DIRECTIONS),
		fillScope: randChoice(rng, FILL_SCOPES),
	});
}

function reserve(
	used: Record<string, true>,
	gx: number,
	gy: number,
	spanX: number,
	spanY: number,
): void {
	for (let dr = 0; dr < spanY; dr++) {
		for (let dc = 0; dc < spanX; dc++) {
			used[`${gx + dc}-${gy + dr}`] = true;
		}
	}
}

const TOL = 1e-6;

/**
 * Validate a {@link calculateLayout} result for disjoint inputs against the seven engine
 * invariants. Returns `null` on full pass, or a descriptive string for the
 * first violation.
 */
export function checkInvariants(result: EngineRect[], input: FuzzInput): string | null {
	const layouts = result.map((r) => r.layout).filter((l): l is EngineLayout => !!l);
	return (
		checkIdentity(result, input) ??
		checkBounds(result) ??
		checkNoOverlap(layouts) ??
		checkTotalArea(layouts) ??
		checkDeterminism(result, input) ??
		checkCoverage(result, input, layouts)
	);
}

/** Invariant 5: length + reference identity. */
function checkIdentity(result: EngineRect[], input: FuzzInput): string | null {
	if (result.length !== input.items.length) {
		return `length mismatch: ${result.length} vs ${input.items.length}`;
	}
	for (let i = 0; i < result.length; i++) {
		if (result[i]!.item !== input.items[i]) {
			return `item reference broken at index ${i}`;
		}
	}
	return null;
}

/** Invariant 1: bounds. */
function checkBounds(result: EngineRect[]): string | null {
	for (let i = 0; i < result.length; i++) {
		const l = result[i]!.layout;
		if (!l) continue;
		if (![l.left, l.top, l.width, l.height].every(Number.isFinite)) {
			return `non-finite layout at ${i}`;
		}
		if (l.left < -TOL || l.top < -TOL) {
			return `layout out of bounds (negative origin) at ${i}`;
		}
		if (l.width <= 0 || l.height <= 0) {
			return `layout has non-positive size at ${i}`;
		}
		if (l.left + l.width > 100 + TOL || l.top + l.height > 100 + TOL) {
			return `layout out of bounds (exceeds 100) at ${i}`;
		}
	}
	return null;
}

/** Invariant 2: no overlap (touching edges OK). */
function checkNoOverlap(layouts: EngineLayout[]): string | null {
	for (let i = 0; i < layouts.length; i++) {
		for (let j = i + 1; j < layouts.length; j++) {
			const a = layouts[i]!;
			const b = layouts[j]!;
			const overlapX =
				Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
			const overlapY = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
			if (overlapX > TOL && overlapY > TOL) {
				return `overlap between items ${i} and ${j}`;
			}
		}
	}
	return null;
}

/** Invariant 3: total area <= 10000. */
function checkTotalArea(layouts: EngineLayout[]): string | null {
	const area = layouts.reduce((s, l) => s + l.width * l.height, 0);
	return area > 10000 + TOL ? `total area exceeds 10000: ${area}` : null;
}

/** Invariant 4: determinism. */
function checkDeterminism(result: EngineRect[], input: FuzzInput): string | null {
	const result2 = calculateLayout(input.items, input.maxCols, input.maxRows);
	for (let i = 0; i < result.length; i++) {
		const a = result[i]!.layout;
		const b = result2[i]!.layout;
		if (
			a?.left !== b?.left ||
			a?.top !== b?.top ||
			a?.width !== b?.width ||
			a?.height !== b?.height
		) {
			return `determinism violated at index ${i}`;
		}
		if (result[i]!.redistributed !== result2[i]!.redistributed) {
			return `determinism violated on redistributed at index ${i}`;
		}
	}
	return null;
}

/** Invariants 6 & 7: only present bins have a layout, and absorbed gaps are fully covered. */
function checkCoverage(
	result: EngineRect[],
	input: FuzzInput,
	layouts: EngineLayout[],
): string | null {
	const colWidth = 100 / input.maxCols;
	const rowHeight = 100 / input.maxRows;
	for (const [i, { item, layout, redistributed }] of result.entries()) {
		if (item.present !== false) {
			if (!layout || redistributed) return `unplaced or redistributed present item at ${i}`;
			continue;
		}
		if (layout) return `absent item at ${i} has a layout`;

		// Layouts have passed the disjointness check. Sum intersections so split
		// coverage counts, but a neighbor touching only the first cell cannot pass.
		const left = (item.gridX - 1) * colWidth;
		const top = (item.gridY - 1) * rowHeight;
		const width = (item.spanX ?? 1) * colWidth;
		const height = (item.spanY ?? 1) * rowHeight;
		let covered = 0;
		for (const bin of layouts) {
			const dx = Math.min(left + width, bin.left + bin.width) - Math.max(left, bin.left);
			const dy = Math.min(top + height, bin.top + bin.height) - Math.max(top, bin.top);
			if (dx > 0 && dy > 0) covered += dx * dy;
		}
		const fullyCovered = Math.abs(width * height - covered) <= TOL;
		if (redistributed !== fullyCovered) {
			return `gap at ${i} reported redistributed=${redistributed} with ${covered} of ${width * height} covered`;
		}
	}
	return null;
}

/**
 * Run `iterations` fuzz iterations seeded by `seed`, calling
 * {@link calculateLayout} on each generated input and validating via
 * {@link checkInvariants}. Captures the first failure, if any.
 */
export function runFuzz(
	seed: number,
	iterations: number,
): {
	passed: number;
	failed: number;
	firstFailure: { iteration: number; reason: string; input: FuzzInput } | null;
} {
	const rnd = mulberry32(seed);
	let passed = 0;
	let failed = 0;
	let firstFailure: { iteration: number; reason: string; input: FuzzInput } | null = null;
	for (let i = 0; i < iterations; i++) {
		const input = generateInput(rnd);
		const result = calculateLayout(input.items, input.maxCols, input.maxRows);
		const reason = checkInvariants(result, input);
		if (reason === null) {
			passed++;
		} else {
			failed++;
			if (!firstFailure) firstFailure = { iteration: i, reason, input };
		}
	}
	return { passed, failed, firstFailure };
}
