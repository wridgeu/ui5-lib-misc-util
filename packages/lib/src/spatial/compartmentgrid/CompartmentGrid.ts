import Control from "sap/ui/core/Control";
import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";
import Localization from "sap/base/i18n/Localization";
import Log from "sap/base/Log";
import { syncSelectedKeyDom, type MarkedEvent } from "../GridDomUtils";
import CompartmentGridRenderer from "./CompartmentGridRenderer";
import type CompartmentGridItem from "./CompartmentGridItem";
import {
	applySpanAnchorShift,
	applyStartCorner,
	clampSpan,
	parseLogPos,
} from "./CompartmentGridHelper";

/**
 * A container control visualizing one top-level handling unit and its
 * sub-HU compartments. Each `CompartmentGridItem` declares its logical position
 * and optional span; the control places items on a CSS Grid and
 * renders an outer shell whose header is driven by `title` / `subtitle`
 * or the `header` aggregation.
 *
 * Overlapping items: when two items occupy any of the same cells,
 * both are still placed on the grid and the later one in aggregation
 * order paints on top (DOM order). A `Log.warning` is emitted naming
 * the colliding item together with the count of prior items it
 * overlaps; consumers can rely on this "later wins" rule when a
 * binding intentionally stacks items.
 *
 * Items with `logPos` outside 11..99 (or with column 0) and items
 * whose resolved row/column falls outside the grid are dropped from
 * rendering with a `Log.warning`. See
 * [Data validation policy](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#data-validation-policy) for the
 * library-wide stance and how to investigate drift.
 *
 * @namespace ui5.misc.util.spatial.compartmentgrid
 * @since 0.1.0
 */
