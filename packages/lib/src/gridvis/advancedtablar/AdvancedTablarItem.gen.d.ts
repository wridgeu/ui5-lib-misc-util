import Rotation from "ui5/misc/util/gridvis/advancedtablar/Rotation";
import Control from "sap/ui/core/Control";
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
         * State string used for CSS class suffixing (e.g. "occupied", "empty")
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
                     *
                     *
         *
         * @since 0.1.0
         */
        resizable?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        content?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
    }

    export default interface AdvancedTablarItem {

        // property: key

        /**
         * Unique key identifying this item
         */
        getKey(): string;

        /**
         * Unique key identifying this item
         */
        setKey(key: string): this;

        // property: column

        /**
         * 1-based column position in the grid
         */
        getColumn(): number;

        /**
         * 1-based column position in the grid
         */
        setColumn(column: number): this;

        // property: row

        /**
         * 1-based row position in the grid
         */
        getRow(): number;

        /**
         * 1-based row position in the grid
         */
        setRow(row: number): this;

        // property: columnSpan

        /**
         * Number of columns this item spans
         */
        getColumnSpan(): number;

        /**
         * Number of columns this item spans
         */
        setColumnSpan(columnSpan: number): this;

        // property: rowSpan

        /**
         * Number of rows this item spans
         */
        getRowSpan(): number;

        /**
         * Number of rows this item spans
         */
        setRowSpan(rowSpan: number): this;

        // property: title

        /**
         * Display title rendered in the cell
         */
        getTitle(): string;

        /**
         * Display title rendered in the cell
         */
        setTitle(title: string): this;

        // property: subtitle

        /**
         * Display subtitle rendered below the title
         */
        getSubtitle(): string;

        /**
         * Display subtitle rendered below the title
         */
        setSubtitle(subtitle: string): this;

        // property: state

        /**
         * State string used for CSS class suffixing (e.g. "occupied", "empty")
         */
        getState(): string;

        /**
         * State string used for CSS class suffixing (e.g. "occupied", "empty")
         */
        setState(state: string): this;

        // property: indicatorLabel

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
        getIndicatorLabel(): string;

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
        setIndicatorLabel(indicatorLabel: string): this;

        // property: rotation

        /**
         * Item rotation in degrees. Swaps columnSpan/rowSpan at 90/270.
         */
        getRotation(): Rotation;

        /**
         * Item rotation in degrees. Swaps columnSpan/rowSpan at 90/270.
         */
        setRotation(rotation: Rotation): this;

        // property: locked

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
        getLocked(): boolean;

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
        setLocked(locked: boolean): this;

        // property: resizable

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
                     *
                     *
         *
         * @since 0.1.0
         */
        getResizable(): boolean;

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
                     *
                     *
         *
         * @since 0.1.0
         */
        setResizable(resizable: boolean): this;

        // aggregation: content

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        getContent(): Control[];

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        addContent(content: Control): this;

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        insertContent(content: Control, index: number): this;

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        removeContent(content: number | string | Control): Control | null;

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        removeAllContent(): Control[];

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        indexOfContent(content: Control): number;

        /**
         * Optional custom content rendered inside the cell. When the aggregation
        is non-empty, the parent renderer renders these controls in place of
        the default `title` / `subtitle` `<span>`s; when empty, the renderer
        falls back to `title` / `subtitle`. Use one or the other, not both.
        
        The cell does not size custom content automatically. Content controls
        inherit the cell's grid track size; consumers control overflow,
        padding, and inner layout themselves (e.g. via a `VBox` with a fixed
        height, or by styling the content in a consumer stylesheet).
         *
         * @since 0.1.0
         */
        destroyContent(): this;
    }
}
