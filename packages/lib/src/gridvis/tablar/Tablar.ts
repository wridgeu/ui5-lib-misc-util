import Localization from "sap/base/i18n/Localization";
import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Control from "sap/ui/core/Control";
import UI5Element, { type MetadataOptions } from "sap/ui/core/Element";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import { InvisibleMessageMode } from "sap/ui/core/library";
import DragInfo, {
	type DragInfo$DragEndEvent,
	type DragInfo$DragStartEvent,
} from "sap/ui/core/dnd/DragInfo";
import DropInfo, {
	type DropInfo$DragOverEvent,
	type DropInfo$DropEvent,
} from "sap/ui/core/dnd/DropInfo";
import Lib from "sap/ui/core/Lib";
import NoNavigationItemDelegate from "../NoNavigationItemDelegate";
import {
	calculateDragOffset,
	calculatePosition,
	checkCollision,
	findItemAtPhysicalCell,
} from "./TablarGridHelper";
import TablarItem from "./TablarItem";
import TablarRenderer from "./TablarRenderer";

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

/** Result of a drag-and-drop operation on the Tablar. */
export interface TablarDragResult {
	/** Whether the drop was successful */
	success: boolean;
	/** Human-readable reason */
	reason: string;
}

/**
 * Bridge type that lets the renderer call the control's private
 * helpers without an unsafe cast. Structurally checked against
 * `Tablar._getRendererApi()` at compile time.
 */
export type TablarRendererApi = {
	_getFocusedItemIndex(): number;
};

/**
 * Simplified sibling of `AdvancedTablar`: CSS Grid plus drag-and-drop
 * without rotation, animation, or NearestFit placement.
 *
 * ## Visual span clamping
 *
 * When `columnSpan` or `rowSpan` would render past the explicit grid
 * tracks, the renderer clamps the visual span to the largest fitting size
 * and logs a warning. Item data is preserved. See
 * [Data validation policy](../../../README.md#data-validation-policy).
 *
 * ## Drag-drop binding hazards
 *
 * Tablar always commits a successful drop by calling `setColumn` / `setRow`
 * imperatively; there is no `dragDropAutoUpdate` toggle. With a TwoWay
 * OData binding that triggers a PATCH before any server confirmation. See
 * [Data binding hazards](../../../README.md#data-binding-hazards) for the
 * `dropRequested.preventDefault()` pattern that suppresses the imperative
 * write so the consumer can commit only after the server confirms.
 *
 * @namespace ui5.misc.util.gridvis.tablar
 * @since 0.1.0
 */
export default class Tablar extends Control {
	/**
	 * Constructs a new Tablar. Delegates to `sap.ui.core.Control`; use the
	 * {@link $TablarSettings} interface for the settings shape.
	 */
	constructor(idOrSettings?: string | $TablarSettings);
	constructor(id?: string, settings?: $TablarSettings);
	constructor(id?: string, settings?: $TablarSettings) {
		super(id, settings);
	}

