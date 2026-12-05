import FillDirection from "ui5/misc/util/spatial/dynamicgrid/FillDirection";
import FillScope from "ui5/misc/util/spatial/dynamicgrid/FillScope";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./DynamicGridItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $DynamicGridItemSettings extends $ElementSettings {

        /**
         * Optional domain key identifying this item for `DynamicGrid.selectedKey`
        highlighting. When empty, `getKey()` returns the coordinate key
        `"{gridX}-{gridY}"`, which `DynamicGrid.selectedKey` matches against.
         */
        key?: string | PropertyBindingInfo;

        /**
         * 1-based column position in the grid (`1..maxCols`). Items positioned
        outside `[1, maxCols]` are rejected from layout with a `sap/base/Log`
        warning; when multiple items overlap the same cell, first-wins applies
        (in aggregation order) and later overlapping items are dropped with a warning.
         */
        gridX?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * 1-based row position in the grid (`1..maxRows`). Items positioned
        outside `[1, maxRows]` are rejected from layout with a `sap/base/Log`
        warning; when multiple items overlap the same cell, first-wins applies
        (in aggregation order) and later overlapping items are dropped with a warning.
         */
        gridY?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns this item spans (>= 1). Multi-column spanning items
        are rigid during column-gap redistribution (they keep their natural
        vertical position and height and do not expand into adjacent column
        gaps).
         */
        spanX?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows this item spans (>= 1). Spanning items are rigid
        during row-gap redistribution (they keep their authored span and do
        not expand into adjacent row gaps).
         */
        spanY?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether the cell is present (`true`) or an absent gap (`false`)
        whose track space may be redistributed. When `false`, no cell DOM
        is rendered and display/content/key/tooltip properties (`title`,
        `subtitle`, `state`, `customClass`, `content`, `key`, `tooltip`)
        are ignored.
         */
        present?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Redistribution axis used when `present` is `false`: `"Row"`, `"Column"`,
        or `"None"`. Ignored when `present="true"`. Setting `"None"` acts as a
        redistribution barrier and keeps the cell uncovered so a placeholder
        renders when `showPlaceholders="true"`.
         */
        fillDirection?: FillDirection | PropertyBindingInfo | `{${string}}`;

        /**
         * Redistribution scope for absent row gaps (`present="false"` and
        `fillDirection="Row"`): `"All"` (whole row) or `"Neighbors"` (adjacent
        cells only). Ignored when `present="true"` or when
        `fillDirection !== "Row"`. Evaluated row-wide: if any absent item in the
        row specifies `"Neighbors"`, that row uses `"Neighbors"` unless the row
        contains a multi-row spanning item (`spanY > 1`), which falls back to
        `"All"`.
         */
        fillScope?: FillScope | PropertyBindingInfo | `{${string}}`;

        /**
         * Primary label rendered in the cell when no `content` aggregation is supplied.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Secondary label rendered below the title when no `content` aggregation is supplied.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * State string written as the CSS class suffix
        `ui5MiscUtilDynamicGridCell--{state}` on the cell. Avoid `"selected"`,
        which collides with the selection class managed by
        `DynamicGrid.selectedKey`. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state?: string | PropertyBindingInfo;

        /**
         * Additional space-separated CSS class(es) appended to the rendered cell element.
         */
        customClass?: string | PropertyBindingInfo;

        /**
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
         */
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface DynamicGridItem {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Optional domain key identifying this item for `DynamicGrid.selectedKey`
        highlighting. When empty, `getKey()` returns the coordinate key
        `"{gridX}-{gridY}"`, which `DynamicGrid.selectedKey` matches against.
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Optional domain key identifying this item for `DynamicGrid.selectedKey`
        highlighting. When empty, `getKey()` returns the coordinate key
        `"{gridX}-{gridY}"`, which `DynamicGrid.selectedKey` matches against.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [key=""] New value for property "key"
         * @returns Reference to "this" in order to allow method chaining
         */
        setKey(key: string): this;

        // property: gridX

        /**
         * Gets current value of property "gridX".
         *
         * 1-based column position in the grid (`1..maxCols`). Items positioned
        outside `[1, maxCols]` are rejected from layout with a `sap/base/Log`
        warning; when multiple items overlap the same cell, first-wins applies
        (in aggregation order) and later overlapping items are dropped with a warning.
         *
         * Default value is: 1
         * @returns Value of property "gridX"
         */
        getGridX(): number;

        /**
         * Sets a new value for property "gridX".
         *
         * 1-based column position in the grid (`1..maxCols`). Items positioned
        outside `[1, maxCols]` are rejected from layout with a `sap/base/Log`
        warning; when multiple items overlap the same cell, first-wins applies
        (in aggregation order) and later overlapping items are dropped with a warning.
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
         * 1-based row position in the grid (`1..maxRows`). Items positioned
        outside `[1, maxRows]` are rejected from layout with a `sap/base/Log`
        warning; when multiple items overlap the same cell, first-wins applies
        (in aggregation order) and later overlapping items are dropped with a warning.
         *
         * Default value is: 1
         * @returns Value of property "gridY"
         */
        getGridY(): number;

        /**
         * Sets a new value for property "gridY".
         *
         * 1-based row position in the grid (`1..maxRows`). Items positioned
        outside `[1, maxRows]` are rejected from layout with a `sap/base/Log`
        warning; when multiple items overlap the same cell, first-wins applies
        (in aggregation order) and later overlapping items are dropped with a warning.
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
         * Number of columns this item spans (>= 1). Multi-column spanning items
        are rigid during column-gap redistribution (they keep their natural
        vertical position and height and do not expand into adjacent column
        gaps).
         *
         * Default value is: 1
         * @returns Value of property "spanX"
         */
        getSpanX(): number;

        /**
         * Sets a new value for property "spanX".
         *
         * Number of columns this item spans (>= 1). Multi-column spanning items
        are rigid during column-gap redistribution (they keep their natural
        vertical position and height and do not expand into adjacent column
        gaps).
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
         * Number of rows this item spans (>= 1). Spanning items are rigid
        during row-gap redistribution (they keep their authored span and do
        not expand into adjacent row gaps).
         *
         * Default value is: 1
         * @returns Value of property "spanY"
         */
        getSpanY(): number;

        /**
         * Sets a new value for property "spanY".
         *
         * Number of rows this item spans (>= 1). Spanning items are rigid
        during row-gap redistribution (they keep their authored span and do
        not expand into adjacent row gaps).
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
         * Whether the cell is present (`true`) or an absent gap (`false`)
        whose track space may be redistributed. When `false`, no cell DOM
        is rendered and display/content/key/tooltip properties (`title`,
        `subtitle`, `state`, `customClass`, `content`, `key`, `tooltip`)
        are ignored.
         *
         * Default value is: true
         * @returns Value of property "present"
         */
        getPresent(): boolean;

        /**
         * Sets a new value for property "present".
         *
         * Whether the cell is present (`true`) or an absent gap (`false`)
        whose track space may be redistributed. When `false`, no cell DOM
        is rendered and display/content/key/tooltip properties (`title`,
        `subtitle`, `state`, `customClass`, `content`, `key`, `tooltip`)
        are ignored.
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
         * Redistribution axis used when `present` is `false`: `"Row"`, `"Column"`,
        or `"None"`. Ignored when `present="true"`. Setting `"None"` acts as a
        redistribution barrier and keeps the cell uncovered so a placeholder
        renders when `showPlaceholders="true"`.
         *
         * Default value is: "Row"
         * @returns Value of property "fillDirection"
         */
        getFillDirection(): FillDirection;

        /**
         * Sets a new value for property "fillDirection".
         *
         * Redistribution axis used when `present` is `false`: `"Row"`, `"Column"`,
        or `"None"`. Ignored when `present="true"`. Setting `"None"` acts as a
        redistribution barrier and keeps the cell uncovered so a placeholder
        renders when `showPlaceholders="true"`.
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
         * Redistribution scope for absent row gaps (`present="false"` and
        `fillDirection="Row"`): `"All"` (whole row) or `"Neighbors"` (adjacent
        cells only). Ignored when `present="true"` or when
        `fillDirection !== "Row"`. Evaluated row-wide: if any absent item in the
        row specifies `"Neighbors"`, that row uses `"Neighbors"` unless the row
        contains a multi-row spanning item (`spanY > 1`), which falls back to
        `"All"`.
         *
         * Default value is: "All"
         * @returns Value of property "fillScope"
         */
        getFillScope(): FillScope;

        /**
         * Sets a new value for property "fillScope".
         *
         * Redistribution scope for absent row gaps (`present="false"` and
        `fillDirection="Row"`): `"All"` (whole row) or `"Neighbors"` (adjacent
        cells only). Ignored when `present="true"` or when
        `fillDirection !== "Row"`. Evaluated row-wide: if any absent item in the
        row specifies `"Neighbors"`, that row uses `"Neighbors"` unless the row
        contains a multi-row spanning item (`spanY > 1`), which falls back to
        `"All"`.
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
         * Primary label rendered in the cell when no `content` aggregation is supplied.
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Primary label rendered in the cell when no `content` aggregation is supplied.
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
         * Secondary label rendered below the title when no `content` aggregation is supplied.
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Secondary label rendered below the title when no `content` aggregation is supplied.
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
        `ui5MiscUtilDynamicGridCell--{state}` on the cell. Avoid `"selected"`,
        which collides with the selection class managed by
        `DynamicGrid.selectedKey`. See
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
        `ui5MiscUtilDynamicGridCell--{state}` on the cell. Avoid `"selected"`,
        which collides with the selection class managed by
        `DynamicGrid.selectedKey`. See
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
         * Additional space-separated CSS class(es) appended to the rendered cell element.
         *
         * Default value is: ""
         * @returns Value of property "customClass"
         */
        getCustomClass(): string;

        /**
         * Sets a new value for property "customClass".
         *
         * Additional space-separated CSS class(es) appended to the rendered cell element.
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
         *
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
         */
        getContent(): Control[];

        /**
         * Adds some content to the aggregation "content".
         *
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
         *
         * @param content The content to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addContent(content: Control): this;

        /**
         * Inserts a content into the aggregation "content".
         *
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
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
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
         *
         * @param content The content to remove or its index or id
         * @returns The removed content or "null"
         */
        removeContent(content: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "content".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllContent(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "content".
         * and returns its index if found or -1 otherwise.
         *
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
         *
         * @param content The content whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfContent(content: Control): number;

        /**
         * Destroys all the content in the aggregation "content".
         *
         * Optional custom controls rendered inside the cell instead of the default `title` / `subtitle` labels.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyContent(): this;
    }
}
