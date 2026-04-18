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
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface BasicTablarItem {

        // property: key
        getKey(): string;
        setKey(key: string): this;

        // property: column
        getColumn(): number;
        setColumn(column: number): this;

        // property: row
        getRow(): number;
        setRow(row: number): this;

        // property: columnSpan
        getColumnSpan(): number;
        setColumnSpan(columnSpan: number): this;

        // property: rowSpan
        getRowSpan(): number;
        setRowSpan(rowSpan: number): this;

        // property: title
        getTitle(): string;
        setTitle(title: string): this;

        // property: subtitle
        getSubtitle(): string;
        setSubtitle(subtitle: string): this;

        // property: state
        getState(): string;
        setState(state: string): this;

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
