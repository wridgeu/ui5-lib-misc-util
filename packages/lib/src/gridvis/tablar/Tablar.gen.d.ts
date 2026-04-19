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
        Receives (draggedItem, column, row) and returns true to allow
        or false to block. When blocked, the indicator shows "blocked".
        The dropRequested event still fires for event-based handling.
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
         * Gets current value of property "width".
         *
         * Width of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         *
         * Default value is: ""
         * @returns Value of property "width"
         */
        getWidth(): CSSSize;

        /**
         * Sets a new value for property "width".
         *
         * Width of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [width=""] New value for property "width"
         * @returns Reference to "this" in order to allow method chaining
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Gets current value of property "height".
         *
         * Height of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellHeight` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellHeight`.
         *
         * Default value is: ""
         * @returns Value of property "height"
         */
        getHeight(): CSSSize;

        /**
         * Sets a new value for property "height".
         *
         * Height of the Tablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellHeight` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellHeight`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [height=""] New value for property "height"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeight(height: CSSSize): this;

        // property: columns

        /**
         * Gets current value of property "columns".
         *
         * Number of columns in the grid
         *
         * Default value is: 1
         * @returns Value of property "columns"
         */
        getColumns(): number;

        /**
         * Sets a new value for property "columns".
         *
         * Number of columns in the grid
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [columns=1] New value for property "columns"
         * @returns Reference to "this" in order to allow method chaining
         */
        setColumns(columns: number): this;

        // property: cornerShape

        /**
         * Gets current value of property "cornerShape".
         *
         * Corner shape of the Tablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         *
         * Default value is: "Rounded"
         * @returns Value of property "cornerShape"
         */
        getCornerShape(): CornerShape;

        /**
         * Sets a new value for property "cornerShape".
         *
         * Corner shape of the Tablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Rounded"
         * @param [cornerShape="Rounded"] New value for property "cornerShape"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: rows

        /**
         * Gets current value of property "rows".
         *
         * Number of rows in the grid
         *
         * Default value is: 1
         * @returns Value of property "rows"
         */
        getRows(): number;

        /**
         * Sets a new value for property "rows".
         *
         * Number of rows in the grid
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 1
         * @param [rows=1] New value for property "rows"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRows(rows: number): this;

        // property: cellWidth

        /**
         * Gets current value of property "cellWidth".
         *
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
         *
         * Default value is: "1fr"
         * @returns Value of property "cellWidth"
         */
        getCellWidth(): cssgrid.CSSGridTrack;

        /**
         * Sets a new value for property "cellWidth".
         *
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
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "1fr"
         * @param [cellWidth="1fr"] New value for property "cellWidth"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCellWidth(cellWidth: cssgrid.CSSGridTrack): this;

        // property: cellHeight

        /**
         * Gets current value of property "cellHeight".
         *
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
        `cellWidth`.
         *
         * Default value is: "5rem"
         * @returns Value of property "cellHeight"
         */
        getCellHeight(): cssgrid.CSSGridTrack;

        /**
         * Sets a new value for property "cellHeight".
         *
         * Height of each grid cell (any CSS grid track size, e.g. `"5rem"`,
        `"1fr"`, `"auto"`). Same `minmax(0, …)` clamping semantics as
        `cellWidth`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "5rem"
         * @param [cellHeight="5rem"] New value for property "cellHeight"
         * @returns Reference to "this" in order to allow method chaining
         */
        setCellHeight(cellHeight: cssgrid.CSSGridTrack): this;

        // property: gap

        /**
         * Gets current value of property "gap".
         *
         * Gap between grid cells (CSS size)
         *
         * Default value is: "0.25rem"
         * @returns Value of property "gap"
         */
        getGap(): CSSSize;

        /**
         * Sets a new value for property "gap".
         *
         * Gap between grid cells (CSS size)
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "0.25rem"
         * @param [gap="0.25rem"] New value for property "gap"
         * @returns Reference to "this" in order to allow method chaining
         */
        setGap(gap: CSSSize): this;

        // property: design

        /**
         * Gets current value of property "design".
         *
         * Visual-design variant for the container surface.
         *
         * Default value is: "Grey"
         * @returns Value of property "design"
         */
        getDesign(): Design;

        /**
         * Sets a new value for property "design".
         *
         * Visual-design variant for the container surface.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Grey"
         * @param [design="Grey"] New value for property "design"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDesign(design: Design): this;

        // property: rotation

        /**
         * Gets current value of property "rotation".
         *
         * Rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270)
         *
         * Default value is: 0
         * @returns Value of property "rotation"
         */
        getRotation(): Rotation;

        /**
         * Sets a new value for property "rotation".
         *
         * Rotation in degrees (Rotation.None=0, Rotation.Quarter=90, Rotation.Half=180, Rotation.ThreeQuarter=270)
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: 0
         * @param [rotation=0] New value for property "rotation"
         * @returns Reference to "this" in order to allow method chaining
         */
        setRotation(rotation: Rotation): this;

        // property: dragDropEnabled

        /**
         * Gets current value of property "dragDropEnabled".
         *
         * Whether drag-and-drop is enabled
         *
         * Default value is: false
         * @returns Value of property "dragDropEnabled"
         */
        getDragDropEnabled(): boolean;

        /**
         * Sets a new value for property "dragDropEnabled".
         *
         * Whether drag-and-drop is enabled
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [dragDropEnabled=false] New value for property "dragDropEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDragDropEnabled(dragDropEnabled: boolean): this;

        // property: dropSwapEnabled

        /**
         * Gets current value of property "dropSwapEnabled".
         *
         * Whether dropping on occupied cells triggers a position swap
         *
         * Default value is: false
         * @returns Value of property "dropSwapEnabled"
         */
        getDropSwapEnabled(): boolean;

        /**
         * Sets a new value for property "dropSwapEnabled".
         *
         * Whether dropping on occupied cells triggers a position swap
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [dropSwapEnabled=false] New value for property "dropSwapEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDropSwapEnabled(dropSwapEnabled: boolean): this;

        // property: swapMode

        /**
         * Gets current value of property "swapMode".
         *
         * How many items may be displaced by a single swap-drop. `Single` (default) allows swap only when exactly one item is hit; `Multi` permits any collision count. Only effective with `dropSwapEnabled: true`. See README section "Swap mode" for the Strict vs NearestFit semantics.
         *
         * Default value is: "Single"
         * @returns Value of property "swapMode"
         */
        getSwapMode(): SwapMode;

        /**
         * Sets a new value for property "swapMode".
         *
         * How many items may be displaced by a single swap-drop. `Single` (default) allows swap only when exactly one item is hit; `Multi` permits any collision count. Only effective with `dropSwapEnabled: true`. See README section "Swap mode" for the Strict vs NearestFit semantics.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Single"
         * @param [swapMode="Single"] New value for property "swapMode"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSwapMode(swapMode: SwapMode): this;

        // property: placementMode

        /**
         * Gets current value of property "placementMode".
         *
         * How the grid resolves spatial conflicts during swap and rotation:
        - `Strict`: operations only succeed if the item fits at its exact target position.
        - `NearestFit` (default): if the target is blocked, searches for the nearest
          valid position by Manhattan distance. Swap moves the displaced item there;
          rotation repositions the rotating item itself (other items stay put),
          capped to a small radius to prevent surprising jumps.
         *
         * Default value is: "NearestFit"
         * @returns Value of property "placementMode"
         */
        getPlacementMode(): PlacementMode;

        /**
         * Sets a new value for property "placementMode".
         *
         * How the grid resolves spatial conflicts during swap and rotation:
        - `Strict`: operations only succeed if the item fits at its exact target position.
        - `NearestFit` (default): if the target is blocked, searches for the nearest
          valid position by Manhattan distance. Swap moves the displaced item there;
          rotation repositions the rotating item itself (other items stay put),
          capped to a small radius to prevent surprising jumps.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "NearestFit"
         * @param [placementMode="NearestFit"] New value for property "placementMode"
         * @returns Reference to "this" in order to allow method chaining
         */
        setPlacementMode(placementMode: PlacementMode): this;

        // property: showSwapDestination

        /**
         * Gets current value of property "showSwapDestination".
         *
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
         *
         * Default value is: false
         * @returns Value of property "showSwapDestination"
         */
        getShowSwapDestination(): boolean;

        /**
         * Sets a new value for property "showSwapDestination".
         *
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
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [showSwapDestination=false] New value for property "showSwapDestination"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowSwapDestination(showSwapDestination: boolean): this;

        // property: showGrid

        /**
         * Gets current value of property "showGrid".
         *
         * Whether to show a debug grid overlay visualizing all cell positions
         *
         * Default value is: false
         * @returns Value of property "showGrid"
         */
        getShowGrid(): boolean;

        /**
         * Sets a new value for property "showGrid".
         *
         * Whether to show a debug grid overlay visualizing all cell positions
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [showGrid=false] New value for property "showGrid"
         * @returns Reference to "this" in order to allow method chaining
         */
        setShowGrid(showGrid: boolean): this;

        // property: dragDropAutoUpdate

        /**
         * Gets current value of property "dragDropAutoUpdate".
         *
         * Whether the control auto-updates item positions after drop
         *
         * Default value is: true
         * @returns Value of property "dragDropAutoUpdate"
         */
        getDragDropAutoUpdate(): boolean;

        /**
         * Sets a new value for property "dragDropAutoUpdate".
         *
         * Whether the control auto-updates item positions after drop
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: true
         * @param [dragDropAutoUpdate=true] New value for property "dragDropAutoUpdate"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDragDropAutoUpdate(dragDropAutoUpdate: boolean): this;

        // property: dropFilter

        /**
         * Gets current value of property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Receives (draggedItem, column, row) and returns true to allow
        or false to block. When blocked, the indicator shows "blocked".
        The dropRequested event still fires for event-based handling.
         *
         * @returns Value of property "dropFilter"
         */
        getDropFilter(): Function | null;

        /**
         * Sets a new value for property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        Receives (draggedItem, column, row) and returns true to allow
        or false to block. When blocked, the indicator shows "blocked".
        The dropRequested event still fires for event-based handling.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * @param dropFilter New value for property "dropFilter"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDropFilter(dropFilter: Function | null): this;

        // aggregation: items

        /**
         * Gets content of aggregation "items".
         */
        getItems(): TablarItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: TablarItem): this;

        /**
         * Inserts a item into the aggregation "items".
         *
         * @param item The item to insert; if empty, nothing is inserted
         * @param index The "0"-based index the item should be inserted at; for
         *              a negative value of "iIndex", the item is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the item is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertItem(items: TablarItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | TablarItem): TablarItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): TablarItem[];

        /**
         * Checks for the provided "ui5.misc.util.gridvis.tablar.TablarItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: TablarItem): number;

        /**
         * Destroys all the items in the aggregation "items".
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyItems(): this;

        // association: ariaLabelledBy

        /**
         * Returns array of IDs of the elements which are the current targets of the association "ariaLabelledBy".
         */
        getAriaLabelledBy(): string[];

        /**
         * Adds some ariaLabelledBy into the association "ariaLabelledBy".
         *
         * @param ariaLabelledBy The ariaLabelledBy to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;

        /**
         * Removes an ariaLabelledBy from the association named ariaLabelledBy.
         *
         * @param ariaLabelledBy The ariaLabelledBy to be removed or its index or ID
         * @returns The removed ariaLabelledBy or "null"
         */
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;

        /**
         * Removes all the controls in the association named ariaLabelledBy.
         *
         * @returns An array of the removed elements (might be empty)
         */
        removeAllAriaLabelledBy(): string[];

        // event: press

        /**
         * Attaches event handler "fn" to the "press" event of this "Tablar".
         *
         * Fired when a grid cell is clicked/tapped.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "press" event of this "Tablar".
         *
         * Fired when a grid cell is clicked/tapped.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "press" event of this "Tablar".
         *
         * Fired when a grid cell is clicked/tapped.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachPress(fn: (event: Tablar$PressEvent) => void, listener?: object): this;

        /**
         * Fires event "press" to attached listeners.
         *
         * Fired when a grid cell is clicked/tapped.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.column] 1-based logical column
         * @param [mParameters.row] 1-based logical row
         * @param [mParameters.item] The TablarItem at this position, or null if empty
         * @param [mParameters.browserEvent] The native browser event
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        firePress(parameters?: Tablar$PressEventParameters): this;

        // event: dragStart

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "Tablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart(fn: (event: Tablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "Tablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragStart" event of this "Tablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragStart(fn: (event: Tablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fires event "dragStart" to attached listeners.
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `TablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The item being picked up
         * @param [mParameters.sourceColumn] Source 1-based column at the start of the drag
         * @param [mParameters.sourceRow] Source 1-based row at the start of the drag
         * @param [mParameters.browserEvent] The native browser event (undefined for keyboard pickup)
         *
         * @returns Whether or not to prevent the default action
         */
        fireDragStart(parameters?: Tablar$DragStartEventParameters): boolean;

        // event: dragEnd

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "Tablar".
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd(fn: (event: Tablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "Tablar".
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DragEndEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragEnd" event of this "Tablar".
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragEnd(fn: (event: Tablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Fires event "dragEnd" to attached listeners.
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The item that was being dragged
         * @param [mParameters.browserEvent] The native browser event (undefined for keyboard cancel/drop)
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDragEnd(parameters?: Tablar$DragEndEventParameters): this;

        // event: dropRequested

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "Tablar".
         *
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested(fn: (event: Tablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "Tablar".
         *
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dropRequested" event of this "Tablar".
         *
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDropRequested(fn: (event: Tablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Fires event "dropRequested" to attached listeners.
         *
         * Fired before a drop action is executed. Call preventDefault() to deny the drop.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item being dragged
         * @param [mParameters.targetColumn] Target 1-based column
         * @param [mParameters.targetRow] Target 1-based row
         * @param [mParameters.occupyingItems] Items occupying the target area
         * @param [mParameters.action] The intended action: "move", "swap", or "blocked"
         * @param [mParameters.displacedPlacements] Planned destinations for each displaced item when `action` is
        `"swap"`. Order matches `occupyingItems`. Empty for `"move"`
        and `"blocked"`. Populated for both single- and multi-item
        swaps; single-swap yields a length-1 array.
         * @param [mParameters.browserEvent] The native browser event
         *
         * @returns Whether or not to prevent the default action
         */
        fireDropRequested(parameters?: Tablar$DropRequestedEventParameters): boolean;

        // event: drop

        /**
         * Attaches event handler "fn" to the "drop" event of this "Tablar".
         *
         * Fired after a drop action has been processed (or denied).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "drop" event of this "Tablar".
         *
         * Fired after a drop action has been processed (or denied).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$DropEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "drop" event of this "Tablar".
         *
         * Fired after a drop action has been processed (or denied).
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDrop(fn: (event: Tablar$DropEvent) => void, listener?: object): this;

        /**
         * Fires event "drop" to attached listeners.
         *
         * Fired after a drop action has been processed (or denied).
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item that was dragged
         * @param [mParameters.sourceColumn] Original 1-based column before the drop
         * @param [mParameters.sourceRow] Original 1-based row before the drop
         * @param [mParameters.targetColumn] Target 1-based column
         * @param [mParameters.targetRow] Target 1-based row
         * @param [mParameters.occupyingItems] Items that occupied the target area
         * @param [mParameters.displacedPlacements] Destinations applied to each displaced item when the drop
        produced a swap. Order matches `occupyingItems`. Empty when
        the drop was a move, was blocked, or was denied by the
        consumer. Includes the single-swap case as a length-1 array.
         * @param [mParameters.result] The outcome of the drop
         * @param [mParameters.browserEvent] The native browser event
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDrop(parameters?: Tablar$DropEventParameters): this;

        // event: rotateRequested

        /**
         * Attaches event handler "fn" to the "rotateRequested" event of this "Tablar".
         *
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotateRequested(fn: (event: Tablar$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "rotateRequested" event of this "Tablar".
         *
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "Tablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "Tablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotateRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: Tablar$RotateRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "rotateRequested" event of this "Tablar".
         *
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachRotateRequested(fn: (event: Tablar$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Fires event "rotateRequested" to attached listeners.
         *
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The item being rotated
         * @param [mParameters.oldRotation] Rotation before the change
         * @param [mParameters.newRotation] Requested new rotation
         * @param [mParameters.newColumn] Target 1-based column after rotation. Equals the item's current
        column unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         * @param [mParameters.newRow] Target 1-based row after rotation. Equals the item's current
        row unless `placementMode` is `NearestFit` and the rotated
        footprint required a repositioning.
         * @param [mParameters.browserEvent] The native browser event
         *
         * @returns Whether or not to prevent the default action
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
