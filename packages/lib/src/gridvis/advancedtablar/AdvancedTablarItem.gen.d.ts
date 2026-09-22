import Rotation from "ui5/misc/util/gridvis/advancedtablar/Rotation";
import Control from "sap/ui/core/Control";
import AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ElementSettings } from "sap/ui/core/Element";

declare module "./AdvancedTablarItem" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $AdvancedTablarItemSettings extends $ElementSettings {

        /**
         * Unique key identifying this item
         */
        key?: string | PropertyBindingInfo;

        /**
         * 1-based column position in the grid
         */
        column?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * 1-based row position in the grid
         */
        row?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns this item spans
         */
        columnSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows this item spans
         */
        rowSpan?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Display title rendered in the cell
         */
        title?: string | PropertyBindingInfo;

        /**
         * Display subtitle rendered below the title
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * State string written as the CSS class suffix
        `ui5MiscUtilAdvancedTablarCell--{state}` on the cell. See
        [State styling contract](../../../README.md#state-styling-contract).
         */
        state?: string | PropertyBindingInfo;

        /**
         * /**
                     * Label shown in the swap destination indicator when this item is
                     * displaced during a drag-and-drop swap. Only relevant when
                     *
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getShowSwapDestination showSwapDestination}
        
                     * is enabled on the parent AdvancedTablar.
                     *
                     * Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
         */
        indicatorLabel?: string | PropertyBindingInfo;

        /**
         * Item rotation in degrees. Swaps columnSpan/rowSpan at 90/270.
         */
        rotation?: Rotation | PropertyBindingInfo | `{${string}}`;

        /**
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard), cannot be chosen as a
        swap-mode drop target, and cannot be displaced by multi-item drop
        cascades. The `press` event still fires. The rendered DOM carries
        `ui5MiscUtilAdvancedTablarCell--locked`; the library ships no default style for
        this class, allowing consumers to theme it via their own stylesheet
        (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         */
        locked?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * /**
                     * Per-item opt-out for user-driven resize. When `false`, this cell shows
                     * no corner grip and the keyboard resize toggle does nothing for it,
                     * regardless of the parent AdvancedTablar's
                     *
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getResizeEnabled resizeEnabled}
        .
                     *
                     * Has no effect when `locked` is `true`: locked items never resize. Has
                     * no effect when the parent's `resizeEnabled` is `false`. Default `true`.
                     * Bindable.
         */
        resizable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Inner-grid column count for items that contain other items.
        Default `1`. When `innerColumns === 1 && innerRows === 1` the
        item is "atomic": it has no inner grid, rejects stack drops, and
        renders only its own `title` / `subtitle` / `content`. When
        either is greater than `1` the item is a "container": it
        renders its own CSS Grid inside its outer footprint with
        `innerColumns` x `innerRows` cells, and accepts children whose
        `stackParent` association points at it. Children's `column` /
        `row` / `columnSpan` / `rowSpan` are interpreted in the
        container's inner coordinate space.
        
