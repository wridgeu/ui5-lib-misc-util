import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Control from "sap/ui/core/Control";
import InvisibleMessage from "sap/ui/core/InvisibleMessage";
import ItemNavigation from "sap/ui/core/delegate/ItemNavigation";
import Lib from "sap/ui/core/Lib";
import { InvisibleMessageMode } from "sap/ui/core/library";
import DragInfo from "sap/ui/core/dnd/DragInfo";
import type { DragInfo$DragStartEvent } from "sap/ui/core/dnd/DragInfo";
import DropInfo from "sap/ui/core/dnd/DropInfo";
import type { DropInfo$DragOverEvent } from "sap/ui/core/dnd/DropInfo";
import type { DropInfo$DropEvent } from "sap/ui/core/dnd/DropInfo";
import TablarRenderer from "./TablarRenderer";
import TablarItem from "./TablarItem";
import {
	calculatePosition,
	checkCollision,
	calculateDragOffset,
	rotateCoordinates,
	findItemAtPhysicalCell,
	mapPhysicalToLogical,
} from "./TablarGridHelper";
import type { TablarDragResult, GridItem, UI5PseudoEvent } from "./types";

/**
 * Private subclass of `sap.ui.core.delegate.ItemNavigation` that keeps the
 * delegate's roving-tabindex and focus-tracking behavior (inherited from
 * its `onfocusin` handler) but drops its arrow-key and Home/End navigation.
 *
 * Tablar needs spatial navigation (walks the grid accounting for item spans
 * and rotation), which does not map to ItemNavigation's uniform-grid model.
 * The no-op overrides below ensure Tablar's own `onsapleft`/`onsapright`/
 * `onsapup`/`onsapdown`/`onsaphome`/`onsapend` pseudo-event handlers remain
 * authoritative while the delegate still owns tabindex bookkeeping.
 */
