import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./TablarItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $TablarItemSettings extends $ElementSettings {

        /**
         * Unique key identifying this item. Consumer-defined; the library does not interpret it.
         */
        key?: string | PropertyBindingInfo;

        /**
         * 1-based column position in the grid.
         */
        column?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * 1-based row position in the grid.
         */
        row?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns this item spans. Must be >= 1.
         */
        columnSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows this item spans. Must be >= 1.
         */
        rowSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Primary label rendered in the cell when no `content` aggregation is supplied.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Secondary label rendered below the title when no `content` aggregation is supplied.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * State string written as a CSS class suffix on the cell:
        `ui5MiscUtilTablarCell--{state}`. The library ships default
        styling only for the four lowercase ValueState names
        (`"error"`, `"warning"`, `"success"`, `"information"`); pass
        the lowercase form to hit the built-in defaults. Any other
        value is consumer-defined and requires consumer CSS.
         */
        state?: string | PropertyBindingInfo;

        /**
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilTablarCell--locked`; the library ships no
        default style for this class, allowing consumers to theme it via their
        own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         */
        locked?: boolean | PropertyBindingInfo | `{${string}}`;
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface TablarItem {

        // property: key

        /**
         * Unique key identifying this item. Consumer-defined; the library does not interpret it.
         */
        getKey(): string;

        /**
         * Unique key identifying this item. Consumer-defined; the library does not interpret it.
         */
        setKey(key: string): this;

        // property: column

        /**
         * 1-based column position in the grid.
         */
        getColumn(): number;

        /**
         * 1-based column position in the grid.
         */
        setColumn(column: number): this;

        // property: row

        /**
         * 1-based row position in the grid.
         */
        getRow(): number;

        /**
         * 1-based row position in the grid.
         */
        setRow(row: number): this;

        // property: columnSpan

        /**
         * Number of columns this item spans. Must be >= 1.
         */
        getColumnSpan(): number;

        /**
         * Number of columns this item spans. Must be >= 1.
         */
        setColumnSpan(columnSpan: number): this;

        // property: rowSpan

        /**
         * Number of rows this item spans. Must be >= 1.
         */
        getRowSpan(): number;

        /**
         * Number of rows this item spans. Must be >= 1.
         */
        setRowSpan(rowSpan: number): this;

        // property: title

        /**
         * Primary label rendered in the cell when no `content` aggregation is supplied.
         */
        getTitle(): string;

        /**
         * Primary label rendered in the cell when no `content` aggregation is supplied.
         */
        setTitle(title: string): this;

        // property: subtitle

        /**
         * Secondary label rendered below the title when no `content` aggregation is supplied.
         */
        getSubtitle(): string;

        /**
         * Secondary label rendered below the title when no `content` aggregation is supplied.
         */
        setSubtitle(subtitle: string): this;

        // property: state

        /**
         * State string written as a CSS class suffix on the cell:
        `ui5MiscUtilTablarCell--{state}`. The library ships default
        styling only for the four lowercase ValueState names
        (`"error"`, `"warning"`, `"success"`, `"information"`); pass
        the lowercase form to hit the built-in defaults. Any other
        value is consumer-defined and requires consumer CSS.
         */
        getState(): string;

        /**
         * State string written as a CSS class suffix on the cell:
        `ui5MiscUtilTablarCell--{state}`. The library ships default
        styling only for the four lowercase ValueState names
        (`"error"`, `"warning"`, `"success"`, `"information"`); pass
        the lowercase form to hit the built-in defaults. Any other
        value is consumer-defined and requires consumer CSS.
         */
        setState(state: string): this;

        // property: locked

        /**
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilTablarCell--locked`; the library ships no
        default style for this class, allowing consumers to theme it via their
        own stylesheet (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         */
        getLocked(): boolean;

        /**
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard) and cannot be chosen as a
        swap-mode drop target. The `press` event still fires. The rendered DOM
        carries `ui5MiscUtilTablarCell--locked`; the library ships no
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