	static readonly metadata: MetadataOptions = {
		library: "ui5.misc.util",
		dnd: { draggable: false, droppable: true },
		properties: {
			width: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			height: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "" },
			columns: { type: "int", group: "Dimension", defaultValue: 1 },
			/**
			 * Corner shape of the Tablar shell and each cell.
			 * `Rounded` (default) uses the theme's element border-radius so the
			 * control tracks the active theme automatically. `Sharp` forces zero
			 * border-radius for a hard-edged, industrial look.
			 */
			cornerShape: {
				type: "ui5.misc.util.gridvis.CornerShape",
				group: "Appearance",
				defaultValue: "Rounded",
			},
			/**
			 * Alignment of the header text when the property-based header path is active
			 * (i.e. when `title` is set and the `header` aggregation is empty).
			 * Maps to the `text-align` value applied inline on the header element via
			 * the `--ui5MiscUtilTablar-headerAlign` CSS custom property.
			 * Has no effect when the `header` aggregation is filled; consumer controls
			 * manage their own alignment in that case.
			 */
			headerTextAlign: {
				type: "sap.ui.core.TextAlign",
				group: "Appearance",
				defaultValue: "Begin",
			},
			rows: { type: "int", group: "Dimension", defaultValue: 1 },
			/** Optional secondary label rendered below the title. */
			subtitle: { type: "string", group: "Data", defaultValue: "" },
			/** Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios. */
			title: { type: "string", group: "Data", defaultValue: "" },
			cellWidth: {
				type: "sap.ui.layout.cssgrid.CSSGridTrack",
				group: "Dimension",
				defaultValue: "1fr",
			},
			cellHeight: {
				type: "sap.ui.layout.cssgrid.CSSGridTrack",
				group: "Dimension",
				defaultValue: "5rem",
			},
			gap: { type: "sap.ui.core.CSSSize", group: "Dimension", defaultValue: "0.25rem" },
			/** Visual-design variant for the container surface. */
			design: {
				type: "ui5.misc.util.gridvis.Design",
				group: "Appearance",
				defaultValue: "Grey",
			},
			dragDropEnabled: { type: "boolean", group: "Behavior", defaultValue: false },
			/**
			 * Predicate that restricts which grid positions accept a drop.
			 * Called during drag indicator movement and before drop execution.
			 *
			 * Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
			 * Returns true to allow or false to block. When blocked, the
			 * indicator shows "blocked". The dropRequested event still fires
			 * for event-based handling.
			 *
			 * `occupyingItems` lists the items already inside the drop
			 * footprint; empty for a plain move, populated when a swap is
			 * on the table.
			 */
			dropFilter: { type: "function", group: "Behavior", defaultValue: null },
			dropSwapEnabled: { type: "boolean", group: "Behavior", defaultValue: false },
			/** Whether to show a debug grid overlay visualizing all cell positions */
			showGrid: { type: "boolean", group: "Behavior", defaultValue: false },
		},
		defaultAggregation: "items",
		aggregations: {
			/**
			 * Custom header content. When non-empty, overrides the default
			 * header rendering driven by `title` / `subtitle` /
			 * `headerTextAlign`. Drop a `Title` element with your own
			 * `textAlign` here for one-off styling, or any combination of
			 * controls for richer header content (status badges, icons, etc.).
			 *
			 * For toolbars or buttons in the header chrome, prefer wrapping
			 * the Tablar in a `sap.m.Panel` and using its `headerToolbar`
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
			items: {
				type: "ui5.misc.util.gridvis.tablar.TablarItem",
				multiple: true,
				singularName: "item",
				dnd: { draggable: true, droppable: false, layout: "Horizontal" },
			},
		},
		associations: {
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
		},
		events: {
			/**
			 * Fired when a grid cell is clicked or tapped. When the click lands
			 * on an item, `column` and `row` report the item's logical anchor
			 * (`item.getColumn()` / `item.getRow()`), matching
			 * `sap.m.List#itemPress` semantics. For empty-cell hits, `item` is
			 * omitted (the parameter is `undefined`) and `column` / `row` are
			 * the pixel-mapped logical coordinates of the clicked cell.
			 */
			press: {
				parameters: {
					/** 1-based logical column. Equals `item.getColumn()` when an item was hit. */
					column: { type: "int" },
					/** 1-based logical row. Equals `item.getRow()` when an item was hit. */
					row: { type: "int" },
					/** The TablarItem at this position, or `undefined` for empty-cell hits. */
					item: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					/** The native browser event. */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired when a drag operation begins (mouse drag-start or keyboard
			 * pickup via Space). Call `preventDefault()` to block the drag from
			 * starting at all. Useful for per-item or per-condition gating
			 * (e.g. read-only items, locked model state) where letting the user
			 * begin a drag and then rejecting at drop time would feel late.
			 *
			 * Not fired for items whose `locked` property is `true`. Use the `locked`
			 * property (bindable on `TablarItem`) for per-item lock semantics
			 * rather than filtering in this handler; `locked` also covers swap-target
			 * blocking.
			 */
			dragStart: {
				allowPreventDefault: true,
				parameters: {
					draggedItem: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					sourceColumn: { type: "int" },
					sourceRow: { type: "int" },
					/**
					 * The native event that originated this action. `DragEvent` for
					 * mouse drag-start, `KeyboardEvent` for keyboard pickup (Space),
					 * `undefined` for implicit-cancel paths (focusout, dimension
					 * setters). Consumers narrowing on type should use `instanceof`.
					 */
					browserEvent: { type: "object" },
				},
			},
			dragEnd: {
				parameters: {
					draggedItem: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					/**
					 * The native event that ended the drag. `DragEvent` for mouse,
					 * `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
					 * `undefined` for implicit-cancel paths (focusout, dimension
					 * setters).
					 */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired before a drop action is executed. Call `preventDefault()`
			 * to deny the drop.
			 *
			 * `preventDefault()` must be called synchronously inside the
			 * handler. UI5's event system evaluates the prevent-default flag
			 * the moment the handler returns, so calling `preventDefault()`
			 * after `await` (or from a `setTimeout`) commits the drop
			 * regardless. Resolve any async permission check before firing
			 * the drop, or veto via `dropFilter` (which runs earlier in the
			 * drag-over loop).
			 */
			dropRequested: {
				allowPreventDefault: true,
				parameters: {
					draggedItem: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					targetColumn: { type: "int" },
					targetRow: { type: "int" },
					occupyingItems: { type: "ui5.misc.util.gridvis.tablar.TablarItem[]" },
					action: { type: "string" },
					/**
					 * The native event that originated this action. `DragEvent` for
					 * mouse drop, `KeyboardEvent` for keyboard drop (Space).
					 */
					browserEvent: { type: "object" },
				},
			},
			drop: {
				parameters: {
					draggedItem: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					sourceColumn: { type: "int" },
					sourceRow: { type: "int" },
					targetColumn: { type: "int" },
					targetRow: { type: "int" },
					occupyingItems: { type: "ui5.misc.util.gridvis.tablar.TablarItem[]" },
					result: { type: "object" },
					/**
					 * The native event that originated this action. `DragEvent` for
					 * mouse drop, `KeyboardEvent` for keyboard drop (Space).
					 */
					browserEvent: { type: "object" },
				},
			},
		},
	};

	static readonly renderer = TablarRenderer;

	private _focusedItemIndex!: number;
	private _rendererApi: TablarRendererApi | null = null;
	private _itemNavigation!: NoNavigationItemDelegate | undefined;
	private _domListenerController: AbortController | undefined;
	/**
	 * DragInfo and DropInfo are created and destroyed together as a single
	 * unit when `dragDropEnabled` toggles. Holding them in one field makes
	 * that co-creation invariant load-bearing at the type level.
	 */
	private _dndConfig: { drag: DragInfo; drop: DropInfo } | undefined;
	private _resourceBundle: ResourceBundle | undefined;
	private _invisibleMessage: InvisibleMessage | undefined;
	private _keyboardDragState:
		| {
				draggedItem: TablarItem;
				indicatorColumn: number;
				indicatorRow: number;
				indicatorAction: "move" | "swap" | "blocked";
				sourceItemElement: HTMLElement | null;
		  }
		| undefined;
	private _dropIndicatorState:
		| {
				action: "move" | "swap" | "blocked";
				targetColumn: number;
				targetRow: number;
				occupyingItems: TablarItem[];
				swapPos?: { column: number; row: number };
		  }
		| undefined;
	// Dedup token for indicator live-region announcements. Shared by the
	// keyboard and mouse drag paths so _updateDropIndicator can announce
	// state transitions once, regardless of how often it's called (mouse
	// dragover fires on every cursor move).
	private _lastAnnouncedIndicator: string | undefined;

	init(): void {
		super.init();
		this._focusedItemIndex = 0;
		// @ts-expect-error: DOM refs are set in onAfterRendering.
		this._itemNavigation = new NoNavigationItemDelegate(null, []);
		this._itemNavigation.setCycling(false);
		this.addEventDelegate(this._itemNavigation);
	}

	/**
	 * Sets the number of columns in the grid.
	 *
	 * Cancels any active keyboard drag before applying the change, because
	 * the indicator coordinates and `_keyboardDragState` are bound to the
	 * old grid dimensions and become invalid the moment the column count
	 * shifts under an in-flight session.
	 *
	 * @param value - New column count (default 1)
	 * @returns Reference to `this` for method chaining
	 */
	setColumns(value: number): this {
		if (value !== this.getColumns() && this._keyboardDragState) {
			this._cancelKeyboardDrag();
		}
		this.setProperty("columns", value);
		return this;
	}

	/**
	 * Sets the number of rows in the grid.
	 *
	 * Cancels any active keyboard drag before applying the change, for the
	 * same reason {@link setColumns} does.
	 *
	 * @param value - New row count (default 1)
	 * @returns Reference to `this` for method chaining
	 */
	setRows(value: number): this {
		if (value !== this.getRows() && this._keyboardDragState) {
			this._cancelKeyboardDrag();
		}
		this.setProperty("rows", value);
		return this;
	}

	/**
	 * Bridge accessor used by the renderer only. Underscore-prefixed to
	 * signal private-by-convention; the `TablarRendererApi` structural
	 * type lets the renderer call it without an unsafe cast.
	 *
	 * @internal
	 */
	_getRendererApi(): TablarRendererApi {
		if (!this._rendererApi) {
			this._rendererApi = {
				_getFocusedItemIndex: () => this._focusedItemIndex,
			};
		}
		return this._rendererApi;
	}

	/**
	 * Resolves the inner `.ui5MiscUtilTablar__grid` element that holds the
	 * CSS Grid, role=list, and the item cells. The control's own DOM ref
	 * (`getDomRef()`) is the outer flex wrapper that also holds the optional
	 * header block; pixel-to-cell math, computed-style track parsing, and the
	 * indicator overlay all need the inner grid. Resolved via the renderer's
	 * stable `-grid` id suffix so a nested `Tablar` placed inside the `header`
	 * aggregation cannot be picked up by mistake. Returns `null` before first
	 * render.
	 *
	 * @internal
	 */
	private _getGridDomRef(): HTMLElement | null {
		return this.getDomRef("grid") as HTMLElement | null;
	}

	/**
	 * Constrains the framework `On`-position drop-zone indicator
	 * (`.sapUiDnDIndicator`, painted by `sap.ui.core.dnd.DragAndDrop`) to the
	 * bordered shell rather than the full root DOM ref. Without this hook the
	 * indicator falls back to `getBoundingClientRect()` on the outer wrapper,
	 * which since the header was added covers the title/subtitle band on top of
	 * the shell. The shell is the actual drop surface; aligning the framework
	 * indicator with it removes the visual artifact during drag.
	 *
	 * Returns the root rect as a safe fallback before first render or if the
	 * shell node cannot be resolved.
	 *
	 * @returns Drop-area rectangle in viewport coordinates.
	 * @internal
	 */
	public getDropAreaRect(): DOMRect {
		const root = this.getDomRef() as HTMLElement | null;
		const shell = root?.querySelector(
			":scope > .ui5MiscUtilTablar__shell",
		) as HTMLElement | null;
		return (shell ?? root)!.getBoundingClientRect();
	}

	/**
	 * Check whether a rectangle of the given span fits at the given position on
	 * this grid, and if not, which existing items would collide.
	 *
	 * Read-only. The method never mutates the control or its items.
	 *
	 * Coordinates are 1-based logical grid coordinates. Typical use is
	 * consumer-driven validation before committing a position or span change.
	 *
	 * @param column - 1-based target column
	 * @param row - 1-based target row
	 * @param columnSpan - Number of columns the rectangle spans
	 * @param rowSpan - Number of rows the rectangle spans
	 * @param excludeId - Optional id of an item to ignore during the scan
	 * @returns `{ fits: true, collidingItems: [] }` when the rectangle fits;
	 *          `{ fits: false, collidingItems: [...] }` when it overlaps existing
	 *          items; `{ fits: false, collidingItems: [] }` when the rectangle is
	 *          out of grid bounds.
	 */
	checkPlacement(
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		excludeId?: string,
	): { fits: boolean; collidingItems: TablarItem[] } {
		const { fits, occupyingItems } = checkCollision(
			column,
			row,
			columnSpan,
			rowSpan,
			this.getColumns(),
			this.getRows(),
			this.getItems(),
			excludeId,
		);
		return { fits, collidingItems: occupyingItems };
	}

	onBeforeRendering(): void {
		if (this._keyboardDragState && this._keyboardDragState.draggedItem.getLocked()) {
			this._cancelKeyboardDrag();
		}
		const enabled = this.getDragDropEnabled();
		if (enabled && !this._dndConfig) {
			const drag = new DragInfo({ sourceAggregation: "items" });
			drag.attachDragStart(this._onDragStart, this);
			drag.attachDragEnd(this._onDragEnd, this);
			const drop = new DropInfo();
			drop.attachDragOver(this._onDragOver, this);
			drop.attachDrop(this._onDrop, this);
			this.addDragDropConfig(drag);
			this.addDragDropConfig(drop);
			this._dndConfig = { drag, drop };
		} else if (!enabled && this._dndConfig) {
			// Cancel any in-flight keyboard drag so consumers see dragEnd and
			// the item's --keyboardDragging class + indicator DOM are cleared
			// before the DnD configs disappear. Mouse sessions end implicitly
			// when UI5 tears down the DragInfo/DropInfo.
			if (this._keyboardDragState) this._cancelKeyboardDrag();

			const { drag, drop } = this._dndConfig;
			this.removeDragDropConfig(drag);
			this.removeDragDropConfig(drop);
			drag.destroy();
			drop.destroy();
			this._dndConfig = undefined;
		}
	}

	onAfterRendering(): void {
		// The drop-indicator element is renderer-owned (see TablarRenderer's
		// `renderIndicatorOverlay`) and resolved by id via `getDomRef`, so no
		// stale-ref cleanup is needed. Reset only the per-drag indicator state
		// and the announce-dedup token: items may have moved across the
		// re-render, so the next `_updateDropIndicator` should re-validate
		// and the next `_announceIndicator` should speak rather than dedup
		// against a now-stale token. Keyboard drag cancellation itself is
		// handled explicitly by the setColumns/setRows setters.
		this._dropIndicatorState = undefined;
		this._lastAnnouncedIndicator = undefined;

		const items = this.getItems();
		if (items.length > 0) {
			this._focusedItemIndex = Math.min(this._focusedItemIndex, items.length - 1);
		} else {
			// When the aggregation empties, leaving _focusedItemIndex at its
			// old value would point past the end after the next setItems(),
			// and the focusin listener would mis-record indices relative to
			// the new array.
			this._focusedItemIndex = 0;
		}

		const domRef = this.getDomRef() as HTMLElement | null;
		if (this._itemNavigation && domRef) {
			const itemDomRefs = items
				.map((it) => it.getDomRef() as HTMLElement | null)
				.filter((el): el is HTMLElement => el !== null);
			// Pre-seed iFocusedIndex so setItemDomRefs preserves the roving
			// tabindex emitted by the renderer (when iFocusedIndex is -1,
			// setItemDomRefs resets all tabindex="0" items to -1).
			(this._itemNavigation as unknown as { iFocusedIndex: number }).iFocusedIndex =
				this._focusedItemIndex;
			this._itemNavigation.setRootDomRef(domRef);
			this._itemNavigation.setItemDomRefs(itemDomRefs);
			this._itemNavigation.setSelectedIndex(this._focusedItemIndex);
		}

		// apiVersion 4 patches DOM in place; abort prior listeners to avoid accumulation.
		this._domListenerController?.abort();
		this._domListenerController = new AbortController();
		const { signal } = this._domListenerController;

		if (domRef) {
			// Closure captures the same `items` snapshot that was passed to
			// `setItemDomRefs`, so the index we store stays consistent with
			// `ItemNavigation.iFocusedIndex` even if the aggregation mutates
			// before the next render replaces this listener.
			const itemsSnapshot = items;
			domRef.addEventListener(
				"focusin",
				(e: FocusEvent) => {
					const target = e.target as HTMLElement;
					const idx = itemsSnapshot.findIndex((it) => it.getDomRef()?.contains(target));
					if (idx >= 0) this._focusedItemIndex = idx;
				},
				{ signal },
			);

			domRef.addEventListener(
				"focusout",
				(e: FocusEvent) => {
					if (this._keyboardDragState) {
						const related = e.relatedTarget as HTMLElement | null;
						if (!related || !domRef.contains(related)) {
							this._cancelKeyboardDrag();
						}
					}
				},
				{ signal },
			);
		}
	}

	/**
	 * Handle tap (UI5's mouse + touch unified pseudo-event). Dispatch shape
	 * mirrors `sap.f.GridContainer` and `sap.m.ListBase`: the rendered DOM is
	 * the source of truth (`__grid` is the cell surface; the optional header
	 * block above it is not), the hit item is resolved via
	 * {@link UI5Element.closestTo}, and pixel math runs only when the click
	 * missed every item.
	 *
	 * Listening on `tap` (not `click`) is required for the cooperative
	 * `setMarked` / `isMarked` protocol to work: child controls call
	 * `oEvent.setMarked()` inside their own `ontap`, and that marking is only
	 * visible on the same `jQuery.Event` instance. The DOM `click` event is a
	 * separate object and never sees the tap-time marking.
	 *
	 * Cooperative guards mirror the UI5 1.127 baseline:
	 * - `isMarked` lets nested interactive controls inside a cell suppress the
	 *   parent press, matching `sap.m/ListItemBase.js:1021,1103,…` and
	 *   `sap.ui.table/extensions/Pointer.js:597` (1.132).
	 * - the text-selection guard prevents drag-to-select inside a cell from
	 *   firing a cell activation on mouseup, matching
	 *   `sap.m/ListItemBase.js:961-976` and
	 *   `sap.ui.table/extensions/Pointer.js:631`.
	 */
	ontap(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;

		const gridDom = this._getGridDomRef();
		if (!gridDom) return;

		const target = (event.target ?? null) as HTMLElement | null;
		if (!target || !gridDom.contains(target)) return;

		if ((window.getSelection()?.toString().length ?? 0) > 0) return;

		const nativeEvent = (event.originalEvent ?? event) as Event;

		const nearest = UI5Element.closestTo(target);
		const hitItem =
			nearest instanceof TablarItem && nearest.getParent() === this ? nearest : undefined;

		if (hitItem) {
			this.firePress({
				column: hitItem.getColumn(),
				row: hitItem.getRow(),
				item: hitItem,
				browserEvent: nativeEvent,
			});
			return;
		}

		// Empty-cell hit: map pixel coords to logical (col, row). Coords
		// come off the wrapper rather than the unwrapped originalEvent:
		// on the touch path, UI5's tap normalisation copies clientX/Y
		// from changedTouches[0] onto the wrapper, while the raw
		// TouchEvent itself carries no top-level client coords.
		const { clientX, clientY } = event;
		if (clientX === undefined || clientY === undefined) return;

		const rect = gridDom.getBoundingClientRect();
		const geom = this._readGridGeometry();
		const x = clientX - rect.left - geom.padLeft;
		const y = clientY - rect.top - geom.padTop;
		const pos = calculatePosition(
			geom.colTracks,
			geom.rowTracks,
			geom.colGap,
			geom.rowGap,
			x,
			y,
		);

		this.firePress({
			column: pos.column,
			row: pos.row,
			browserEvent: nativeEvent,
		});
	}

	private _onDragStart(event: DragInfo$DragStartEvent): void {
		const draggedItem = event.getParameter("target") as TablarItem | undefined;
		if (!draggedItem) return;

		if (draggedItem.getLocked()) {
			event.preventDefault();
			return;
		}

		const browserEvent = event.getParameter("browserEvent");

		const allowed = this.fireDragStart({
			draggedItem,
			sourceColumn: draggedItem.getColumn(),
			sourceRow: draggedItem.getRow(),
			browserEvent,
		});

		if (!allowed) {
			event.preventDefault();
			return;
		}

		const dragSession = event.getParameter("dragSession") as
			| { setComplexData(k: string, v: unknown): void }
			| undefined;
		if (dragSession) {
			// Cache the parsed geometry so _onDragOver / _onDrop skip the
			// forced-sync-layout caused by getComputedStyle on every mouse
			// event. Geometry is stable for the lifetime of the drag (property
			// setters that would change tracks, gap, or padding invalidate
			// the control, which cancels the drag first).
			const geom = this._readGridGeometry();
			dragSession.setComplexData("tablarGeometry", geom);
			dragSession.setComplexData("tablarDragged", draggedItem);

			// Cache the grab position so _onDragOver can compute the drag offset.
			const be = browserEvent as { clientX?: number; clientY?: number } | undefined;
			const gridDom = this._getGridDomRef();
			if (gridDom && be?.clientX != null && be.clientY != null) {
				const rect = gridDom.getBoundingClientRect();
				const grabPos = calculatePosition(
					geom.colTracks,
					geom.rowTracks,
					geom.colGap,
					geom.rowGap,
					be.clientX - rect.left - geom.padLeft,
					be.clientY - rect.top - geom.padTop,
				);
				dragSession.setComplexData("tablarStartPos", grabPos);
			}
		}
	}

	private _onDragEnd(event: DragInfo$DragEndEvent): void {
		this._clearDropIndicator();
		const dragSession = event.getParameter("dragSession") as
			| { getComplexData(k: string): unknown }
			| undefined;
		const item = dragSession?.getComplexData("tablarDragged") as TablarItem | undefined;
		const browserEvent = event.getParameter("browserEvent");
		if (item) {
			this.fireDragEnd({ draggedItem: item, browserEvent });
		}
	}

	private _onDragOver(event: DropInfo$DragOverEvent): void {
		const dragSession = event.getParameter("dragSession") as
			| {
					getComplexData(k: string): unknown;
					setComplexData(k: string, v: unknown): void;
			  }
			| undefined;
		const browserEvent = event.getParameter("browserEvent") as
			| { clientX: number; clientY: number }
			| undefined;
		if (!dragSession || !browserEvent) return;

		const draggedItem = dragSession.getComplexData("tablarDragged") as TablarItem | undefined;
		if (!draggedItem) return;

		const gridDom = this._getGridDomRef();
		if (!gridDom) return;

		const cachedGeom = dragSession.getComplexData("tablarGeometry") as
			| ReturnType<Tablar["_readGridGeometry"]>
			| undefined;

		// Reuse a single getBoundingClientRect read for both the
		// out-of-grid check and the pixel-to-cell math, so the hot path has
		// exactly one forced-sync-layout boundary per dragover and zero
		// computed-style reads (geometry was cached at dragstart).
		const rect = gridDom.getBoundingClientRect();
		const geom = cachedGeom ?? this._readGridGeometry();
		const xRel = browserEvent.clientX - rect.left;
		const yRel = browserEvent.clientY - rect.top;

		// Compute grab position from cached start (stored in dragSession at dragstart)
		const startPos = dragSession.getComplexData("tablarStartPos") as
			| { column: number; row: number }
			| undefined;

		// If the cursor is outside the pixel extent of the explicit grid
		// tracks (e.g. over the container's decorative padding/background),
		// clear the indicator and bail out. Without this, findTrackIndex
		// clamps out-of-range positions to the first/last track, pinning
		// the indicator at an edge regardless of cursor position, which
		// feels like the drag is "stuck".
		const colCount = geom.colTracks.length;
		const rowCount = geom.rowTracks.length;
		let totalColsPx = geom.colGap * Math.max(0, colCount - 1);
		for (let i = 0; i < colCount; i++) totalColsPx += geom.colTracks[i];
		let totalRowsPx = geom.rowGap * Math.max(0, rowCount - 1);
		for (let i = 0; i < rowCount; i++) totalRowsPx += geom.rowTracks[i];
		if (
			xRel - geom.padLeft < 0 ||
			yRel - geom.padTop < 0 ||
			xRel - geom.padLeft > totalColsPx ||
			yRel - geom.padTop > totalRowsPx
		) {
			this._clearDropIndicator();
			return;
		}

		const dropPos = calculatePosition(
			geom.colTracks,
			geom.rowTracks,
			geom.colGap,
			geom.rowGap,
			xRel - geom.padLeft,
			yRel - geom.padTop,
		);

		const offset =
			startPos != null
				? calculateDragOffset(
						draggedItem.getColumn(),
						draggedItem.getRow(),
						startPos.column,
						startPos.row,
					)
				: { offsetColumn: 0, offsetRow: 0 };

		const targetCol = dropPos.column + offset.offsetColumn;
		const targetRow = dropPos.row + offset.offsetRow;

		// Collision check to obtain occupyingItems for the indicator; action is
		// resolved separately so dropFilter can be applied cleanly.
		const { occupyingItems } = checkCollision(
			targetCol,
			targetRow,
			draggedItem.getColumnSpan(),
			draggedItem.getRowSpan(),
			this.getColumns(),
			this.getRows(),
			this.getItems(),
			draggedItem.getId(),
		);

		const resolved = this._resolveDropAction(draggedItem, targetCol, targetRow);
		let action = resolved.action;

		const filter = this.getDropFilter();
		if (action !== "blocked" && typeof filter === "function") {
			if (!filter(draggedItem, targetCol, targetRow, occupyingItems)) {
				action = "blocked";
			}
		}

		this._updateDropIndicator(
			action,
			targetCol,
			targetRow,
			occupyingItems,
			draggedItem,
			resolved.swapPos,
		);
	}

	/**
	 * Resolves the drop action for a given target cell, independent of dropFilter.
	 * Returns "move", "swap", or "blocked".
	 */
	private _resolveDropAction(
		draggedItem: TablarItem,
		targetCol: number,
		targetRow: number,
	): { action: "move" | "swap" | "blocked"; swapPos?: { column: number; row: number } } {
		const colSpan = draggedItem.getColumnSpan();
		const rowSpan = draggedItem.getRowSpan();
		const items = this.getItems();
		const cols = this.getColumns();
		const rows = this.getRows();

		// Hard bounds check first: if the dragged item's footprint would
		// spill off the grid at the target position, no action is valid
		// (neither move nor swap; both options would render items off-grid).
		if (
			targetCol < 1 ||
			targetRow < 1 ||
			targetCol + colSpan - 1 > cols ||
			targetRow + rowSpan - 1 > rows
		) {
			return { action: "blocked" };
		}

		const collision = checkCollision(
			targetCol,
			targetRow,
			colSpan,
			rowSpan,
			cols,
			rows,
			items,
			draggedItem.getId(),
		);

		if (collision.fits) {
			return { action: "move" };
		}

		if (this.getDropSwapEnabled() && collision.occupyingItems.length === 1) {
			const occItem = collision.occupyingItems[0];
			if (occItem.getLocked()) {
				return { action: "blocked" };
			}
			const otherItems = items.filter(
				(it) => it.getId() !== draggedItem.getId() && it.getId() !== occItem.getId(),
			);
			const occCS = occItem.getColumnSpan();
			const occRS = occItem.getRowSpan();
			const srcCol = draggedItem.getColumn();
			const srcRow = draggedItem.getRow();

			// Find an anchor for the occupant such that its footprint
			// contains the dragged's source cell. For a 1×1 occupant this
			// is exactly the source; for multi-span occupants it's any
			// anchor in the range (src - span + 1 … src). Prefer the
			// literal anchor-swap (anchor = source) first, then shift.
			const minAc = Math.max(1, srcCol - occCS + 1);
			const maxAc = Math.min(srcCol, cols - occCS + 1);
			const minAr = Math.max(1, srcRow - occRS + 1);
			const maxAr = Math.min(srcRow, rows - occRS + 1);

			const overlapsDraggedAt = (ac: number, ar: number): boolean => {
				const overlapsCol = !(targetCol >= ac + occCS || ac >= targetCol + colSpan);
				const overlapsRow = !(targetRow >= ar + occRS || ar >= targetRow + rowSpan);
				return overlapsCol && overlapsRow;
			};

			// Search anchors, preferring ones closest to the literal swap.
			const candidates: Array<{ col: number; row: number; dist: number }> = [];
			for (let ar = minAr; ar <= maxAr; ar++) {
				for (let ac = minAc; ac <= maxAc; ac++) {
					const dist = Math.abs(srcCol - ac) + Math.abs(srcRow - ar);
					candidates.push({ col: ac, row: ar, dist });
				}
			}
			candidates.sort((a, b) => a.dist - b.dist);

			for (const cand of candidates) {
				if (overlapsDraggedAt(cand.col, cand.row)) continue;
				const fit = checkCollision(
					cand.col,
					cand.row,
					occCS,
					occRS,
					cols,
					rows,
					otherItems,
				);
				if (fit.fits) {
					return { action: "swap", swapPos: { column: cand.col, row: cand.row } };
				}
			}
			return { action: "blocked" };
		}

		return { action: "blocked" };
	}

	private _onDrop(event: DropInfo$DropEvent): void {
		const state = this._dropIndicatorState;

		// UI5 populates "draggedControl" directly on the drop event. This is
		// the primary source; fall back to the dragSession's complexData in
		// case the event shape ever regresses.
		let draggedItem = event.getParameter("draggedControl") as TablarItem | undefined;
		if (!draggedItem) {
			const dragSession = event.getParameter("dragSession") as
				| { getComplexData(k: string): unknown }
				| undefined;
			draggedItem = dragSession?.getComplexData("tablarDragged") as TablarItem | undefined;
		}

		if (!draggedItem || !state) {
			this._clearDropIndicator();
			return;
		}

		const sourceColumn = draggedItem.getColumn();
		const sourceRow = draggedItem.getRow();
		const browserEvent = event.getParameter("browserEvent");

		const allowed = this.fireDropRequested({
			draggedItem,
			targetColumn: state.targetColumn,
			targetRow: state.targetRow,
			occupyingItems: state.occupyingItems,
			action: state.action,
			browserEvent,
		});

		let result: TablarDragResult;
		if (!allowed) {
			result = { success: false, reason: "Denied by consumer" };
		} else if (state.action === "blocked") {
			result = { success: false, reason: "Blocked" };
		} else {
			this._applyMoveOrSwap(
				draggedItem,
				state.targetColumn,
				state.targetRow,
				state.occupyingItems,
				state.action,
				state.swapPos,
			);
			result = { success: true, reason: state.action === "move" ? "Moved" : "Swapped" };
		}

		this.fireDrop({
			draggedItem,
			sourceColumn,
			sourceRow,
			targetColumn: state.targetColumn,
			targetRow: state.targetRow,
			occupyingItems: state.occupyingItems,
			result,
			browserEvent,
		});

		if (result.success) {
			this._announce(
				"TABLAR_A11Y_DROPPED",
				draggedItem.getKey(),
				state.targetColumn,
				state.targetRow,
			);
		}

		this._clearDropIndicator();
	}

	private _applyMoveOrSwap(
		draggedItem: TablarItem,
		targetColumn: number,
		targetRow: number,
		occupying: TablarItem[],
		action: "move" | "swap",
		swapPos?: { column: number; row: number },
	): void {
		if (action === "swap" && occupying[0]) {
			const occTargetCol = swapPos?.column ?? draggedItem.getColumn();
			const occTargetRow = swapPos?.row ?? draggedItem.getRow();
			occupying[0].setColumn(occTargetCol);
			occupying[0].setRow(occTargetRow);
		}
		draggedItem.setColumn(targetColumn);
		draggedItem.setRow(targetRow);
	}

	private _updateDropIndicator(
		action: "move" | "swap" | "blocked",
		targetColumn: number,
		targetRow: number,
		occupyingItems: TablarItem[],
		draggedItem: TablarItem,
		swapPos?: { column: number; row: number },
	): void {
		// First call of a fresh drag (state was cleared by `_clearDropIndicator`
		// or `onAfterRendering`): sync the overlay's grid template and padding
		// to the grid's resolved computed values once. The overlay (`position:
		// absolute; inset: 0`) covers the grid's full box including padding,
		// and its flex tracks would otherwise resolve to different pixel widths
		// than the grid's tracks, causing horizontal drift across columns.
		const isStartOfDrag = !this._dropIndicatorState;
		this._dropIndicatorState = { action, targetColumn, targetRow, occupyingItems, swapPos };

		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		if (!indicator) return;
		if (isStartOfDrag) this._syncIndicatorOverlayTracks();

		indicator.classList.remove("ui5MiscUtilTablarDropIndicator--hidden");
		indicator.style.gridColumn = `${targetColumn} / span ${draggedItem.getColumnSpan()}`;
		indicator.style.gridRow = `${targetRow} / span ${draggedItem.getRowSpan()}`;
		indicator.classList.toggle("ui5MiscUtilTablarDropIndicator--valid", action === "move");
		indicator.classList.toggle("ui5MiscUtilTablarDropIndicator--swap", action === "swap");
		indicator.classList.toggle("ui5MiscUtilTablarDropIndicator--blocked", action === "blocked");

		if (!this._resourceBundle) {
			this._resourceBundle = Lib.getResourceBundleFor("ui5.misc.util") as
				| ResourceBundle
				| undefined;
		}
		const textKeys: Record<string, string> = {
			move: "TABLAR_DROP_MOVE",
			swap: "TABLAR_DROP_SWAP",
			blocked: "TABLAR_DROP_BLOCKED",
		};
		indicator.textContent = this._resourceBundle?.getText(textKeys[action]) ?? action;

		this._announceIndicator(action, targetColumn, targetRow, occupyingItems);
	}

	private _syncIndicatorOverlayTracks(): void {
		const gridDom = this._getGridDomRef();
		const overlay = this.getDomRef("indicatorOverlay") as HTMLElement | null;
		if (!gridDom || !overlay) return;
		const gridStyle = window.getComputedStyle(gridDom);
		overlay.style.gridTemplateColumns = gridStyle.gridTemplateColumns;
		overlay.style.gridTemplateRows = gridStyle.gridTemplateRows;
		overlay.style.gap = gridStyle.gap || `${gridStyle.rowGap} ${gridStyle.columnGap}`;
		overlay.style.padding = `${gridStyle.paddingTop} ${gridStyle.paddingRight} ${gridStyle.paddingBottom} ${gridStyle.paddingLeft}`;
	}

	/**
	 * Announces an indicator state transition to the screen reader. Dedup
	 * via `_lastAnnouncedIndicator` keeps the mouse-dragover path from
	 * spamming the live region on every pixel. Only real transitions
	 * (action change, cell change, or swap partner change) speak up.
	 */
	private _announceIndicator(
		action: "move" | "swap" | "blocked",
		column: number,
		row: number,
		occupyingItems: TablarItem[],
	): void {
		const partnerKey =
			action === "swap" && occupyingItems.length > 0 ? occupyingItems[0].getKey() : "";
		const token = `${action}:${column}:${row}:${partnerKey}`;
		if (this._lastAnnouncedIndicator === token) return;
		this._lastAnnouncedIndicator = token;

		if (action === "swap" && occupyingItems.length > 0) {
			this._announce("TABLAR_A11Y_INDICATOR_SWAP", column, row, partnerKey);
		} else if (action === "move") {
			this._announce("TABLAR_A11Y_INDICATOR_MOVE", column, row);
		} else {
			this._announce("TABLAR_A11Y_INDICATOR_BLOCKED", column, row);
		}
	}

	private _clearDropIndicator(): void {
		// The indicator element is renderer-owned and resolved by id; hide it
		// and reset its per-drag inline styles/state classes instead of
		// removing it from the DOM.
		const indicator = this.getDomRef("dropIndicator") as HTMLElement | null;
		if (indicator) {
			indicator.classList.add("ui5MiscUtilTablarDropIndicator--hidden");
			indicator.classList.remove(
				"ui5MiscUtilTablarDropIndicator--valid",
				"ui5MiscUtilTablarDropIndicator--swap",
				"ui5MiscUtilTablarDropIndicator--blocked",
			);
			indicator.style.gridColumn = "";
			indicator.style.gridRow = "";
			indicator.textContent = "";
		}
		this._dropIndicatorState = undefined;
		this._lastAnnouncedIndicator = undefined;
	}

	/**
	 * Reads the grid's geometry (track pixel sizes, gaps, and padding) in a
	 * single `getComputedStyle` pass. Tracks are parsed to `number[]` here so
	 * the drag hot path (`_onDragOver`) can skip per-frame regex parsing.
	 *
	 * Callers on the mouse-drag hot path cache the result in the dragSession
	 * and reuse it across every dragover frame; geometry cannot change
	 * mid-drag because dimension setters cancel the drag first.
	 */
	private _readGridGeometry(): {
		colTracks: number[];
		rowTracks: number[];
		colGap: number;
		rowGap: number;
		padLeft: number;
		padTop: number;
	} {
		const gridDom = this._getGridDomRef();
		if (!gridDom) {
			return {
				colTracks: [],
				rowTracks: [],
				colGap: 0,
				rowGap: 0,
				padLeft: 0,
				padTop: 0,
			};
		}
		const style = window.getComputedStyle(gridDom);
		const parseTracks = (s: string): number[] =>
			s
				.split(/\s+/)
				.filter(Boolean)
				.map((t) => Number.parseFloat(t))
				.filter((n) => Number.isFinite(n));
		const parsePx = (s: string): number => {
			const n = Number.parseFloat(s);
			return Number.isFinite(n) ? n : 0;
		};
		return {
			colTracks: parseTracks(style.gridTemplateColumns),
			rowTracks: parseTracks(style.gridTemplateRows),
			colGap: parsePx(style.columnGap),
			rowGap: parsePx(style.rowGap),
			padLeft: parsePx(style.paddingLeft),
			padTop: parsePx(style.paddingTop),
		};
	}

	/** Moves focus to the item at `index`. Roving tabindex is handled by {@link NoNavigationItemDelegate}. */
	private _focusItem(index: number): void {
		const items = this.getItems();
		if (index < 0 || index >= items.length) return;

		const nextDom = items[index]?.getDomRef();
		if (nextDom) {
			(nextDom as HTMLElement).focus();
		}

		this._focusedItemIndex = index;
	}

	/**
	 * Navigate to the next item in a physical direction.
	 *
	 * For right/left: steps from the right/left edge of the focused item's
	 * footprint by ±1 cell. For up/down: steps from the bottom/top edge.
	 * Finds the item that occupies the target cell; if found, focuses it.
	 * If the target cell is out of bounds or empty, does nothing (no wrap).
	 *
	 * @param deltaCol - -1 or +1 (horizontal) or 0 (vertical)
	 * @param deltaRow - -1 or +1 (vertical) or 0 (horizontal)
	 */
	private _navigateDirection(deltaCol: number, deltaRow: number): void {
		const isVertical = deltaRow !== 0;
		const isHorizontal = deltaCol !== 0;
		if (isVertical === isHorizontal) return;

		const items = this.getItems();
		const focused = items[this._focusedItemIndex];
		if (!focused) return;

		const cols = this.getColumns();
		const rows = this.getRows();
		const focusedId = focused.getId();

		const col = focused.getColumn();
		const row = focused.getRow();
		const colSpan = focused.getColumnSpan();
		const rowSpan = focused.getRowSpan();

		let primary: number;
		let primaryLimit: number;
		let primaryStep: number;
		let scanStart: number;
		let scanEnd: number;

		if (isVertical) {
			primary = deltaRow > 0 ? row + rowSpan : row - 1;
			primaryLimit = deltaRow > 0 ? rows : 1;
			primaryStep = deltaRow;
			scanStart = col;
			scanEnd = col + colSpan - 1;
		} else {
			primary = deltaCol > 0 ? col + colSpan : col - 1;
			primaryLimit = deltaCol > 0 ? cols : 1;
			primaryStep = deltaCol;
			scanStart = row;
			scanEnd = row + rowSpan - 1;
		}

		const maxIterations = Math.max(rows, cols);
		for (let i = 0; i < maxIterations; i++) {
			if (primaryStep > 0 && primary > primaryLimit) return;
			if (primaryStep < 0 && primary < primaryLimit) return;

			for (let scan = scanStart; scan <= scanEnd; scan++) {
				const targetCol = isVertical ? scan : primary;
				const targetRow = isVertical ? primary : scan;
				const found = findItemAtPhysicalCell(targetCol, targetRow, items);
				if (found && found.getId() !== focusedId) {
					const idx = items.indexOf(found);
					if (idx >= 0) this._focusItem(idx);
					return;
				}
			}
			primary += primaryStep;
		}
	}

	onsapright(event: jQuery.Event): void {
		event.preventDefault();
		// Physical ArrowRight should move focus visually right regardless of
		// page direction. In RTL, column 1 is on the right, so "visually
		// right" means a lower column index.
		const deltaCol = Localization.getRTL() ? -1 : 1;
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(deltaCol, 0);
			return;
		}
		this._navigateDirection(deltaCol, 0);
	}

	onsapleft(event: jQuery.Event): void {
		event.preventDefault();
		const deltaCol = Localization.getRTL() ? 1 : -1;
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(deltaCol, 0);
			return;
		}
		this._navigateDirection(deltaCol, 0);
	}

	onsapdown(event: jQuery.Event): void {
		event.preventDefault();
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(0, 1);
			return;
		}
		this._navigateDirection(0, 1);
	}

