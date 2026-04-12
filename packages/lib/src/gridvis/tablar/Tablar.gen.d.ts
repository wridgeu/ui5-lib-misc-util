import TablarItem from "ui5/misc/util/gridvis/tablar/TablarItem";
import Event from "sap/ui/base/Event";
import { cssgrid } from "sap/ui/layout/library";
import { CSSSize } from "sap/ui/core/library";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./Tablar" {
	/**
	 * Interface defining the settings object used in constructor calls
	 */
	interface $TablarSettings extends $ControlSettings {
		/**
		 * Number of columns in the grid
		 */
		columns?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Number of rows in the grid
		 */
		rows?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Width of each grid cell (any CSS grid track size, e.g. "1fr", "auto", "5rem")
		 */
		cellWidth?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;

		/**
		 * Height of each grid cell (any CSS grid track size, e.g. "5rem", "1fr", "auto")
		 */
		cellHeight?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;

		/**
		 * Gap between grid cells (CSS size)
		 */
		gap?: CSSSize | PropertyBindingInfo | `{${string}}`;

		/**
		 * Rotation in degrees (0, 90, 180, or 270)
		 */
		rotation?: number | PropertyBindingInfo | `{${string}}`;

		/**
		 * Whether drag-and-drop is enabled
		 */
		dragDropEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

		/**
		 * Whether dropping on occupied cells triggers a position swap
		 */
		dropSwapEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

		/**
		 * Whether to show a debug grid overlay visualizing all cell positions
		 */
		showGrid?: boolean | PropertyBindingInfo | `{${string}}`;

		/**
		 * Whether the control auto-updates item positions after drop
		 */
		dragDropAutoUpdate?: boolean | PropertyBindingInfo | `{${string}}`;
		items?: TablarItem[] | TablarItem | AggregationBindingInfo | `{${string}}`;
		ariaLabelledBy?: Control | string | (Control | string)[];

		/**
		 * Fired when a grid cell is clicked/tapped.
		 */
		press?: (event: Tablar$PressEvent) => void;

		/**
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         */
		dropRequested?: (event: Tablar$DropRequestedEvent) => void;

		/**
		 * Fired after a drop action has been processed (or denied).
		 */
		drop?: (event: Tablar$DropEvent) => void;

		/**
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 */
		rotateRequested?: (event: Tablar$RotateRequestedEvent) => void;
	}

	export default interface Tablar {
		// property: columns

		/**
		 * Number of columns in the grid
		 */
		getColumns(): number;

		/**
		 * Number of columns in the grid
		 */
		setColumns(columns: number): this;

		// property: rows

		/**
		 * Number of rows in the grid
		 */
		getRows(): number;

		/**
		 * Number of rows in the grid
		 */
		setRows(rows: number): this;

		// property: cellWidth

		/**
		 * Width of each grid cell (any CSS grid track size, e.g. "1fr", "auto", "5rem")
		 */
		getCellWidth(): cssgrid.CSSGridTrack;

		/**
		 * Width of each grid cell (any CSS grid track size, e.g. "1fr", "auto", "5rem")
		 */
		setCellWidth(cellWidth: cssgrid.CSSGridTrack): this;

		// property: cellHeight

		/**
		 * Height of each grid cell (any CSS grid track size, e.g. "5rem", "1fr", "auto")
		 */
		getCellHeight(): cssgrid.CSSGridTrack;

		/**
		 * Height of each grid cell (any CSS grid track size, e.g. "5rem", "1fr", "auto")
		 */
		setCellHeight(cellHeight: cssgrid.CSSGridTrack): this;

		// property: gap

		/**
		 * Gap between grid cells (CSS size)
		 */
		getGap(): CSSSize;

		/**
		 * Gap between grid cells (CSS size)
		 */
		setGap(gap: CSSSize): this;

		// property: rotation

		/**
		 * Rotation in degrees (0, 90, 180, or 270)
		 */
		getRotation(): number;

		/**
		 * Rotation in degrees (0, 90, 180, or 270)
		 */
		setRotation(rotation: number): this;

		// property: dragDropEnabled

		/**
		 * Whether drag-and-drop is enabled
		 */
		getDragDropEnabled(): boolean;

		/**
		 * Whether drag-and-drop is enabled
		 */
		setDragDropEnabled(dragDropEnabled: boolean): this;

		// property: dropSwapEnabled

		/**
		 * Whether dropping on occupied cells triggers a position swap
		 */
		getDropSwapEnabled(): boolean;

		/**
		 * Whether dropping on occupied cells triggers a position swap
		 */
		setDropSwapEnabled(dropSwapEnabled: boolean): this;

		// property: showGrid

		/**
		 * Whether to show a debug grid overlay visualizing all cell positions
		 */
		getShowGrid(): boolean;

		/**
		 * Whether to show a debug grid overlay visualizing all cell positions
		 */
		setShowGrid(showGrid: boolean): this;

		// property: dragDropAutoUpdate

		/**
		 * Whether the control auto-updates item positions after drop
		 */
		getDragDropAutoUpdate(): boolean;

		/**
		 * Whether the control auto-updates item positions after drop
		 */
		setDragDropAutoUpdate(dragDropAutoUpdate: boolean): this;

		// aggregation: items
		getItems(): TablarItem[];
		addItem(items: TablarItem): this;
		insertItem(items: TablarItem, index: number): this;
		removeItem(items: number | string | TablarItem): TablarItem | null;
		removeAllItems(): TablarItem[];
		indexOfItem(items: TablarItem): number;
		destroyItems(): this;

		// association: ariaLabelledBy
		getAriaLabelledBy(): string[];
		addAriaLabelledBy(ariaLabelledBy: string | Control): this;
		removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;
		removeAllAriaLabelledBy(): string[];

		// event: press

		/**
		 * Fired when a grid cell is clicked/tapped.
		 */
		attachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

		/**
		 * Fired when a grid cell is clicked/tapped.
		 */
		attachPress<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$PressEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
		 * Fired when a grid cell is clicked/tapped.
		 */
		detachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

		/**
		 * Fired when a grid cell is clicked/tapped.
		 */
		firePress(parameters?: Tablar$PressEventParameters): this;

		// event: dropRequested

		/**
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         */
		attachDropRequested(
			fn: (event: Tablar$DropRequestedEvent) => void,
			listener?: object,
		): this;

		/**
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         */
		attachDropRequested<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$DropRequestedEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         */
		detachDropRequested(
			fn: (event: Tablar$DropRequestedEvent) => void,
			listener?: object,
		): this;

		/**
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         */
		fireDropRequested(parameters?: Tablar$DropRequestedEventParameters): boolean;

		// event: drop

		/**
		 * Fired after a drop action has been processed (or denied).
		 */
		attachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

		/**
		 * Fired after a drop action has been processed (or denied).
		 */
		attachDrop<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$DropEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
		 * Fired after a drop action has been processed (or denied).
		 */
		detachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

		/**
		 * Fired after a drop action has been processed (or denied).
		 */
		fireDrop(parameters?: Tablar$DropEventParameters): this;

		// event: rotateRequested

		/**
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 */
		attachRotateRequested(
			fn: (event: Tablar$RotateRequestedEvent) => void,
			listener?: object,
		): this;

		/**
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 */
		attachRotateRequested<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$RotateRequestedEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 */
		detachRotateRequested(
			fn: (event: Tablar$RotateRequestedEvent) => void,
			listener?: object,
		): this;

		/**
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 */
		fireRotateRequested(parameters?: Tablar$RotateRequestedEventParameters): boolean;
	}

	/**
	 * Interface describing the parameters of Tablar's 'press' event.
	 * Fired when a grid cell is clicked/tapped.
	 */
	export interface Tablar$PressEventParameters {
		column?: number;
		row?: number;
		item?: TablarItem;
		browserEvent?: object;
	}

	/**
     * Interface describing the parameters of Tablar's 'dropRequested' event.
     * Fired before a drop action is executed. Call preventDefault() to deny
    the drop. Consumers can use this for validation, confirmation dialogs,
    or business rule enforcement.
     */
	export interface Tablar$DropRequestedEventParameters {
		dragged?: TablarItem;
		targetColumn?: number;
		targetRow?: number;
		occupyingItems?: TablarItem[];
		action?: string;
		browserEvent?: object;
	}

	/**
	 * Interface describing the parameters of Tablar's 'drop' event.
	 * Fired after a drop action has been processed (or denied).
	 */
	export interface Tablar$DropEventParameters {
		dragged?: TablarItem;
		sourceColumn?: number;
		sourceRow?: number;
		targetColumn?: number;
		targetRow?: number;
		occupyingItems?: TablarItem[];
		result?: object;
		browserEvent?: object;
	}

	/**
	 * Interface describing the parameters of Tablar's 'rotateRequested' event.
	 * Fired when an item rotation is requested. Call preventDefault() to deny.
	 */
	export interface Tablar$RotateRequestedEventParameters {
		item?: TablarItem;
		oldRotation?: number;
		newRotation?: number;
		browserEvent?: object;
	}

	/**
	 * Type describing the Tablar's 'press' event.
	 * Fired when a grid cell is clicked/tapped.
	 */
	export type Tablar$PressEvent = Event<Tablar$PressEventParameters>;

	/**
     * Type describing the Tablar's 'dropRequested' event.
     * Fired before a drop action is executed. Call preventDefault() to deny
    the drop. Consumers can use this for validation, confirmation dialogs,
    or business rule enforcement.
     */
	export type Tablar$DropRequestedEvent = Event<Tablar$DropRequestedEventParameters>;

	/**
	 * Type describing the Tablar's 'drop' event.
	 * Fired after a drop action has been processed (or denied).
	 */
	export type Tablar$DropEvent = Event<Tablar$DropEventParameters>;

	/**
	 * Type describing the Tablar's 'rotateRequested' event.
	 * Fired when an item rotation is requested. Call preventDefault() to deny.
	 */
	export type Tablar$RotateRequestedEvent = Event<Tablar$RotateRequestedEventParameters>;
}
