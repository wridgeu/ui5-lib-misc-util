import Control from "sap/ui/core/Control";
import DragInfo from "sap/ui/core/dnd/DragInfo";
import type { DragInfo$DragStartEvent } from "sap/ui/core/dnd/DragInfo";
import DropInfo from "sap/ui/core/dnd/DropInfo";
import type { DropInfo$DropEvent } from "sap/ui/core/dnd/DropInfo";
import TablarRenderer from "./TablarRenderer";
import TablarItem from "./TablarItem";
import { calculatePosition, checkCollision, calculateDragOffset } from "./TablarGridHelper";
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
			press: {
				parameters: {
					column: { type: "int" },
					row: { type: "int" },
					item: { type: "object" },
				},
			},
			drop: {
				parameters: {
					dragged: { type: "object" },
					targetColumn: { type: "int" },
					targetRow: { type: "int" },
					occupyingItems: { type: "object[]" },
					result: { type: "object" },
				},
			},
		},
	};

	static readonly renderer = TablarRenderer;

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

	onBeforeRendering(): void {
		// Reconfigure DnD each render cycle
		this.destroyDragDropConfig();
		if (this.getDragDropEnabled()) {
			const dragInfo = new DragInfo({ sourceAggregation: "items" });
			dragInfo.attachDragStart((event: DragInfo$DragStartEvent) => this._onDragStart(event));
			this.addDragDropConfig(dragInfo);

			const dropInfo = new DropInfo();
			dropInfo.attachDrop((event: DropInfo$DropEvent) => this._onDrop(event));
			this.addDragDropConfig(dropInfo);
		}
	}

	/** Handle tap/click -- map pixel position to grid cell. */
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

		// Find item at this position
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
	}

	private _onDrop(event: DropInfo$DropEvent): void {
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

		// Calculate where the user dropped
		const dropPos = calculatePosition(
			this.getRotation(),
			rect.width,
			rect.height,
			browserEvent.clientX - rect.left,
			browserEvent.clientY - rect.top,
			this.getRows(),
			this.getColumns(),
		);

		// Apply drag offset (where within the cell the user grabbed)
		const offset = calculateDragOffset(
			draggedControl.getColumn(),
			draggedControl.getRow(),
			startPos.column,
			startPos.row,
		);
		const targetCol = dropPos.column + offset.offsetColumn;
		const targetRow = dropPos.row + offset.offsetRow;

		// Build list of existing items as GridItems for collision check
		const gridItems: GridItem[] = this.getItems().map((it) => it.toGridItem());

		// Check if the dragged item fits at the target position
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

		let result: TablarDragResult;

		if (collision.fits) {
			// No collision -- move directly
			if (this.getDragDropAutoUpdate()) {
				draggedControl.setProperty("column", targetCol);
				draggedControl.setProperty("row", targetRow);
			}
			result = { success: true, reason: "Moved to target position" };
		} else if (this.getDropSwapEnabled() && collision.occupyingItems.length > 0) {
			// Try swap -- check if ALL occupying items fit at the dragged item's original position
			const sourceCol = draggedControl.getColumn();
			const sourceRow = draggedControl.getRow();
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

			if (allFit) {
				if (this.getDragDropAutoUpdate()) {
					// Swap positions
					for (const occItem of collision.occupyingItems) {
						const tablarItem = this.getItems().find((i) => i.getKey() === occItem.key);
						if (tablarItem) {
							tablarItem.setProperty("column", sourceCol);
							tablarItem.setProperty("row", sourceRow);
						}
					}
					draggedControl.setProperty("column", targetCol);
					draggedControl.setProperty("row", targetRow);
				}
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

		// Map occupying GridItems back to TablarItems for the event
		const occupyingTablarItems = collision.occupyingItems
			.map((gi) => this.getItems().find((i) => i.getKey() === gi.key))
			.filter(Boolean);

		this.fireEvent("drop", {
			dragged: draggedControl,
			targetColumn: targetCol,
			targetRow: targetRow,
			occupyingItems: occupyingTablarItems,
			result,
		});
	}
}