export default class CompartmentGrid extends Control {
	/**
	 * Constructs a new CompartmentGrid. Delegates to `sap.ui.core.Control`; use the
	 * {@link $CompartmentGridSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $CompartmentGridSettings);
	constructor(id?: string, settings?: $CompartmentGridSettings);
	constructor(id?: string, settings?: $CompartmentGridSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * Width of the CompartmentGrid container. Empty by default: the container
			 * sizes to its flex context. Any CSS size is accepted and applied
			 * inline on the outer wrapper.
			 */
			width: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			/**
			 * Height of the CompartmentGrid container. Empty by default: the container
			 * sizes to its flex context. Any CSS size is accepted and applied
			 * inline on the outer wrapper.
			 */
			height: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			/**
			 * Corner shape of the CompartmentGrid shell and each item tile.
			 * `Rounded` (default) uses the theme's element border-radius so the
			 * control tracks the active theme automatically. `Sharp` forces zero
			 * border-radius for a hard-edged, industrial look.
			 */
			cornerShape: {
				type: "ui5.misc.util.spatial.CornerShape",
				group: "Appearance",
				defaultValue: "Rounded",
			},
			/**
			 * Grid columns. Values below `1` are clamped to `1` and values above
			 * `9` (the LogPos encoding envelope) are clamped to `9`, each with a
			 * console warning.
			 */
			columns: { type: "int", group: "Dimension", defaultValue: 2 },
			/**
			 * Alignment of the header text when the property-based header path is active
			 * (i.e. when `title` or `subtitle` is set and the `header` aggregation is empty).
			 * Maps to the `text-align` value applied inline on the header element via
			 * the `--ui5MiscUtilCompartmentGrid-headerAlign` CSS custom property.
			 * Has no effect when the `header` aggregation is filled; consumer controls
			 * manage their own alignment in that case.
			 */
			headerTextAlign: {
				type: "sap.ui.core.TextAlign",
				group: "Appearance",
				defaultValue: "Begin",
			},
			/**
			 * Grid rows. Values below `1` are clamped to `1` and values above
			 * `9` (the LogPos encoding envelope) are clamped to `9`, each with a
			 * console warning.
			 */
			rows: { type: "int", group: "Dimension", defaultValue: 2 },
			/**
			 * Key of the currently selected item (matches `CompartmentGridItem.key`).
			 * Two-way bindable. User activation updates this property when
			 * `selectionEnabled` is `true` (and the activated item has a non-empty `key`;
			 * keyless items leave `selectedKey` unchanged). Activating the already-selected
			 * item toggles selection off (`""`). An unmatched key is retained as-is
			 * without highlighting any item. Programmatic `setSelectedKey()` still works
			 * when `selectionEnabled` is `false`. Updates the DOM (`--selected` class and
			 * `aria-current`) in place without re-rendering the grid.
			 */
			selectedKey: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Whether activating an item updates `selectedKey`. When `false`,
			 * clicking or pressing Enter/Space still fires `itemPress` (with
			 * `selected: false`, `nextSelectedKey: ""`, and
			 * `selectionChanged: false`), but `selectedKey` is not mutated and
			 * items render with default cursor instead of pointer cursor.
			 * Programmatic `setSelectedKey()` still works. Default `true`.
			 */
			selectionEnabled: { type: "boolean", group: "Behavior", defaultValue: true },
			/**
			 * Which visual corner maps to LogPos `11` (row 1, column 1).
			 * Item `columnSpan` and `rowSpan` grow away from `startCorner` (toward
			 * higher logical rows/columns), and keyboard Tab/Home/End reading order
			 * follows the resulting top-to-bottom, left-to-right visual positions.
			 */
			startCorner: {
				type: "ui5.misc.util.spatial.compartmentgrid.StartCorner",
				group: "Appearance",
				defaultValue: "TopLeft",
			},
			/**
			 * Optional secondary label rendered below the title. Ignored when
			 * the `header` aggregation is non-empty.
			 */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/**
			 * Primary label rendered in the header above the shell. Typically
			 * the handling-unit identifier in EWM scenarios. Ignored when the
			 * `header` aggregation is non-empty.
			 */
			title: { type: "string", group: "Data", defaultValue: "" },
		},
		associations: {
			/** External controls whose text labels the grid's `role=region` shell landmark. */
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
		},
		aggregations: {
			/**
			 * Custom header content. When non-empty, overrides the default
			 * header rendering driven by `title` / `subtitle` /
			 * `headerTextAlign`. Drop a `Title` element with your own
			 * `textAlign` here for one-off styling, or any combination of
			 * controls for richer header content (status badges, icons, etc.).
			 *
			 * For toolbars or buttons in the header chrome, prefer wrapping
			 * the CompartmentGrid in a `sap.m.Panel` and using its `headerToolbar`
			 * aggregation rather than filling this slot with a Toolbar.
			 *
			 * Accessibility contract: at least one child of this aggregation
			 * must contribute to the accessible name (visible text, `tooltip`,
			 * `alt`, `aria-label`), because the shell's `role=region`
			 * landmark is labelled via `aria-labelledby` pointing at this
			 * block. Filling the aggregation with label-less controls (e.g.
			 * a decorative icon) results in an unnamed region, which
			 * screen readers typically drop from the landmarks list.
			 */
			header: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "header",
			},
			/** Compartments displayed in the grid (default aggregation). */
			items: {
				type: "ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem",
				multiple: true,
				singularName: "item",
			},
		},
		defaultAggregation: "items",
		events: {
			/**
			 * Fired when a compartment item is activated via click or keyboard.
			 * Call `preventDefault()` synchronously inside the handler to keep
			 * `selectedKey` unchanged.
			 */
			itemPress: {
				allowPreventDefault: true,
				parameters: {
					/** The activated compartment item. */
					item: { type: "ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem" },
					/** Key of the activated compartment item. */
					key: { type: "string" },
					/** `selectedKey` value prior to this activation. */
					previousSelectedKey: { type: "string" },
					/**
					 * Resulting `selectedKey` if not prevented: `""` when toggling off or
					 * when `selectionEnabled` is `false`, `previousSelectedKey` unchanged
					 * when `selectionEnabled` is `true` and the pressed item is keyless
					 * (`key=""`), or `key` when selecting a different keyed item.
					 */
					nextSelectedKey: { type: "string" },
					/**
					 * Whether this activation selects the pressed item (`true` when
					 * `selectionEnabled` is `true`, the item has a non-empty `key`, and
					 * it was not already selected; `false` on toggle-off, keyless items,
					 * or when `selectionEnabled` is `false`).
					 */
					selected: { type: "boolean" },
					/**
					 * Whether the resulting `selectedKey` differs from `previousSelectedKey`
					 * (`nextSelectedKey !== previousSelectedKey`). `true` on both selecting
					 * a different item and toggling off (deselecting) the currently selected
					 * item; always `false` when `selectionEnabled` is `false`.
					 */
					selectionChanged: { type: "boolean" },
				},
			},
		},
	};

	static readonly renderer: Partial<typeof CompartmentGridRenderer> = CompartmentGridRenderer;

	// The last focused item keeps the roving tab stop across renders.
	private _focusedItem: CompartmentGridItem | null = null;

	/** The roving tab-stop cell, so `focus()` lands where Tab would. */
	public override getFocusDomRef(): Element | null {
		return this._getTabStopItem()?.getDomRef() ?? super.getFocusDomRef();
	}

	onfocusin(event: jQuery.Event): void {
		const target = event.target as HTMLElement;
		const item = this.getItems().find((it) => it.getDomRef()?.contains(target));
		if (!item) return;
		this._focusedItem = item;
		this._applyTabStop();
	}

	// ------------------------------------------------------------------
	// Property setter overrides: hard-cap columns and rows at 9.
	// ------------------------------------------------------------------

	setColumns(value: number): this {
		const clamped = this._clampDimension("columns", value);
		this.setProperty("columns", clamped);
		return this;
	}

	setRows(value: number): this {
		const clamped = this._clampDimension("rows", value);
		this.setProperty("rows", clamped);
		return this;
	}

	/**
	 * Overrides the generated setter to suppress full control invalidation on
	 * selection change. Toggling a single CSS modifier class does not require a
	 * DOM rebuild; re-rendering the whole grid on every click introduces visible
	 * focus lag. The property change still fires so two-way bindings flow through.
	 *
	 * The matching `aria-current` attribute is kept in sync alongside the
	 * `--selected` modifier class so the in-place update is indistinguishable
	 * from a full render as far as assistive technology is concerned.
	 */
	setSelectedKey(selectedKey: string): this {
		const nextValue = selectedKey ?? "";
		const previousValue = this.getSelectedKey();
		if (previousValue === nextValue) return this;
		this.setProperty("selectedKey", nextValue, true);
		if (!this.getDomRef()) return this;
		syncSelectedKeyDom(
			this.getItems(),
			previousValue,
			nextValue,
			"ui5MiscUtilCompartmentGridItem--selected",
		);
		return this;
	}

	private _clampDimension(name: "columns" | "rows", value: number): number {
		// null (resetProperty, a binding yielding null) passes through so
		// setProperty applies the metadata default.
		if (value == null) return value;
		if (value > 9) {
			Log.warning(
				`CompartmentGrid: '${name}' value ${value} exceeds the maximum of 9 (LogPos encoding envelope). Clamping to 9.`,
				undefined,
				"ui5.misc.util.spatial.compartmentgrid.CompartmentGrid",
			);
			return 9;
		}
		if (value < 1) {
			Log.warning(
				`CompartmentGrid: '${name}' value ${value} is below 1. Clamping to 1.`,
				undefined,
				"ui5.misc.util.spatial.compartmentgrid.CompartmentGrid",
			);
			return 1;
		}
		return value;
	}

	// ------------------------------------------------------------------
	// Selection and events
	// ------------------------------------------------------------------

	private _itemFromElement(el: HTMLElement | null): CompartmentGridItem | null {
		if (!el) return null;
		const itemEl = el.closest("[data-compartmentgrid-key]") as HTMLElement | null;
		if (!itemEl) return null;
		const resolved = UI5Element.closestTo(itemEl);
		if (
			resolved?.isA<CompartmentGridItem>(
				"ui5.misc.util.spatial.compartmentgrid.CompartmentGridItem",
			) &&
			resolved.getParent() === this
		) {
			return resolved;
		}
		return null;
	}

	/**
	 * Shared handler for click/tap/Enter/Space. Finds the item under the
	 * event target, fires `itemPress` with the preventDefault-aware
	 * payload, and updates `selectedKey` if the default is not prevented.
	 */
	private _activateItemFromEvent(event: jQuery.Event & MarkedEvent): void {
		const item = this._itemFromElement(event.target as HTMLElement | null);
		if (!item) return;
		event.setMarked?.();
		this._activateItem(item);
	}

	private _activateItem(item: CompartmentGridItem): void {
		const key = item.getKey();
		const previousSelectedKey = this.getSelectedKey();
		const selectionEnabled = this.getSelectionEnabled();
		// Keyless items cannot own selection; activating one must not deselect
		// another selected item. Toggle off when pressing the already-selected item.
		const nextSelectedKey = !selectionEnabled
			? ""
			: key === ""
				? previousSelectedKey
				: key === previousSelectedKey
					? ""
					: key;
		const selected = selectionEnabled && key !== "" && nextSelectedKey === key;
		const selectionChanged = selectionEnabled && nextSelectedKey !== previousSelectedKey;

		const defaultPrevented = !this.fireItemPress({
			item,
			key,
			previousSelectedKey,
			nextSelectedKey,
			selected,
			selectionChanged,
		});

		if (selectionEnabled && !defaultPrevented && selectionChanged) {
			this.setSelectedKey(nextSelectedKey);
		}
	}

	/**
	 * Pointer activation. Listens on `tap` (UI5's mouse + touch unified
	 * pseudo-event) rather than the DOM `click` event to see the tap mark
	 * (see `MarkedEvent`): child controls set it inside their own
	 * `ontap`, and it is only visible on the same `jQuery.Event` instance. Mirrors `CellGrid`
	 * and `BasicCellGrid`.
	 */
	ontap(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;
		if ((window.getSelection()?.toString().length ?? 0) > 0) return;
		this._activateItemFromEvent(event);
	}

	/**
	 * Whether a key event targets an item root. Keys pressed in a control
	 * nested in the `header` or an item's `content` bubble up to the
	 * CompartmentGrid too; those belong to that control.
	 */
	private _isItemEvent(event: jQuery.Event): boolean {
		return (event.target as HTMLElement | null)?.hasAttribute("data-compartmentgrid-key") ?? false;
	}

	onsapenter(event: jQuery.Event & MarkedEvent): void {
		if (!this._isItemEvent(event)) return;
		if (event.isMarked?.()) return;
		this._activateItemFromEvent(event);
	}

	onsapspace(event: jQuery.Event & MarkedEvent): void {
		if (!this._isItemEvent(event)) return;
		if (event.isMarked?.()) return;
		event.preventDefault();
		if ((event.originalEvent as KeyboardEvent | undefined)?.repeat) return;
		this._activateItemFromEvent(event);
	}

	// ------------------------------------------------------------------
	// Focus management: visual reading order
	// ------------------------------------------------------------------

	/**
	 * Returns items ordered by visual reading position (left-to-right,
	 * top-to-bottom by each item's rendered top-left cell, after
	 * `startCorner` is applied). Used for Tab / Home / End focus targeting.
	 */
	private _itemsInReadingOrder(): CompartmentGridItem[] {
		const withVisual = this.getItems()
			.map((item) => {
				const rect = this._visualRect(item);
				if (!rect) return null;
				return { item, visualRow: rect.row, visualCol: rect.col };
			})
			.filter(
				(v): v is { item: CompartmentGridItem; visualRow: number; visualCol: number } => v !== null,
			);

		withVisual.sort((a, b) => {
			if (a.visualRow !== b.visualRow) return a.visualRow - b.visualRow;
			return a.visualCol - b.visualCol;
		});

		return withVisual.map((v) => v.item);
	}

	private _focusItem(index: number): void {
		const ordered = this._itemsInReadingOrder();
		if (index < 0 || index >= ordered.length) return;
		const dom = ordered[index].getDomRef() as HTMLElement | null;
		if (dom) dom.focus();
	}

	onsaphome(event: jQuery.Event): void {
		if (!this._isItemEvent(event)) return;
		event.preventDefault();
		this._focusItem(0);
	}

	onsapend(event: jQuery.Event): void {
		if (!this._isItemEvent(event)) return;
		event.preventDefault();
		this._focusItem(this._itemsInReadingOrder().length - 1);
	}

	onAfterRendering(): void {
		// The renderer writes tabindex="-1" on every item; promote the tab stop.
		this._applyTabStop();
	}

	override exit(): void {
		this._focusedItem = null;
		super.exit();
	}

	/** The last focused item while it is rendered, else the first item in reading order. */
	private _getTabStopItem(): CompartmentGridItem | null {
		if (this._focusedItem?.getDomRef()) return this._focusedItem;
		return this._itemsInReadingOrder().find((it) => it.getDomRef()) ?? null;
	}

	/** Gives the tab stop to {@link #_getTabStopItem}'s cell and takes it from every other item. */
	private _applyTabStop(): void {
		const stop = this._getTabStopItem()?.getDomRef() ?? null;
		for (const item of this.getItems()) {
			const dom = item.getDomRef();
			dom?.setAttribute("tabindex", dom === stop ? "0" : "-1");
		}
	}

	// ------------------------------------------------------------------
	// Spatial arrow-key navigation
	// ------------------------------------------------------------------

	private _findFocusedItem(): CompartmentGridItem | null {
		return this._itemFromElement(document.activeElement as HTMLElement | null);
	}

	private _visualRect(item: CompartmentGridItem): {
		col: number;
		row: number;
		columnSpan: number;
		rowSpan: number;
	} | null {
		const coords = parseLogPos(item.getLogPos());
		if (!coords) return null;
		const columns = this.getColumns();
		const rows = this.getRows();
		if (coords.row > rows || coords.col > columns) return null;
		const startCorner = this.getStartCorner();
		const { columnSpan, rowSpan } = clampSpan(
			coords.col,
			coords.row,
			item.getColumnSpan(),
			item.getRowSpan(),
			columns,
			rows,
		);
		const visual = applyStartCorner(coords.row, coords.col, columns, rows, startCorner);
		const { visualCol, visualRow } = applySpanAnchorShift(
			visual.col,
			visual.row,
			columnSpan,
			rowSpan,
			startCorner,
		);
		return { col: visualCol, row: visualRow, columnSpan, rowSpan };
	}

	private _navigateSpatial(direction: "up" | "down" | "left" | "right"): void {
		const current = this._findFocusedItem();
		if (!current) return;
		const currentRect = this._visualRect(current);
		if (!currentRect) return;

		const candidates = this.getItems()
			.filter((s) => s !== current)
			.map((s) => ({ item: s, rect: this._visualRect(s) }))
			.filter(
				(
					c,
				): c is {
					item: CompartmentGridItem;
					rect: NonNullable<ReturnType<CompartmentGrid["_visualRect"]>>;
				} => c.rect !== null,
			);

		const rowOverlap = (a: { row: number; rowSpan: number }, b: { row: number; rowSpan: number }) =>
			a.row < b.row + b.rowSpan && b.row < a.row + a.rowSpan;
		const colOverlap = (
			a: { col: number; columnSpan: number },
			b: { col: number; columnSpan: number },
		) => a.col < b.col + b.columnSpan && b.col < a.col + a.columnSpan;

		let filtered: typeof candidates;
		if (direction === "right") {
			filtered = candidates.filter(
				(c) =>
					c.rect.col >= currentRect.col + currentRect.columnSpan && rowOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					a.rect.col - b.rect.col ||
					a.rect.row - b.rect.row ||
					a.item.getLogPos() - b.item.getLogPos(),
			);
		} else if (direction === "left") {
			filtered = candidates.filter(
				(c) => c.rect.col + c.rect.columnSpan <= currentRect.col && rowOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					b.rect.col + b.rect.columnSpan - (a.rect.col + a.rect.columnSpan) ||
					a.rect.row - b.rect.row ||
					a.item.getLogPos() - b.item.getLogPos(),
			);
		} else if (direction === "down") {
			filtered = candidates.filter(
				(c) =>
					c.rect.row >= currentRect.row + currentRect.rowSpan && colOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					a.rect.row - b.rect.row ||
					a.rect.col - b.rect.col ||
					a.item.getLogPos() - b.item.getLogPos(),
			);
		} else {
			// up
			filtered = candidates.filter(
				(c) => c.rect.row + c.rect.rowSpan <= currentRect.row && colOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					b.rect.row + b.rect.rowSpan - (a.rect.row + a.rect.rowSpan) ||
					a.rect.col - b.rect.col ||
					a.item.getLogPos() - b.item.getLogPos(),
			);
		}

		const target = filtered[0];
		if (!target) return;
		const dom = target.item.getDomRef() as HTMLElement | null;
		dom?.focus();
	}

	onsapright(event: jQuery.Event): void {
		if (!this._isItemEvent(event)) return;
		event.preventDefault();
		// Physical ArrowRight should move focus visually right regardless of
		// page direction. In RTL, column 1 is on the right, so "visually
		// right" means a lower column index.
		const direction = Localization.getRTL() ? "left" : "right";
		this._navigateSpatial(direction);
	}

	onsapleft(event: jQuery.Event): void {
		if (!this._isItemEvent(event)) return;
		event.preventDefault();
		// Physical ArrowLeft should move focus visually left regardless of
		// page direction. In RTL that means a higher column index.
		const direction = Localization.getRTL() ? "right" : "left";
		this._navigateSpatial(direction);
	}

	onsapdown(event: jQuery.Event): void {
		if (!this._isItemEvent(event)) return;
		event.preventDefault();
		this._navigateSpatial("down");
	}

	onsapup(event: jQuery.Event): void {
		if (!this._isItemEvent(event)) return;
		event.preventDefault();
		this._navigateSpatial("up");
	}
}
