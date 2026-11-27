import FillDirection from "ui5/misc/util/gridvis/dynamicgrid/FillDirection";
import FillScope from "ui5/misc/util/gridvis/dynamicgrid/FillScope";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./DynamicGridItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $DynamicGridItemSettings extends $ElementSettings {
        gridX?: number | PropertyBindingInfo | `{${string}}`;
        gridY?: number | PropertyBindingInfo | `{${string}}`;
        spanX?: number | PropertyBindingInfo | `{${string}}`;
        spanY?: number | PropertyBindingInfo | `{${string}}`;
        present?: boolean | PropertyBindingInfo | `{${string}}`;
        fillDirection?: FillDirection | PropertyBindingInfo | `{${string}}`;
        fillScope?: FillScope | PropertyBindingInfo | `{${string}}`;
        title?: string | PropertyBindingInfo;
        subtitle?: string | PropertyBindingInfo;

        /**
         * State string written as the CSS class suffix
        `ui5MiscUtilDynamicGridCell--{state}` on the cell. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state?: string | PropertyBindingInfo;
        customClass?: string | PropertyBindingInfo;
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface DynamicGridItem {

        // property: gridX

        /**
         * Gets current value of property "gridX".
         *
         * Default value is: 1
         * @returns Value of property "gridX"
         */
        getGridX(): number;

        /**
         * Sets a new value for property "gridX".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [gridX=1] New value for property "gridX"
         * @returns Reference to "this" in order to allow method chaining
         */
        setGridX(gridX: number): this;

        // property: gridY

        /**
         * Gets current value of property "gridY".
         *
         * Default value is: 1
         * @returns Value of property "gridY"
         */
        getGridY(): number;

        /**
         * Sets a new value for property "gridY".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [gridY=1] New value for property "gridY"
         * @returns Reference to "this" in order to allow method chaining
         */
        setGridY(gridY: number): this;

        // property: spanX

        /**
         * Gets current value of property "spanX".
         *
         * Default value is: 1
         * @returns Value of property "spanX"
         */
        getSpanX(): number;

        /**
         * Sets a new value for property "spanX".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [spanX=1] New value for property "spanX"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSpanX(spanX: number): this;

        // property: spanY

        /**
         * Gets current value of property "spanY".
         *
         * Default value is: 1
         * @returns Value of property "spanY"
         */
        getSpanY(): number;

        /**
         * Sets a new value for property "spanY".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [spanY=1] New value for property "spanY"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSpanY(spanY: number): this;

        // property: present

        /**
         * Gets current value of property "present".
         *
         * Default value is: true
         * @returns Value of property "present"
         */
        getPresent(): boolean;

        /**
         * Sets a new value for property "present".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [present=true] New value for property "present"
         * @returns Reference to "this" in order to allow method chaining
         */
        setPresent(present: boolean): this;

        // property: fillDirection

        /**
         * Gets current value of property "fillDirection".
         *
         * Default value is: "Row"
         * @returns Value of property "fillDirection"
         */
        getFillDirection(): FillDirection;

        /**
         * Sets a new value for property "fillDirection".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Row"
         * @param [fillDirection="Row"] New value for property "fillDirection"
         * @returns Reference to "this" in order to allow method chaining
         */
        setFillDirection(fillDirection: FillDirection): this;

        // property: fillScope

        /**
         * Gets current value of property "fillScope".
         *
         * Default value is: "All"
         * @returns Value of property "fillScope"
         */
        getFillScope(): FillScope;

        /**
         * Sets a new value for property "fillScope".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "All"
         * @param [fillScope="All"] New value for property "fillScope"
         * @returns Reference to "this" in order to allow method chaining
         */
        setFillScope(fillScope: FillScope): this;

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
         * State string written as the CSS class suffix
        `ui5MiscUtilDynamicGridCell--{state}` on the cell. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         *
         * Default value is: ""
         * @returns Value of property "state"
         */
        getState(): string;

        /**
         * Sets a new value for property "state".
         *
         * State string written as the CSS class suffix
        `ui5MiscUtilDynamicGridCell--{state}` on the cell. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [state=""] New value for property "state"
         * @returns Reference to "this" in order to allow method chaining
         */
        setState(state: string): this;

        // property: customClass

        /**
         * Gets current value of property "customClass".
         *
         * Default value is: ""
         * @returns Value of property "customClass"
         */
        getCustomClass(): string;

        /**
         * Sets a new value for property "customClass".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [customClass=""] New value for property "customClass"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCustomClass(customClass: string): this;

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
