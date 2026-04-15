import { calculateLayout } from "ui5/misc/util/gridvis/dynamicgrid/GridEngine";
import type { EngineItem, EngineLayout, EngineRect } from "ui5/misc/util/gridvis/dynamicgrid/types";
import type FillDirection from "ui5/misc/util/gridvis/dynamicgrid/FillDirection";
import type FillScope from "ui5/misc/util/gridvis/dynamicgrid/FillScope";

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

const FILL_DIRECTIONS: readonly FillDirection[] = ["Row", "Column", "None"];
const FILL_SCOPES: readonly FillScope[] = ["All", "Neighbors"];

/**
 * Generate a pseudo-random engine input.
 *
 * Algorithm mirrors the prototype's `engine-fuzz.js`:
 *   - Grid dims in `[1, 8]`; target item count in `[0, maxCols * maxRows]`.
 *   - Each item anchors on a free cell (up to 10 attempts); give up on a slot
 *     if no free cell is found (so final item count may be less than target).
 *   - Max rectangular free span from the anchor bounds `spanX`/`spanY`
 *     candidates; present items span 20% of the time, absent items 10%.
 *   - Every covered cell is reserved in `used` so no two items overlap
 *     inside the generated input (the engine's overlap invariant only
 *     holds when the input itself doesn't already place two items on
 *     the same cell).
 *   - 1% of present items are rogue-overspanned so Phase 0's clamp path is
 *     exercised; 10% omit `spanX`/`spanY` entirely to exercise the default
 *     branches.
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
		// Pick a free anchor cell; give up on this slot if none found.
		let gx = -1;
		let gy = -1;
		for (let attempt = 0; attempt < 10; attempt++) {
			const x = randInt(rng, 1, maxCols);
			const y = randInt(rng, 1, maxRows);
			if (!used[`${x}-${y}`]) {
				gx = x;
				gy = y;
				break;
			}
		}
		if (gx < 0) continue;

		const isPresent = rng() >= 0.2;

		// Max rectangular free span anchored at (gx, gy), shrunk later.
		const capX = Math.min(3, maxCols - gx + 1);
		const capY = Math.min(3, maxRows - gy + 1);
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

		let spanX = 1;
		let spanY = 1;
		const spanChance = isPresent ? 0.2 : 0.1;
		if (maxFreeX >= 2 && rng() < spanChance) spanX = randInt(rng, 2, maxFreeX);
		if (maxFreeY >= 2 && rng() < spanChance) spanY = randInt(rng, 2, maxFreeY);

		if (isPresent) {
			// 1% of present items rogue-overspan to exercise Phase 0's clamp
			// path. The engine clamps these to the grid remainder, so the
			// `used` reservation is keyed off the post-clamp extent (not the
			// raw declared span); otherwise later iterations could place an
			// anchor on a cell the rogue item visually occupies, producing an
			// input that already declares overlap. This is a deliberate
			// deviation from the prototype generator (which reserved the
			// pre-rogue span and accepted the rare collision).
			const rogueSpanX = rng() < 0.01 ? randInt(rng, maxCols + 1, maxCols * 3) : spanX;
			const rogueSpanY = rng() < 0.01 ? randInt(rng, maxRows + 1, maxRows * 3) : spanY;
			// 10% of items omit `spanX` / `spanY` entirely so the engine's
			// default-to-1 branches get exercised. With `EngineItem`'s
			// optional span fields, this needs no cast.
			const pushSpanX = rng() >= 0.1;
			const pushSpanY = rng() >= 0.1;
			const declaredSpanX = pushSpanX ? rogueSpanX : 1;
			const declaredSpanY = pushSpanY ? rogueSpanY : 1;
			const effectiveSpanX = Math.min(declaredSpanX, maxCols - gx + 1);
			const effectiveSpanY = Math.min(declaredSpanY, maxRows - gy + 1);

			for (let dr = 0; dr < effectiveSpanY; dr++) {
				for (let dc = 0; dc < effectiveSpanX; dc++) {
					used[`${gx + dc}-${gy + dr}`] = true;
				}
			}

			const item: EngineItem = { gridX: gx, gridY: gy, present: true };
			if (pushSpanX) item.spanX = rogueSpanX;
			if (pushSpanY) item.spanY = rogueSpanY;
			items.push(item);
		} else {
			for (let dr = 0; dr < spanY; dr++) {
				for (let dc = 0; dc < spanX; dc++) {
					used[`${gx + dc}-${gy + dr}`] = true;
				}
			}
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
	}

	return { items, maxCols, maxRows };
}

const TOL = 1e-3;
const OUTER_TOL = 1e-4;

/**
 * Validate a {@link calculateLayout} result against the seven engine
 * invariants. Returns `null` on full pass, or a descriptive string for the
 * first violation.
 */
export function checkInvariants(result: EngineRect[], input: FuzzInput): string | null {
	// Invariant 5: length + reference identity
	if (result.length !== input.items.length) {
		return `length mismatch: ${result.length} vs ${input.items.length}`;
	}
	for (let i = 0; i < result.length; i++) {
		if (result[i]!.item !== input.items[i]) {
			return `item reference broken at index ${i}`;
		}
	}

	// Invariant 1: bounds
	for (let i = 0; i < result.length; i++) {
		const l = result[i]!.layout;
		if (!l) continue;
		if (l.left < -OUTER_TOL || l.top < -OUTER_TOL) {
			return `layout out of bounds (negative origin) at ${i}`;
		}
		if (l.width < -OUTER_TOL || l.height < -OUTER_TOL) {
			return `layout has negative size at ${i}`;
		}
		if (l.left + l.width > 100 + OUTER_TOL || l.top + l.height > 100 + OUTER_TOL) {
			return `layout out of bounds (exceeds 100) at ${i}`;
		}
	}

	// Invariant 2: no overlap (touching edges OK)
	const layouts = result.map((r) => r.layout).filter((l): l is EngineLayout => !!l);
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

	// Invariant 3: total area <= 10000
	const area = layouts.reduce((s, l) => s + l.width * l.height, 0);
	if (area > 10000 + 1e-2) {
		return `total area exceeds 10000: ${area}`;
	}

	// Invariant 4: determinism
	const result2 = calculateLayout(input.items, input.maxCols, input.maxRows);
	for (let i = 0; i < result.length; i++) {
		if (JSON.stringify(result[i]!.layout) !== JSON.stringify(result2[i]!.layout)) {
			return `determinism violated at index ${i}`;
		}
		if (result[i]!.redistributed !== result2[i]!.redistributed) {
			return `determinism violated on redistributed at index ${i}`;
		}
	}

	// Invariants 6 & 7: absent item coverage
	for (let i = 0; i < result.length; i++) {
		const r = result[i]!;
		if (r.item.present) continue;
		if (r.redistributed) {
			const naturalLeft = ((r.item.gridX - 1) / input.maxCols) * 100;
			const naturalTop = ((r.item.gridY - 1) / input.maxRows) * 100;
			const covered = layouts.some(
				(l) =>
					l.left - OUTER_TOL <= naturalLeft &&
					naturalLeft + OUTER_TOL < l.left + l.width &&
					l.top - OUTER_TOL <= naturalTop &&
					naturalTop + OUTER_TOL < l.top + l.height,
			);
			if (!covered) {
				return `redistributed absent at index ${i} not covered at natural position (${naturalLeft}, ${naturalTop})`;
			}
		} else {
			if (r.layout !== null) {
				return `non-redistributed absent at index ${i} has non-null layout`;
			}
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
