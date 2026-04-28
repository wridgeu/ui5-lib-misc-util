import Control from "sap/ui/core/Control";
import type { MetadataOptions } from "sap/ui/base/ManagedObject";
import UI5Element from "sap/ui/core/Element";
import ItemNavigation from "sap/ui/core/delegate/ItemNavigation";

import DynamicGridItem from "./DynamicGridItem";
import DynamicGridRenderer from "./DynamicGridRenderer";
import { calculateLayout, type EngineRect } from "./GridEngine";

/**
 * Augmentation for the `isMarked` / `setMarked` runtime extensions UI5
 * adds to jQuery events for the cooperative tap-marking protocol. Mirrors
 * the type declared in `Tablar.ts`; kept local so each gridvis module
 * stays self-contained and individually extractable.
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
			/** Whether to render interactive placeholders for uncovered grid positions. */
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

	// ItemNavigation is constructed lazily on the first render (we need DOM
	// refs to pass into the constructor) and then persists across renders,
	// retargeted in `onAfterRendering`. Cleaned up in `exit`.
	private _itemNavigation: ItemNavigation | undefined = undefined;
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
	 * Phase-0-rejected items and for absent items that were not redistributed.
	 *
	 * Stable read surface for renderers (default and consumer subclasses).
	 */
	getCalculatedLayout(): readonly EngineRect[] {
		return this._lastLayoutCache;
	}

	/**
	 * Set of `"<gridX>-<gridY>"` keys for grid positions that should NOT
	 * receive a placeholder, because either:
	 *   - a present item is anchored there with a positioned layout, or
	 *   - an absent item declared redistribution at that position (the
	 *     surrounding cells absorb the space).
	 *
	 * Render-pass-scoped: computed on first call after each layout refresh
	 * and cached for the remainder of the render pass. The cache is
	 * invalidated in `onBeforeRendering` when the layout is recomputed, so
	 * calls outside a render pass return whatever was cached at the end of
	 * the last render -- intended for renderer / `onAfterRendering`
	 * consumption only. External callers should treat the return value as
	 * stable only for the lifetime of the current render.
	 *
	 * @internal Renderer-facing helper; not part of the consumer API.
	 */
	getOccupiedMap(): ReadonlySet<string> {
		if (this._occupiedCache) return this._occupiedCache;
		const covered = new Set<string>();
		for (const r of this._lastLayoutCache) {
			const isPresentWithLayout = r.item.present !== false && r.layout !== null;
			const isAbsentRedistributed = r.item.present === false && r.redistributed;
			if (!isPresentWithLayout && !isAbsentRedistributed) continue;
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

		// Collect every keyboard-reachable cell (items + placeholders when
		// shown) and sort row-major so the ItemNavigation delegate's arrow-key
		// traversal lines up with the visual grid order. The getItems() order
		// reflects aggregation insertion order, which is not guaranteed to be
		// row-major, so sorting after collection is the correctness fix.
		const cells = Array.from(
			root.querySelectorAll<HTMLElement>("[data-grid-key], [data-grid-placeholder-key]"),
		);
		cells.sort((a, b) => {
			const aKey =
				a.getAttribute("data-grid-key") ?? a.getAttribute("data-grid-placeholder-key");
			const bKey =
				b.getAttribute("data-grid-key") ?? b.getAttribute("data-grid-placeholder-key");
			if (!aKey || !bKey) return 0;
			const [aX, aY] = aKey.split("-").map(Number);
			const [bX, bY] = bKey.split("-").map(Number);
			if (aY !== bY) return (aY ?? 0) - (bY ?? 0);
			return (aX ?? 0) - (bX ?? 0);
		});

		if (!this._itemNavigation) {
			this._itemNavigation = new ItemNavigation(root, cells);
			this._itemNavigation.setCycling(false);
			// Table mode enables WAI-ARIA grid keyboard semantics: Tab exits
			// the grid, arrow keys stay within, Home/End/PgUp/PgDn respect
			// the grid.
			this._itemNavigation.setTableMode(true);
			this.addEventDelegate(this._itemNavigation);
		} else {
			this._itemNavigation.setRootDomRef(root);
			this._itemNavigation.setItemDomRefs(cells);
		}
		this._itemNavigation.setColumns(this.getMaxCols(), false);
	}

	exit(): void {
		if (this._itemNavigation) {
			this.removeEventDelegate(this._itemNavigation);
			this._itemNavigation.destroy();
			this._itemNavigation = undefined;
		}
		super.exit();
	}

	/** Returns the ItemNavigation delegate instance (exposed for testing). */
	getItemNavigation(): ItemNavigation | undefined {
		return this._itemNavigation;
	}

	/**
	 * UI5 focus-persistence hook. Snapshots which cell key has the browser
	 * focus so `applyFocusInfo` can restore it after a re-render triggered by
	 * this control or the framework (e.g. a parent's destroy/rebuild).
	 */
	getFocusInfo(): Record<string, unknown> {
		const base = (Control.prototype.getFocusInfo as () => Record<string, unknown>).call(this);
		const active = typeof document !== "undefined" ? document.activeElement : null;
		const root = this.getDomRef();
		if (!active || !root || !root.contains(active)) return base;
		const cell = (active as Element).closest<HTMLElement>("[data-grid-key]");
		if (cell) return { ...base, gridKey: cell.getAttribute("data-grid-key") };
		const ph = (active as Element).closest<HTMLElement>("[data-grid-placeholder-key]");
		if (ph) return { ...base, placeholderKey: ph.getAttribute("data-grid-placeholder-key") };
		return base;
	}

	applyFocusInfo(info: Record<string, unknown>): this {
		const root = this.getDomRef();
		const preventScroll = info?.preventScroll === true;
		if (root) {
			const gridKey = info?.gridKey;
			if (typeof gridKey === "string") {
				const target = root.querySelector<HTMLElement>(`[data-grid-key="${gridKey}"]`);
				if (target) {
					target.focus({ preventScroll });
					return this;
				}
			}
			const placeholderKey = info?.placeholderKey;
			if (typeof placeholderKey === "string") {
				const target = root.querySelector<HTMLElement>(
					`[data-grid-placeholder-key="${placeholderKey}"]`,
				);
				if (target) {
					target.focus({ preventScroll });
					return this;
				}
			}
		}
		return (
			Control.prototype.applyFocusInfo as (info: Record<string, unknown>) => unknown
		).call(this, info) as this;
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
		if (oEvent.isMarked?.()) return;
		// Suppress page-scroll default before firing activation.
		oEvent.preventDefault();
		this._dispatchActivation(oEvent);
	}

	private _dispatchActivation(oEvent: jQuery.Event | Event): void {
		const target = oEvent.target as Element | null;
		if (!target) return;

		// Item activation: resolve via UI5 Element lookup on the nearest
		// DynamicGridItem DOM ancestor.
		const nearest = UI5Element.closestTo(target as HTMLElement);
		if (nearest instanceof DynamicGridItem && nearest.getParent() === this) {
			this.fireItemPress({
				item: nearest,
				browserEvent: oEvent,
			});
			return;
		}

		// Placeholder activation: match by id prefix.
		const phEl = target.closest<HTMLElement>("[data-grid-placeholder-key]");
		if (phEl && phEl.id.startsWith(`${this.getId()}--ph-`)) {
			const key = phEl.getAttribute("data-grid-placeholder-key")!;
			const [gxStr, gyStr] = key.split("-");
			this.firePlaceholderPress({
				gridX: Number(gxStr),
				gridY: Number(gyStr),
				browserEvent: oEvent,
			});
		}
	}
}
