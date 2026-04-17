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
         * Unique identifier of the sub-HU (typically its Huident).
         */
        getKey(): string;

        /**
         * Unique identifier of the sub-HU (typically its Huident).
         */
        setKey(key: string): this;

        // property: logPos

        /**
         * Two-digit decimal 11..99. Tens digit = row, ones digit = column.
         */
        getLogPos(): number;

        /**
         * Two-digit decimal 11..99. Tens digit = row, ones digit = column.
         */
        setLogPos(logPos: number): this;

        // property: columnSpan

        /**
         * Number of columns this segment covers. Default 1.
         */
        getColumnSpan(): number;

        /**
         * Number of columns this segment covers. Default 1.
         */
        setColumnSpan(columnSpan: number): this;

        // property: rowSpan

        /**
         * Number of rows this segment covers. Default 1.
         */
        getRowSpan(): number;

        /**
         * Number of rows this segment covers. Default 1.
         */
        setRowSpan(rowSpan: number): this;

        // property: title

        /**
         * Optional display title; rendered when `content` is empty.
         */
        getTitle(): string;

        /**
         * Optional display title; rendered when `content` is empty.
         */
        setTitle(title: string): this;

        // property: subtitle

        /**
         * Optional display subtitle.
         */
        getSubtitle(): string;

        /**
         * Optional display subtitle.
         */
        setSubtitle(subtitle: string): this;

        // property: state

        /**
         * CSS-class suffix for segment-level visual state.
         */
        getState(): string;

        /**
         * CSS-class suffix for segment-level visual state.
         */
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