        The container's outer footprint is governed by `columnSpan` /
        `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
        subdivide that footprint, they do not enlarge it.
        
        Setting either value while the item already has stacked
        children whose coordinates fall outside the new inner frame is
        undefined-behaviour for the consumer to resolve (the renderer
        clamps; no automatic re-layout).
        
        Bindable.
         */
        innerColumns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * /**
                     * Inner-grid row count. See
        {@link #getInnerColumns innerColumns}
        
                     * for the full container semantics. Default `1`. Bindable.
         */
        innerRows?: number | PropertyBindingInfo | `{${string}}`;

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

        /**
         * /**
                     * Reference to the container `AdvancedTablarItem` that holds this
                     * item. 0..1 cardinality: an item has at most one parent at any
                     * time. When set, this item renders inside the parent's inner
                     * grid (using its own `column` / `row` / spans, scoped to the
                     * parent's `innerColumns` x `innerRows` frame) instead of the
                     * root tablar's grid.
                     *
                     * The library prevents cycles in
        {@link #setStackParent}
        : a
                     * candidate parent that is a transitive descendant of this item
                     * is rejected with an `Error`. The check resolves ids through
                     * the element registry, so it also covers a cycle wired before
                     * the items reach a tablar, which is what an XML view does.
                     *
                     * Settable declaratively in an XML view as the container's
                     * view-local id (`stackParent="pallet"`), or at runtime by
                     * control instance or UI5 element ID. UI5 does not *bind*
                     * associations, so a nesting driven by model data is wired in
                     * a post-create pass that translates a domain identifier from
                     * the bound model into the sibling control reference.
         */
        stackParent?: AdvancedTablarItem | string;
    }

    export default interface AdvancedTablarItem {

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Unique key identifying this item
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Unique key identifying this item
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
         * 1-based column position in the grid
         *
         * Default value is: 1
         * @returns Value of property "column"
         */
        getColumn(): number;

        /**
         * Sets a new value for property "column".
         *
         * 1-based column position in the grid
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
         * 1-based row position in the grid
         *
         * Default value is: 1
         * @returns Value of property "row"
         */
        getRow(): number;

        /**
         * Sets a new value for property "row".
         *
         * 1-based row position in the grid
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
         * Number of columns this item spans
         *
         * Default value is: 1
         * @returns Value of property "columnSpan"
         */
        getColumnSpan(): number;

        /**
         * Sets a new value for property "columnSpan".
         *
         * Number of columns this item spans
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
         * Number of rows this item spans
         *
         * Default value is: 1
         * @returns Value of property "rowSpan"
         */
        getRowSpan(): number;

        /**
         * Sets a new value for property "rowSpan".
         *
         * Number of rows this item spans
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
         * Display title rendered in the cell
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Display title rendered in the cell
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
         * Display subtitle rendered below the title
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Display subtitle rendered below the title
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
        `ui5MiscUtilAdvancedTablarCell--{state}` on the cell. See
        [State styling contract](../../../README.md#state-styling-contract).
         *
         * Default value is: ""
         * @returns Value of property "state"
         */
        getState(): string;

        /**
         * Sets a new value for property "state".
         *
         * State string written as the CSS class suffix
        `ui5MiscUtilAdvancedTablarCell--{state}` on the cell. See
        [State styling contract](../../../README.md#state-styling-contract).
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [state=""] New value for property "state"
         * @returns Reference to "this" in order to allow method chaining
         */
        setState(state: string): this;

        // property: indicatorLabel

        /**
         * Gets current value of property "indicatorLabel".
         *
         * /**
                     * Label shown in the swap destination indicator when this item is
                     * displaced during a drag-and-drop swap. Only relevant when
                     *
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getShowSwapDestination showSwapDestination}
        
                     * is enabled on the parent AdvancedTablar.
                     *
                     * Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
         *
         * Default value is: ""
         * @returns Value of property "indicatorLabel"
         */
        getIndicatorLabel(): string;

        /**
         * Sets a new value for property "indicatorLabel".
         *
         * /**
                     * Label shown in the swap destination indicator when this item is
                     * displaced during a drag-and-drop swap. Only relevant when
                     *
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getShowSwapDestination showSwapDestination}
        
                     * is enabled on the parent AdvancedTablar.
                     *
                     * Fallback chain: `indicatorLabel` > `key` > `title` > empty string.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [indicatorLabel=""] New value for property "indicatorLabel"
         * @returns Reference to "this" in order to allow method chaining
         */
        setIndicatorLabel(indicatorLabel: string): this;

        // property: rotation

        /**
         * Gets current value of property "rotation".
         *
         * Item rotation in degrees. Swaps columnSpan/rowSpan at 90/270.
         *
         * Default value is: 0
         * @returns Value of property "rotation"
         */
        getRotation(): Rotation;

        /**
         * Sets a new value for property "rotation".
         *
         * Item rotation in degrees. Swaps columnSpan/rowSpan at 90/270.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [rotation=0] New value for property "rotation"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRotation(rotation: Rotation): this;

        // property: locked

        /**
         * Gets current value of property "locked".
         *
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard), cannot be chosen as a
        swap-mode drop target, and cannot be displaced by multi-item drop
        cascades. The `press` event still fires. The rendered DOM carries
        `ui5MiscUtilAdvancedTablarCell--locked`; the library ships no default style for
        this class, allowing consumers to theme it via their own stylesheet
        (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         *
         * Default value is: false
         * @returns Value of property "locked"
         */
        getLocked(): boolean;

        /**
         * Sets a new value for property "locked".
         *
         * `locked: boolean` - when `true`, the item is exempt from drag-and-drop:
        it cannot be picked up (mouse or keyboard), cannot be chosen as a
        swap-mode drop target, and cannot be displaced by multi-item drop
        cascades. The `press` event still fires. The rendered DOM carries
        `ui5MiscUtilAdvancedTablarCell--locked`; the library ships no default style for
        this class, allowing consumers to theme it via their own stylesheet
        (e.g. `cursor: not-allowed`, a padlock pseudo-element).
        
        Default `false`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [locked=false] New value for property "locked"
         * @returns Reference to "this" in order to allow method chaining
         */
        setLocked(locked: boolean): this;

        // property: resizable

        /**
         * Gets current value of property "resizable".
         *
         * /**
                     * Per-item opt-out for user-driven resize. When `false`, this cell shows
                     * no corner grip and the keyboard resize toggle does nothing for it,
                     * regardless of the parent AdvancedTablar's
                     *
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getResizeEnabled resizeEnabled}
        .
                     *
                     * Has no effect when `locked` is `true`: locked items never resize. Has
                     * no effect when the parent's `resizeEnabled` is `false`. Default `true`.
                     * Bindable.
         *
         * Default value is: true
         * @returns Value of property "resizable"
         */
        getResizable(): boolean;

        /**
         * Sets a new value for property "resizable".
         *
         * /**
                     * Per-item opt-out for user-driven resize. When `false`, this cell shows
                     * no corner grip and the keyboard resize toggle does nothing for it,
                     * regardless of the parent AdvancedTablar's
                     *
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablar#getResizeEnabled resizeEnabled}
        .
                     *
                     * Has no effect when `locked` is `true`: locked items never resize. Has
                     * no effect when the parent's `resizeEnabled` is `false`. Default `true`.
                     * Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [resizable=true] New value for property "resizable"
         * @returns Reference to "this" in order to allow method chaining
         */
        setResizable(resizable: boolean): this;

        // property: innerColumns

        /**
         * Gets current value of property "innerColumns".
         *
         * Inner-grid column count for items that contain other items.
        Default `1`. When `innerColumns === 1 && innerRows === 1` the
        item is "atomic": it has no inner grid, rejects stack drops, and
        renders only its own `title` / `subtitle` / `content`. When
        either is greater than `1` the item is a "container": it
        renders its own CSS Grid inside its outer footprint with
        `innerColumns` x `innerRows` cells, and accepts children whose
        `stackParent` association points at it. Children's `column` /
        `row` / `columnSpan` / `rowSpan` are interpreted in the
        container's inner coordinate space.
        
        The container's outer footprint is governed by `columnSpan` /
        `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
        subdivide that footprint, they do not enlarge it.
        
