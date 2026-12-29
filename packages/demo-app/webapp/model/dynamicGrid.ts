import type FillDirection from "ui5/misc/util/spatial/dynamicgrid/FillDirection";
import type FillScope from "ui5/misc/util/spatial/dynamicgrid/FillScope";
export interface PlaygroundItem {
	gridX: number;
	gridY: number;
	spanX: number;
	spanY: number;
	present: boolean;
	/** Original state under a merged anchor, discarded when the span is split. */
	beforeMerge?: Pick<PlaygroundItem, "present" | "fillDirection">;
	/** Unclipped dimensions. A resize must preserve later edits to the rest of the item. */
	fullSpan?: Pick<PlaygroundItem, "spanX" | "spanY">;
	fillDirection: FillDirection;
	fillScope: FillScope;
	title: string;
	subtitle: string;
	state: string;
}

export interface Preset {
	name: string;
	category: string;
	critical: boolean;
	cols: number;
	rows: number;
	hint: string;
	items: PlaygroundItem[];
	/** Pre-rendered HTML thumbnail (plain CSS grid with role-coded cells). */
	thumbnailHtml?: string;
}

export function keyOf(item: PlaygroundItem): string {
	return `${item.gridX}-${item.gridY}`;
}

/** Human-readable cell name: the title (when set) plus the position, never the raw key alone. */
export function labelOf(item: PlaygroundItem): string {
	const pos = `(${item.gridX},${item.gridY})`;
	return item.title ? `${item.title} ${pos}` : pos;
}

/**
 * Adds an absent `fillDirection: "None"` item for every position no item covers.
 * A missing position defaults to Row fill, so the first cell added there would
 * swallow its whole row; an absent None item keeps it a single placeholder.
 */
export function seedAbsent(
	items: PlaygroundItem[],
	columns: number,
	rows: number,
): PlaygroundItem[] {
	const covered = new Set<string>();
	for (const it of items) {
		for (let y = it.gridY; y < it.gridY + it.spanY; y++) {
			for (let x = it.gridX; x < it.gridX + it.spanX; x++) covered.add(`${x}-${y}`);
		}
	}
	const seeds: PlaygroundItem[] = [];
	for (let y = 1; y <= rows; y++) {
		for (let x = 1; x <= columns; x++) {
			if (covered.has(`${x}-${y}`)) continue;
			seeds.push({
				gridX: x,
				gridY: y,
				spanX: 1,
				spanY: 1,
				present: false,
				fillDirection: "None",
				fillScope: "All",
				title: "",
				subtitle: "",
				state: "default",
			});
		}
	}
	return [...items, ...seeds];
}

/** Fit the current cells to the viewport, retaining the complete geometry for the next resize. */
export function resizeLayout(
	cells: PlaygroundItem[],
	columns: number,
	rows: number,
): { items: PlaygroundItem[]; stash: PlaygroundItem[] } {
	const items: PlaygroundItem[] = [];
	const stash: PlaygroundItem[] = [];
	for (const { fullSpan, ...cell } of cells) {
		const { spanX, spanY } = fullSpan ?? cell;
		if (cell.gridX > columns || cell.gridY > rows) {
			stash.push({ ...cell, spanX, spanY });
			continue;
		}
		cell.spanX = Math.min(spanX, columns - cell.gridX + 1);
		cell.spanY = Math.min(spanY, rows - cell.gridY + 1);
		items.push(
			cell.spanX === spanX && cell.spanY === spanY
				? cell
				: { ...cell, fullSpan: { spanX, spanY } },
		);
	}
	return { items: seedAbsent(items, columns, rows), stash };
}

/** A merge or split replaces the original span, including any part hidden by a resize. */
export function withSpan(
	{ fullSpan: _previous, ...item }: PlaygroundItem,
	spanX: number,
	spanY: number,
): PlaygroundItem {
	return { ...item, spanX, spanY };
}

/** Split a merge across both visible and hidden cells, restoring pre-existing gaps. */
export function splitMerges(items: PlaygroundItem[], anchors: PlaygroundItem[]): PlaygroundItem[] {
	const anchorKeys = new Set(anchors.map(keyOf));
	return items.map((item) => {
		if (anchorKeys.has(keyOf(item))) return withSpan(item, 1, 1);
		if (item.present) return item;
		const covered = anchors.some((anchor) => {
			const { spanX, spanY } = anchor.fullSpan ?? anchor;
			return (
				item.gridX >= anchor.gridX &&
				item.gridX < anchor.gridX + spanX &&
				item.gridY >= anchor.gridY &&
				item.gridY < anchor.gridY + spanY
			);
		});
		if (!covered) return item;
		const { beforeMerge, ...cell } = item;
		// Presets already contain merged spans and have no editing history.
		return { ...cell, ...(beforeMerge ?? { present: true }) };
	});
}

export function intersectsRect(
	it: PlaygroundItem,
	minX: number,
	minY: number,
	maxX: number,
	maxY: number,
): boolean {
	return (
		it.gridX <= maxX &&
		it.gridX + it.spanX - 1 >= minX &&
		it.gridY <= maxY &&
		it.gridY + it.spanY - 1 >= minY
	);
}

/** Static preview of the preset with one CSS grid cell per visible item. */
export function renderPresetThumbnail(preset: Preset): string {
	const { cols, rows, items } = preset;

	const spanned = new Set<string>();
	for (const it of items) {
		if (!it.present) continue;
		const sx = it.spanX || 1;
		const sy = it.spanY || 1;
		for (let r = it.gridY; r < it.gridY + sy; r++) {
			for (let c = it.gridX; c < it.gridX + sx; c++) {
				if (c === it.gridX && r === it.gridY) continue;
				spanned.add(`${c}-${r}`);
			}
		}
	}

	const roleModifier = (it: PlaygroundItem): string => {
		if (it.present) return "demoPresetThumb__cell--present";
		if (it.fillDirection === "None") return "demoPresetThumb__cell--none";
		if (it.fillDirection === "Column") return "demoPresetThumb__cell--col";
		return "demoPresetThumb__cell--row";
	};

	const cells = items
		.filter((it) => !spanned.has(`${it.gridX}-${it.gridY}`))
		.map((it) => {
			const sx = it.present ? it.spanX || 1 : 1;
			const sy = it.present ? it.spanY || 1 : 1;
			const vars = `--x:${it.gridX};--y:${it.gridY};--sx:${sx};--sy:${sy}`;
			return `<div class="demoPresetThumb__cell ${roleModifier(it)}" style="${vars}"></div>`;
		})
		.join("");

	return `<div class="demoPresetThumb" style="--cols:${cols};--rows:${rows}">${cells}</div>`;
}
