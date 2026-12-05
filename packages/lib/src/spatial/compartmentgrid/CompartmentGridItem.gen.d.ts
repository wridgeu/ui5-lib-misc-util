import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./CompartmentGridItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $CompartmentGridItemSettings extends $ElementSettings {

        /**
         * Identifier of the compartment (typically its sub-HU's Huident).
        Rendered as `data-compartmentgrid-key`, matched against
        `CompartmentGrid.selectedKey` (when `selectionEnabled` is `true` or set
        programmatically), and reported by `itemPress`. Keyless items (`key=""`)
        cannot own selection and leave `selectedKey` unchanged when activated.
        Press and focus resolve the activated item by its DOM element, while
        selection highlights every item whose `key` matches `selectedKey` (so
        keep keys unique within one grid; with duplicates, all matching items
        highlight together).
         */
        key?: string | PropertyBindingInfo;

        /**
         * Required two-digit decimal 11..99. Tens digit (1..9) = row,
        ones digit (1..9) = column. The metadata default value `0`
        is parsed as invalid: any item whose `logPos` is omitted,
        mis-bound, or set to a multiple of 10 (column 0) is dropped
        from rendering and a console warning naming the item key
        is emitted via `Log.warning`. Bind a real position; the
        default is a sentinel, not a usable value.
         */
        logPos?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns this item covers. Default `1`. Grows away from the
        parent `CompartmentGrid.startCorner` (toward higher logical columns),
        which also determines visual reading order. Clamped at render time
        (with a console warning) to at least `1` and at most the remaining
        columns within grid bounds from `logPos`.
         */
        columnSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows this item covers. Default `1`. Grows away from the
        parent `CompartmentGrid.startCorner` (toward higher logical rows),
        which also determines visual reading order. Clamped at render time
        (with a console warning) to at least `1` and at most the remaining
        rows within grid bounds from `logPos`.
         */
        rowSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional display title; rendered when `content` is empty.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Optional display subtitle; rendered when `content` is empty.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * State string written as the CSS class suffix
        `ui5MiscUtilCompartmentGridItem--{state}` on the item cell.
        Built-in `sap.ui.core.ValueState` names (`Error`, `Warning`,
        `Success`, `Information`) match case-insensitively; `"None"`
        normalizes to `""` (no state class or screen-reader text). Avoid
        the control's reserved modifier suffixes (`selected`, `empty`,
        `sharp`), which collide with built-in BEM classes. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state?: string | PropertyBindingInfo;

        /**
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
         */
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface CompartmentGridItem {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Identifier of the compartment (typically its sub-HU's Huident).
        Rendered as `data-compartmentgrid-key`, matched against
        `CompartmentGrid.selectedKey` (when `selectionEnabled` is `true` or set
        programmatically), and reported by `itemPress`. Keyless items (`key=""`)
        cannot own selection and leave `selectedKey` unchanged when activated.
        Press and focus resolve the activated item by its DOM element, while
        selection highlights every item whose `key` matches `selectedKey` (so
        keep keys unique within one grid; with duplicates, all matching items
        highlight together).
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Identifier of the compartment (typically its sub-HU's Huident).
        Rendered as `data-compartmentgrid-key`, matched against
        `CompartmentGrid.selectedKey` (when `selectionEnabled` is `true` or set
        programmatically), and reported by `itemPress`. Keyless items (`key=""`)
        cannot own selection and leave `selectedKey` unchanged when activated.
        Press and focus resolve the activated item by its DOM element, while
        selection highlights every item whose `key` matches `selectedKey` (so
        keep keys unique within one grid; with duplicates, all matching items
        highlight together).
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
         * Required two-digit decimal 11..99. Tens digit (1..9) = row,
        ones digit (1..9) = column. The metadata default value `0`
        is parsed as invalid: any item whose `logPos` is omitted,
        mis-bound, or set to a multiple of 10 (column 0) is dropped
        from rendering and a console warning naming the item key
        is emitted via `Log.warning`. Bind a real position; the
        default is a sentinel, not a usable value.
         *
         * Default value is: 0
         * @returns Value of property "logPos"
         */
        getLogPos(): number;

        /**
         * Sets a new value for property "logPos".
         *
         * Required two-digit decimal 11..99. Tens digit (1..9) = row,
        ones digit (1..9) = column. The metadata default value `0`
        is parsed as invalid: any item whose `logPos` is omitted,
        mis-bound, or set to a multiple of 10 (column 0) is dropped
        from rendering and a console warning naming the item key
        is emitted via `Log.warning`. Bind a real position; the
        default is a sentinel, not a usable value.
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
         * Number of columns this item covers. Default `1`. Grows away from the
        parent `CompartmentGrid.startCorner` (toward higher logical columns),
        which also determines visual reading order. Clamped at render time
        (with a console warning) to at least `1` and at most the remaining
        columns within grid bounds from `logPos`.
         *
         * Default value is: 1
         * @returns Value of property "columnSpan"
         */
        getColumnSpan(): number;

        /**
         * Sets a new value for property "columnSpan".
         *
         * Number of columns this item covers. Default `1`. Grows away from the
        parent `CompartmentGrid.startCorner` (toward higher logical columns),
        which also determines visual reading order. Clamped at render time
        (with a console warning) to at least `1` and at most the remaining
        columns within grid bounds from `logPos`.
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
         * Number of rows this item covers. Default `1`. Grows away from the
        parent `CompartmentGrid.startCorner` (toward higher logical rows),
        which also determines visual reading order. Clamped at render time
        (with a console warning) to at least `1` and at most the remaining
        rows within grid bounds from `logPos`.
         *
         * Default value is: 1
         * @returns Value of property "rowSpan"
         */
        getRowSpan(): number;

        /**
         * Sets a new value for property "rowSpan".
         *
         * Number of rows this item covers. Default `1`. Grows away from the
        parent `CompartmentGrid.startCorner` (toward higher logical rows),
        which also determines visual reading order. Clamped at render time
        (with a console warning) to at least `1` and at most the remaining
        rows within grid bounds from `logPos`.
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
         * Optional display subtitle; rendered when `content` is empty.
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Optional display subtitle; rendered when `content` is empty.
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
        `ui5MiscUtilCompartmentGridItem--{state}` on the item cell.
        Built-in `sap.ui.core.ValueState` names (`Error`, `Warning`,
        `Success`, `Information`) match case-insensitively; `"None"`
        normalizes to `""` (no state class or screen-reader text). Avoid
        the control's reserved modifier suffixes (`selected`, `empty`,
        `sharp`), which collide with built-in BEM classes. See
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
        `ui5MiscUtilCompartmentGridItem--{state}` on the item cell.
        Built-in `sap.ui.core.ValueState` names (`Error`, `Warning`,
        `Success`, `Information`) match case-insensitively; `"None"`
        normalizes to `""` (no state class or screen-reader text). Avoid
        the control's reserved modifier suffixes (`selected`, `empty`,
        `sharp`), which collide with built-in BEM classes. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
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
         *
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
         */
        getContent(): Control[];

        /**
         * Adds some content to the aggregation "content".
         *
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
         *
         * @param content The content to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addContent(content: Control): this;

        /**
         * Inserts a content into the aggregation "content".
         *
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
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
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
         *
         * @param content The content to remove or its index or id
         * @returns The removed content or "null"
         */
        removeContent(content: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "content".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllContent(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "content".
         * and returns its index if found or -1 otherwise.
         *
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
         *
         * @param content The content whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfContent(content: Control): number;

        /**
         * Destroys all the content in the aggregation "content".
         *
         * Optional consumer-supplied content. When non-empty, suppresses
        the default `title` / `subtitle` rendering for this item.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyContent(): this;
    }
}
