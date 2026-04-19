import BasicTablarItem from "ui5/misc/util/gridvis/basictablar/BasicTablarItem";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/gridvis/CornerShape";
import { cssgrid } from "sap/ui/layout/library";
import Design from "ui5/misc/util/gridvis/Design";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./BasicTablar" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $BasicTablarSettings extends $ControlSettings {
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the BasicTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;
        rows?: number | PropertyBindingInfo | `{${string}}`;
        cellWidth?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;
        cellHeight?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;
        gap?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Visual-design variant for the container surface.
         */
        design?: Design | PropertyBindingInfo | `{${string}}`;
        dragDropEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". The dropRequested event still fires
        for event-based handling.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is
        on the table.
        
        Older filters with the three-parameter signature
        `(draggedItem, column, row)` keep working unchanged.
         */
        dropFilter?: (Function | null) | PropertyBindingInfo | `{${string}}`;
        dropSwapEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        showGrid?: boolean | PropertyBindingInfo | `{${string}}`;
        items?: BasicTablarItem[] | BasicTablarItem | AggregationBindingInfo | `{${string}}`;
        ariaLabelledBy?: Control | string | (Control | string)[];
        press?: (event: BasicTablar$PressEvent) => void;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        dragStart?: (event: BasicTablar$DragStartEvent) => void;
        dragEnd?: (event: BasicTablar$DragEndEvent) => void;
        dropRequested?: (event: BasicTablar$DropRequestedEvent) => void;
        drop?: (event: BasicTablar$DropEvent) => void;
    }

    export default interface BasicTablar {

        // property: width
        getWidth(): CSSSize;
        setWidth(width: CSSSize): this;

        // property: height
        getHeight(): CSSSize;
        setHeight(height: CSSSize): this;

        // property: columns
        getColumns(): number;
        setColumns(columns: number): this;

        // property: cornerShape

        /**
         * Corner shape of the BasicTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        getCornerShape(): CornerShape;

        /**
         * Corner shape of the BasicTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: rows
        getRows(): number;
        setRows(rows: number): this;

        // property: cellWidth
        getCellWidth(): cssgrid.CSSGridTrack;
        setCellWidth(cellWidth: cssgrid.CSSGridTrack): this;

        // property: cellHeight
        getCellHeight(): cssgrid.CSSGridTrack;
        setCellHeight(cellHeight: cssgrid.CSSGridTrack): this;

        // property: gap
        getGap(): CSSSize;
        setGap(gap: CSSSize): this;

        // property: design

        /**
         * Visual-design variant for the container surface.
         */
        getDesign(): Design;

        /**
         * Visual-design variant for the container surface.
         */
        setDesign(design: Design): this;

        // property: dragDropEnabled
        getDragDropEnabled(): boolean;
        setDragDropEnabled(dragDropEnabled: boolean): this;

        // property: dropFilter

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". The dropRequested event still fires
        for event-based handling.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is
        on the table.
        
        Older filters with the three-parameter signature
        `(draggedItem, column, row)` keep working unchanged.
         */
        getDropFilter(): Function | null;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature: `(draggedItem, column, row, occupyingItems) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". The dropRequested event still fires
        for event-based handling.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is
        on the table.
        
        Older filters with the three-parameter signature
        `(draggedItem, column, row)` keep working unchanged.
         */
        setDropFilter(dropFilter: Function | null): this;

        // property: dropSwapEnabled
        getDropSwapEnabled(): boolean;
        setDropSwapEnabled(dropSwapEnabled: boolean): this;

        // property: showGrid

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        getShowGrid(): boolean;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        setShowGrid(showGrid: boolean): this;

        // aggregation: items
        getItems(): BasicTablarItem[];
        addItem(items: BasicTablarItem): this;
        insertItem(items: BasicTablarItem, index: number): this;
        removeItem(items: number | string | BasicTablarItem): BasicTablarItem | null;
        removeAllItems(): BasicTablarItem[];
        indexOfItem(items: BasicTablarItem): number;
        destroyItems(): this;

        // association: ariaLabelledBy
        getAriaLabelledBy(): string[];
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;
        removeAllAriaLabelledBy(): string[];

        // event: press
        attachPress(fn: (event: BasicTablar$PressEvent) => void, listener?: object): this;
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$PressEvent, data: CustomDataType) => void, listener?: object): this;
        detachPress(fn: (event: BasicTablar$PressEvent) => void, listener?: object): this;
        firePress(parameters?: BasicTablar$PressEventParameters): this;

        // event: dragStart

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        attachDragStart(fn: (event: BasicTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        detachDragStart(fn: (event: BasicTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `BasicTablarItem`) for per-item lock semantics
        rather than filtering in this handler; `locked` also covers swap-target
        blocking.
         */
        fireDragStart(parameters?: BasicTablar$DragStartEventParameters): boolean;

        // event: dragEnd
        attachDragEnd(fn: (event: BasicTablar$DragEndEvent) => void, listener?: object): this;
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DragEndEvent, data: CustomDataType) => void, listener?: object): this;
        detachDragEnd(fn: (event: BasicTablar$DragEndEvent) => void, listener?: object): this;
        fireDragEnd(parameters?: BasicTablar$DragEndEventParameters): this;

        // event: dropRequested
        attachDropRequested(fn: (event: BasicTablar$DropRequestedEvent) => void, listener?: object): this;
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;
        detachDropRequested(fn: (event: BasicTablar$DropRequestedEvent) => void, listener?: object): this;
        fireDropRequested(parameters?: BasicTablar$DropRequestedEventParameters): boolean;

        // event: drop
        attachDrop(fn: (event: BasicTablar$DropEvent) => void, listener?: object): this;
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: BasicTablar$DropEvent, data: CustomDataType) => void, listener?: object): this;
        detachDrop(fn: (event: BasicTablar$DropEvent) => void, listener?: object): this;
        fireDrop(parameters?: BasicTablar$DropEventParameters): this;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'press' event.
     */
    export interface BasicTablar$PressEventParameters {
        column?: number;
        row?: number;
        item?: BasicTablarItem;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `BasicTablarItem`) for per-item lock semantics
    rather than filtering in this handler; `locked` also covers swap-target
    blocking.
     */
    export interface BasicTablar$DragStartEventParameters {
        item?: BasicTablarItem;
        sourceColumn?: number;
        sourceRow?: number;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'dragEnd' event.
     */
    export interface BasicTablar$DragEndEventParameters {
        item?: BasicTablarItem;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'dropRequested' event.
     */
    export interface BasicTablar$DropRequestedEventParameters {
        draggedItem?: BasicTablarItem;
        targetColumn?: number;
        targetRow?: number;
        occupyingItems?: BasicTablarItem[];
        action?: string;
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of BasicTablar's 'drop' event.
     */
    export interface BasicTablar$DropEventParameters {
        draggedItem?: BasicTablarItem;
        sourceColumn?: number;
        sourceRow?: number;
        targetColumn?: number;
        targetRow?: number;
        occupyingItems?: BasicTablarItem[];
        result?: object;
        browserEvent?: object;
    }

    /**
     * Type describing the BasicTablar's 'press' event.
     */
    export type BasicTablar$PressEvent = Event<BasicTablar$PressEventParameters>;

    /**
     * Type describing the BasicTablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `BasicTablarItem`) for per-item lock semantics
    rather than filtering in this handler; `locked` also covers swap-target
    blocking.
     */
    export type BasicTablar$DragStartEvent = Event<BasicTablar$DragStartEventParameters>;

    /**
     * Type describing the BasicTablar's 'dragEnd' event.
     */
    export type BasicTablar$DragEndEvent = Event<BasicTablar$DragEndEventParameters>;

    /**
     * Type describing the BasicTablar's 'dropRequested' event.
     */
    export type BasicTablar$DropRequestedEvent = Event<BasicTablar$DropRequestedEventParameters>;

    /**
     * Type describing the BasicTablar's 'drop' event.
     */
    export type BasicTablar$DropEvent = Event<BasicTablar$DropEventParameters>;
}