        Setting either value while the item already has stacked
        children whose coordinates fall outside the new inner frame is
        undefined-behaviour for the consumer to resolve (the renderer
        clamps; no automatic re-layout).
        
        Bindable.
         *
         * Default value is: 1
         * @returns Value of property "innerColumns"
         */
        getInnerColumns(): number;

        /**
         * Sets a new value for property "innerColumns".
         *
         * Inner-grid column count for items that contain other items.
        Default `1`. When `innerColumns === 1 && innerRows === 1` the
        item is "atomic": it has no inner grid, rejects stack drops, and
        renders only its own `title` / `subtitle` / `content`. When
        either is greater than `1` the item is a "container": it
        renders its own CSS Grid inside its outer footprint with
        `innerColumns` x `innerRows` cells, and accepts children whose
        `stackParent` association points at it. Children's `column` /
        `row` / `columnSpan` / `rowSpan` are interpreted in the
        container's inner coordinate space.
        
        The container's outer footprint is governed by `columnSpan` /
        `rowSpan` in its own parent frame; `innerColumns` / `innerRows`
        subdivide that footprint, they do not enlarge it.
        
        Setting either value while the item already has stacked
        children whose coordinates fall outside the new inner frame is
        undefined-behaviour for the consumer to resolve (the renderer
        clamps; no automatic re-layout).
        
        Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [innerColumns=1] New value for property "innerColumns"
         * @returns Reference to "this" in order to allow method chaining
         */
        setInnerColumns(innerColumns: number): this;

