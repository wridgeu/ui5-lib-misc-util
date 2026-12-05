import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./BasicCellGridItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $BasicCellGridItemSettings extends $ElementSettings {

        /**
         * Consumer-defined key identifying this item. The library never
        resolves items by it, but keyboard drag announcements read
        `title || key` (falling back to `key` when `title` is empty),
        it is rendered as `data-basiccellgrid-key`, and console
        warnings name the item by it. Keep `title` or `key` non-empty
        and human-readable for screen-reader users.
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
         * Number of columns this item spans. Must be >= 1; clamped visually at
        render time with a `sap/base/Log` warning if it extends past explicit tracks.
         */
        columnSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows this item spans. Must be >= 1; clamped visually at
        render time with a `sap/base/Log` warning if it extends past explicit tracks.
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
         * State string written as the CSS class suffix
        `ui5MiscUtilBasicCellGridCell--{state}` on the cell. Avoid the
        control's reserved modifier suffixes (`sharp`, `immovable`,
        `nonDisplaceable`, `keyboardDragging`), which collide with
        built-in BEM state classes. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         */
        state?: string | PropertyBindingInfo;

        /**
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
        up by mouse or keyboard and `dragStart` never fires for it. It can
        still be swapped out of its cell by another item's drop unless
        `displaceable` is `false` too. The `press` event still fires. The
        rendered cell carries `ui5MiscUtilBasicCellGridCell--immovable`,
        styled by default with dimmed opacity, `default` cursor, and a lock
        marker (tunable via `--ui5MiscUtilBasicCellGridCell-immovableOpacity`,
        `-immovableCursor`, and `-immovableMarker`). Default `true`. Bindable.
         */
        movable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Drop side of drag-and-drop. When `false`, the item is never chosen
        as a swap target: a drop onto it resolves to `"Blocked"`. It can
        still be picked up itself unless `movable` is `false` too. The
        rendered cell carries `ui5MiscUtilBasicCellGridCell--nonDisplaceable`,
        styled by default with a pin marker (tunable via
        `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker`). Default `true`. Bindable.
         */
        displaceable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether this item takes part in the grid at all. An
        invisible item is not rendered, is not a collision
        occupant, is not a drop target, and is not reachable by
        keyboard navigation.
        
        Expresses an existence condition that position alone cannot:
        `ManagedObject#validateProperty` maps a bound `null` to the
        property default, so an unplaced item binds to column 1,
        row 1 along with every other unplaced item. Bind
        `visible="{= ${somePosition} !== null }"` to keep those off
        the grid instead. Default `true`. Bindable.
         */
        visible?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         */
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface BasicCellGridItem {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Consumer-defined key identifying this item. The library never
        resolves items by it, but keyboard drag announcements read
        `title || key` (falling back to `key` when `title` is empty),
        it is rendered as `data-basiccellgrid-key`, and console
        warnings name the item by it. Keep `title` or `key` non-empty
        and human-readable for screen-reader users.
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Consumer-defined key identifying this item. The library never
        resolves items by it, but keyboard drag announcements read
        `title || key` (falling back to `key` when `title` is empty),
        it is rendered as `data-basiccellgrid-key`, and console
        warnings name the item by it. Keep `title` or `key` non-empty
        and human-readable for screen-reader users.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [key=""] New value for property "key"
         * @returns Reference to "this" in order to allow method chaining
         */
        setKey(key: string): this;

        // property: column

        /**
         * Gets current value of property "column".
         *
         * 1-based column position in the grid.
         *
         * Default value is: 1
         * @returns Value of property "column"
         */
        getColumn(): number;

        /**
         * Sets a new value for property "column".
         *
         * 1-based column position in the grid.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [column=1] New value for property "column"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumn(column: number): this;

        // property: row

        /**
         * Gets current value of property "row".
         *
         * 1-based row position in the grid.
         *
         * Default value is: 1
         * @returns Value of property "row"
         */
        getRow(): number;

        /**
         * Sets a new value for property "row".
         *
         * 1-based row position in the grid.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [row=1] New value for property "row"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRow(row: number): this;

        // property: columnSpan

        /**
         * Gets current value of property "columnSpan".
         *
         * Number of columns this item spans. Must be >= 1; clamped visually at
        render time with a `sap/base/Log` warning if it extends past explicit tracks.
         *
         * Default value is: 1
         * @returns Value of property "columnSpan"
         */
        getColumnSpan(): number;

        /**
         * Sets a new value for property "columnSpan".
         *
         * Number of columns this item spans. Must be >= 1; clamped visually at
        render time with a `sap/base/Log` warning if it extends past explicit tracks.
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
         * Number of rows this item spans. Must be >= 1; clamped visually at
        render time with a `sap/base/Log` warning if it extends past explicit tracks.
         *
         * Default value is: 1
         * @returns Value of property "rowSpan"
         */
        getRowSpan(): number;

        /**
         * Sets a new value for property "rowSpan".
         *
         * Number of rows this item spans. Must be >= 1; clamped visually at
        render time with a `sap/base/Log` warning if it extends past explicit tracks.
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
        `ui5MiscUtilBasicCellGridCell--{state}` on the cell. Avoid the
        control's reserved modifier suffixes (`sharp`, `immovable`,
        `nonDisplaceable`, `keyboardDragging`), which collide with
        built-in BEM state classes. See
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
        `ui5MiscUtilBasicCellGridCell--{state}` on the cell. Avoid the
        control's reserved modifier suffixes (`sharp`, `immovable`,
        `nonDisplaceable`, `keyboardDragging`), which collide with
        built-in BEM state classes. See
        [State styling contract](https://github.com/wridgeu/ui5-lib-misc-util/blob/main/docs/controls/contracts.md#state-styling-contract).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [state=""] New value for property "state"
         * @returns Reference to "this" in order to allow method chaining
         */
        setState(state: string): this;

        // property: movable

        /**
         * Gets current value of property "movable".
         *
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
        up by mouse or keyboard and `dragStart` never fires for it. It can
        still be swapped out of its cell by another item's drop unless
        `displaceable` is `false` too. The `press` event still fires. The
        rendered cell carries `ui5MiscUtilBasicCellGridCell--immovable`,
        styled by default with dimmed opacity, `default` cursor, and a lock
        marker (tunable via `--ui5MiscUtilBasicCellGridCell-immovableOpacity`,
        `-immovableCursor`, and `-immovableMarker`). Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "movable"
         */
        getMovable(): boolean;

        /**
         * Sets a new value for property "movable".
         *
         * Drag side of drag-and-drop. When `false`, the item cannot be picked
        up by mouse or keyboard and `dragStart` never fires for it. It can
        still be swapped out of its cell by another item's drop unless
        `displaceable` is `false` too. The `press` event still fires. The
        rendered cell carries `ui5MiscUtilBasicCellGridCell--immovable`,
        styled by default with dimmed opacity, `default` cursor, and a lock
        marker (tunable via `--ui5MiscUtilBasicCellGridCell-immovableOpacity`,
        `-immovableCursor`, and `-immovableMarker`). Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [movable=true] New value for property "movable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setMovable(movable: boolean): this;

        // property: displaceable

        /**
         * Gets current value of property "displaceable".
         *
         * Drop side of drag-and-drop. When `false`, the item is never chosen
        as a swap target: a drop onto it resolves to `"Blocked"`. It can
        still be picked up itself unless `movable` is `false` too. The
        rendered cell carries `ui5MiscUtilBasicCellGridCell--nonDisplaceable`,
        styled by default with a pin marker (tunable via
        `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker`). Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "displaceable"
         */
        getDisplaceable(): boolean;

        /**
         * Sets a new value for property "displaceable".
         *
         * Drop side of drag-and-drop. When `false`, the item is never chosen
        as a swap target: a drop onto it resolves to `"Blocked"`. It can
        still be picked up itself unless `movable` is `false` too. The
        rendered cell carries `ui5MiscUtilBasicCellGridCell--nonDisplaceable`,
        styled by default with a pin marker (tunable via
        `--ui5MiscUtilBasicCellGridCell-nonDisplaceableMarker`). Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [displaceable=true] New value for property "displaceable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDisplaceable(displaceable: boolean): this;

        // property: visible

        /**
         * Gets current value of property "visible".
         *
         * Whether this item takes part in the grid at all. An
        invisible item is not rendered, is not a collision
        occupant, is not a drop target, and is not reachable by
        keyboard navigation.
        
        Expresses an existence condition that position alone cannot:
        `ManagedObject#validateProperty` maps a bound `null` to the
        property default, so an unplaced item binds to column 1,
        row 1 along with every other unplaced item. Bind
        `visible="{= ${somePosition} !== null }"` to keep those off
        the grid instead. Default `true`. Bindable.
         *
         * Default value is: true
         * @returns Value of property "visible"
         */
        getVisible(): boolean;

        /**
         * Sets a new value for property "visible".
         *
         * Whether this item takes part in the grid at all. An
        invisible item is not rendered, is not a collision
        occupant, is not a drop target, and is not reachable by
        keyboard navigation.
        
        Expresses an existence condition that position alone cannot:
        `ManagedObject#validateProperty` maps a bound `null` to the
        property default, so an unplaced item binds to column 1,
        row 1 along with every other unplaced item. Bind
        `visible="{= ${somePosition} !== null }"` to keep those off
        the grid instead. Default `true`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [visible=true] New value for property "visible"
         * @returns Reference to "this" in order to allow method chaining
         */
        setVisible(visible: boolean): this;

        // aggregation: content

        /**
         * Gets content of aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         */
        getContent(): Control[];

        /**
         * Adds some content to the aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @param content The content to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addContent(content: Control): this;

        /**
         * Inserts a content into the aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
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
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @param content The content to remove or its index or id
         * @returns The removed content or "null"
         */
        removeContent(content: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "content".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllContent(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "content".
         * and returns its index if found or -1 otherwise.
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @param content The content whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfContent(content: Control): number;

        /**
         * Destroys all the content in the aggregation "content".
         *
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyContent(): this;
    }
}
