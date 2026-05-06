import AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import Rotation from "ui5/misc/util/gridvis/advancedtablar/Rotation";
import Event from "sap/ui/base/Event";
import { CSSSize } from "sap/ui/core/library";
import CornerShape from "ui5/misc/util/gridvis/CornerShape";
import { TextAlign } from "sap/ui/core/library";
import { cssgrid } from "sap/ui/layout/library";
import Design from "ui5/misc/util/gridvis/Design";
import SwapMode from "ui5/misc/util/gridvis/advancedtablar/SwapMode";
import PlacementMode from "ui5/misc/util/gridvis/advancedtablar/PlacementMode";
import Control from "sap/ui/core/Control";
import { PropertyBindingInfo } from "sap/ui/base/ManagedObject";
import { AggregationBindingInfo } from "sap/ui/base/ManagedObject";
import { $ControlSettings } from "sap/ui/core/Control";

declare module "./AdvancedTablar" {

    /**
     * Interface defining the settings object used in constructor calls
     */
    interface $AdvancedTablarSettings extends $ControlSettings {

        /**
         * Width of the AdvancedTablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         */
        width?: CSSSize | PropertyBindingInfo | `{${string}}`;

        /**
         * Height of the AdvancedTablar container itself. Empty by default: the container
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
         * Corner shape of the AdvancedTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        cornerShape?: CornerShape | PropertyBindingInfo | `{${string}}`;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilAdvancedTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        headerTextAlign?: TextAlign | PropertyBindingInfo | `{${string}}`;

        /**
         * Number of rows in the grid
         */
        rows?: number | PropertyBindingInfo | `{${string}}`;

        /**
         * Optional secondary label rendered below the title.
         */
        subtitle?: string | PropertyBindingInfo;

        /**
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         */
        title?: string | PropertyBindingInfo;

        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the AdvancedTablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the AdvancedTablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilAdvancedTablar { grid-template-columns: ... }`) or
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
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem AdvancedTablarItem}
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
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` and resize commits update `columnSpan` / `rowSpan` on the item.
        When `false`, the control fires `drop` / `resize` and leaves the
        write to the consumer (e.g. for server-confirmed flows).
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
         */
        dropFilter?: (Function | null) | PropertyBindingInfo | `{${string}}`;

        /**
         * /**
                     * Master switch for user-driven resize. When `false`, the corner grip is
                     * not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
                     * and the per-item
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem#getResizable resizable}
        
                     * flag has no effect. Symmetric with
        {@link #getDragDropEnabled dragDropEnabled}
        .
                     *
                     * Effective resize requires this flag, the per-item `resizable` flag, and
                     * the absence of the per-item `locked` flag. Locked beats resizable.
         */
        resizeEnabled?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        header?: Control[] | Control | AggregationBindingInfo | `{${string}}`;
        items?: AdvancedTablarItem[] | AdvancedTablarItem | AggregationBindingInfo | `{${string}}`;
        ariaLabelledBy?: Control | string | (Control | string)[];

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         */
        press?: (event: AdvancedTablar$PressEvent) => void;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        dragStart?: (event: AdvancedTablar$DragStartEvent) => void;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        dragEnd?: (event: AdvancedTablar$DragEndEvent) => void;

        /**
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         */
        dropRequested?: (event: AdvancedTablar$DropRequestedEvent) => void;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        drop?: (event: AdvancedTablar$DropEvent) => void;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        rotateRequested?: (event: AdvancedTablar$RotateRequestedEvent) => void;

        /**
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         */
        resizeRequested?: (event: AdvancedTablar$ResizeRequestedEvent) => void;

        /**
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         */
        resize?: (event: AdvancedTablar$ResizeEvent) => void;
    }

    export default interface AdvancedTablar {

        // property: width

        /**
         * Width of the AdvancedTablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         */
        getWidth(): CSSSize;

        /**
         * Width of the AdvancedTablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellWidth` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellWidth` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellWidth`.
         */
        setWidth(width: CSSSize): this;

        // property: height

        /**
         * Height of the AdvancedTablar container itself. Empty by default: the container
        auto-sizes to its grid content when `cellHeight` is a fixed unit
        (`fit-content`) or stretches to its parent when `cellHeight` is
        flexible (`1fr`, `%`). Set this to give the container an explicit
        size (any CSS size); tracks then distribute within it according to
        `cellHeight`.
         */
        getHeight(): CSSSize;

