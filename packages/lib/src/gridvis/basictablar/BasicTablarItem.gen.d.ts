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

        // property: locked

        /**
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilBasicTablarCell--locked`; the library ships no
        default style for this class, allowing consumers to theme it via their
        own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         */
        getLocked(): boolean;

        /**
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilBasicTablarCell--locked`; the library ships no
        default style for this class, allowing consumers to theme it via their
        own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         */
        setLocked(locked: boolean): this;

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
