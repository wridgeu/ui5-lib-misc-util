import type FillDirection from "./FillDirection";
import type FillScope from "./FillScope";

/**
 * Input to the engine. `DynamicGridItem.toEngineItem()` produces one of
 * these per element, with `ref` set to the owning element so the renderer
 * can map rects back to UI5 elements after `calculateLayout`.
 *
 * Only `gridX` and `gridY` are required; they identify the cell. Every
 * other field is honestly optional because the engine defaults them at
 * Phase 0:
 *
 * - `spanX` / `spanY` default to `1` (single-cell footprint)
 * - `present` defaults to `true`
 * - `fillDirection` defaults to `"Row"` (only consulted for absent items)
 * - `fillScope` defaults to `"All"`
 *
 * The control's `toEngineItem()` always provides every field explicitly.
 * Direct callers (snapshot tests, fuzz, downstream consumers) can omit any
 * non-position field and rely on the documented defaults.
 */
export interface EngineItem {
	/** 1-based column. Required; out-of-range values cause the engine to drop the item with a warning. */
	gridX: number;
	/** 1-based row. Required; out-of-range values cause the engine to drop the item with a warning. */
	gridY: number;
	/** Column span (>= 1). Defaults to `1`. The engine clamps to the grid remainder. */
	spanX?: number;
	/** Row span (>= 1). Defaults to `1`. The engine clamps to the grid remainder. */
	spanY?: number;
	/** Whether the cell is visible. Defaults to `true`. Absent cells become gaps. */
	present?: boolean;
	/** Redistribution axis for absent cells. Defaults to `"Row"`. */
	fillDirection?: FillDirection;
	/** Redistribution scope for absent cells. Defaults to `"All"`. */
	fillScope?: FillScope;
	/** Opaque passthrough. The engine ignores it; the renderer uses it to round-trip back to the owning UI5 element. */
	ref?: unknown;
}

/** Percentage-based rect. All values in `[0, 100]`. */
export interface EngineLayout {
	left: number;
	top: number;
	width: number;
	height: number;
}

/**
 * Engine output. `item` is reference-equal to the corresponding input
 * item. `layout` is `null` for invalid items, for every absent item
 * (regardless of whether the gap was absorbed), and for present items
 * that could not be placed. `redistributed` is meaningful only for
 * absent items: `true` iff the gap's space was fully absorbed by
 * neighboring cells.
 */
export interface EngineRect {
	item: EngineItem;
	layout: EngineLayout | null;
	redistributed: boolean;
}
