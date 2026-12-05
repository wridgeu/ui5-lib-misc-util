import Localization from "sap/base/i18n/Localization";
import Log from "sap/base/Log";
import Control from "sap/ui/core/Control";
import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";
import type { FocusInfo } from "sap/ui/core/library";
import { syncSelectedKeyDom, type MarkedEvent } from "../GridDomUtils";

import DynamicGridItem from "./DynamicGridItem";
import DynamicGridRenderer from "./DynamicGridRenderer";
import { calculateLayout, type EngineRect } from "./GridEngine";

type CellRect = { x: number; y: number; spanX: number; spanY: number };

// Slack above DynamicGridRenderer's .toFixed(4) quantization (1e-4) + IEEE-754 ULP.
const COORD_EPS = 1e-3;

/**
 * DynamicGrid: adaptive-track-redistribution grid for non-uniform layouts.
 *
 * Renders a collection of {@link ui5.misc.util.spatial.dynamicgrid.DynamicGridItem DynamicGridItem}
 * cells on a row/column coordinate system. When cells are absent, their space
 * is redistributed to remaining cells according to each item's `fillDirection`
 * and `fillScope` hints. See the {@link module:ui5/misc/util/spatial/dynamicgrid/GridEngine GridEngine}
 * module header for the algorithm walkthrough.
 *
 * @namespace ui5.misc.util.spatial.dynamicgrid
 * @since 0.1.0
 */
