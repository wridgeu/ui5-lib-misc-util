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
        status?: string | PropertyBindingInfo;
        customClass?: string | PropertyBindingInfo;
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface DynamicGridItem {

        // property: gridX
        getGridX(): number;
        setGridX(gridX: number): this;

        // property: gridY
        getGridY(): number;
        setGridY(gridY: number): this;

        // property: spanX
        getSpanX(): number;
        setSpanX(spanX: number): this;

        // property: spanY
        getSpanY(): number;
        setSpanY(spanY: number): this;

        // property: present
        getPresent(): boolean;
        setPresent(present: boolean): this;

        // property: fillDirection
        getFillDirection(): FillDirection;
        setFillDirection(fillDirection: FillDirection): this;

        // property: fillScope
        getFillScope(): FillScope;
        setFillScope(fillScope: FillScope): this;

        // property: label
        getLabel(): string;
        setLabel(label: string): this;

        // property: sublabel
        getSublabel(): string;
        setSublabel(sublabel: string): this;

        // property: status
        getStatus(): string;
        setStatus(status: string): this;

        // property: customClass
        getCustomClass(): string;
        setCustomClass(customClass: string): this;

        // aggregation: content
        getContent(): Control[];
        addContent(content: Control): this;
        insertContent(content: Control, index: number): this;
        removeContent(content: number | string | Control): Control | null;
        removeAllContent(): Control[];
        indexOfContent(content: Control): number;
        destroyContent(): this;
    }
}
