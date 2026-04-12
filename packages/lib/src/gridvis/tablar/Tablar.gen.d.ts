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
		 * Gets current value of property "columns".
		 *
		 * Number of columns in the grid
		 *
		 * Default value is: 1
		 * @returns Value of property "columns"
		 */
		getColumns(): number;

		/**
		 * Sets a new value for property "columns".
		 *
		 * Number of columns in the grid
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: 1
		 * @param [columns=1] New value for property "columns"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setColumns(columns: number): this;

		// property: rows

		/**
		 * Gets current value of property "rows".
		 *
		 * Number of rows in the grid
		 *
		 * Default value is: 1
		 * @returns Value of property "rows"
		 */
		getRows(): number;

		/**
		 * Sets a new value for property "rows".
		 *
		 * Number of rows in the grid
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: 1
		 * @param [rows=1] New value for property "rows"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setRows(rows: number): this;

		// property: cellWidth

		/**
		 * Gets current value of property "cellWidth".
		 *
		 * Width of each grid cell (any CSS grid track size, e.g. "1fr", "auto", "5rem")
		 *
		 * Default value is: "1fr"
		 * @returns Value of property "cellWidth"
		 */
		getCellWidth(): cssgrid.CSSGridTrack;

		/**
		 * Sets a new value for property "cellWidth".
		 *
		 * Width of each grid cell (any CSS grid track size, e.g. "1fr", "auto", "5rem")
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: "1fr"
		 * @param [cellWidth="1fr"] New value for property "cellWidth"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setCellWidth(cellWidth: cssgrid.CSSGridTrack): this;

		// property: cellHeight

		/**
		 * Gets current value of property "cellHeight".
		 *
		 * Height of each grid cell (any CSS grid track size, e.g. "5rem", "1fr", "auto")
		 *
		 * Default value is: "5rem"
		 * @returns Value of property "cellHeight"
		 */
		getCellHeight(): cssgrid.CSSGridTrack;

		/**
		 * Sets a new value for property "cellHeight".
		 *
		 * Height of each grid cell (any CSS grid track size, e.g. "5rem", "1fr", "auto")
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: "5rem"
		 * @param [cellHeight="5rem"] New value for property "cellHeight"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setCellHeight(cellHeight: cssgrid.CSSGridTrack): this;

		// property: gap

		/**
		 * Gets current value of property "gap".
		 *
		 * Gap between grid cells (CSS size)
		 *
		 * Default value is: "0.25rem"
		 * @returns Value of property "gap"
		 */
		getGap(): CSSSize;

		/**
		 * Sets a new value for property "gap".
		 *
		 * Gap between grid cells (CSS size)
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: "0.25rem"
		 * @param [gap="0.25rem"] New value for property "gap"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setGap(gap: CSSSize): this;

		// property: rotation

		/**
		 * Gets current value of property "rotation".
		 *
		 * Rotation in degrees (0, 90, 180, or 270)
		 *
		 * Default value is: 0
		 * @returns Value of property "rotation"
		 */
		getRotation(): number;

		/**
		 * Sets a new value for property "rotation".
		 *
		 * Rotation in degrees (0, 90, 180, or 270)
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: 0
		 * @param [rotation=0] New value for property "rotation"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setRotation(rotation: number): this;

		// property: dragDropEnabled

		/**
		 * Gets current value of property "dragDropEnabled".
		 *
		 * Whether drag-and-drop is enabled
		 *
		 * Default value is: false
		 * @returns Value of property "dragDropEnabled"
		 */
		getDragDropEnabled(): boolean;

		/**
		 * Sets a new value for property "dragDropEnabled".
		 *
		 * Whether drag-and-drop is enabled
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: false
		 * @param [dragDropEnabled=false] New value for property "dragDropEnabled"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setDragDropEnabled(dragDropEnabled: boolean): this;

		// property: dropSwapEnabled

		/**
		 * Gets current value of property "dropSwapEnabled".
		 *
		 * Whether dropping on occupied cells triggers a position swap
		 *
		 * Default value is: false
		 * @returns Value of property "dropSwapEnabled"
		 */
		getDropSwapEnabled(): boolean;

		/**
		 * Sets a new value for property "dropSwapEnabled".
		 *
		 * Whether dropping on occupied cells triggers a position swap
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: false
		 * @param [dropSwapEnabled=false] New value for property "dropSwapEnabled"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setDropSwapEnabled(dropSwapEnabled: boolean): this;

		// property: showGrid

		/**
		 * Gets current value of property "showGrid".
		 *
		 * Whether to show a debug grid overlay visualizing all cell positions
		 *
		 * Default value is: false
		 * @returns Value of property "showGrid"
		 */
		getShowGrid(): boolean;

		/**
		 * Sets a new value for property "showGrid".
		 *
		 * Whether to show a debug grid overlay visualizing all cell positions
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: false
		 * @param [showGrid=false] New value for property "showGrid"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setShowGrid(showGrid: boolean): this;

		// property: dragDropAutoUpdate

		/**
		 * Gets current value of property "dragDropAutoUpdate".
		 *
		 * Whether the control auto-updates item positions after drop
		 *
		 * Default value is: true
		 * @returns Value of property "dragDropAutoUpdate"
		 */
		getDragDropAutoUpdate(): boolean;

		/**
		 * Sets a new value for property "dragDropAutoUpdate".
		 *
		 * Whether the control auto-updates item positions after drop
		 *
		 * When called with a value of "null" or "undefined", the default value of the property will be restored.
		 *
		 * Default value is: true
		 * @param [dragDropAutoUpdate=true] New value for property "dragDropAutoUpdate"
		 * @returns Reference to "this" in order to allow method chaining
		 */
		setDragDropAutoUpdate(dragDropAutoUpdate: boolean): this;

		// aggregation: items

		/**
		 * Gets content of aggregation "items".
		 */
		getItems(): TablarItem[];

		/**
		 * Adds some item to the aggregation "items".
		 *
		 * @param item The item to add; if empty, nothing is inserted
		 * @returns Reference to "this" in order to allow method chaining
		 */
		addItem(items: TablarItem): this;

		/**
		 * Inserts a item into the aggregation "items".
		 *
		 * @param item The item to insert; if empty, nothing is inserted
		 * @param index The "0"-based index the item should be inserted at; for
		 *              a negative value of "iIndex", the item is inserted at position 0; for a value
		 *              greater than the current size of the aggregation, the item is inserted at
		 *              the last position
		 * @returns Reference to "this" in order to allow method chaining
		 */
		insertItem(items: TablarItem, index: number): this;

		/**
		 * Removes a item from the aggregation "items".
		 *
		 * @param item The item to remove or its index or id
		 * @returns The removed item or "null"
		 */
		removeItem(items: number | string | TablarItem): TablarItem | null;

		/**
		 * Removes all the controls from the aggregation "items".
		 * Additionally, it unregisters them from the hosting UIArea.
		 *
		 * @returns  An array of the removed elements (might be empty)
		 */
		removeAllItems(): TablarItem[];

		/**
		 * Checks for the provided "ui5.misc.util.gridvis.tablar.TablarItem" in the aggregation "items".
		 * and returns its index if found or -1 otherwise.
		 *
		 * @param item The item whose index is looked for
		 * @returns The index of the provided control in the aggregation if found, or -1 otherwise
		 */
		indexOfItem(items: TablarItem): number;

		/**
		 * Destroys all the items in the aggregation "items".
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		destroyItems(): this;

		// association: ariaLabelledBy

		/**
		 * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
		 */
		getAriaLabelledBy(): string[];

		/**
		 * Adds some ariaLabelledBy into the association "ariaLabelledBy".
		 *
		 * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
		 * @returns Reference to "this" in order to allow method chaining
		 */
		addAriaLabelledBy(ariaLabelledBy: string | Control): this;

		/**
		 * Removes an ariaLabelledBy from the association named ariaLabelledBy.
		 *
		 * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
		 * @returns The removed ariaLabelledBy or "null"
		 */
		removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

		/**
		 * Removes all the controls in the association named ariaLabelledBy.
		 *
		 * @returns An array of the removed elements (might be empty)
		 */
		removeAllAriaLabelledBy(): string[];

		// event: press

		/**
		 * Attaches event handler "fn" to the "press" event of this "Tablar".
		 *
		 * Fired when a grid cell is clicked/tapped.
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "Tablar" itself.
		 *
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

		/**
		 * Attaches event handler "fn" to the "press" event of this "Tablar".
		 *
		 * Fired when a grid cell is clicked/tapped.
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "Tablar" itself.
		 *
		 * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachPress<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$PressEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
		 * Detaches event handler "fn" from the "press" event of this "Tablar".
		 *
		 * Fired when a grid cell is clicked/tapped.
		 *
		 * The passed function and listener object must match the ones used for event registration.
		 *
		 * @param fn The function to be called, when the event occurs
		 * @param listener Context object on which the given function had to be called
		 * @returns Reference to "this" in order to allow method chaining
		 */
		detachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

		/**
		 * Fires event "press" to attached listeners.
		 *
		 * Fired when a grid cell is clicked/tapped.
		 *
		 * @param parameters Parameters to pass along with the event
		 * @param [mParameters.column] Fired when a grid cell is clicked/tapped.
		 * @param [mParameters.row] Fired when a grid cell is clicked/tapped.
		 * @param [mParameters.item] Fired when a grid cell is clicked/tapped.
		 * @param [mParameters.browserEvent] Fired when a grid cell is clicked/tapped.
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		firePress(parameters?: Tablar$PressEventParameters): this;

		// event: dropRequested

		/**
         * Attaches event handler "fn" to the "dropRequested" event of this "Tablar".
         *
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
		attachDropRequested(
			fn: (event: Tablar$DropRequestedEvent) => void,
			listener?: object,
		): this;

		/**
         * Attaches event handler "fn" to the "dropRequested" event of this "Tablar".
         *
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
		attachDropRequested<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$DropRequestedEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
         * Detaches event handler "fn" from the "dropRequested" event of this "Tablar".
         *
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
		detachDropRequested(
			fn: (event: Tablar$DropRequestedEvent) => void,
			listener?: object,
		): this;

		/**
         * Fires event "dropRequested" to attached listeners.
         *
         * Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.dragged] Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         * @param [mParameters.targetColumn] Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         * @param [mParameters.targetRow] Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         * @param [mParameters.occupyingItems] Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         * @param [mParameters.action] Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         * @param [mParameters.browserEvent] Fired before a drop action is executed. Call preventDefault() to deny
        the drop. Consumers can use this for validation, confirmation dialogs,
        or business rule enforcement.
         *
         * @returns Whether or not to prevent the default action
         */
		fireDropRequested(parameters?: Tablar$DropRequestedEventParameters): boolean;

		// event: drop

		/**
		 * Attaches event handler "fn" to the "drop" event of this "Tablar".
		 *
		 * Fired after a drop action has been processed (or denied).
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "Tablar" itself.
		 *
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

		/**
		 * Attaches event handler "fn" to the "drop" event of this "Tablar".
		 *
		 * Fired after a drop action has been processed (or denied).
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "Tablar" itself.
		 *
		 * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachDrop<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$DropEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
		 * Detaches event handler "fn" from the "drop" event of this "Tablar".
		 *
		 * Fired after a drop action has been processed (or denied).
		 *
		 * The passed function and listener object must match the ones used for event registration.
		 *
		 * @param fn The function to be called, when the event occurs
		 * @param listener Context object on which the given function had to be called
		 * @returns Reference to "this" in order to allow method chaining
		 */
		detachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

		/**
		 * Fires event "drop" to attached listeners.
		 *
		 * Fired after a drop action has been processed (or denied).
		 *
		 * @param parameters Parameters to pass along with the event
		 * @param [mParameters.dragged] Fired after a drop action has been processed (or denied).
		 * @param [mParameters.sourceColumn] Fired after a drop action has been processed (or denied).
		 * @param [mParameters.sourceRow] Fired after a drop action has been processed (or denied).
		 * @param [mParameters.targetColumn] Fired after a drop action has been processed (or denied).
		 * @param [mParameters.targetRow] Fired after a drop action has been processed (or denied).
		 * @param [mParameters.occupyingItems] Fired after a drop action has been processed (or denied).
		 * @param [mParameters.result] Fired after a drop action has been processed (or denied).
		 * @param [mParameters.browserEvent] Fired after a drop action has been processed (or denied).
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		fireDrop(parameters?: Tablar$DropEventParameters): this;

		// event: rotateRequested

		/**
		 * Attaches event handler "fn" to the "rotateRequested" event of this "Tablar".
		 *
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "Tablar" itself.
		 *
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachRotateRequested(
			fn: (event: Tablar$RotateRequestedEvent) => void,
			listener?: object,
		): this;

		/**
		 * Attaches event handler "fn" to the "rotateRequested" event of this "Tablar".
		 *
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 *
		 * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
		 * otherwise it will be bound to this "Tablar" itself.
		 *
		 * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
		 * @param fn The function to be called when the event occurs
		 * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
		 *
		 * @returns Reference to "this" in order to allow method chaining
		 */
		attachRotateRequested<CustomDataType extends object>(
			data: CustomDataType,
			fn: (event: Tablar$RotateRequestedEvent, data: CustomDataType) => void,
			listener?: object,
		): this;

		/**
		 * Detaches event handler "fn" from the "rotateRequested" event of this "Tablar".
		 *
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 *
		 * The passed function and listener object must match the ones used for event registration.
		 *
		 * @param fn The function to be called, when the event occurs
		 * @param listener Context object on which the given function had to be called
		 * @returns Reference to "this" in order to allow method chaining
		 */
		detachRotateRequested(
			fn: (event: Tablar$RotateRequestedEvent) => void,
			listener?: object,
		): this;

		/**
		 * Fires event "rotateRequested" to attached listeners.
		 *
		 * Fired when an item rotation is requested. Call preventDefault() to deny.
		 *
		 * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
		 * The return value of this method indicates whether the default action should be executed.
		 *
		 * @param parameters Parameters to pass along with the event
		 * @param [mParameters.item] Fired when an item rotation is requested. Call preventDefault() to deny.
		 * @param [mParameters.oldRotation] Fired when an item rotation is requested. Call preventDefault() to deny.
		 * @param [mParameters.newRotation] Fired when an item rotation is requested. Call preventDefault() to deny.
		 * @param [mParameters.browserEvent] Fired when an item rotation is requested. Call preventDefault() to deny.
		 *
		 * @returns Whether or not to prevent the default action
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
