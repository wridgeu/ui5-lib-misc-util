import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./BasicTablarItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $BasicTablarItemSettings extends $ElementSettings {
        key?: string | PropertyBindingInfo;
        column?: number | PropertyBindingInfo | `{${string}}`;
        row?: number | PropertyBindingInfo | `{${string}}`;
        columnSpan?: number | PropertyBindingInfo | `{${string}}`;
        rowSpan?: number | PropertyBindingInfo | `{${string}}`;
        title?: string | PropertyBindingInfo;
        subtitle?: string | PropertyBindingInfo;
        state?: string | PropertyBindingInfo;

        /**
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilBasicTablarCell--locked`; the library ships no
        default style for this class, allowing consumers to theme it via their
        own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         */
        locked?: boolean | PropertyBindingInfo | `{${string}}`;
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface BasicTablarItem {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [key=""] New value for property "key"
         * @returns Reference to "this" in order to allow method chaining
         */
        setKey(key: string): this;

        // property: column

        /**
         * Gets current value of property "column".
         *
         * Default value is: 1
         * @returns Value of property "column"
         */
        getColumn(): number;

        /**
         * Sets a new value for property "column".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [column=1] New value for property "column"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumn(column: number): this;

        // property: row

        /**
         * Gets current value of property "row".
         *
         * Default value is: 1
         * @returns Value of property "row"
         */
        getRow(): number;

        /**
         * Sets a new value for property "row".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [row=1] New value for property "row"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRow(row: number): this;

        // property: columnSpan

        /**
         * Gets current value of property "columnSpan".
         *
         * Default value is: 1
         * @returns Value of property "columnSpan"
         */
        getColumnSpan(): number;

        /**
         * Sets a new value for property "columnSpan".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [columnSpan=1] New value for property "columnSpan"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumnSpan(columnSpan: number): this;

        // property: rowSpan

        /**
         * Gets current value of property "rowSpan".
         *
         * Default value is: 1
         * @returns Value of property "rowSpan"
         */
        getRowSpan(): number;

        /**
         * Sets a new value for property "rowSpan".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [rowSpan=1] New value for property "rowSpan"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRowSpan(rowSpan: number): this;

        // property: title

        /**
         * Gets current value of property "title".
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [title=""] New value for property "title"
         * @returns Reference to "this" in order to allow method chaining
         */
        setTitle(title: string): this;

        // property: subtitle

        /**
         * Gets current value of property "subtitle".
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [subtitle=""] New value for property "subtitle"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSubtitle(subtitle: string): this;

        // property: state

        /**
         * Gets current value of property "state".
         *
         * Default value is: ""
         * @returns Value of property "state"
         */
        getState(): string;

        /**
         * Sets a new value for property "state".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [state=""] New value for property "state"
         * @returns Reference to "this" in order to allow method chaining
         */
        setState(state: string): this;

        // property: locked

        /**
         * Gets current value of property "locked".
         *
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilBasicTablarCell--locked`; the library ships no
        default style for this class, allowing consumers to theme it via their
        own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         *
         * Default value is: false
         * @returns Value of property "locked"
         */
        getLocked(): boolean;

        /**
         * Sets a new value for property "locked".
         *
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilBasicTablarCell--locked`; the library ships no
        default style for this class, allowing consumers to theme it via their
        own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [locked=false] New value for property "locked"
         * @returns Reference to "this" in order to allow method chaining
         */
        setLocked(locked: boolean): this;

        // aggregation: content

        /**
         * Gets content of aggregation "content".
         */
        getContent(): Control[];

        /**
         * Adds some content to the aggregation "content".
         *
         * @param content The content to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addContent(content: Control): this;

        /**
         * Inserts a content into the aggregation "content".
         *
         * @param content The content to insert; if empty, nothing is inserted
         * @param index The "0"-based index the content should be inserted at; for
         *              a negative value of "iIndex", the content is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the content is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertContent(content: Control, index: number): this;

        /**
         * Removes a content from the aggregation "content".
         *
         * @param content The content to remove or its index or id
         * @returns The removed content or "null"
         */
        removeContent(content: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "content".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllContent(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "content".
         * and returns its index if found or -1 otherwise.
         *
         * @param content The content whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfContent(content: Control): number;

        /**
         * Destroys all the content in the aggregation "content".
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyContent(): this;
    }
}
