import Control from "sap/ui/core/Control";
import ItemNavigation from "sap/ui/core/delegate/ItemNavigation";
import Log from "sap/base/Log";
import ToteRenderer from "./ToteRenderer";
import type ToteSegment from "./ToteSegment";
import { applyStartCorner, clampSpan, parseLogPos } from "./ToteGridHelper";

/**
 * Augmentation for the `isMarked` / `setMarked` runtime extensions UI5
 * applies to `jQuery.Event` (see `sap/ui/events/jquery/EventExtension.js`).
 * The `@openui5/types` package does not declare these yet, so consumers of
 * the cooperative event-marking protocol need to augment locally.
 */
type MarkedEvent = {
	isMarked?(key?: string): boolean;
	setMarked?(key?: string): void;
};

/**
 * `ItemNavigation` subclass that keeps the inherited `onfocusin` roving-
 * tabindex behaviour but no-ops the default navigation handlers, so
 * `Tote`'s own span-aware handlers stay authoritative. Mirrors
 * `AdvancedTablarFocusDelegate` in `advancedtablar/AdvancedTablar.ts`.
 *
 * @internal
 */
class ToteFocusDelegate extends ItemNavigation {
	onsapnext(): void {}
	onsapprevious(): void {}
	onsapnextmodifiers(): void {}
	onsappreviousmodifiers(): void {}
	onsaphome(): void {}
	onsapend(): void {}
	onsaphomemodifiers(): void {}
	onsapendmodifiers(): void {}
	onsappageup(): void {}
	onsappagedown(): void {}
}

/**
 * A container control visualizing one top-level handling unit and its
 * sub-HU compartments. Each `ToteSegment` declares its logical position
 * and optional span; the control places segments on a CSS Grid and
 * renders an outer shell whose header is driven by `title` / `subtitle`
 * or the `header` aggregation.
 *
 * Prominently used in EWM pick-to-tote and put-to-tote scenarios.
 *
 * @namespace ui5.misc.util.gridvis.tote
 * @since 0.1.0
 */
