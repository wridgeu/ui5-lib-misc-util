import BasicTablarItem from "ui5/misc/util/gridvis/basictablar/BasicTablarItem";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/gridvis/CornerShape";
import { cssgrid } from "sap/ui/layout/library";
import Design from "ui5/misc/util/gridvis/Design";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./BasicTablar" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $BasicTablarSettings extends $ControlSettings {
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the BasicTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;
        rows?: number | PropertyBindingInfo | `{${string}}`;
        cellWidth?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;
        cellHeight?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;
        gap?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Visual-design variant for the container surface.
         */
        design?: Design | PropertyBindingInfo | `{${string}}`;
        dragDropEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Receives (draggedItem, column, row) and returns true to allow
        or false to block. When blocked, the indicator shows "blocked".
        The dropRequested event still fires for event-based handling.
         */
        dropFilter?: (Function | null) | PropertyBindingInfo | `{${string}}`;
        dropSwapEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        showGrid?: boolean | PropertyBindingInfo | `{${string}}`;
        items?: BasicTablarItem[] | BasicTablarItem | AggregationBindingInfo | `{${string}}`;
        ariaLabelledBy?: Control | string | (Control | string)[];
        press?: (event: BasicTablar$PressEvent) => void;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        dragStart?: (event: BasicTablar$DragStartEvent) => void;
        dragEnd?: (event: BasicTablar$DragEndEvent) => void;
        dropRequested?: (event: BasicTablar$DropRequestedEvent) => void;
        drop?: (event: BasicTablar$DropEvent) => void;
    }

    export default interface BasicTablar {

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Default value is: ""
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [width=""] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Gets current value of property "height".
         *
         * Default value is: ""
         * @returns Value of property "height"
         */
        getHeight(): CSSSize;

        /**
         * Sets a new value for property "height".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [height=""] New value for property "height"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeight(height: CSSSize): this;

        // property: columns

        /**
         * Gets current value of property "columns".
         *
         * Default value is: 1
         * @returns Value of property "columns"
         */
        getColumns(): number;

        /**
         * Sets a new value for property "columns".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [columns=1] New value for property "columns"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumns(columns: number): this;

        // property: cornerShape

        /**
         * Gets current value of property "cornerShape".
         *
         * Corner shape of the BasicTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         *
         * Default value is: "Rounded"
         * @returns Value of property "cornerShape"
         */
        getCornerShape(): CornerShape;

        /**
         * Sets a new value for property "cornerShape".
         *
         * Corner shape of the BasicTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Rounded"
         * @param [cornerShape="Rounded"] New value for property "cornerShape"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: rows

        /**
         * Gets current value of property "rows".
         *
         * Default value is: 1
         * @returns Value of property "rows"
         */
        getRows(): number;

        /**
         * Sets a new value for property "rows".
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
         * Default value is: "1fr"
         * @returns Value of property "cellWidth"
         */
        getCellWidth(): cssgrid.CSSGridTrack;

        /**
         * Sets a new value for property "cellWidth".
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
         * Default value is: "5rem"
         * @returns Value of property "cellHeight"
         */
        getCellHeight(): cssgrid.CSSGridTrack;

        /**
         * Sets a new value for property "cellHeight".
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
         * Default value is: "0.25rem"
         * @returns Value of property "gap"
         */
        getGap(): CSSSize;

        /**
         * Sets a new value for property "gap".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "0.25rem"
         * @param [gap="0.25rem"] New value for property "gap"
         * @returns Reference to "this" in order to allow method chaining
         */
        setGap(gap: CSSSize): this;

        // property: design

        /**
         * Gets current value of property "design".
         *
         * Visual-design variant for the container surface.
         *
         * Default value is: "Grey"
         * @returns Value of property "design"
         */
        getDesign(): Design;

        /**
         * Sets a new value for property "design".
         *
         * Visual-design variant for the container surface.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Grey"
         * @param [design="Grey"] New value for property "design"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDesign(design: Design): this;

        // property: dragDropEnabled

        /**
         * Gets current value of property "dragDropEnabled".
         *
         * Default value is: false
         * @returns Value of property "dragDropEnabled"
         */
        getDragDropEnabled(): boolean;

        /**
         * Sets a new value for property "dragDropEnabled".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [dragDropEnabled=false] New value for property "dragDropEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDragDropEnabled(dragDropEnabled: boolean): this;

        // property: dropFilter

        /**
         * Gets current value of property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Receives (draggedItem, column, row) and returns true to allow
        or false to block. When blocked, the indicator shows "blocked".
        The dropRequested event still fires for event-based handling.
         *
         * @returns Value of property "dropFilter"
         */
        getDropFilter(): Function | null;

        /**
         * Sets a new value for property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Receives (draggedItem, column, row) and returns true to allow
        or false to block. When blocked, the indicator shows "blocked".
        The dropRequested event still fires for event-based handling.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * @param dropFilter New value for property "dropFilter"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDropFilter(dropFilter: Function | null): this;

        // property: dropSwapEnabled

        /**
         * Gets current value of property "dropSwapEnabled".
         *
         * Default value is: false
         * @returns Value of property "dropSwapEnabled"
         */
        getDropSwapEnabled(): boolean;

        /**
         * Sets a new value for property "dropSwapEnabled".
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

        // aggregation: items

        /**
         * Gets content of aggregation "items".
         */
        getItems(): BasicTablarItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: BasicTablarItem): this;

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
        insertItem(items: BasicTablarItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | BasicTablarItem): BasicTablarItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): BasicTablarItem[];

        /**
         * Checks for the provided "ui5.misc.util.gridvis.basictablar.BasicTablarItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: BasicTablarItem): number;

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
         * Attaches event handler "fn" to the "press" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress(fn: (event: BasicTablar$PressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "press" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "press" event of this "BasicTablar".
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachPress(fn: (event: BasicTablar$PressEvent) => void, listener?: object): this;

        /**
         * Fires event "press" to attached listeners.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.column]
         * @param [mParameters.row]
         * @param [mParameters.item]
         * @param [mParameters.browserEvent]
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        firePress(parameters?: BasicTablar$PressEventParameters): this;

        // event: dragStart

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "BasicTablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart(fn: (event: BasicTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "BasicTablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragStart" event of this "BasicTablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragStart(fn: (event: BasicTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fires event "dragStart" to attached listeners.
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item]
         * @param [mParameters.sourceColumn]
         * @param [mParameters.sourceRow]
         * @param [mParameters.browserEvent]
         *
         * @returns Whether or not to prevent the default action
         */
        fireDragStart(parameters?: BasicTablar$DragStartEventParameters): boolean;

        // event: dragEnd

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd(fn: (event: BasicTablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DragEndEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragEnd" event of this "BasicTablar".
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragEnd(fn: (event: BasicTablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Fires event "dragEnd" to attached listeners.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item]
         * @param [mParameters.browserEvent]
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDragEnd(parameters?: BasicTablar$DragEndEventParameters): this;

        // event: dropRequested

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested(fn: (event: BasicTablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dropRequested" event of this "BasicTablar".
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDropRequested(fn: (event: BasicTablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Fires event "dropRequested" to attached listeners.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem]
         * @param [mParameters.targetColumn]
         * @param [mParameters.targetRow]
         * @param [mParameters.occupyingItems]
         * @param [mParameters.action]
         * @param [mParameters.browserEvent]
         *
         * @returns Whether or not to prevent the default action
         */
        fireDropRequested(parameters?: BasicTablar$DropRequestedEventParameters): boolean;

        // event: drop

        /**
         * Attaches event handler "fn" to the "drop" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop(fn: (event: BasicTablar$DropEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "drop" event of this "BasicTablar".
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "BasicTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "BasicTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DropEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "drop" event of this "BasicTablar".
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDrop(fn: (event: BasicTablar$DropEvent) => void, listener?: object): this;

        /**
         * Fires event "drop" to attached listeners.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem]
         * @param [mParameters.sourceColumn]
         * @param [mParameters.sourceRow]
         * @param [mParameters.targetColumn]
         * @param [mParameters.targetRow]
         * @param [mParameters.occupyingItems]
         * @param [mParameters.result]
         * @param [mParameters.browserEvent]
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDrop(parameters?: BasicTablar$DropEventParameters): this;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'press' event.
     */
    export interface BasicTablar$PressEventParameters {
        column?: number;
        row?: number;
        item?: BasicTablarItem;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `BasicTablarItem`) for per-item lock semantics
    rather than filtering in this handler; `locked` also covers swap-target
    blocking.
     */
    export interface BasicTablar$DragStartEventParameters {
        item?: BasicTablarItem;
        sourceColumn?: number;
        sourceRow?: number;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'dragEnd' event.
     */
    export interface BasicTablar$DragEndEventParameters {
        item?: BasicTablarItem;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'dropRequested' event.
     */
    export interface BasicTablar$DropRequestedEventParameters {
        draggedItem?: BasicTablarItem;
        targetColumn?: number;
        targetRow?: number;
        occupyingItems?: BasicTablarItem[];
        action?: string;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'drop' event.
     */
    export interface BasicTablar$DropEventParameters {
        draggedItem?: BasicTablarItem;
        sourceColumn?: number;
        sourceRow?: number;
        targetColumn?: number;
        targetRow?: number;
        occupyingItems?: BasicTablarItem[];
        result?: object;
        browserEvent?: object;
    }

    /**
     * Type describing the BasicTablar's 'press' event.
     */
    export type BasicTablar$PressEvent = Event<BasicTablar$PressEventParameters>;

    /**
     * Type describing the BasicTablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `BasicTablarItem`) for per-item lock semantics
    rather than filtering in this handler; `locked` also covers swap-target
    blocking.
     */
    export type BasicTablar$DragStartEvent = Event<BasicTablar$DragStartEventParameters>;

    /**
     * Type describing the BasicTablar's 'dragEnd' event.
     */
    export type BasicTablar$DragEndEvent = Event<BasicTablar$DragEndEventParameters>;

    /**
     * Type describing the BasicTablar's 'dropRequested' event.
     */
    export type BasicTablar$DropRequestedEvent = Event<BasicTablar$DropRequestedEventParameters>;

    /**
     * Type describing the BasicTablar's 'drop' event.
     */
    export type BasicTablar$DropEvent = Event<BasicTablar$DropEventParameters>;
}
