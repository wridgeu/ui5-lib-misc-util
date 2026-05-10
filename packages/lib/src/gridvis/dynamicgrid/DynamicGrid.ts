import Control from "sap/ui/core/Control";
import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";

import NoNavigationItemDelegate from "../NoNavigationItemDelegate";
import DynamicGridItem from "./DynamicGridItem";
import DynamicGridRenderer from "./DynamicGridRenderer";
import { calculateLayout, type EngineRect } from "./GridEngine";

/**
 * Augmentation for the `isMarked` / `setMarked` runtime extensions UI5
 * adds to jQuery events for the cooperative tap-marking protocol.
 */
type MarkedEvent = {
	isMarked?(key?: string): boolean;
	setMarked?(key?: string): void;
};

/**
 * DynamicGrid: adaptive-track-redistribution grid for non-uniform layouts.
 *
 * Renders a collection of {@link ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem DynamicGridItem}
 * cells on a row/column coordinate system. When cells are absent, their space
 * is redistributed to remaining cells according to each item's `fillDirection`
 * and `fillScope` hints. See the {@link module:ui5/misc/util/gridvis/dynamicgrid/GridEngine GridEngine}
 * module header for the algorithm walkthrough.
 *
 * @namespace ui5.misc.util.gridvis.dynamicgrid
 * @since 0.1.0
 */