        // property: innerRows

        /**
         * Gets current value of property "innerRows".
         *
         * /**
                     * Inner-grid row count. See
        {@link #getInnerColumns innerColumns}
        
                     * for the full container semantics. Default `1`. Bindable.
         *
         * Default value is: 1
         * @returns Value of property "innerRows"
         */
        getInnerRows(): number;

        /**
         * Sets a new value for property "innerRows".
         *
         * /**
                     * Inner-grid row count. See
        {@link #getInnerColumns innerColumns}
        
                     * for the full container semantics. Default `1`. Bindable.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [innerRows=1] New value for property "innerRows"
         * @returns Reference to "this" in order to allow method chaining
         */
        setInnerRows(innerRows: number): this;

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

        // association: stackParent

        /**
         * ID of the element which is the current target of the association "stackParent", or "null".
         *
         * /**
                     * Reference to the container `AdvancedTablarItem` that holds this
                     * item. 0..1 cardinality: an item has at most one parent at any
                     * time. When set, this item renders inside the parent's inner
                     * grid (using its own `column` / `row` / spans, scoped to the
                     * parent's `innerColumns` x `innerRows` frame) instead of the
                     * root tablar's grid.
                     *
                     * The library prevents cycles in
        {@link #setStackParent}
        : a
                     * candidate parent that is a transitive descendant of this item
                     * is rejected with an `Error`. The check resolves ids through
                     * the element registry, so it also covers a cycle wired before
                     * the items reach a tablar, which is what an XML view does.
                     *
                     * Settable declaratively in an XML view as the container's
                     * view-local id (`stackParent="pallet"`), or at runtime by
                     * control instance or UI5 element ID. UI5 does not *bind*
                     * associations, so a nesting driven by model data is wired in
                     * a post-create pass that translates a domain identifier from
                     * the bound model into the sibling control reference.
         */
        getStackParent(): string;

        /**
         * Sets the associated stackParent.
         *
         * /**
                     * Reference to the container `AdvancedTablarItem` that holds this
                     * item. 0..1 cardinality: an item has at most one parent at any
                     * time. When set, this item renders inside the parent's inner
                     * grid (using its own `column` / `row` / spans, scoped to the
                     * parent's `innerColumns` x `innerRows` frame) instead of the
                     * root tablar's grid.
                     *
                     * The library prevents cycles in
        {@link #setStackParent}
        : a
                     * candidate parent that is a transitive descendant of this item
                     * is rejected with an `Error`. The check resolves ids through
                     * the element registry, so it also covers a cycle wired before
                     * the items reach a tablar, which is what an XML view does.
                     *
                     * Settable declaratively in an XML view as the container's
                     * view-local id (`stackParent="pallet"`), or at runtime by
                     * control instance or UI5 element ID. UI5 does not *bind*
                     * associations, so a nesting driven by model data is wired in
                     * a post-create pass that translates a domain identifier from
                     * the bound model into the sibling control reference.
         *
         * @param stackParent ID of an element which becomes the new target of this "stackParent" association; alternatively, an element instance may be given
         * @returns Reference to "this" in order to allow method chaining
         */
        setStackParent(stackParent?: string | AdvancedTablarItem): this;
    }
}
