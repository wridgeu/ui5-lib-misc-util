import AdvancedTablarItem from "ui5/misc/util/gridvis/advancedtablar/AdvancedTablarItem";
import DropAction from "ui5/misc/util/gridvis/DropAction";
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
         * Domain key of the root frame, which is this tablar's own
        identity in the consumer's model. Reported as
        `targetParentKey` / `sourceParentKey` for root-frame drops,
        so a commit can name its destination without the key being
        plumbed out of band. An item whose `stackParentKey` names
        this value resolves to the root frame.
         */
        key?: string | PropertyBindingInfo;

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
        wrap when `minmax` or `fit-content` is already present.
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
         * Whether drag-and-drop is enabled. Flipping this to `false`
        mid-drag aborts a running mouse drag without firing `dragEnd`;
        keyboard drags are cancelled and do fire it.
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
        
        Two-way bindings receive the position write synchronously on drop.
        Server-confirmed flows should set this to `false` and commit from the
        `drop` event (or use `dropRequested.preventDefault()` to veto). See
        the demo-app README's data-binding hazards section.
         */
        dragDropAutoUpdate?: boolean | PropertyBindingInfo | `{${string}}`;

        /**
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature:
        `(draggedItem, column, row, occupyingItems, displacedPlacements) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". For mouse drops the dropRequested
        event still fires with `action: "blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is on
        the table. `displacedPlacements` mirrors the `dropRequested`
        event payload: planned destinations for each displaced item
        when the resolved action is a swap, empty otherwise.
        
        `column` and `row` are relative to the *destination frame*,
        which with stacking enabled is not always the root grid: a
        drop into a container's inner grid reports that container's
        inner coordinates, so an inner `(2,1)` and a root `(2,1)` are
        indistinguishable here. The filter is not told which frame it
        is looking at, so a rule that depends on one (an edge-column
        ban, a depth cap) belongs in `dropRequested`, whose payload
        carries `targetParent` and `targetParentKey`.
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
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, stack, and unstack actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"move"`, `"swap"`,
        `"stack"`, `"unstack"`, or `"blocked"`.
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

        // property: key

        /**
         * Gets current value of property "key".
         *
         * Domain key of the root frame, which is this tablar's own
        identity in the consumer's model. Reported as
        `targetParentKey` / `sourceParentKey` for root-frame drops,
        so a commit can name its destination without the key being
        plumbed out of band. An item whose `stackParentKey` names
        this value resolves to the root frame.
         *
         * Default value is: ""
         * @returns Value of property "key"
         */
        getKey(): string;

        /**
         * Sets a new value for property "key".
         *
         * Domain key of the root frame, which is this tablar's own
        identity in the consumer's model. Reported as
        `targetParentKey` / `sourceParentKey` for root-frame drops,
        so a commit can name its destination without the key being
        plumbed out of band. An item whose `stackParentKey` names
        this value resolves to the root frame.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [key=""] New value for property "key"
         * @returns Reference to "this" in order to allow method chaining
         */
        setKey(key: string): this;

        // property: width

        /**
         * Gets current value of property "width".
         *
         * Width of the AdvancedTablar container itself. Empty by default: the container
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
         * Width of the AdvancedTablar container itself. Empty by default: the container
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
         * Height of the AdvancedTablar container itself. Empty by default: the container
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
         * Height of the AdvancedTablar container itself. Empty by default: the container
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
         * Corner shape of the AdvancedTablar shell and each cell.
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
         * Corner shape of the AdvancedTablar shell and each cell.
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

        // property: headerTextAlign

        /**
         * Gets current value of property "headerTextAlign".
         *
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilAdvancedTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         *
         * Default value is: "Begin"
         * @returns Value of property "headerTextAlign"
         */
        getHeaderTextAlign(): TextAlign;

        /**
         * Sets a new value for property "headerTextAlign".
         *
         * Alignment of the header text when the property-based header path is active
        (i.e. when `title` is set and the `header` aggregation is empty).
        Maps to the `text-align` value applied inline on the header element via
        the `--ui5MiscUtilAdvancedTablar-headerAlign` CSS custom property.
        Has no effect when the `header` aggregation is filled; consumer controls
        manage their own alignment in that case.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: "Begin"
         * @param [headerTextAlign="Begin"] New value for property "headerTextAlign"
         * @returns Reference to "this" in order to allow method chaining
         */
        setHeaderTextAlign(headerTextAlign: TextAlign): this;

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

        // property: subtitle

        /**
         * Gets current value of property "subtitle".
         *
         * Optional secondary label rendered below the title.
         *
         * Default value is: ""
         * @returns Value of property "subtitle"
         */
        getSubtitle(): string;

        /**
         * Sets a new value for property "subtitle".
         *
         * Optional secondary label rendered below the title.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [subtitle=""] New value for property "subtitle"
         * @returns Reference to "this" in order to allow method chaining
         */
        setSubtitle(subtitle: string): this;

        // property: title

        /**
         * Gets current value of property "title".
         *
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         *
         * Default value is: ""
         * @returns Value of property "title"
         */
        getTitle(): string;

        /**
         * Sets a new value for property "title".
         *
         * Primary label rendered in the header above the shell. Typically the handling-unit identifier in EWM scenarios.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: ""
         * @param [title=""] New value for property "title"
         * @returns Reference to "this" in order to allow method chaining
         */
        setTitle(title: string): this;

        // property: cellWidth

        /**
         * Gets current value of property "cellWidth".
         *
         * Width of each grid cell (any CSS grid track size, e.g. `"1fr"`, `"auto"`,
        `"5rem"`). Interpreted as a *maximum* per track: the renderer wraps the
        value in `minmax(0, …)` so when the container is smaller than the
        intrinsic grid size, tracks shrink proportionally instead of
        overflowing. This keeps the visual inside the AdvancedTablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the AdvancedTablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilAdvancedTablar { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` or `fit-content` is already present.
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
        overflowing. This keeps the visual inside the AdvancedTablar's own bounds.
        If you need strict fixed widths that overflow a narrow container,
        override the grid-template on the AdvancedTablar root with higher-specificity
        CSS (`.myClass.ui5MiscUtilAdvancedTablar { grid-template-columns: ... }`) or
        pass an already-`minmax()`-wrapped value; the renderer skips its
        wrap when `minmax` or `fit-content` is already present.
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
         * Whether drag-and-drop is enabled. Flipping this to `false`
        mid-drag aborts a running mouse drag without firing `dragEnd`;
        keyboard drags are cancelled and do fire it.
         *
         * Default value is: false
         * @returns Value of property "dragDropEnabled"
         */
        getDragDropEnabled(): boolean;

        /**
         * Sets a new value for property "dragDropEnabled".
         *
         * Whether drag-and-drop is enabled. Flipping this to `false`
        mid-drag aborts a running mouse drag without firing `dragEnd`;
        keyboard drags are cancelled and do fire it.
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
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem AdvancedTablarItem}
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
        {@link ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem AdvancedTablarItem}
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
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` and resize commits update `columnSpan` / `rowSpan` on the item.
        When `false`, the control fires `drop` / `resize` and leaves the
        write to the consumer (e.g. for server-confirmed flows).
        
        Two-way bindings receive the position write synchronously on drop.
        Server-confirmed flows should set this to `false` and commit from the
        `drop` event (or use `dropRequested.preventDefault()` to veto). See
        the demo-app README's data-binding hazards section.
         *
         * Default value is: true
         * @returns Value of property "dragDropAutoUpdate"
         */
        getDragDropAutoUpdate(): boolean;

        /**
         * Sets a new value for property "dragDropAutoUpdate".
         *
         * Whether the control writes item state automatically after a successful
        gesture commit. When `true` (default), drop commits update `column` /
        `row` and resize commits update `columnSpan` / `rowSpan` on the item.
        When `false`, the control fires `drop` / `resize` and leaves the
        write to the consumer (e.g. for server-confirmed flows).
        
        Two-way bindings receive the position write synchronously on drop.
        Server-confirmed flows should set this to `false` and commit from the
        `drop` event (or use `dropRequested.preventDefault()` to veto). See
        the demo-app README's data-binding hazards section.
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
        
        Signature:
        `(draggedItem, column, row, occupyingItems, displacedPlacements) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". For mouse drops the dropRequested
        event still fires with `action: "blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is on
        the table. `displacedPlacements` mirrors the `dropRequested`
        event payload: planned destinations for each displaced item
        when the resolved action is a swap, empty otherwise.
        
        `column` and `row` are relative to the *destination frame*,
        which with stacking enabled is not always the root grid: a
        drop into a container's inner grid reports that container's
        inner coordinates, so an inner `(2,1)` and a root `(2,1)` are
        indistinguishable here. The filter is not told which frame it
        is looking at, so a rule that depends on one (an edge-column
        ban, a depth cap) belongs in `dropRequested`, whose payload
        carries `targetParent` and `targetParentKey`.
         *
         * @returns Value of property "dropFilter"
         */
        getDropFilter(): Function | null;

        /**
         * Sets a new value for property "dropFilter".
         *
         * Predicate that restricts which grid positions accept a drop.
        Called during drag indicator movement and before drop execution.
        
        Signature:
        `(draggedItem, column, row, occupyingItems, displacedPlacements) => boolean`.
        Returns true to allow or false to block. When blocked, the
        indicator shows "blocked". For mouse drops the dropRequested
        event still fires with `action: "blocked"`; a blocked keyboard
        drop only announces and keeps the drag active.
        
        `occupyingItems` lists the items already inside the drop
        footprint; empty for a plain move, populated when a swap is on
        the table. `displacedPlacements` mirrors the `dropRequested`
        event payload: planned destinations for each displaced item
        when the resolved action is a swap, empty otherwise.
        
        `column` and `row` are relative to the *destination frame*,
        which with stacking enabled is not always the root grid: a
        drop into a container's inner grid reports that container's
        inner coordinates, so an inner `(2,1)` and a root `(2,1)` are
        indistinguishable here. The filter is not told which frame it
        is looking at, so a rule that depends on one (an edge-column
        ban, a depth cap) belongs in `dropRequested`, whose payload
        carries `targetParent` and `targetParentKey`.
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * @param dropFilter New value for property "dropFilter"
         * @returns Reference to "this" in order to allow method chaining
         */
        setDropFilter(dropFilter: Function | null): this;

        // property: resizeEnabled

        /**
         * Gets current value of property "resizeEnabled".
         *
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
         *
         * Default value is: false
         * @returns Value of property "resizeEnabled"
         */
        getResizeEnabled(): boolean;

        /**
         * Sets a new value for property "resizeEnabled".
         *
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
         *
         * When called with a value of "null" or "undefined", the default value of the property will be restored.
         *
         * Default value is: false
         * @param [resizeEnabled=false] New value for property "resizeEnabled"
         * @returns Reference to "this" in order to allow method chaining
         */
        setResizeEnabled(resizeEnabled: boolean): this;

        // aggregation: header

        /**
         * Gets content of aggregation "header".
         *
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
         * Adds some header to the aggregation "header".
         *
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
         *
         * @param header The header to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addHeader(header: Control): this;

        /**
         * Inserts a header into the aggregation "header".
         *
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
         *
         * @param header The header to insert; if empty, nothing is inserted
         * @param index The "0"-based index the header should be inserted at; for
         *              a negative value of "iIndex", the header is inserted at position 0; for a value
         *              greater than the current size of the aggregation, the header is inserted at
         *              the last position
         * @returns Reference to "this" in order to allow method chaining
         */
        insertHeader(header: Control, index: number): this;

        /**
         * Removes a header from the aggregation "header".
         *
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
         *
         * @param header The header to remove or its index or id
         * @returns The removed header or "null"
         */
        removeHeader(header: number | string | Control): Control | null;

        /**
         * Removes all the controls from the aggregation "header".
         * Additionally, it unregisters them from the hosting UIArea.
         *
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
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllHeader(): Control[];

        /**
         * Checks for the provided "sap.ui.core.Control" in the aggregation "header".
         * and returns its index if found or -1 otherwise.
         *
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
         *
         * @param header The header whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfHeader(header: Control): number;

        /**
         * Destroys all the header in the aggregation "header".
         *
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
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        destroyHeader(): this;

        // aggregation: items

        /**
         * Gets content of aggregation "items".
         */
        getItems(): AdvancedTablarItem[];

        /**
         * Adds some item to the aggregation "items".
         *
         * @param item The item to add; if empty, nothing is inserted
         * @returns Reference to "this" in order to allow method chaining
         */
        addItem(items: AdvancedTablarItem): this;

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
        insertItem(items: AdvancedTablarItem, index: number): this;

        /**
         * Removes a item from the aggregation "items".
         *
         * @param item The item to remove or its index or id
         * @returns The removed item or "null"
         */
        removeItem(items: number | string | AdvancedTablarItem): AdvancedTablarItem | null;

        /**
         * Removes all the controls from the aggregation "items".
         * Additionally, it unregisters them from the hosting UIArea.
         *
         * @returns  An array of the removed elements (might be empty)
         */
        removeAllItems(): AdvancedTablarItem[];

        /**
         * Checks for the provided "ui5.misc.util.gridvis.advancedtablar.AdvancedTablarItem" in the aggregation "items".
         * and returns its index if found or -1 otherwise.
         *
         * @param item The item whose index is looked for
         * @returns The index of the provided control in the aggregation if found, or -1 otherwise
         */
        indexOfItem(items: AdvancedTablarItem): number;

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
         * Attaches event handler "fn" to the "press" event of this "AdvancedTablar".
         *
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress(fn: (event: AdvancedTablar$PressEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "press" event of this "AdvancedTablar".
         *
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachPress<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$PressEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "press" event of this "AdvancedTablar".
         *
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachPress(fn: (event: AdvancedTablar$PressEvent) => void, listener?: object): this;

        /**
         * Fires event "press" to attached listeners.
         *
         * Fired when a grid cell is clicked or tapped. When the click lands
        on an item (including spanning or rotated items), `column` and
        `row` report the item's logical anchor (`item.getColumn()` /
        `item.getRow()`), matching `sap.m.List#itemPress` semantics. For
        empty-cell hits, `item` is omitted (the parameter is `undefined`)
        and `column` / `row` are the pixel-mapped logical coordinates of
        the clicked cell.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.column] 1-based logical column. Equals `item.getColumn()` when an item was hit.
         * @param [mParameters.row] 1-based logical row. Equals `item.getRow()` when an item was hit.
         * @param [mParameters.item] The AdvancedTablarItem at this position, or `undefined` for empty-cell hits.
         * @param [mParameters.browserEvent] The native browser event
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        firePress(parameters?: AdvancedTablar$PressEventParameters): this;

        // event: dragStart

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "AdvancedTablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart(fn: (event: AdvancedTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragStart" event of this "AdvancedTablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragStart<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DragStartEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragStart" event of this "AdvancedTablar".
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDragStart(fn: (event: AdvancedTablar$DragStartEvent) => void, listener?: object): this;

        /**
         * Fires event "dragStart" to attached listeners.
         *
         * Fired when a drag operation begins (mouse drag-start or keyboard
        pickup via Space). Call `preventDefault()` to block the drag from
        starting at all. Useful for per-item or per-condition gating
        (e.g. read-only items, locked model state) where letting the user
        begin a drag and then rejecting at drop time would feel late.
        
        Not fired for items whose `locked` property is `true`. Use the `locked`
        property (bindable on `AdvancedTablarItem`) for per-item lock semantics rather
        than filtering in this handler; `locked` also covers swap-target and
        multi-item displacement cases that event-level filtering cannot express.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item being picked up
         * @param [mParameters.sourceColumn] Source 1-based column at the start of the drag
         * @param [mParameters.sourceRow] Source 1-based row at the start of the drag
         * @param [mParameters.browserEvent] The native event that originated this action. `DragEvent`
        for mouse drag-start, `KeyboardEvent` for keyboard pickup
        (Space), `undefined` for implicit-cancel paths (focusout,
        dimension setters). Consumers narrowing on type should use
        `instanceof`.
         *
         * @returns Whether or not to prevent the default action
         */
        fireDragStart(parameters?: AdvancedTablar$DragStartEventParameters): boolean;

        // event: dragEnd

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "AdvancedTablar".
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd(fn: (event: AdvancedTablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dragEnd" event of this "AdvancedTablar".
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDragEnd<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DragEndEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dragEnd" event of this "AdvancedTablar".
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
        detachDragEnd(fn: (event: AdvancedTablar$DragEndEvent) => void, listener?: object): this;

        /**
         * Fires event "dragEnd" to attached listeners.
         *
         * Fired when a drag operation ends, whether it completed in a drop
        or was cancelled. Symmetric counterpart to `dragStart`. Useful
        for cleaning up visual state (highlights, dimmed zones) the
        consumer set up on `dragStart`.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item that was being dragged
         * @param [mParameters.browserEvent] The native event that ended the drag. `DragEvent` for mouse,
        `KeyboardEvent` for keyboard drop (Space) or cancel (Escape),
        `undefined` for implicit-cancel paths.
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDragEnd(parameters?: AdvancedTablar$DragEndEventParameters): this;

        // event: dropRequested

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "AdvancedTablar".
         *
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested(fn: (event: AdvancedTablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "dropRequested" event of this "AdvancedTablar".
         *
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDropRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DropRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "dropRequested" event of this "AdvancedTablar".
         *
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDropRequested(fn: (event: AdvancedTablar$DropRequestedEvent) => void, listener?: object): this;

        /**
         * Fires event "dropRequested" to attached listeners.
         *
         * Fired before a drop action is executed. Call `preventDefault()`
        to deny the drop.
        
        `preventDefault()` must be called synchronously inside the
        handler. UI5's event system evaluates the prevent-default flag
        the moment the handler returns, so calling `preventDefault()`
        after `await` (or from a `setTimeout`) commits the drop
        regardless. Resolve any async permission check before firing
        the drop, or veto via `dropFilter` (which runs earlier in the
        drag-over loop).
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item being dragged
         * @param [mParameters.targetParent] The destination frame's container item, or `undefined`
        for the root tablar's frame. UI5 metadata cannot express
        the absent case, so it is reported as `undefined` rather
        than `null`. `targetColumn` / `targetRow` are interpreted
        in this frame's coordinate space.
         * @param [mParameters.targetParentKey] Domain key of the destination frame: the container
        item's `key` for an inner frame, the tablar's own
        `key` for the root frame. Unlike `targetParent` this
        survives a model refresh that recreated the item
        instances, so it is what an asynchronous commit
        should carry.
         * @param [mParameters.targetColumn] Target 1-based column in the destination frame.
         * @param [mParameters.targetRow] Target 1-based row in the destination frame.
         * @param [mParameters.occupyingItems] Items occupying the target area within the destination frame.
         * @param [mParameters.action] The action the drop resolved to.
        
        - `"move"`: within-frame move, no occupancy collision.
        - `"swap"`: within-frame swap with an occupant.
        - `"stack"`: cross-frame drop into a different container's inner grid.
        - `"unstack"`: cross-frame drop back into the root frame.
        - `"blocked"`: no commit (atomic target, cycle, dropFilter veto, or unresolved swap).
         * @param [mParameters.displacedPlacements] Planned destinations for each displaced item when `action`
        is `"swap"`, or a `"stack"` / `"unstack"` onto a taken cell
        that resolved as an exchange. Order matches
        `occupyingItems`. Empty otherwise.
         * @param [mParameters.browserEvent] The native event that originated this action. `DragEvent`
        for mouse drop, `KeyboardEvent` for keyboard drop (Space).
         *
         * @returns Whether or not to prevent the default action
         */
        fireDropRequested(parameters?: AdvancedTablar$DropRequestedEventParameters): boolean;

        // event: drop

        /**
         * Attaches event handler "fn" to the "drop" event of this "AdvancedTablar".
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, stack, and unstack actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"move"`, `"swap"`,
        `"stack"`, `"unstack"`, or `"blocked"`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop(fn: (event: AdvancedTablar$DropEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "drop" event of this "AdvancedTablar".
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, stack, and unstack actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"move"`, `"swap"`,
        `"stack"`, `"unstack"`, or `"blocked"`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachDrop<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$DropEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "drop" event of this "AdvancedTablar".
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, stack, and unstack actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"move"`, `"swap"`,
        `"stack"`, `"unstack"`, or `"blocked"`.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachDrop(fn: (event: AdvancedTablar$DropEvent) => void, listener?: object): this;

        /**
         * Fires event "drop" to attached listeners.
         *
         * Fired after a drop action has been processed (or denied). The
        `result` payload reports `success: true` for committed move,
        swap, stack, and unstack actions; `success: false` for blocked
        actions and consumer denials. The drop's intended action mirrors
        the preceding `dropRequested` payload: `"move"`, `"swap"`,
        `"stack"`, `"unstack"`, or `"blocked"`.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.draggedItem] The item that was dragged
         * @param [mParameters.sourceParent] The frame the dragged item came from, or `undefined` if
        it was at root level before the drop. UI5 metadata cannot
        express the absent case, so it is reported as `undefined`
        rather than `null`.
         * @param [mParameters.sourceParentKey] Domain key of the frame the item came from, under the
        same contract as `targetParentKey`.
         * @param [mParameters.sourceColumn] Original 1-based column in `sourceParent`'s frame (or root).
         * @param [mParameters.sourceRow] Original 1-based row in `sourceParent`'s frame (or root).
         * @param [mParameters.targetParent] The destination frame's container item, or `undefined`
        for the root tablar's frame.
         * @param [mParameters.targetParentKey] Domain key of the destination frame: the container
        item's `key` for an inner frame, the tablar's own
        `key` for the root frame. Unlike `targetParent` this
        survives a model refresh that recreated the item
        instances, so it is what an asynchronous commit
        should carry.
         * @param [mParameters.targetColumn] Target 1-based column in the destination frame.
         * @param [mParameters.targetRow] Target 1-based row in the destination frame.
         * @param [mParameters.occupyingItems] Items that occupied the target area within the destination frame.
         * @param [mParameters.displacedPlacements] Destinations applied to each displaced item when the drop
        produced a swap or a cross-frame exchange. Order matches
        `occupyingItems`. Empty otherwise.
         * @param [mParameters.action] The outcome of the resolution. Mirrors the value passed
        in `dropRequested`.
         * @param [mParameters.result] The outcome of the drop
         * @param [mParameters.browserEvent] The native event that originated this action. `DragEvent`
        for mouse drop, `KeyboardEvent` for keyboard drop (Space).
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        fireDrop(parameters?: AdvancedTablar$DropEventParameters): this;

        // event: rotateRequested

        /**
         * Attaches event handler "fn" to the "rotateRequested" event of this "AdvancedTablar".
         *
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotateRequested(fn: (event: AdvancedTablar$RotateRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "rotateRequested" event of this "AdvancedTablar".
         *
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachRotateRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$RotateRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "rotateRequested" event of this "AdvancedTablar".
         *
         * Fired when an item rotation is requested. Call preventDefault() to deny.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachRotateRequested(fn: (event: AdvancedTablar$RotateRequestedEvent) => void, listener?: object): this;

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
         * @param [mParameters.browserEvent] The native event that originated this rotation. `KeyboardEvent`
        for keyboard rotation (R); pointer event for mouse-driven
        rotations.
         *
         * @returns Whether or not to prevent the default action
         */
        fireRotateRequested(parameters?: AdvancedTablar$RotateRequestedEventParameters): boolean;

        // event: resizeRequested

        /**
         * Attaches event handler "fn" to the "resizeRequested" event of this "AdvancedTablar".
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResizeRequested(fn: (event: AdvancedTablar$ResizeRequestedEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "resizeRequested" event of this "AdvancedTablar".
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResizeRequested<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$ResizeRequestedEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "resizeRequested" event of this "AdvancedTablar".
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachResizeRequested(fn: (event: AdvancedTablar$ResizeRequestedEvent) => void, listener?: object): this;

        /**
         * Fires event "resizeRequested" to attached listeners.
         *
         * Fired before a resize is committed. Call `preventDefault()` to deny.
        
        Only fires for valid commits: blocked footprints (collisions with
        existing items, locked items, or the grid edge) abort at the indicator
        stage and never reach this event.
        
        `preventDefault()` must be called synchronously inside the handler.
        UI5 evaluates the prevent-default flag the moment the handler returns;
        calling `preventDefault()` after `await` (or from a `setTimeout`)
        commits the resize regardless. Resolve any async permission check
        before the gesture commits, or gate via `resizable` / `locked`.
         *
         * Listeners may prevent the default action of this event by calling the "preventDefault" method on the event object.
         * The return value of this method indicates whether the default action should be executed.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The item being resized
         * @param [mParameters.oldColumnSpan] Old column span before commit
         * @param [mParameters.oldRowSpan] Old row span before commit
         * @param [mParameters.newColumnSpan] Proposed new column span
         * @param [mParameters.newRowSpan] Proposed new row span
         * @param [mParameters.browserEvent] The native event that originated this commit. Pointer event
        for mouse commits, `KeyboardEvent` for keyboard commits.
         *
         * @returns Whether or not to prevent the default action
         */
        fireResizeRequested(parameters?: AdvancedTablar$ResizeRequestedEventParameters): boolean;

        // event: resize

        /**
         * Attaches event handler "fn" to the "resize" event of this "AdvancedTablar".
         *
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResize(fn: (event: AdvancedTablar$ResizeEvent) => void, listener?: object): this;

        /**
         * Attaches event handler "fn" to the "resize" event of this "AdvancedTablar".
         *
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         *
         * When called, the context of the event handler (its "this") will be bound to "oListener" if specified,
         * otherwise it will be bound to this "AdvancedTablar" itself.
         *
         * @param data An application-specific payload object that will be passed to the event handler along with the event object when firing the event
         * @param fn The function to be called when the event occurs
         * @param listener Context object to call the event handler with. Defaults to this "AdvancedTablar" itself
         *
         * @returns Reference to "this" in order to allow method chaining
         */
        attachResize<CustomDataType extends object>(data: CustomDataType, fn: (event: AdvancedTablar$ResizeEvent, data: CustomDataType) => void, listener?: object): this;

        /**
         * Detaches event handler "fn" from the "resize" event of this "AdvancedTablar".
         *
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         *
         * The passed function and listener object must match the ones used for event registration.
         *
         * @param fn The function to be called, when the event occurs
         * @param listener Context object on which the given function had to be called
         * @returns Reference to "this" in order to allow method chaining
         */
        detachResize(fn: (event: AdvancedTablar$ResizeEvent) => void, listener?: object): this;

        /**
         * Fires event "resize" to attached listeners.
         *
         * /**
                     * Fired after a resize has been processed (either auto-applied by the
                     * control, or left to the consumer when
        {@link #getDragDropAutoUpdate}
        
                     * is `false`). Does not fire when `resizeRequested` was prevented or
                     * the gesture was blocked.
         *
         * @param parameters Parameters to pass along with the event
         * @param [mParameters.item] The resized item
         * @param [mParameters.oldColumnSpan] Column span before the resize
         * @param [mParameters.oldRowSpan] Row span before the resize
         * @param [mParameters.newColumnSpan] /** New column span (already applied on the item when
        {@link #getDragDropAutoUpdate}
         is `true`)
         * @param [mParameters.newRowSpan] /** New row span (already applied on the item when
        {@link #getDragDropAutoUpdate}
         is `true`)
         * @param [mParameters.browserEvent] The native event that originated this commit. Pointer event
        for mouse commits, `KeyboardEvent` for keyboard commits.
         *
         * @returns Reference to "this" in order to allow method chaining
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
         * The destination frame's container item, or `undefined`
        for the root tablar's frame. UI5 metadata cannot express
        the absent case, so it is reported as `undefined` rather
        than `null`. `targetColumn` / `targetRow` are interpreted
        in this frame's coordinate space.
         */
        targetParent?: AdvancedTablarItem;

        /**
         * Domain key of the destination frame: the container
        item's `key` for an inner frame, the tablar's own
        `key` for the root frame. Unlike `targetParent` this
        survives a model refresh that recreated the item
        instances, so it is what an asynchronous commit
        should carry.
         */
        targetParentKey?: string;

        /**
         * Target 1-based column in the destination frame.
         */
        targetColumn?: number;

        /**
         * Target 1-based row in the destination frame.
         */
        targetRow?: number;

        /**
         * Items occupying the target area within the destination frame.
         */
        occupyingItems?: AdvancedTablarItem[];

        /**
         * The action the drop resolved to.
        
        - `"move"`: within-frame move, no occupancy collision.
        - `"swap"`: within-frame swap with an occupant.
        - `"stack"`: cross-frame drop into a different container's inner grid.
        - `"unstack"`: cross-frame drop back into the root frame.
        - `"blocked"`: no commit (atomic target, cycle, dropFilter veto, or unresolved swap).
         */
        action?: DropAction;

        /**
         * Planned destinations for each displaced item when `action`
        is `"swap"`, or a `"stack"` / `"unstack"` onto a taken cell
        that resolved as an exchange. Order matches
        `occupyingItems`. Empty otherwise.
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
     * Fired after a drop action has been processed (or denied). The
    `result` payload reports `success: true` for committed move,
    swap, stack, and unstack actions; `success: false` for blocked
    actions and consumer denials. The drop's intended action mirrors
    the preceding `dropRequested` payload: `"move"`, `"swap"`,
    `"stack"`, `"unstack"`, or `"blocked"`.
     */
    export interface AdvancedTablar$DropEventParameters {

        /**
         * The item that was dragged
         */
        draggedItem?: AdvancedTablarItem;

        /**
         * The frame the dragged item came from, or `undefined` if
        it was at root level before the drop. UI5 metadata cannot
        express the absent case, so it is reported as `undefined`
        rather than `null`.
         */
        sourceParent?: AdvancedTablarItem;

        /**
         * Domain key of the frame the item came from, under the
        same contract as `targetParentKey`.
         */
        sourceParentKey?: string;

        /**
         * Original 1-based column in `sourceParent`'s frame (or root).
         */
        sourceColumn?: number;

        /**
         * Original 1-based row in `sourceParent`'s frame (or root).
         */
        sourceRow?: number;

        /**
         * The destination frame's container item, or `undefined`
        for the root tablar's frame.
         */
        targetParent?: AdvancedTablarItem;

        /**
         * Domain key of the destination frame: the container
        item's `key` for an inner frame, the tablar's own
        `key` for the root frame. Unlike `targetParent` this
        survives a model refresh that recreated the item
        instances, so it is what an asynchronous commit
        should carry.
         */
        targetParentKey?: string;

        /**
         * Target 1-based column in the destination frame.
         */
        targetColumn?: number;

        /**
         * Target 1-based row in the destination frame.
         */
        targetRow?: number;

        /**
         * Items that occupied the target area within the destination frame.
         */
        occupyingItems?: AdvancedTablarItem[];

        /**
         * Destinations applied to each displaced item when the drop
        produced a swap or a cross-frame exchange. Order matches
        `occupyingItems`. Empty otherwise.
         */
        displacedPlacements?: object[];

        /**
         * The outcome of the resolution. Mirrors the value passed
        in `dropRequested`.
         */
        action?: DropAction;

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
     * Fired after a drop action has been processed (or denied). The
    `result` payload reports `success: true` for committed move,
    swap, stack, and unstack actions; `success: false` for blocked
    actions and consumer denials. The drop's intended action mirrors
    the preceding `dropRequested` payload: `"move"`, `"swap"`,
    `"stack"`, `"unstack"`, or `"blocked"`.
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