export default class DynamicGrid extends Control {
	/**
	 * Constructs a new DynamicGrid. Delegates to `sap.ui.core.Control`; use the
	 * {@link $DynamicGridSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $DynamicGridSettings);
	constructor(id?: string, settings?: $DynamicGridSettings);
	constructor(id?: string, settings?: $DynamicGridSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * Maximum number of columns in the grid coordinate space. Must be a
			 * positive integer with `maxCols * maxRows <= 10_000` (`MAX_GRID_CELLS`);
			 * invalid or oversized grids skip layout with a `sap/base/Log` warning.
			 */
			maxCols: { type: "int", group: "Data", defaultValue: 5 },
			/**
			 * Maximum number of rows in the grid coordinate space. Must be a
			 * positive integer with `maxCols * maxRows <= 10_000` (`MAX_GRID_CELLS`);
			 * invalid or oversized grids skip layout with a `sap/base/Log` warning.
			 */
			maxRows: { type: "int", group: "Data", defaultValue: 5 },
			/**
			 * Per-cell inset in pixels (clamped to `>= 0` with a console warning).
			 * Applied by the renderer as a `calc()` inset on all four sides of each
			 * cell, producing `2 * gap` pixels of visual spacing between adjacent
			 * cells and `gap` pixels along the outer grid edges.
			 */
			gap: { type: "int", group: "Appearance", defaultValue: 3 },
			/** Overall control width (CSS size). */
			width: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "100%" },
			/**
			 * Overall control height (CSS size). Because cells are
			 * absolutely positioned inside the grid box, the default `"100%"`
			 * collapses to `0px` inside an auto-height container unless an
			 * ancestor establishes an explicit height or `height` is set to a
			 * fixed CSS length (e.g. `"20rem"`).
			 */
			height: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "100%" },
			/**
			 * Whether to render interactive placeholders for uncovered grid positions.
			 * Note that omitted cells in a populated row are implicitly absorbed
			 * by row-fill redistribution (producing no placeholder unless an
			 * explicit `present="false"` item with `fillDirection="None"` holds
			 * the hole open).
			 *
			 * Performance note. Each placeholder is an absolute-positioned
			 * `<div>` with role/aria attributes. Total DOM nodes equal
			 * `maxCols * maxRows - covered`. For grids beyond ~100 cells
			 * consider setting `showPlaceholders: false`. With placeholders
			 * disabled, empty cells produce no DOM and are not focusable;
			 * spatial navigation only traverses item cells. Re-enable
			 * placeholders if empty-cell focus or `placeholderPress` is
			 * required.
			 */
			showPlaceholders: { type: "boolean", group: "Appearance", defaultValue: true },
			/**
			 * Additional CSS class appended to each placeholder element.
			 * Only effective when `showPlaceholders` is `true`.
			 */
			placeholderClass: { type: "string", group: "Appearance", defaultValue: "" },
			/**
			 * Key of the currently highlighted/selected item (matches
			 * `DynamicGridItem.key`, or `"{gridX}-{gridY}"` when `key` is empty).
			 * Controlled-only: `itemPress` does not update `selectedKey`
			 * automatically. Updates the DOM in place without re-rendering the
			 * grid. Avoid setting `DynamicGridItem.state="selected"`, which
			 * collides with the `ui5MiscUtilDynamicGridCell--selected` class
			 * managed by this property.
			 */
			selectedKey: { type: "string", group: "Data", defaultValue: "" },
		},
		associations: {
			/**
			 * Controls whose text is used as the accessible name for the grid root
			 * (emitted as `aria-labelledby`). The base accessibility surface comes
			 * from the control's standard `tooltip`; this association adds explicit
			 * label associations the way other UI5 controls do.
			 */
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
		},
		aggregations: {
			/** Items displayed in the grid (default aggregation). */
			items: {
				type: "ui5.misc.util.spatial.dynamicgrid.DynamicGridItem",
				multiple: true,
				singularName: "item",
			},
		},
		defaultAggregation: "items",
		events: {
			/**
			 * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
			 * Does not mutate `selectedKey` automatically (`selectedKey` is controlled-only).
			 */
			itemPress: {
				parameters: {
					/** The activated grid item. */
					item: { type: "ui5.misc.util.spatial.dynamicgrid.DynamicGridItem" },
					/** The UI5 `jQuery.Event` that triggered the activation (access `.originalEvent` for the native event). */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired when a placeholder cell is activated via click or keyboard.
			 * Only fires when `showPlaceholders` is `true`.
			 */
			placeholderPress: {
				parameters: {
					/** 1-based column of the activated placeholder cell. */
					gridX: { type: "int" },
					/** 1-based row of the activated placeholder cell. */
					gridY: { type: "int" },
					/** The UI5 `jQuery.Event` that triggered the activation (access `.originalEvent` for the native event). */
					browserEvent: { type: "object" },
				},
			},
		},
	};

	static readonly renderer: Partial<typeof DynamicGridRenderer> = DynamicGridRenderer;

	private _focusedCellKey: string = "";
	private _lastLayoutCache: EngineRect[] = [];
	// Built lazily by `getOccupiedMap()`; reset in `onBeforeRendering`.
	private _occupiedCache: ReadonlySet<string> | undefined = undefined;
	private _lastCollectedRects: Map<HTMLElement, CellRect> = new Map();

	public setGap(value: number): this {
		if (value != null && value < 0) {
			Log.warning(
				`DynamicGrid: 'gap' value ${value} is below 0. Clamping to 0.`,
				undefined,
				"ui5.misc.util.spatial.dynamicgrid.DynamicGrid",
			);
			return this.setProperty("gap", 0);
		}
		return this.setProperty("gap", value);
	}

	/**
	 * Updates `selectedKey` in place without invalidating the control.
	 * Toggles `.ui5MiscUtilDynamicGridCell--selected` and `aria-current="true"`
	 * on matching item cells directly so pick-by-light or scan highlights avoid
	 * a full grid re-render.
	 */
	public setSelectedKey(selectedKey: string): this {
		const nextValue = selectedKey ?? "";
		const previousValue = this.getSelectedKey();
		if (previousValue === nextValue) return this;
		this.setProperty("selectedKey", nextValue, true);
		if (!this.getDomRef()) return this;
		syncSelectedKeyDom(
			this.getItems(),
			previousValue,
			nextValue,
			"ui5MiscUtilDynamicGridCell--selected",
		);
		return this;
	}

	onBeforeRendering(): void {
		const items = this.getItems();
		const engineItems = items.map((i) => i.toEngineItem());
		this._lastLayoutCache = calculateLayout(engineItems, this.getMaxCols(), this.getMaxRows());
		this._occupiedCache = undefined;
		this._lastCollectedRects.clear();
	}

	override exit(): void {
		this._lastCollectedRects.clear();
		this._occupiedCache = undefined;
		this._lastLayoutCache = [];
		super.exit();
	}

	/**
	 * The cached engine output for the current render, in input (aggregation)
	 * order. Each entry's `item` is reference-equal to the corresponding
	 * `DynamicGridItem.toEngineItem()` value; `layout` is `null` for
	 * Phase-0-rejected items, for every absent item (see `redistributed`), and
	 * for present items that could not be placed.
	 *
	 * `EngineRect.item.spanX` / `spanY` carry the Phase-0 clamped span, not the
	 * authored one; read `(rect.item.ref as DynamicGridItem).getSpanX()` for that.
	 *
	 * Stable read surface for renderers (default and consumer subclasses).
	 *
	 * @internal Renderer-facing helper; not part of the consumer API.
	 */
	getCalculatedLayout(): readonly EngineRect[] {
		return this._lastLayoutCache;
	}

	/**
	 * Set of `"<gridX>-<gridY>"` keys for grid positions that should NOT
	 * receive a placeholder, because either:
	 *   - a present item's positioned layout overlaps it (including space
	 *     the item absorbed from absent or undeclared neighbours), or
	 *   - an absent item declared redistribution at that position (the
	 *     surrounding cells absorb the space).
	 *
	 * Render-pass-scoped: computed on first call after each layout refresh
	 * and cached for the remainder of the render pass. The cache is
	 * invalidated in `onBeforeRendering` when the layout is recomputed, so
	 * calls outside a render pass return whatever was cached at the end of
	 * the last render: intended for renderer / `onAfterRendering`
	 * consumption only. External callers should treat the return value as
	 * stable only for the lifetime of the current render.
	 *
	 * @internal Renderer-facing helper; not part of the consumer API.
	 */
	getOccupiedMap(): ReadonlySet<string> {
		if (this._occupiedCache) return this._occupiedCache;
		const covered = new Set<string>();
		const maxCols = this.getMaxCols();
		const maxRows = this.getMaxRows();
		const colW = 100 / maxCols;
		const rowH = 100 / maxRows;
		const eps = 1e-9;
		for (const r of this._lastLayoutCache) {
			const l = r.layout;
			if (l) {
				// Only present items carry a layout. Snap the rect onto tracks
				// the way GridEngine's column coverage does.
				const x0 = Math.max(1, Math.floor(l.left / colW + eps) + 1);
				const x1 = Math.min(maxCols, Math.ceil((l.left + l.width) / colW - eps));
				const y0 = Math.max(1, Math.floor(l.top / rowH + eps) + 1);
				const y1 = Math.min(maxRows, Math.ceil((l.top + l.height) / rowH - eps));
				for (let x = x0; x <= x1; x++) {
					for (let y = y0; y <= y1; y++) {
						covered.add(`${x}-${y}`);
					}
				}
				continue;
			}
			if (r.item.present !== false || !r.redistributed) continue;
			const x = r.item.gridX;
			const y = r.item.gridY;
			const sx = r.item.spanX ?? 1;
			const sy = r.item.spanY ?? 1;
			for (let dx = 0; dx < sx; dx++) {
				for (let dy = 0; dy < sy; dy++) {
					covered.add(`${x + dx}-${y + dy}`);
				}
			}
		}
		this._occupiedCache = covered;
		return covered;
	}

	onAfterRendering(): void {
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return;

		const cells = this._collectFocusableCells(root);

		// Zero tabindex on every cell first; exactly one cell is promoted
		// below to drive roving focus.
		cells.forEach((el) => el.setAttribute("tabindex", "-1"));
		const stillPresent = this._focusedCellKey
			? cells.find((el) => this._cellKey(el) === this._focusedCellKey)
			: null;
		const target = stillPresent ?? cells[0];
		if (cells.length === 0) return;
		target.setAttribute("tabindex", "0");
		this._focusedCellKey = this._cellKey(target);
	}

	/** The roving tab-stop cell, so `focus()` lands where Tab would. */
	public override getFocusDomRef(): Element | null {
		const stop = '[data-grid-key][tabindex="0"], [data-grid-placeholder-key][tabindex="0"]';
		const cells = this.getDomRef()?.querySelectorAll<HTMLElement>(stop) ?? [];
		return Array.from(cells).find((el) => this._owns(el)) ?? super.getFocusDomRef();
	}

	/** Whether `el` belongs to this grid rather than to a DynamicGrid nested in a cell's content. */
	private _owns(el: Element): boolean {
		return el.closest(".ui5MiscUtilDynamicGrid") === this.getDomRef();
	}

	/**
	 * Makes the cell that receives focus by any route (click, Tab, `focus()`,
	 * nested content) the only tab stop, and records it for the next render.
	 */
	onfocusin(oEvent: jQuery.Event): void {
		const selector = "[data-grid-key], [data-grid-placeholder-key]";
		const root = this.getDomRef();
		// A grid nested in a cell's content bubbles focusin here; its cells are not ours.
		const cell = (oEvent.target as HTMLElement).closest<HTMLElement>(selector);
		if (!cell || !root || !this._owns(cell)) return;
		this._focusedCellKey = this._cellKey(cell);
		for (const el of root.querySelectorAll<HTMLElement>(selector)) {
			if (this._owns(el)) el.setAttribute("tabindex", el === cell ? "0" : "-1");
		}
	}

	/**
	 * UI5 focus-persistence hook. Snapshots which placeholder has focus so
	 * `applyFocusInfo` can restore it after a re-render. Item cells carry the
	 * DynamicGridItem's id and restore through its default Element focus info.
	 */
	getFocusInfo(): FocusInfo & { placeholderKey?: string | null } {
		const base = super.getFocusInfo();
		const active = document.activeElement;
		const root = this.getDomRef();
		if (!active || !root || !root.contains(active)) return base;
		const ph = active.closest<HTMLElement>("[data-grid-placeholder-key]");
		if (ph && this._owns(ph)) {
			return { ...base, placeholderKey: ph.getAttribute("data-grid-placeholder-key") };
		}
		return base;
	}

	applyFocusInfo(info: FocusInfo & { placeholderKey?: unknown }): this {
		const root = this.getDomRef();
		const placeholderKey = info.placeholderKey;
		if (root && typeof placeholderKey === "string") {
			const target = Array.from(
				root.querySelectorAll<HTMLElement>(
					`[data-grid-placeholder-key="${CSS.escape(placeholderKey)}"]`,
				),
			).find((el) => this._owns(el));
			if (target) {
				this._focusedCellKey = placeholderKey;
				target.focus({ preventScroll: info.preventScroll === true });
				return this;
			}
		}
		return super.applyFocusInfo(info);
	}

	/**
	 * Handle the UI5 `tap` pseudo-event (mouse + touch unified). Listening on
	 * `tap` (not raw `click`) lets nested interactive controls suppress
	 * activation by calling `oEvent.setMarked()` inside their own `ontap`,
	 * the same mark `sap.m.ListItemBase` and the sibling BasicCellGrid /
	 * CompartmentGrid controls check.
	 */
	ontap(oEvent: jQuery.Event & MarkedEvent): void {
		if (oEvent.isMarked?.()) return;
		if ((window.getSelection()?.toString().length ?? 0) > 0) return;
		this._dispatchActivation(oEvent);
	}

	onsapenter(oEvent: jQuery.Event & MarkedEvent): void {
		if (oEvent.isMarked?.() || this._isFromNestedContent(oEvent)) return;
		this._dispatchActivation(oEvent);
	}

	onsapspace(oEvent: jQuery.Event & MarkedEvent): void {
		if (oEvent.isMarked?.() || this._isFromNestedContent(oEvent)) return;
		// Suppress page-scroll default before firing activation.
		oEvent.preventDefault();
		if ((oEvent.originalEvent as KeyboardEvent | undefined)?.repeat) return;
		this._dispatchActivation(oEvent);
	}

	// Shift/Ctrl/Alt+Enter and +Space activate too, so consumers can read the
	// modifier from `browserEvent` (e.g. Shift for multi-select), as with tap.
	onsapentermodifiers(oEvent: jQuery.Event & MarkedEvent): void {
		this.onsapenter(oEvent);
	}

	onsapspacemodifiers(oEvent: jQuery.Event & MarkedEvent): void {
		this.onsapspace(oEvent);
	}

	/**
	 * Whether a keyboard event comes from a control nested inside a cell
	 * rather than from the cell itself, including a cell of a nested
	 * DynamicGrid. Such keys (typing a space, moving the caret) belong to
	 * the nested control.
	 */
	private _isFromNestedContent(oEvent: jQuery.Event): boolean {
		const target = oEvent.target as HTMLElement;
		const cell = target.closest("[data-grid-key], [data-grid-placeholder-key]");
		return !!cell && (cell !== target || !this._owns(cell));
	}

	private _dispatchActivation(oEvent: jQuery.Event & MarkedEvent): void {
		const target = oEvent.target as Element | null;
		if (!target) return;

		// Item activation: resolve the DynamicGridItem from its cell DOM, so a
		// tap on non-focusable content (label spans, sap.m.Text) activates the
		// cell. Nested focusable controls (inputs, buttons, links) keep the
		// event to themselves.
		const cell = target.closest<HTMLElement>("[data-grid-key]");
		const focusable = target.closest("input, textarea, select, button, a[href], [tabindex]");
		const nearest = cell && focusable === cell ? UI5Element.closestTo(cell) : undefined;
		if (nearest instanceof DynamicGridItem && nearest.getParent() === this) {
			oEvent.setMarked?.();
			this.fireItemPress({
				item: nearest,
				browserEvent: oEvent,
			});
			return;
		}

		// Placeholder activation: ownership check via the nearest grid root.
		// Placeholders are pure DOM (no UI5 Element backing), so
		// `Element.closestTo` would walk past them to the grid root.
		const phEl = target.closest<HTMLElement>("[data-grid-placeholder-key]");
		if (phEl && this._owns(phEl)) {
			const key = phEl.getAttribute("data-grid-placeholder-key")!;
			const [gxStr, gyStr] = key.split("-");
			oEvent.setMarked?.();
			this.firePlaceholderPress({
				gridX: Number(gxStr),
				gridY: Number(gyStr),
				browserEvent: oEvent,
			});
		}
	}

	// ------------------------------------------------------------------
	// Coord-driven spatial navigation
	// ------------------------------------------------------------------

	/** Visual rectangle (1-based, inclusive top-left) of a focusable cell. */
	private _cellRect(el: HTMLElement): CellRect | null {
		const key = el.getAttribute("data-grid-key") ?? el.getAttribute("data-grid-placeholder-key");
		if (!key) return null;
		const [xStr, yStr] = key.split("-");
		const layoutXAttr = el.getAttribute("data-grid-layout-x");
		const layoutYAttr = el.getAttribute("data-grid-layout-y");
		const x = Number(layoutXAttr ?? xStr);
		const y = Number(layoutYAttr ?? yStr);
		if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
		const spanX = Number(el.getAttribute("data-grid-span-x") ?? "1") || 1;
		const spanY = Number(el.getAttribute("data-grid-span-y") ?? "1") || 1;
		return { x, y, spanX, spanY };
	}

	private _cellKey(el: HTMLElement): string {
		return el.getAttribute("data-grid-key") ?? el.getAttribute("data-grid-placeholder-key") ?? "";
	}

	/**
	 * Row-major reading order: top-to-bottom by `gridY`, then left-to-right
	 * by `gridX`. Pre-parses each cell's rect once before sorting so the
	 * comparator never re-reads DOM attributes in `O(N log N)`, and caches
	 * the parsed rects in `_lastCollectedRects` for immediate reuse by
	 * `_navigateSpatial` / `_focusRowEdge`.
	 */
	private _collectFocusableCells(root: HTMLElement): HTMLElement[] {
		const entries = Array.from(
			root.querySelectorAll<HTMLElement>("[data-grid-key], [data-grid-placeholder-key]"),
		)
			.filter((el) => this._owns(el))
			.map((el) => ({ el, rect: this._cellRect(el) }));
		entries.sort((a, b) => {
			if (!a.rect || !b.rect) return 0;
			if (a.rect.y !== b.rect.y) return a.rect.y - b.rect.y;
			return a.rect.x - b.rect.x;
		});
		const rectMap = new Map<HTMLElement, CellRect>();
		const cells: HTMLElement[] = [];
		for (const entry of entries) {
			cells.push(entry.el);
			if (entry.rect) rectMap.set(entry.el, entry.rect);
		}
		this._lastCollectedRects = rectMap;
		return cells;
	}

	private _findFocusedCell(): HTMLElement | null {
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return null;
		const active = document.activeElement as HTMLElement | null;
		if (active && root.contains(active)) {
			const cell = active.closest<HTMLElement>("[data-grid-key], [data-grid-placeholder-key]");
			if (cell && this._owns(cell)) return cell;
		}
		if (this._focusedCellKey) {
			const escaped = CSS.escape(this._focusedCellKey);
			const byKey = root.querySelectorAll<HTMLElement>(
				`[data-grid-key="${escaped}"], [data-grid-placeholder-key="${escaped}"]`,
			);
			const own = Array.from(byKey).find((el) => this._owns(el));
			if (own) return own;
		}
		return null;
	}

	private _focusCell(el: HTMLElement, cells: HTMLElement[]): void {
		cells.forEach((c) => c.setAttribute("tabindex", "-1"));
		el.setAttribute("tabindex", "0");
		this._focusedCellKey = this._cellKey(el);
		el.focus();
	}

	private _navigateSpatial(
		current: HTMLElement,
		direction: "up" | "down" | "left" | "right",
	): void {
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return;
		const currentRect = this._cellRect(current);
		if (!currentRect) return;

		const cells = this._collectFocusableCells(root);
		const candidates: Array<{ el: HTMLElement; rect: CellRect }> = [];
		for (const el of cells) {
			const rect = this._lastCollectedRects.get(el);
			if (el !== current && rect) {
				candidates.push({ el, rect });
			}
		}

		const rowOverlap = (a: { y: number; spanY: number }, b: { y: number; spanY: number }) =>
			a.y < b.y + b.spanY - COORD_EPS && b.y < a.y + a.spanY - COORD_EPS;
		const colOverlap = (a: { x: number; spanX: number }, b: { x: number; spanX: number }) =>
			a.x < b.x + b.spanX - COORD_EPS && b.x < a.x + a.spanX - COORD_EPS;

		let filtered: typeof candidates;
		if (direction === "right") {
			filtered = candidates.filter(
				(c) =>
					c.rect.x >= currentRect.x + currentRect.spanX - COORD_EPS &&
					rowOverlap(c.rect, currentRect),
			);
			filtered.sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y);
		} else if (direction === "left") {
			filtered = candidates.filter(
				(c) =>
					c.rect.x + c.rect.spanX <= currentRect.x + COORD_EPS && rowOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) => b.rect.x + b.rect.spanX - (a.rect.x + a.rect.spanX) || a.rect.y - b.rect.y,
			);
		} else if (direction === "down") {
			filtered = candidates.filter(
				(c) =>
					c.rect.y >= currentRect.y + currentRect.spanY - COORD_EPS &&
					colOverlap(c.rect, currentRect),
			);
			filtered.sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
		} else {
			filtered = candidates.filter(
				(c) =>
					c.rect.y + c.rect.spanY <= currentRect.y + COORD_EPS && colOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) => b.rect.y + b.rect.spanY - (a.rect.y + a.rect.spanY) || a.rect.x - b.rect.x,
			);
		}

		const target = filtered[0];
		if (!target) return;
		this._focusCell(target.el, cells);
	}

	// Literal-direction events flipped under RTL so ArrowRight/ArrowLeft match
	// the visual column order mirrored by CSS `inset-inline-start`.
	onsapright(event: jQuery.Event): void {
		this._handleDirectionalKey(event, Localization.getRTL() ? "left" : "right");
	}

	onsapleft(event: jQuery.Event): void {
		this._handleDirectionalKey(event, Localization.getRTL() ? "right" : "left");
	}

	onsapdown(event: jQuery.Event): void {
		this._handleDirectionalKey(event, "down");
	}

	onsapup(event: jQuery.Event): void {
		this._handleDirectionalKey(event, "up");
	}

	private _handleDirectionalKey(
		event: jQuery.Event,
		direction: "up" | "down" | "left" | "right",
	): void {
		if (this._isFromNestedContent(event)) return;
		const current = this._findFocusedCell();
		if (!current) return;
		event.preventDefault();
		this._navigateSpatial(current, direction);
	}

	onsaphome(event: jQuery.Event): void {
		this._focusRowEdge(event, "start");
	}

	onsapend(event: jQuery.Event): void {
		this._focusRowEdge(event, "end");
	}

	/** Home/End: focus the first or last cell overlapping the focused cell's rows. */
	private _focusRowEdge(event: jQuery.Event, edge: "start" | "end"): void {
		if (this._isFromNestedContent(event)) return;
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return;
		const current = this._findFocusedCell();
		if (!current) return;
		const currentRect = this._cellRect(current);
		if (!currentRect) return;
		event.preventDefault();
		const cells = this._collectFocusableCells(root);
		const rowMates: Array<{ el: HTMLElement; rect: CellRect }> = [];
		for (const el of cells) {
			const rect = this._lastCollectedRects.get(el);
			if (
				rect &&
				rect.y < currentRect.y + currentRect.spanY - COORD_EPS &&
				currentRect.y < rect.y + rect.spanY - COORD_EPS
			) {
				rowMates.push({ el, rect });
			}
		}
		if (rowMates.length === 0) return;
		if (edge === "start") {
			rowMates.sort((a, b) => a.rect.x - b.rect.x);
		} else {
			rowMates.sort((a, b) => b.rect.x + b.rect.spanX - (a.rect.x + a.rect.spanX));
		}
		this._focusCell(rowMates[0].el, cells);
	}
}
