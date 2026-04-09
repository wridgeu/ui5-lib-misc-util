import type ResourceBundle from "sap/base/i18n/ResourceBundle";
import Control from "sap/ui/core/Control";
import Lib from "sap/ui/core/Lib";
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
} from "./TablarGridHelper";
import type { TablarDragResult, GridItem } from "./types";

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
			/** Width of each grid cell (CSS size) */
			cellWidth: { type: "sap.ui.core.CSSSize", defaultValue: "auto" },
			/** Height of each grid cell (CSS size) */
			cellHeight: { type: "sap.ui.core.CSSSize", defaultValue: "5rem" },
			/** Gap between grid cells (CSS size) */
			gap: { type: "sap.ui.core.CSSSize", defaultValue: "0.25rem" },
			/** Rotation in degrees (0, 90, 180, or 270) */
			rotation: { type: "int", defaultValue: 0 },
			/** Whether drag-and-drop is enabled */
			dragDropEnabled: { type: "boolean", defaultValue: false },
			/** Whether dropping on occupied cells triggers a position swap */
			dropSwapEnabled: { type: "boolean", defaultValue: false },
			/** Whether the control auto-updates item positions after drop */
			dragDropAutoUpdate: { type: "boolean", defaultValue: true },
		},
		dnd: { draggable: false, droppable: true },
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
					item: { type: "object" },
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
					dragged: { type: "object" },
					/** Target 1-based column */
					targetColumn: { type: "int" },
					/** Target 1-based row */
					targetRow: { type: "int" },
					/** Items occupying the target area */
					occupyingItems: { type: "object[]" },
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
					dragged: { type: "object" },
					/** Original 1-based column before the drop */
					sourceColumn: { type: "int" },
					/** Original 1-based row before the drop */
					sourceRow: { type: "int" },
					/** Target 1-based column */
					targetColumn: { type: "int" },
					/** Target 1-based row */
					targetRow: { type: "int" },
					/** Items that occupied the target area */
					occupyingItems: { type: "object[]" },
					/** The outcome of the drop */
					result: { type: "object" },
					/** The native browser event */
					browserEvent: { type: "object" },
				},
			},
		},
	};

	static readonly renderer = TablarRenderer;

	private _dropOverlay!: HTMLElement | undefined;
	private _dropIndicator!: HTMLElement | undefined;
	private _resourceBundle!: ResourceBundle | undefined;
	private _dndConfigured!: boolean;

	init(): void {
		this._dropOverlay = undefined;
		this._dropIndicator = undefined;
		this._resourceBundle = undefined;
		this._dndConfigured = false;
	}

	// Typed getters
	getColumns(): number {
		return this.getProperty("columns");
	}
	getRows(): number {
		return this.getProperty("rows");
	}
	getCellWidth(): string {
		return this.getProperty("cellWidth");
	}
	getCellHeight(): string {
		return this.getProperty("cellHeight");
	}
	getGap(): string {
		return this.getProperty("gap");
	}
	getRotation(): number {
		return this.getProperty("rotation");
	}
	getDragDropEnabled(): boolean {
		return this.getProperty("dragDropEnabled");
	}
	getDropSwapEnabled(): boolean {
		return this.getProperty("dropSwapEnabled");
	}
	getDragDropAutoUpdate(): boolean {
		return this.getProperty("dragDropAutoUpdate");
	}
	getItems(): TablarItem[] {
		return (this.getAggregation("items") as TablarItem[]) ?? [];
	}

	private _getResourceBundle(): ResourceBundle | undefined {
		if (!this._resourceBundle) {
			this._resourceBundle = Lib.getResourceBundleFor("ui5.misc.util");
		}
		return this._resourceBundle;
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
		// Re-attach overlay after re-render if drag is active
		if (this._dropOverlay) {
			const domRef = this.getDomRef();
			if (domRef && !this._dropOverlay.parentNode) {
				domRef.appendChild(this._dropOverlay);
			}
		}
	}

	/** Handle tap/click - map pixel position to grid cell. */
	ontap(event: any): void {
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
			const colSpan = it.getColumnSpan();
			const rowSpan = it.getRowSpan();
			return (
				pos.column >= col &&
				pos.column < col + colSpan &&
				pos.row >= row &&
				pos.row < row + rowSpan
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

		const gridItems: GridItem[] = this.getItems().map((it) => it.toGridItem());
		const collision = checkCollision(
			targetCol,
			targetRow,
			draggedControl.getColumnSpan(),
			draggedControl.getRowSpan(),
			this.getColumns(),
			this.getRows(),
			gridItems,
			draggedControl.getKey(),
		);

		// Determine indicator state: "valid" (empty), "swap" (feasible swap), "blocked"
		let indicatorState: "valid" | "swap" | "blocked";
		if (collision.fits) {
			indicatorState = "valid";
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length > 0) {
			const sourceCol = draggedControl.getColumn();
			const sourceRow = draggedControl.getRow();
			const swapFeasible = collision.occupyingItems.every((occItem) => {
				const filtered = gridItems.filter(
					(gi) => gi.key !== draggedControl.getKey() && gi.key !== occItem.key,
				);
				return checkCollision(
					sourceCol,
					sourceRow,
					occItem.columnSpan,
					occItem.rowSpan,
					this.getColumns(),
					this.getRows(),
					filtered,
				).fits;
			});
			indicatorState = swapFeasible ? "swap" : "blocked";
		} else {
			indicatorState = "blocked";
		}

		this._updateDropIndicator(
			targetCol,
			targetRow,
			draggedControl.getColumnSpan(),
			draggedControl.getRowSpan(),
			indicatorState,
		);
	}

	/**
	 * Computes pixel bounds for a logical grid area by querying the
	 * resolved CSS Grid track sizes via getComputedStyle().
	 */
	private _getGridAreaBounds(
		domRef: Element,
		rotatedCol: number,
		rotatedRow: number,
		rotatedColSpan: number,
		rotatedRowSpan: number,
	): { left: number; top: number; width: number; height: number } {
		const style = getComputedStyle(domRef);
		const colTracks = style.gridTemplateColumns.split(/\s+/).map(parseFloat);
		const rowTracks = style.gridTemplateRows.split(/\s+/).map(parseFloat);
		const gap = parseFloat(style.gap) || 0;

		let left = 0;
		for (let i = 0; i < rotatedCol - 1 && i < colTracks.length; i++) {
			left += colTracks[i] + gap;
		}
		let top = 0;
		for (let i = 0; i < rotatedRow - 1 && i < rowTracks.length; i++) {
			top += rowTracks[i] + gap;
		}

		let width = 0;
		for (
			let i = rotatedCol - 1;
			i < rotatedCol - 1 + rotatedColSpan && i < colTracks.length;
			i++
		) {
			width += colTracks[i];
			if (i > rotatedCol - 1) width += gap;
		}
		let height = 0;
		for (
			let i = rotatedRow - 1;
			i < rotatedRow - 1 + rotatedRowSpan && i < rowTracks.length;
			i++
		) {
			height += rowTracks[i];
			if (i > rotatedRow - 1) height += gap;
		}

		return { left, top, width, height };
	}

	/**
	 * Updates the visual drop indicator overlay during drag.
	 * The overlay is absolutely positioned on top of the grid so it never
	 * affects CSS Grid layout or track sizing.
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

		// Create overlay container (sits on top of grid, outside grid layout)
		if (!this._dropOverlay) {
			this._dropOverlay = document.createElement("div");
			this._dropOverlay.classList.add("ui5MiscUtilTablarDropOverlay");
			this._dropIndicator = document.createElement("div");
			this._dropIndicator.classList.add("ui5MiscUtilTablarDropIndicator");
			this._dropOverlay.appendChild(this._dropIndicator);
		}

		// Attach overlay to DOM if needed (after re-render or first create)
		if (!this._dropOverlay.parentNode) {
			domRef.appendChild(this._dropOverlay);
		}

		const rotated = rotateCoordinates(
			column,
			row,
			columnSpan,
			rowSpan,
			this.getColumns(),
			this.getRows(),
			this.getRotation(),
		);

		const bounds = this._getGridAreaBounds(
			domRef,
			rotated.column,
			rotated.row,
			rotated.columnSpan,
			rotated.rowSpan,
		);

		const indicator = this._dropIndicator!;
		indicator.style.left = `${bounds.left}px`;
		indicator.style.top = `${bounds.top}px`;
		indicator.style.width = `${bounds.width}px`;
		indicator.style.height = `${bounds.height}px`;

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
		if (this._dropOverlay) {
			this._dropOverlay.remove();
			this._dropOverlay = undefined;
			this._dropIndicator = undefined;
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

		const gridItems: GridItem[] = this.getItems().map((it) => it.toGridItem());

		const collision = checkCollision(
			targetCol,
			targetRow,
			draggedControl.getColumnSpan(),
			draggedControl.getRowSpan(),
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
			action = "swap";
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
			let allFit = true;

			for (const occItem of collision.occupyingItems) {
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
				if (!filteredCheck.fits) {
					allFit = false;
					break;
				}
			}

			if (allFit && this.getDragDropAutoUpdate()) {
				this._updateItemPositions(draggedControl, targetCol, targetRow, collision);
				result = { success: true, reason: "Swapped with existing items" };
			} else if (allFit) {
				result = { success: true, reason: "Swapped with existing items" };
			} else {
				result = {
					success: false,
					reason: "Swap target items do not fit at source position",
				};
			}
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
					tablarItem.setProperty("column", sourceCol, true);
					tablarItem.setProperty("row", sourceRow, true);
				}
			}
		}
		dragged.setProperty("column", targetCol, true);
		// Last call without suppress triggers a single invalidation
		dragged.setProperty("row", targetRow);
	}

	exit(): void {
		this._removeDropIndicator();
		this._resourceBundle = undefined;
	}
}