        /**
         * Height of the AdvancedTablar container itself. Empty by default: the container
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
         * Corner shape of the AdvancedTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        getCornerShape(): CornerShape;

        /**
         * Corner shape of the AdvancedTablar shell and each cell.
        `Rounded` (default) uses the theme's element border-radius so the
        control tracks the active theme automatically. `Sharp` forces zero
        border-radius for a hard-edged, industrial look.
         */
        setCornerShape(cornerShape: CornerShape): this;

        // property: headerTextAlign

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilAdvancedTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        getHeaderTextAlign(): TextAlign;

        /**
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilAdvancedTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         */
        setHeaderTextAlign(headerTextAlign: TextAlign): this;

        // property: rows

        /**
         * Number of rows in the grid
         */
        getRows(): number;

        /**
         * Number of rows in the grid
         */
        setRows(rows: number): this;

        // property: subtitle

        /**
         * Optional secondary label rendered below the title.
         */
        getSubtitle(): string;

        /**
         * Optional secondary label rendered below the title.
         */
        setSubtitle(subtitle: string): this;

        // property: title

        /**
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         */
        getTitle(): string;

        /**
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         */
        setTitle(title: string): this;

        // property: cellWidth

        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the AdvancedTablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the AdvancedTablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilAdvancedTablar { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` is already present.
         */
        getCellWidth(): cssgrid.CSSGridTrack;

        /**
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the AdvancedTablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the AdvancedTablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilAdvancedTablar { grid-template-columns: ... }`) or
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
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem AdvancedTablarItem}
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
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem AdvancedTablarItem}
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
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` and resize commits update `columnSpan` / `rowSpan` on the item.
        When `false`, the control fires `drop` / `resize` and leaves the
        write to the consumer (e.g. for server-confirmed flows).
         */
        getDragDropAutoUpdate(): boolean;

        /**
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` and resize commits update `columnSpan` / `rowSpan` on the item.
        When `false`, the control fires `drop` / `resize` and leaves the
        write to the consumer (e.g. for server-confirmed flows).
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
         */
        setDropFilter(dropFilter: Function | null): this;

        // property: resizeEnabled

        /**
         * /**
                     * Master switch for user-driven resize. When `false`, the corner grip is
                     * not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
                     * and the per-item
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem#getResizable resizable}
        
                     * flag has no effect. Symmetric with
        {@link #getDragDropEnabled dragDropEnabled}
        .
                     *
                     * Effective resize requires this flag, the per-item `resizable` flag, and
                     * the absence of the per-item `locked` flag. Locked beats resizable.
         */
        getResizeEnabled(): boolean;

        /**
         * /**
                     * Master switch for user-driven resize. When `false`, the corner grip is
                     * not rendered, the keyboard resize mode (Shift+Space) cannot be entered,
                     * and the per-item
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem#getResizable resizable}
        
                     * flag has no effect. Symmetric with
        {@link #getDragDropEnabled dragDropEnabled}
        .
                     *
                     * Effective resize requires this flag, the per-item `resizable` flag, and
                     * the absence of the per-item `locked` flag. Locked beats resizable.
         */
        setResizeEnabled(resizeEnabled: boolean): this;

        // aggregation: header

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        getHeader(): Control[];

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        addHeader(header: Control): this;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        insertHeader(header: Control, index: number): this;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        removeHeader(header: number | string | Control): Control | null;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        removeAllHeader(): Control[];

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        indexOfHeader(header: Control): number;

        /**
         * Custom header content. When non-empty, overrides the default
        header rendering driven by `title` / `subtitle` /
        `headerTextAlign`. Drop a `Title` element with your own
        `textAlign` here for one-off styling, or any combination of
        controls for richer header content (status badges, icons, etc.).
        
        For toolbars or buttons in the header chrome, prefer wrapping
        the AdvancedTablar in a `sap.m.Panel` and using its
        `headerToolbar` aggregation rather than filling this slot with
        a Toolbar.
        
        Accessibility contract: at least one child of this aggregation
        must contribute to the accessible name (visible text, `tooltip`,
        `alt`, `aria-label`), because the shell's `role=region`
        landmark is labelled via `aria-labelledby` pointing at this
        block. Filling the aggregation with label-less controls (e.g.
        a decorative icon) results in an unnamed region, which
        screen readers typically drop from the landmarks list.
         */
        destroyHeader(): this;

        // aggregation: items
        getItems(): AdvancedTablarItem[];
        addItem(items: AdvancedTablarItem): this;
        insertItem(items: AdvancedTablarItem, index: number): this;
        removeItem(items: number | string | AdvancedTablarItem): AdvancedTablarItem | null;
        removeAllItems(): AdvancedTablarItem[];
        indexOfItem(items: AdvancedTablarItem): number;
        destroyItems(): this;

        // association: ariaLabelledBy
        getAriaLabelledBy(): string[];
        addAriaLabelledBy(ariaLabelledBy: string | Control): this;
        removeAriaLabelledBy(ariaLabelledBy: number | string | Control): string;
        removeAllAriaLabelledBy(): string[];

        // event: press

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         */
        attachPress(fn: (event: AdvancedTablar$PressEvent) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         */
        detachPress(fn: (event: AdvancedTablar$PressEvent) => void, listener?: object): this;

        /**
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         */
        firePress(parameters?: AdvancedTablar$PressEventParameters): this;

        // event: dragStart

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        attachDragStart(fn: (event: AdvancedTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        detachDragStart(fn: (event: AdvancedTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         */
        fireDragStart(parameters?: AdvancedTablar$DragStartEventParameters): boolean;

        // event: dragEnd

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        attachDragEnd(fn: (event: AdvancedTablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DragEndEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        detachDragEnd(fn: (event: AdvancedTablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         */
        fireDragEnd(parameters?: AdvancedTablar$DragEndEventParameters): this;

        // event: dropRequested

        /**
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         */
        attachDropRequested(fn: (event: AdvancedTablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         */
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         */
        detachDropRequested(fn: (event: AdvancedTablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         */
        fireDropRequested(parameters?: AdvancedTablar$DropRequestedEventParameters): boolean;

        // event: drop

        /**
         * Fired after a drop action has been processed (or denied).
         */
        attachDrop(fn: (event: AdvancedTablar$DropEvent) => void, listener?: object): this;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DropEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        detachDrop(fn: (event: AdvancedTablar$DropEvent) => void, listener?: object): this;

        /**
         * Fired after a drop action has been processed (or denied).
         */
        fireDrop(parameters?: AdvancedTablar$DropEventParameters): this;

        // event: rotateRequested

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        attachRotateRequested(fn: (event: AdvancedTablar$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        attachRotateRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$RotateRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        detachRotateRequested(fn: (event: AdvancedTablar$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         */
        fireRotateRequested(parameters?: AdvancedTablar$RotateRequestedEventParameters): boolean;

        // event: resizeRequested

        /**
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         */
        attachResizeRequested(fn: (event: AdvancedTablar$ResizeRequestedEvent) => void, listener?: object): this;

        /**
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         */
        attachResizeRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$ResizeRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         */
        detachResizeRequested(fn: (event: AdvancedTablar$ResizeRequestedEvent) => void, listener?: object): this;

        /**
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         */
        fireResizeRequested(parameters?: AdvancedTablar$ResizeRequestedEventParameters): boolean;

        // event: resize

        /**
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         */
        attachResize(fn: (event: AdvancedTablar$ResizeEvent) => void, listener?: object): this;

        /**
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         */
        attachResize<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$ResizeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         */
        detachResize(fn: (event: AdvancedTablar$ResizeEvent) => void, listener?: object): this;

        /**
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         */
        fireResize(parameters?: AdvancedTablar$ResizeEventParameters): this;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'press' event.
     * Fired when a grid cell is clicked or tapped. When the click lands
    on an item (including spanning or rotated items), `column` and
    `row` report the item's logical anchor (`item.getColumn()` /
    `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
    empty-cell hits, `item` is omitted (the parameter is `undefined`)
    and `column` / `row` are the pixel-mapped logical coordinates of
    the clicked cell.
     */
    export interface AdvancedTablar$PressEventParameters {

        /**
         * 1-based logical column. Equals `item.getColumn()` when an item was hit.
         */
        column?: number;

        /**
         * 1-based logical row. Equals `item.getRow()` when an item was hit.
         */
        row?: number;

        /**
         * The AdvancedTablarItem at this position, or `undefined` for empty-cell hits.
         */
        item?: AdvancedTablarItem;

        /**
         * The native browser event
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
    than filtering in this handler; `locked` also covers swap-target and
    multi-item displacement cases that event-level filtering cannot express.
     */
    export interface AdvancedTablar$DragStartEventParameters {

        /**
         * The item being picked up
         */
        draggedItem?: AdvancedTablarItem;

        /**
         * Source 1-based column at the start of the drag
         */
        sourceColumn?: number;

        /**
         * Source 1-based row at the start of the drag
         */
        sourceRow?: number;

        /**
         * The native event that originated this action. `DragEvent`
        for mouse drag-start, `KeyboardEvent` for keyboard pickup
        (Space), `undefined` for implicit-cancel paths (focusout,
        dimension setters). Consumers narrowing on type should use
        `instanceof`.
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'dragEnd' event.
     * Fired when a drag operation ends, whether it completed in a drop
    or was cancelled. Symmetric counterpart to `dragStart`. Useful
    for cleaning up visual state (highlights, dimmed zones) the
    consumer set up on `dragStart`.
     */
    export interface AdvancedTablar$DragEndEventParameters {

        /**
         * The item that was being dragged
         */
        draggedItem?: AdvancedTablarItem;

        /**
         * The native event that ended the drag. `DragEvent` for mouse,
        `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
        `undefined` for implicit-cancel paths.
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'dropRequested' event.
     * Fired before a drop action is executed. Call `preventDefault()`
    to deny the drop.
    
    `preventDefault()` must be called synchronously inside the
    handler. UI5's event system evaluates the prevent-default flag
    the moment the handler returns, so calling `preventDefault()`
    after `await` (or from a `setTimeout`) commits the drop
    regardless. Resolve any async permission check before firing
    the drop, or veto via `dropFilter` (which runs earlier in the
    drag-over loop).
     */
    export interface AdvancedTablar$DropRequestedEventParameters {

        /**
         * The item being dragged
         */
        draggedItem?: AdvancedTablarItem;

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
        occupyingItems?: AdvancedTablarItem[];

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
         * The native event that originated this action. `DragEvent`
        for mouse drop, `KeyboardEvent` for keyboard drop (Space).
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'drop' event.
     * Fired after a drop action has been processed (or denied).
     */
    export interface AdvancedTablar$DropEventParameters {

        /**
         * The item that was dragged
         */
        draggedItem?: AdvancedTablarItem;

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
        occupyingItems?: AdvancedTablarItem[];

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
         * The native event that originated this action. `DragEvent`
        for mouse drop, `KeyboardEvent` for keyboard drop (Space).
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'rotateRequested' event.
     * Fired when an item rotation is requested. Call preventDefault() to deny.
     */
    export interface AdvancedTablar$RotateRequestedEventParameters {

        /**
         * The item being rotated
         */
        item?: AdvancedTablarItem;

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
         * The native event that originated this rotation. `KeyboardEvent`
        for keyboard rotation (R); pointer event for mouse-driven
        rotations.
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'resizeRequested' event.
     * Fired before a resize is committed. Call `preventDefault()` to deny.
    
    Only fires for valid commits: blocked footprints (collisions with
    existing items, locked items, or the grid edge) abort at the indicator
    stage and never reach this event.
    
    `preventDefault()` must be called synchronously inside the handler.
    UI5 evaluates the prevent-default flag the moment the handler returns;
    calling `preventDefault()` after `await` (or from a `setTimeout`)
    commits the resize regardless. Resolve any async permission check
    before the gesture commits, or gate via `resizable` / `locked`.
     */
    export interface AdvancedTablar$ResizeRequestedEventParameters {

        /**
         * The item being resized
         */
        item?: AdvancedTablarItem;

        /**
         * Old column span before commit
         */
        oldColumnSpan?: number;

        /**
         * Old row span before commit
         */
        oldRowSpan?: number;

        /**
         * Proposed new column span
         */
        newColumnSpan?: number;

        /**
         * Proposed new row span
         */
        newRowSpan?: number;

        /**
         * The native event that originated this commit. Pointer event
        for mouse commits, `KeyboardEvent` for keyboard commits.
         */
        browserEvent?: object;
    }

    /**
     * Interface describing the parameters of AdvancedTablar's 'resize' event.
     * /**
                 * Fired after a resize has been processed (either auto-applied by the
                 * control, or left to the consumer when
    {@link #getDragDropAutoUpdate}
    
                 * is `false`). Does not fire when `resizeRequested` was prevented or
                 * the gesture was blocked.
     */
    export interface AdvancedTablar$ResizeEventParameters {

        /**
         * The resized item
         */
        item?: AdvancedTablarItem;

        /**
         * Column span before the resize
         */
        oldColumnSpan?: number;

        /**
         * Row span before the resize
         */
        oldRowSpan?: number;

        /**
         * /** New column span (already applied on the item when
        {@link #getDragDropAutoUpdate}
         is `true`)
         */
        newColumnSpan?: number;

        /**
         * /** New row span (already applied on the item when
        {@link #getDragDropAutoUpdate}
         is `true`)
         */
        newRowSpan?: number;

        /**
         * The native event that originated this commit. Pointer event
        for mouse commits, `KeyboardEvent` for keyboard commits.
         */
        browserEvent?: object;
    }

    /**
     * Type describing the AdvancedTablar's 'press' event.
     * Fired when a grid cell is clicked or tapped. When the click lands
    on an item (including spanning or rotated items), `column` and
    `row` report the item's logical anchor (`item.getColumn()` /
    `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
    empty-cell hits, `item` is omitted (the parameter is `undefined`)
    and `column` / `row` are the pixel-mapped logical coordinates of
    the clicked cell.
     */
    export type AdvancedTablar$PressEvent = Event<AdvancedTablar$PressEventParameters>;

    /**
     * Type describing the AdvancedTablar's 'dragStart' event.
     * Fired when a drag operation begins (mouse drag-start or keyboard
    pickup via Space). Call `preventDefault()` to block the drag from
    starting at all. Useful for per-item or per-condition gating
    (e.g. read-only items, locked model state) where letting the user
    begin a drag and then rejecting at drop time would feel late.
    
    Not fired for items whose `locked` property is `true`. Use the `locked`
    property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
    than filtering in this handler; `locked` also covers swap-target and
    multi-item displacement cases that event-level filtering cannot express.
     */
    export type AdvancedTablar$DragStartEvent = Event<AdvancedTablar$DragStartEventParameters>;

    /**
     * Type describing the AdvancedTablar's 'dragEnd' event.
     * Fired when a drag operation ends, whether it completed in a drop
    or was cancelled. Symmetric counterpart to `dragStart`. Useful
    for cleaning up visual state (highlights, dimmed zones) the
    consumer set up on `dragStart`.
     */
    export type AdvancedTablar$DragEndEvent = Event<AdvancedTablar$DragEndEventParameters>;

    /**
     * Type describing the AdvancedTablar's 'dropRequested' event.
     * Fired before a drop action is executed. Call `preventDefault()`
    to deny the drop.
    
    `preventDefault()` must be called synchronously inside the
    handler. UI5's event system evaluates the prevent-default flag
    the moment the handler returns, so calling `preventDefault()`
    after `await` (or from a `setTimeout`) commits the drop
    regardless. Resolve any async permission check before firing
    the drop, or veto via `dropFilter` (which runs earlier in the
    drag-over loop).
     */
    export type AdvancedTablar$DropRequestedEvent = Event<AdvancedTablar$DropRequestedEventParameters>;

    /**
     * Type describing the AdvancedTablar's 'drop' event.
     * Fired after a drop action has been processed (or denied).
     */
    export type AdvancedTablar$DropEvent = Event<AdvancedTablar$DropEventParameters>;

    /**
     * Type describing the AdvancedTablar's 'rotateRequested' event.
     * Fired when an item rotation is requested. Call preventDefault() to deny.
     */
    export type AdvancedTablar$RotateRequestedEvent = Event<AdvancedTablar$RotateRequestedEventParameters>;

    /**
     * Type describing the AdvancedTablar's 'resizeRequested' event.
     * Fired before a resize is committed. Call `preventDefault()` to deny.
    
    Only fires for valid commits: blocked footprints (collisions with
    existing items, locked items, or the grid edge) abort at the indicator
    stage and never reach this event.
    
    `preventDefault()` must be called synchronously inside the handler.
    UI5 evaluates the prevent-default flag the moment the handler returns;
    calling `preventDefault()` after `await` (or from a `setTimeout`)
    commits the resize regardless. Resolve any async permission check
    before the gesture commits, or gate via `resizable` / `locked`.
     */
    export type AdvancedTablar$ResizeRequestedEvent = Event<AdvancedTablar$ResizeRequestedEventParameters>;

    /**
     * Type describing the AdvancedTablar's 'resize' event.
     * /**
                 * Fired after a resize has been processed (either auto-applied by the
                 * control, or left to the consumer when
    {@link #getDragDropAutoUpdate}
    
                 * is `false`). Does not fire when `resizeRequested` was prevented or
                 * the gesture was blocked.
     */
    export type AdvancedTablar$ResizeEvent = Event<AdvancedTablar$ResizeEventParameters>;
}