export default class Tote extends Control {
	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			/**
			 * Width of the Tote container. Empty by default: the container
			 * sizes to its flex context. Any CSS size is accepted and applied
			 * inline on the outer wrapper.
			 */
			width: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			/**
			 * Height of the Tote container. Empty by default: the container
			 * sizes to its flex context. Any CSS size is accepted and applied
			 * inline on the outer wrapper.
			 */
			height: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			/**
			 * Corner shape of the Tote shell and each segment tile.
			 * `Rounded` (default) uses the theme's element border-radius so the
			 * control tracks the active theme automatically. `Sharp` forces zero
			 * border-radius for a hard-edged, industrial look.
			 */
			cornerShape: {
				type: "ui5.misc.util.gridvis.CornerShape",
				group: "Appearance",
				defaultValue: "Rounded",
			},
			/** Grid columns. Hard-capped at 9; values above 9 are clamped with a console warning. */
			columns: { type: "int", group: "Dimension", defaultValue: 2 },
			/**
			 * Alignment of the header text when the property-based header path is active
			 * (i.e. when `title` is set and the `header` aggregation is empty).
			 * Maps to the `text-align` value applied inline on the header element via
			 * the `--ui5MiscUtilTote-headerAlign` CSS custom property.
			 * Has no effect when the `header` aggregation is filled; consumer controls
			 * manage their own alignment in that case.
			 */
			headerTextAlign: {
				type: "sap.ui.core.TextAlign",
				group: "Appearance",
				defaultValue: "Begin",
			},
			/** Grid rows. Hard-capped at 9; values above 9 are clamped with a console warning. */
			rows: { type: "int", group: "Dimension", defaultValue: 2 },
			/** Key of the currently selected segment. Two-way bindable. */
			selectedKey: { type: "string", group: "Data", defaultValue: "" },
			/** Which visual corner maps to LogPos 1,1. */
			startCorner: {
				type: "ui5.misc.util.gridvis.tote.StartCorner",
				group: "Appearance",
				defaultValue: "TopLeft",
			},
			/** Optional secondary label rendered below the title. */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/** Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios. */
			title: { type: "string", group: "Data", defaultValue: "" },
		},
		associations: {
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
			 * the Tote in a `sap.m.Panel` and using its `headerToolbar`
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
			segments: {
				type: "ui5.misc.util.gridvis.tote.ToteSegment",
				multiple: true,
			},
		},
		defaultAggregation: "segments",
		events: {
			segmentPress: {
				allowPreventDefault: true,
				parameters: {
					segment: { type: "ui5.misc.util.gridvis.tote.ToteSegment" },
					key: { type: "string" },
					previousSelectedKey: { type: "string" },
					selectionChanged: { type: "boolean" },
				},
			},
		},
	};

	static readonly renderer = ToteRenderer;

	private _itemNavigation!: ToteFocusDelegate | undefined;
	private _focusedItemIndex!: number;

	init(): void {
		super.init();
		this._focusedItemIndex = 0;
		// @ts-expect-error: DOM refs are set in onAfterRendering.
		this._itemNavigation = new ToteFocusDelegate(null, []);
		this._itemNavigation.setCycling(false);
		this.addEventDelegate(this._itemNavigation);
	}

	exit(): void {
		if (this._itemNavigation) {
			this.removeEventDelegate(this._itemNavigation);
			this._itemNavigation.destroy();
			this._itemNavigation = undefined;
		}
		super.exit();
	}

	getItemNavigation(): ItemNavigation | undefined {
		return this._itemNavigation;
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
	 * The matching `aria-selected` attribute is kept in sync alongside the
	 * `--selected` modifier class so the in-place update is indistinguishable
	 * from a full render as far as assistive technology is concerned.
	 */
	setSelectedKey(selectedKey: string): this {
		const previousValue = this.getSelectedKey();
		if (previousValue === selectedKey) {
			return this;
		}
		this.setProperty("selectedKey", selectedKey, true);
		const dom = this.getDomRef();
		if (!dom) {
			return this;
		}
		const SELECTED_CLASS = "ui5MiscUtilToteSegment--selected";
		if (previousValue) {
			const previousEl = dom.querySelector(`[data-tote-key="${CSS.escape(previousValue)}"]`);
			if (previousEl) {
				previousEl.classList.remove(SELECTED_CLASS);
				previousEl.removeAttribute("aria-selected");
			}
		}
		if (selectedKey) {
			const nextEl = dom.querySelector(`[data-tote-key="${CSS.escape(selectedKey)}"]`);
			if (nextEl) {
				nextEl.classList.add(SELECTED_CLASS);
				nextEl.setAttribute("aria-selected", "true");
			}
		}
		return this;
	}

	private _clampDimension(name: "columns" | "rows", value: number): number {
		if (value > 9) {
			Log.warning(
				`Tote: '${name}' value ${value} exceeds the maximum of 9 (LogPos encoding envelope). Clamping to 9.`,
				undefined,
				"ui5.misc.util.gridvis.tote.Tote",
			);
			return 9;
		}
		if (value < 1) {
			Log.warning(
				`Tote: '${name}' value ${value} is below 1. Clamping to 1.`,
				undefined,
				"ui5.misc.util.gridvis.tote.Tote",
			);
			return 1;
		}
		return value;
	}

	// ------------------------------------------------------------------
	// Getters for renderer + tests
	// ------------------------------------------------------------------

	getCornerShape(): "Rounded" | "Sharp" {
		return this.getProperty("cornerShape");
	}
	getColumns(): number {
		return this.getProperty("columns");
	}
	getHeader(): import("sap/ui/core/Control").default[] {
		return (this.getAggregation("header") as import("sap/ui/core/Control").default[]) ?? [];
	}
	getHeaderTextAlign(): string {
		return this.getProperty("headerTextAlign");
	}
	getHeight(): string {
		return this.getProperty("height");
	}
	getRows(): number {
		return this.getProperty("rows");
	}
	getSelectedKey(): string {
		return this.getProperty("selectedKey");
	}
	getSegments(): ToteSegment[] {
		return (this.getAggregation("segments") as ToteSegment[]) ?? [];
	}
	getStartCorner(): "TopLeft" | "TopRight" | "BottomLeft" | "BottomRight" {
		return this.getProperty("startCorner");
	}
	getSubtitle(): string {
		return this.getProperty("subtitle");
	}
	getTitle(): string {
		return this.getProperty("title");
	}
	getWidth(): string {
		return this.getProperty("width");
	}

	// ------------------------------------------------------------------
	// Selection and events
	// ------------------------------------------------------------------

	/**
	 * Shared handler for click/tap/Enter/Space. Finds the segment under the
	 * event target, fires `segmentPress` with the preventDefault-aware
	 * payload, and updates `selectedKey` if the default is not prevented.
	 */
	private _activateSegmentFromEvent(event: Event | jQuery.Event): void {
		const target = event.target as HTMLElement | null;
		if (!target) return;
		const segmentEl = target.closest?.("[data-tote-key]") as HTMLElement | null;
		if (!segmentEl) return;
		const key = segmentEl.getAttribute("data-tote-key") ?? "";
		if (!key) return;
		const segment = this.getSegments().find((s) => s.getKey() === key);
		if (!segment) return;
		this._activateSegment(segment);
	}

	private _activateSegment(segment: ToteSegment): void {
		const key = segment.getKey();
		const previousSelectedKey = this.getSelectedKey();
		// Toggle: pressing the already-selected segment clears the selection.
		const nextSelectedKey = key === previousSelectedKey ? "" : key;
		const selectionChanged = nextSelectedKey !== previousSelectedKey;

		const defaultPrevented = !this.fireSegmentPress({
			segment,
			key,
			previousSelectedKey,
			selectionChanged,
		});

		if (!defaultPrevented && selectionChanged) {
			this.setSelectedKey(nextSelectedKey);
		}
	}

	/**
	 * Pointer activation. Listens on `tap` (UI5's mouse + touch unified
	 * pseudo-event) rather than the DOM `click` event so the cooperative
	 * `setMarked` / `isMarked` protocol works: child controls call
	 * `oEvent.setMarked()` inside their own `ontap`, and that marking is only
	 * visible on the same `jQuery.Event` instance. Mirrors `AdvancedTablar`
	 * and `Tablar`.
	 */
	ontap(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;
		this._activateSegmentFromEvent(event);
	}

	onsapenter(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;
		this._activateSegmentFromEvent(event);
	}

	onsapspace(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;
		event.preventDefault();
		this._activateSegmentFromEvent(event);
	}

	// ------------------------------------------------------------------
	// Focus management: visual reading order
	// ------------------------------------------------------------------

	/**
	 * Returns segments ordered by visual reading position (left-to-right,
	 * top-to-bottom after `startCorner` is applied). Used for Tab / Home /
	 * End focus targeting.
	 */
	private _segmentsInReadingOrder(): ToteSegment[] {
		const columns = this.getColumns();
		const rows = this.getRows();
		const startCorner = this.getStartCorner();

		const withVisual = this.getSegments()
			.map((segment) => {
				const coords = parseLogPos(segment.getLogPos());
				if (!coords) return null;
				if (coords.row > rows || coords.col > columns) return null;
				const visual = applyStartCorner(coords.row, coords.col, columns, rows, startCorner);
				return { segment, visualRow: visual.row, visualCol: visual.col };
			})
			.filter(
				(v): v is { segment: ToteSegment; visualRow: number; visualCol: number } =>
					v !== null,
			);

		withVisual.sort((a, b) => {
			if (a.visualRow !== b.visualRow) return a.visualRow - b.visualRow;
			return a.visualCol - b.visualCol;
		});

		return withVisual.map((v) => v.segment);
	}

	private _focusItem(index: number): void {
		const ordered = this._segmentsInReadingOrder();
		if (index < 0 || index >= ordered.length) return;
		this._focusedItemIndex = index;
		const dom = ordered[index].getDomRef() as HTMLElement | null;
		if (dom) dom.focus();
	}

	onsaphome(event: jQuery.Event): void {
		event.preventDefault();
		this._focusItem(0);
	}

	onsapend(event: jQuery.Event): void {
		event.preventDefault();
		this._focusItem(this._segmentsInReadingOrder().length - 1);
	}

	onAfterRendering(): void {
		if (!this._itemNavigation) return;
		const domRef = this.getDomRef() as HTMLElement | null;
		if (!domRef) return;
		const ordered = this._segmentsInReadingOrder();
		const itemDomRefs = ordered
			.map((s) => s.getDomRef() as HTMLElement | null)
			.filter((x): x is HTMLElement => x !== null);
		// Zero tabindex before setItemDomRefs so its own tabindex rewrite becomes
		// a no-op; we promote exactly one item below to drive roving focus.
		itemDomRefs.forEach((el) => el.setAttribute("tabindex", "-1"));
		this._itemNavigation.setRootDomRef(domRef);
		this._itemNavigation.setItemDomRefs(itemDomRefs);
		this._itemNavigation.setColumns(this.getColumns(), false);
		if (itemDomRefs.length > 0) {
			itemDomRefs[Math.min(this._focusedItemIndex, itemDomRefs.length - 1)].setAttribute(
				"tabindex",
				"0",
			);
		}
	}

	// ------------------------------------------------------------------
	// Spatial arrow-key navigation
	// ------------------------------------------------------------------

	private _findFocusedSegment(): ToteSegment | null {
		const active = document.activeElement as HTMLElement | null;
		if (!active) return null;
		const segmentEl = active.closest?.("[data-tote-key]") as HTMLElement | null;
		if (!segmentEl) return null;
		const key = segmentEl.getAttribute("data-tote-key") ?? "";
		return this.getSegments().find((s) => s.getKey() === key) ?? null;
	}

	private _visualRect(segment: ToteSegment): {
		col: number;
		row: number;
		columnSpan: number;
		rowSpan: number;
	} | null {
		const coords = parseLogPos(segment.getLogPos());
		if (!coords) return null;
		const columns = this.getColumns();
		const rows = this.getRows();
		const startCorner = this.getStartCorner();
		const { columnSpan, rowSpan } = clampSpan(
			coords.col,
			coords.row,
			segment.getColumnSpan(),
			segment.getRowSpan(),
			columns,
			rows,
		);
		const visual = applyStartCorner(coords.row, coords.col, columns, rows, startCorner);
		let visualCol = visual.col;
		let visualRow = visual.row;
		// Right/bottom corners mirror the anchor to the opposite edge of the span;
		// shift back by (span - 1) so visualCol/Row point at the segment's visual top-left.
		if (startCorner === "TopRight" || startCorner === "BottomRight") {
			visualCol = visualCol - columnSpan + 1;
		}
		if (startCorner === "BottomLeft" || startCorner === "BottomRight") {
			visualRow = visualRow - rowSpan + 1;
		}
		return { col: visualCol, row: visualRow, columnSpan, rowSpan };
	}

	private _navigateSpatial(direction: "up" | "down" | "left" | "right"): void {
		const current = this._findFocusedSegment();
		if (!current) return;
		const currentRect = this._visualRect(current);
		if (!currentRect) return;

		const candidates = this.getSegments()
			.filter((s) => s !== current)
			.map((s) => ({ segment: s, rect: this._visualRect(s) }))
			.filter(
				(
					c,
				): c is {
					segment: ToteSegment;
					rect: NonNullable<ReturnType<Tote["_visualRect"]>>;
				} => c.rect !== null,
			);

		const rowOverlap = (
			a: { row: number; rowSpan: number },
			b: { row: number; rowSpan: number },
		) => a.row < b.row + b.rowSpan && b.row < a.row + a.rowSpan;
		const colOverlap = (
			a: { col: number; columnSpan: number },
			b: { col: number; columnSpan: number },
		) => a.col < b.col + b.columnSpan && b.col < a.col + a.columnSpan;

		let filtered: typeof candidates;
		if (direction === "right") {
			filtered = candidates.filter(
				(c) =>
					c.rect.col >= currentRect.col + currentRect.columnSpan &&
					rowOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					a.rect.col - b.rect.col ||
					a.rect.row - b.rect.row ||
					a.segment.getLogPos() - b.segment.getLogPos(),
			);
		} else if (direction === "left") {
			filtered = candidates.filter(
				(c) =>
					c.rect.col + c.rect.columnSpan <= currentRect.col &&
					rowOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					b.rect.col + b.rect.columnSpan - (a.rect.col + a.rect.columnSpan) ||
					a.rect.row - b.rect.row ||
					a.segment.getLogPos() - b.segment.getLogPos(),
			);
		} else if (direction === "down") {
			filtered = candidates.filter(
				(c) =>
					c.rect.row >= currentRect.row + currentRect.rowSpan &&
					colOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					a.rect.row - b.rect.row ||
					a.rect.col - b.rect.col ||
					a.segment.getLogPos() - b.segment.getLogPos(),
			);
		} else {
			// up
			filtered = candidates.filter(
				(c) =>
					c.rect.row + c.rect.rowSpan <= currentRect.row &&
					colOverlap(c.rect, currentRect),
			);
			filtered.sort(
				(a, b) =>
					b.rect.row + b.rect.rowSpan - (a.rect.row + a.rect.rowSpan) ||
					a.rect.col - b.rect.col ||
					a.segment.getLogPos() - b.segment.getLogPos(),
			);
		}

		const target = filtered[0];
		if (!target) return;
		const ordered = this._segmentsInReadingOrder();
		const targetIndex = ordered.indexOf(target.segment);
		if (targetIndex >= 0) this._focusItem(targetIndex);
	}

	onsapnext(event: jQuery.Event): void {
		event.preventDefault();
		const code = (event.originalEvent as KeyboardEvent | undefined)?.key;
		if (code === "ArrowDown") this._navigateSpatial("down");
		else this._navigateSpatial("right");
	}

	onsapprevious(event: jQuery.Event): void {
		event.preventDefault();
		const code = (event.originalEvent as KeyboardEvent | undefined)?.key;
		if (code === "ArrowUp") this._navigateSpatial("up");
		else this._navigateSpatial("left");
	}
}
