import DynamicGridItem from "ui5/misc/util/gridvis/dynamicgrid/DynamicGridItem";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./DynamicGrid" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $DynamicGridSettings extends $ControlSettings {

        /**
         * Maximum number of columns in the grid coordinate space.
         */
        maxCols?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Maximum number of rows in the grid coordinate space.
         */
        maxRows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Gap between grid cells in pixels. Applied by the renderer as a calc() inset on each cell's position.
         */
        gap?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Overall control width (CSS size).
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Overall control height (CSS size).
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to render interactive placeholders for uncovered grid positions.
        
        Performance note. Each placeholder is an absolute-positioned
        `<div>` with role/aria attributes. Total DOM nodes equal
        `maxCols * maxRows - covered`. For grids beyond ~100 cells
        consider setting `showPlaceholders: false`. With placeholders
        disabled, empty cells produce no DOM and are not focusable;
        spatial navigation only traverses item cells. Re-enable
        placeholders if empty-cell focus or `placeholderPress` is
        required.
         */
        showPlaceholders?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Additional CSS class appended to each placeholder element.
         */
        placeholderClass?: string | PropertyBindingInfo;

        /**
         * Key of the currently highlighted/selected item (matches
        `DynamicGridItem.key`, or `"{gridX}-{gridY}"` when `key` is empty).
        Updates the DOM in place without re-rendering the grid.
         */
        selectedKey?: string | PropertyBindingInfo;

        /**
         * Items displayed in the grid (default aggregation).
         */
        items?: DynamicGridItem[] | DynamicGridItem | AggregationBindingInfo | `{${string}}`;

        /**
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         */
        itemPress?: (event: DynamicGrid$ItemPressEvent) => void;

        /**
         * Fired when a placeholder cell is activated via click or keyboard.
         */
        placeholderPress?: (event: DynamicGrid$PlaceholderPressEvent) => void;
    }

    export default interface DynamicGrid {

        // property: maxCols

        /**
         * Gets current value of property "maxCols".
         *
         * Maximum number of columns in the grid coordinate space.
         *
         * Default value is: 5
         * @returns Value of property "maxCols"
         */
        getMaxCols(): number;

        /**
         * Sets a new value for property "maxCols".
         *
         * Maximum number of columns in the grid coordinate space.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 5
         * @param [maxCols=5] New value for property "maxCols"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxCols(maxCols: number): this;

        // property: maxRows

        /**
         * Gets current value of property "maxRows".
         *
         * Maximum number of rows in the grid coordinate space.
         *
         * Default value is: 5
         * @returns Value of property "maxRows"
         */
        getMaxRows(): number;

        /**
         * Sets a new value for property "maxRows".
         *
         * Maximum number of rows in the grid coordinate space.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 5
         * @param [maxRows=5] New value for property "maxRows"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMaxRows(maxRows: number): this;

        // property: gap

        /**
         * Gets current value of property "gap".
         *
         * Gap between grid cells in pixels. Applied by the renderer as a calc() inset on each cell's position.
         *
         * Default value is: 3
         * @returns Value of property "gap"
         */
        getGap(): number;

        /**
         * Sets a new value for property "gap".
         *
         * Gap between grid cells in pixels. Applied by the renderer as a calc() inset on each cell's position.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 3
         * @param [gap=3] New value for property "gap"
         * @returns Reference to "this" in order to allow method chaining
         */
        setGap(gap: number): this;

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Overall control width (CSS size).
         *
         * Default value is: "100%"
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * Overall control width (CSS size).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "100%"
         * @param [width="100%"] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Gets current value of property "height".
         *
         * Overall control height (CSS size).
         *
         * Default value is: "100%"
         * @returns Value of property "height"
         */
        getHeight(): CSSSize;

        /**
         * Sets a new value for property "height".
         *
         * Overall control height (CSS size).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "100%"
         * @param [height="100%"] New value for property "height"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeight(height: CSSSize): this;

        // property: showPlaceholders

        /**
         * Gets current value of property "showPlaceholders".
         *
         * Whether to render interactive placeholders for uncovered grid positions.
        
        Performance note. Each placeholder is an absolute-positioned
        `<div>` with role/aria attributes. Total DOM nodes equal
        `maxCols * maxRows - covered`. For grids beyond ~100 cells
        consider setting `showPlaceholders: false`. With placeholders
        disabled, empty cells produce no DOM and are not focusable;
        spatial navigation only traverses item cells. Re-enable
        placeholders if empty-cell focus or `placeholderPress` is
        required.
         *
         * Default value is: true
         * @returns Value of property "showPlaceholders"
         */
        getShowPlaceholders(): boolean;

        /**
         * Sets a new value for property "showPlaceholders".
         *
         * Whether to render interactive placeholders for uncovered grid positions.
        
        Performance note. Each placeholder is an absolute-positioned
        `<div>` with role/aria attributes. Total DOM nodes equal
        `maxCols * maxRows - covered`. For grids beyond ~100 cells
        consider setting `showPlaceholders: false`. With placeholders
        disabled, empty cells produce no DOM and are not focusable;
        spatial navigation only traverses item cells. Re-enable
        placeholders if empty-cell focus or `placeholderPress` is
        required.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [showPlaceholders=true] New value for property "showPlaceholders"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowPlaceholders(showPlaceholders: boolean): this;

        // property: placeholderClass

        /**
         * Gets current value of property "placeholderClass".
         *
         * Additional CSS class appended to each placeholder element.
         *
         * Default value is: ""
         * @returns Value of property "placeholderClass"
         */
        getPlaceholderClass(): string;

        /**
         * Sets a new value for property "placeholderClass".
         *
         * Additional CSS class appended to each placeholder element.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [placeholderClass=""] New value for property "placeholderClass"
         * @returns Reference to "this" in order to allow method chaining
         */
        setPlaceholderClass(placeholderClass: string): this;

        // property: selectedKey

        /**
         * Gets current value of property "selectedKey".
         *
         * Key of the currently highlighted/selected item (matches
        `DynamicGridItem.key`, or `"{gridX}-{gridY}"` when `key` is empty).
        Updates the DOM in place without re-rendering the grid.
         *
         * Default value is: ""
         * @returns Value of property "selectedKey"
         */
        getSelectedKey(): string;

        /**
         * Sets a new value for property "selectedKey".
         *
         * Key of the currently highlighted/selected item (matches
        `DynamicGridItem.key`, or `"{gridX}-{gridY}"` when `key` is empty).
        Updates the DOM in place without re-rendering the grid.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [selectedKey=""] New value for property "selectedKey"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSelectedKey(selectedKey: string): this;

        // aggregation: items

        /**
         * Gets content of aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         */
        getItems(): DynamicGridItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: DynamicGridItem): this;

        /**
         * Inserts a item into the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to insert; if empty, nothing is inserted
         * @param index The "0"-based index the item should be inserted at; for
         *              a negative value of "iIndex", the item is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the item is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertItem(items: DynamicGridItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | DynamicGridItem): DynamicGridItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Items displayed in the grid (default aggregation).
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): DynamicGridItem[];

        /**
         * Checks for the provided "ui5.misc.util.gridvis.dynamicgrid.DynamicGridItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * Items displayed in the grid (default aggregation).
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: DynamicGridItem): number;

        /**
         * Destroys all the items in the aggregation "items".
         *
         * Items displayed in the grid (default aggregation).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyItems(): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         *
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // event: itemPress

        /**
         * Attaches event handler "fn" to the "itemPress" event of this "DynamicGrid".
         *
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "DynamicGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "DynamicGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachItemPress(fn: (event: DynamicGrid$ItemPressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "itemPress" event of this "DynamicGrid".
         *
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "DynamicGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "DynamicGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachItemPress<CustomDataType extends object>(data: CustomDataType, fn: (event: DynamicGrid$ItemPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "itemPress" event of this "DynamicGrid".
         *
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachItemPress(fn: (event: DynamicGrid$ItemPressEvent) => void, listener?: object): this;

        /**
         * Fires event "itemPress" to attached listeners.
         *
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The activated grid item.
         * @param [mParameters.browserEvent] The native browser event (`MouseEvent` or `KeyboardEvent`).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireItemPress(parameters?: DynamicGrid$ItemPressEventParameters): this;

        // event: placeholderPress

        /**
         * Attaches event handler "fn" to the "placeholderPress" event of this "DynamicGrid".
         *
         * Fired when a placeholder cell is activated via click or keyboard.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "DynamicGrid" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "DynamicGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPlaceholderPress(fn: (event: DynamicGrid$PlaceholderPressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "placeholderPress" event of this "DynamicGrid".
         *
         * Fired when a placeholder cell is activated via click or keyboard.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "DynamicGrid" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "DynamicGrid" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPlaceholderPress<CustomDataType extends object>(data: CustomDataType, fn: (event: DynamicGrid$PlaceholderPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "placeholderPress" event of this "DynamicGrid".
         *
         * Fired when a placeholder cell is activated via click or keyboard.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachPlaceholderPress(fn: (event: DynamicGrid$PlaceholderPressEvent) => void, listener?: object): this;

        /**
         * Fires event "placeholderPress" to attached listeners.
         *
         * Fired when a placeholder cell is activated via click or keyboard.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.gridX] 1-based column of the activated placeholder cell.
         * @param [mParameters.gridY] 1-based row of the activated placeholder cell.
         * @param [mParameters.browserEvent] The native browser event (`MouseEvent` or `KeyboardEvent`).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        firePlaceholderPress(parameters?: DynamicGrid$PlaceholderPressEventParameters): this;
    }

    /**
     * Interface describing the parameters of DynamicGrid's 'itemPress' event.
     * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
     */
    export interface DynamicGrid$ItemPressEventParameters {

        /**
         * The activated grid item.
         */
        item?: DynamicGridItem;

        /**
         * The native browser event (`MouseEvent` or `KeyboardEvent`).
         */
        browserEvent?: object | null;
    }

    /**
     * Interface describing the parameters of DynamicGrid's 'placeholderPress' event.
     * Fired when a placeholder cell is activated via click or keyboard.
     */
    export interface DynamicGrid$PlaceholderPressEventParameters {

        /**
         * 1-based column of the activated placeholder cell.
         */
        gridX?: number;

        /**
         * 1-based row of the activated placeholder cell.
         */
        gridY?: number;

        /**
         * The native browser event (`MouseEvent` or `KeyboardEvent`).
         */
        browserEvent?: object | null;
    }

    /**
     * Type describing the DynamicGrid's 'itemPress' event.
     * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
     */
    export type DynamicGrid$ItemPressEvent = Event<DynamicGrid$ItemPressEventParameters>;

    /**
     * Type describing the DynamicGrid's 'placeholderPress' event.
     * Fired when a placeholder cell is activated via click or keyboard.
     */
    export type DynamicGrid$PlaceholderPressEvent = Event<DynamicGrid$PlaceholderPressEventParameters>;
}
