import DynamicGridItem from "ui5/misc/util/gridvis/dynamicgrid/DynamicGridItem";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./DynamicGrid" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $DynamicGridSettings extends $ControlSettings {

        /**
         * Maximum number of columns in the grid coordinate space.
         */
        maxCols?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Maximum number of rows in the grid coordinate space.
         */
        maxRows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Gap between grid cells in pixels. Applied by the renderer as a calc() inset on each cell's position.
         */
        gap?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Overall control width (CSS size).
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Overall control height (CSS size).
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to render interactive placeholders for uncovered grid positions.
         */
        showPlaceholders?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Additional CSS class appended to each placeholder element.
         */
        placeholderClass?: string | PropertyBindingInfo;
        items?: DynamicGridItem[] | DynamicGridItem | AggregationBindingInfo | `{${string}}`;

        /**
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         */
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         */
        itemPress?: (event: DynamicGrid$ItemPressEvent) => void;

        /**
         * Fired when a placeholder cell is activated via click or keyboard.
         */
        placeholderPress?: (event: DynamicGrid$PlaceholderPressEvent) => void;
    }

    export default interface DynamicGrid {

        // property: maxCols

        /**
         * Maximum number of columns in the grid coordinate space.
         */
        getMaxCols(): number;

        /**
         * Maximum number of columns in the grid coordinate space.
         */
        setMaxCols(maxCols: number): this;

        // property: maxRows

        /**
         * Maximum number of rows in the grid coordinate space.
         */
        getMaxRows(): number;

        /**
         * Maximum number of rows in the grid coordinate space.
         */
        setMaxRows(maxRows: number): this;

        // property: gap

        /**
         * Gap between grid cells in pixels. Applied by the renderer as a calc() inset on each cell's position.
         */
        getGap(): number;

        /**
         * Gap between grid cells in pixels. Applied by the renderer as a calc() inset on each cell's position.
         */
        setGap(gap: number): this;

        // property: width

        /**
         * Overall control width (CSS size).
         */
        getWidth(): CSSSize;

        /**
         * Overall control width (CSS size).
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Overall control height (CSS size).
         */
        getHeight(): CSSSize;

        /**
         * Overall control height (CSS size).
         */
        setHeight(height: CSSSize): this;

        // property: showPlaceholders

        /**
         * Whether to render interactive placeholders for uncovered grid positions.
         */
        getShowPlaceholders(): boolean;

        /**
         * Whether to render interactive placeholders for uncovered grid positions.
         */
        setShowPlaceholders(showPlaceholders: boolean): this;

        // property: placeholderClass

        /**
         * Additional CSS class appended to each placeholder element.
         */
        getPlaceholderClass(): string;

        /**
         * Additional CSS class appended to each placeholder element.
         */
        setPlaceholderClass(placeholderClass: string): this;

        // aggregation: items
        getItems(): DynamicGridItem[];
        addItem(items: DynamicGridItem): this;
        insertItem(items: DynamicGridItem, index: number): this;
        removeItem(items: number | string | DynamicGridItem): DynamicGridItem | null;
        removeAllItems(): DynamicGridItem[];
        indexOfItem(items: DynamicGridItem): number;
        destroyItems(): this;

        // association: ariaLabelledBy

        /**
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         */
        getAriaLabelledBy(): string[];

        /**
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Controls whose text is used as the accessible name for the grid root
        (emitted as `aria-labelledby`). The base accessibility surface comes
        from the control's standard `tooltip`; this association adds explicit
        label associations the way other UI5 controls do.
         */
        removeAllAriaLabelledBy(): string[];

        // event: itemPress

        /**
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         */
        attachItemPress(fn: (event: DynamicGrid$ItemPressEvent) => void, listener?: object): this;

        /**
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         */
        attachItemPress<CustomDataType extends object>(data: CustomDataType, fn: (event: DynamicGrid$ItemPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         */
        detachItemPress(fn: (event: DynamicGrid$ItemPressEvent) => void, listener?: object): this;

        /**
         * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
         */
        fireItemPress(parameters?: DynamicGrid$ItemPressEventParameters): this;

        // event: placeholderPress

        /**
         * Fired when a placeholder cell is activated via click or keyboard.
         */
        attachPlaceholderPress(fn: (event: DynamicGrid$PlaceholderPressEvent) => void, listener?: object): this;

        /**
         * Fired when a placeholder cell is activated via click or keyboard.
         */
        attachPlaceholderPress<CustomDataType extends object>(data: CustomDataType, fn: (event: DynamicGrid$PlaceholderPressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a placeholder cell is activated via click or keyboard.
         */
        detachPlaceholderPress(fn: (event: DynamicGrid$PlaceholderPressEvent) => void, listener?: object): this;

        /**
         * Fired when a placeholder cell is activated via click or keyboard.
         */
        firePlaceholderPress(parameters?: DynamicGrid$PlaceholderPressEventParameters): this;
    }

    /**
     * Interface describing the parameters of DynamicGrid's 'itemPress' event.
     * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
     */
    export interface DynamicGrid$ItemPressEventParameters {
        item?: DynamicGridItem;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of DynamicGrid's 'placeholderPress' event.
     * Fired when a placeholder cell is activated via click or keyboard.
     */
    export interface DynamicGrid$PlaceholderPressEventParameters {
        gridX?: number;
        gridY?: number;
        browserEvent?: object;
    }

    /**
     * Type describing the DynamicGrid's 'itemPress' event.
     * Fired when a `DynamicGridItem` cell is activated via click or keyboard.
     */
    export type DynamicGrid$ItemPressEvent = Event<DynamicGrid$ItemPressEventParameters>;

    /**
     * Type describing the DynamicGrid's 'placeholderPress' event.
     * Fired when a placeholder cell is activated via click or keyboard.
     */
    export type DynamicGrid$PlaceholderPressEvent = Event<DynamicGrid$PlaceholderPressEventParameters>;
}
