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
        label?: string | PropertyBindingInfo;
        sublabel?: string | PropertyBindingInfo;

        /**
         * State string written as a CSS class suffix on the cell:
        `ui5MiscUtilDynamicGridCell--{status}`. The library ships
        default styling only for the four lowercase ValueState names
        (`"error"`, `"warning"`, `"success"`, `"information"`); pass
        the lowercase form to hit the built-in defaults. Any other
        value is consumer-defined and requires consumer CSS.
        
        Default `""` (no class emitted). Consistent with
        `TablarItem.state` and `ToteSegment.state`.
         */
        status?: string | PropertyBindingInfo;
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

        // property: label

        /**
         * Gets current value of property "label".
         *
         * Default value is: ""
         * @returns Value of property "label"
         */
        getLabel(): string;

        /**
         * Sets a new value for property "label".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [label=""] New value for property "label"
         * @returns Reference to "this" in order to allow method chaining
         */
        setLabel(label: string): this;

        // property: sublabel

        /**
         * Gets current value of property "sublabel".
         *
         * Default value is: ""
         * @returns Value of property "sublabel"
         */
        getSublabel(): string;

        /**
         * Sets a new value for property "sublabel".
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [sublabel=""] New value for property "sublabel"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSublabel(sublabel: string): this;

        // property: status

        /**
         * Gets current value of property "status".
         *
         * State string written as a CSS class suffix on the cell:
        `ui5MiscUtilDynamicGridCell--{status}`. The library ships
        default styling only for the four lowercase ValueState names
        (`"error"`, `"warning"`, `"success"`, `"information"`); pass
        the lowercase form to hit the built-in defaults. Any other
        value is consumer-defined and requires consumer CSS.
        
        Default `""` (no class emitted). Consistent with
        `TablarItem.state` and `ToteSegment.state`.
         *
         * Default value is: ""
         * @returns Value of property "status"
         */
        getStatus(): string;

        /**
         * Sets a new value for property "status".
         *
         * State string written as a CSS class suffix on the cell:
        `ui5MiscUtilDynamicGridCell--{status}`. The library ships
        default styling only for the four lowercase ValueState names
        (`"error"`, `"warning"`, `"success"`, `"information"`); pass
        the lowercase form to hit the built-in defaults. Any other
        value is consumer-defined and requires consumer CSS.
        
        Default `""` (no class emitted). Consistent with
        `TablarItem.state` and `ToteSegment.state`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [status=""] New value for property "status"
         * @returns Reference to "this" in order to allow method chaining
         */
        setStatus(status: string): this;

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
