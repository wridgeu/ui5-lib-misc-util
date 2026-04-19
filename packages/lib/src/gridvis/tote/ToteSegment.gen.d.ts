import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./ToteSegment" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $ToteSegmentSettings extends $ElementSettings {

        /**
         * Unique identifier of the sub-HU (typically its Huident).
         */
        key?: string | PropertyBindingInfo;

        /**
         * Two-digit decimal 11..99. Tens digit = row, ones digit = column.
         */
        logPos?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns this segment covers. Default 1.
         */
        columnSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows this segment covers. Default 1.
         */
        rowSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional display title; rendered when `content` is empty.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Optional display subtitle.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * CSS-class suffix for segment-level visual state.
         */
        state?: string | PropertyBindingInfo;
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface ToteSegment {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Unique identifier of the sub-HU (typically its Huident).
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Unique identifier of the sub-HU (typically its Huident).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [key=""] New value for property "key"
         * @returns Reference to "this" in order to allow method chaining
         */
        setKey(key: string): this;

        // property: logPos

        /**
         * Gets current value of property "logPos".
         *
         * Two-digit decimal 11..99. Tens digit = row, ones digit = column.
         *
         * Default value is: 0
         * @returns Value of property "logPos"
         */
        getLogPos(): number;

        /**
         * Sets a new value for property "logPos".
         *
         * Two-digit decimal 11..99. Tens digit = row, ones digit = column.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [logPos=0] New value for property "logPos"
         * @returns Reference to "this" in order to allow method chaining
         */
        setLogPos(logPos: number): this;

        // property: columnSpan

        /**
         * Gets current value of property "columnSpan".
         *
         * Number of columns this segment covers. Default 1.
         *
         * Default value is: 1
         * @returns Value of property "columnSpan"
         */
        getColumnSpan(): number;

        /**
         * Sets a new value for property "columnSpan".
         *
         * Number of columns this segment covers. Default 1.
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
         * Number of rows this segment covers. Default 1.
         *
         * Default value is: 1
         * @returns Value of property "rowSpan"
         */
        getRowSpan(): number;

        /**
         * Sets a new value for property "rowSpan".
         *
         * Number of rows this segment covers. Default 1.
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
         * Optional display title; rendered when `content` is empty.
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Optional display title; rendered when `content` is empty.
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
         * Optional display subtitle.
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Optional display subtitle.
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
         * CSS-class suffix for segment-level visual state.
         *
         * Default value is: ""
         * @returns Value of property "state"
         */
        getState(): string;

        /**
         * Sets a new value for property "state".
         *
         * CSS-class suffix for segment-level visual state.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [state=""] New value for property "state"
         * @returns Reference to "this" in order to allow method chaining
         */
        setState(state: string): this;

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