class TablarFocusDelegate extends ItemNavigation {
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
 * A CSS Grid-based control for visualizing items positioned on a grid.
 * Supports arbitrary dimensions, cell spanning, rotation (0/90/180/270),
 * drag-and-drop with position swapping, and click-to-cell mapping.
 *
 * Prominently used in EWM scenarios for visualizing handling units on storage
 * trays and shelves.
 *
 * @namespace ui5.misc.util.gridvis.tablar
 * @since 0.1.0
 *
 * @example
 * // XML view usage
 * // <tablar:Tablar columns="5" rows="3" cellHeight="4rem" rotation="0">
 * //   <tablar:TablarItem key="HU1" column="1" row="1" columnSpan="2" rowSpan="1"
 * //     title="HU-001" state="occupied" />
 * // </tablar:Tablar>
 */
export default class Tablar extends Control {
	static readonly metadata = {
		library: "ui5.misc.util",
		properties: {
			/** Number of columns in the grid */
			columns: { type: "int", defaultValue: 1 },
			/** Number of rows in the grid */
			rows: { type: "int", defaultValue: 1 },
			/** Width of each grid cell (any CSS grid track size, e.g. "1fr", "auto", "5rem") */
			cellWidth: { type: "ui5.misc.util.CSSGridTrack", defaultValue: "1fr" },
			/** Height of each grid cell (any CSS grid track size, e.g. "5rem", "1fr", "auto") */
			cellHeight: { type: "ui5.misc.util.CSSGridTrack", defaultValue: "5rem" },
			/** Gap between grid cells (CSS size) */
			gap: { type: "sap.ui.core.CSSSize", defaultValue: "0.25rem" },
			/** Rotation in degrees (0, 90, 180, or 270) */
			rotation: { type: "int", defaultValue: 0 },
			/** Whether drag-and-drop is enabled */
			dragDropEnabled: { type: "boolean", defaultValue: false },
			/** Whether dropping on occupied cells triggers a position swap */
			dropSwapEnabled: { type: "boolean", defaultValue: false },
			/** Whether to show a debug grid overlay visualizing all cell positions */
			showGrid: { type: "boolean", defaultValue: false },
			/** Whether the control auto-updates item positions after drop */
			dragDropAutoUpdate: { type: "boolean", defaultValue: true },
		},
		dnd: { draggable: false, droppable: true },
		associations: {
			ariaLabelledBy: {
				type: "sap.ui.core.Control",
				multiple: true,
				singularName: "ariaLabelledBy",
			},
		},
		aggregations: {
			items: {
				type: "ui5.misc.util.gridvis.tablar.TablarItem",
				multiple: true,
				dnd: { draggable: true, droppable: false, layout: "Horizontal" },
			},
		},
		defaultAggregation: "items",
		events: {
			/**
			 * Fired when a grid cell is clicked/tapped.
			 */
			press: {
				parameters: {
					/** 1-based logical column */
					column: { type: "int" },
					/** 1-based logical row */
					row: { type: "int" },
					/** The TablarItem at this position, or null if empty */
					item: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					/** The native browser event */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired before a drop action is executed. Call preventDefault() to deny
			 * the drop. Consumers can use this for validation, confirmation dialogs,
			 * or business rule enforcement.
			 */
			dropRequested: {
				allowPreventDefault: true,
				parameters: {
					/** The item being dragged */
					dragged: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					/** Target 1-based column */
					targetColumn: { type: "int" },
					/** Target 1-based row */
					targetRow: { type: "int" },
					/** Items occupying the target area */
					occupyingItems: { type: "ui5.misc.util.gridvis.tablar.TablarItem[]" },
					/** The intended action: "move", "swap", or "blocked" */
					action: { type: "string" },
					/** The native browser event */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired after a drop action has been processed (or denied).
			 */
			drop: {
				parameters: {
					/** The item that was dragged */
					dragged: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					/** Original 1-based column before the drop */
					sourceColumn: { type: "int" },
					/** Original 1-based row before the drop */
					sourceRow: { type: "int" },
					/** Target 1-based column */
					targetColumn: { type: "int" },
					/** Target 1-based row */
					targetRow: { type: "int" },
					/** Items that occupied the target area */
					occupyingItems: { type: "ui5.misc.util.gridvis.tablar.TablarItem[]" },
					/** The outcome of the drop */
					result: { type: "object" },
					/** The native browser event */
					browserEvent: { type: "object" },
				},
			},
			/**
			 * Fired when an item rotation is requested. Call preventDefault() to deny.
			 */
			rotateRequested: {
				allowPreventDefault: true,
				parameters: {
					/** The item being rotated */
					item: { type: "ui5.misc.util.gridvis.tablar.TablarItem" },
					/** Rotation before the change */
					oldRotation: { type: "int" },
					/** Requested new rotation */
					newRotation: { type: "int" },
					/** The native browser event */
					browserEvent: { type: "object" },
				},
			},
		},
	};

	static readonly renderer = TablarRenderer;

	private _dropIndicator!: HTMLElement | undefined;
	private _indicatorGrid!: HTMLElement | undefined;
	private _resourceBundle!: ResourceBundle | undefined;
	private _dndConfigured!: boolean;
	private _focusedItemIndex!: number;
	private _domListenerController!: AbortController | undefined;
	private _itemNavigation!: TablarFocusDelegate | undefined;
	private _keyboardDragState!:
		| {
				draggedItem: TablarItem;
				indicatorCol: number;
				indicatorRow: number;
				indicatorState: "valid" | "swap" | "blocked";
				tentativeRotation: number;
		  }
		| undefined;
	init(): void {
		this._dropIndicator = undefined;
		this._indicatorGrid = undefined;
		this._resourceBundle = undefined;
		this._dndConfigured = false;
		this._focusedItemIndex = 0;
		this._domListenerController = undefined;
		this._keyboardDragState = undefined;

		// The delegate manages roving tabindex via its inherited `onfocusin`
		// handler. DOM refs are assigned in `onAfterRendering` once the
		// control's DOM exists; the constructor needs non-null placeholders.
		// @ts-expect-error — root DOM is populated in onAfterRendering; an
		// empty element placeholder satisfies the constructor signature here.
		this._itemNavigation = new TablarFocusDelegate(null, []);
		this._itemNavigation.setCycling(false);
		this.addEventDelegate(this._itemNavigation);
	}

	/** Returns the ItemNavigation delegate instance (exposed for testing). */
	getItemNavigation(): ItemNavigation | undefined {
		return this._itemNavigation;
	}

	getFocusedItemIndex(): number {
		return this._focusedItemIndex;
	}

	/**
	 * Moves focus to the item at `index`. The roving tabindex (setting the
	 * focused item's tabindex to 0 and all others to -1) is managed by the
	 * {@link TablarFocusDelegate} via its inherited `onfocusin` listener;
	 * we only need to call `focus()` and update the tracked index.
	 */
	_focusItem(index: number): void {
		const items = this.getItems();
		if (index < 0 || index >= items.length) return;

		const nextDom = items[index]?.getDomRef();
		if (nextDom) {
			(nextDom as HTMLElement).focus();
		}

		this._focusedItemIndex = index;
	}

	private _getResourceBundle(): ResourceBundle | undefined {
		if (!this._resourceBundle) {
			this._resourceBundle = Lib.getResourceBundleFor("ui5.misc.util");
		}
		return this._resourceBundle;
	}

	/**
	 * Get effective spans for a given rotation value (used for tentative rotation during DnD).
	 */
	private _getSpansForRotation(
		item: TablarItem,
		rotation: number,
	): { columnSpan: number; rowSpan: number } {
		if (rotation === 90 || rotation === 270) {
			return { columnSpan: item.getRowSpan(), rowSpan: item.getColumnSpan() };
		}
		return { columnSpan: item.getColumnSpan(), rowSpan: item.getRowSpan() };
	}

	private _announce(key: string, ...args: (string | number)[]): void {
		const rb = this._getResourceBundle();
		if (!rb) return;
		const text = rb.getText(key, args.map(String)) ?? "";
		InvisibleMessage.getInstance().announce(text, InvisibleMessageMode.Assertive);
	}

	onBeforeRendering(): void {
		// Only recreate DnD config when the enabled state changes
		const shouldEnable = this.getDragDropEnabled();
		if (shouldEnable !== this._dndConfigured) {
			this.destroyDragDropConfig();
			if (shouldEnable) {
				const dragInfo = new DragInfo({ sourceAggregation: "items" });
				dragInfo.attachDragStart((event: DragInfo$DragStartEvent) =>
					this._onDragStart(event),
				);
				dragInfo.attachDragEnd(() => this._removeDropIndicator());
				this.addDragDropConfig(dragInfo);

				const dropInfo = new DropInfo();
				dropInfo.attachDragOver((event: DropInfo$DragOverEvent) => this._onDragOver(event));
				dropInfo.attachDrop((event: DropInfo$DropEvent) => this._onDrop(event));
				this.addDragDropConfig(dropInfo);
			}
			this._dndConfigured = shouldEnable;
		}
	}

	onAfterRendering(): void {
		// Re-render replaces the DOM, so stale indicator refs must be dropped.
		// Grid-dimension changes (columns/rows/rotation) trigger a re-render,
		// so this cleanup path also implicitly cancels any in-flight drag
		// indicator that was anchored to the previous DOM.
		this._dropIndicator = undefined;
		this._indicatorGrid = undefined;

		// Clamp focused index to valid range
		const items = this.getItems();
		if (items.length > 0) {
			this._focusedItemIndex = Math.min(this._focusedItemIndex, items.length - 1);
		}

		// Hand the delegate fresh DOM references. The delegate manages the
		// roving tabindex (sets the currently focused item to tabindex=0 and
		// all others to tabindex=-1) via its inherited onfocusin handler, so
		// Tablar no longer has to touch tabindex attributes itself. Item DOM
		// refs are passed in logical (aggregation) order; spatial navigation
		// is handled by Tablar's own onsap* pseudo-event handlers.
		const domRef = this.getDomRef() as HTMLElement | null;
		if (this._itemNavigation && domRef) {
			const itemDomRefs = items
				.map((it) => it.getDomRef() as HTMLElement | null)
				.filter((el): el is HTMLElement => el !== null);
			this._itemNavigation.setRootDomRef(domRef);
			this._itemNavigation.setItemDomRefs(itemDomRefs);
			this._itemNavigation.setSelectedIndex(this._focusedItemIndex);
		}

		// Abort previous listeners before attaching new ones to prevent
		// accumulation, since apiVersion 4 patches the DOM in place.
		this._domListenerController?.abort();
		this._domListenerController = new AbortController();
		const { signal } = this._domListenerController;

		// Focus bookkeeping: track which item is currently focused so that
		// subsequent _focusItem calls know where to move from. The delegate
		// already owns tabindex updates.
		if (domRef) {
			domRef.addEventListener(
				"focusin",
				(e: FocusEvent) => {
					const target = e.target as HTMLElement;
					const key = target?.getAttribute("data-tablar-key");
					if (key) {
						const idx = this.getItems().findIndex((it) => it.getKey() === key);
						if (idx >= 0) {
							this._focusedItemIndex = idx;
						}
					}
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

	/** Handle tap/click - map pixel position to grid cell. */
	ontap(event: UI5PseudoEvent): void {
		const domRef = this.getDomRef();
		if (!domRef) return;

		const nativeEvent = event.originalEvent ?? event;
		const clientX = (nativeEvent as { clientX?: number }).clientX;
		const clientY = (nativeEvent as { clientY?: number }).clientY;
		if (clientX === undefined || clientY === undefined) return;

		const rect = domRef.getBoundingClientRect();
		const x = clientX - rect.left;
		const y = clientY - rect.top;

		const pos = calculatePosition(
			this.getRotation(),
			rect.width,
			rect.height,
			x,
			y,
			this.getRows(),
			this.getColumns(),
		);

		const item = this.getItems().find((it) => {
			const col = it.getColumn();
			const row = it.getRow();
			const itSpans = it.getEffectiveSpans();
			return (
				pos.column >= col &&
				pos.column < col + itSpans.columnSpan &&
				pos.row >= row &&
				pos.row < row + itSpans.rowSpan
			);
		});

		this.fireEvent("press", {
			column: pos.column,
			row: pos.row,
			item: item ?? null,
			browserEvent: nativeEvent,
		});
	}

	private _onDragStart(event: DragInfo$DragStartEvent): void {
		const dragSession = event.getParameter("dragSession");
		const browserEvent = event.getParameter("browserEvent");
		if (!dragSession || !browserEvent) return;

		const domRef = this.getDomRef();
		if (!domRef) return;

		const rect = domRef.getBoundingClientRect();
		const pos = calculatePosition(
			this.getRotation(),
			rect.width,
			rect.height,
			browserEvent.clientX - rect.left,
			browserEvent.clientY - rect.top,
			this.getRows(),
			this.getColumns(),
		);

		dragSession.setComplexData("tablarStartPos", pos);
		dragSession.setComplexData("tablarDraggedControl", event.getParameter("target"));
	}

	private _onDragOver(event: DropInfo$DragOverEvent): void {
		const dragSession = event.getParameter("dragSession");
		const browserEvent = event.getParameter("browserEvent");
		if (!dragSession || !browserEvent) return;

		const draggedControl = dragSession.getComplexData("tablarDraggedControl") as
			| TablarItem
			| undefined;
		if (!draggedControl) return;

		const domRef = this.getDomRef();
		if (!domRef) return;

		const rect = domRef.getBoundingClientRect();
		const startPos = dragSession.getComplexData("tablarStartPos") as
			| { column: number; row: number }
			| undefined;
		if (!startPos) return;

		const dropPos = calculatePosition(
			this.getRotation(),
			rect.width,
			rect.height,
			browserEvent.clientX - rect.left,
			browserEvent.clientY - rect.top,
			this.getRows(),
			this.getColumns(),
		);

		const offset = calculateDragOffset(
			draggedControl.getColumn(),
			draggedControl.getRow(),
			startPos.column,
			startPos.row,
		);
		const targetCol = dropPos.column + offset.offsetColumn;
		const targetRow = dropPos.row + offset.offsetRow;

		const draggedSpans = draggedControl.getEffectiveSpans();
		const gridItems: GridItem[] = this.getItems().map((it) => it.toGridItem());
		const collision = checkCollision(
			targetCol,
			targetRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			this.getColumns(),
			this.getRows(),
			gridItems,
			draggedControl.getKey(),
		);

		// Determine indicator state: "valid" (empty), "swap" (feasible swap), "blocked"
		let indicatorState: "valid" | "swap" | "blocked";
		if (collision.fits) {
			indicatorState = "valid";
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length === 1) {
			const sourceCol = draggedControl.getColumn();
			const sourceRow = draggedControl.getRow();
			const occItem = collision.occupyingItems[0];
			const filtered = gridItems.filter(
				(gi) => gi.key !== draggedControl.getKey() && gi.key !== occItem.key,
			);
			const swapFeasible = checkCollision(
				sourceCol,
				sourceRow,
				occItem.columnSpan,
				occItem.rowSpan,
				this.getColumns(),
				this.getRows(),
				filtered,
			).fits;
			indicatorState = swapFeasible ? "swap" : "blocked";
		} else {
			indicatorState = "blocked";
		}

		this._updateDropIndicator(
			targetCol,
			targetRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			indicatorState,
		);
	}

	/**
	 * Updates the visual drop indicator overlay during drag.
	 *
	 * The indicator uses three visual states:
	 * - **valid** (green): The target position is empty and the item fits.
	 * - **swap** (orange): The target is occupied but a swap is feasible.
	 * - **blocked** (red): The item cannot be placed at this position.
	 */
	private _updateDropIndicator(
		column: number,
		row: number,
		columnSpan: number,
		rowSpan: number,
		state: "valid" | "swap" | "blocked",
	): void {
		const domRef = this.getDomRef();
		if (!domRef) return;

		// Detach the indicator grid before reading computed style so its
		// content cannot skew the parent's auto-track sizing.
		if (this._indicatorGrid?.parentNode) {
			this._indicatorGrid.remove();
		}

		// Read computed style while the indicator grid is detached.
		const computed = getComputedStyle(domRef);
		const templateColumns = computed.gridTemplateColumns;
		const templateRows = computed.gridTemplateRows;
		const gap = computed.gap || `${computed.rowGap} ${computed.columnGap}`;
		const padding = `${computed.paddingTop} ${computed.paddingRight} ${computed.paddingBottom} ${computed.paddingLeft}`;

		// Create the mirror grid overlay on first use.
		if (!this._indicatorGrid) {
			this._indicatorGrid = document.createElement("div");
			this._indicatorGrid.classList.add("ui5MiscUtilTablarIndicatorGrid");

			this._dropIndicator = document.createElement("div");
			this._dropIndicator.classList.add("ui5MiscUtilTablarDropIndicator");
			this._indicatorGrid.appendChild(this._dropIndicator);
		}

		// Apply synced tracks and padding before re-attaching.
		this._indicatorGrid.style.gridTemplateColumns = templateColumns;
		this._indicatorGrid.style.gridTemplateRows = templateRows;
		this._indicatorGrid.style.gap = gap;
		this._indicatorGrid.style.padding = padding;

		domRef.appendChild(this._indicatorGrid);

		const rotated = rotateCoordinates(
			column,
			row,
			columnSpan,
			rowSpan,
			this.getColumns(),
			this.getRows(),
			this.getRotation(),
		);

		const indicator = this._dropIndicator!;
		indicator.style.gridColumn = `${rotated.column} / span ${rotated.columnSpan}`;
		indicator.style.gridRow = `${rotated.row} / span ${rotated.rowSpan}`;

		indicator.classList.toggle("ui5MiscUtilTablarDropIndicator--valid", state === "valid");
		indicator.classList.toggle("ui5MiscUtilTablarDropIndicator--swap", state === "swap");
		indicator.classList.toggle("ui5MiscUtilTablarDropIndicator--blocked", state === "blocked");

		const rb = this._getResourceBundle();
		const textKeys: Record<string, string> = {
			valid: "TABLAR_DROP_MOVE",
			swap: "TABLAR_DROP_SWAP",
			blocked: "TABLAR_DROP_BLOCKED",
		};
		indicator.textContent = rb?.getText(textKeys[state]) ?? state;
	}

	private _removeDropIndicator(): void {
		if (this._dropIndicator) {
			this._dropIndicator.remove();
			this._dropIndicator = undefined;
		}
		if (this._indicatorGrid) {
			this._indicatorGrid.remove();
			this._indicatorGrid = undefined;
		}
	}

	private _onDrop(event: DropInfo$DropEvent): void {
		this._removeDropIndicator();

		const dragSession = event.getParameter("dragSession");
		const browserEvent = event.getParameter("browserEvent");
		const draggedControl = event.getParameter("draggedControl") as TablarItem | undefined;
		if (!dragSession || !browserEvent || !draggedControl) return;

		const domRef = this.getDomRef();
		if (!domRef) return;

		const rect = domRef.getBoundingClientRect();
		const startPos = dragSession.getComplexData("tablarStartPos") as
			| { column: number; row: number }
			| undefined;
		if (!startPos) return;

		const dropPos = calculatePosition(
			this.getRotation(),
			rect.width,
			rect.height,
			browserEvent.clientX - rect.left,
			browserEvent.clientY - rect.top,
			this.getRows(),
			this.getColumns(),
		);

		const offset = calculateDragOffset(
			draggedControl.getColumn(),
			draggedControl.getRow(),
			startPos.column,
			startPos.row,
		);
		const targetCol = dropPos.column + offset.offsetColumn;
		const targetRow = dropPos.row + offset.offsetRow;

		const draggedSpans = draggedControl.getEffectiveSpans();
		const gridItems: GridItem[] = this.getItems().map((it) => it.toGridItem());

		const collision = checkCollision(
			targetCol,
			targetRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			this.getColumns(),
			this.getRows(),
			gridItems,
			draggedControl.getKey(),
		);

		// Capture source position before any updates
		const sourceCol = draggedControl.getColumn();
		const sourceRow = draggedControl.getRow();

		// Determine the action and occupying items
		let action: "move" | "swap" | "blocked";
		const occupyingTablarItems = collision.occupyingItems
			.map((gi) => this.getItems().find((i) => i.getKey() === gi.key))
			.filter(Boolean) as TablarItem[];

		if (collision.fits) {
			action = "move";
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length > 0) {
			// Verify swap feasibility BEFORE firing dropRequested so the event
			// carries an accurate action. Only single-item swaps are supported —
			// multi-item swaps would place all occupying items at the same
			// source cell, causing overlaps.
			if (collision.occupyingItems.length === 1) {
				const occItem = collision.occupyingItems[0];
				const filteredCheck = checkCollision(
					sourceCol,
					sourceRow,
					occItem.columnSpan,
					occItem.rowSpan,
					this.getColumns(),
					this.getRows(),
					gridItems.filter(
						(gi) => gi.key !== draggedControl.getKey() && gi.key !== occItem.key,
					),
				);
				action = filteredCheck.fits ? "swap" : "blocked";
			} else {
				action = "blocked";
			}
		} else {
			action = "blocked";
		}

		// Fire dropRequested - consumer can preventDefault() to deny
		const allowed = this.fireEvent(
			"dropRequested",
			{
				dragged: draggedControl,
				targetColumn: targetCol,
				targetRow: targetRow,
				occupyingItems: occupyingTablarItems,
				action,
				browserEvent,
			},
			true,
		);

		if (!allowed) {
			this.fireEvent("drop", {
				dragged: draggedControl,
				sourceColumn: sourceCol,
				sourceRow: sourceRow,
				targetColumn: targetCol,
				targetRow: targetRow,
				occupyingItems: occupyingTablarItems,
				result: { success: false, reason: "Denied by consumer" } as TablarDragResult,
				browserEvent,
			});
			return;
		}

		let result: TablarDragResult;

		if (action === "move") {
			if (this.getDragDropAutoUpdate()) {
				this._updateItemPositions(draggedControl, targetCol, targetRow);
			}
			result = { success: true, reason: "Moved to target position" };
		} else if (action === "swap") {
			if (this.getDragDropAutoUpdate()) {
				this._updateItemPositions(draggedControl, targetCol, targetRow, collision);
			}
			result = { success: true, reason: "Swapped with existing items" };
		} else {
			result = { success: false, reason: "Target position is occupied" };
		}

		this.fireEvent("drop", {
			dragged: draggedControl,
			sourceColumn: sourceCol,
			sourceRow: sourceRow,
			targetColumn: targetCol,
			targetRow: targetRow,
			occupyingItems: occupyingTablarItems,
			result,
			browserEvent,
		});
	}

	/**
	 * Batch-updates item positions using suppressInvalidate on all but the
	 * last setProperty call, triggering a single re-render.
	 */
	private _updateItemPositions(
		dragged: TablarItem,
		targetCol: number,
		targetRow: number,
		collision?: { occupyingItems: GridItem[] },
	): void {
		if (collision) {
			const sourceCol = dragged.getColumn();
			const sourceRow = dragged.getRow();
			for (const occItem of collision.occupyingItems) {
				const tablarItem = this.getItems().find((i) => i.getKey() === occItem.key);
				if (tablarItem) {
					tablarItem.setProperty("column", sourceCol);
					tablarItem.setProperty("row", sourceRow);
				}
			}
		}
		dragged.setProperty("column", targetCol);
		dragged.setProperty("row", targetRow);
	}

	private _getPhysicalPosition(item: TablarItem): {
		column: number;
		row: number;
		columnSpan: number;
		rowSpan: number;
	} {
		const spans = item.getEffectiveSpans();
		return rotateCoordinates(
			item.getColumn(),
			item.getRow(),
			spans.columnSpan,
			spans.rowSpan,
			this.getColumns(),
			this.getRows(),
			this.getRotation(),
		);
	}

	private _getPhysicalDimensions(): { cols: number; rows: number } {
		const isRotated = this.getRotation() === 90 || this.getRotation() === 270;
		return {
			cols: isRotated ? this.getRows() : this.getColumns(),
			rows: isRotated ? this.getColumns() : this.getRows(),
		};
	}

	/**
	 * Navigate to the next item in a physical direction.
	 *
	 * Splits the move into a primary axis (the direction the user pressed)
	 * and a perpendicular scan axis (the focused item's footprint on the
	 * other axis). For each step along the primary axis, the scan walks
	 * every physical cell inside the focused item's perpendicular span
	 * and returns the first item found. This makes every item adjacent
	 * to any cell of the focused item reachable, not only items below or
	 * to the side of the focused item's top-left cell.
	 *
	 * Example: a focused item at `col=1, row=1, columnSpan=2`. Pressing
	 * Arrow Down scans `(1, 2)` then `(2, 2)` before advancing to row 3,
	 * so an item at `(2, 2)` wins over an item at `(1, 3)`, matching the
	 * user's visual expectation that "down goes to whatever is below the
	 * focused item, left side first".
	 *
	 * The loop is explicitly bounded by `max(dims.rows, dims.cols)` so it
	 * cannot run away even if a future change corrupts the step size or
	 * the boundary values. Only orthogonal deltas are supported; the
	 * initial guard rejects zero-delta and diagonal calls that would
	 * otherwise loop without making progress.
	 *
	 * @param deltaCol - Horizontal step: -1 (left), 0, or +1 (right)
	 * @param deltaRow - Vertical step: -1 (up), 0, or +1 (down)
	 */
	private _navigateDirection(deltaCol: number, deltaRow: number): void {
		// Only orthogonal unit steps are meaningful; reject zero-delta and
		// diagonal calls defensively so the loop below is guaranteed to
		// advance toward a grid boundary on every iteration.
		const isVertical = deltaRow !== 0;
		const isHorizontal = deltaCol !== 0;
		if (isVertical === isHorizontal) return;

		const items = this.getItems();
		const focused = items[this._focusedItemIndex];
		if (!focused) return;

		// Hoist every ManagedObject getter used inside the loops. All of
		// these are constant for the duration of a single keypress, and
		// TablarItem#toGridItem is a cheap property read, so the total
		// work in the inner loop collapses to the `findItemAtPhysicalCell`
		// call plus cell arithmetic.
		const columns = this.getColumns();
		const rows = this.getRows();
		const rotation = this.getRotation();
		const focusedKey = focused.getKey();
		const phys = this._getPhysicalPosition(focused);
		const dims = this._getPhysicalDimensions();
		const gridItems = items.map((it) => it.toGridItem());

		// Compute the primary axis bounds (how far we can walk in the
		// pressed direction) and the scan window on the perpendicular
		// axis (the focused item's physical footprint on the other axis).
		let primary: number;
		let primaryLimit: number;
		let primaryStep: number;
		let scanStart: number;
		let scanEnd: number;

		if (isVertical) {
			primary = deltaRow > 0 ? phys.row + phys.rowSpan : phys.row - 1;
			primaryLimit = deltaRow > 0 ? dims.rows : 1;
			primaryStep = deltaRow;
			scanStart = phys.column;
			scanEnd = phys.column + phys.columnSpan - 1;
		} else {
			primary = deltaCol > 0 ? phys.column + phys.columnSpan : phys.column - 1;
			primaryLimit = deltaCol > 0 ? dims.cols : 1;
			primaryStep = deltaCol;
			scanStart = phys.row;
			scanEnd = phys.row + phys.rowSpan - 1;
		}

		// Hard iteration cap: the longest possible walk is bounded by the
		// physical grid's larger dimension. The explicit cap guarantees
		// termination even if `primaryStep` or `primaryLimit` were ever
		// corrupted by a future refactor, so this is an infinite-loop
		// backstop on top of the in-range check inside the loop body.
		const maxIterations = Math.max(dims.rows, dims.cols);
		for (let i = 0; i < maxIterations; i++) {
			if (primaryStep > 0 && primary > primaryLimit) return;
			if (primaryStep < 0 && primary < primaryLimit) return;

			for (let scan = scanStart; scan <= scanEnd; scan++) {
				const col = isVertical ? scan : primary;
				const row = isVertical ? primary : scan;
				const found = findItemAtPhysicalCell(col, row, gridItems, columns, rows, rotation);
				if (found && found.key !== focusedKey) {
					const idx = items.findIndex((it) => it.getKey() === found.key);
					if (idx >= 0) this._focusItem(idx);
					return;
				}
			}
			primary += primaryStep;
		}
	}

	onsapspace(event: UI5PseudoEvent): void {
		event.preventDefault();

		if (!this.getDragDropEnabled()) {
			this.onsapenter(event);
			return;
		}

		// Space toggles: pick up if idle, drop if dragging
		if (this._keyboardDragState) {
			this._executeKeyboardDrop();
			return;
		}

		const items = this.getItems();
		const item = items[this._focusedItemIndex];
		if (!item) return;

		this._keyboardDragState = {
			draggedItem: item,
			indicatorCol: item.getColumn(),
			indicatorRow: item.getRow(),
			indicatorState: "valid",
			tentativeRotation: item.getRotation(),
		};

		const spans = item.getEffectiveSpans();
		this._updateDropIndicator(
			item.getColumn(),
			item.getRow(),
			spans.columnSpan,
			spans.rowSpan,
			"valid",
		);

		const domRef = item.getDomRef();
		if (domRef)
			(domRef as HTMLElement).classList.add("ui5MiscUtilTablarCell--keyboardDragging");

		this._announce(
			"TABLAR_A11Y_PICKED_UP",
			item.getTitle() || item.getKey(),
			item.getColumn(),
			item.getRow(),
		);
	}

	onsapright(event: UI5PseudoEvent): void {
		event.preventDefault();
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(1, 0);
		} else {
			this._navigateDirection(1, 0);
		}
	}

	onsapleft(event: UI5PseudoEvent): void {
		event.preventDefault();
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(-1, 0);
		} else {
			this._navigateDirection(-1, 0);
		}
	}

	onsapdown(event: UI5PseudoEvent): void {
		event.preventDefault();
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(0, 1);
		} else {
			this._navigateDirection(0, 1);
		}
	}

	onsapup(event: UI5PseudoEvent): void {
		event.preventDefault();
		if (this._keyboardDragState) {
			this._moveKeyboardIndicator(0, -1);
		} else {
			this._navigateDirection(0, -1);
		}
	}

	private _moveKeyboardIndicator(physDeltaCol: number, physDeltaRow: number): void {
		const state = this._keyboardDragState;
		if (!state) return;

		const dragged = state.draggedItem;
		const draggedSpans = this._getSpansForRotation(dragged, state.tentativeRotation);
		const currentPhys = rotateCoordinates(
			state.indicatorCol,
			state.indicatorRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			this.getColumns(),
			this.getRows(),
			this.getRotation(),
		);

		const newPhysCol = currentPhys.column + physDeltaCol;
		const newPhysRow = currentPhys.row + physDeltaRow;
		const dims = this._getPhysicalDimensions();

		if (newPhysCol < 1 || newPhysCol + currentPhys.columnSpan - 1 > dims.cols) return;
		if (newPhysRow < 1 || newPhysRow + currentPhys.rowSpan - 1 > dims.rows) return;

		const logical = mapPhysicalToLogical(
			newPhysCol,
			newPhysRow,
			this.getColumns(),
			this.getRows(),
			this.getRotation(),
		);

		state.indicatorCol = logical.column;
		state.indicatorRow = logical.row;

		const gridItems = this.getItems().map((it) => it.toGridItem());
		const collision = checkCollision(
			logical.column,
			logical.row,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			this.getColumns(),
			this.getRows(),
			gridItems,
			dragged.getKey(),
		);

		let indicatorState: "valid" | "swap" | "blocked";
		if (collision.fits) {
			indicatorState = "valid";
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length === 1) {
			const sourceCol = dragged.getColumn();
			const sourceRow = dragged.getRow();
			const occItem = collision.occupyingItems[0];
			const filtered = gridItems.filter(
				(gi) => gi.key !== dragged.getKey() && gi.key !== occItem.key,
			);
			const swapFeasible = checkCollision(
				sourceCol,
				sourceRow,
				occItem.columnSpan,
				occItem.rowSpan,
				this.getColumns(),
				this.getRows(),
				filtered,
			).fits;
			indicatorState = swapFeasible ? "swap" : "blocked";
		} else {
			indicatorState = "blocked";
		}

		state.indicatorState = indicatorState;

		this._updateDropIndicator(
			logical.column,
			logical.row,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			indicatorState,
		);

		if (indicatorState === "swap" && collision.occupyingItems.length > 0) {
			const swapItem = this.getItems().find(
				(i) => i.getKey() === collision.occupyingItems[0].key,
			);
			this._announce(
				"TABLAR_A11Y_INDICATOR_SWAP",
				logical.column,
				logical.row,
				swapItem?.getTitle() || swapItem?.getKey() || "",
			);
		} else {
			const announceKey =
				indicatorState === "valid"
					? "TABLAR_A11Y_INDICATOR_MOVE"
					: "TABLAR_A11Y_INDICATOR_BLOCKED";
			this._announce(announceKey, logical.column, logical.row);
		}
	}

	onsaphome(event: UI5PseudoEvent): void {
		event.preventDefault();
		if (this.getItems().length > 0) this._focusItem(0);
	}

	onsapend(event: UI5PseudoEvent): void {
		event.preventDefault();
		const items = this.getItems();
		if (items.length > 0) this._focusItem(items.length - 1);
	}

	onsapenter(event: UI5PseudoEvent): void {
		const target = event.target as HTMLElement | undefined;
		const key = target?.getAttribute("data-tablar-key");
		if (!key) return;

		const item = this.getItems().find((it) => it.getKey() === key);
		if (!item) return;

		this.fireEvent("press", {
			column: item.getColumn(),
			row: item.getRow(),
			item,
			browserEvent: event.originalEvent ?? event,
		});
	}

	private _executeKeyboardDrop(): void {
		const state = this._keyboardDragState;
		if (!state) return;

		if (state.indicatorState === "blocked") {
			this._announce("TABLAR_A11Y_INDICATOR_BLOCKED", state.indicatorCol, state.indicatorRow);
			return;
		}

		const dragged = state.draggedItem;
		const targetCol = state.indicatorCol;
		const targetRow = state.indicatorRow;
		const sourceCol = dragged.getColumn();
		const sourceRow = dragged.getRow();
		const tentativeRotation = state.tentativeRotation;

		const draggedSpans = this._getSpansForRotation(dragged, tentativeRotation);
		const gridItems = this.getItems().map((it) => it.toGridItem());
		const collision = checkCollision(
			targetCol,
			targetRow,
			draggedSpans.columnSpan,
			draggedSpans.rowSpan,
			this.getColumns(),
			this.getRows(),
			gridItems,
			dragged.getKey(),
		);

		let action: "move" | "swap" | "blocked";
		const occupyingTablarItems = collision.occupyingItems
			.map((gi) => this.getItems().find((i) => i.getKey() === gi.key))
			.filter(Boolean) as TablarItem[];

		if (collision.fits) {
			action = "move";
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length === 1) {
			const occItem = collision.occupyingItems[0];
			const filtered = gridItems.filter(
				(gi) => gi.key !== dragged.getKey() && gi.key !== occItem.key,
			);
			const swapFeasible = checkCollision(
				sourceCol,
				sourceRow,
				occItem.columnSpan,
				occItem.rowSpan,
				this.getColumns(),
				this.getRows(),
				filtered,
			).fits;
			action = swapFeasible ? "swap" : "blocked";
		} else {
			action = "blocked";
		}

		if (action === "blocked") {
			this._cancelKeyboardDrag();
			this.fireEvent("drop", {
				dragged,
				sourceColumn: sourceCol,
				sourceRow: sourceRow,
				targetColumn: targetCol,
				targetRow: targetRow,
				occupyingItems: occupyingTablarItems,
				result: {
					success: false,
					reason: "Target position is occupied",
				} as TablarDragResult,
				browserEvent: null,
			});
			return;
		}

		const allowed = this.fireEvent(
			"dropRequested",
			{
				dragged,
				targetColumn: targetCol,
				targetRow: targetRow,
				occupyingItems: occupyingTablarItems,
				action,
				browserEvent: null,
			},
			true,
		);

		this._cancelKeyboardDrag();

		let result: TablarDragResult;

		if (!allowed) {
			result = { success: false, reason: "Denied by consumer" };
		} else if (action === "move") {
			if (this.getDragDropAutoUpdate()) {
				dragged.setProperty("rotation", tentativeRotation, true);
				this._updateItemPositions(dragged, targetCol, targetRow);
			}
			result = { success: true, reason: "Moved to target position" };
		} else {
			if (this.getDragDropAutoUpdate()) {
				dragged.setProperty("rotation", tentativeRotation, true);
				this._updateItemPositions(dragged, targetCol, targetRow, collision);
			}
			result = { success: true, reason: "Swapped with existing items" };
		}

		this.fireEvent("drop", {
			dragged,
			sourceColumn: sourceCol,
			sourceRow: sourceRow,
			targetColumn: targetCol,
			targetRow: targetRow,
			occupyingItems: occupyingTablarItems,
			result,
			browserEvent: null,
		});

		if (result.success) {
			const idx = this.getItems().indexOf(dragged);
			if (idx >= 0) this._focusItem(idx);
			this._announce(
				"TABLAR_A11Y_DROPPED",
				dragged.getTitle() || dragged.getKey(),
				targetCol,
				targetRow,
			);
		}
	}

	private _cancelKeyboardDrag(): void {
		if (!this._keyboardDragState) return;

		const domRef = this._keyboardDragState.draggedItem.getDomRef();
		if (domRef)
			(domRef as HTMLElement).classList.remove("ui5MiscUtilTablarCell--keyboardDragging");

		this._keyboardDragState = undefined;
		this._removeDropIndicator();
	}

	/**
	 * Rotate the dragged item during keyboard DnD.
	 * Updates tentative rotation and recalculates the indicator.
	 */
	private _rotateKeyboardDragItem(): void {
		const state = this._keyboardDragState;
		if (!state) return;

		const newRotation = (state.tentativeRotation + 90) % 360;
		const newSpans = this._getSpansForRotation(state.draggedItem, newRotation);

		// Check if the rotated footprint fits at current indicator position
		const gridItems = this.getItems().map((it) => it.toGridItem());
		const collision = checkCollision(
			state.indicatorCol,
			state.indicatorRow,
			newSpans.columnSpan,
			newSpans.rowSpan,
			this.getColumns(),
			this.getRows(),
			gridItems,
			state.draggedItem.getKey(),
		);

		// Also check grid bounds
		const dims = this._getPhysicalDimensions();
		const rotatedPhys = rotateCoordinates(
			state.indicatorCol,
			state.indicatorRow,
			newSpans.columnSpan,
			newSpans.rowSpan,
			this.getColumns(),
			this.getRows(),
			this.getRotation(),
		);
		if (
			rotatedPhys.column + rotatedPhys.columnSpan - 1 > dims.cols ||
			rotatedPhys.row + rotatedPhys.rowSpan - 1 > dims.rows
		) {
			this._announce("TABLAR_A11Y_ROTATE_BLOCKED");
			return;
		}

		state.tentativeRotation = newRotation;

		let indicatorState: "valid" | "swap" | "blocked";
		if (collision.fits) {
			indicatorState = "valid";
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length === 1) {
			const sourceCol = state.draggedItem.getColumn();
			const sourceRow = state.draggedItem.getRow();
			const occItem = collision.occupyingItems[0];
			const filtered = gridItems.filter(
				(gi) => gi.key !== state.draggedItem.getKey() && gi.key !== occItem.key,
			);
			const swapFeasible = checkCollision(
				sourceCol,
				sourceRow,
				occItem.columnSpan,
				occItem.rowSpan,
				this.getColumns(),
				this.getRows(),
				filtered,
			).fits;
			indicatorState = swapFeasible ? "swap" : "blocked";
		} else {
			indicatorState = "blocked";
		}

		state.indicatorState = indicatorState;

		this._updateDropIndicator(
			state.indicatorCol,
			state.indicatorRow,
			newSpans.columnSpan,
			newSpans.rowSpan,
			indicatorState,
		);

		this._announce(
			"TABLAR_A11Y_ROTATED",
			state.draggedItem.getTitle() || state.draggedItem.getKey(),
			newRotation,
		);
	}

	onkeydown(event: KeyboardEvent): void {
		if (event.key === "Escape" && this._keyboardDragState) {
			event.preventDefault();
			event.stopPropagation();
			const item = this._keyboardDragState.draggedItem;
			this._cancelKeyboardDrag();
			const idx = this.getItems().indexOf(item);
			if (idx >= 0) this._focusItem(idx);
			this._announce("TABLAR_A11Y_DROP_CANCELLED");
		}

		if (event.key === "r" || event.key === "R") {
			event.preventDefault();
			event.stopPropagation();
			if (this._keyboardDragState) {
				this._rotateKeyboardDragItem();
			} else {
				this._rotateItemInPlace(event);
			}
		}
	}

	private _rotateItemInPlace(event: KeyboardEvent): void {
		const items = this.getItems();
		const item = items[this._focusedItemIndex];
		if (!item) return;

		const oldRotation = item.getRotation();
		const newRotation = (oldRotation + 90) % 360;

		// Calculate what the spans would be at the new rotation
		const newColSpan =
			newRotation === 90 || newRotation === 270 ? item.getRowSpan() : item.getColumnSpan();
		const newRowSpan =
			newRotation === 90 || newRotation === 270 ? item.getColumnSpan() : item.getRowSpan();

		// Check if the rotated footprint fits at the current position
		const gridItems = items.map((it) => it.toGridItem());
		const collision = checkCollision(
			item.getColumn(),
			item.getRow(),
			newColSpan,
			newRowSpan,
			this.getColumns(),
			this.getRows(),
			gridItems,
			item.getKey(),
		);

		if (!collision.fits) {
			this._announce("TABLAR_A11Y_ROTATE_BLOCKED");
			return;
		}

		// Fire cancelable event
		const allowed = this.fireEvent(
			"rotateRequested",
			{
				item,
				oldRotation,
				newRotation,
				browserEvent: event,
			},
			true,
		);

		if (!allowed) return;

		// Apply rotation
		item.setProperty("rotation", newRotation);

		this._announce("TABLAR_A11Y_ROTATED", item.getTitle() || item.getKey(), newRotation);
	}

	exit(): void {
		this._domListenerController?.abort();
		this._domListenerController = undefined;
		this._cancelKeyboardDrag();
		this._removeDropIndicator();
		this._resourceBundle = undefined;
		if (this._itemNavigation) {
			this.removeEventDelegate(this._itemNavigation);
			this._itemNavigation.destroy();
			this._itemNavigation = undefined;
		}
	}
}
