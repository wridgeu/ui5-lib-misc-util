/** @file Internal CellGrid nesting index helper. @internal */
import Log from "sap/base/Log";
import type CellGridItem from "./CellGridItem";
import type { NestIndex } from "./CellGridItem";

const LOG_COMPONENT = "ui5.misc.util.gridvis.cellgrid.CellGrid";

/**
 * Maps `key` to item for the items that declare one. A duplicate key
 * makes a data bug look like a layout bug, so it is logged and the
 * first item wins.
 */
function indexItemsByKey(items: CellGridItem[]): Map<string, CellGridItem> {
	const byKey = new Map<string, CellGridItem>();
	for (const item of items) {
		const key = item.getKey();
		if (!key) continue;
		if (byKey.has(key)) {
			Log.warning(
				`CellGrid: duplicate item key '${key}'. The first item declaring it wins for parentKey resolution; the later one cannot be named as a parent.`,
				undefined,
				LOG_COMPONENT,
			);
			continue;
		}
		byKey.set(key, item);
	}
	return byKey;
}

/**
 * Whether `candidate` already sits below `item`, which would make
 * `item` its own ancestor. Walks the raw keys rather than the resolved
 * index, because the index is what this call decides. `seen` stops a
 * cycle further up the chain, whose own members are broken when they
 * are resolved in turn.
 */
function isNestDescendant(
	candidate: CellGridItem,
	item: CellGridItem,
	byKey: Map<string, CellGridItem>,
): boolean {
	const seen = new Set<CellGridItem>();
	let current: CellGridItem | null = candidate;
	while (current && !seen.has(current)) {
		if (current === item) return true;
		seen.add(current);
		current = byKey.get(current.getParentKey()) ?? null;
	}
	return false;
}

/**
 * The container an item resolves to, or `null` for the root frame.
 *
 * Empty, the grid's own key, and a key naming no sibling all mean
 * root. A key resolving to the item itself, a descendant cycle, or an
 * atomic item is logged and placed in the root frame rather than thrown.
 */
function resolveNestParent(
	item: CellGridItem,
	rootKey: string,
	byKey: Map<string, CellGridItem>,
): CellGridItem | null {
	const parentKey = item.getParentKey();
	if (!parentKey || parentKey === rootKey) return null;
	const parent = byKey.get(parentKey) ?? null;
	if (!parent) return null;
	if (parent === item) {
		Log.warning(
			`CellGrid: item '${item.getKey()}' names itself as parentKey. Placed in the root frame.`,
			undefined,
			LOG_COMPONENT,
		);
		return null;
	}
	if (isNestDescendant(parent, item, byKey)) {
		Log.warning(
			`CellGrid: parentKey cycle between '${item.getKey()}' and '${parent.getKey()}'. '${item.getKey()}' is placed in the root frame.`,
			undefined,
			LOG_COMPONENT,
		);
		return null;
	}
	if (!parent.isContainer()) {
		Log.warning(
			`CellGrid: item '${item.getKey()}' names atomic item '${parent.getKey()}' as parentKey. Placed in the root frame.`,
			undefined,
			LOG_COMPONENT,
		);
		return null;
	}
	return parent;
}

/**
 * Resolves every item's `parentKey` against the grid's own key
 * index, then buckets the visible items into root-frame items and
 * per-container child lists. One pass per invalidation, so resolution
 * is a map lookup at every call site instead of a scan.
 *
 * @internal
 */
export function buildNestIndex(items: CellGridItem[], rootKey: string): NestIndex {
	const byKey = indexItemsByKey(items);
	const parentOf = new Map<CellGridItem, CellGridItem | null>();
	for (const item of items) parentOf.set(item, resolveNestParent(item, rootKey, byKey));

	const childrenOf = new Map<CellGridItem, CellGridItem[]>();
	const roots: CellGridItem[] = [];
	for (const item of items) {
		if (!item.getVisible()) continue;
		const parent = parentOf.get(item) ?? null;
		if (!parent) {
			roots.push(item);
			continue;
		}
		const siblings = childrenOf.get(parent);
		if (siblings) siblings.push(item);
		else childrenOf.set(parent, [item]);
	}
	return { parentOf, childrenOf, roots };
}

/**
 * Whether `draggedItem` cannot legally be nested inside `targetParent`:
 * non-container target, keyless container, self-drop, or ancestor-into-descendant
 * cycle.
 *
 * @internal
 */
export function rejectsNest(draggedItem: CellGridItem, targetParent: CellGridItem | null): boolean {
	if (targetParent === null) return false;
	if (!targetParent.isContainer()) return true;
	if (!targetParent.getKey()) return true;
	if (targetParent === draggedItem) return true;
	return targetParent.getAncestorItems().includes(draggedItem);
}