	onsapup(event: jQuery.Event): void {
		event.preventDefault();
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(0, -1);
			return;
		}
		this._navigateDirection(0, -1);
	}

	onsaphome(event: jQuery.Event): void {
		event.preventDefault();
		const items = this.getItems();
		if (items.length > 0) this._focusItem(0);
	}

	onsapend(event: jQuery.Event): void {
		event.preventDefault();
		const items = this.getItems();
		if (items.length > 0) this._focusItem(items.length - 1);
	}

	onsapspace(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;
		event.preventDefault();

		if (!this.getDragDropEnabled()) {
			this.onsapenter(event);
			return;
		}

		const keyboardEvent = (event.originalEvent as KeyboardEvent | undefined) ?? undefined;
		if (this._keyboardDragState) {
			this._executeKeyboardDrop(keyboardEvent);
			return;
		}

		const items = this.getItems();
		const focused = items[this._focusedItemIndex];
		if (!focused) return;
		if (focused.getLocked()) return;

		const allowed = this.fireDragStart({
			draggedItem: focused,
			sourceColumn: focused.getColumn(),
			sourceRow: focused.getRow(),
			browserEvent: keyboardEvent,
		});
		if (!allowed) return;

		const sourceEl = focused.getDomRef() as HTMLElement | null;
		sourceEl?.classList.add("ui5MiscUtilTablarCell--keyboardDragging");

		this._keyboardDragState = {
			draggedItem: focused,
			indicatorColumn: focused.getColumn(),
			indicatorRow: focused.getRow(),
			indicatorAction: "move",
			sourceItemElement: sourceEl,
		};
		// Seed the indicator dedup token to the pickup cell so the initial
		// _updateDropIndicator stays silent. PICKED_UP already tells the SR
		// user where the item is, and INDICATOR_MOVE at the same cell would
		// be redundant chatter.
		this._lastAnnouncedIndicator = `move:${focused.getColumn()}:${focused.getRow()}:`;
		this._updateDropIndicator("move", focused.getColumn(), focused.getRow(), [], focused);
		this._announce(
			"TABLAR_A11Y_PICKED_UP",
			focused.getKey(),
			focused.getColumn(),
			focused.getRow(),
		);
	}

	onsapescape(event: jQuery.Event): void {
		if (!this._keyboardDragState) return;
		event.preventDefault();
		this._cancelKeyboardDrag((event.originalEvent as KeyboardEvent | undefined) ?? undefined);
		this._announce("TABLAR_A11Y_DROP_CANCELLED");
	}

	onsapenter(event: jQuery.Event & MarkedEvent): void {
		if (event.isMarked?.()) return;
		const target = event.target as HTMLElement | undefined;
		if (!target) return;
		const item = this.getItems().find((it) => it.getDomRef()?.contains(target));
		if (!item) return;

		this.firePress({
			column: item.getColumn(),
			row: item.getRow(),
			item,
			browserEvent: event.originalEvent ?? event,
		});
	}

	private _moveKeyboardIndicator(dx: number, dy: number): void {
		const state = this._keyboardDragState;
		if (!state) return;

		const newCol = state.indicatorColumn + dx;
		const newRow = state.indicatorRow + dy;

		const cols = this.getColumns();
		const rows = this.getRows();
		const draggedItem = state.draggedItem;
		const colSpan = draggedItem.getColumnSpan();
		const rowSpan = draggedItem.getRowSpan();

		// Clamp to grid bounds
		if (newCol < 1 || newCol + colSpan - 1 > cols) return;
		if (newRow < 1 || newRow + rowSpan - 1 > rows) return;

		const resolved = this._resolveDropAction(draggedItem, newCol, newRow);

		// Collect occupying items first so the dropFilter callback can
		// inspect them and the indicator update can reuse the same list.
		const { occupyingItems } = checkCollision(
			newCol,
			newRow,
			colSpan,
			rowSpan,
			cols,
			rows,
			this.getItems(),
			draggedItem.getId(),
		);

		const filter = this.getDropFilter();
		const filteredAction: "move" | "swap" | "blocked" =
			resolved.action !== "blocked" &&
			typeof filter === "function" &&
			!filter(draggedItem, newCol, newRow, occupyingItems)
				? "blocked"
				: resolved.action;

		state.indicatorColumn = newCol;
		state.indicatorRow = newRow;
		state.indicatorAction = filteredAction;

		this._updateDropIndicator(
			filteredAction,
			newCol,
			newRow,
			occupyingItems,
			state.draggedItem,
			resolved.swapPos,
		);
	}

	private _executeKeyboardDrop(keyboardEvent?: KeyboardEvent): void {
		const state = this._keyboardDragState;
		if (!state) return;

		const { draggedItem, indicatorColumn, indicatorRow, indicatorAction } = state;
		const sourceColumn = draggedItem.getColumn();
		const sourceRow = draggedItem.getRow();

		if (indicatorAction === "blocked") {
			this._announce("TABLAR_A11Y_INDICATOR_BLOCKED", indicatorColumn, indicatorRow);
			return;
		}

		// Re-resolve to get up-to-date occupyingItems
		const { occupyingItems } = checkCollision(
			indicatorColumn,
			indicatorRow,
			draggedItem.getColumnSpan(),
			draggedItem.getRowSpan(),
			this.getColumns(),
			this.getRows(),
			this.getItems(),
			draggedItem.getId(),
		);

		const allowed = this.fireDropRequested({
			draggedItem,
			targetColumn: indicatorColumn,
			targetRow: indicatorRow,
			occupyingItems,
			action: indicatorAction,
			browserEvent: keyboardEvent,
		});

		let result: TablarDragResult;
		if (!allowed) {
			result = { success: false, reason: "Denied by consumer" };
		} else {
			this._applyMoveOrSwap(
				draggedItem,
				indicatorColumn,
				indicatorRow,
				occupyingItems,
				indicatorAction,
				this._dropIndicatorState?.swapPos,
			);
			result = {
				success: true,
				reason: indicatorAction === "move" ? "Moved" : "Swapped",
			};
		}

		// Clean up drag state before firing dragEnd/drop so handlers see clean state
		const draggedItemRef = state.draggedItem;
		state.sourceItemElement?.classList.remove("ui5MiscUtilTablarCell--keyboardDragging");
		this._keyboardDragState = undefined;
		this._clearDropIndicator();

		this.fireDragEnd({
			draggedItem: draggedItemRef,
			browserEvent: keyboardEvent,
		});
		this.fireDrop({
			draggedItem: draggedItemRef,
			sourceColumn,
			sourceRow,
			targetColumn: indicatorColumn,
			targetRow: indicatorRow,
			occupyingItems,
			result,
			browserEvent: keyboardEvent,
		});

		// Restore focus on the (possibly moved) dragged item
		const idx = this.getItems().indexOf(draggedItemRef);
		if (idx >= 0) this._focusItem(idx);

		if (result.success) {
			this._announce(
				"TABLAR_A11Y_DROPPED",
				draggedItemRef.getKey(),
				indicatorColumn,
				indicatorRow,
			);
		}
	}

	private _cancelKeyboardDrag(keyboardEvent?: KeyboardEvent): void {
		const state = this._keyboardDragState;
		if (!state) return;

		const draggedItem = state.draggedItem;
		state.sourceItemElement?.classList.remove("ui5MiscUtilTablarCell--keyboardDragging");
		this._keyboardDragState = undefined;
		this._clearDropIndicator();

		this.fireDragEnd({ draggedItem, browserEvent: keyboardEvent });

		// Restore focus to the source item
		const idx = this.getItems().indexOf(draggedItem);
		if (idx >= 0) this._focusItem(idx);
	}

	exit(): void {
		this._domListenerController?.abort();
		this._domListenerController = undefined;

		if (this._itemNavigation) {
			this.removeEventDelegate(this._itemNavigation);
			this._itemNavigation.destroy();
			this._itemNavigation = undefined;
		}

		// Cancel any in-flight keyboard drag so consumers receive the public
		// `dragEnd` event before teardown, and the source item's visual state
		// is scrubbed (protects against the item outliving the control via
		// explicit removeItem before destroy with a stale class).
		this._cancelKeyboardDrag();
		this._clearDropIndicator();

		// _dndConfig holds aggregation children destroyed by UI5 via the
		// owner's destroy(); mirrors AdvancedTablar's exit pattern.
		this._dndConfig = undefined;

		this._dropIndicatorState = undefined;
		this._invisibleMessage = undefined;
		this._resourceBundle = undefined;

		super.exit();
	}

	private _announce(key: string, ...args: (string | number)[]): void {
		if (!this._invisibleMessage) {
			this._invisibleMessage = InvisibleMessage.getInstance();
		}
		if (!this._resourceBundle) {
			this._resourceBundle = Lib.getResourceBundleFor("ui5.misc.util") as
				| ResourceBundle
				| undefined;
		}
		const text = this._resourceBundle?.getText(key, args.map(String)) ?? key;
		this._invisibleMessage.announce(text, InvisibleMessageMode.Polite);
	}
}