export default class DynamicGrid extends Control {
	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/** Maximum number of columns in the grid coordinate space. */
			maxCols: { type: "int", group: "Data", defaultValue: 5 },
			/** Maximum number of rows in the grid coordinate space. */
			maxRows: { type: "int", group: "Data", defaultValue: 5 },
			/** Gap between grid cells in pixels. Applied by the renderer as a calc() inset on each cell's position. */
			gap: { type: "int", group: "Appearance", defaultValue: 3 },
			/** Overall control width (CSS size). */
			width: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "100%" },
			/** Overall control height (CSS size). */
			height: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "100%" },
			/**
			 * Whether to render interactive placeholders for uncovered grid positions.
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
			/** Additional CSS class appended to each placeholder element. */
			placeholderClass: { type: "string", group: "Appearance", defaultValue: "" },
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
			items: {
				type: "ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem",
				multiple: true,
				singularName: "item",
			},
		},
		defaultAggregation: "items",
		events: {
			/** Fired when a `DynamicGridItem` cell is activated via click or keyboard. */
			itemPress: {
				parameters: {
					item: { type: "ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem" },
					browserEvent: { type: "object" },
				},
			},
			/** Fired when a placeholder cell is activated via click or keyboard. */
			placeholderPress: {
				parameters: {
					gridX: { type: "int" },
					gridY: { type: "int" },
					browserEvent: { type: "object" },
				},
			},
		},
	};

	static readonly renderer = DynamicGridRenderer;

	// `NoNavigationItemDelegate` keeps `ItemNavigation`'s inherited
	// `onfocusin` roving-tabindex contract while no-oping its arrow-key
	// movement so this control's coord-driven `_navigateSpatial` stays
	// authoritative. Mirrors the Tote pattern: ItemNavigation's grid-mode
	// arrow logic ignores `spanX>1`/`spanY>1` items and miscounts steps,
	// so it cannot be reused for non-uniform layouts.
	private _itemNavigation: NoNavigationItemDelegate | undefined = undefined;
	private _focusedCellKey: string = "";
	private _lastLayoutCache: EngineRect[] = [];
	// Lazily computed on first `getOccupiedMap()` call after a layout
	// refresh. Invalidated to `undefined` in `onBeforeRendering` when
	// the layout cache is rebuilt. Avoids the renderer re-walking
	// `_lastLayoutCache` on every paint.
	private _occupiedCache: ReadonlySet<string> | undefined = undefined;

	onBeforeRendering(): void {
		const items = this.getItems();
		const engineItems = items.map((i) => i.toEngineItem());
		this._lastLayoutCache = calculateLayout(engineItems, this.getMaxCols(), this.getMaxRows());
		this._occupiedCache = undefined;
	}

	/**
	 * The cached engine output for the current render, in input (aggregation)
	 * order. Each entry's `item` is reference-equal to the corresponding
	 * `DynamicGridItem.toEngineItem()` value; `layout` is `null` for
	 * Phase-0-rejected items, for every absent item (see `redistributed`), and
	 * for present items that could not be placed.
	 *
	 * Note: `EngineRect.item.spanX` and `EngineRect.item.spanY` reflect the
	 * Phase-0 clamped span (clipped to the grid remainder), not the value the
	 * owning `DynamicGridItem` was authored with. To recover the declared
	 * span, read `(rect.item.ref as DynamicGridItem).getSpanX()` /
	 * `.getSpanY()`. The mutation is intentional and documented on
	 * `calculateLayout`.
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

		if (!this._itemNavigation) {
			// @ts-expect-error: DOM refs are wired below before any focus event reaches the delegate.
			this._itemNavigation = new NoNavigationItemDelegate(null, []);
			this._itemNavigation.setCycling(false);
			this.addEventDelegate(this._itemNavigation);
		}
		// Zero tabindex on every cell first; exactly one cell is promoted
		// below to drive roving focus.
		cells.forEach((el) => el.setAttribute("tabindex", "-1"));
		const stillPresent = this._focusedCellKey
			? cells.find((el) => this._cellKey(el) === this._focusedCellKey)
			: null;
		const target = stillPresent ?? cells[0];
		// Pre-seed iFocusedIndex with the promoted cell: at -1 the delegate
		// never demotes the previous tab stop when focus moves by click,
		// Tab or `focus()`, leaving two cells with tabindex=0.
		(this._itemNavigation as unknown as { iFocusedIndex: number }).iFocusedIndex =
			cells.indexOf(target);
		this._itemNavigation.setRootDomRef(root);
		this._itemNavigation.setItemDomRefs(cells);

		if (cells.length === 0) return;
		target.setAttribute("tabindex", "0");
		this._focusedCellKey = this._cellKey(target);
	}

	exit(): void {
		if (this._itemNavigation) {
			this.removeEventDelegate(this._itemNavigation);
			this._itemNavigation.destroy();
			this._itemNavigation = undefined;
		}
		super.exit();
	}

	/**
	 * Records the cell that receives focus by any route (click, Tab,
	 * `focus()`, nested content) so the next render keeps it as the tab stop.
	 */
	onfocusin(oEvent: jQuery.Event): void {
		const cell = (oEvent.target as HTMLElement).closest<HTMLElement>(
			"[data-grid-key], [data-grid-placeholder-key]",
		);
		if (cell) this._focusedCellKey = this._cellKey(cell);
	}

	/** Returns the keyboard-nav delegate instance (exposed for testing). */
	getItemNavigation(): NoNavigationItemDelegate | undefined {
		return this._itemNavigation;
	}

	/**
	 * UI5 focus-persistence hook. Snapshots which placeholder has focus so
	 * `applyFocusInfo` can restore it after a re-render. Item cells carry the
	 * DynamicGridItem's id and restore through its default Element focus info.
	 */
	getFocusInfo(): object {
		const base = super.getFocusInfo();
		const active = document.activeElement;
		const root = this.getDomRef();
		if (!active || !root || !root.contains(active)) return base;
		const ph = active.closest<HTMLElement>("[data-grid-placeholder-key]");
		if (ph) return { ...base, placeholderKey: ph.getAttribute("data-grid-placeholder-key") };
		return base;
	}

	applyFocusInfo(info: { preventScroll?: boolean; placeholderKey?: unknown }): this {
		const root = this.getDomRef();
		const placeholderKey = info.placeholderKey;
		if (root && typeof placeholderKey === "string") {
			const target = root.querySelector<HTMLElement>(
				`[data-grid-placeholder-key="${placeholderKey}"]`,
			);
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
	 * matching the cooperative protocol used by `sap.m.ListItemBase` and the
	 * sibling Tablar / Tote controls.
	 */
	ontap(oEvent: jQuery.Event & MarkedEvent): void {
		if (oEvent.isMarked?.()) return;
		this._dispatchActivation(oEvent);
	}

	onsapenter(oEvent: jQuery.Event & MarkedEvent): void {
		if (oEvent.isMarked?.()) return;
		this._dispatchActivation(oEvent);
	}

	onsapspace(oEvent: jQuery.Event & MarkedEvent): void {
		if (oEvent.isMarked?.() || this._isFromNestedContent(oEvent)) return;
		// Suppress page-scroll default before firing activation.
		oEvent.preventDefault();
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
	 * rather than from the cell itself. Such keys (typing a space, moving
	 * the caret) belong to the nested control.
	 */
	private _isFromNestedContent(oEvent: jQuery.Event): boolean {
		const target = oEvent.target as HTMLElement;
		const cell = target.closest("[data-grid-key], [data-grid-placeholder-key]");
		return !!cell && cell !== target;
	}

	private _dispatchActivation(oEvent: jQuery.Event | Event): void {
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
			this.fireItemPress({
				item: nearest,
				browserEvent: oEvent,
			});
			return;
		}

		// Placeholder activation: ownership check via the grid's own DOM
		// subtree. Placeholders are pure DOM (no UI5 Element backing), so
		// `Element.closestTo` would walk past them to the grid root.
		const phEl = target.closest<HTMLElement>("[data-grid-placeholder-key]");
		const root = this.getDomRef();
		if (phEl && root && root.contains(phEl)) {
			const key = phEl.getAttribute("data-grid-placeholder-key")!;
			const [gxStr, gyStr] = key.split("-");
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
	private _cellRect(
		el: HTMLElement,
	): { x: number; y: number; spanX: number; spanY: number } | null {
		const key =
			el.getAttribute("data-grid-key") ?? el.getAttribute("data-grid-placeholder-key");
		if (!key) return null;
		const [xStr, yStr] = key.split("-");
		const x = Number(xStr);
		const y = Number(yStr);
		if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
		const spanX = Number(el.getAttribute("data-grid-span-x") ?? "1") || 1;
		const spanY = Number(el.getAttribute("data-grid-span-y") ?? "1") || 1;
		return { x, y, spanX, spanY };
	}

	private _cellKey(el: HTMLElement): string {
		return (
			el.getAttribute("data-grid-key") ?? el.getAttribute("data-grid-placeholder-key") ?? ""
		);
	}

	/**
	 * Row-major reading order: top-to-bottom by `gridY`, then left-to-right
	 * by `gridX`. Used to enumerate cells once per render and to derive
	 * Home/End targets within the focused cell's row range.
	 */
	private _collectFocusableCells(root: HTMLElement): HTMLElement[] {
		const cells = Array.from(
			root.querySelectorAll<HTMLElement>("[data-grid-key], [data-grid-placeholder-key]"),
		);
		cells.sort((a, b) => {
			const ra = this._cellRect(a);
			const rb = this._cellRect(b);
			if (!ra || !rb) return 0;
			if (ra.y !== rb.y) return ra.y - rb.y;
			return ra.x - rb.x;
		});
		return cells;
	}

	private _findFocusedCell(): HTMLElement | null {
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return null;
		const active = document.activeElement as HTMLElement | null;
		if (active && root.contains(active)) {
			const cell = active.closest<HTMLElement>(
				"[data-grid-key], [data-grid-placeholder-key]",
			);
			if (cell && root.contains(cell)) return cell;
		}
		if (this._focusedCellKey) {
			const byKey = root.querySelector<HTMLElement>(
				`[data-grid-key="${this._focusedCellKey}"], [data-grid-placeholder-key="${this._focusedCellKey}"]`,
			);
			if (byKey) return byKey;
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
		const candidates = cells
			.filter((el) => el !== current)
			.map((el) => ({ el, rect: this._cellRect(el) }))
			.filter(
				(
					c,
				): c is {
					el: HTMLElement;
					rect: NonNullable<ReturnType<DynamicGrid["_cellRect"]>>;
				} => c.rect !== null,
			);

		const rowOverlap = (a: { y: number; spanY: number }, b: { y: number; spanY: number }) =>
			a.y < b.y + b.spanY && b.y < a.y + a.spanY;
		const colOverlap = (a: { x: number; spanX: number }, b: { x: number; spanX: number }) =>
			a.x < b.x + b.spanX && b.x < a.x + a.spanX;

		let filtered: typeof candidates;
		if (direction === "right") {
			filtered = candidates.filter(
				(c) =>
					c.rect.x >= currentRect.x + currentRect.spanX &&
					rowOverlap(c.rect, currentRect),
			);
			filtered.sort((a, b) => a.rect.x - b.rect.x || a.rect.y - b.rect.y);
		} else if (direction === "left") {
			filtered = candidates.filter(
				(c) => c.rect.x + c.rect.spanX <= currentRect.x && rowOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					b.rect.x + b.rect.spanX - (a.rect.x + a.rect.spanX) || a.rect.y - b.rect.y,
			);
		} else if (direction === "down") {
			filtered = candidates.filter(
				(c) =>
					c.rect.y >= currentRect.y + currentRect.spanY &&
					colOverlap(c.rect, currentRect),
			);
			filtered.sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x);
		} else {
			filtered = candidates.filter(
				(c) => c.rect.y + c.rect.spanY <= currentRect.y && colOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					b.rect.y + b.rect.spanY - (a.rect.y + a.rect.spanY) || a.rect.x - b.rect.x,
			);
		}

		const target = filtered[0];
		if (!target) return;
		this._focusCell(target.el, cells);
	}

	// Bind to the literal directional pseudo-events (`onsapleft` / `onsapright`
	// / `onsapup` / `onsapdown`) rather than the logical `onsapnext` /
	// `onsapprevious`. The logical events flip Left and Right under RTL so
	// "next" means visual-left in RTL; the spatial nav model here works in
	// visual coordinates, so the literal-direction events keep the mapping
	// unambiguous regardless of text direction.
	onsapright(event: jQuery.Event): void {
		this._handleDirectionalKey(event, "right");
	}

	onsapleft(event: jQuery.Event): void {
		this._handleDirectionalKey(event, "left");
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
		if (this._isFromNestedContent(event)) return;
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return;
		const current = this._findFocusedCell();
		if (!current) return;
		const currentRect = this._cellRect(current);
		if (!currentRect) return;
		event.preventDefault();
		const cells = this._collectFocusableCells(root);
		const rowMates = cells
			.map((el) => ({ el, rect: this._cellRect(el) }))
			.filter(
				(
					c,
				): c is {
					el: HTMLElement;
					rect: NonNullable<ReturnType<DynamicGrid["_cellRect"]>>;
				} =>
					c.rect !== null &&
					c.rect.y < currentRect.y + currentRect.spanY &&
					currentRect.y < c.rect.y + c.rect.spanY,
			);
		if (rowMates.length === 0) return;
		rowMates.sort((a, b) => a.rect.x - b.rect.x);
		this._focusCell(rowMates[0].el, cells);
	}

	onsapend(event: jQuery.Event): void {
		if (this._isFromNestedContent(event)) return;
		const root = this.getDomRef() as HTMLElement | null;
		if (!root) return;
		const current = this._findFocusedCell();
		if (!current) return;
		const currentRect = this._cellRect(current);
		if (!currentRect) return;
		event.preventDefault();
		const cells = this._collectFocusableCells(root);
		const rowMates = cells
			.map((el) => ({ el, rect: this._cellRect(el) }))
			.filter(
				(
					c,
				): c is {
					el: HTMLElement;
					rect: NonNullable<ReturnType<DynamicGrid["_cellRect"]>>;
				} =>
					c.rect !== null &&
					c.rect.y < currentRect.y + currentRect.spanY &&
					currentRect.y < c.rect.y + c.rect.spanY,
			);
		if (rowMates.length === 0) return;
		rowMates.sort((a, b) => b.rect.x + b.rect.spanX - (a.rect.x + a.rect.spanX));
		this._focusCell(rowMates[0].el, cells);
	}
}
