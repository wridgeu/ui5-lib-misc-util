import TablarItem from "ui5/misc/util/gridvis/tablar/TablarItem";
import Rotation from "ui5/misc/util/gridvis/tablar/Rotation";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/gridvis/CornerShape";
import { cssgrid } from "sap/ui/layout/library";
import Design from "ui5/misc/util/gridvis/Design";
import SwapMode from "ui5/misc/util/gridvis/tablar/SwapMode";
import PlacementMode from "ui5/misc/util/gridvis/tablar/PlacementMode";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./Tablar" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $TablarSettings extends $ControlSettings {

        /**
         * Width of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellHeight` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellHeight`.
         */
        height?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of columns in the grid
         */
        columns?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Corner shape of the Tablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows in the grid
         */
        rows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the Tablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the Tablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilTablar { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` is already present.
         */
        cellWidth?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
        `cellWidth`.
         */
        cellHeight?: cssgrid.CSSGridTrack | PropertyBindingInfo | `{${string}}`;

        /**
         * Gap between grid cells (CSS size)
         */
        gap?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Visual-design variant for the container surface.
         */
        design?: Design | PropertyBindingInfo | `{${string}}`;

        /**
         * Rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270)
         */
        rotation?: Rotation | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether drag-and-drop is enabled
         */
        dragDropEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether dropping on occupied cells triggers a position swap
         */
        dropSwapEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * How many items may be displaced by a single swap-drop. `Single` (default) allows swap only when exactly one item is hit; `Multi` permits any collision count. Only effective with `dropSwapEnabled: true`. See README section "Swap mode" for the Strict vs NearestFit semantics.
         */
        swapMode?: SwapMode | PropertyBindingInfo | `{${string}}`;

        /**
         * How the grid resolves spatial conflicts during swap and rotation:
        - `Strict`: operations only succeed if the item fits at its exact target position.
        - `NearestFit` (default): if the target is blocked, searches for the nearest
          valid position by Manhattan distance. Swap moves the displaced item there;
          rotation repositions the rotating item itself (other items stay put),
          capped to a small radius to prevent surprising jumps.
         */
        placementMode?: PlacementMode | PropertyBindingInfo | `{${string}}`;

        /**
         * /**
                     * Whether to show a preview indicator at the position where the
                     * displaced item will land during a swap. Only effective when
                     *
        {@link #getDropSwapEnabled dropSwapEnabled}
         is also `true`.
                     *
                     * The indicator text is resolved from the displaced
                     *
        {@link ui5.misc.util.gridvis.tablar.TablarItem TablarItem}
        's
                     * properties using the fallback chain:
                     * `indicatorLabel` > `key` > `title` > empty string.
                     *
                     *
         */
        showSwapDestination?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        showGrid?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Whether the control auto-updates item positions after drop
         */
        dragDropAutoUpdate?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature:
        `(draggedItem, column, row, occupyingItems, displacedPlacements) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". The dropRequested event still fires
        for event-based handling.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is on
        the table. `displacedPlacements` mirrors the `dropRequested`
        event payload: planned destinations for each displaced item
        when the resolved action is a swap, empty otherwise.
        
        Older filters with the three-parameter signature
        `(draggedItem, column, row)` keep working unchanged.
         */
        dropFilter?: (Function | null) | PropertyBindingInfo | `{${string}}`;
        items?: TablarItem[] | TablarItem | AggregationBindingInfo | `{${string}}`;
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a grid cell is clicked/tapped.
         */
        press?: (event: Tablar$PressEvent) => void;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        dragStart?: (event: Tablar$DragStartEvent) => void;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        dragEnd?: (event: Tablar$DragEndEvent) => void;

        /**
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         */
        dropRequested?: (event: Tablar$DropRequestedEvent) => void;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        drop?: (event: Tablar$DropEvent) => void;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        rotateRequested?: (event: Tablar$RotateRequestedEvent) => void;
    }

    export default interface Tablar {

        // property: width

        /**
         * Width of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         */
        getWidth(): CSSSize;

        /**
         * Width of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Height of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellHeight` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellHeight`.
         */
        getHeight(): CSSSize;

        /**
         * Height of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellHeight` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellHeight`.
         */
        setHeight(height: CSSSize): this;

        // property: columns

        /**
         * Number of columns in the grid
         */
        getColumns(): number;

        /**
         * Number of columns in the grid
         */
        setColumns(columns: number): this;

        // property: cornerShape

        /**
         * Corner shape of the Tablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        getCornerShape(): CornerShape;

        /**
         * Corner shape of the Tablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: rows

        /**
         * Number of rows in the grid
         */
        getRows(): number;

        /**
         * Number of rows in the grid
         */
        setRows(rows: number): this;

        // property: cellWidth

        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the Tablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the Tablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilTablar { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` is already present.
         */
        getCellWidth(): cssgrid.CSSGridTrack;

        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the Tablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the Tablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilTablar { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` is already present.
         */
        setCellWidth(cellWidth: cssgrid.CSSGridTrack): this;

        // property: cellHeight

        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
        `cellWidth`.
         */
        getCellHeight(): cssgrid.CSSGridTrack;

        /**
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
        `cellWidth`.
         */
        setCellHeight(cellHeight: cssgrid.CSSGridTrack): this;

        // property: gap

        /**
         * Gap between grid cells (CSS size)
         */
        getGap(): CSSSize;

        /**
         * Gap between grid cells (CSS size)
         */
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

        // property: rotation

        /**
         * Rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270)
         */
        getRotation(): Rotation;

        /**
         * Rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270)
         */
        setRotation(rotation: Rotation): this;

        // property: dragDropEnabled

        /**
         * Whether drag-and-drop is enabled
         */
        getDragDropEnabled(): boolean;

        /**
         * Whether drag-and-drop is enabled
         */
        setDragDropEnabled(dragDropEnabled: boolean): this;

        // property: dropSwapEnabled

        /**
         * Whether dropping on occupied cells triggers a position swap
         */
        getDropSwapEnabled(): boolean;

        /**
         * Whether dropping on occupied cells triggers a position swap
         */
        setDropSwapEnabled(dropSwapEnabled: boolean): this;

        // property: swapMode

        /**
         * How many items may be displaced by a single swap-drop. `Single` (default) allows swap only when exactly one item is hit; `Multi` permits any collision count. Only effective with `dropSwapEnabled: true`. See README section "Swap mode" for the Strict vs NearestFit semantics.
         */
        getSwapMode(): SwapMode;

        /**
         * How many items may be displaced by a single swap-drop. `Single` (default) allows swap only when exactly one item is hit; `Multi` permits any collision count. Only effective with `dropSwapEnabled: true`. See README section "Swap mode" for the Strict vs NearestFit semantics.
         */
        setSwapMode(swapMode: SwapMode): this;

        // property: placementMode

        /**
         * How the grid resolves spatial conflicts during swap and rotation:
        - `Strict`: operations only succeed if the item fits at its exact target position.
        - `NearestFit` (default): if the target is blocked, searches for the nearest
          valid position by Manhattan distance. Swap moves the displaced item there;
          rotation repositions the rotating item itself (other items stay put),
          capped to a small radius to prevent surprising jumps.
         */
        getPlacementMode(): PlacementMode;

        /**
         * How the grid resolves spatial conflicts during swap and rotation:
        - `Strict`: operations only succeed if the item fits at its exact target position.
        - `NearestFit` (default): if the target is blocked, searches for the nearest
          valid position by Manhattan distance. Swap moves the displaced item there;
          rotation repositions the rotating item itself (other items stay put),
          capped to a small radius to prevent surprising jumps.
         */
        setPlacementMode(placementMode: PlacementMode): this;

        // property: showSwapDestination

        /**
         * /**
                     * Whether to show a preview indicator at the position where the
                     * displaced item will land during a swap. Only effective when
                     *
        {@link #getDropSwapEnabled dropSwapEnabled}
         is also `true`.
                     *
                     * The indicator text is resolved from the displaced
                     *
        {@link ui5.misc.util.gridvis.tablar.TablarItem TablarItem}
        's
                     * properties using the fallback chain:
                     * `indicatorLabel` > `key` > `title` > empty string.
                     *
                     *
         */
        getShowSwapDestination(): boolean;

        /**
         * /**
                     * Whether to show a preview indicator at the position where the
                     * displaced item will land during a swap. Only effective when
                     *
        {@link #getDropSwapEnabled dropSwapEnabled}
         is also `true`.
                     *
                     * The indicator text is resolved from the displaced
                     *
        {@link ui5.misc.util.gridvis.tablar.TablarItem TablarItem}
        's
                     * properties using the fallback chain:
                     * `indicatorLabel` > `key` > `title` > empty string.
                     *
                     *
         */
        setShowSwapDestination(showSwapDestination: boolean): this;

        // property: showGrid

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        getShowGrid(): boolean;

        /**
         * Whether to show a debug grid overlay visualizing all cell positions
         */
        setShowGrid(showGrid: boolean): this;

        // property: dragDropAutoUpdate

        /**
         * Whether the control auto-updates item positions after drop
         */
        getDragDropAutoUpdate(): boolean;

        /**
         * Whether the control auto-updates item positions after drop
         */
        setDragDropAutoUpdate(dragDropAutoUpdate: boolean): this;

        // property: dropFilter

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature:
        `(draggedItem, column, row, occupyingItems, displacedPlacements) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". The dropRequested event still fires
        for event-based handling.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is on
        the table. `displacedPlacements` mirrors the `dropRequested`
        event payload: planned destinations for each displaced item
        when the resolved action is a swap, empty otherwise.
        
        Older filters with the three-parameter signature
        `(draggedItem, column, row)` keep working unchanged.
         */
        getDropFilter(): Function | null;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature:
        `(draggedItem, column, row, occupyingItems, displacedPlacements) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". The dropRequested event still fires
        for event-based handling.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is on
        the table. `displacedPlacements` mirrors the `dropRequested`
        event payload: planned destinations for each displaced item
        when the resolved action is a swap, empty otherwise.
        
        Older filters with the three-parameter signature
        `(draggedItem, column, row)` keep working unchanged.
         */
        setDropFilter(dropFilter: Function | null): this;

        // aggregation: items
        getItems(): TablarItem[];
        addItem(items: TablarItem): this;
        insertItem(items: TablarItem, index: number): this;
        removeItem(items: number | string | TablarItem): TablarItem | null;
        removeAllItems(): TablarItem[];
        indexOfItem(items: TablarItem): number;
        destroyItems(): this;

        // association: ariaLabelledBy
        getAriaLabelledBy(): string[];
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;
        removeAllAriaLabelledBy(): string[];

        // event: press

        /**
         * Fired when a grid cell is clicked/tapped.
         */
        attachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked/tapped.
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked/tapped.
         */
        detachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked/tapped.
         */
        firePress(parameters?: Tablar$PressEventParameters): this;

        // event: dragStart

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        attachDragStart(fn: (event: Tablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        detachDragStart(fn: (event: Tablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        fireDragStart(parameters?: Tablar$DragStartEventParameters): boolean;

        // event: dragEnd

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        attachDragEnd(fn: (event: Tablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DragEndEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        detachDragEnd(fn: (event: Tablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        fireDragEnd(parameters?: Tablar$DragEndEventParameters): this;

        // event: dropRequested

        /**
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         */
        attachDropRequested(fn: (event: Tablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         */
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         */
        detachDropRequested(fn: (event: Tablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         */
        fireDropRequested(parameters?: Tablar$DropRequestedEventParameters): boolean;

        // event: drop

        /**
         * Fired after a drop action has been processed (or denied).
         */
        attachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DropEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        detachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        fireDrop(parameters?: Tablar$DropEventParameters): this;

        // event: rotateRequested

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        attachRotateRequested(fn: (event: Tablar$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        attachRotateRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$RotateRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        detachRotateRequested(fn: (event: Tablar$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        fireRotateRequested(parameters?: Tablar$RotateRequestedEventParameters): boolean;
    }

    /**
     * Interface describing the parameters of Tablar's 'press' event.
     * Fired when a grid cell is clicked/tapped.
     */
    export interface Tablar$PressEventParameters {

        /**
         * 1-based logical column
         */
        column?: number;

        /**
         * 1-based logical row
         */
        row?: number;

        /**
         * The TablarItem at this position, or null if empty
         */
        item?: TablarItem;

        /**
         * The native browser event
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `TablarItem`) for per-item lock semantics rather
    than filtering in this handler; `locked` also covers swap-target and
    multi-item displacement cases that event-level filtering cannot express.
     */
    export interface Tablar$DragStartEventParameters {

        /**
         * The item being picked up
         */
        item?: TablarItem;

        /**
         * Source 1-based column at the start of the drag
         */
        sourceColumn?: number;

        /**
         * Source 1-based row at the start of the drag
         */
        sourceRow?: number;

        /**
         * The native browser event (undefined for keyboard pickup)
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'dragEnd' event.
     * Fired when a drag operation ends, whether it completed in a drop
    or was cancelled. Symmetric counterpart to `dragStart`. Useful
    for cleaning up visual state (highlights, dimmed zones) the
    consumer set up on `dragStart`.
     */
    export interface Tablar$DragEndEventParameters {

        /**
         * The item that was being dragged
         */
        item?: TablarItem;

        /**
         * The native browser event (undefined for keyboard cancel/drop)
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'dropRequested' event.
     * Fired before a drop action is executed. Call preventDefault() to deny the drop.
     */
    export interface Tablar$DropRequestedEventParameters {

        /**
         * The item being dragged
         */
        draggedItem?: TablarItem;

        /**
         * Target 1-based column
         */
        targetColumn?: number;

        /**
         * Target 1-based row
         */
        targetRow?: number;

        /**
         * Items occupying the target area
         */
        occupyingItems?: TablarItem[];

        /**
         * The intended action: "move", "swap", or "blocked"
         */
        action?: string;

        /**
         * Planned destinations for each displaced item when `action` is
        `"swap"`. Order matches `occupyingItems`. Empty for `"move"`
        and `"blocked"`. Populated for both single- and multi-item
        swaps; single-swap yields a length-1 array.
         */
        displacedPlacements?: object[];

        /**
         * The native browser event
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'drop' event.
     * Fired after a drop action has been processed (or denied).
     */
    export interface Tablar$DropEventParameters {

        /**
         * The item that was dragged
         */
        draggedItem?: TablarItem;

        /**
         * Original 1-based column before the drop
         */
        sourceColumn?: number;

        /**
         * Original 1-based row before the drop
         */
        sourceRow?: number;

        /**
         * Target 1-based column
         */
        targetColumn?: number;

        /**
         * Target 1-based row
         */
        targetRow?: number;

        /**
         * Items that occupied the target area
         */
        occupyingItems?: TablarItem[];

        /**
         * Destinations applied to each displaced item when the drop
        produced a swap. Order matches `occupyingItems`. Empty when
        the drop was a move, was blocked, or was denied by the
        consumer. Includes the single-swap case as a length-1 array.
         */
        displacedPlacements?: object[];

        /**
         * The outcome of the drop
         */
        result?: object;

        /**
         * The native browser event
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of Tablar's 'rotateRequested' event.
     * Fired when an item rotation is requested. Call preventDefault() to deny.
     */
    export interface Tablar$RotateRequestedEventParameters {

        /**
         * The item being rotated
         */
        item?: TablarItem;

        /**
         * Rotation before the change
         */
        oldRotation?: Rotation;

        /**
         * Requested new rotation
         */
        newRotation?: Rotation;

        /**
         * Target 1-based column after rotation. Equals the item's current
        column unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         */
        newColumn?: number;

        /**
         * Target 1-based row after rotation. Equals the item's current
        row unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         */
        newRow?: number;

        /**
         * The native browser event
         */
        browserEvent?: object;
    }

    /**
     * Type describing the Tablar's 'press' event.
     * Fired when a grid cell is clicked/tapped.
     */
    export type Tablar$PressEvent = Event<Tablar$PressEventParameters>;

    /**
     * Type describing the Tablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `TablarItem`) for per-item lock semantics rather
    than filtering in this handler; `locked` also covers swap-target and
    multi-item displacement cases that event-level filtering cannot express.
     */
    export type Tablar$DragStartEvent = Event<Tablar$DragStartEventParameters>;

    /**
     * Type describing the Tablar's 'dragEnd' event.
     * Fired when a drag operation ends, whether it completed in a drop
    or was cancelled. Symmetric counterpart to `dragStart`. Useful
    for cleaning up visual state (highlights, dimmed zones) the
    consumer set up on `dragStart`.
     */
    export type Tablar$DragEndEvent = Event<Tablar$DragEndEventParameters>;

    /**
     * Type describing the Tablar's 'dropRequested' event.
     * Fired before a drop action is executed. Call preventDefault() to deny the drop.
     */
    export type Tablar$DropRequestedEvent = Event<Tablar$DropRequestedEventParameters>;

    /**
     * Type describing the Tablar's 'drop' event.
     * Fired after a drop action has been processed (or denied).
     */
    export type Tablar$DropEvent = Event<Tablar$DropEventParameters>;

    /**
     * Type describing the Tablar's 'rotateRequested' event.
     * Fired when an item rotation is requested. Call preventDefault() to deny.
     */
    export type Tablar$RotateRequestedEvent = Event<Tablar$RotateRequestedEventParameters>;
}
